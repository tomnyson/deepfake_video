import { mkdtempSync, readFileSync, existsSync } from 'fs'
import os from 'os'
import path from 'path'
import { describe, expect, it } from 'vitest'
import type { SuKien } from '../shared/kieu'
import { HangDoiEngine } from './chay_engine'

const GIA = path.join(__dirname, '__mau__', 'engine_gia_don_gian.mjs')

function taoHangDoi(
  them: Partial<ConstructorParameters<typeof HangDoiEngine>[0]> = {}
): HangDoiEngine {
  const tam = mkdtempSync(path.join(os.tmpdir(), 'chay_engine-'))
  return new HangDoiEngine({
    lenh: process.execPath,
    dau: [GIA],
    cwd: tam,
    thuMucTam: path.join(tam, 'tam'),
    thuMucLog: path.join(tam, 'log'),
    ...them
  })
}

describe('HangDoiEngine', () => {
  it('ket_qua: chuyen moi su kien theo thu tu, dong rac vao log', async () => {
    const h = taoHangDoi()
    const nhan: SuKien[] = []
    const kq = await h.chay('quet', { hanh_vi: 'ket_qua' }, (s) => nhan.push(s))
    expect(kq.ok).toBe(true)
    expect(kq.ok && kq.du_lieu).toEqual({ so_nguoi: 3 })
    expect(nhan.map((s) => s.loai)).toEqual(['bat_dau', 'tien_do', 'tien_do', 'ket_qua'])
    expect(existsSync(kq.log)).toBe(true)
    expect(readFileSync(kq.log, 'utf8')).toContain('dong rac khong phai json')
  })

  it('loi tu engine', async () => {
    const kq = await taoHangDoi().chay('kiem_anh', { hanh_vi: 'loi' }, () => {})
    expect(kq).toMatchObject({ ok: false, ma: 'KHONG_THAY_MAT_NGUON' })
  })

  it('thoat khong ket qua -> ENGINE_KHONG_CHAY kem ma thoat va stderr', async () => {
    const kq = await taoHangDoi().chay('quet', { hanh_vi: 'thoat_3' }, () => {})
    expect(kq.ok).toBe(false)
    expect(!kq.ok && kq.ma).toBe('ENGINE_KHONG_CHAY')
    expect(!kq.ok && kq.thong_bao).toMatch(/3/)
    expect(!kq.ok && kq.thong_bao).toMatch(/loi native/)
  })

  it('khong co python -> ENGINE_KHONG_CHAY, khong throw', async () => {
    const kq = await taoHangDoi({ lenh: '/khong/co/python', dau: [] }).chay(
      'kiem_tra',
      {},
      () => {}
    )
    expect(kq).toMatchObject({ ok: false, ma: 'ENGINE_KHONG_CHAY' })
  })

  it('utf-8 bi cat giua ky tu va \\r\\n', async () => {
    const kq = await taoHangDoi().chay('quet', { hanh_vi: 'tung_byte' }, () => {})
    expect(kq.ok && kq.du_lieu).toEqual({ ten: 'Bà nội' })
  })

  it('chay noi tiep, khong chong nhau', async () => {
    const h = taoHangDoi()
    const file = path.join(mkdtempSync(path.join(os.tmpdir(), 'cham-')), 'tg.txt')
    await Promise.all([
      h.chay('quet', { hanh_vi: 'cham', file }, () => {}),
      h.chay('quet', { hanh_vi: 'cham', file }, () => {})
    ])
    const so = readFileSync(file, 'utf8')
      .trim()
      .split('\n')
      .map((d) => Number(d.split(' ')[1]))
    expect(so).toHaveLength(4)
    expect(so[1]).toBeLessThanOrEqual(so[2])
  })

  it('huy hop tac qua stdin', async () => {
    const h = taoHangDoi()
    const bat = Date.now()
    const p = h.chay('doi', { hanh_vi: 'cho_huy' }, (s) => {
      if (s.loai === 'tien_do') h.huy()
    })
    expect(await p).toMatchObject({ ok: false, ma: 'DA_HUY' })
    expect(Date.now() - bat).toBeLessThan(2000)
    expect(h.dangChay()).toBe(false)
  })

  it.skipIf(process.platform === 'win32')(
    'huy: engine thoat ngay van giet chau con song (ffmpeg cua FaceFusion)',
    async () => {
      const h = taoHangDoi()
      const filePid = path.join(mkdtempSync(path.join(os.tmpdir(), 'pid-')), 'pid')
      const kq = await h.chay('doi', { hanh_vi: 'huy_de_chau', file_pid: filePid }, (s) => {
        if (s.loai === 'tien_do') h.huy()
      })
      expect(kq).toMatchObject({ ok: false, ma: 'DA_HUY' })
      const pid = Number(readFileSync(filePid, 'utf8'))
      await new Promise((r) => setTimeout(r, 200))
      expect(() => process.kill(pid, 0)).toThrow()
    }
  )

  it('khong ghi duoc thu muc tam: tra loi de hieu, khong nem', async () => {
    const h = taoHangDoi({ thuMucTam: '/dev/null/khong_tao_duoc' })
    const kq = await h.chay('quet', { hanh_vi: 'ket_qua' }, () => undefined)
    expect(kq).toMatchObject({ ok: false, ma: 'ENGINE_KHONG_CHAY' })
    expect(h.dangChay()).toBe(false)
  })

  it('huy cung: engine bo qua stdin -> giet ca cay sau thoi han', async () => {
    const h = taoHangDoi({ thoiHanHuyMs: 500 })
    const filePid = path.join(mkdtempSync(path.join(os.tmpdir(), 'pid-')), 'pid')
    const bat = Date.now()
    const kq = await h.chay('doi', { hanh_vi: 'bo_qua_huy', file_pid: filePid }, (s) => {
      if (s.loai === 'tien_do') h.huy()
    })
    expect(kq).toMatchObject({ ok: false, ma: 'DA_HUY' })
    expect(Date.now() - bat).toBeLessThan(5000)
    if (process.platform !== 'win32') {
      const pidCon = Number(readFileSync(filePid, 'utf8'))
      await new Promise((r) => setTimeout(r, 200))
      expect(() => process.kill(pidCon, 0)).toThrow()
    }
  })

  it('huy khi khong chay gi thi khong loi', () => {
    expect(() => taoHangDoi().huy()).not.toThrow()
  })
})
