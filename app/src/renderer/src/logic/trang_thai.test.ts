import { describe, expect, it } from 'vitest'
import { CAI_DAT_MAC_DINH } from '../../../shared/kieu'
import {
  canhBaoTruocKhiChay,
  coTheChay,
  gopCua,
  rutGon,
  TRANG_THAI_DAU,
  type TrangThai
} from './trang_thai'
import { dongBang, quet1ok, quetMau } from './du_lieu_mau'

const ganMat = (): TrangThai =>
  dongBang({
    ...TRANG_THAI_DAU,
    buoc: 'gan_mat',
    video: '/v/a.mp4',
    quetJson: '/d/quet.json',
    quet: quetMau(),
    caiDat: CAI_DAT_MAC_DINH
  })

describe('rutGon', () => {
  it('chon anh -> dang kiem -> ok', () => {
    let s = rutGon(ganMat(), { loai: 'CHON_ANH', id: 'n1', anh: '/a.png' })
    expect(s.gan).toEqual({ n1: '/a.png' })
    expect(coTheChay(s)).toBe(false)
    s = rutGon(s, { loai: 'KIEM_ANH_XONG', id: 'n1', anh: '/a.png', ket: 'ok' })
    expect(coTheChay(s)).toBe(true)
  })
  it('kiem anh loi -> bo anh, ghi loi tren the', () => {
    let s = rutGon(ganMat(), { loai: 'CHON_ANH', id: 'n2', anh: '/nhieu.png' })
    s = rutGon(s, {
      loai: 'KIEM_ANH_XONG',
      id: 'n2',
      anh: '/nhieu.png',
      ket: { ma: 'NHIEU_MAT_NGUON', thong_bao: '2 mat' }
    })
    expect(s.gan).toEqual({})
    expect(s.loiThe.n2.ma).toBe('NHIEU_MAT_NGUON')
    s = rutGon(s, { loai: 'CHON_ANH', id: 'n2', anh: '/mot.png' })
    expect(s.loiThe.n2).toBeUndefined()
  })
  it('ket qua kiem cu (anh da doi) khong ghi de', () => {
    let s = rutGon(ganMat(), { loai: 'CHON_ANH', id: 'n1', anh: '/cu.png' })
    s = rutGon(s, { loai: 'CHON_ANH', id: 'n1', anh: '/moi.png' })
    s = rutGon(s, {
      loai: 'KIEM_ANH_XONG',
      id: 'n1',
      anh: '/cu.png',
      ket: { ma: 'KHONG_THAY_MAT_NGUON', thong_bao: '' }
    })
    expect(s.gan).toEqual({ n1: '/moi.png' })
    expect(s.loiThe.n1).toBeUndefined()
  })
  it('mot the dang kiem thi chua chay duoc', () => {
    let s = rutGon(ganMat(), { loai: 'CHON_ANH', id: 'n1', anh: '/a.png' })
    s = rutGon(s, { loai: 'KIEM_ANH_XONG', id: 'n1', anh: '/a.png', ket: 'ok' })
    s = rutGon(s, { loai: 'CHON_ANH', id: 'n2', anh: '/b.png' })
    expect(coTheChay(s)).toBe(false)
  })
  it('gop chuyen anh va trang thai kiem', () => {
    let s = rutGon(ganMat(), { loai: 'CHON_ANH', id: 'n4', anh: '/a.png' })
    s = rutGon(s, { loai: 'KIEM_ANH_XONG', id: 'n4', anh: '/a.png', ket: 'ok' })
    s = rutGon(s, { loai: 'GOP', a: 'n4', b: 'n1' })
    expect(s.gan).toEqual({ n1: '/a.png' })
    expect(coTheChay(s)).toBe(true)
  })
  it('chon anh cho the vua bi gop (hop thoai dang mo) -> anh ve the dau nhom', () => {
    let s = rutGon(ganMat(), { loai: 'GOP', a: 'n4', b: 'n1' })
    s = rutGon(s, { loai: 'CHON_ANH', id: 'n4', anh: '/a.png' })
    expect(s.gan).toEqual({ n1: '/a.png' })
    s = rutGon(s, {
      loai: 'KIEM_ANH_XONG',
      id: 'n4',
      anh: '/a.png',
      ket: { ma: 'NHIEU_MAT_NGUON', thong_bao: 'x' }
    })
    expect(Object.keys(s.loiThe)).toEqual(['n1'])
  })
  it('canh bao goi y chua gop tren the co anh', () => {
    const quet = {
      ...quetMau(),
      goi_y_gop: [
        { a: 'n3', b: 'n4', khoang_cach: 0.38 },
        { a: 'n1', b: 'n4', khoang_cach: 0.387 }
      ]
    }
    let s = rutGon({ ...ganMat(), quet }, { loai: 'CHON_ANH', id: 'n1', anh: '/a.png' })
    expect(canhBaoTruocKhiChay(s)).toEqual([
      'Người 1 có thể còn ở thẻ khác — chưa gộp thì mặt có thể chớp.'
    ])
    s = rutGon(s, { loai: 'GOP', a: 'n1', b: 'n4' })
    expect(canhBaoTruocKhiChay(s)).toEqual([])
  })
  it('bo tu gop roi thi khong canh bao doi gop lai the vua bo', () => {
    let s = rutGon(ganMat(), { loai: 'CHON_ANH', id: 'n1', anh: '/a.png' })
    s = rutGon(s, { loai: 'BO_TU_GOP', id: 'n4' })
    expect(canhBaoTruocKhiChay(s)).toEqual([])
  })
  it('tren 1_ok: gan be khong canh bao (n8 la cho, cung khung)', () => {
    const s = rutGon(
      { ...ganMat(), quet: quet1ok() },
      { loai: 'CHON_ANH', id: 'n1', anh: '/a.png' }
    )
    expect(canhBaoTruocKhiChay(s)).toEqual([])
  })
  it('the loi anh roi moi gan anh be: the loi khong bi tu gop', () => {
    let s: TrangThai = { ...ganMat(), quet: quet1ok() }
    s = rutGon(s, { loai: 'CHON_ANH', id: 'n7', anh: '/sai.png' })
    s = rutGon(s, {
      loai: 'KIEM_ANH_XONG',
      id: 'n7',
      anh: '/sai.png',
      ket: { ma: 'NHIEU_MAT_NGUON', thong_bao: 'x' }
    })
    s = rutGon(s, { loai: 'CHON_ANH', id: 'n1', anh: '/a.png' })
    expect(gopCua(s).flat()).not.toContain('n7')
  })
  it('BO_GOP nhom tay: thanh vien khong bi tu gop lai', () => {
    let s: TrangThai = { ...ganMat(), quet: quet1ok() }
    s = rutGon(s, { loai: 'GOP', a: 'n1', b: 'n4' })
    s = rutGon(s, { loai: 'CHON_ANH', id: 'n1', anh: '/a.png' })
    s = rutGon(s, { loai: 'BO_GOP', dau: 'n1' })
    expect(gopCua(s).flat()).not.toContain('n4')
  })
  it('tien do doi luu mau, giu toi da 200', () => {
    let s = rutGon(ganMat(), { loai: 'BAT_DAU_CHAY' })
    for (let i = 0; i < 250; i++) {
      s = rutGon(s, {
        loai: 'TIEN_DO',
        t: i,
        su_kien: {
          loai: 'tien_do',
          buoc: 'doi',
          luot: 1,
          so_luot: 1,
          nguoi: 'n1',
          xong: i,
          tong: 1000
        }
      })
    }
    expect(s.mauTienDo).toHaveLength(200)
    expect(s.mauTienDo[199].xong).toBe(249)
    expect(s.buoc).toBe('dang_chay')
  })
  it('huy luc chay: ve gan mat, giu lua chon, khong bao loi', () => {
    let s = rutGon(ganMat(), { loai: 'CHON_ANH', id: 'n1', anh: '/a.png' })
    s = rutGon(s, { loai: 'BAT_DAU_CHAY', thu: { tu: 5, dai: 10 } })
    s = rutGon(s, { loai: 'LOI', ma: 'DA_HUY', thong_bao: '' })
    expect(s.buoc).toBe('gan_mat')
    expect(s.gan).toEqual({ n1: '/a.png' })
    expect(s.loi).toBeUndefined()
  })
  it('loi luc quet: ve chon video kem loi', () => {
    let s = rutGon(
      { ...TRANG_THAI_DAU, buoc: 'chon_video' },
      { loai: 'CHON_VIDEO', video: '/v/a.mp4' }
    )
    expect(s.buoc).toBe('dang_quet')
    s = rutGon(s, { loai: 'LOI', ma: 'VIDEO_KHONG_DOC_DUOC', thong_bao: 'x', log: '/l' })
    expect(s.buoc).toBe('chon_video')
    expect(s.loi?.ma).toBe('VIDEO_KHONG_DOC_DUOC')
  })
  it('chay xong', () => {
    let s = rutGon(ganMat(), { loai: 'BAT_DAU_CHAY', thu: { tu: 5, dai: 10 } })
    s = rutGon(s, { loai: 'CHAY_XONG', dauRa: '/kq_thu_5s.mp4' })
    expect(s.buoc).toBe('xong')
    expect(s.ketQua).toEqual({ dauRa: '/kq_thu_5s.mp4', thu: { tu: 5, dai: 10 } })
  })
  it('kiem tra loi -> chua cai', () => {
    const s = rutGon(TRANG_THAI_DAU, {
      loai: 'KIEM_TRA_XONG',
      ket: { ok: false, ma: 'CHUA_CAI_DAT', thong_bao: 'x', log: '/l' }
    })
    expect(s.buoc).toBe('chua_cai')
    const s2 = rutGon(TRANG_THAI_DAU, {
      loai: 'KIEM_TRA_XONG',
      ket: { ok: true, du_lieu: { gpu_co_san: ['cpu'] }, log: '' }
    })
    expect(s2.buoc).toBe('chon_video')
    expect(s2.gpuCoSan).toEqual(['cpu'])
  })
})

