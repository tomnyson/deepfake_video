/**
 * Mot lan thue may vast.ai: thue -> cai -> gui -> chay engine -> tai ve -> tra may.
 * Moi loi / huy sau khi da co may deu tra may (tru khi dang giu may sau chay thu).
 * Huy va dong app tra may qua REST ngay, khong cho SSH (kenh co the da chet).
 */
import { randomBytes } from 'crypto'
import { readFileSync, renameSync, rmSync, statSync } from 'fs'
import path from 'path'
import type { BaoGia, KetQuaLenh, MayChao, SuKien } from '../../shared/kieu'
import { uocTinh } from './bao_gia'
import { taoJobXa } from './job_xa'
import type { Kenh } from './kenh'
import type { KhoaSsh } from './kenh_ssh'
import { LoiVast, type VastApi } from './vast_api'

export type ApiThue = Pick<
  VastApi,
  'soDu' | 'timMay' | 'thue' | 'ganKhoaSsh' | 'layMay' | 'traMay' | 'cacMayDoimat'
>

export const IMAGE_MAY_THUE = 'nvidia/cuda:12.8.1-cudnn-runtime-ubuntu24.04'
export const GIU_SAU_CHAY_THU_GIAY = 900
const D = '/doimat'
const JOB = `${D}/job`
const SO_MAY_THU = 3
/** So lan hoi (moi lan ~10 s): cho may chay 10 phut, cho cai 40 phut */
const LAN_CHO_MAY = 60
const LAN_CHO_CAI = 240
const CHO_HOI_VUOT_TIEN_MS = 600_000
/** Nhip tim: app ghi /doimat/song; may tu tra khi nhip qua cu (xem canh_gac.sh) */
const NHIP_MS = 60_000
/** Khoang cho giua cac lan thu tra may (giay) */
const LUI_TRA_MAY = [2, 4, 8, 15, 30, 30]

export interface HoiVuotTien {
  daTon: number
  conPhut: number
  them: number
}

export interface MoKenh {
  host: string
  port: number
  /** Host key ghim theo may nay */
  maMay: number
  daHuy: () => boolean
}

export interface TuyChonPhien {
  api: ApiThue
  moKenh: (o: MoKenh) => Promise<Kenh>
  /** Thu muc may_thue/ (onstart.sh, cai_dat.sh, chay_job.sh, canh_gac.sh) */
  thuMucScript: string
  thuMucEngine: string
  khoaSsh: KhoaSsh
  gioiHan: number
  hoiVuotTien: (t: HoiVuotTien) => Promise<boolean>
  bayGio?: () => number
  /** Thay moi khoang cho (10 s / 2 s) khi test */
  choMs?: number
  ghiLog?: (dong: string) => void
  fileLog?: string
}

class LoiPhien extends Error {
  constructor(
    readonly ma: string,
    message: string
  ) {
    super(message)
  }
}

const tron2 = (x: number): number => Math.ceil(x * 100 - 1e-9) / 100
const loiChu = (e: unknown): string => String((e as Error)?.message ?? e)

export class PhienThue {
  private id: number | null = null
  private may: MayChao | null = null
  private batDau = 0
  /** Tien da ton o cac may thu truoc (khong khoi dong duoc) trong lan thue nay */
  private daTonTruoc = 0
  private kenh: Kenh | null = null
  private host: { host: string; port: number } | null = null
  private giu: { den: number } | null = null
  private ungVien: MayChao[] = []
  private gioiHan: number
  private daHuy = false
  private dangChayJob = false
  private nhip: ReturnType<typeof setInterval> | null = null
  /** Ma may tra that bai (de bao nguoi dung) */
  private traLoi: number | null = null

  constructor(private readonly o: TuyChonPhien) {
    this.gioiHan = o.gioiHan
  }

  private bayGio(): number {
    return this.o.bayGio?.() ?? Date.now()
  }

