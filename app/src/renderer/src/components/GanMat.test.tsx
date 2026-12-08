import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CAI_DAT_MAC_DINH } from '../../../shared/kieu'
import { quet1ok, quetMau } from '../logic/du_lieu_mau'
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
  it('canh bao goi y chua gop', () => {
    const quet = {
      ...quetMau(),
      goi_y_gop: [
        { a: 'n3', b: 'n4', khoang_cach: 0.38 },
        { a: 'n1', b: 'n4', khoang_cach: 0.387 }
      ]
    }
    ve(rutGon({ ...dau(), quet }, { loai: 'CHON_ANH', id: 'n1', anh: '/a.png' }))
    expect(screen.getByText(/Người 1 có thể còn ở thẻ khác/)).toBeInTheDocument()
  })
  it('the vua bo tu gop: van co nut Gop nhung khong to vien "nen gop"', () => {
    const s = rutGon(rutGon(dau(), { loai: 'CHON_ANH', id: 'n1', anh: '/a.png' }), {
      loai: 'BO_TU_GOP',
      id: 'n4'
    })
    ve(s)
    expect(screen.getByTestId('goi-y-n1-n4')).toBeInTheDocument()
    expect(screen.getByTestId('the-n1')).not.toHaveClass('can-gop')
  })
  it('video khong co mat', () => {
    ve({ ...dau(), quet: { ...quetMau(), nguoi: [], goi_y_gop: [] } })
    expect(screen.getByText('Không tìm thấy khuôn mặt nào trong video')).toBeInTheDocument()
  })
})

describe('GanMat: chi hien nhan vat chinh', () => {
  const s1ok = (): TrangThai => {
    let s: TrangThai = { ...dau(), quet: quet1ok() }
    s = rutGon(s, { loai: 'CHON_ANH', id: 'n1', anh: '/be.png' })
    return rutGon(s, { loai: 'CHON_ANH', id: 'n2', anh: '/ba.png' })
  }
  it('gan be + ba: the chinh n1, n2, n3; n5 trong nguoi khac; n4 da tu gop vao be', () => {
    ve(s1ok())
    const khac = screen.getByTestId('nguoi-khac')
    for (const id of ['n1', 'n2', 'n3']) {
      expect(screen.getByTestId(`the-${id}`)).toBeInTheDocument()
      expect(within(khac).queryByTestId(`the-${id}`)).toBeNull()
    }
    expect(within(khac).getByTestId('the-n5')).toBeInTheDocument()
    expect(screen.queryByTestId('the-n4')).toBeNull()
    expect(screen.getByTestId('tu-gop-n1')).toHaveTextContent('3')
  })
  it('bam bo mot canh tu gop -> BO_TU_GOP', () => {
    const p = ve(s1ok())
    fireEvent.click(screen.getByTestId('bo-tu-gop-n7'))
    expect(p.gui).toHaveBeenCalledWith({ loai: 'BO_TU_GOP', id: 'n7' })
  })
})
