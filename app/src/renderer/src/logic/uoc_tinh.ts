/** Uoc tinh thoi gian con lai (giay) tu cac mau tien do doi. */
export interface MauTienDo {
  t: number // giay
  luot: number
  so_luot: number
  xong: number
  tong: number
}

const CUA_SO = 30

export function conLai(mau: MauTienDo[]): number | null {
  const cuoi = mau[mau.length - 1]
  if (!cuoi) return null
  const cung = mau.filter((m) => m.luot === cuoi.luot && m.t >= cuoi.t - CUA_SO)
  const dau = cung[0]
  if (cung.length < 2 || cuoi.t <= dau.t) return null
  const tocDo = (cuoi.xong - dau.xong) / (cuoi.t - dau.t)
  if (tocDo <= 0) return null
  return Math.round((cuoi.tong - cuoi.xong + (cuoi.so_luot - cuoi.luot) * cuoi.tong) / tocDo)
}
