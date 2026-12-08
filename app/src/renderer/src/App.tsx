import { useEffect, useReducer } from 'react'
import type { CaiDat, DoiMatApi } from '../../shared/kieu'
import { chay, chiMotLuc, chonAnhCho, khoiDong, quetLai, quetVideo } from './logic/dieu_khien'
import { rutGon, TRANG_THAI_DAU } from './logic/trang_thai'
import { DangChay } from './components/DangChay'
import { GanMat } from './components/GanMat'
import { KetQua } from './components/KetQua'
import { ChonVideo, ChuaCai, DangQuet, DongYSuDung, ThongBaoLoi } from './components/ManPhu'

const api = window.doimat
// Bam dup: khong mo hai hop thoai, khong xep hai lan chay
const khoa = {
  chonVideo: chiMotLuc(() => api.chonVideo()),
  chay: chiMotLuc(chay),
  quetLai: chiMotLuc(quetLai)
}
const chonAnhMotLuc = chiMotLuc(() => api.chonAnh())
const apiChonAnh: DoiMatApi = {
  ...api,
  chonAnh: async () => (await chonAnhMotLuc()) ?? null
}
const BUOC = ['Chọn video', 'Quét', 'Gán mặt', 'Chạy']

function App(): React.JSX.Element {
  const [s, gui] = useReducer(rutGon, TRANG_THAI_DAU)

  useEffect(() => {
    void khoiDong(api, gui)
    return api.khiCoSuKien((e) => {
      if (e.loai === 'tien_do') gui({ loai: 'TIEN_DO', su_kien: e, t: performance.now() / 1000 })
    })
  }, [])

  const doiCaiDat = (thay: Partial<CaiDat>): void => {
    gui({ loai: 'DOI_CAI_DAT', thay })
    void api.ghiCaiDat({ ...s.caiDat, ...thay })
  }

  const chonVideo = (video: string | null): void => {
    if (video) void quetVideo(api, gui, video, s.caiDat)
  }
  const moLog = (log?: string): void => void api.moLog(log ?? '')
  const huy = (): void => void api.huy()
  const soBuoc = {
    kiem_tra: 0,
    chua_cai: 0,
    chon_video: 0,
    dang_quet: 1,
    gan_mat: 2,
    dang_chay: 3,
    xong: 3
  }[s.buoc]

  return (
    <div className="app">
      <header>
        <ol className="cac-buoc">
          {BUOC.map((b, i) => (
            <li key={b} className={i === soBuoc ? 'hien-tai' : i < soBuoc ? 'xong' : ''}>
              {i + 1}. {b}
            </li>
          ))}
        </ol>
      </header>
      <main>
        {s.loi && s.buoc !== 'chua_cai' && (
          <ThongBaoLoi loi={s.loi} onDong={() => gui({ loai: 'DONG_LOI' })} onMoLog={moLog} />
        )}
        {s.buoc === 'kiem_tra' && <p className="mo">Đang kiểm tra bộ xử lý…</p>}
        {s.buoc === 'chua_cai' && (
          <ChuaCai loi={s.loi} onMoLog={moLog} onThuLai={() => void khoiDong(api, gui)} />
        )}
        {s.buoc === 'chon_video' && (
          <ChonVideo
            onChon={async () => chonVideo((await khoa.chonVideo()) ?? null)}
            onTha={async (f) => {
              const p = api.duongDanCuaTep(f)
              if (!p) return
              await api.choPhep(p)
              chonVideo(p)
            }}
          />
        )}
        {s.buoc === 'dang_quet' && <DangQuet tienDo={s.tienDo} onHuy={huy} />}
        {s.buoc === 'gan_mat' && (
          <GanMat
            s={s}
            gui={gui}
            urlTep={api.urlTep}
            onChonAnh={(id) => void chonAnhCho(apiChonAnh, gui, id, s.caiDat.gpu)}
            onDoiCaiDat={doiCaiDat}
            onQuetLai={() => void khoa.quetLai(api, gui, s)}
            onChayThu={(tu) => void khoa.chay(api, gui, s, tu)}
            onChayCa={() => void khoa.chay(api, gui, s)}
          />
        )}
        {s.buoc === 'dang_chay' && <DangChay s={s} onHuy={huy} />}
        {s.buoc === 'xong' && (
          <KetQua
            s={s}
            urlTep={api.urlTep}
            onMoThuMuc={(x) => void api.moThuMuc(x)}
            onVeGanMat={() => gui({ loai: 'VE_GAN_MAT' })}
            onVideoKhac={() => gui({ loai: 'VE_CHON_VIDEO' })}
          />
        )}
      </main>
      {s.buoc !== 'kiem_tra' && s.buoc !== 'chua_cai' && !s.caiDat.dong_y_su_dung && (
        <DongYSuDung onDongY={() => doiCaiDat({ dong_y_su_dung: true })} />
      )}
    </div>
  )
}

export default App
