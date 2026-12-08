/** Kenh SSH/SFTP toi may thue (user root, khoa ed25519 rieng cua app). */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync, chmodSync } from 'fs'
import path from 'path'
import { Client, utils, type SFTPWrapper } from 'ssh2'
import { BO_QUA_KHI_GUI, catDong, nhay, type Kenh, type TienDoTruyen } from './kenh'

export interface KhoaSsh {
  rieng: string
  congKhai: string
}

/** Tao (mot lan) cap khoa ed25519 trong thuMuc/ssh_vast(.pub). */
export function taoKhoaSsh(thuMuc: string): KhoaSsh {
  const fRieng = path.join(thuMuc, 'ssh_vast')
  const fCong = fRieng + '.pub'
  if (existsSync(fRieng) && existsSync(fCong))
    return { rieng: readFileSync(fRieng, 'utf8'), congKhai: readFileSync(fCong, 'utf8').trim() }
  const k = utils.generateKeyPairSync('ed25519', { comment: 'doimat-app' })
  writeFileSync(fRieng, k.private, { mode: 0o600 })
  chmodSync(fRieng, 0o600)
  writeFileSync(fCong, k.public.trim() + '\n')
  return { rieng: k.private, congKhai: k.public.trim() }
}

/** Host key ghim theo may thue (maMay): lan dau chap nhan, sau do phai trung. */
const hostDaGhim = new Map<string, string>()

const ngu = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
/** Thao tac ngan (exec, stat, doc) qua han nay coi nhu mat ket noi */
const HAN_THAO_TAC_MS = 60_000

function noiMotLan(host: string, port: number, khoaRieng: string, ghim: string): Promise<Client> {
  return new Promise((xong, loi) => {
    const c = new Client()
    c.on('ready', () => xong(c))
    c.on('error', (e) => loi(e))
    c.connect({
      host,
      port,
      username: 'root',
      privateKey: khoaRieng,
      readyTimeout: 20_000,
      keepaliveInterval: 15_000,
      keepaliveCountMax: 3,
      hostHash: 'sha256',
      hostVerifier: (vanTay: string) => {
        const cu = hostDaGhim.get(ghim)
        if (!cu) hostDaGhim.set(ghim, vanTay)
        return !cu || cu === vanTay
      }
    } as Parameters<Client['connect']>[0])
  })
}

export interface TuyChonNoi {
  host: string
  port: number
  khoaRieng: string
  /** Ma may thue: host key ghim theo may nay */
  maMay: number
  /** Mac dinh 20 lan x (toi 20 s + 10 s) ~ 10 phut */
  thuLai?: number
  choMs?: number
  daHuy?: () => boolean
}

export class KenhSsh implements Kenh {
  private sftpCho: Promise<SFTPWrapper> | null = null
  private chet: Error | null = null
  private readonly dangCho = new Set<(e: Error) => void>()

  private constructor(private readonly c: Client) {
    const danhDauChet = (): void => this.chetRoi(new Error('Mất kết nối SSH với máy thuê'))
    c.on('close', danhDauChet)
    c.on('end', danhDauChet)
    c.on('error', danhDauChet)
  }

  static async noi(o: TuyChonNoi): Promise<KenhSsh> {
    const lan = o.thuLai ?? 20
    let cuoi: unknown
    for (let i = 0; i < lan; i++) {
      if (o.daHuy?.()) throw new Error('Đã hủy khi đang kết nối máy thuê')
      try {
        return new KenhSsh(await noiMotLan(o.host, o.port, o.khoaRieng, String(o.maMay)))
      } catch (e) {
        cuoi = e
        await ngu(o.choMs ?? 10_000)
      }
    }
    throw new Error(
      'Không kết nối SSH được tới máy thuê: ' + String((cuoi as Error)?.message ?? cuoi)
    )
  }

  private chetRoi(e: Error): void {
    if (this.chet) return
    this.chet = e
    this.sftpCho = null
    for (const tuChoi of this.dangCho) tuChoi(e)
    this.dangCho.clear()
  }

