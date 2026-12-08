import { useEffect, useState } from 'react'
import type { CaiDat, DoiMatApi } from '../../../shared/kieu'
import { dichLoi } from '../logic/dich_loi'
import { usd } from './tien'

export type ApiCaiDat = Pick<
  DoiMatApi,
  'luuKeyVast' | 'trangThaiVast' | 'xoaKeyVast' | 'moTrangKeyVast'
>

/** Hop Cai dat: noi xu ly video (may nay / GPU thue vast.ai), API key, gioi han tien. */
export function CaiDatHop(p: {
  caiDat: CaiDat
  api: ApiCaiDat
  onDoiCaiDat: (thay: Partial<CaiDat>) => void
  onDong: () => void
}): React.JSX.Element {
  const { caiDat, api } = p
  const [key, setKey] = useState('')
  const [coKey, setCoKey] = useState(false)
  const [soDu, setSoDu] = useState<number | null>(null)
  const [loi, setLoi] = useState<string | null>(null)
  const [dangKiem, setDangKiem] = useState(false)
  const [hoiRiengTu, setHoiRiengTu] = useState(false)

  useEffect(() => {
    let conDung = true
    void api.trangThaiVast().then((t) => {
      if (!conDung) return
      setCoKey(t.coKey)
      setSoDu(t.soDu ?? null)
      if (t.loi) setLoi(dichLoi(t.loi).tieuDe)
    })
    return () => {
      conDung = false
    }
  }, [api])

  const chonVast = (): void => {
    if (caiDat.dong_y_vast) p.onDoiCaiDat({ che_do: 'vast' })
    else setHoiRiengTu(true)
  }

  const kiemTra = async (): Promise<void> => {
    setDangKiem(true)
    setLoi(null)
    try {
      const r = await api.luuKeyVast(key)
      if (r.ok) {
        setCoKey(true)
        setSoDu(r.soDu)
        setKey('')
      } else setLoi(`${dichLoi(r.ma).tieuDe} ${dichLoi(r.ma).cachXuLy}`)
    } finally {
      setDangKiem(false)
    }
  }

  const xoa = async (): Promise<void> => {
    await api.xoaKeyVast()
    setCoKey(false)
    setSoDu(null)
  }

  return (
    <div className="lop-phu">
      <div className="hop cai-dat" role="dialog" aria-label="Cài đặt">
        <h2>Cài đặt</h2>
        <div className="hang-chon">
          <span>Xử lý video bằng:</span>
          <label>
            <input
              type="radio"
              data-testid="che-do-may-nay"
              checked={caiDat.che_do !== 'vast'}
              onChange={() => p.onDoiCaiDat({ che_do: 'may_nay' })}
            />
            Máy này
          </label>
          <label>
            <input
              type="radio"
              data-testid="che-do-vast"
              checked={caiDat.che_do === 'vast'}
              onChange={chonVast}
            />
            GPU thuê vast.ai
          </label>
        </div>

        {hoiRiengTu && (
          <div className="canh-bao">
            <p>
              Video và ảnh khuôn mặt sẽ được gửi tới máy thuê ở trung tâm dữ liệu của vast.ai để xử
              lý, và bị xóa cùng máy khi xong. Tiền thuê trừ vào tài khoản vast.ai của bạn.
            </p>
            <div className="hang-nut">
              <button
                className="chinh"
                data-testid="dong-y-vast"
                onClick={() => {
                  setHoiRiengTu(false)
                  p.onDoiCaiDat({ che_do: 'vast', dong_y_vast: true })
                }}
              >
                Đồng ý
              </button>
              <button onClick={() => setHoiRiengTu(false)}>Không</button>
            </div>
          </div>
        )}

        {caiDat.che_do === 'vast' && (
          <>
            <div className="hang-chon">
              <span>API key vast.ai:</span>
              <input
                type="password"
                data-testid="o-key"
                className="o-key"
                autoComplete="off"
                placeholder={coKey ? '•••••••• (đã lưu)' : 'Dán key vào đây'}
                value={key}
                onChange={(e) => setKey(e.target.value)}
              />
              <button
                data-testid="kiem-tra-key"
                disabled={!key.trim() || dangKiem}
                onClick={() => void kiemTra()}
              >
                {dangKiem ? 'Đang kiểm tra…' : 'Kiểm tra'}
              </button>
              {coKey && soDu !== null && (
                <span className="trang-thai ok" data-testid="so-du">
                  ✓ Số dư: {usd(soDu)}
                </span>
              )}
            </div>
            <div className="hang-chon">
              <button className="nho" onClick={() => void api.moTrangKeyVast()}>
                Lấy key ở đâu?
              </button>
              {coKey && (
                <button className="nho" data-testid="xoa-key" onClick={() => void xoa()}>
                  Xóa key
                </button>
              )}
            </div>
            {loi && <p className="trang-thai loi">{loi}</p>}
            <label className="hang-chon">
              <span>Giới hạn tiền mỗi lần chạy: $</span>
              <input
                type="number"
                min={1}
                max={100}
                className="o-tu"
                data-testid="gioi-han-tien"
                value={caiDat.gioi_han_tien}
                onChange={(e) => {
                  const n = Number(e.target.value)
                  if (Number.isFinite(n) && n >= 1 && n <= 100) p.onDoiCaiDat({ gioi_han_tien: n })
                }}
              />
            </label>
          </>
        )}
        <div className="hang-nut">
          <button className="chinh" data-testid="dong-cai-dat" onClick={p.onDong}>
            Xong
          </button>
        </div>
      </div>
    </div>
  )
}
