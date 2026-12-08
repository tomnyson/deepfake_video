/** Dung tham so cho lenh doi cua engine, va gio bat dau mac dinh cua chay thu. */
import { DAI_CHAY_THU, type CaiDat, type QuetJson } from '../../../shared/kieu'
import { dauCua, type Gan, type Gop } from './gop_the'

export interface DauVaoJob {
  quetJson: string
  quet: QuetJson
  gop: Gop
  gan: Gan
  caiDat: CaiDat
  doGiongRieng: Record<string, number>
  dauRa: string
  thu?: { tu: number; dai: number }
}

export function taoThamSoDoi(o: DauVaoJob): Record<string, unknown> {
  // engine tra THAM_SO_SAI neu nhan id da bi gop: luon dung id dau nhom
  const gan = Object.fromEntries(Object.entries(o.gan).map(([id, a]) => [dauCua(o.gop, id), a]))
  const t: Record<string, unknown> = {
    quet: o.quetJson,
    video: o.quet.video.duong_dan,
    dau_ra: o.dauRa,
    gan,
    gop: o.gop.filter((n) => n.length >= 2),
    do_giong: o.caiDat.do_giong,
    do_giong_rieng: Object.fromEntries(
      Object.entries(o.doGiongRieng)
        .map(([id, v]) => [dauCua(o.gop, id), v] as const)
        .filter(([id]) => id in gan)
    ),
    chat_luong: o.caiDat.chat_luong,
    so_luong: o.caiDat.so_luong,
    lam_net_mat: o.caiDat.lam_net_mat
  }
  if (o.caiDat.gpu) t.gpu = o.caiDat.gpu
  if (o.thu) t.thu = { ...o.thu }
  return t
}

export function thoiLuong(quet: QuetJson): number {
  return quet.video.fps > 0 ? quet.video.tong_khung / quet.video.fps : 0
}

export function macDinhTu(quet: QuetJson, gan: Gan): number {
  const duocGan = quet.nguoi.filter((n) => n.id in gan).sort((a, b) => b.so_lan - a.so_lan)[0]
  if (!duocGan || quet.video.fps <= 0) return 0
  const toiDa = Math.max(0, thoiLuong(quet) - DAI_CHAY_THU)
  return Math.floor(Math.min(toiDa, Math.max(0, duocGan.tham_chieu.khung / quet.video.fps - 2)))
}

export function docMmSs(chuoi: string): number | null {
  const s = chuoi.trim()
  if (/^\d+$/.test(s)) return Number(s)
  const m = /^(?:(\d+):)?(\d+):(\d{1,2})$/.exec(s)
  if (!m) return null
  const [gio, phut, giay] = [Number(m[1] ?? 0), Number(m[2]), Number(m[3])]
  if (giay >= 60 || (m[1] !== undefined && phut >= 60)) return null
  return gio * 3600 + phut * 60 + giay
}

export function vietMmSs(giay: number): string {
  const g = Math.max(0, Math.floor(giay))
  const h = Math.floor(g / 3600)
  const p = Math.floor((g % 3600) / 60)
  const s = String(g % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(p).padStart(2, '0')}:${s}` : `${String(p).padStart(2, '0')}:${s}`
}
