import { describe, expect, it } from 'vitest'
import { docSuKien, taoBoTachDong } from './doc_dong'

describe('taoBoTachDong', () => {
  it('giu phan do, bo \\r cuoi dong', () => {
    const t = taoBoTachDong()
    expect(t.day('{"loai":"bat_dau","le')).toEqual([])
    expect(t.day('nh":"quet"}\r\n{"lo')).toEqual(['{"loai":"bat_dau","lenh":"quet"}'])
    expect(t.ket()).toEqual(['{"lo'])
    expect(t.ket()).toEqual([])
  })
  it('nhieu dong trong 1 khoi', () => {
    const t = taoBoTachDong()
    expect(t.day('a\nb\r\nc\n')).toEqual(['a', 'b', 'c'])
  })
})

describe('docSuKien', () => {
  it('chi nhan object co loai', () => {
    expect(docSuKien('abc')).toBeNull()
    expect(docSuKien('{"x":1}')).toBeNull()
    expect(docSuKien('[1]')).toBeNull()
    expect(docSuKien('{"loai":"loi","ma":"X","thong_bao":"Bà"}')).toEqual({
      loai: 'loi',
      ma: 'X',
      thong_bao: 'Bà'
    })
  })
})
