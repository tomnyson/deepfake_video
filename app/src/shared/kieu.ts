/** Kieu du lieu dung chung giua main, preload va renderer. Khoa JSON giu nguyen nhu engine. */

export type Lenh = 'kiem_tra' | 'quet' | 'kiem_anh' | 'doi'

export type SuKien =
  | { loai: 'bat_dau'; lenh: Lenh }
  | { loai: 'tien_do'; buoc: 'quet'; xong: number; tong: number }
  | { loai: 'tien_do'; buoc: 'lam_nong' }
  | {
      loai: 'tien_do'
      buoc: 'doi'
      luot: number
      so_luot: number
      nguoi: string
      xong: number
      tong: number
      /** Chi co khi chay tren may thue: USD da ton tu luc thue */
      da_ton?: number
    }
  | {
      loai: 'tien_do'
      buoc: 'may_thue'
      giai_doan: GiaiDoanThue
      xong?: number
      tong?: number
      da_ton: number
    }
  | { loai: 'ket_qua'; du_lieu: Record<string, unknown> }
  | { loai: 'loi'; ma: string; thong_bao: string }

export type GiaiDoanThue = 'thue' | 'cai' | 'gui' | 'tai'

export type SuKienTienDo = Extract<SuKien, { loai: 'tien_do' }>

export type KetQuaLenh =
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  | { ok: true; du_lieu: any; log: string }
  | { ok: false; ma: string; thong_bao: string; log: string }

export interface Nguoi {
  id: string
  so_lan: number
  anh_dai_dien: string
  canh_mau: { khung: number; anh: string }[]
  tham_chieu: { khung: number; vi_tri: number }
}

export interface GoiYGop {
  a: string
  b: string
  khoang_cach: number
}

export interface QuetJson {
  phien_ban: number
  video: { duong_dan: string; ma: string; fps: number; tong_khung: number }
  nguoi: Nguoi[]
  nguoi_it: { so_lan: number }
  goi_y_gop: GoiYGop[]
  /** cap the tung o cung 1 khung: chac chan khac nguoi (thieu o quet.json cu) */
  cung_khung?: [string, string][]
}

export interface CaiDat {
  dong_y_su_dung: boolean
  do_giong: number
  chat_luong: number
  so_luong: number
  gpu: string
  nguong: number
  lam_net_mat: boolean
  /** Noi chay buoc doi mat: may nguoi dung hay GPU thue vast.ai */
  che_do: CheDo
  /** Gioi han tien (USD) cho mot lan thue may */
  gioi_han_tien: number
  /** Da dong y loi bao quyen rieng tu khi dung GPU thue */
  dong_y_vast: boolean
}

export type CheDo = 'may_nay' | 'vast'

export const CAI_DAT_MAC_DINH: CaiDat = {
  dong_y_su_dung: false,
  do_giong: 0.4,
  chat_luong: 90,
  so_luong: 4,
  gpu: '',
  nguong: 0.38,
  lam_net_mat: false,
  che_do: 'may_nay',
  gioi_han_tien: 5,
  dong_y_vast: false
}

export const DAI_CHAY_THU = 10

/** API preload dua vao window.doimat. */
export interface DoiMatApi {
  kiemTra(): Promise<KetQuaLenh>
  chonVideo(): Promise<string | null>
  chonAnh(): Promise<string | null>
  chonNoiLuu(macDinh: string): Promise<string | null>
  duongDanCuaTep(file: File): string
  choPhep(duongDan: string): Promise<void>
  urlTep(duongDan: string): string
  quet(video: string, tuyChon: { nguong?: number; gpu?: string }): Promise<KetQuaLenh>
  kiemAnh(anh: string, gpu?: string): Promise<KetQuaLenh>
  doi(thamSo: object): Promise<KetQuaLenh>
  huy(): Promise<void>
  docQuet(duongDan: string): Promise<QuetJson>
  thuMucDuAn(video: string): Promise<string>
  tenKetQua(video: string): Promise<string>
  moThuMuc(duongDan: string): Promise<void>
  moLog(duongDan: string): Promise<void>
  docCaiDat(): Promise<CaiDat>
  ghiCaiDat(c: CaiDat): Promise<void>
  khiCoSuKien(cb: (s: SuKien | SuKienVast) => void): () => void
  luuKeyVast(
    key: string
  ): Promise<{ ok: true; soDu: number } | { ok: false; ma: string; thong_bao: string }>
  trangThaiVast(): Promise<{ coKey: boolean; soDu?: number; loi?: string }>
  xoaKeyVast(): Promise<void>
  baoGiaVast(
    thamSo: object
  ): Promise<{ ok: true; baoGia: BaoGia } | { ok: false; ma: string; thong_bao: string }>
  traMayThue(): Promise<void>
  traLoiVuotTien(dongY: boolean): Promise<void>
  mayBoQuen(): Promise<{ id: number; gia_gio: number }[]>
  traMayBoQuen(id: number): Promise<void>
  moTrangKeyVast(): Promise<void>
}

/** Su kien rieng cua che do GPU thue (ngoai luong su kien engine). */
export type SuKienVast =
  | { loai: 'hoi_vuot_tien'; da_ton: number; con_phut: number; them: number }
  | { loai: 'may_giu'; den: number | null }
  /** Tra may that bai sau nhieu lan: renderer lam moi danh sach may bo quen */
  | { loai: 'tra_may_loi'; id: number }

/** Mot may GPU dang cho thue tren vast.ai (da loc). */
export interface MayChao {
  id: number
  gpu: string
  /** USD / gio */
  giaGio: number
  gpuRamMb: number
  /** MB/s */
  inetUp: number
  inetDown: number
}

/** Bao gia truoc khi thue may (va truoc khi chay ca video tren may dang giu). */
export interface BaoGia {
  may: MayChao
  /** Uoc tinh cho lan chay nay */
  phut: number
  tien: number
  soDu: number
  /** Da ton trong lan thue nay (may dang giu sau chay thu) */
  daTon: number
  gioiHan: number
  vuotGioiHan: boolean
  thieuTien: boolean
  /** Bao gia cho may dang giu sau chay thu (khong tinh cai dat) */
  dungMayGiu: boolean
}
