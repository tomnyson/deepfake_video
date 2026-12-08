import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { SuKien } from '../../shared/kieu'
import { KenhCucBo } from './kenh_cuc_bo'
import type { Kenh } from './kenh'
import { PhienThue, type ApiThue } from './phien_thue'
import { LoiVast, type MayChao, type MayThue } from './vast_api'

const GOC_REPO = path.resolve(__dirname, '../../../..')
const MAU = path.resolve(__dirname, '../__mau__')
const tmp = (): string => mkdtempSync(path.join(os.tmpdir(), 'phien-'))
const KEY = 'khoa-bi-mat-123'

const may = (id: number, gia = 0.4): MayChao => ({
  id,
  gpu: 'RTX 4090',
  giaGio: gia,
  gpuRamMb: 24000,
  inetUp: 500,
  inetDown: 500
})

class ApiGia implements ApiThue {
  traMayGoi: number[] = []
  thueGoi: number[] = []
  onstart: string[] = []
  khongLen = new Set<number>()
  thueLoi = new Map<number, LoiVast>()
  thueCho: Promise<void> | null = null
  traMayLoi = false
  mayCoNhan: MayThue[] = []
  loiGanKhoa = false
  private soMay = 100
  private chao = new Map<number, number>()
  async soDu(): Promise<number> {
    return 10
  }
  async timMay(): Promise<MayChao[]> {
    return [may(1), may(2), may(3)]
  }
  async thue(id: number, cau: { onstart: string; nhan: string }): Promise<number> {
    this.thueGoi.push(id)
    this.onstart.push(cau.onstart)
    await this.thueCho
    const loi = this.thueLoi.get(id)
    if (loi) {
      if (loi.ma === 'VAST_MAT_KET_NOI')
        this.mayCoNhan.push({ id: 900 + id, trangThai: 'loading', giaGio: 0.4, nhan: cau.nhan })
      throw loi
    }
    const m = ++this.soMay
    this.chao.set(m, id)
    return m
  }
  async ganKhoaSsh(): Promise<void> {
    if (this.loiGanKhoa) throw new LoiVast('VAST_LOI_API', 'loi gan khoa')
  }
  async layMay(id: number): Promise<MayThue> {
    const len = !this.khongLen.has(this.chao.get(id) ?? -1)
    return {
      id,
      trangThai: len ? 'running' : 'loading',
      giaGio: 0.4,
      ...(len ? { sshHost: 'h', sshPort: 22 } : {})
    }
  }
  async traMay(id: number): Promise<void> {
    this.traMayGoi.push(id)
    if (this.traMayLoi) throw new LoiVast('VAST_LOI_API', '500')
  }
  async cacMayDoimat(): Promise<MayThue[]> {
    return this.mayCoNhan
  }
}

interface Moi {
  api: ApiGia
  phien: PhienThue
  goc: string
  suKien: SuKien[]
  thamSo: Record<string, unknown>
  hoi: { daTon: number; conPhut: number; them: number }[]
  kenh: () => Kenh
  moKenhGoi: { maMay: number }[]
}

interface TuyChonMoi {
  cai?: 'ok' | 'loi'
  gioiHan?: number
  traLoiHoi?: boolean
  bayGio?: () => number
  layTepLoi?: boolean | 'cut'
  crlf?: boolean
  boc?: (k: Kenh) => Kenh
  moKenhLoi?: number[]
}