describe('tu gop trong trang thai', () => {
  const s1ok = (): TrangThai => ({ ...ganMat(), quet: quet1ok() })
  it('BO_TU_GOP them vao boTuDong; gan anh n1 -> gopCua co n4', () => {
    let s = rutGon(s1ok(), { loai: 'CHON_ANH', id: 'n1', anh: '/a.png' })
    expect(gopCua(s).flat()).toContain('n4')
    s = rutGon(s, { loai: 'BO_TU_GOP', id: 'n4' })
    expect(s.boTuDong).toEqual(['n4'])
    expect(gopCua(s).flat()).not.toContain('n4')
  })
  it('QUET_XONG va CHON_VIDEO xoa boTuDong', () => {
    const s = { ...s1ok(), boTuDong: ['n4'] }
    expect(rutGon(s, { loai: 'QUET_XONG', quetJson: '/q', quet: quet1ok() }).boTuDong).toEqual([])
    expect(rutGon(s, { loai: 'CHON_VIDEO', video: '/v/b.mp4' }).boTuDong).toEqual([])
  })
  it('BO_ANH n1 -> n4 khong con tu gop (tinh lai, khong luu)', () => {
    let s = rutGon(s1ok(), { loai: 'CHON_ANH', id: 'n1', anh: '/a.png' })
    s = rutGon(s, { loai: 'BO_ANH', id: 'n1' })
    expect(gopCua(s)).toEqual([])
  })
  it('chon anh cho the da tu gop (hop thoai dang mo) -> anh ve dau nhom', () => {
    let s = rutGon(s1ok(), { loai: 'CHON_ANH', id: 'n1', anh: '/a.png' })
    s = rutGon(s, { loai: 'CHON_ANH', id: 'n7', anh: '/b.png' })
    expect(s.gan).toEqual({ n1: '/b.png' })
  })
})

