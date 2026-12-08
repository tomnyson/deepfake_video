/** Cac thao tac goi engine qua window.doimat va day hanh dong vao reducer. */
import { DAI_CHAY_THU, type CaiDat, type DoiMatApi } from '../../../shared/kieu'
import { taoThamSoDoi } from './tao_job'
import type { HanhDong, TrangThai } from './trang_thai'

type Gui = (h: HanhDong) => void

export function thuMucCua(p: string): string {
  return p.slice(0, Math.max(p.lastIndexOf('/'), p.lastIndexOf('\\')))
}

export function noiDuongDan(thuMuc: string, ten: string): string {
  const sep = thuMuc.includes('\\') && !thuMuc.includes('/') ? '\\' : '/'
  return thuMuc.endsWith(sep) ? thuMuc + ten : thuMuc + sep + ten
}

export async function khoiDong(api: DoiMatApi, gui: Gui): Promise<void> {
  gui({ loai: 'CAI_DAT_DA_DOC', caiDat: await api.docCaiDat() })
  gui({ loai: 'KIEM_TRA_XONG', ket: await api.kiemTra() })
}

async function quet(api: DoiMatApi, gui: Gui, video: string, caiDat: CaiDat): Promise<void> {
  const kq = await api.quet(video, { nguong: caiDat.nguong, gpu: caiDat.gpu || undefined })
  if (!kq.ok) return gui({ loai: 'LOI', ma: kq.ma, thong_bao: kq.thong_bao, log: kq.log })
  try {
    gui({
      loai: 'QUET_XONG',
      quetJson: kq.du_lieu.quet_json,
      quet: await api.docQuet(kq.du_lieu.quet_json)
    })
  } catch (loi) {
    gui({ loai: 'LOI', ma: 'LOI_KHONG_RO', thong_bao: String(loi), log: kq.log })
  }
}

export async function quetVideo(
  api: DoiMatApi,
  gui: Gui,
  video: string,
  caiDat: CaiDat
): Promise<void> {
  gui({ loai: 'CHON_VIDEO', video })
  await quet(api, gui, video, caiDat)
}

export async function quetLai(api: DoiMatApi, gui: Gui, s: TrangThai): Promise<void> {
  if (!s.video) return
  gui({ loai: 'QUET_LAI' })
  await quet(api, gui, s.video, s.caiDat)
}

export async function chonAnhCho(api: DoiMatApi, gui: Gui, id: string, gpu: string): Promise<void> {
  const anh = await api.chonAnh()
  if (!anh) return
  gui({ loai: 'CHON_ANH', id, anh })
  const kq = await api.kiemAnh(anh, gpu || undefined)
  gui({
    loai: 'KIEM_ANH_XONG',
    id,
    anh,
    ket: kq.ok ? 'ok' : { ma: kq.ma, thong_bao: kq.thong_bao }
  })
}

/** tu = giay bat dau chay thu; khong co = chay ca video (hoi noi luu). */
export async function chay(api: DoiMatApi, gui: Gui, s: TrangThai, tu?: number): Promise<void> {
  if (!s.video || !s.quet || !s.quetJson) return
  const thu = tu === undefined ? undefined : { tu, dai: DAI_CHAY_THU }
  const dauRa = thu
    ? noiDuongDan(await api.thuMucDuAn(s.video), 'thu.mp4') // engine tu them _thu_<tu>s
    : await api.chonNoiLuu(await api.tenKetQua(s.video))
  if (!dauRa) return
  gui({ loai: 'BAT_DAU_CHAY', thu })
  const kq = await api.doi(
    taoThamSoDoi({
      quetJson: s.quetJson,
      quet: s.quet,
      gop: s.gop,
      gan: s.gan,
      caiDat: s.caiDat,
      doGiongRieng: s.doGiongRieng,
      dauRa,
      thu
    })
  )
  if (kq.ok) gui({ loai: 'CHAY_XONG', dauRa: kq.du_lieu.dau_ra })
  else gui({ loai: 'LOI', ma: kq.ma, thong_bao: kq.thong_bao, log: kq.log })
}