  private cho(ms: number): Promise<void> {
    return new Promise((r) => setTimeout(r, this.o.choMs ?? ms))
  }

  private log(dong: string): void {
    this.o.ghiLog?.(dong)
  }

  daTon(): number {
    const nay =
      this.may && this.batDau ? ((this.bayGio() - this.batDau) / 3_600_000) * this.may.giaGio : 0
    return tron2(this.daTonTruoc + nay)
  }

  dangGiu(): { den: number } | null {
    return this.giu ? { ...this.giu } : null
  }

  maMay(): number | null {
    return this.id
  }

  /** Ma may vua tra that bai (roi xoa), de bao nguoi dung tra bang tay. */
  layMayTraLoi(): number | null {
    const id = this.traLoi
    this.traLoi = null
    return id
  }

  /** Doi gioi han cho lan thue moi (khong doi khi dang giu may). */
  datGioiHan(n: number): void {
    if (!this.giu && this.id === null) this.gioiHan = n
  }

  async baoGia(
    _thamSo: Record<string, unknown>,
    soKhung: number,
    soLuot: number,
    dungLuongMb: number
  ): Promise<BaoGia> {
    const dungMayGiu = !!(this.giu && this.may)
    let may = dungMayGiu ? this.may : null
    if (!may) {
      this.ungVien = await this.o.api.timMay()
      if (!this.ungVien.length)
        throw new LoiVast('VAST_KHONG_CO_MAY', 'Không có máy vast.ai phù hợp')
      may = this.ungVien[0]
    }
    const { phut, tien } = uocTinh({ soKhung, soLuot, may, dungLuongMb, daCai: dungMayGiu })
    const soDu = await this.o.api.soDu()
    const daTon = dungMayGiu ? this.daTon() : 0
    return {
      may,
      phut,
      tien,
      soDu,
      daTon,
      gioiHan: this.gioiHan,
      vuotGioiHan: daTon + tien > this.gioiHan,
      thieuTien: soDu < tien,
      dungMayGiu
    }
  }

  async chay(
    thamSo: Record<string, unknown>,
    baoGia: BaoGia,
    laChayThu: boolean,
    cb: (s: SuKien) => void
  ): Promise<KetQuaLenh> {
    this.daHuy = false
    const log = this.o.fileLog ?? ''
    // Bao gia tinh cho may dang giu (khong gom cai dat) ma may da bi tra: khong thue moi theo gia do
    if (baoGia.dungMayGiu && !this.giu)
      return {
        ok: false,
        ma: 'THAM_SO_SAI',
        thong_bao: 'Máy giữ đã hết giờ, cần xem báo giá lại',
        log
      }
    try {
      if (this.giu) {
        this.giu = null
        await this.noiLai()
        this.batNhip()
        await this.lenh(`rm -f ${D}/giu_den`)
      } else {
        await this.thueVaCai(baoGia, thamSo, cb)
      }
      const job = taoJobXa(thamSo, JOB)
      await this.guiJob(job.guiLen, job.thamSoXa, cb)
      const ketQua = await this.chayJob(baoGia, cb)
      const dauRaXa = String(ketQua.dau_ra)
      const dauRa = job.ketQuaLocal(dauRaXa)
      await this.taiVe(dauRaXa, dauRa, cb)
      await this.lenh(`touch ${D}/da_tai_ve`)
      if (laChayThu) {
        const den = this.bayGio() + GIU_SAU_CHAY_THU_GIAY * 1000
        await this.lenh(`echo ${Math.floor(den / 1000)} > ${D}/giu_den`)
        this.giu = { den }
      } else {
        await this.traMay()
      }
      return { ok: true, du_lieu: { ...ketQua, dau_ra: dauRa, da_ton: this.daTon() }, log }
    } catch (e) {
      const ma = this.daHuy ? 'DA_HUY' : ((e as { ma?: string }).ma ?? 'LOI_KHONG_RO')
      const thongBao = this.daHuy ? 'Đã hủy' : loiChu(e)
      this.log(`[may thue] loi ${ma}: ${thongBao}`)
      await this.traMay()
      return { ok: false, ma, thong_bao: thongBao, log }
    } finally {
      // Dang giu may: van gui nhip tim de canh gac khong tra may truoc het gio giu
      if (!this.giu) this.dungNhip()
    }
  }

