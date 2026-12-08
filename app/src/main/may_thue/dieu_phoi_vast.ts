/** Dieu phoi che do GPU thue trong main process: key, bao gia, chay, giu may, may bo quen. */
import { appendFileSync, readFileSync, statSync } from 'fs'
import path from 'path'
import type { BaoGia, KetQuaLenh, SuKien } from '../../shared/kieu'
import { cheKey } from './che_key'
import type { Kenh } from './kenh'
import { KenhCucBo } from './kenh_cuc_bo'
import { KenhSsh, taoKhoaSsh } from './kenh_ssh'
import { KhoKey, type MaHoa } from './kho_key'
import { type MoKenh, PhienThue, type ApiThue } from './phien_thue'
import { VastApi } from './vast_api'

export type ApiDieuPhoi = ApiThue & Pick<VastApi, 'cacMayDoimat'>

export type KetQuaKey = { ok: true; soDu: number } | { ok: false; ma: string; thong_bao: string }
export type KetQuaBaoGia =
  { ok: true; baoGia: BaoGia } | { ok: false; ma: string; thong_bao: string }

export interface MoiTruongVast {
  thuMucDuLieu: string
  thuMucScript: string
  thuMucEngine: string
  maHoa: MaHoa
  guiSuKien: (s: unknown) => void
  fileLog?: string
  taoApi?: (key: string) => ApiDieuPhoi
  moKenh?: (o: MoKenh, khoaRieng: string) => Promise<Kenh>
}

/** Bao gia qua 10 phut thi phai xem lai (gia may thay doi) */
const HAN_BAO_GIA_MS = 600_000
const KEY_HOP_LE = /^[A-Za-z0-9_-]{8,200}$/

/** So khung can doi, so luot (nguoi duoc gan) va dung luong video (MB) cho bao gia. */
export function thongSoJob(thamSo: Record<string, unknown>): {
  soKhung: number
  soLuot: number
  dungLuongMb: number
} {
  const quet = JSON.parse(readFileSync(String(thamSo.quet), 'utf8')) as {
    video?: { tong_khung?: number; fps?: number }
  }
  const thu = thamSo.thu as { dai?: number } | undefined
  const fps = Number(quet.video?.fps) || 25
  const soKhung = thu?.dai ? Math.ceil(thu.dai * fps) : Number(quet.video?.tong_khung) || 0
  return {
    soKhung,
    soLuot: Math.max(1, Object.keys((thamSo.gan ?? {}) as object).length),
    dungLuongMb: statSync(String(thamSo.video)).size / 1e6
  }
}

function moKenhMacDinh(o: MoKenh, khoaRieng: string): Promise<Kenh> {
  const cucBo = process.env.DOIMAT_KENH_CUC_BO
  if (cucBo) return Promise.resolve(new KenhCucBo(cucBo))
  return KenhSsh.noi({ ...o, khoaRieng })
}

export class DieuPhoiVast {
  private readonly kho: KhoKey
  private phien: PhienThue | null = null
  /** Key cua phien hien tai: doi key thi tao phien moi */
  private keyPhien: string | null = null
  /** May bo quen vua liet ke: chi cho tra nhung may nay */
  private boQuenDaLiet = new Set<number>()
  private dangChay = false
  private choTraLoi: ((dongY: boolean) => void) | null = null
  private henTraMay: ReturnType<typeof setTimeout> | null = null
  private baoGiaCuoi: { thamSo: string; baoGia: BaoGia; luc: number } | null = null

  constructor(private readonly m: MoiTruongVast) {
    this.kho = new KhoKey(path.join(m.thuMucDuLieu, 'vast_key.bin'), m.maHoa)
  }

  private api(key: string): ApiDieuPhoi {
    return this.m.taoApi?.(key) ?? new VastApi(key)
  }

  private loi(e: unknown, key: string | null): { ok: false; ma: string; thong_bao: string } {
    const ma = (e as { ma?: string })?.ma ?? 'LOI_KHONG_RO'
    return { ok: false, ma, thong_bao: cheKey(String((e as Error)?.message ?? e), key) }
  }

