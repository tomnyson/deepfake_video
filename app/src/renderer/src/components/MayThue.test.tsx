import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CAI_DAT_MAC_DINH, type BaoGia } from '../../../shared/kieu'
import { TRANG_THAI_DAU, type TrangThai } from '../logic/trang_thai'
import { BaoGiaHop } from './BaoGiaHop'
import { CaiDatHop, type ApiCaiDat } from './CaiDatHop'
import { DangChay } from './DangChay'
import { HoiVuotTienHop, MayBoQuenBang, MayGiu } from './MayThue'

const KEY = 'abcDEF123_key'

function apiCaiDat(o: Partial<ApiCaiDat> = {}): ApiCaiDat {
  return {
    luuKeyVast: vi.fn(async () => ({ ok: true as const, soDu: 12.4 })),
    trangThaiVast: vi.fn(async () => ({ coKey: false })),
    xoaKeyVast: vi.fn(async () => undefined),
    moTrangKeyVast: vi.fn(async () => undefined),
    ...o
  }
}

describe('CaiDatHop', () => {
  it('chon GPU thue lan dau -> hoi quyen rieng tu, chua dong y thi chua doi', async () => {
    const onDoi = vi.fn()
    render(
      <CaiDatHop caiDat={CAI_DAT_MAC_DINH} api={apiCaiDat()} onDoiCaiDat={onDoi} onDong={vi.fn()} />
    )
    fireEvent.click(screen.getByTestId('che-do-vast'))
    expect(screen.getByText(/gửi tới máy thuê/)).toBeTruthy()
    expect(onDoi).not.toHaveBeenCalled()
    fireEvent.click(screen.getByTestId('dong-y-vast'))
    expect(onDoi).toHaveBeenCalledWith({ che_do: 'vast', dong_y_vast: true })
  })

  it('da dong y truoc -> doi ngay', () => {
    const onDoi = vi.fn()
    render(
      <CaiDatHop
        caiDat={{ ...CAI_DAT_MAC_DINH, dong_y_vast: true }}
        api={apiCaiDat()}
        onDoiCaiDat={onDoi}
        onDong={vi.fn()}
      />
    )
    fireEvent.click(screen.getByTestId('che-do-vast'))
    expect(onDoi).toHaveBeenCalledWith({ che_do: 'vast' })
  })

  it('nhap key + kiem tra -> so du, DOM khong con key', async () => {
    const api = apiCaiDat()
    const { container } = render(
      <CaiDatHop
        caiDat={{ ...CAI_DAT_MAC_DINH, che_do: 'vast', dong_y_vast: true }}
        api={api}
        onDoiCaiDat={vi.fn()}
        onDong={vi.fn()}
      />
    )
    const o = screen.getByTestId('o-key') as HTMLInputElement
    expect(o.type).toBe('password')
    fireEvent.change(o, { target: { value: KEY } })
    fireEvent.click(screen.getByTestId('kiem-tra-key'))
    await waitFor(() => expect(screen.getByTestId('so-du').textContent).toContain('$12.40'))
    expect(api.luuKeyVast).toHaveBeenCalledWith(KEY)
    expect(container.innerHTML).not.toContain(KEY)
  })

  it('key sai -> cau chu dung bang', async () => {
    const api = apiCaiDat({
      luuKeyVast: vi.fn(async () => ({ ok: false as const, ma: 'VAST_KEY_SAI', thong_bao: 'x' }))
    })
    render(
      <CaiDatHop
        caiDat={{ ...CAI_DAT_MAC_DINH, che_do: 'vast', dong_y_vast: true }}
        api={api}
        onDoiCaiDat={vi.fn()}
        onDong={vi.fn()}
      />
    )
    fireEvent.change(screen.getByTestId('o-key'), { target: { value: 'sai' } })
    fireEvent.click(screen.getByTestId('kiem-tra-key'))
    await waitFor(() => expect(screen.getByText(/API key vast.ai không đúng/)).toBeTruthy())
  })

  it('gioi han tien', () => {
    const onDoi = vi.fn()
    render(
      <CaiDatHop
        caiDat={{ ...CAI_DAT_MAC_DINH, che_do: 'vast', dong_y_vast: true }}
        api={apiCaiDat()}
        onDoiCaiDat={onDoi}
        onDong={vi.fn()}
      />
    )
    fireEvent.change(screen.getByTestId('gioi-han-tien'), { target: { value: '8' } })
    expect(onDoi).toHaveBeenCalledWith({ gioi_han_tien: 8 })
  })
})