  /**
   * Huy: tra may qua REST ngay (kenh SSH co the da chet). Vong cho trong chay() thay daHuy
   * hoac kenh bi dong thi ket thuc voi DA_HUY. Lenh thue dang cho: may moi bi tra khi lenh xong.
   */
  async huy(): Promise<void> {
    this.daHuy = true
    if (this.dangChayJob && this.kenh)
      void this.kenh.chay(`kill -TERM $(cat ${JOB}/pid) 2>/dev/null`).catch(() => undefined)
    await this.traMay()
  }

  /** Tra may; thu lai co gian cach. Tra ve false neu van khong tra duoc. */
  async traMay(): Promise<boolean> {
    const id = this.id
    this.id = null
    this.giu = null
    this.dangChayJob = false
    this.dungNhip()
    this.kenh?.dong()
    this.kenh = null
    if (id === null) return true
    for (const giay of LUI_TRA_MAY) {
      try {
        await this.o.api.traMay(id)
        this.log(`[may thue] da tra may ${id}`)
        return true
      } catch (e) {
        this.log(`[may thue] tra may ${id} loi: ${loiChu(e)}`)
        await this.cho(giay * 1000)
      }
    }
    this.traLoi = id
    this.log(`[may thue] KHONG tra duoc may ${id}`)
    return false
  }

  private kiemHuy(): void {
    if (this.daHuy) throw new LoiPhien('DA_HUY', 'Đã hủy')
  }

  private async lenh(l: string): Promise<string> {
    if (!this.kenh) throw new LoiPhien('VAST_MAT_KET_NOI', 'Chưa kết nối máy thuê')
    const r = await this.kenh.chay(l)
    if (r.ma !== 0)
      throw new LoiPhien('LOI_KHONG_RO', `Lệnh trên máy thuê lỗi (${r.ma}): ${r.ra.slice(-500)}`)
    return r.ra
  }

  private batNhip(): void {
    this.dungNhip()
    const ghi = (): void => void this.kenh?.chay(`date +%s > ${D}/song`).catch(() => undefined)
    ghi()
    this.nhip = setInterval(ghi, this.o.choMs ? 200 : NHIP_MS)
  }

  private dungNhip(): void {
    if (this.nhip) clearInterval(this.nhip)
    this.nhip = null
  }

  private async moKenh(): Promise<Kenh> {
    const h = this.host as { host: string; port: number }
    return this.o.moKenh({
      host: h.host,
      port: h.port,
      maMay: this.id as number,
      daHuy: () => this.daHuy
    })
  }

  /** Noi SSH lai (dung lai may giu, hoac sau khi mat ket noi). */
  private async noiLai(): Promise<void> {
    this.kenh?.dong()
    this.kenh = null
    try {
      this.kenh = await this.moKenh()
    } catch (e) {
      this.kiemHuy()
      throw new LoiPhien('VAST_MAT_KET_NOI', 'Mất kết nối với máy thuê: ' + loiChu(e))
    }
  }

  private suKienThue(
    cb: (s: SuKien) => void,
    giai_doan: 'thue' | 'cai' | 'gui' | 'tai',
    xong?: number,
    tong?: number
  ): void {
    cb({
      loai: 'tien_do',
      buoc: 'may_thue',
      giai_doan,
      da_ton: this.daTon(),
      ...(xong !== undefined ? { xong, tong } : {})
    })
  }

