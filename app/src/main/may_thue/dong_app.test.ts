import { describe, expect, it } from 'vitest'
import { traMayKhiDong } from './dong_app'

describe('traMayKhiDong', () => {
  it('huy treo (SSH chet) -> van goi traMay song song, xong trong han', async () => {
    const goi: string[] = []
    const bat = Date.now()
    await traMayKhiDong(
      {
        huy: () => {
          goi.push('huy')
          return new Promise(() => undefined)
        },
        traMay: async () => {
          goi.push('traMay')
        }
      },
      100
    )
    expect(goi).toContain('traMay')
    expect(Date.now() - bat).toBeLessThan(1000)
  })

  it('traMay loi -> khong nem loi khi dong', async () => {
    await expect(
      traMayKhiDong(
        { huy: async () => undefined, traMay: async () => Promise.reject(new Error('x')) },
        100
      )
    ).resolves.toBeUndefined()
  })
})
