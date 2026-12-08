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

/** Host key ghim theo host:port trong phien app: lan dau chap nhan, sau do phai trung. */
const hostDaGhim = new Map<string, string>()

const cho = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

function noiMotLan(host: string, port: number, khoaRieng: string): Promise<Client> {
  return new Promise((xong, loi) => {
    const c = new Client()
    const khoa = `${host}:${port}`
    c.on('ready', () => xong(c))
    c.on('error', (e) => loi(e))
    c.connect({
      host,
      port,
      username: 'root',
      privateKey: khoaRieng,
      readyTimeout: 20_000,
      keepaliveInterval: 15_000,
      hostHash: 'sha256',
      hostVerifier: (vanTay: string) => {
        const cu = hostDaGhim.get(khoa)
        if (!cu) hostDaGhim.set(khoa, vanTay)
        return !cu || cu === vanTay
      }
    } as Parameters<Client['connect']>[0])
  })
}

export class KenhSsh implements Kenh {
  private sftpCho: Promise<SFTPWrapper> | null = null

  private constructor(private readonly c: Client) {}

  static async noi(o: {
    host: string
    port: number
    khoaRieng: string
    thuLai?: number
    choMs?: number
  }): Promise<KenhSsh> {
    const lan = o.thuLai ?? 30
    let cuoi: unknown
    for (let i = 0; i < lan; i++) {
      try {
        return new KenhSsh(await noiMotLan(o.host, o.port, o.khoaRieng))
      } catch (e) {
        cuoi = e
        await cho(o.choMs ?? 10_000)
      }
    }
    throw new Error(
      'Không kết nối SSH được tới máy thuê: ' + String((cuoi as Error)?.message ?? cuoi)
    )
  }

  private sftp(): Promise<SFTPWrapper> {
    this.sftpCho ??= new Promise((xong, loi) => this.c.sftp((e, s) => (e ? loi(e) : xong(s))))
    return this.sftpCho
  }

  chay(lenh: string): Promise<{ ma: number; ra: string }> {
    return new Promise((xong, loi) => {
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
    await new Promise<void>((xong, loi) =>
      s.fastPut(local, xa, { step: (x, _c, t) => tienDo?.(x, t) }, (e) => (e ? loi(e) : xong()))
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
    await new Promise<void>((xong, loi) =>
      s.fastGet(xa, local, { step: (x, _c, t) => tienDo?.(x, t) }, (e) => (e ? loi(e) : xong()))
    )
  }

  async docTu(xa: string, viTri: number): Promise<{ noiDung: string; viTri: number }> {
    const s = await this.sftp()
    const kichThuoc = await new Promise<number>((xong) =>
      s.stat(xa, (e, st) => xong(e ? -1 : st.size))
    )
    if (kichThuoc <= viTri) return { noiDung: '', viTri }
    const buf = await new Promise<Buffer>((xong, loi) => {
      const phan: Buffer[] = []
      s.createReadStream(xa, { start: viTri, end: kichThuoc - 1 })
        .on('data', (d: Buffer) => phan.push(d))
        .on('error', loi)
        .on('end', () => xong(Buffer.concat(phan)))
    })
    return catDong(buf, viTri)
  }

  dong(): void {
    this.c.end()
  }
}
