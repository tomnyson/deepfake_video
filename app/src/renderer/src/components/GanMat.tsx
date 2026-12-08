import { useMemo, useState } from 'react'
import type { CaiDat } from '../../../shared/kieu'
import { goiYChoThe, type The } from '../logic/gop_the'
import { chiaThe, tuGopCua } from '../logic/tu_gop'
import { docMmSs, macDinhTu, thoiLuong, vietMmSs } from '../logic/tao_job'
import {
  gopCua,
  canhBaoTruocKhiChay,
  coTheChay,
  trangThaiAnh,
  type HanhDong,
  type TrangThai
} from '../logic/trang_thai'
import { noiDuongDan, thuMucCua } from '../logic/dieu_khien'
import { NangCao } from './NangCao'
import { TheNguoi } from './TheNguoi'
import { XemCanh } from './XemCanh'

export interface PropsGanMat {
  s: TrangThai
  gui: (h: HanhDong) => void
  urlTep: (duongDan: string) => string
  onChonAnh: (id: string) => void
  onDoiCaiDat: (thay: Partial<CaiDat>) => void
  onQuetLai: () => void
  onChayThu: (tu: number) => void
  onChayCa: () => void
}

export function GanMat(p: PropsGanMat): React.JSX.Element {
  const { s, gui } = p
  const quet = s.quet
  const [xem, setXem] = useState<The | null>(null)
  const [oTu, setOTu] = useState<string | null>(null)
  const gop = useMemo(() => gopCua(s), [s])
  const chia = useMemo(
    () => (quet ? chiaThe(quet, gop, s.gan, Object.keys(s.loiThe)) : { chinh: [], khac: [] }),
    [quet, gop, s.gan, s.loiThe]
  )
  const tuGop = useMemo(
    () => (quet ? tuGopCua(quet, s.gop, s.gan, s.boTuDong, Object.keys(s.loiThe)) : {}),
    [quet, s.gop, s.gan, s.boTuDong, s.loiThe]
  )
  if (!quet || !s.quetJson) return <div />
  const thuMuc = thuMucCua(s.quetJson)
  const urlAnh = (ten: string): string =>
    p.urlTep(/^([a-zA-Z]:)?[\\/]/.test(ten) ? ten : noiDuongDan(thuMuc, ten))
  const theTheoId = Object.fromEntries([...chia.chinh, ...chia.khac].map((t) => [t.dau.id, t]))
  const veThe = (t: The): React.JSX.Element => (
    <TheNguoi
      key={t.dau.id}
      the={t}
      urlAnh={urlAnh}
      anh={s.gan[t.dau.id]}
      trangThai={trangThaiAnh(s, t.dau.id)}
      goiY={goiYChoThe(quet, gop, t.dau.id).map((g) => ({
        ...g,
        daBo: s.boTuDong.includes(g.id)
      }))}
      theTheoId={theTheoId}
      tuGop={tuGop[t.dau.id]}
      onChonAnh={p.onChonAnh}
      onBoAnh={(id) => gui({ loai: 'BO_ANH', id })}
      onGop={(a, b) => gui({ loai: 'GOP', a, b })}
      onBoGop={(dau) => gui({ loai: 'BO_GOP', dau })}
      onBoTuGop={(id) => gui({ loai: 'BO_TU_GOP', id })}
      onXemCanh={setXem}
    />
  )
  const tuChu = oTu ?? vietMmSs(macDinhTu(quet, s.gan))
  const tu = docMmSs(tuChu)
  const tuHopLe = tu !== null && tu <= Math.max(0, thoiLuong(quet) - 1)
  const chayDuoc = coTheChay(s)
  const canhBao = canhBaoTruocKhiChay(s)

  if (quet.nguoi.length === 0) {
    return (
      <section className="buoc">
        <h1>Không tìm thấy khuôn mặt nào trong video</h1>
        <p>Thử video khác, hoặc giảm ngưỡng phát hiện trong phiên bản sau.</p>
        <button className="chinh" onClick={() => gui({ loai: 'VE_CHON_VIDEO' })}>
          Chọn video khác
        </button>
      </section>
    )
  }

  return (
    <section className="buoc">
      <h1>3. Gán mặt mới cho từng người</h1>
      <p className="mo">Ai không được gán ảnh thì giữ nguyên mặt gốc.</p>
      <div className="luoi-the">{chia.chinh.map(veThe)}</div>
      {(chia.khac.length > 0 || quet.nguoi_it.so_lan > 0) && (
        <details className="nguoi-khac" data-testid="nguoi-khac">
          <summary>Người khác — giữ nguyên mặt ({chia.khac.length})</summary>
          <p className="mo">
            Ít xuất hiện hoặc không phải người cần đổi. Mở ra nếu muốn gán ảnh cho ai trong số này.
          </p>
          <div className="luoi-the">
            {chia.khac.map(veThe)}
            {quet.nguoi_it.so_lan > 0 && (
              <div className="the the-it">
                <div className="the-ten">Người khác (ít xuất hiện)</div>
                <div className="mo">{quet.nguoi_it.so_lan} lần · giữ nguyên</div>
              </div>
            )}
          </div>
        </details>
      )}

      <label className="o-chon">
        <input
          type="checkbox"
          data-testid="lam-net"
          checked={s.caiDat.lam_net_mat}
          onChange={(e) => p.onDoiCaiDat({ lam_net_mat: e.target.checked })}
        />
        Làm nét mặt (đẹp hơn, chậm hơn ~10 lần)
      </label>

      <NangCao
        caiDat={s.caiDat}
        gpuCoSan={s.gpuCoSan}
        idCoAnh={Object.keys(s.gan)}
        doGiongRieng={s.doGiongRieng}
        onDoiCaiDat={p.onDoiCaiDat}
        onDoGiongRieng={(id, gia_tri) => gui({ loai: 'DO_GIONG_RIENG', id, gia_tri })}
        onQuetLai={p.onQuetLai}
      />

      {canhBao.length > 0 && (
        <div className="canh-bao">
          {canhBao.map((c) => (
            <div key={c}>⚠ {c}</div>
          ))}
        </div>
      )}

      <div className="hang-chay">
        <label>
          Chạy thử 10 giây từ{' '}
          <input
            className={`o-tu${tuHopLe ? '' : ' sai'}`}
            data-testid="o-tu"
            value={tuChu}
            onChange={(e) => setOTu(e.target.value)}
          />
        </label>
        <button
          className="chinh"
          data-testid="chay-thu"
          disabled={!chayDuoc || !tuHopLe}
          onClick={() => tu !== null && p.onChayThu(tu)}
        >
          Chạy thử 10 giây
        </button>
        <button className="chinh" data-testid="chay-ca" disabled={!chayDuoc} onClick={p.onChayCa}>
          Chạy cả video
        </button>
      </div>
      {!chayDuoc && <p className="mo">Chọn ảnh mặt mới cho ít nhất một người để chạy.</p>}
      {xem && (
        <XemCanh the={xem} fps={quet.video.fps} urlAnh={urlAnh} onDong={() => setXem(null)} />
      )}
    </section>
  )
}
