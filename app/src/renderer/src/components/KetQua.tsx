import { useEffect, useRef, useState } from 'react'
import type { TrangThai } from '../logic/trang_thai'

export function KetQua(p: {
  s: TrangThai
  urlTep: (x: string) => string
  onMoThuMuc: (x: string) => void
  onVeGanMat: () => void
  onVideoKhac: () => void
}): React.JSX.Element {
  const kq = p.s.ketQua
  const vKq = useRef<HTMLVideoElement>(null)
  const vGoc = useRef<HTMLVideoElement>(null)
  const [soSanh, setSoSanh] = useState(false)
  const lech = kq?.thu?.tu ?? 0

  // dong bo video goc theo video ket qua: goc = lech + thoi diem ket qua
  useEffect(() => {
    const a = vKq.current
    const b = vGoc.current
    if (!soSanh || !a || !b) return
    const dongBo = (): void => {
      b.currentTime = lech + a.currentTime
    }
    const phat = (): void => {
      dongBo()
      void b.play()
    }
    const dung = (): void => b.pause()
    a.addEventListener('seeked', dongBo)
    a.addEventListener('play', phat)
    a.addEventListener('pause', dung)
    dongBo()
    return () => {
      a.removeEventListener('seeked', dongBo)
      a.removeEventListener('play', phat)
      a.removeEventListener('pause', dung)
    }
  }, [soSanh, lech])

  if (!kq) return <div />
  return (
    <section className="buoc">
      <h1>Xong!</h1>
      <div className={`hai-video${soSanh ? ' so-sanh' : ''}`}>
        {soSanh && p.s.video && (
          <figure>
            <video
              ref={vGoc}
              data-testid="video-goc"
              src={p.urlTep(p.s.video)}
              muted
              preload="auto"
            />
            <figcaption>Trước</figcaption>
          </figure>
        )}
        <figure>
          <video
            ref={vKq}
            data-testid="video-ket-qua"
            src={p.urlTep(kq.dauRa)}
            controls
            preload="auto"
          />
          <figcaption>{soSanh ? 'Sau' : kq.dauRa}</figcaption>
        </figure>
      </div>
      <div className="hang-chay">
        <button onClick={() => setSoSanh(!soSanh)}>
          {soSanh ? 'Tắt so sánh' : 'So sánh trước/sau'}
        </button>
        <button data-testid="mo-thu-muc" onClick={() => p.onMoThuMuc(kq.dauRa)}>
          Mở thư mục
        </button>
        <button className="chinh" data-testid="ve-gan-mat" onClick={p.onVeGanMat}>
          Về bước gán mặt
        </button>
        <button onClick={p.onVideoKhac}>Video khác</button>
      </div>
    </section>
  )
}
