import { describe, expect, it } from 'vitest'
import { CAI_DAT_MAC_DINH } from '../../../shared/kieu'
import { docMmSs, macDinhTu, taoThamSoDoi, vietMmSs } from './tao_job'
import { quetMau } from './du_lieu_mau'

const q = quetMau()

describe('taoThamSoDoi', () => {
  const co = { quetJson: '/d/quet.json', quet: q, dauRa: '/v/kq.mp4', caiDat: CAI_DAT_MAC_DINH }
  it('bo nhom gop 1 phan tu, bo gpu rong, loc do_giong_rieng', () => {
    const t = taoThamSoDoi({
      ...co,
      gop: [['n1', 'n4'], ['n2']],
      gan: { n2: '/a.png' },
      doGiongRieng: { n2: 0.35, n3: 0.3 }
    })
    expect(t).toEqual({
      quet: '/d/quet.json',
      video: '/v/bà nội.mp4',
      dau_ra: '/v/kq.mp4',
      gan: { n2: '/a.png' },
      gop: [['n1', 'n4']],
      do_giong: 0.4,
      do_giong_rieng: { n2: 0.35 },
      chat_luong: 90,
      so_luong: 4,
      lam_net_mat: false
    })
  })
  it('khoa gan cua the da bi gop doi sang dau nhom (khong gui id chet cho engine)', () => {
    const t = taoThamSoDoi({
      ...co,
      gop: [['n1', 'n4']],
      gan: { n4: '/a.png' },
      doGiongRieng: { n4: 0.3 }
    })
    expect(t.gan).toEqual({ n1: '/a.png' })
    expect(t.do_giong_rieng).toEqual({ n1: 0.3 })
  })
  it('co gpu va chay thu', () => {
    const t = taoThamSoDoi({
      ...co,
      caiDat: { ...CAI_DAT_MAC_DINH, gpu: 'cuda' },
      gop: [],
      gan: { n1: '/a.png' },
      doGiongRieng: {},
      thu: { tu: 135, dai: 10 }
    }) as Record<string, unknown>
    expect(t.gpu).toBe('cuda')
    expect(t.thu).toEqual({ tu: 135, dai: 10 })
    expect(t.gop).toEqual([])
  })
})

describe('macDinhTu', () => {
  it('tu canh tham chieu cua nguoi duoc gan nhieu nhat, lui 2 giay', () => {
    expect(macDinhTu(q, { n1: 'a', n2: 'b' })).toBe(135)
    expect(macDinhTu(q, { n2: 'b' })).toBe(0)
  })
  it('kep de doan thu nam trong video', () => {
    const ngan = { ...q, video: { ...q.video, tong_khung: 600 } }
    expect(macDinhTu(ngan, { n4: 'x' })).toBe(10)
    expect(macDinhTu({ ...q, video: { ...q.video, tong_khung: 150 } }, { n1: 'a' })).toBe(0)
  })
  it('chua gan ai -> 0', () => {
    expect(macDinhTu(q, {})).toBe(0)
  })
})

describe('mm:ss', () => {
  it('doc', () => {
    expect(docMmSs('02:15')).toBe(135)
    expect(docMmSs('1:02:03')).toBe(3723)
    expect(docMmSs('135')).toBe(135)
    expect(docMmSs(' 2:05 ')).toBe(125)
    expect(docMmSs('abc')).toBeNull()
    expect(docMmSs('1:75')).toBeNull()
    expect(docMmSs('')).toBeNull()
  })
  it('viet', () => {
    expect(vietMmSs(135)).toBe('02:15')
    expect(vietMmSs(3723)).toBe('1:02:03')
    expect(vietMmSs(5.9)).toBe('00:05')
  })
})
