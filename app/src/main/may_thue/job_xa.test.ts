import path from 'path'
import { describe, expect, it } from 'vitest'
import { taoJobXa } from './job_xa'

const thamSo = {
  video: 'D:\\Video nhà\\bà nội.mp4',
  quet: '/u/du_an/k/quet.json',
  dau_ra: '/kq/bà_doi_mat.mp4',
  gan: { n1: 'C:\\a\\mẹ.png', n3: '/x/con chó.JPG' },
  gop: [['n1', 'n4']],
  do_giong: 0.4,
  chat_luong: 90,
  gpu: 'coreml',
  thu: { tu: 135, dai: 10 }
}

describe('taoJobXa', () => {
  const r = taoJobXa(thamSo, '/doimat/job')
  it('doi moi duong dan sang ten ASCII co dinh', () => {
    expect(r.thamSoXa).toMatchObject({
      video: '/doimat/job/video.mp4',
      quet: '/doimat/job/quet.json',
      dau_ra: '/doimat/job/ket_qua.mp4',
      gan: { n1: '/doimat/job/anh_0.png', n3: '/doimat/job/anh_1.jpg' },
      gpu: 'cuda',
      gop: [['n1', 'n4']],
      do_giong: 0.4,
      thu: { tu: 135, dai: 10 }
    })
  })
  it('guiLen dung 4 file', () => {
    expect(r.guiLen).toEqual([
      { local: thamSo.video, xa: '/doimat/job/video.mp4' },
      { local: thamSo.quet, xa: '/doimat/job/quet.json' },
      { local: 'C:\\a\\mẹ.png', xa: '/doimat/job/anh_0.png' },
      { local: '/x/con chó.JPG', xa: '/doimat/job/anh_1.jpg' }
    ])
  })
  it('khong con duong dan local, khong co key', () => {
    const s = JSON.stringify(r.thamSoXa)
    for (const p of ['nhà', 'mẹ', 'chó', '/u/', '/kq/']) expect(s).not.toContain(p)
    expect(s.toLowerCase()).not.toMatch(/key|api/)
  })
  it('ketQuaLocal giu duoi _thu_ cua engine', () => {
    expect(r.ketQuaLocal('/doimat/job/ket_qua_thu_135s.mp4')).toBe(
      path.join('/kq', 'bà_doi_mat_thu_135s.mp4')
    )
    expect(r.ketQuaLocal('/doimat/job/ket_qua.mp4')).toBe(path.join('/kq', 'bà_doi_mat.mp4'))
  })
})
