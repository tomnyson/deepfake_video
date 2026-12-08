/**
 * Che do GPU thue vast.ai, khong ton tien: server vast gia (HTTP), "may thue" la thu muc tam
 * (DOIMAT_KENH_CUC_BO), engine tren may thue la engine gia, cai dat gia ghi san_sang ngay.
 */
import { cpSync, mkdtempSync, writeFileSync } from 'fs'
import http from 'http'
import type { AddressInfo } from 'net'
import os from 'os'
import path from 'path'
import { expect, test, type Page } from '@playwright/test'
import { dongY, giaMoFile, MAU, moApp, taoUserData, VIDEO_NGUON } from './chung'

const KEY_DUNG = 'khoa_vast_dung_123'
const REPO = path.join(__dirname, '..', '..', '..')
const PY_XA_GIA = path.join(__dirname, '..', '..', 'src', 'main', '__mau__', 'python_xa_gia.sh')

interface VastGia {
  url: string
  xoa: number[]
  dong: () => Promise<void>
}

async function vastGia(): Promise<VastGia> {
  const xoa: number[] = []
  const tra = (res: http.ServerResponse, ma: number, json: unknown): void => {
    res.writeHead(ma, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(json))
  }
  const server = http.createServer((req, res) => {
    if (req.headers.authorization !== 'Bearer ' + KEY_DUNG) return tra(res, 401, { msg: 'bad key' })
    const u = req.url ?? ''
    const m = req.method
    if (m === 'GET' && u === '/api/v0/users/current/') return tra(res, 200, { credit: 12.4 })
    if (m === 'POST' && u === '/api/v0/bundles/')
      return tra(res, 200, {
        offers: [
          {
            id: 9,
            gpu_name: 'RTX 4090',
            dph_total: 0.4,
            gpu_ram: 24000,
            inet_up: 500,
            inet_down: 500
          }
        ]
      })
    if (m === 'PUT' && u === '/api/v0/asks/9/')
      return tra(res, 200, { success: true, new_contract: 501 })
    if (m === 'POST' && u === '/api/v0/instances/501/ssh/') return tra(res, 200, { success: true })
    if (m === 'GET' && u === '/api/v0/instances/501/?owner=me')
      return tra(res, 200, {
        instances: {
          id: 501,
          actual_status: 'running',
          ssh_host: 'h',
          ssh_port: 22,
          dph_total: 0.4
        }
      })
    if (m === 'GET' && u === '/api/v0/instances/?owner=me') return tra(res, 200, { instances: [] })
    const xoaMay = /^\/api\/v0\/instances\/(\d+)\/$/.exec(u)
    if (m === 'DELETE' && xoaMay) {
      xoa.push(Number(xoaMay[1]))
      return tra(res, 200, { success: true })
    }
    tra(res, 404, { msg: 'khong co ' + m + ' ' + u })
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const { port } = server.address() as AddressInfo
  return {
    url: `http://127.0.0.1:${port}/api/v0`,
    xoa,
    dong: () => new Promise((r) => server.close(() => r()))
  }
}

function moiTruongVast(v: VastGia, them: Record<string, string> = {}): Record<string, string> {
  const script = mkdtempSync(path.join(os.tmpdir(), 'doimat-script-'))
  cpSync(path.join(REPO, 'may_thue'), script, { recursive: true })
  writeFileSync(path.join(script, 'cai_dat.sh'), 'echo san_sang > "$DOIMAT_THU_MUC/trang_thai"\n')
  return {
    DOIMAT_VAST_URL: v.url,
    DOIMAT_KENH_CUC_BO: mkdtempSync(path.join(os.tmpdir(), 'doimat-may-thue-')),
    DOIMAT_PYTHON_XA: PY_XA_GIA,
    DOIMAT_MAY_THUE_SCRIPT: script,
    ...them
  }
}

async function batVast(w: Page, key = KEY_DUNG): Promise<void> {
  await w.getByTestId('mo-cai-dat').click()
  await w.getByTestId('che-do-vast').click()
  await w.getByTestId('dong-y-vast').click()
  await w.getByTestId('o-key').fill(key)
  await w.getByTestId('kiem-tra-key').click()
}

async function denGanMat(app: Parameters<typeof giaMoFile>[0], w: Page): Promise<void> {
  await giaMoFile(app, VIDEO_NGUON)
  await w.getByTestId('chon-video').click()
  await giaMoFile(app, path.join(MAU, 'anh_moi.jpg'))
  await w.getByTestId('chon-anh-n1').click()
  await expect(w.getByTestId('trang-thai-anh-n1')).toContainText('✓')
}

test('key sai bao loi, key dung hien so du', async () => {
  const v = await vastGia()
  const { app, w } = await moApp(taoUserData(), moiTruongVast(v))
  await dongY(w)
  await batVast(w, 'khoa_sai_99999')
  await expect(w.getByText('API key vast.ai không đúng.', { exact: false })).toBeVisible()
  await w.getByTestId('o-key').fill(KEY_DUNG)
  await w.getByTestId('kiem-tra-key').click()
  await expect(w.getByTestId('so-du')).toContainText('$12.40')
  await expect(w.locator('body')).not.toContainText(KEY_DUNG)
  await app.close()
  await v.dong()
})

test('chay thu tren GPU thue: bao gia, cac giai doan, ket qua, giu may, tra may', async () => {
  const v = await vastGia()
  const { app, w } = await moApp(taoUserData(), moiTruongVast(v))
  await dongY(w)
  await batVast(w)
  await expect(w.getByTestId('so-du')).toContainText('$12.40')
  await w.getByTestId('dong-cai-dat').click()
  await denGanMat(app, w)
  await w.getByTestId('o-tu').fill('00:05')
  await w.getByTestId('chay-thu').click()
  await expect(w.getByTestId('bao-gia')).toContainText('RTX 4090')
  await w.getByTestId('thue-va-chay').click()
  await expect(w.getByTestId('giai-doan-thue')).toBeVisible()
  await expect(w.getByTestId('video-ket-qua')).toBeVisible({ timeout: 20_000 })
  await expect(w.getByTestId('may-giu')).toContainText('Máy thuê còn giữ')
  expect(v.xoa).toEqual([])
  await w.getByTestId('tra-may').click()
  await expect(w.getByTestId('may-giu')).toHaveCount(0)
  expect(v.xoa).toEqual([501])
  await app.close()
  await v.dong()
})

test('huy giua luc doi tren GPU thue: ve gan mat, tra may', async () => {
  const v = await vastGia()
  const { app, w } = await moApp(taoUserData(), moiTruongVast(v, { DOIMAT_GIA_KIEU: 'cham' }))
  await dongY(w)
  await batVast(w)
  await expect(w.getByTestId('so-du')).toBeVisible()
  await w.getByTestId('dong-cai-dat').click()
  await denGanMat(app, w)
  await w.getByTestId('chay-thu').click()
  await w.getByTestId('thue-va-chay').click()
  await expect(w.getByTestId('giai-doan-doi')).toHaveClass(/hien-tai/, { timeout: 20_000 })
  await w.getByTestId('huy').click()
  await expect(w.getByTestId('chay-thu')).toBeVisible({ timeout: 10_000 })
  await expect(w.getByTestId('loi')).toHaveCount(0)
  await expect.poll(() => v.xoa).toEqual([501])
  await app.close()
  await v.dong()
})
