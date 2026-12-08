/** Engine that tren video that: chi chay khi co DOIMAT_VIDEO_TEST va DOIMAT_ANH_TEST (may tac gia). */
import { existsSync } from 'fs'
import path from 'path'
import { expect, test } from '@playwright/test'
import { dongY, giaMoFile, moApp, taoUserData } from './chung'

const VIDEO = process.env.DOIMAT_VIDEO_TEST ?? ''
const ANH = process.env.DOIMAT_ANH_TEST ?? ''

test('engine that: quet, gan anh be -> tu gop 3 canh, chay thu 02:15', async () => {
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
  // 1_ok.mp4: be nghieng (n4), khoc (n7), nghieng sat (n9) tu vao the be, khong can bam Gop
  await expect(w.getByTestId(`tu-gop-${id}`)).toContainText('3')
  for (const k of ['n4', 'n7', 'n9']) await expect(w.getByTestId(`the-${k}`)).toHaveCount(0)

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
