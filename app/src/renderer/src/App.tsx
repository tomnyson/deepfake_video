import { useEffect, useReducer, useState } from 'react'
import type { CaiDat, DoiMatApi } from '../../shared/kieu'
import {
  chay,
  chiMotLuc,
  chonAnhCho,
  khoiDong,
  quetLai,
  quetVideo,
  xacNhanBaoGia
} from './logic/dieu_khien'
import { rutGon, TRANG_THAI_DAU } from './logic/trang_thai'
import { DangChay } from './components/DangChay'
import { GanMat } from './components/GanMat'
import { KetQua } from './components/KetQua'
import { ChonVideo, ChuaCai, DangQuet, DongYSuDung, ThongBaoLoi } from './components/ManPhu'
import { BaoGiaHop } from './components/BaoGiaHop'
import { CaiDatHop } from './components/CaiDatHop'
import { HoiVuotTienHop, MayBoQuenBang, MayGiu } from './components/MayThue'

const api = window.doimat
// Bam dup: khong mo hai hop thoai, khong xep hai lan chay
const khoa = {
  chonVideo: chiMotLuc(() => api.chonVideo()),
  chay: chiMotLuc(chay),
  quetLai: chiMotLuc(quetLai),
  xacNhanBaoGia: chiMotLuc(xacNhanBaoGia)
}
/** Kiem tra may thue bi bo quen (lan truoc app bi tat ngang) moi 10 phut */
const CHU_KY_MAY_BO_QUEN_MS = 600_000
const chonAnhMotLuc = chiMotLuc(() => api.chonAnh())
const apiChonAnh: DoiMatApi = {
  ...api,
  chonAnh: async () => (await chonAnhMotLuc()) ?? null
}
const BUOC = ['Chọn video', 'Quét', 'Gán mặt', 'Chạy']

function App(): React.JSX.Element {
  const [s, gui] = useReducer(rutGon, TRANG_THAI_DAU)
  const [moCaiDat, setMoCaiDat] = useState(false)

  const kiemMayBoQuen = (): void =>
    void api
      .mayBoQuen()
      .then((may) => gui({ loai: 'MAY_BO_QUEN', may }))
      .catch(() => undefined)

  useEffect(() => {
    void khoiDong(api, gui)
    return api.khiCoSuKien((e) => {
      if (e.loai === 'tien_do') gui({ loai: 'TIEN_DO', su_kien: e, t: performance.now() / 1000 })
      else if (e.loai === 'hoi_vuot_tien')
        gui({
          loai: 'HOI_VUOT_TIEN',
          hoi: { da_ton: e.da_ton, con_phut: e.con_phut, them: e.them }
        })
      else if (e.loai === 'may_giu') gui({ loai: 'MAY_GIU', den: e.den })
      else if (e.loai === 'tra_may_loi') kiemMayBoQuen()
    })
  }, [])

  useEffect(() => {
    kiemMayBoQuen()
    const h = setInterval(kiemMayBoQuen, CHU_KY_MAY_BO_QUEN_MS)
    return () => clearInterval(h)
  }, [])

  const traMayBoQuen = async (id: number): Promise<void> => {
    await api.traMayBoQuen(id)
    gui({ loai: 'MAY_BO_QUEN', may: s.mayBoQuen.filter((m) => m.id !== id) })
  }
  const traLoiVuotTien = (chayTiep: boolean): void => {
    gui({ loai: 'HOI_VUOT_TIEN', hoi: null })
    void api.traLoiVuotTien(chayTiep)
  }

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
      <header className="thanh-tren">
        <ol className="cac-buoc">
          {BUOC.map((b, i) => (
            <li key={b} className={i === soBuoc ? 'hien-tai' : i < soBuoc ? 'xong' : ''}>
              {i + 1}. {b}
            </li>
          ))}
        </ol>
        <span className="mo che-do">
          {s.caiDat.che_do === 'vast' ? 'Đang dùng: GPU thuê vast.ai' : ''}
        </span>
        <button className="nho" data-testid="mo-cai-dat" onClick={() => setMoCaiDat(true)}>
          ⚙ Cài đặt
        </button>
      </header>
      <main>
        {s.mayBoQuen.length > 0 && (
          <MayBoQuenBang may={s.mayBoQuen} onTra={(id) => void traMayBoQuen(id)} />
        )}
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
        {s.buoc === 'xong' && s.mayGiu !== undefined && (
          <MayGiu den={s.mayGiu} onTra={() => void api.traMayThue()} />
        )}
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
      {moCaiDat && (
        <CaiDatHop
          caiDat={s.caiDat}
          api={api}
          onDoiCaiDat={doiCaiDat}
          onDong={() => setMoCaiDat(false)}
        />
      )}
      {s.choBaoGia && (
        <BaoGiaHop
          baoGia={s.choBaoGia.baoGia}
          onThue={() => void khoa.xacNhanBaoGia(api, gui, s)}
          onHuy={() => gui({ loai: 'HUY_BAO_GIA' })}
        />
      )}
      {s.hoiVuotTien && <HoiVuotTienHop hoi={s.hoiVuotTien} onTraLoi={traLoiVuotTien} />}
      {s.buoc !== 'kiem_tra' && s.buoc !== 'chua_cai' && !s.caiDat.dong_y_su_dung && (
        <DongYSuDung onDongY={() => doiCaiDat({ dong_y_su_dung: true })} />
      )}
    </div>
  )
}

export default App
