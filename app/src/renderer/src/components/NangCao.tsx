import type { CaiDat } from '../../../shared/kieu'
import { tenThe } from '../logic/gop_the'

export interface PropsNangCao {
  caiDat: CaiDat
  gpuCoSan: string[]
  idCoAnh: string[]
  doGiongRieng: Record<string, number>
  onDoiCaiDat: (thay: Partial<CaiDat>) => void
  onDoGiongRieng: (id: string, giaTri: number | null) => void
  onQuetLai: () => void
}

function Truot(p: {
  nhan: string
  gt: number
  min: number
  max: number
  buoc: number
  onDoi: (v: number) => void
  testid?: string
}): React.JSX.Element {
  return (
    <label className="truot">
      <span>{p.nhan}</span>
      <input
        type="range"
        min={p.min}
        max={p.max}
        step={p.buoc}
        value={p.gt}
        data-testid={p.testid}
        onChange={(e) => p.onDoi(Number(e.target.value))}
      />
      <b>{p.gt}</b>
    </label>
  )
}

export function NangCao(p: PropsNangCao): React.JSX.Element {
  const c = p.caiDat
  return (
    <details className="nang-cao" data-testid="nang-cao">
      <summary>Nâng cao</summary>
      <Truot
        nhan="Độ giống tối đa (thấp = chặt hơn)"
        gt={c.do_giong}
        min={0.2}
        max={0.6}
        buoc={0.05}
        onDoi={(v) => p.onDoiCaiDat({ do_giong: v })}
      />
      {p.idCoAnh.map((id) => (
        <div key={id} className="dong-rieng">
          <Truot
            nhan={`Độ giống riêng — ${tenThe(id)}`}
            gt={p.doGiongRieng[id] ?? c.do_giong}
            min={0.2}
            max={0.6}
            buoc={0.05}
            onDoi={(v) => p.onDoGiongRieng(id, v)}
          />
          {p.doGiongRieng[id] !== undefined && (
            <button className="nho" onClick={() => p.onDoGiongRieng(id, null)}>
              Dùng mức chung
            </button>
          )}
        </div>
      ))}
      <Truot
        nhan="Chất lượng video"
        gt={c.chat_luong}
        min={50}
        max={100}
        buoc={5}
        onDoi={(v) => p.onDoiCaiDat({ chat_luong: v })}
      />
      <Truot
        nhan="Số luồng (giảm nếu máy hết RAM)"
        gt={c.so_luong}
        min={1}
        max={16}
        buoc={1}
        onDoi={(v) => p.onDoiCaiDat({ so_luong: v })}
      />
      <label className="truot">
        <span>GPU</span>
        <select value={c.gpu} onChange={(e) => p.onDoiCaiDat({ gpu: e.target.value })}>
          <option value="">Tự động</option>
          {p.gpuCoSan.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </label>
      <div className="dong-rieng">
        <Truot
          nhan="Ngưỡng gom người (thấp = tách nhiều thẻ hơn)"
          gt={c.nguong}
          min={0.3}
          max={0.45}
          buoc={0.01}
          onDoi={(v) => p.onDoiCaiDat({ nguong: v })}
        />
        <button className="nho" onClick={p.onQuetLai}>
          Quét lại
        </button>
      </div>
    </details>
  )
}
