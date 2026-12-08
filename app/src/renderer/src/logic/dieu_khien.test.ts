import { describe, expect, it, vi } from 'vitest'
import { CAI_DAT_MAC_DINH, type DoiMatApi } from '../../../shared/kieu'
import { quet1ok, quetMau } from './du_lieu_mau'
import { chay, chiMotLuc, chonAnhCho, quetVideo, xacNhanBaoGia } from './dieu_khien'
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
  it('gui engine nhom tu gop: be gom n4, n7, n9', async () => {
    const api = apiGia()
    await chay(api, () => undefined, { ...ganMat(), quet: quet1ok() }, 5)
    const thamSo = (api.doi as ReturnType<typeof vi.fn>).mock.calls[0][0]
    const nhom = (thamSo.gop as string[][]).find((n) => n[0] === 'n1') ?? []
    expect([...nhom].sort()).toEqual(['n1', 'n4', 'n7', 'n9'])
    expect(thamSo.gan).toEqual({ n1: '/a.png' })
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

describe('IPC bi tu choi: khong bao gio ket o trang thai dang chay', () => {
  const thu = async (f: (gui: (h: HanhDong) => void) => Promise<void>): Promise<HanhDong[]> => {
    const nhan: HanhDong[] = []
    await f((h) => nhan.push(h))
    return nhan
  }

  it('quet nem (video bi xoa/doi ten) -> LOI', async () => {
    const api = apiGia({ quet: vi.fn(async () => Promise.reject(new Error('ENOENT: stat'))) })
    const nhan = await thu((g) => quetVideo(api, g, '/v/a.mp4', CAI_DAT_MAC_DINH))
    expect(nhan.at(-1)).toMatchObject({ loai: 'LOI', ma: 'LOI_KHONG_RO' })
  })

  it('doi nem (het dia) -> LOI sau BAT_DAU_CHAY', async () => {
    const api = apiGia({ doi: vi.fn(async () => Promise.reject(new Error('ENOSPC'))) })
    const nhan = await thu((g) => chay(api, g, ganMat()))
    expect(nhan.map((h) => h.loai)).toEqual(['BAT_DAU_CHAY', 'LOI'])
  })

  it('thuMucDuAn nem khi chay thu -> LOI', async () => {
    const api = apiGia({ thuMucDuAn: vi.fn(async () => Promise.reject(new Error('ENOENT'))) })
    const nhan = await thu((g) => chay(api, g, ganMat(), 5))
    expect(nhan.at(-1)).toMatchObject({ loai: 'LOI' })
  })

  it('kiemAnh nem -> KIEM_ANH_XONG co loi (the khong ket "dang kiem tra")', async () => {
    const api = apiGia({
      chonAnh: vi.fn(async () => '/a/me.jpg'),
      kiemAnh: vi.fn(async () => Promise.reject(new Error('x')))
    } as Partial<DoiMatApi>)
    const nhan = await thu((g) => chonAnhCho(api, g, 'n1', ''))
    expect(nhan.at(-1)).toMatchObject({ loai: 'KIEM_ANH_XONG', id: 'n1', anh: '/a/me.jpg' })
    expect((nhan.at(-1) as { ket: unknown }).ket).not.toBe('ok')
  })
})

describe('chiMotLuc: bam dup khong chay hai lan', () => {
  it('lan goi thu hai trong khi lan dau chua xong bi bo qua', async () => {
    let mo: () => void = () => undefined
    const f = vi.fn(() => new Promise<void>((r) => (mo = r)))
    const g = chiMotLuc(f)
    const a = g()
    void g()
    expect(f).toHaveBeenCalledTimes(1)
    mo()
    await a
    void g()
    expect(f).toHaveBeenCalledTimes(2)
  })

  it('lan dau nem van mo khoa', async () => {
    const f = vi.fn(async () => Promise.reject(new Error('x')))
    const g = chiMotLuc(f)
    await g().catch(() => undefined)
    await g().catch(() => undefined)
    expect(f).toHaveBeenCalledTimes(2)
  })
})

describe('chay - GPU thue', () => {
  const baoGia = {
    may: { id: 1, gpu: 'RTX 4090', giaGio: 0.4, gpuRamMb: 24000, inetUp: 500, inetDown: 500 },
    phut: 11,
    tien: 0.08,
    soDu: 12.4,
    daTon: 0,
    gioiHan: 5,
    vuotGioiHan: false,
    thieuTien: false,
    dungMayGiu: false
  }
  const vast = (): TrangThai => ({ ...ganMat(), caiDat: { ...CAI_DAT_MAC_DINH, che_do: 'vast' } })

  it('bao gia truoc, chua goi doi', async () => {
    const api = apiGia({ baoGiaVast: vi.fn(async () => ({ ok: true as const, baoGia })) })
    const gui: HanhDong[] = []
    await chay(api, (h) => gui.push(h), vast(), 135)
    expect(api.doi).not.toHaveBeenCalled()
    expect(gui).toHaveLength(1)
    expect(gui[0]).toMatchObject({ loai: 'BAO_GIA', baoGia, thu: { tu: 135, dai: 10 } })
    const thamSo = (api.baoGiaVast as ReturnType<typeof vi.fn>).mock.calls[0][0]
    expect(thamSo.thu).toEqual({ tu: 135, dai: 10 })
  })

  it('xac nhan bao gia -> doi voi dung tham so', async () => {
    const api = apiGia({ baoGiaVast: vi.fn(async () => ({ ok: true as const, baoGia })) })
    const gui: HanhDong[] = []
    let s = vast()
    await chay(
      api,
      (h) => {
        gui.push(h)
        s = rutGon(s, h)
      },
      s,
      135
    )
    await xacNhanBaoGia(api, (h) => gui.push(h), s)
    expect((api.doi as ReturnType<typeof vi.fn>).mock.calls[0][0]).toEqual(s.choBaoGia?.thamSo)
    expect(gui.map((h) => h.loai)).toEqual(['BAO_GIA', 'BAT_DAU_CHAY', 'CHAY_XONG'])
  })

  it('bao gia loi -> LOI, khong chay', async () => {
    const api = apiGia({
      baoGiaVast: vi.fn(async () => ({ ok: false as const, ma: 'VAST_KEY_SAI', thong_bao: 'x' }))
    })
    const gui: HanhDong[] = []
    await chay(api, (h) => gui.push(h), vast())
    expect(gui.at(-1)).toMatchObject({ loai: 'LOI', ma: 'VAST_KEY_SAI' })
    expect(api.doi).not.toHaveBeenCalled()
  })
})
