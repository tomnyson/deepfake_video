import type { BaoGia } from '../../../shared/kieu'
import { dichLoi } from '../logic/dich_loi'
import { usd } from './tien'

/** Bao gia truoc khi thue may (hoac truoc khi chay ca video tren may dang giu). */
export function BaoGiaHop(p: {
  baoGia: BaoGia
  onThue: () => void
  onHuy: () => void
}): React.JSX.Element {
  const b = p.baoGia
  const chan = b.vuotGioiHan || b.thieuTien
  return (
    <div className="lop-phu">
      <div className="hop" role="dialog" aria-label="Báo giá" data-testid="bao-gia">
        <h2>Thuê GPU trên vast.ai</h2>
        <p>
          Máy: <b>{b.may.gpu}</b> — {usd(b.may.giaGio)}/giờ
        </p>
        <p>
          Ước tính: khoảng {Math.ceil(b.phut)} phút, {usd(b.tien)}
          {b.daTon > 0 ? '' : ' (gồm cài đặt và gửi file)'}
        </p>
        {b.daTon > 0 && (
          <p>
            Đã tốn {usd(b.daTon)} + ước tính {usd(b.tien)} = {usd(b.daTon + b.tien)} / giới hạn $
            {b.gioiHan}
          </p>
        )}
        <p className="mo">Số dư vast.ai: {usd(b.soDu)}</p>
        {b.vuotGioiHan && (
          <p className="trang-thai loi">
            Lần chạy này vượt giới hạn ${b.gioiHan}. {dichLoi('VUOT_GIOI_HAN_TIEN').cachXuLy}
          </p>
        )}
        {b.thieuTien && (
          <p className="trang-thai loi">
            Tài khoản vast.ai không đủ tiền (còn {usd(b.soDu)}, cần khoảng {usd(b.tien)}).
          </p>
        )}
        <div className="hang-nut">
          <button className="chinh" data-testid="thue-va-chay" disabled={chan} onClick={p.onThue}>
            Thuê và chạy
          </button>
          <button data-testid="huy-bao-gia" onClick={p.onHuy}>
            Hủy
          </button>
        </div>
      </div>
    </div>
  )
}
