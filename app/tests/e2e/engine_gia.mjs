/* eslint-disable @typescript-eslint/explicit-function-return-type */
// Engine gia cho E2E: cung giao thuc JSON-lines voi engine/cli.py, khong can Python/FaceFusion.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import os from 'os'
import path from 'path'
import { fileURLToPath } from 'url'

const MAU = path.join(path.dirname(fileURLToPath(import.meta.url)), 'mau')
const VIDEO_MAU = path.join(os.tmpdir(), 'doimat-e2e', 'mau.mp4')
const args = process.argv.slice(2)
const lenh = args[0]
const t = JSON.parse(readFileSync(args[args.indexOf('--tham-so') + 1], 'utf8'))
const ra = (o) => process.stdout.write(JSON.stringify(o) + '\n')
const ngu = (ms) => new Promise((r) => setTimeout(r, ms))

let daHuy = false
process.stdin.setEncoding('utf8')
process.stdin.on('data', (d) => {
  if (d.includes('huy')) daHuy = true
})
process.stdin.on('end', () => (daHuy = true))
const kiemHuy = () => {
  if (daHuy) {
    ra({ loai: 'loi', ma: 'DA_HUY', thong_bao: 'Da huy' })
    process.exit(1)
  }
}

const nguoi = (id, so_lan, khung) => ({
  id,
  so_lan,
  anh_dai_dien: `${id}.jpg`,
  canh_mau: [{ khung, anh: `${id}_c0.jpg` }],
  tham_chieu: { khung, vi_tri: 0 },
  exemplars: [[0]]
})

ra({ loai: 'bat_dau', lenh })
if (lenh === 'kiem_tra') {
  ra({ loai: 'ket_qua', du_lieu: { facefusion: '3.9.2', ffmpeg: true, gpu_co_san: ['cpu'] } })
} else if (lenh === 'quet') {
  for (let i = 1; i <= 3; i++) {
    ra({ loai: 'tien_do', buoc: 'quet', xong: i * 60, tong: 180 })
    await ngu(100)
    kiemHuy()
  }
  mkdirSync(t.thu_muc, { recursive: true })
  for (const f of ['n1', 'n2', 'n3', 'n1_c0', 'n2_c0', 'n3_c0'])
    copyFileSync(path.join(MAU, f + '.jpg'), path.join(t.thu_muc, f + '.jpg'))
  // n4 = n1 nhin nghieng (dung lai anh n1)
  copyFileSync(path.join(MAU, 'n1.jpg'), path.join(t.thu_muc, 'n4.jpg'))
  copyFileSync(path.join(MAU, 'n1_c0.jpg'), path.join(t.thu_muc, 'n4_c0.jpg'))
  const quet = {
    phien_ban: 3,
    video: { duong_dan: t.video, ma: 'gia', fps: 30, tong_khung: 900 },
    buoc: 5,
    nguong: t.nguong ?? 0.38,
    toi_thieu: 3,
    nguoi: [
      nguoi('n1', 100, 150),
      nguoi('n2', 60, 300),
      nguoi('n3', 20, 450),
      nguoi('n4', 15, 600)
    ],
    nguoi_it: { so_lan: 4, exemplars: [] },
    // n4 cung nguoi n1 (tu gop khi n1 co anh); n3 ~ n2 (gop tay)
    goi_y_gop: [
      { a: 'n1', b: 'n4', khoang_cach: 0.385 },
      { a: 'n2', b: 'n3', khoang_cach: 0.39 }
    ],
    cung_khung: [['n1', 'n2']]
  }
  const file = path.join(t.thu_muc, 'quet.json')
  writeFileSync(file, JSON.stringify(quet))
  ra({ loai: 'ket_qua', du_lieu: { quet_json: file, so_nguoi: 4 } })
} else if (lenh === 'kiem_anh') {
  await ngu(150)
  if (path.basename(t.anh).includes('nhieu'))
    ra({ loai: 'loi', ma: 'NHIEU_MAT_NGUON', thong_bao: 'Anh co 2 khuon mat' })
  else ra({ loai: 'ket_qua', du_lieu: { so_mat: 1 } })
} else if (lenh === 'doi') {
  if (process.env.DOIMAT_E2E_GHI)
    writeFileSync(path.join(process.env.DOIMAT_E2E_GHI, 'doi_thamso.json'), JSON.stringify(t))
  const moiBuoc = Number(process.env.DOIMAT_E2E_DOI_MS || 200)
  for (let i = 1; i <= 10; i++) {
    ra({
      loai: 'tien_do',
      buoc: 'doi',
      luot: 1,
      so_luot: 1,
      nguoi: Object.keys(t.gan)[0],
      xong: i * 30,
      tong: 300
    })
    await ngu(moiBuoc)
    kiemHuy()
  }
  const { dir, name, ext } = path.parse(t.dau_ra)
  const dauRa = t.thu ? path.join(dir, `${name}_thu_${t.thu.tu}s${ext}`) : t.dau_ra
  copyFileSync(VIDEO_MAU, dauRa)
  ra({ loai: 'ket_qua', du_lieu: { dau_ra: dauRa } })
}
process.exit(0)
