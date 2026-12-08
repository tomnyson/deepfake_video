import { tenThe } from '../logic/gop_the'
import { conLai } from '../logic/uoc_tinh'
import type { TrangThai } from '../logic/trang_thai'
import { ThanhTienDo } from './ManPhu'

function vietConLai(giay: number | null): string {
  if (giay === null) return 'đang ước tính…'
  if (giay < 60) return 'còn chưa tới 1 phút'
  if (giay < 3600) return `còn ~${Math.ceil(giay / 60)} phút`
  return `còn ~${Math.floor(giay / 3600)} giờ ${Math.ceil((giay % 3600) / 60)} phút`
}

export function DangChay({ s, onHuy }: { s: TrangThai; onHuy: () => void }): React.JSX.Element {
  const t = s.tienDo
  const doi = t && t.buoc === 'doi' ? t : null
  return (
    <section className="buoc">
      <h1>4. Đang đổi mặt{s.chayThu ? ' (chạy thử 10 giây)' : ''}</h1>
      {t?.buoc === 'lam_nong' && <p>Đang chuẩn bị GPU…</p>}
      {doi ? (
        <p>
          Lượt {doi.luot}/{doi.so_luot} — {tenThe(doi.nguoi)}
        </p>
      ) : (
        <p className="mo">Đang khởi động…</p>
      )}
      <ThanhTienDo phan={doi && doi.tong > 0 ? doi.xong / doi.tong : 0} testid="tien-do-doi" />
      <p data-testid="con-lai">{vietConLai(conLai(s.mauTienDo))}</p>
      <button data-testid="huy" onClick={onHuy}>
        Hủy
      </button>
    </section>
  )
}
