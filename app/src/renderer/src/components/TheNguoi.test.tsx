import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { cacThe } from '../logic/gop_the'
import { quetMau } from '../logic/du_lieu_mau'
import { TheNguoi, type PropsTheNguoi } from './TheNguoi'

const q = quetMau()
const the = cacThe(q, [])

function ve(them: Partial<PropsTheNguoi> = {}): PropsTheNguoi {
  const p: PropsTheNguoi = {
    the: the[0],
    urlAnh: (ten) => 'doimat://tep/' + ten,
    anh: undefined,
    trangThai: undefined,
    goiY: [{ id: 'n4', khoang_cach: 0.387 }],
    theTheoId: Object.fromEntries(the.map((t) => [t.dau.id, t])),
    onChonAnh: vi.fn(),
    onBoAnh: vi.fn(),
    onGop: vi.fn(),
    onBoGop: vi.fn(),
    onXemCanh: vi.fn(),
    ...them
  }
  render(<TheNguoi {...p} />)
  return p
}

describe('TheNguoi', () => {
  it('the co anh + goi y: nut gop noi bat, bam goi onGop', () => {
    const p = ve({ anh: '/a.png', trangThai: 'ok' })
    const nut = screen.getByTestId('goi-y-n1-n4')
    expect(screen.getByTestId('the-n1')).toHaveClass('can-gop')
    fireEvent.click(nut)
    expect(p.onGop).toHaveBeenCalledWith('n1', 'n4')
    expect(screen.getByTestId('trang-thai-anh-n1')).toHaveTextContent('✓')
  })
  it('the chua co anh: goi y van hien, khong noi bat', () => {
    ve()
    expect(screen.getByTestId('goi-y-n1-n4')).toBeInTheDocument()
    expect(screen.getByTestId('the-n1')).not.toHaveClass('can-gop')
  })
  it('loi kiem anh hien loi de hieu', () => {
    ve({ trangThai: { ma: 'NHIEU_MAT_NGUON', thong_bao: '2 mat' } })
    expect(screen.getByTestId('trang-thai-anh-n1')).toHaveTextContent('Ảnh có nhiều khuôn mặt')
  })
  it('dang kiem', () => {
    ve({ anh: '/a.png', trangThai: 'dang_kiem' })
    expect(screen.getByTestId('trang-thai-anh-n1')).toHaveTextContent('Đang kiểm tra')
  })
  it('the da gop: hien bo gop', () => {
    const gop = cacThe(q, [['n1', 'n4']])[0]
    const p = ve({ the: gop, goiY: [] })
    fireEvent.click(screen.getByTestId('bo-gop-n1'))
    expect(p.onBoGop).toHaveBeenCalledWith('n1')
  })
})

describe('TheNguoi: tu gop', () => {
  it('thanh vien tu gop co nut bo rieng, khong co nut bo gop ca nhom', () => {
    const t = cacThe(q, [['n1', 'n4']])[0]
    const p = ve({ the: t, goiY: [], anh: '/a.png', tuGop: ['n4'], onBoTuGop: vi.fn() })
    expect(screen.getByTestId('tu-gop-n1')).toHaveTextContent('1')
    expect(screen.queryByTestId('bo-gop-n1')).toBeNull()
    fireEvent.click(screen.getByTestId('bo-tu-gop-n4'))
    expect(p.onBoTuGop).toHaveBeenCalledWith('n4')
  })
})
