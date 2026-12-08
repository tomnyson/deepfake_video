/**
 * Mot lan thue may vast.ai: thue -> cai -> gui -> chay engine -> tai ve -> tra may.
 * Moi loi / huy sau khi da co may deu tra may (tru khi dang giu may sau chay thu).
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

export type ApiThue = Pick<VastApi, 'soDu' | 'timMay' | 'thue' | 'ganKhoaSsh' | 'layMay' | 'traMay'>

export const IMAGE_MAY_THUE = 'nvidia/cuda:12.8.1-cudnn-runtime-ubuntu24.04'
export const GIU_SAU_CHAY_THU_GIAY = 900
const D = '/doimat'
const JOB = `${D}/job`
const SO_MAY_THU = 3
/** So lan hoi (moi lan ~10 s): cho may chay 10 phut, cho cai 40 phut */
const LAN_CHO_MAY = 60
const LAN_CHO_CAI = 240
const CHO_HOI_VUOT_TIEN_MS = 600_000

export interface HoiVuotTien {
  daTon: number
  conPhut: number
  them: number
}

export interface TuyChonPhien {
  api: ApiThue
  moKenh: (host: string, port: number) => Promise<Kenh>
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

export class PhienThue {
  private id: number | null = null
  private may: MayChao | null = null
  private batDau = 0
  private kenh: Kenh | null = null
  private host: { host: string; port: number } | null = null
  private giu: { den: number } | null = null
  private ungVien: MayChao[] = []
  private gioiHan: number
  private daHuy = false
  private dangChayJob = false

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
    if (!this.may || !this.batDau) return 0
    return tron2(((this.bayGio() - this.batDau) / 3_600_000) * this.may.giaGio)
  }

  dangGiu(): { den: number } | null {
    return this.giu ? { ...this.giu } : null
  }

  dangThue(): boolean {
    return this.id !== null
  }

  maMay(): number | null {
    return this.id
  }

  async baoGia(
    _thamSo: Record<string, unknown>,
    soKhung: number,
    soLuot: number,
    dungLuongMb: number
  ): Promise<BaoGia> {
    let may = this.giu && this.may
    if (!may) {
      this.ungVien = await this.o.api.timMay()
      if (!this.ungVien.length)
        throw new LoiVast('VAST_KHONG_CO_MAY', 'Không có máy vast.ai phù hợp')
      may = this.ungVien[0]
    }
    const { phut, tien } = uocTinh({ soKhung, soLuot, may, dungLuongMb, daCai: !!this.giu })
    const soDu = await this.o.api.soDu()
    const daTon = this.giu ? this.daTon() : 0
    return {
      may,
      phut,
      tien,
      soDu,
      daTon,
      gioiHan: this.gioiHan,
      vuotGioiHan: daTon + tien > this.gioiHan,
      thieuTien: soDu < tien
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
    try {
      if (this.giu) {
        this.giu = null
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
      const thongBao = this.daHuy ? 'Đã hủy' : String((e as Error)?.message ?? e)
      this.log(`[may thue] loi ${ma}: ${thongBao}`)
      await this.traMay()
      return { ok: false, ma, thong_bao: thongBao, log }
    }
  }

  /** Huy: dung engine tren may thue; vong cho trong chay() se tra may. Dang giu may -> tra ngay. */
  async huy(): Promise<void> {
    this.daHuy = true
    if (this.dangChayJob && this.kenh) {
      await this.kenh.chay(`kill -TERM $(cat ${JOB}/pid) 2>/dev/null`).catch(() => undefined)
    } else if (this.giu) {
      await this.traMay()
    } else {
      this.kenh?.dong()
    }
  }

  async traMay(): Promise<void> {
    const id = this.id
    this.id = null
    this.giu = null
    this.dangChayJob = false
    this.kenh?.dong()
    this.kenh = null
    if (id === null) return
    for (let lan = 0; lan < 3; lan++) {
      try {
        await this.o.api.traMay(id)
        this.log(`[may thue] da tra may ${id}`)
        return
      } catch (e) {
        this.log(`[may thue] tra may ${id} loi: ${String((e as Error)?.message ?? e)}`)
        await this.cho(2000)
      }
    }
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

  private async thueVaCai(
    baoGia: BaoGia,
    thamSo: Record<string, unknown>,
    cb: (s: SuKien) => void
  ): Promise<void> {
    const onstart = readFileSync(path.join(this.o.thuMucScript, 'onstart.sh'), 'utf8')
    const gb = statSync(String(thamSo.video)).size / 1e9
    const disk = Math.max(40, Math.ceil(3 * gb) + 30)
    const nhan = 'doimat-' + randomBytes(4).toString('hex')
    const ds = [baoGia.may, ...this.ungVien.filter((m) => m.id !== baoGia.may.id)].slice(
      0,
      SO_MAY_THU
    )
    for (const may of ds) {
      this.kiemHuy()
      this.suKienThue(cb, 'thue')
      this.id = await this.o.api.thue(may.id, { image: IMAGE_MAY_THUE, disk, nhan, onstart })
      this.may = may
      this.batDau = this.bayGio()
      this.log(`[may thue] thue may ${this.id} (${may.gpu}, $${may.giaGio}/h)`)
      this.host = await this.choMayChay()
      if (this.host) break
      this.log(`[may thue] may ${this.id} khong khoi dong duoc, tra may`)
      await this.traMay()
    }
    if (!this.host || this.id === null)
      throw new LoiPhien('VAST_KHONG_CO_MAY', 'Không thuê được máy phù hợp')
    await this.o.api.ganKhoaSsh(this.id, this.o.khoaSsh.congKhai)
    this.kiemHuy()
    this.kenh = await this.o.moKenh(this.host.host, this.host.port)
    this.suKienThue(cb, 'cai')
    await this.kenh.guiThuMuc(this.o.thuMucEngine, `${D}/app/engine`)
    await this.kenh.guiThuMuc(this.o.thuMucScript, `${D}/app/may_thue`)
    await this.lenh(
      `echo ${this.may?.giaGio ?? 0} > ${D}/gia_gio && echo ${this.gioiHan} > ${D}/gioi_han && ` +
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

  /** Doc su kien moi; mat ket noi -> noi lai (moKenh tu thu lai), job tren may thue khong dung. */
  private async docSuKien(viTri: number): Promise<{ noiDung: string; viTri: number }> {
    try {
      return await (this.kenh as Kenh).docTu(`${JOB}/su_kien.jsonl`, viTri)
    } catch (e) {
      this.kiemHuy()
      this.log('[may thue] mat ket noi, noi lai: ' + String((e as Error)?.message ?? e))
      this.kenh?.dong()
      try {
        this.kenh = await this.o.moKenh(this.host!.host, this.host!.port)
      } catch {
        throw new LoiPhien('VAST_MAT_KET_NOI', 'Mất kết nối với máy thuê')
      }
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

  private async taiVe(xa: string, local: string, cb: (s: SuKien) => void): Promise<void> {
    this.kiemHuy()
    const tam = local + '.dang_tai'
    try {
      await (this.kenh as Kenh).layTep(xa, tam, (x, t) => this.suKienThue(cb, 'tai', x, t))
      this.suKienThue(cb, 'tai', 1, 1)
      renameSync(tam, local)
    } catch (e) {
      rmSync(tam, { force: true })
      throw e
    }
  }
}
