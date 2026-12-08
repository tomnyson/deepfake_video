/** Trang thai ca app + reducer thuan (luon tra object moi). */
import {
  CAI_DAT_MAC_DINH,
  type BaoGia,
  type CaiDat,
  type GiaiDoanThue,
  type KetQuaLenh,
  type QuetJson,
  type SuKienTienDo
} from '../../../shared/kieu'
import { boGop, cacThe, dauCua, gopThe, goiYChoThe, tenThe, type Gan, type Gop } from './gop_the'
import { gopHieuLuc } from './tu_gop'
import type { MauTienDo } from './uoc_tinh'

export type Buoc =
  'kiem_tra' | 'chua_cai' | 'chon_video' | 'dang_quet' | 'gan_mat' | 'dang_chay' | 'xong'
export type KetKiemAnh = 'ok' | { ma: string; thong_bao: string }
export interface LoiHienThi {
  ma: string
  thong_bao: string
  log?: string
}
export interface ChayThu {
  tu: number
  dai: number
}

export interface TrangThai {
  buoc: Buoc
  caiDat: CaiDat
  gpuCoSan: string[]
  video?: string
  quetJson?: string
  quet?: QuetJson
  gop: Gop // chi gop tay; nhom hieu luc = gopCua(s)
  gan: Gan
  boTuDong: string[] // the nguoi dung bo khoi tu gop
  kiemAnh: Record<string, KetKiemAnh> // theo duong dan anh; thieu = dang kiem
  loiThe: Record<string, { ma: string; thong_bao: string }>
  doGiongRieng: Record<string, number>
  tienDo?: SuKienTienDo
  mauTienDo: MauTienDo[]
  chayThu?: ChayThu
  ketQua?: { dauRa: string; thu?: ChayThu }
  loi?: LoiHienThi
  /** GPU thue: bao gia dang cho nguoi dung dong y */
  choBaoGia?: { baoGia: BaoGia; thamSo: Record<string, unknown>; thu?: ChayThu }
  giaiDoanThue?: GiaiDoanThue | 'doi'
  daTon?: number
  hoiVuotTien?: HoiVuotTien
  /** Gio (ms) may thue duoc giu toi sau chay thu */
  mayGiu?: number
  mayBoQuen: MayBoQuen[]
}

export interface HoiVuotTien {
  da_ton: number
  con_phut: number
  them: number
}
export interface MayBoQuen {
  id: number
  gia_gio: number
}

export const TRANG_THAI_DAU: TrangThai = {
  buoc: 'kiem_tra',
  caiDat: CAI_DAT_MAC_DINH,
  gpuCoSan: [],
  gop: [],
  gan: {},
  boTuDong: [],
  kiemAnh: {},
  loiThe: {},
  doGiongRieng: {},
  mauTienDo: [],
  mayBoQuen: []
}

export type HanhDong =
  | { loai: 'KIEM_TRA_XONG'; ket: KetQuaLenh }
  | { loai: 'CAI_DAT_DA_DOC'; caiDat: CaiDat }
  | { loai: 'DOI_CAI_DAT'; thay: Partial<CaiDat> }
  | { loai: 'CHON_VIDEO'; video: string }
  | { loai: 'QUET_LAI' }
  | { loai: 'QUET_XONG'; quetJson: string; quet: QuetJson }
  | { loai: 'GOP'; a: string; b: string }
  | { loai: 'BO_GOP'; dau: string }
  | { loai: 'CHON_ANH'; id: string; anh: string }
  | { loai: 'KIEM_ANH_XONG'; id: string; anh: string; ket: KetKiemAnh }
  | { loai: 'BO_ANH'; id: string }
  | { loai: 'BO_TU_GOP'; id: string }
  | { loai: 'DO_GIONG_RIENG'; id: string; gia_tri: number | null }
  | { loai: 'BAT_DAU_CHAY'; thu?: ChayThu }
  | { loai: 'TIEN_DO'; su_kien: SuKienTienDo; t: number }
  | { loai: 'CHAY_XONG'; dauRa: string }
  | { loai: 'LOI'; ma: string; thong_bao: string; log?: string }
  | { loai: 'DONG_LOI' }
  | { loai: 'VE_GAN_MAT' }
  | { loai: 'VE_CHON_VIDEO' }
  | { loai: 'BAO_GIA'; baoGia: BaoGia; thamSo: Record<string, unknown>; thu?: ChayThu }
  | { loai: 'HUY_BAO_GIA' }
  | { loai: 'HOI_VUOT_TIEN'; hoi: HoiVuotTien | null }
  | { loai: 'MAY_GIU'; den: number | null }
  | { loai: 'MAY_BO_QUEN'; may: MayBoQuen[] }

