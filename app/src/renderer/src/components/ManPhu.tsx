/** Cac man nho: dong y su dung, chua cai, chon video, dang quet, thong bao loi. */
import { useState } from 'react'
import type { SuKienTienDo } from '../../../shared/kieu'
import { dichLoi } from '../logic/dich_loi'
import type { LoiHienThi } from '../logic/trang_thai'

export function DongYSuDung({ onDongY }: { onDongY: () => void }): React.JSX.Element {
  return (
    <div className="lop-phu">
      <div className="hop" data-testid="hop-dong-y">
        <h2>Sử dụng có trách nhiệm</h2>
        <p>
          Chỉ dùng khuôn mặt của bản thân hoặc người đã đồng ý. Không dùng để giả mạo, lừa đảo, bôi
          nhọ hay tạo nội dung khiêu dâm. Video gốc có bản quyền của nhà sản xuất; đăng lại có thể
          bị đánh bản quyền dù đã đổi mặt.
        </p>
        <button className="chinh" data-testid="dong-y" onClick={onDongY}>
          Tôi đồng ý
        </button>
      </div>
    </div>
  )
}

export function ChuaCai(p: {
  loi?: LoiHienThi
  onThuLai: () => void
  onMoLog: (log?: string) => void
}): React.JSX.Element {
  const d = dichLoi(p.loi?.ma ?? 'ENGINE_KHONG_CHAY')
  return (
    <section className="buoc" data-testid="chua-cai">
      <h1>{d.tieuDe}</h1>
      <p>{d.cachXuLy}</p>
      {p.loi?.thong_bao && <pre className="chi-tiet">{p.loi.thong_bao}</pre>}
      <div className="hang-chay">
        <button className="chinh" onClick={p.onThuLai}>
          Thử lại
        </button>
        <button data-testid="mo-log" onClick={() => p.onMoLog(p.loi?.log)}>
          Mở log
        </button>
      </div>
    </section>
  )
}

export function ChonVideo(p: {
  onChon: () => void
  onTha: (file: File) => void
}): React.JSX.Element {
  const [dangTha, setDangTha] = useState(false)
  return (
    <section className="buoc">
      <h1>1. Chọn video</h1>
      <div
        className={`vung-tha${dangTha ? ' dang-tha' : ''}`}
        data-testid="vung-tha"
        onDragOver={(e) => {
          e.preventDefault()
          setDangTha(true)
        }}
        onDragLeave={() => setDangTha(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDangTha(false)
          const f = e.dataTransfer.files[0]
          if (f) p.onTha(f)
        }}
      >
        <p>Kéo thả video vào đây</p>
        <p className="mo">hoặc</p>
        <button className="chinh" data-testid="chon-video" onClick={p.onChon}>
          Chọn video…
        </button>
      </div>
    </section>
  )
}

export function ThanhTienDo({
  phan,
  testid
}: {
  phan: number
  testid?: string
}): React.JSX.Element {
  const pt = Math.max(0, Math.min(100, Math.round(phan * 100)))
  return (
    <div className="thanh" data-testid={testid}>
      <div className="thanh-day" style={{ width: `${pt}%` }} />
      <span>{pt}%</span>
    </div>
  )
}

export function DangQuet(p: { tienDo?: SuKienTienDo; onHuy: () => void }): React.JSX.Element {
  const t = p.tienDo
  const phan = t && t.buoc === 'quet' && t.tong > 0 ? t.xong / t.tong : 0
  return (
    <section className="buoc">
      <h1>2. Đang tìm khuôn mặt trong video…</h1>
      <p className="mo">Lần đầu có thể mất vài phút. Mở lại cùng video thì không phải quét lại.</p>
      <ThanhTienDo phan={phan} testid="tien-do-quet" />
      <button data-testid="huy" onClick={p.onHuy}>
        Hủy
      </button>
    </section>
  )
}

export function ThongBaoLoi(p: {
  loi: LoiHienThi
  onDong: () => void
  onMoLog: (log?: string) => void
}): React.JSX.Element {
  const d = dichLoi(p.loi.ma)
  return (
    <div className="thong-bao-loi" data-testid="loi" role="alert">
      <div>
        <b>{d.tieuDe}</b>
        {d.cachXuLy && <div>{d.cachXuLy}</div>}
        {p.loi.thong_bao && (
          <details>
            <summary>Chi tiết</summary>
            <pre className="chi-tiet">{p.loi.thong_bao}</pre>
          </details>
        )}
      </div>
      <div className="hang-nut">
        <button data-testid="mo-log" onClick={() => p.onMoLog(p.loi.log)}>
          Mở log
        </button>
        <button onClick={p.onDong}>Đóng</button>
      </div>
    </div>
  )
}
