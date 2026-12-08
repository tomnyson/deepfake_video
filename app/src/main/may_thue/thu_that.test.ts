/**
 * Chay THAT tren vast.ai (ton vai xu). Chi chay khi co:
 *   DOIMAT_VAST_KEY_TEST  = API key vast.ai
 *   DOIMAT_THU_THAT_JOB   = file JSON tham so doi (video, quet, gan, dau_ra) tu mot lan quet that
 * Vi du: DOIMAT_VAST_KEY_TEST=... DOIMAT_THU_THAT_JOB=/tmp/job.json npx vitest run thu_that --testTimeout=3600000
 */
import { readFileSync } from 'fs'
import os from 'os'
import path from 'path'
import { describe, expect, it } from 'vitest'
import { thongSoJob } from './dieu_phoi_vast'
import { KenhSsh, taoKhoaSsh } from './kenh_ssh'
import { PhienThue } from './phien_thue'
import { VastApi } from './vast_api'

const KEY = process.env.DOIMAT_VAST_KEY_TEST
const JOB = process.env.DOIMAT_THU_THAT_JOB
const REPO = path.resolve(__dirname, '../../../..')

describe.skipIf(!KEY || !JOB)('vast.ai that', () => {
  it('chay thu 10 giay tu 02:15, tra may, khong con may doimat-', async () => {
    const api = new VastApi(KEY as string)
    const khoa = taoKhoaSsh(os.tmpdir())
    const nhat: string[] = []
    const phien = new PhienThue({
      api,
      moKenh: (host, port) => KenhSsh.noi({ host, port, khoaRieng: khoa.rieng, thuLai: 60 }),
      thuMucScript: path.join(REPO, 'may_thue'),
      thuMucEngine: path.join(REPO, 'engine'),
      khoaSsh: khoa,
      gioiHan: 1,
      hoiVuotTien: async () => false,
      ghiLog: (d) => {
        nhat.push(d)
        process.stdout.write(d + '\n')
      }
    })
    const thamSo = { ...JSON.parse(readFileSync(JOB as string, 'utf8')), thu: { tu: 135, dai: 10 } }
    const t = thongSoJob(thamSo)
    const bg = await phien.baoGia(thamSo, t.soKhung, t.soLuot, t.dungLuongMb)
    process.stdout.write(`bao gia: ${JSON.stringify(bg)}\n`)
    const kq = await phien.chay(thamSo, bg, true, (s) =>
      process.stdout.write(JSON.stringify(s) + '\n')
    )
    await phien.traMay()
    expect(kq).toMatchObject({ ok: true })
    expect(await api.cacMayDoimat()).toEqual([])
  })
})
