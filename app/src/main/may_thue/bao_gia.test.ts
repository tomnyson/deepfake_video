import { describe, expect, it } from 'vitest'
import { PHUT_CAI, TOC_DO_GPU, uocTinh } from './bao_gia'

const may = { id: 1, gpu: 'RTX 4090', giaGio: 0.4, gpuRamMb: 24000, inetUp: 200, inetDown: 800 }

describe('uocTinh', () => {
  it('6000 khung x 2 luot tren 4090 $0.40/h', () => {
    const r = uocTinh({ soKhung: 6000, soLuot: 2, may, dungLuongMb: 500 })
    expect(r.phut).toBeCloseTo(7 + 12000 / 70 / 60 + (2 * 500) / 200 / 60 + 1, 3)
    expect(r.tien).toBe(0.08)
  })
  it('GPU la dung toc do mac dinh 30', () => {
    const r = uocTinh({
      soKhung: 1800,
      soLuot: 1,
      may: { ...may, gpu: 'Tesla T4' },
      dungLuongMb: 0
    })
    expect(r.phut).toBeCloseTo(PHUT_CAI + 1 + 1, 3)
    expect(TOC_DO_GPU['RTX 3090']).toBe(40)
  })
})