  private ghiLog(dong: string): void {
    if (!this.m.fileLog) return
    try {
      appendFileSync(
        this.m.fileLog,
        `${new Date().toISOString()} ${cheKey(dong, this.kho.doc())}\n`
      )
    } catch {
      // log khong ghi duoc khong lam hong lan chay
    }
  }

  async luuKey(nhap: string): Promise<KetQuaKey> {
    const key = String(nhap ?? '').trim()
    if (!KEY_HOP_LE.test(key))
      return { ok: false, ma: 'VAST_KEY_SAI', thong_bao: 'API key vast.ai không đúng dạng' }
    try {
      const soDu = await this.api(key).soDu()
      this.kho.luu(key)
      return { ok: true, soDu }
    } catch (e) {
      if ((e as Error)?.message === 'KHONG_LUU_DUOC_KEY')
        return {
          ok: false,
          ma: 'KHONG_LUU_DUOC_KEY',
          thong_bao: 'Máy này không cho lưu key an toàn'
        }
      return this.loi(e, key)
    }
  }

  async trangThai(): Promise<{ coKey: boolean; soDu?: number; loi?: string }> {
    const key = this.kho.doc()
    if (!key) return { coKey: false }
    try {
      return { coKey: true, soDu: await this.api(key).soDu() }
    } catch (e) {
      return { coKey: true, loi: this.loi(e, key).ma }
    }
  }

  xoaKey(): void {
    this.kho.xoa()
  }

  /** Dang chay hoac dang giu may: dong app phai hoi */
  dangBan(): boolean {
    return this.dangChay || !!this.phien?.dangGiu()
  }

  daTon(): number {
    return this.phien?.daTon() ?? 0
  }

  /** Giu mot phien cho cung key: bao gia luu danh sach may ung vien cho lan chay sau. */
  private phienCho(key: string, gioiHan: number): PhienThue {
    if (this.phien && (this.keyPhien === key || this.phien.dangGiu() || this.dangChay)) {
      this.phien.datGioiHan(gioiHan)
      return this.phien
    }
    const khoa = taoKhoaSsh(this.m.thuMucDuLieu)
    const moKenh = this.m.moKenh ?? moKenhMacDinh
    this.keyPhien = key
    this.phien = new PhienThue({
      api: this.api(key),
      moKenh: (o) => moKenh(o, khoa.rieng),
      thuMucScript: this.m.thuMucScript,
      thuMucEngine: this.m.thuMucEngine,
      khoaSsh: khoa,
      gioiHan,
      hoiVuotTien: (t) =>
        new Promise<boolean>((traLoi) => {
          this.choTraLoi = traLoi
          this.m.guiSuKien({
            loai: 'hoi_vuot_tien',
            da_ton: t.daTon,
            con_phut: t.conPhut,
            them: t.them
          })
        }),
      ghiLog: (d) => this.ghiLog(d),
      fileLog: this.m.fileLog
    })
    return this.phien
  }

  async baoGia(thamSo: Record<string, unknown>, gioiHan: number): Promise<KetQuaBaoGia> {
    const key = this.kho.doc()
    if (!key) return { ok: false, ma: 'VAST_KEY_SAI', thong_bao: 'Chưa nhập API key vast.ai' }
    try {
      const t = thongSoJob(thamSo)
      const phien = this.phienCho(key, gioiHan)
      const baoGia = await phien.baoGia(thamSo, t.soKhung, t.soLuot, t.dungLuongMb)
      this.baoGiaCuoi = { thamSo: JSON.stringify(thamSo), baoGia, luc: Date.now() }
      return { ok: true, baoGia }
    } catch (e) {
      return this.loi(e, key)
    }
  }

