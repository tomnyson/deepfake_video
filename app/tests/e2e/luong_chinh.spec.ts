import { readFileSync } from 'fs'
import path from 'path'
import { expect, test } from '@playwright/test'
import { dongY, giaMoFile, MAU, moApp, taoUserData, VIDEO_NGUON } from './chung'

test('lan dau phai dong y, lan sau khong hoi lai', async () => {
  const ud = taoUserData()
  const a = await moApp(ud)
  await expect(a.w.getByTestId('dong-y')).toBeVisible()
  await dongY(a.w)
  await expect(a.w.getByTestId('dong-y')).toHaveCount(0)
  await a.app.close()
  const b = await moApp(ud)
  await expect(b.w.getByTestId('chon-video')).toBeVisible()
  await expect(b.w.getByTestId('dong-y')).toHaveCount(0)
  await b.app.close()
})

test('luong day du: quet, gan anh tu gop canh giong, gop tay theo goi y, chay thu', async () => {
  const ud = taoUserData()
  const { app, w } = await moApp(ud)
  await dongY(w)
  await giaMoFile(app, VIDEO_NGUON)
  await w.getByTestId('chon-video').click()
  for (const id of ['n1', 'n2', 'n3', 'n4']) await expect(w.getByTestId(`the-${id}`)).toBeVisible()

  // gan anh n1 -> n4 (cung nguoi, goc khac) tu vao n1
  await giaMoFile(app, path.join(MAU, 'anh_moi.jpg'))
  await w.getByTestId('chon-anh-n1').click()
  await expect(w.getByTestId('trang-thai-anh-n1')).toContainText('✓')
  await expect(w.getByTestId('the-n4')).toHaveCount(0)
  await expect(w.getByTestId('tu-gop-n1')).toContainText('1')

  // gop tay: n3 ~ n2 (the chua gan anh, khong tu gop)
  await w.getByTestId('goi-y-n2-n3').click()
  await expect(w.getByTestId('the-n3')).toHaveCount(0)

  await w.getByTestId('o-tu').fill('00:05')
  await w.getByTestId('chay-thu').click()
  await expect(w.getByTestId('tien-do-doi')).toBeVisible()
  await expect(w.getByTestId('con-lai')).not.toBeEmpty()
  const video = w.getByTestId('video-ket-qua')
  await expect(video).toBeVisible({ timeout: 15000 })
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState))
    .toBeGreaterThanOrEqual(1)

  const thamSo = JSON.parse(readFileSync(path.join(ud, 'doi_thamso.json'), 'utf8'))
  expect(Object.keys(thamSo.gan)).toEqual(['n1'])
  expect(thamSo.gop).toEqual(
    expect.arrayContaining([
      ['n2', 'n3'],
      ['n1', 'n4']
    ])
  )
  expect(thamSo.gop).toHaveLength(2)
  expect(thamSo.thu).toEqual({ tu: 5, dai: 10 })
  expect(thamSo.video).toBe(VIDEO_NGUON)
  await app.close()
})

test('anh nhieu mat: bao loi tren the, chua chay duoc', async () => {
  const { app, w } = await moApp(taoUserData())
  await dongY(w)
  await giaMoFile(app, VIDEO_NGUON)
  await w.getByTestId('chon-video').click()
  await giaMoFile(app, path.join(MAU, 'nhieu_mat.jpg'))
  await w.getByTestId('chon-anh-n2').click()
  await expect(w.getByTestId('trang-thai-anh-n2')).toContainText('Ảnh có nhiều khuôn mặt')
  await expect(w.getByTestId('chay-thu')).toBeDisabled()
  await app.close()
})

test('huy giua chung: ve gan mat, giu anh, khong bao loi', async () => {
  const { app, w } = await moApp(taoUserData(), { DOIMAT_E2E_DOI_MS: '1000' })
  await dongY(w)
  await giaMoFile(app, VIDEO_NGUON)
  await w.getByTestId('chon-video').click()
  await giaMoFile(app, path.join(MAU, 'anh_moi.jpg'))
  await w.getByTestId('chon-anh-n1').click()
  await expect(w.getByTestId('trang-thai-anh-n1')).toContainText('✓')
  await w.getByTestId('chay-thu').click()
  await expect(w.getByTestId('tien-do-doi')).toBeVisible()
  await w.getByTestId('huy').click()
  await expect(w.getByTestId('chay-thu')).toBeVisible({ timeout: 5000 })
  await expect(w.getByTestId('trang-thai-anh-n1')).toContainText('✓')
  await expect(w.getByTestId('loi')).toHaveCount(0)
  await app.close()
})

test('engine khong chay duoc: bao loi de hieu + mo log', async () => {
  const { app, w } = await moApp(taoUserData(), {
    DOIMAT_ENGINE_LENH: JSON.stringify(['/khong/co/python'])
  })
  await expect(w.getByTestId('chua-cai')).toContainText('Không chạy được bộ xử lý')
  await expect(w.getByTestId('mo-log')).toBeVisible()
  await app.close()
})
