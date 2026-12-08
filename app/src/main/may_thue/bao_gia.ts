/** Uoc tinh thoi gian va tien cho mot lan chay tren may thue. */
import type { MayChao } from '../../shared/kieu'

/** Khung/giay doi mat theo gpu_name cua vast (uoc tinh ban dau, cap nhat bang so do thuc te sau). */
export const TOC_DO_GPU: Record<string, number> = {
  'RTX 3090': 40,
  'RTX 4090': 70,
  'RTX A5000': 35,
  'RTX A6000': 45,
  A100: 70,
  L40S: 70
}
export const TOC_DO_MAC_DINH = 30
/** Phut cai FaceFusion + model tren may moi */
export const PHUT_CAI = 7

function tocDo(gpu: string): number {
  if (TOC_DO_GPU[gpu]) return TOC_DO_GPU[gpu]
  const khop = Object.keys(TOC_DO_GPU).find((k) => gpu.includes(k))
  return khop ? TOC_DO_GPU[khop] : TOC_DO_MAC_DINH
}

export function uocTinh(o: {
  soKhung: number
  soLuot: number
  may: MayChao
  dungLuongMb: number
  /** May da cai san (dang giu sau chay thu) -> khong tinh PHUT_CAI */
  daCai?: boolean
}): { phut: number; tien: number } {
  const mang = Math.max(1, Math.min(o.may.inetUp, o.may.inetDown))
  const phut =
    (o.daCai ? 0 : PHUT_CAI) +
    (o.soKhung * Math.max(1, o.soLuot)) / tocDo(o.may.gpu) / 60 +
    (2 * o.dungLuongMb) / mang / 60 +
    1
  const tien = Math.ceil((phut / 60) * o.may.giaGio * 100 - 1e-9) / 100
  return { phut, tien }
}