function moi(o: TuyChonMoi = {}): Moi {
  const goc = tmp()
  const script = tmp()
  cpSync(path.join(GOC_REPO, 'may_thue'), script, { recursive: true })
  writeFileSync(
    path.join(script, 'cai_dat.sh'),
    o.cai === 'loi'
      ? 'echo "pip loi gia" >> "$DOIMAT_THU_MUC/cai_dat.log"; echo loi_cai > "$DOIMAT_THU_MUC/trang_thai"\n'
      : 'echo san_sang > "$DOIMAT_THU_MUC/trang_thai"\n'
  )
  if (o.crlf) {
    const f = path.join(script, 'onstart.sh')
    writeFileSync(f, readFileSync(f, 'utf8').replace(/\n/g, '\r\n'))
  }
  const dir = tmp()
  const video = path.join(dir, 'bà nội.mp4')
  writeFileSync(video, 'video goc')
  writeFileSync(path.join(dir, 'quet.json'), '{}')
  writeFileSync(path.join(dir, 'mẹ.png'), 'anh')
  const thamSo = {
    video,
    quet: path.join(dir, 'quet.json'),
    dau_ra: path.join(dir, 'kq.mp4'),
    gan: { n1: path.join(dir, 'mẹ.png') },
    do_giong: 0.4
  }
  const api = new ApiGia()
  const hoi: Moi['hoi'] = []
  let kenhCuoi: Kenh | null = null
  const moKenhGoi: { maMay: number }[] = []
  const phien = new PhienThue({
    api,
    moKenh: async ({ maMay }) => {
      moKenhGoi.push({ maMay })
      if (o.moKenhLoi?.includes(maMay)) throw new Error('ssh khong noi duoc')
      const k = new KenhCucBo(goc)
      if (o.layTepLoi === true)
        k.layTep = async () => {
          throw new Error('sftp dut')
        }
      if (o.layTepLoi === 'cut') k.layTep = async (_x, local) => writeFileSync(local, '')
      kenhCuoi = o.boc ? o.boc(k) : k
      return kenhCuoi
    },
    thuMucScript: script,
    thuMucEngine: path.join(GOC_REPO, 'engine'),
    khoaSsh: { rieng: 'r', congKhai: 'ssh-ed25519 AAA' },
    gioiHan: o.gioiHan ?? 5,
    hoiVuotTien: async (t) => {
      hoi.push(t)
      return o.traLoiHoi ?? false
    },
    bayGio: o.bayGio,
    choMs: 5
  })
  const suKien: SuKien[] = []
  return { api, phien, goc, suKien, thamSo, hoi, kenh: () => kenhCuoi as Kenh, moKenhGoi }
}

const baoGiaCua = async (m: Moi): Promise<Awaited<ReturnType<PhienThue['baoGia']>>> =>
  m.phien.baoGia(m.thamSo, 300, 1, 1)

let envCu: NodeJS.ProcessEnv
beforeEach(() => {
  envCu = { ...process.env }
  process.env.DOIMAT_PYTHON_XA = path.join(MAU, 'python_xa_gia.sh')
})
afterEach(() => {
  process.env = envCu
})

const giaiDoan = (s: SuKien[]): string[] =>
  s
    .flatMap((x) =>
      x.loai === 'tien_do' && x.buoc === 'may_thue'
        ? [x.giai_doan]
        : x.loai === 'tien_do' && x.buoc === 'doi'
          ? ['doi']
          : []
    )
    .filter((g, i, a) => a[i - 1] !== g)

