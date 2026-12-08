import { describe, expect, it, vi } from 'vitest'
import { CAI_DAT_MAC_DINH, type DoiMatApi } from '../../../shared/kieu'
import { quetMau } from './du_lieu_mau'
import { chay, quetVideo } from './dieu_khien'
import { rutGon, TRANG_THAI_DAU, type HanhDong, type TrangThai } from './trang_thai'

function apiGia(them: Partial<DoiMatApi> = {}): DoiMatApi {
  return {
    thuMucDuAn: vi.fn(async () => 'C:\\ud\\du_an\\k'),
    tenKetQua: vi.fn(async () => '/v/a_doi_mat.mp4'),
    chonNoiLuu: vi.fn(async () => '/v/kq.mp4'),
    doi: vi.fn(async () => ({ ok: true, du_lieu: { dau_ra: '/x/kq.mp4' }, log: '' })),
    quet: vi.fn(async () => ({
      ok: true,
      du_lieu: { quet_json: '/d/quet.json', so_nguoi: 4 },
      log: ''
    })),
    docQuet: vi.fn(async () => quetMau()),
    ...them
  } as unknown as DoiMatApi
}

const ganMat = (): TrangThai => {
  const s: TrangThai = {
    ...TRANG_THAI_DAU,
    buoc: 'gan_mat',
    video: '/v/a.mp4',
    quetJson: '/d/quet.json',
    quet: quetMau(),
    caiDat: CAI_DAT_MAC_DINH
  }
  return rutGon(rutGon(s, { loai: 'CHON_ANH', id: 'n1', anh: '/a.png' }), {
    loai: 'KIEM_ANH_XONG',
    id: 'n1',
    anh: '/a.png',
    ket: 'ok'
  })
}

describe('chay', () => {
  it('chay thu: dau ra trong thu muc du an, thu = {tu, dai: 10}', async () => {
    const api = apiGia()
    const gui: HanhDong[] = []
    await chay(api, (h) => gui.push(h), ganMat(), 135)
    const thamSo = (api.doi as ReturnType<typeof vi.fn>).mock.calls[0][0]
    expect(thamSo.thu).toEqual({ tu: 135, dai: 10 })
    expect(thamSo.dau_ra).toBe('C:\\ud\\du_an\\k\\thu.mp4')
    expect(gui.map((h) => h.loai)).toEqual(['BAT_DAU_CHAY', 'CHAY_XONG'])
  })
  it('chay ca video: hoi noi luu, huy hop thoai thi khong chay', async () => {
    const api = apiGia({ chonNoiLuu: vi.fn(async () => null) })
    const gui: HanhDong[] = []
    await chay(api, (h) => gui.push(h), ganMat())
    expect(api.doi).not.toHaveBeenCalled()
    expect(gui).toEqual([])
  })
  it('loi tu engine -> LOI', async () => {
    const api = apiGia({
      doi: vi.fn(async () => ({
        ok: false as const,
        ma: 'FACEFUSION_LOI',
        thong_bao: 'x',
        log: '/l'
      }))
    })
    const gui: HanhDong[] = []
    await chay(api, (h) => gui.push(h), ganMat())
    expect(gui[1]).toEqual({ loai: 'LOI', ma: 'FACEFUSION_LOI', thong_bao: 'x', log: '/l' })
  })
})

describe('quetVideo', () => {
  it('quet xong doc quet.json', async () => {
    const api = apiGia()
    const gui: HanhDong[] = []
    await quetVideo(api, (h) => gui.push(h), '/v/a.mp4', CAI_DAT_MAC_DINH)
    expect(api.quet).toHaveBeenCalledWith('/v/a.mp4', { nguong: 0.38, gpu: undefined })
    expect(gui.map((h) => h.loai)).toEqual(['CHON_VIDEO', 'QUET_XONG'])
  })
})