  /** Boc mot thao tac callback: kenh chet / dong / qua han -> tu choi, khong treo. */
  private boc<T>(
    f: (xong: (v: T) => void, loi: (e: Error) => void) => void,
    han: number | null = HAN_THAO_TAC_MS
  ): Promise<T> {
    if (this.chet) return Promise.reject(this.chet)
    return new Promise<T>((xong, loi) => {
      let hen: ReturnType<typeof setTimeout> | undefined
      const ket = (): void => {
        if (hen) clearTimeout(hen)
        this.dangCho.delete(tuChoi)
      }
      const tuChoi = (e: Error): void => {
        ket()
        loi(e)
      }
      this.dangCho.add(tuChoi)
      if (han !== null) hen = setTimeout(() => tuChoi(new Error('Máy thuê không trả lời')), han)
      try {
        f((v) => {
          ket()
          xong(v)
        }, tuChoi)
      } catch (e) {
        tuChoi(e as Error)
      }
    })
  }

  private sftp(): Promise<SFTPWrapper> {
    this.sftpCho ??= this.boc<SFTPWrapper>((xong, loi) =>
      this.c.sftp((e, s) => (e ? loi(e) : xong(s)))
    )
    const p = this.sftpCho
    p.catch(() => {
      if (this.sftpCho === p) this.sftpCho = null
    })
    return p
  }

  chay(lenh: string): Promise<{ ma: number; ra: string }> {
    return this.boc((xong, loi) => {
      this.c.exec(lenh, (e, st) => {
        if (e) return loi(e)
        let ra = ''
        st.on('data', (d: Buffer) => (ra += d))
        st.stderr.on('data', (d: Buffer) => (ra += d))
        st.on('close', (ma: number | null) => xong({ ma: ma ?? -1, ra }))
      })
    })
  }

  private async mkdir(xa: string): Promise<void> {
    const r = await this.chay(`mkdir -p ${nhay(xa)}`)
    if (r.ma !== 0) throw new Error('mkdir ' + xa + ': ' + r.ra)
  }

  async guiTep(local: string, xa: string, tienDo?: TienDoTruyen): Promise<void> {
    await this.mkdir(path.posix.dirname(xa))
    const s = await this.sftp()
    // File lon: khong dat han; mat ket noi thi keepalive dong client -> chetRoi tu choi
    await this.boc<void>(
      (xong, loi) =>
        s.fastPut(local, xa, { step: (x, _c, t) => tienDo?.(x, t) }, (e) => (e ? loi(e) : xong())),
      null
    )
    const n = statSync(local).size
    tienDo?.(n, n)
  }

  async guiThuMuc(local: string, xa: string): Promise<void> {
    for (const ten of readdirSync(local)) {
      if (BO_QUA_KHI_GUI.includes(ten)) continue
      const p = path.join(local, ten)
      if (statSync(p).isDirectory()) await this.guiThuMuc(p, `${xa}/${ten}`)
      else await this.guiTep(p, `${xa}/${ten}`)
    }
  }

  async layTep(xa: string, local: string, tienDo?: TienDoTruyen): Promise<void> {
    const s = await this.sftp()
    await this.boc<void>(
      (xong, loi) =>
        s.fastGet(xa, local, { step: (x, _c, t) => tienDo?.(x, t) }, (e) => (e ? loi(e) : xong())),
      null
    )
  }

  async docTu(xa: string, viTri: number): Promise<{ noiDung: string; viTri: number }> {
    const s = await this.sftp()
    const kichThuoc = await this.boc<number>((xong) =>
      s.stat(xa, (e, st) => xong(e ? -1 : st.size))
    )
    if (kichThuoc <= viTri) return { noiDung: '', viTri }
    const buf = await this.boc<Buffer>((xong, loi) => {
      const phan: Buffer[] = []
      s.createReadStream(xa, { start: viTri, end: kichThuoc - 1 })
        .on('data', (d: Buffer) => phan.push(d))
        .on('error', loi)
        .on('end', () => xong(Buffer.concat(phan)))
    })
    return catDong(buf, viTri)
  }

  dong(): void {
    this.chetRoi(new Error('Đã đóng kết nối máy thuê'))
    this.c.end()
  }
}
