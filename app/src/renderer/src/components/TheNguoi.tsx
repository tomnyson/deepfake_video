import type { The } from '../logic/gop_the'
import { tenThe } from '../logic/gop_the'
import { dichLoi } from '../logic/dich_loi'
import type { KetKiemAnh } from '../logic/trang_thai'

export interface PropsTheNguoi {
  the: The
  urlAnh: (ten: string) => string
  anh?: string
  trangThai?: 'dang_kiem' | KetKiemAnh
  /** daBo: nguoi dung da bo tu gop the nay -> van cho Gop nhung khong giuc */
  goiY: { id: string; khoang_cach: number; daBo?: boolean }[]
  theTheoId: Record<string, The>
  onChonAnh: (id: string) => void
  onBoAnh: (id: string) => void
  onGop: (a: string, b: string) => void
  onBoGop: (dau: string) => void
  /** id cac the app tu gop vao the nay (bo duoc tung the) */
  tuGop?: string[]
  onBoTuGop?: (id: string) => void
  onXemCanh: (the: The) => void
}

function TrangThaiAnh({
  id,
  t
}: {
  id: string
  t?: 'dang_kiem' | KetKiemAnh
}): React.JSX.Element | null {
  if (t === undefined) return null
  if (t === 'dang_kiem')
    return (
      <div className="trang-thai dang" data-testid={`trang-thai-anh-${id}`}>
        Đang kiểm tra ảnh…
      </div>
    )
  if (t === 'ok')
    return (
      <div className="trang-thai ok" data-testid={`trang-thai-anh-${id}`}>
        ✓ Ảnh dùng được
      </div>
    )
  return (
    <div className="trang-thai loi" data-testid={`trang-thai-anh-${id}`} title={t.thong_bao}>
      {dichLoi(t.ma).tieuDe}. {dichLoi(t.ma).cachXuLy}
    </div>
  )
}

export function TheNguoi(p: PropsTheNguoi): React.JSX.Element {
  const { the } = p
  const id = the.dau.id
  const coAnh = p.anh !== undefined
  const canGop = coAnh && p.goiY.some((g) => !g.daBo)
  const tu = new Set(p.tuGop ?? [])
  const thanhVienTay = the.thanhVien.slice(1).filter((n) => !tu.has(n.id))
  const thanhVienTu = the.thanhVien.slice(1).filter((n) => tu.has(n.id))
  return (
    <div
      className={`the${coAnh ? ' co-anh' : ''}${canGop ? ' can-gop' : ''}`}
      data-testid={`the-${id}`}
    >
      <div className="the-anh">
        <img src={p.urlAnh(the.dau.anh_dai_dien)} alt={tenThe(id)} />
        {coAnh && <img className="anh-moi" src={p.urlAnh(p.anh as string)} alt="Ảnh mới" />}
      </div>
      <div className="the-ten">
        {tenThe(id)} <span className="mo">· {the.soLan} lần</span>
      </div>
      {thanhVienTay.length > 0 && (
        <div className="thanh-vien">
          {thanhVienTay.map((n) => (
            <img
              key={n.id}
              src={p.urlAnh(n.anh_dai_dien)}
              alt={tenThe(n.id)}
              title={tenThe(n.id)}
            />
          ))}
          <button className="nho" data-testid={`bo-gop-${id}`} onClick={() => p.onBoGop(id)}>
            Bỏ gộp
          </button>
        </div>
      )}
      {thanhVienTu.length > 0 && (
        <div className="tu-gop" data-testid={`tu-gop-${id}`}>
          <div className="mo">Tự gộp {thanhVienTu.length} cảnh giống (dùng chung ảnh này):</div>
          <div className="thanh-vien">
            {thanhVienTu.map((n) => (
              <span key={n.id} className="tu-gop-canh">
                <img src={p.urlAnh(n.anh_dai_dien)} alt={tenThe(n.id)} title={tenThe(n.id)} />
                <button
                  className="nho"
                  data-testid={`bo-tu-gop-${n.id}`}
                  title={`${tenThe(n.id)} không phải người này`}
                  onClick={() => p.onBoTuGop?.(n.id)}
                >
                  Bỏ
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
      <TrangThaiAnh id={id} t={p.trangThai} />
      <div className="the-nut">
        <button className="chinh" data-testid={`chon-anh-${id}`} onClick={() => p.onChonAnh(id)}>
          {coAnh ? 'Đổi ảnh khác' : 'Chọn ảnh mặt mới'}
        </button>
        {coAnh && (
          <button className="nho" data-testid={`bo-anh-${id}`} onClick={() => p.onBoAnh(id)}>
            Bỏ ảnh
          </button>
        )}
        <button className="nho" data-testid={`xem-canh-${id}`} onClick={() => p.onXemCanh(the)}>
          Xem cảnh
        </button>
      </div>
      {p.goiY.length > 0 && (
        <div className="goi-y">
          {canGop && (
            <div className="goi-y-tieu-de">Có thể là cùng một người ở góc mặt khác — nên gộp:</div>
          )}
          {p.goiY.map((g) => {
            const kia = p.theTheoId[g.id]
            return (
              <div key={g.id} className="goi-y-dong">
                {kia && <img src={p.urlAnh(kia.dau.anh_dai_dien)} alt={tenThe(g.id)} />}
                <span>Có thể cùng người với {tenThe(g.id)}</span>
                <button data-testid={`goi-y-${id}-${g.id}`} onClick={() => p.onGop(id, g.id)}>
                  Gộp
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