  /** Lenh thue loi (vd het thoi gian) co the da tao may: tim theo nhan va tra. */
  private async traTheoNhan(nhan: string): Promise<void> {
    try {
      const ds = await this.o.api.cacMayDoimat()
      for (const m of ds.filter((x) => x.nhan === nhan)) {
        this.log(`[may thue] tra may ${m.id} tim theo nhan ${nhan}`)
        await this.o.api.traMay(m.id).catch((e) => this.log('[may thue] ' + loiChu(e)))
      }
    } catch (e) {
      this.log('[may thue] khong tim duoc may theo nhan: ' + loiChu(e))
    }
  }

  private async thueMotMay(
    may: MayChao,
    cau: { image: string; disk: number; nhan: string; onstart: string }
  ): Promise<boolean> {
    let id: number
    try {
      id = await this.o.api.thue(may.id, cau)
    } catch (e) {
      if ((e as { ma?: string }).ma === 'VAST_KEY_SAI') throw e
      this.log(`[may thue] thue may ${may.id} loi: ${loiChu(e)}`)
      await this.traTheoNhan(cau.nhan)
      return false
    }
    this.id = id
    this.may = may
    this.batDau = this.bayGio()
    this.log(`[may thue] thue may ${id} (${may.gpu}, $${may.giaGio}/h)`)
    this.kiemHuy()
    this.host = await this.choMayChay()
    if (this.host && (await this.noiDuoc(id))) return true
    this.log(`[may thue] may ${id} khong khoi dong / khong noi SSH duoc, tra may`)
    this.host = null
    this.daTonTruoc = this.daTon()
    this.batDau = 0
    await this.traMay()
    return false
  }

  /** Gan khoa SSH va noi (toi ~10 phut); loi -> false de thu may khac. Huy -> nem DA_HUY. */
  private async noiDuoc(id: number): Promise<boolean> {
    try {
      await this.o.api.ganKhoaSsh(id, this.o.khoaSsh.congKhai)
      this.kiemHuy()
      await this.noiLai()
      return true
    } catch (e) {
      this.kiemHuy()
      if ((e as { ma?: string }).ma === 'VAST_KEY_SAI') throw e
      this.log(`[may thue] may ${id}: ${loiChu(e)}`)
      return false
    }
  }

  private async thueVaCai(
    baoGia: BaoGia,
    thamSo: Record<string, unknown>,
    cb: (s: SuKien) => void
  ): Promise<void> {
    // Checkout Windows co the doi script sang CRLF: bash tren may thue se hong
    const onstart = readFileSync(path.join(this.o.thuMucScript, 'onstart.sh'), 'utf8').replace(
      /\r/g,
      ''
    )
    const gb = statSync(String(thamSo.video)).size / 1e9
    const disk = Math.max(40, Math.ceil(3 * gb) + 30)
    const nhan = 'doimat-' + randomBytes(4).toString('hex')
    const ds = [baoGia.may, ...this.ungVien.filter((m) => m.id !== baoGia.may.id)].slice(
      0,
      SO_MAY_THU
    )
    this.daTonTruoc = 0
    this.host = null
    for (const may of ds) {
      this.kiemHuy()
      this.suKienThue(cb, 'thue')
      if (await this.thueMotMay(may, { image: IMAGE_MAY_THUE, disk, nhan, onstart })) break
    }
    if (!this.host || this.id === null)
      throw new LoiPhien('VAST_KHONG_CO_MAY', 'Không thuê được máy phù hợp')
    this.batNhip()
    this.suKienThue(cb, 'cai')
    const kenh = this.kenh as Kenh
    await kenh.guiThuMuc(this.o.thuMucEngine, `${D}/app/engine`)
    await kenh.guiThuMuc(this.o.thuMucScript, `${D}/app/may_thue`)
    // Bo \r roi moi danh dau .da_gui: onstart cho dau nay moi chay canh_gac.sh
    await this.lenh(
      `for f in ${D}/app/may_thue/*.sh; do tr -d '\\r' < "$f" > "$f.t" && mv "$f.t" "$f"; done && ` +
        `echo ${this.may?.giaGio ?? 0} > ${D}/gia_gio && echo ${this.gioiHan} > ${D}/gioi_han && ` +
        `touch ${D}/app/may_thue/.da_gui && ` +
        `nohup bash ${D}/app/may_thue/cai_dat.sh > /dev/null 2>&1 < /dev/null &`
    )
    await this.choCai()
  }

