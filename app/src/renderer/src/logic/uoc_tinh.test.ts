import { describe, expect, it } from 'vitest'
import { conLai, type MauTienDo } from './uoc_tinh'

const m = (t: number, luot: number, xong: number): MauTienDo => ({
  t,
  luot,
  so_luot: 2,
  xong,
  tong: 1000
})

describe('conLai', () => {
  it('toc do trong luot hien tai', () => {
    expect(conLai([m(0, 1, 100), m(10, 1, 200)])).toBe(180)
  })
  it('bo mau cua luot truoc', () => {
    expect(conLai([m(0, 1, 900), m(5, 2, 0), m(15, 2, 100)])).toBe(90)
  })
  it('chi xet 30 giay cuoi', () => {
    expect(conLai([m(0, 2, 0), m(60, 2, 100), m(70, 2, 200)])).toBe(80)
  })
  it('thieu mau hoac khong tien -> null', () => {
    expect(conLai([])).toBeNull()
    expect(conLai([m(0, 1, 100)])).toBeNull()
    expect(conLai([m(0, 1, 100), m(10, 1, 100)])).toBeNull()
  })
})
