import { describe, expect, it } from 'vitest'
import { duongDanTuUrl, urlTep } from '../shared/url_tep'
import { DanhSachChoPhep, loaiNoiDung, phanTichRange } from './tep_cuc_bo'

describe('urlTep / duongDanTuUrl', () => {
  it.each(['C:\\Video nhà\\bà nội.mp4', '/Users/a/ảnh mặt/x#1 ?.png', '/v/100%.mp4'])(
    'khu hoi %s',
    (p) => {
      const url = urlTep(p)
      expect(url.startsWith('doimat://tep/')).toBe(true)
      expect(duongDanTuUrl(url)).toBe(p)
    }
  )
})

describe('phanTichRange', () => {
  it('cac dang hop le', () => {
    expect(phanTichRange('bytes=0-99', 1000)).toEqual({ dau: 0, cuoi: 99 })
    expect(phanTichRange('bytes=500-', 1000)).toEqual({ dau: 500, cuoi: 999 })
    expect(phanTichRange('bytes=-100', 1000)).toEqual({ dau: 900, cuoi: 999 })
    expect(phanTichRange('bytes=900-5000', 1000)).toEqual({ dau: 900, cuoi: 999 })
  })
  it('ngoai khoang -> sai (416)', () => {
    expect(phanTichRange('bytes=2000-', 1000)).toBe('sai')
    expect(phanTichRange('bytes=50-10', 1000)).toBe('sai')
  })
  it('khong co hoac hong -> null (tra ca file)', () => {
    expect(phanTichRange(null, 1000)).toBeNull()
    expect(phanTichRange('items=1-2', 1000)).toBeNull()
  })
})

describe('DanhSachChoPhep', () => {
  it('thu muc cho phep moi file ben trong, chan ..', () => {
    const d = new DanhSachChoPhep('darwin')
    d.themThuMuc('/d/du_an')
    expect(d.co('/d/du_an/x/a.jpg')).toBe(true)
    expect(d.co('/d/du_an/../bi_mat.txt')).toBe(false)
    expect(d.co('/d/du_an_khac/a.jpg')).toBe(false)
    expect(d.co('/d/khac.jpg')).toBe(false)
  })
  it('file le', () => {
    const d = new DanhSachChoPhep('darwin')
    d.them('/v/a.mp4')
    expect(d.co('/v/a.mp4')).toBe(true)
    expect(d.co('/v/b.mp4')).toBe(false)
  })
  it('windows khong phan biet hoa thuong', () => {
    const d = new DanhSachChoPhep('win32')
    d.them('C:\\Video\\A.mp4')
    expect(d.co('c:\\video\\a.MP4')).toBe(true)
  })
})

describe('loaiNoiDung', () => {
  it('theo duoi', () => {
    expect(loaiNoiDung('/a/b.MP4')).toBe('video/mp4')
    expect(loaiNoiDung('/a/b.jpg')).toBe('image/jpeg')
    expect(loaiNoiDung('/a/b.png')).toBe('image/png')
    expect(loaiNoiDung('/a/b.xyz')).toBe('application/octet-stream')
  })
})