  private async choMayChay(): Promise<{ host: string; port: number } | null> {
    for (let lan = 0; lan < LAN_CHO_MAY; lan++) {
      this.kiemHuy()
      const m = await this.o.api.layMay(this.id as number)
      if (m.trangThai === 'running' && m.sshHost && m.sshPort)
        return { host: m.sshHost, port: m.sshPort }
      await this.cho(10_000)
    }
    return null
  }

  private async choCai(): Promise<void> {
    for (let lan = 0; lan < LAN_CHO_CAI; lan++) {
      this.kiemHuy()
      const tt = (await this.lenh(`cat ${D}/trang_thai 2>/dev/null || true`)).trim()
      if (tt === 'san_sang') return
      if (tt === 'loi_cai') {
        const duoi = await this.lenh(`tail -n 40 ${D}/cai_dat.log 2>/dev/null || true`)
        this.log('[may thue] cai dat loi:\n' + duoi)
        throw new LoiPhien('VAST_CAI_LOI', 'Cài đặt trên máy thuê bị lỗi')
      }
      await this.cho(10_000)
    }
    throw new LoiPhien('VAST_CAI_LOI', 'Cài đặt trên máy thuê quá lâu')
  }

  private async guiJob(
    guiLen: { local: string; xa: string }[],
    thamSoXa: Record<string, unknown>,
    cb: (s: SuKien) => void
  ): Promise<void> {
    this.kiemHuy()
    await this.lenh(`rm -rf ${JOB} && mkdir -p ${JOB}`)
    const kichThuoc = guiLen.map((g) => statSync(g.local).size)
    const tong = kichThuoc.reduce((a, b) => a + b, 0)
    let truoc = 0
    for (const [i, g] of guiLen.entries()) {
      this.kiemHuy()
      await (this.kenh as Kenh).guiTep(g.local, g.xa, (x) =>
        this.suKienThue(cb, 'gui', truoc + x, tong)
      )
      truoc += kichThuoc[i]
    }
    const b64 = Buffer.from(JSON.stringify(thamSoXa), 'utf8').toString('base64')
    await this.lenh(`echo ${b64} | base64 -d > ${JOB}/tham_so.json`)
  }

  private async chayJob(baoGia: BaoGia, cb: (s: SuKien) => void): Promise<Record<string, unknown>> {
    this.kiemHuy()
    await this.lenh(`bash ${D}/app/may_thue/chay_job.sh ${JOB}/tham_so.json`)
    this.dangChayJob = true
    const batDauJob = this.bayGio()
    let viTri = 0
    let phanXong = 0
    let thayXong = false
    try {
      for (;;) {
        this.kiemHuy()
        const r = await this.docSuKien(viTri)
        viTri = r.viTri
        for (const dong of r.noiDung.split('\n')) {
          const s = this.docDong(dong)
          if (!s) continue
          if (s.loai === 'ket_qua') return s.du_lieu
          if (s.loai === 'loi') throw new LoiPhien(s.ma, s.thong_bao)
          if (s.loai === 'tien_do') {
            if (s.buoc === 'doi' && s.tong > 0)
              phanXong = (s.luot - 1 + s.xong / s.tong) / Math.max(1, s.so_luot)
            cb({ ...s, da_ton: this.daTon() } as SuKien)
          }
        }
        if (this.daTon() >= this.gioiHan) await this.hoiTien(baoGia, batDauJob, phanXong)
        // Thay xong ma chua co ket_qua: doc them mot luot (dong cuoi co the ghi sau lan doc nay)
        if (!r.noiDung && thayXong) {
          const loi = await this.lenh(`tail -c 2000 ${JOB}/loi.txt 2>/dev/null || true`)
          this.log('[may thue] engine dung khong bao ket qua:\n' + loi)
          throw new LoiPhien('LOI_KHONG_RO', 'Engine trên máy thuê dừng giữa chừng')
        }
        if (!r.noiDung) thayXong = await this.engineDaDung()
        await this.cho(2000)
      }
    } finally {
      this.dangChayJob = false
    }
  }

