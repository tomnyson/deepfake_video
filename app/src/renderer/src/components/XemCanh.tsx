import type { The } from '../logic/gop_the'
import { tenThe } from '../logic/gop_the'
import { vietMmSs } from '../logic/tao_job'

export function XemCanh(p: {
  the: The
  fps: number
  urlAnh: (ten: string) => string
  onDong: () => void
}): React.JSX.Element {
  const canh = p.the.thanhVien.flatMap((n) => n.canh_mau).sort((a, b) => a.khung - b.khung)
  return (
    <div className="lop-phu" onClick={p.onDong}>
      <div className="hop" onClick={(e) => e.stopPropagation()} data-testid="xem-canh">
        <h2>Các cảnh của {tenThe(p.the.dau.id)}</h2>
        <div className="luoi-canh">
          {canh.map((c) => (
            <figure key={c.anh}>
              <img src={p.urlAnh(c.anh)} alt="" />
              <figcaption>{vietMmSs(p.fps > 0 ? c.khung / p.fps : 0)}</figcaption>
            </figure>
          ))}
        </div>
        <button onClick={p.onDong}>Đóng</button>
      </div>
    </div>
  )
}