describe('PhienThue', () => {
  it('chay ca video: thue -> cai -> gui -> doi -> tai, tra may 1 lan', async () => {
    const m = moi()
    const bg = await baoGiaCua(m)
    expect(bg).toMatchObject({
      soDu: 10,
      gioiHan: 5,
      vuotGioiHan: false,
      thieuTien: false,
      daTon: 0
    })
    const kq = await m.phien.chay(m.thamSo, bg, false, (s) => m.suKien.push(s))
    expect(kq).toMatchObject({ ok: true })
    expect(giaiDoan(m.suKien)).toEqual(['thue', 'cai', 'gui', 'doi', 'tai'])
    const dauRa = String(m.thamSo.dau_ra)
    expect(kq.ok && kq.du_lieu.dau_ra).toBe(dauRa)
    expect(readFileSync(dauRa, 'utf8')).toBe('video ket qua video.mp4')
    expect(m.api.traMayGoi).toHaveLength(1)
    expect(existsSync(path.join(m.goc, 'doimat/app/engine/cli.py'))).toBe(true)
    expect(readFileSync(path.join(m.goc, 'doimat/gioi_han'), 'utf8').trim()).toBe('5')
  })

  it('chay thu: giu may, lan sau khong thue lai, traMay sau do', async () => {
    const m = moi()
    const kq = await m.phien.chay(
      { ...m.thamSo, thu: { tu: 135, dai: 10 } },
      await baoGiaCua(m),
      true,
      (s) => m.suKien.push(s)
    )
    expect(kq.ok && kq.du_lieu.dau_ra).toBe(
      String(m.thamSo.dau_ra).replace('.mp4', '_thu_135s.mp4')
    )
    expect(m.api.traMayGoi).toHaveLength(0)
    expect(m.phien.dangGiu()?.den).toBeGreaterThan(Date.now())
    expect(existsSync(path.join(m.goc, 'doimat/giu_den'))).toBe(true)
    const bg2 = await baoGiaCua(m)
    expect(bg2.may.id).toBe(1)
    const kq2 = await m.phien.chay(m.thamSo, bg2, false, () => {})
    expect(kq2).toMatchObject({ ok: true })
    expect(m.api.thueGoi).toEqual([1])
    expect(m.api.traMayGoi).toHaveLength(1)
    expect(existsSync(path.join(m.goc, 'doimat/giu_den'))).toBe(false)
  })

  it('dang giu thi traMay tra dung 1 lan', async () => {
    const m = moi()
    await m.phien.chay(m.thamSo, await baoGiaCua(m), true, () => {})
    await m.phien.traMay()
    await m.phien.traMay()
    expect(m.api.traMayGoi).toHaveLength(1)
    expect(m.phien.dangGiu()).toBeNull()
  })

  it('may dau khong len running -> tra may do, thue may thu hai', async () => {
    const m = moi()
    m.api.khongLen.add(1)
    const kq = await m.phien.chay(m.thamSo, await baoGiaCua(m), false, () => {})
    expect(kq.ok).toBe(true)
    expect(m.api.thueGoi).toEqual([1, 2])
    expect(m.api.traMayGoi).toEqual([101, 102])
  })

  it('ca 3 may khong len -> VAST_KHONG_CO_MAY', async () => {
    const m = moi()
    ;[1, 2, 3].forEach((i) => m.api.khongLen.add(i))
    const kq = await m.phien.chay(m.thamSo, await baoGiaCua(m), false, () => {})
    expect(kq).toMatchObject({ ok: false, ma: 'VAST_KHONG_CO_MAY' })
    expect(m.api.traMayGoi).toHaveLength(3)
  })

  it('cai loi -> VAST_CAI_LOI, tra may', async () => {
    const m = moi({ cai: 'loi' })
    const kq = await m.phien.chay(m.thamSo, await baoGiaCua(m), false, () => {})
    expect(kq).toMatchObject({ ok: false, ma: 'VAST_CAI_LOI' })
    expect(m.api.traMayGoi).toHaveLength(1)
  })

  it('gan khoa loi o moi may -> tra tung may, bao khong co may', async () => {
    const m = moi()
    m.api.loiGanKhoa = true
    const kq = await m.phien.chay(m.thamSo, await baoGiaCua(m), false, () => {})
    expect(kq).toMatchObject({ ok: false, ma: 'VAST_KHONG_CO_MAY' })
    expect(m.api.traMayGoi).toEqual([101, 102, 103])
  })

  it('engine loi -> ma cua engine, tra may', async () => {
    const m = moi()
    process.env.DOIMAT_GIA_KIEU = 'loi'
    const kq = await m.phien.chay(m.thamSo, await baoGiaCua(m), false, () => {})
    expect(kq).toMatchObject({ ok: false, ma: 'KHONG_THAY_MAT_NGUON' })
    expect(m.api.traMayGoi).toHaveLength(1)
  })

  it('tai ve loi -> tra may', async () => {
    const m = moi({ layTepLoi: true })
    const kq = await m.phien.chay(m.thamSo, await baoGiaCua(m), false, () => {})
    expect(kq.ok).toBe(false)
    expect(m.api.traMayGoi).toHaveLength(1)
  })

  it('huy giua luc doi -> DA_HUY, tra may 1 lan', async () => {
    const m = moi()
    process.env.DOIMAT_GIA_KIEU = 'cham'
    const cho = m.phien.chay(m.thamSo, await baoGiaCua(m), false, (s) => {
      if (s.loai === 'tien_do' && s.buoc === 'doi' && s.xong === 3) void m.phien.huy()
    })
    expect(await cho).toMatchObject({ ok: false, ma: 'DA_HUY' })
    expect(m.api.traMayGoi).toHaveLength(1)
  })

  it('cham gioi han, nguoi dung tu choi -> VUOT_GIOI_HAN_TIEN, tra may', async () => {
    let t = Date.now()
    const m = moi({ gioiHan: 1, traLoiHoi: false, bayGio: () => t })
    process.env.DOIMAT_GIA_KIEU = 'cham'
    const kq = await m.phien.chay(m.thamSo, await baoGiaCua(m), false, (s) => {
      if (s.loai === 'tien_do' && s.buoc === 'doi') t += 3 * 3600_000 // 3h x $0.4 = $1.2 > $1
    })
    expect(kq).toMatchObject({ ok: false, ma: 'VUOT_GIOI_HAN_TIEN' })
    expect(m.hoi).toHaveLength(1)
    expect(m.api.traMayGoi).toHaveLength(1)
  })

  it('cham gioi han, dong y -> chay tiep, file gioi_han tang', async () => {
    let t = Date.now()
    let daNhay = false
    const m = moi({ gioiHan: 1, traLoiHoi: true, bayGio: () => t })
    const kq = await m.phien.chay(m.thamSo, await baoGiaCua(m), false, (s) => {
      if (!daNhay && s.loai === 'tien_do' && s.buoc === 'doi') {
        daNhay = true
        t += 3 * 3600_000
      }
    })
    expect(kq.ok).toBe(true)
    expect(m.hoi).toHaveLength(1)
    expect(m.hoi[0].them).toBeGreaterThan(0)
    expect(Number(readFileSync(path.join(m.goc, 'doimat/gioi_han'), 'utf8'))).toBeGreaterThan(1)
  })

  it('khong su kien nao chua key', async () => {
    const m = moi()
    process.env.DOIMAT_VAST_KEY_GIA = KEY
    await m.phien.chay(m.thamSo, await baoGiaCua(m), false, (s) => m.suKien.push(s))
    expect(JSON.stringify(m.suKien)).not.toContain(KEY)
    expect(readFileSync(path.join(m.goc, 'doimat/job/tham_so.json'), 'utf8')).not.toContain(KEY)
  })

  it('huy khi lenh thue dang cho -> may vua tao van bi tra', async () => {
    const m = moi()
    let mo!: () => void
    m.api.thueCho = new Promise((r) => (mo = r))
    const cho = m.phien.chay(m.thamSo, await baoGiaCua(m), false, () => {})
    await new Promise((r) => setTimeout(r, 20))
    await m.phien.huy()
    mo()
    expect(await cho).toMatchObject({ ok: false, ma: 'DA_HUY' })
    expect(m.api.traMayGoi).toEqual([101])
  })

  it('kenh chet (moi thao tac treo) -> huy van tra may ngay', async () => {
    const treo = (k: Kenh): Kenh => {
      let dong: (() => void) | null = null
      const choDong = new Promise<never>((_r, loi) => (dong = () => loi(new Error('dong'))))
      choDong.catch(() => undefined)
      let chet = false
      return {
        chay: (l) => (chet ? choDong : k.chay(l)),
        guiTep: k.guiTep.bind(k),
        guiThuMuc: k.guiThuMuc.bind(k),
        layTep: k.layTep.bind(k),
        docTu: async () => {
          chet = true
          return choDong
        },
        dong: () => dong?.()
      }
    }
    const m = moi({ boc: treo })
    process.env.DOIMAT_GIA_KIEU = 'cham'
    const cho = m.phien.chay(m.thamSo, await baoGiaCua(m), false, () => {})
    await new Promise((r) => setTimeout(r, 400))
    const bat = Date.now()
    await m.phien.huy()
    expect(m.api.traMayGoi).toHaveLength(1)
    expect(await cho).toMatchObject({ ok: false, ma: 'DA_HUY' })
    expect(Date.now() - bat).toBeLessThan(2000)
  })

  it('thue may dau loi (da bi thue) -> thu may ke tiep', async () => {
    const m = moi()
    m.api.thueLoi.set(1, new LoiVast('VAST_LOI_API', 'no_such_ask'))
    const kq = await m.phien.chay(m.thamSo, await baoGiaCua(m), false, () => {})
    expect(kq.ok).toBe(true)
    expect(m.api.thueGoi).toEqual([1, 2])
  })

  it('lenh thue mat ket noi -> tim may theo nhan va tra', async () => {
    const m = moi()
    m.api.thueLoi.set(1, new LoiVast('VAST_MAT_KET_NOI', 'timeout'))
    const kq = await m.phien.chay(m.thamSo, await baoGiaCua(m), false, () => {})
    expect(kq.ok).toBe(true)
    expect(m.api.traMayGoi).toContain(901)
  })

  it('moKenh nhan ma may (ghim host key theo may)', async () => {
    const m = moi()
    await m.phien.chay(m.thamSo, await baoGiaCua(m), false, () => {})
    expect(m.moKenhGoi).toEqual([{ maMay: 101 }])
  })

  it('tra may loi -> thu lai nhieu lan, bao false', async () => {
    const m = moi()
    await m.phien.chay(m.thamSo, await baoGiaCua(m), true, () => {})
    m.api.traMayLoi = true
    expect(await m.phien.traMay()).toBe(false)
    expect(m.api.traMayGoi.length).toBeGreaterThanOrEqual(5)
  })

  it('dung lai may giu -> noi SSH lai', async () => {
    const m = moi()
    await m.phien.chay(m.thamSo, await baoGiaCua(m), true, () => {})
    const kq = await m.phien.chay(m.thamSo, await baoGiaCua(m), false, () => {})
    expect(kq.ok).toBe(true)
    expect(m.moKenhGoi).toHaveLength(2)
  })

  it('bao gia cho may giu nhung may da het gio -> khong thue moi', async () => {
    const m = moi()
    await m.phien.chay(m.thamSo, await baoGiaCua(m), true, () => {})
    const bg = await baoGiaCua(m)
    expect(bg.dungMayGiu).toBe(true)
    await m.phien.traMay()
    const kq = await m.phien.chay(m.thamSo, bg, false, () => {})
    expect(kq).toMatchObject({ ok: false, ma: 'THAM_SO_SAI' })
    expect(m.api.thueGoi).toEqual([1])
  })

  it('file tai ve sai kich thuoc -> loi, tra may', async () => {
    const m = moi({ layTepLoi: 'cut' })
    const kq = await m.phien.chay(m.thamSo, await baoGiaCua(m), false, () => {})
    expect(kq.ok).toBe(false)
    expect(existsSync(String(m.thamSo.dau_ra))).toBe(false)
    expect(m.api.traMayGoi).toHaveLength(1)
  })

  it('nhip tim: may thue co /doimat/song; script co dau .da_gui', async () => {
    const m = moi()
    await m.phien.chay(m.thamSo, await baoGiaCua(m), true, () => {})
    expect(readFileSync(path.join(m.goc, 'doimat/song'), 'utf8').trim()).toMatch(/^\d+$/)
    expect(existsSync(path.join(m.goc, 'doimat/app/may_thue/.da_gui'))).toBe(true)
  })

  it('script CRLF -> onstart gui di khong co \\r', async () => {
    const m = moi({ crlf: true })
    await m.phien.chay(m.thamSo, await baoGiaCua(m), false, () => {})
    expect(m.api.onstart[0]).not.toContain('\r')
  })

  it('dang giu may sau chay thu -> nhip tim van chay; tra may -> dung', async () => {
    const m = moi()
    await m.phien.chay(m.thamSo, await baoGiaCua(m), true, () => {})
    const song = path.join(m.goc, 'doimat/song')
    rmSync(song)
    await new Promise((r) => setTimeout(r, 400))
    expect(existsSync(song)).toBe(true)
    await m.phien.traMay()
    rmSync(song)
    await new Promise((r) => setTimeout(r, 400))
    expect(existsSync(song)).toBe(false)
  })

  it('SSH khong noi duoc may dau -> tra may do, thu may ke tiep', async () => {
    const m = moi({ moKenhLoi: [101] })
    const kq = await m.phien.chay(m.thamSo, await baoGiaCua(m), false, () => {})
    expect(kq.ok).toBe(true)
    expect(m.api.thueGoi).toEqual([1, 2])
    expect(m.api.traMayGoi).toEqual([101, 102])
  })
})
