import { describe, expect, it } from 'vitest'
import { dichLoi } from './dich_loi'

describe('dichLoi', () => {
  it('ma da biet', () => {
    expect(dichLoi('NHIEU_MAT_NGUON').tieuDe).toBe('Ảnh có nhiều khuôn mặt')
    expect(dichLoi('KHONG_GHI_DUOC_KET_QUA').cachXuLy).toMatch(/\.dang_ghi\.mp4/)
    expect(dichLoi('DA_HUY').cachXuLy).toBe('')
  })
  it('mat ket noi may thue: noi dung khop hanh vi (app da tra may, khong cho 30 phut)', () => {
    const l = dichLoi('VAST_MAT_KET_NOI')
    expect(l.tieuDe + l.cachXuLy).not.toMatch(/30 phút/)
    expect(l.tieuDe).toMatch(/đã trả máy/)
  })
  it('ma la = loi khong ro', () => {
    expect(dichLoi('XYZ')).toEqual(dichLoi('LOI_KHONG_RO'))
  })
})
