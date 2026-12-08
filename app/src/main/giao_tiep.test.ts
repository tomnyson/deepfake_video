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

describe('chuanCaiDat - che do vast', () => {
  it('mac dinh may_nay, $5, chua dong y', () => {
    expect(chuanCaiDat(null)).toMatchObject({
      che_do: 'may_nay',
      gioi_han_tien: 5,
      dong_y_vast: false
    })
  })
  it('che do la -> may_nay, kep gioi han 1..100', () => {
    const c = chuanCaiDat({ che_do: 'xyz' as never, gioi_han_tien: 500 })
    expect(c.che_do).toBe('may_nay')
    expect(c.gioi_han_tien).toBe(100)
    expect(chuanCaiDat({ che_do: 'vast', gioi_han_tien: 0, dong_y_vast: true })).toMatchObject({
      che_do: 'vast',
      gioi_han_tien: 1,
      dong_y_vast: true
    })
  })
})