describe('GPU thue', () => {
  const bg = {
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
  it('BAO_GIA giu bao gia, HUY_BAO_GIA bo', () => {
    const s = rutGon(TRANG_THAI_DAU, { loai: 'BAO_GIA', baoGia: bg, thamSo: { a: 1 } })
    expect(s.choBaoGia).toEqual({ baoGia: bg, thamSo: { a: 1 }, thu: undefined })
    expect(rutGon(s, { loai: 'HUY_BAO_GIA' }).choBaoGia).toBeUndefined()
  })
  it('BAT_DAU_CHAY bo bao gia, xoa giai doan cu', () => {
    let s = rutGon(TRANG_THAI_DAU, { loai: 'BAO_GIA', baoGia: bg, thamSo: {} })
    s = rutGon(s, { loai: 'BAT_DAU_CHAY' })
    expect(s.choBaoGia).toBeUndefined()
    expect(s.giaiDoanThue).toBeUndefined()
  })
  it('TIEN_DO may_thue -> giai doan + da ton; doi giu da ton', () => {
    let s = rutGon(TRANG_THAI_DAU, {
      loai: 'TIEN_DO',
      t: 1,
      su_kien: { loai: 'tien_do', buoc: 'may_thue', giai_doan: 'cai', da_ton: 0.03 }
    })
    expect(s.giaiDoanThue).toBe('cai')
    expect(s.daTon).toBe(0.03)
    s = rutGon(s, {
      loai: 'TIEN_DO',
      t: 2,
      su_kien: {
        loai: 'tien_do',
        buoc: 'doi',
        luot: 1,
        so_luot: 1,
        nguoi: 'n1',
        xong: 1,
        tong: 9,
        da_ton: 0.05
      }
    })
    expect(s.giaiDoanThue).toBe('doi')
    expect(s.daTon).toBe(0.05)
    expect(s.mauTienDo).toHaveLength(1)
  })
  it('HOI_VUOT_TIEN, MAY_GIU, MAY_BO_QUEN', () => {
    let s = rutGon(TRANG_THAI_DAU, {
      loai: 'HOI_VUOT_TIEN',
      hoi: { da_ton: 5, con_phut: 4, them: 0.1 }
    })
    expect(s.hoiVuotTien?.them).toBe(0.1)
    s = rutGon(s, { loai: 'HOI_VUOT_TIEN', hoi: null })
    expect(s.hoiVuotTien).toBeUndefined()
    s = rutGon(s, { loai: 'MAY_GIU', den: 123 })
    expect(s.mayGiu).toBe(123)
    s = rutGon(s, { loai: 'MAY_GIU', den: null })
    expect(s.mayGiu).toBeUndefined()
    s = rutGon(s, { loai: 'MAY_BO_QUEN', may: [{ id: 7, gia_gio: 0.3 }] })
    expect(s.mayBoQuen).toEqual([{ id: 7, gia_gio: 0.3 }])
  })
})