  /**
   * Chay theo bao gia cuoi cung main da tinh cho dung thamSo nay (renderer chi xac nhan,
   * khong gui bao gia: object tu renderer co the bi sua de vuot gioi han).
   */
  async chay(
    thamSo: Record<string, unknown>,
    gioiHan: number,
    cb: (s: SuKien) => void
  ): Promise<KetQuaLenh> {
    const key = this.kho.doc()
    const log = this.m.fileLog ?? ''
    if (!key) return { ok: false, ma: 'VAST_KEY_SAI', thong_bao: 'Chưa nhập API key vast.ai', log }
    if (this.dangChay)
      return { ok: false, ma: 'DANG_CHAY', thong_bao: 'Đang chạy trên máy thuê', log }
    const bg = this.baoGiaCuoi
    this.baoGiaCuoi = null
    if (!bg || bg.thamSo !== JSON.stringify(thamSo) || Date.now() - bg.luc > HAN_BAO_GIA_MS)
      return { ok: false, ma: 'THAM_SO_SAI', thong_bao: 'Cần xem báo giá lại trước khi chạy', log }
    const baoGia = bg.baoGia
    if (baoGia.vuotGioiHan)
      return { ok: false, ma: 'VUOT_GIOI_HAN_TIEN', thong_bao: 'Ước tính vượt giới hạn tiền', log }
    if (baoGia.thieuTien)
      return { ok: false, ma: 'VAST_HET_TIEN', thong_bao: 'Tài khoản vast.ai không đủ tiền', log }
    this.huyHenTraMay()
    const phien = this.phienCho(key, gioiHan)
    this.dangChay = true
    try {
      const kq = await phien.chay(thamSo, baoGia, !!thamSo.thu, cb)
      return kq.ok ? kq : { ...kq, thong_bao: cheKey(kq.thong_bao, key) }
    } finally {
      this.dangChay = false
      this.choTraLoi?.(false)
      this.choTraLoi = null
      this.baoMayGiu()
      this.baoTraMayLoi()
    }
  }

  private huyHenTraMay(): void {
    if (this.henTraMay) clearTimeout(this.henTraMay)
    this.henTraMay = null
  }

  /** Bao renderer may dang giu (hoac khong) va hen tra may khi het gio giu. */
  private baoMayGiu(): void {
    const giu = this.phien?.dangGiu() ?? null
    this.m.guiSuKien({ loai: 'may_giu', den: giu?.den ?? null })
    this.huyHenTraMay()
    if (giu)
      this.henTraMay = setTimeout(() => void this.traMay(), Math.max(0, giu.den - Date.now()))
  }

  /** Tra may that bai sau nhieu lan: bao renderer de hien may bo quen va nut tra may. */
  private baoTraMayLoi(): void {
    const id = this.phien?.layMayTraLoi() ?? null
    if (id !== null) this.m.guiSuKien({ loai: 'tra_may_loi', id })
  }

  traLoiVuotTien(dongY: boolean): void {
    this.choTraLoi?.(dongY === true)
    this.choTraLoi = null
  }

  async huy(): Promise<void> {
    this.choTraLoi?.(false)
    this.choTraLoi = null
    await this.phien?.huy()
  }

  async traMay(): Promise<void> {
    this.huyHenTraMay()
    await this.phien?.traMay()
    this.m.guiSuKien({ loai: 'may_giu', den: null })
    this.baoTraMayLoi()
  }

  async mayBoQuen(): Promise<{ id: number; gia_gio: number }[]> {
    const key = this.kho.doc()
    if (!key) return []
    try {
      const cuaMinh = this.phien?.maMay() ?? null
      const ds = (await this.api(key).cacMayDoimat()).filter((m) => m.id !== cuaMinh)
      this.boQuenDaLiet = new Set(ds.map((m) => m.id))
      return ds.map((m) => ({ id: m.id, gia_gio: m.giaGio }))
    } catch (e) {
      this.ghiLog('[may thue] khong liet ke duoc may: ' + String((e as Error)?.message ?? e))
      return []
    }
  }

  async traMayBoQuen(id: number): Promise<void> {
    const key = this.kho.doc()
    if (!key || !this.boQuenDaLiet.has(id) || id === this.phien?.maMay()) return
    await this.api(key).traMay(id)
    this.boQuenDaLiet.delete(id)
  }
}
