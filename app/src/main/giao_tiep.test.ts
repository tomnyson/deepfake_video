import { describe, expect, it } from 'vitest'
import { CAI_DAT_MAC_DINH } from '../shared/kieu'
import { chuanCaiDat } from './giao_tiep'

describe('chuanCaiDat', () => {
  it('rong -> mac dinh', () => {
    expect(chuanCaiDat(null)).toEqual(CAI_DAT_MAC_DINH)
  })
  it('kep gia tri ngoai khoang, giu dong y', () => {
    const c = chuanCaiDat({
      dong_y_su_dung: true,
      do_giong: 5,
      so_luong: 0,
      chat_luong: 'x' as unknown as number
    })
    expect(c).toMatchObject({ dong_y_su_dung: true, do_giong: 0.6, so_luong: 1, chat_luong: 90 })
  })
})
