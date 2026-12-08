import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CAI_DAT_MAC_DINH } from '../../../shared/kieu'
import { quetMau } from '../logic/du_lieu_mau'
import { rutGon, TRANG_THAI_DAU, type TrangThai } from '../logic/trang_thai'
import { GanMat, type PropsGanMat } from './GanMat'

const dau = (): TrangThai => ({
  ...TRANG_THAI_DAU,
  buoc: 'gan_mat',
  video: '/v/a.mp4',
  quetJson: '/d/du_an/k/quet.json',
  quet: quetMau(),
  caiDat: CAI_DAT_MAC_DINH,
  gpuCoSan: ['coreml', 'cpu']
})

function ve(s: TrangThai): PropsGanMat {
  const p: PropsGanMat = {
    s,
    gui: vi.fn(),
    urlTep: (x) => 'doimat://tep/' + encodeURIComponent(x),
    onChonAnh: vi.fn(),
    onDoiCaiDat: vi.fn(),
    onQuetLai: vi.fn(),
    onChayThu: vi.fn(),
    onChayCa: vi.fn()
  }
  render(<GanMat {...p} />)
  return p
}

describe('GanMat', () => {
  it('chua co anh ok: hai nut chay tat', () => {
    ve(dau())
    expect(screen.getByTestId('chay-thu')).toBeDisabled()
    expect(screen.getByTestId('chay-ca')).toBeDisabled()
  })
  it('co anh ok: bat; o-tu 02:15 -> onChayThu(135)', () => {
    let s = rutGon(dau(), { loai: 'CHON_ANH', id: 'n1', anh: '/a.png' })
    s = rutGon(s, { loai: 'KIEM_ANH_XONG', id: 'n1', anh: '/a.png', ket: 'ok' })
    const p = ve(s)
    expect(screen.getByTestId('chay-ca')).toBeEnabled()
    fireEvent.change(screen.getByTestId('o-tu'), { target: { value: '02:15' } })
    fireEvent.click(screen.getByTestId('chay-thu'))
    expect(p.onChayThu).toHaveBeenCalledWith(135)
  })
  it('o-tu sai: nut chay thu tat', () => {
    let s = rutGon(dau(), { loai: 'CHON_ANH', id: 'n1', anh: '/a.png' })
    s = rutGon(s, { loai: 'KIEM_ANH_XONG', id: 'n1', anh: '/a.png', ket: 'ok' })
    ve(s)
    fireEvent.change(screen.getByTestId('o-tu'), { target: { value: 'abc' } })
    expect(screen.getByTestId('chay-thu')).toBeDisabled()
  })
  it('the dang kiem: tat', () => {
    let s = rutGon(dau(), { loai: 'CHON_ANH', id: 'n1', anh: '/a.png' })
    s = rutGon(s, { loai: 'KIEM_ANH_XONG', id: 'n1', anh: '/a.png', ket: 'ok' })
    s = rutGon(s, { loai: 'CHON_ANH', id: 'n2', anh: '/b.png' })
    ve(s)
    expect(screen.getByTestId('chay-thu')).toBeDisabled()
  })
  it('canh bao goi y chua gop (da bo tu gop)', () => {
    const s = rutGon(rutGon(dau(), { loai: 'CHON_ANH', id: 'n1', anh: '/a.png' }), {
      loai: 'BO_TU_GOP',
      id: 'n4'
    })
    ve(s)
    expect(screen.getByText(/Người 1 có thể còn ở thẻ khác/)).toBeInTheDocument()
  })
  it('video khong co mat', () => {
    ve({ ...dau(), quet: { ...quetMau(), nguoi: [], goi_y_gop: [] } })
    expect(screen.getByText('Không tìm thấy khuôn mặt nào trong video')).toBeInTheDocument()
  })
})