const TOI_DA_MAU = 200

const duAnMoi = (s: TrangThai): TrangThai => ({
  ...s,
  quetJson: undefined,
  quet: undefined,
  gop: [],
  gan: {},
  boTuDong: [],
  kiemAnh: {},
  loiThe: {},
  doGiongRieng: {},
  tienDo: undefined,
  mauTienDo: [],
  chayThu: undefined,
  ketQua: undefined,
  loi: undefined
})

function boKhoa<T>(o: Record<string, T>, khoa: string): Record<string, T> {
  return Object.fromEntries(Object.entries(o).filter(([k]) => k !== khoa))
}

function veSauLoi(buoc: Buoc): Buoc {
  if (buoc === 'dang_quet') return 'chon_video'
  if (buoc === 'dang_chay') return 'gan_mat'
  if (buoc === 'kiem_tra') return 'chua_cai'
  return buoc
}

export function rutGon(s: TrangThai, h: HanhDong): TrangThai {
  switch (h.loai) {
    case 'KIEM_TRA_XONG':
      return h.ket.ok
        ? {
            ...s,
            buoc: 'chon_video',
            gpuCoSan: [...(h.ket.du_lieu?.gpu_co_san ?? [])],
            loi: undefined
          }
        : {
            ...s,
            buoc: 'chua_cai',
            loi: { ma: h.ket.ma, thong_bao: h.ket.thong_bao, log: h.ket.log }
          }
    case 'CAI_DAT_DA_DOC':
      return { ...s, caiDat: { ...h.caiDat } }
    case 'DOI_CAI_DAT':
      return { ...s, caiDat: { ...s.caiDat, ...h.thay } }
    case 'CHON_VIDEO':
      return { ...duAnMoi(s), buoc: 'dang_quet', video: h.video }
    case 'QUET_LAI':
      return { ...duAnMoi(s), buoc: 'dang_quet' }
    case 'QUET_XONG':
      return {
        ...s,
        buoc: 'gan_mat',
        quetJson: h.quetJson,
        quet: h.quet,
        boTuDong: [],
        tienDo: undefined
      }
    case 'GOP': {
      if (!s.quet) return s
      const r = gopThe(s.quet, s.gop, s.gan, h.a, h.b)
      return { ...s, gop: r.gop, gan: r.gan }
    }
    case 'BO_GOP': {
      const r = boGop(s.gop, s.gan, h.dau)
      // nguoi dung da noi "khong phai mot nguoi": thanh vien khong duoc tu gop lai
      const thanhVien = (s.gop.find((n) => n[0] === h.dau) ?? []).slice(1)
      const boTuDong = [...s.boTuDong, ...thanhVien.filter((id) => !s.boTuDong.includes(id))]
      return { ...s, gop: r.gop, gan: r.gan, boTuDong }
    }
    case 'CHON_ANH': {
      const id = dauCua(gopCua(s), h.id) // the co the vua bi gop khi hop thoai chon anh dang mo
      return {
        ...s,
        gan: { ...s.gan, [id]: h.anh },
        kiemAnh: boKhoa(s.kiemAnh, h.anh),
        loiThe: boKhoa(s.loiThe, id)
      }
    }
    case 'KIEM_ANH_XONG': {
      const kiemAnh = { ...s.kiemAnh, [h.anh]: h.ket }
      if (h.ket === 'ok') return { ...s, kiemAnh }
      const conDung = Object.values(s.gan).includes(h.anh)
      if (!conDung) return { ...s, kiemAnh }
      return {
        ...s,
        kiemAnh,
        gan: Object.fromEntries(Object.entries(s.gan).filter(([, a]) => a !== h.anh)),
        loiThe: { ...s.loiThe, [dauCua(gopCua(s), h.id)]: h.ket }
      }
    }
    case 'BO_TU_GOP':
      return s.boTuDong.includes(h.id) ? s : { ...s, boTuDong: [...s.boTuDong, h.id] }
    case 'BO_ANH':
      return { ...s, gan: boKhoa(s.gan, h.id), loiThe: boKhoa(s.loiThe, h.id) }
    case 'DO_GIONG_RIENG':
      return {
        ...s,
        doGiongRieng:
          h.gia_tri === null
            ? boKhoa(s.doGiongRieng, h.id)
            : { ...s.doGiongRieng, [h.id]: h.gia_tri }
      }
    case 'BAT_DAU_CHAY':
      return {
        ...s,
        buoc: 'dang_chay',
        chayThu: h.thu,
        tienDo: undefined,
        mauTienDo: [],
        ketQua: undefined,
        loi: undefined,
        choBaoGia: undefined,
        giaiDoanThue: undefined,
        daTon: undefined,
        hoiVuotTien: undefined
      }
    case 'TIEN_DO': {
      const e = h.su_kien
      if (e.buoc === 'may_thue')
        return { ...s, giaiDoanThue: e.giai_doan, daTon: e.da_ton, tienDo: e }
      if (e.buoc !== 'doi') return { ...s, tienDo: e }
      const mau = { t: h.t, luot: e.luot, so_luot: e.so_luot, xong: e.xong, tong: e.tong }
      const thue = e.da_ton === undefined ? {} : { giaiDoanThue: 'doi' as const, daTon: e.da_ton }
      return { ...s, ...thue, tienDo: e, mauTienDo: [...s.mauTienDo, mau].slice(-TOI_DA_MAU) }
    }
    case 'BAO_GIA':
      return { ...s, choBaoGia: { baoGia: h.baoGia, thamSo: h.thamSo, thu: h.thu } }
    case 'HUY_BAO_GIA':
      return { ...s, choBaoGia: undefined }
    case 'HOI_VUOT_TIEN':
      return { ...s, hoiVuotTien: h.hoi ?? undefined }
    case 'MAY_GIU':
      return { ...s, mayGiu: h.den ?? undefined }
    case 'MAY_BO_QUEN':
      return { ...s, mayBoQuen: [...h.may] }
    case 'CHAY_XONG':
      return { ...s, buoc: 'xong', ketQua: { dauRa: h.dauRa, thu: s.chayThu }, tienDo: undefined }
    case 'LOI':
      return {
        ...s,
        buoc: veSauLoi(s.buoc),
        tienDo: undefined,
        hoiVuotTien: undefined,
        loi: h.ma === 'DA_HUY' ? undefined : { ma: h.ma, thong_bao: h.thong_bao, log: h.log }
      }
    case 'DONG_LOI':
      return { ...s, loi: undefined }
    case 'VE_GAN_MAT':
      return { ...s, buoc: 'gan_mat', ketQua: undefined }
    case 'VE_CHON_VIDEO':
      return { ...duAnMoi(s), buoc: 'chon_video', video: undefined }
  }
}

export function trangThaiAnh(s: TrangThai, id: string): 'dang_kiem' | KetKiemAnh | undefined {
  const anh = s.gan[id]
  if (anh === undefined) return s.loiThe[id]
  return s.kiemAnh[anh] ?? 'dang_kiem'
}

export function coTheChay(s: TrangThai): boolean {
  const anh = Object.values(s.gan)
  return anh.length > 0 && anh.every((a) => s.kiemAnh[a] === 'ok')
}

export function canhBaoTruocKhiChay(s: TrangThai): string[] {
  if (!s.quet) return []
  const quet = s.quet
  const gop = gopCua(s)
  return cacThe(quet, gop)
    .filter(
      (t) =>
        t.dau.id in s.gan && goiYChoThe(quet, gop, t.dau.id).some((g) => !s.boTuDong.includes(g.id))
    )
    .map((t) => `${tenThe(t.dau.id)} có thể còn ở thẻ khác — chưa gộp thì mặt có thể chớp.`)
}

/** Nhom hieu luc = gop tay + tu gop quanh the da gan anh. */
export function gopCua(s: TrangThai): Gop {
  return s.quet ? gopHieuLuc(s.quet, s.gop, s.gan, s.boTuDong, Object.keys(s.loiThe)) : s.gop
}