  private docDong(dong: string): SuKien | null {
    if (!dong.trim()) return null
    try {
      return JSON.parse(dong) as SuKien
    } catch {
      return null
    }
  }

  /** Doc su kien moi; mat ket noi -> noi lai (toi ~10 phut), job tren may thue khong dung. */
  private async docSuKien(viTri: number): Promise<{ noiDung: string; viTri: number }> {
    try {
      return await (this.kenh as Kenh).docTu(`${JOB}/su_kien.jsonl`, viTri)
    } catch (e) {
      this.kiemHuy()
      this.log('[may thue] mat ket noi, noi lai: ' + loiChu(e))
      await this.noiLai()
      return { noiDung: '', viTri }
    }
  }

  private async engineDaDung(): Promise<boolean> {
    const ra = await this.lenh(`test -f ${D}/xong && echo co || true`)
    return ra.trim() === 'co'
  }

  private async hoiTien(baoGia: BaoGia, batDauJob: number, phanXong: number): Promise<void> {
    const daChay = (this.bayGio() - batDauJob) / 60_000
    const conPhut =
      phanXong > 0.01 ? (daChay * (1 - phanXong)) / phanXong : Math.max(1, baoGia.phut)
    const them = tron2(((conPhut + 2) / 60) * (this.may?.giaGio ?? 0) * 1.2) || 0.5
    const daTon = this.daTon()
    let hen: ReturnType<typeof setTimeout> | undefined
    const hetGio = new Promise<boolean>(
      (r) => (hen = setTimeout(() => r(false), CHO_HOI_VUOT_TIEN_MS))
    )
    const dongY = await Promise.race([
      this.o.hoiVuotTien({ daTon, conPhut, them }).catch(() => false),
      hetGio
    ]).finally(() => clearTimeout(hen))
    this.kiemHuy()
    if (!dongY) {
      await (this.kenh as Kenh)
        .chay(`kill -TERM $(cat ${JOB}/pid) 2>/dev/null`)
        .catch(() => undefined)
      throw new LoiPhien('VUOT_GIOI_HAN_TIEN', `Đã tốn $${daTon}, vượt giới hạn $${this.gioiHan}`)
    }
    this.gioiHan = tron2(Math.max(this.gioiHan, daTon) + them)
    await this.lenh(`echo ${this.gioiHan} > ${D}/gioi_han`)
  }

  /** Tai ket qua ve file tam, so kich thuoc voi file tren may thue roi moi doi ten. */
  private async taiVe(xa: string, local: string, cb: (s: SuKien) => void): Promise<void> {
    this.kiemHuy()
    const tam = local + '.dang_tai'
    try {
      const kichThuocXa = Number((await this.lenh(`wc -c < '${xa}'`)).trim())
      await (this.kenh as Kenh).layTep(xa, tam, (x, t) => this.suKienThue(cb, 'tai', x, t))
      const kichThuoc = statSync(tam).size
      if (!kichThuocXa || kichThuoc !== kichThuocXa)
        throw new LoiPhien(
          'LOI_KHONG_RO',
          `File kết quả tải về không đủ (${kichThuoc}/${kichThuocXa} byte)`
        )
      this.suKienThue(cb, 'tai', 1, 1)
      renameSync(tam, local)
    } catch (e) {
      rmSync(tam, { force: true })
      throw e
    }
  }
}
