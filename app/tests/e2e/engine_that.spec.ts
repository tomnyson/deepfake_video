/** Engine that tren video that: chi chay khi co DOIMAT_VIDEO_TEST va DOIMAT_ANH_TEST (may tac gia). */
import { existsSync } from 'fs'
import path from 'path'
import { expect, test } from '@playwright/test'
import { dongY, giaMoFile, moApp, taoUserData } from './chung'

const VIDEO = process.env.DOIMAT_VIDEO_TEST ?? ''
const ANH = process.env.DOIMAT_ANH_TEST ?? ''

test('engine that: quet, gan anh be + gop goi y, chay thu 02:15', async () => {
  test.skip(
    !existsSync(VIDEO) || !existsSync(path.join(ANH, 'con.png')),
    'Can DOIMAT_VIDEO_TEST va DOIMAT_ANH_TEST'
  )
  test.setTimeout(15 * 60_000)
  const { app, w } = await moApp(taoUserData(), {}, false)
  await dongY(w)
  await giaMoFile(app, VIDEO)
  await w.getByTestId('chon-video').click()
  const theDau = w.locator('[data-testid^="the-n"]').first()
  await expect(theDau).toBeVisible({ timeout: 10 * 60_000 })
  const id = ((await theDau.getAttribute('data-testid')) ?? '').slice('the-'.length)

  await giaMoFile(app, path.join(ANH, 'con.png'))
  await w.getByTestId(`chon-anh-${id}`).click()
  await expect(w.getByTestId(`trang-thai-anh-${id}`)).toContainText('✓', { timeout: 3 * 60_000 })
  // nhan moi goi y gop cua the (nhu nguoi dung that), lap tới khi het
  for (let i = 0; i < 10; i++) {
    const goiY = w.locator(`[data-testid^="goi-y-${id}-"]`)
    if ((await goiY.count()) === 0) break
    await goiY.first().click()
  }

  await w.getByTestId('o-tu').fill('02:15')
  await w.getByTestId('chay-thu').click()
  const video = w.getByTestId('video-ket-qua')
  await expect(video).toBeVisible({ timeout: 10 * 60_000 })
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState))
    .toBeGreaterThanOrEqual(1)
  const doDai = await video.evaluate((v: HTMLVideoElement) => v.duration)
  expect(Math.abs(doDai - 10)).toBeLessThanOrEqual(1)
  await app.close()
})
