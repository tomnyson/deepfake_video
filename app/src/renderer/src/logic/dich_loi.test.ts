import { describe, expect, it } from 'vitest'
import { dichLoi } from './dich_loi'

describe('dichLoi', () => {
  it('ma da biet', () => {
    expect(dichLoi('NHIEU_MAT_NGUON').tieuDe).toBe('Ảnh có nhiều khuôn mặt')
    expect(dichLoi('KHONG_GHI_DUOC_KET_QUA').cachXuLy).toMatch(/\.dang_ghi\.mp4/)
    expect(dichLoi('DA_HUY').cachXuLy).toBe('')
  })
  it('ma la = loi khong ro', () => {
    expect(dichLoi('XYZ')).toEqual(dichLoi('LOI_KHONG_RO'))
  })
})
