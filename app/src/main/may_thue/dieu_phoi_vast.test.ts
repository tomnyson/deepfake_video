import { mkdtempSync, writeFileSync } from 'fs'
import os from 'os'
import path from 'path'
import { describe, expect, it } from 'vitest'
import { DieuPhoiVast, thongSoJob, type ApiDieuPhoi } from './dieu_phoi_vast'
import type { MaHoa } from './kho_key'
import { LoiVast, type MayThue } from './vast_api'

const KEY = 'abcDEF123_key'
const maHoa: MaHoa = {
  isEncryptionAvailable: () => true,
  encryptString: (s) => Buffer.from([...s].reverse().join('')),
  decryptString: (b) => [...b.toString()].reverse().join('')
}

function tao(o: { soDu?: number | Error; may?: MayThue[] } = {}): {
  d: DieuPhoiVast
  keyDaDung: string[]
  traMay: number[]
} {
  const keyDaDung: string[] = []
  const traMay: number[] = []
  const d = new DieuPhoiVast({
    thuMucDuLieu: mkdtempSync(path.join(os.tmpdir(), 'dp-')),
    thuMucScript: '/x/may_thue',
    thuMucEngine: '/x/engine',
    maHoa,
    guiSuKien: () => {},
    taoApi: (key) => {
      keyDaDung.push(key)
      return {
        soDu: async () => {
          if (o.soDu instanceof Error) throw o.soDu
          return o.soDu ?? 12.4
        },
        cacMayDoimat: async () => o.may ?? [],
        traMay: async (id: number) => {
          traMay.push(id)
        }
      } as unknown as ApiDieuPhoi
    }
  })
  return { d, keyDaDung, traMay }
}

describe('DieuPhoiVast', () => {
  it('key sai (401) -> khong luu', async () => {
    const { d } = tao({ soDu: new LoiVast('VAST_KEY_SAI', 'x') })
    expect(await d.luuKey(KEY)).toMatchObject({ ok: false, ma: 'VAST_KEY_SAI' })
    expect((await d.trangThai()).coKey).toBe(false)
  })

  it('key rong / ky tu la -> VAST_KEY_SAI, khong goi API', async () => {
    const { d, keyDaDung } = tao()
    expect(await d.luuKey('  ')).toMatchObject({ ok: false, ma: 'VAST_KEY_SAI' })
    expect(await d.luuKey('a b;rm')).toMatchObject({ ok: false, ma: 'VAST_KEY_SAI' })
    expect(keyDaDung).toEqual([])
  })

  it('key dung -> luu, trangThai co so du, khong tra key', async () => {
    const { d, keyDaDung } = tao()
    expect(await d.luuKey('  ' + KEY + '\n')).toEqual({ ok: true, soDu: 12.4 })
    expect(keyDaDung).toEqual([KEY])
    const tt = await d.trangThai()
    expect(tt).toEqual({ coKey: true, soDu: 12.4 })
    expect(JSON.stringify(tt)).not.toContain(KEY)
  })

  it('xoaKey -> het key', async () => {
    const { d } = tao()
    await d.luuKey(KEY)
    d.xoaKey()
    expect((await d.trangThai()).coKey).toBe(false)
  })

  it('chay khong co bao gia cua main -> THAM_SO_SAI', async () => {
    const { d } = tao()
    await d.luuKey(KEY)
    expect(await d.chay({ video: 'x' }, 5, () => {})).toMatchObject({
      ok: false,
      ma: 'THAM_SO_SAI'
    })
  })

  it('chua co key -> baoGia bao VAST_KEY_SAI', async () => {
    const { d } = tao()
    expect(await d.baoGia({}, 5)).toMatchObject({ ok: false, ma: 'VAST_KEY_SAI' })
  })

  it('mayBoQuen liet ke may doimat-, traMayBoQuen goi DELETE', async () => {
    const { d, traMay } = tao({
      may: [{ id: 7, trangThai: 'running', giaGio: 0.3, nhan: 'doimat-a' }]
    })
    await d.luuKey(KEY)
    expect(await d.mayBoQuen()).toEqual([{ id: 7, gia_gio: 0.3 }])
    await d.traMayBoQuen(7)
    expect(traMay).toEqual([7])
  })

  it('traMayBoQuen chi tra may vua liet ke', async () => {
    const { d, traMay } = tao({
      may: [{ id: 7, trangThai: 'running', giaGio: 0.3, nhan: 'doimat-a' }]
    })
    await d.luuKey(KEY)
    await d.traMayBoQuen(99)
    expect(traMay).toEqual([])
    await d.mayBoQuen()
    await d.traMayBoQuen(99)
    expect(traMay).toEqual([])
  })

  it('bao gia roi chay: thue may dau loi -> thu cac may ung vien khac', async () => {
    const thue: number[] = []
    const dir = mkdtempSync(path.join(os.tmpdir(), 'dp-job-'))
    writeFileSync(path.join(dir, 'v.mp4'), 'v')
    writeFileSync(path.join(dir, 'q.json'), JSON.stringify({ video: { tong_khung: 10, fps: 25 } }))
    const may = (id: number): Record<string, unknown> => ({
      id,
      gpu: 'RTX 4090',
      giaGio: 0.4,
      gpuRamMb: 24000,
      inetUp: 500,
      inetDown: 500
    })
    const d = new DieuPhoiVast({
      thuMucDuLieu: mkdtempSync(path.join(os.tmpdir(), 'dp-')),
      thuMucScript: path.join(__dirname, '..', '..', '..', '..', 'may_thue'),
      thuMucEngine: '/x/engine',
      maHoa,
      guiSuKien: () => {},
      taoApi: () =>
        ({
          soDu: async () => 50,
          timMay: async () => [may(1), may(2), may(3)],
          thue: async (id: number) => {
            thue.push(id)
            throw new LoiVast('VAST_LOI_API', 'no_such_ask')
          },
          cacMayDoimat: async () => [],
          traMay: async () => {}
        }) as unknown as ApiDieuPhoi
    })
    await d.luuKey(KEY)
    const thamSo = {
      video: path.join(dir, 'v.mp4'),
      quet: path.join(dir, 'q.json'),
      gan: { n1: 'a' }
    }
    expect(await d.baoGia(thamSo, 5)).toMatchObject({ ok: true })
    expect(await d.chay(thamSo, 5, () => {})).toMatchObject({ ok: false, ma: 'VAST_KHONG_CO_MAY' })
    expect(thue).toEqual([1, 2, 3])
  })

  it('loi API khong lo key', async () => {
    const { d } = tao({ soDu: new LoiVast('VAST_MAT_KET_NOI', 'fetch failed ' + KEY) })
    const r = await d.luuKey(KEY)
    expect(JSON.stringify(r)).not.toContain(KEY)
  })
})

describe('thongSoJob', () => {
  it('so khung tu quet.json, thu thi theo dai x fps', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'ts-'))
    const video = path.join(dir, 'v.mp4')
    writeFileSync(video, Buffer.alloc(2_000_000))
    const quet = path.join(dir, 'quet.json')
    writeFileSync(quet, JSON.stringify({ video: { tong_khung: 3000, fps: 25 } }))
    const t = { video, quet, gan: { n1: 'a', n2: 'b' } }
    expect(thongSoJob(t)).toEqual({ soKhung: 3000, soLuot: 2, dungLuongMb: 2 })
    expect(thongSoJob({ ...t, thu: { tu: 0, dai: 10 } }).soKhung).toBe(250)
  })
})