const bg: BaoGia = {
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

describe('BaoGiaHop', () => {
  it('hien GPU, gia, uoc tinh; Thue va chay goi onThue', () => {
    const onThue = vi.fn()
    render(<BaoGiaHop baoGia={bg} onThue={onThue} onHuy={vi.fn()} />)
    const t = screen.getByTestId('bao-gia').textContent ?? ''
    expect(t).toContain('RTX 4090')
    expect(t).toContain('$0.40/giờ')
    expect(t).toContain('$0.08')
    expect(t).toContain('$12.40')
    fireEvent.click(screen.getByTestId('thue-va-chay'))
    expect(onThue).toHaveBeenCalled()
  })
  it('vuot gioi han -> tat nut, cau VUOT_GIOI_HAN_TIEN', () => {
    render(<BaoGiaHop baoGia={{ ...bg, vuotGioiHan: true }} onThue={vi.fn()} onHuy={vi.fn()} />)
    expect((screen.getByTestId('thue-va-chay') as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText(/vượt giới hạn/)).toBeTruthy()
  })
  it('thieu tien -> cau VAST_HET_TIEN kem so', () => {
    render(
      <BaoGiaHop baoGia={{ ...bg, thieuTien: true, soDu: 0.02 }} onThue={vi.fn()} onHuy={vi.fn()} />
    )
    expect((screen.getByTestId('thue-va-chay') as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText(/không đủ tiền \(còn \$0.02, cần khoảng \$0.08\)/)).toBeTruthy()
  })
  it('may dang giu -> da ton + uoc tinh / gioi han', () => {
    render(<BaoGiaHop baoGia={{ ...bg, daTon: 0.05 }} onThue={vi.fn()} onHuy={vi.fn()} />)
    expect(screen.getByTestId('bao-gia').textContent).toContain(
      'Đã tốn $0.05 + ước tính $0.08 = $0.13 / giới hạn $5'
    )
  })
})

describe('DangChay - GPU thue', () => {
  it('giai doan cai dang sang, da ton', () => {
    const s: TrangThai = {
      ...TRANG_THAI_DAU,
      buoc: 'dang_chay',
      caiDat: { ...CAI_DAT_MAC_DINH, che_do: 'vast' },
      giaiDoanThue: 'cai',
      daTon: 0.03
    }
    render(<DangChay s={s} onHuy={vi.fn()} />)
    expect(screen.getByTestId('giai-doan-cai').className).toContain('hien-tai')
    expect(screen.getByTestId('giai-doan-thue').className).toContain('xong')
    expect(screen.getByTestId('da-ton').textContent).toContain('$0.03')
  })
  it('che do may nay khong hien giai doan', () => {
    render(
      <DangChay
        s={{ ...TRANG_THAI_DAU, buoc: 'dang_chay', caiDat: CAI_DAT_MAC_DINH }}
        onHuy={vi.fn()}
      />
    )
    expect(screen.queryByTestId('giai-doan-cai')).toBeNull()
  })
})

describe('MayThue', () => {
  it('MayGiu dem nguoc, tra may', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 8, 10, 0, 0))
    const onTra = vi.fn()
    render(<MayGiu den={Date.now() + 14 * 60_000 + 32_000} onTra={onTra} />)
    expect(screen.getByTestId('may-giu').textContent).toContain('14:32')
    act(() => vi.advanceTimersByTime(2000))
    expect(screen.getByTestId('may-giu').textContent).toContain('14:30')
    fireEvent.click(screen.getByTestId('tra-may'))
    expect(onTra).toHaveBeenCalled()
    vi.useRealTimers()
  })
  it('HoiVuotTien: chay tiep / dung lai', () => {
    const onTraLoi = vi.fn()
    render(<HoiVuotTienHop hoi={{ da_ton: 5, con_phut: 4, them: 0.1 }} onTraLoi={onTraLoi} />)
    expect(screen.getByTestId('hoi-vuot-tien').textContent).toContain(
      'Đã tốn $5.00, còn khoảng 4 phút (~$0.10)'
    )
    fireEvent.click(screen.getByTestId('chay-tiep'))
    expect(onTraLoi).toHaveBeenCalledWith(true)
    fireEvent.click(screen.getByTestId('dung-lai'))
    expect(onTraLoi).toHaveBeenCalledWith(false)
  })
  it('MayBoQuen: liet ke, tra may', () => {
    const onTra = vi.fn()
    render(<MayBoQuenBang may={[{ id: 7, gia_gio: 0.3 }]} onTra={onTra} />)
    expect(screen.getByTestId('may-bo-quen').textContent).toContain('$0.30/giờ')
    fireEvent.click(screen.getByTestId('tra-may-bo-quen-7'))
    expect(onTra).toHaveBeenCalledWith(7)
  })
})
