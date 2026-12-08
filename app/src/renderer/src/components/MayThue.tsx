import { useEffect, useState } from 'react'
import type { HoiVuotTien, MayBoQuen } from '../logic/trang_thai'
import { usd } from './tien'

/** Hop hoi khi tien da ton cham gioi han giua luc chay. */
export function HoiVuotTienHop(p: {
  hoi: HoiVuotTien
  onTraLoi: (chayTiep: boolean) => void
}): React.JSX.Element {
  return (
    <div className="lop-phu">
      <div className="hop" role="dialog" data-testid="hoi-vuot-tien">
        <h2>Đã chạm giới hạn tiền</h2>
        <p>
          Đã tốn {usd(p.hoi.da_ton)}, còn khoảng {Math.ceil(p.hoi.con_phut)} phút (~
          {usd(p.hoi.them)}). Chạy tiếp hay dừng?
        </p>
        <p className="mo">Không trả lời trong 10 phút thì app sẽ dừng và trả máy.</p>
        <div className="hang-nut">
          <button className="chinh" data-testid="chay-tiep" onClick={() => p.onTraLoi(true)}>
            Chạy tiếp
          </button>
          <button data-testid="dung-lai" onClick={() => p.onTraLoi(false)}>
            Dừng và trả máy
          </button>
        </div>
      </div>
    </div>
  )
}

/** Cac may doimat- con song khong thuoc lan chay nao (lan truoc app bi tat ngang). */
export function MayBoQuenBang(p: {
  may: MayBoQuen[]
  onTra: (id: number) => void
}): React.JSX.Element {
  return (
    <div className="canh-bao" data-testid="may-bo-quen">
      {p.may.map((m) => (
        <div key={m.id} className="hang-chon">
          <span>
            Còn máy thuê #{m.id} đang tính tiền ({usd(m.gia_gio)}/giờ) từ lần trước.
          </span>
          <button
            className="nho"
            data-testid={`tra-may-bo-quen-${m.id}`}
            onClick={() => p.onTra(m.id)}
          >
            Trả máy
          </button>
        </div>
      ))}
    </div>
  )
}

const mmss = (ms: number): string => {
  const g = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(g / 60)}:${String(g % 60).padStart(2, '0')}`
}

/** Dem nguoc may dang giu sau chay thu. */
export function MayGiu(p: { den: number; onTra: () => void }): React.JSX.Element {
  const [bayGio, setBayGio] = useState(() => Date.now())
  useEffect(() => {
    const h = setInterval(() => setBayGio(Date.now()), 1000)
    return () => clearInterval(h)
  }, [])
  return (
    <div className="hang-chon may-giu" data-testid="may-giu">
      <span>Máy thuê còn giữ {mmss(p.den - bayGio)} để chạy cả video không phải cài lại.</span>
      <button className="nho" data-testid="tra-may" onClick={p.onTra}>
        Trả máy ngay
      </button>
    </div>
  )
}
