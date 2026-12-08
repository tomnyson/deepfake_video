/* eslint-disable @typescript-eslint/explicit-function-return-type */
// Engine gia chay "tren may thue" (qua chay_job.sh, DOIMAT_PYTHON_XA). Doc tham_so.json, phat su kien, ghi ket qua.
// DOIMAT_GIA_KIEU: ok (mac dinh) | loi | cham (chay rat lau, de huy / vuot tien)
import { readFileSync, writeFileSync } from 'fs'
import path from 'path'

const i = process.argv.indexOf('--tham-so')
const t = JSON.parse(readFileSync(process.argv[i + 1], 'utf8'))
const kieu = process.env.DOIMAT_GIA_KIEU || 'ok'
const phat = (s) => process.stdout.write(JSON.stringify(s) + '\n')
const cho = (ms) => new Promise((r) => setTimeout(r, ms))

phat({ loai: 'bat_dau', lenh: 'doi' })
phat({ loai: 'tien_do', buoc: 'lam_nong' })
if (kieu === 'loi') {
  phat({ loai: 'loi', ma: 'KHONG_THAY_MAT_NGUON', thong_bao: 'gia' })
  process.exit(1)
}
const tong = kieu === 'cham' ? 100000 : 3
for (let x = 1; x <= tong; x++) {
  phat({ loai: 'tien_do', buoc: 'doi', luot: 1, so_luot: 1, nguoi: 'n1', xong: x, tong })
  await cho(kieu === 'cham' ? 50 : 5)
}
const goc = t.dau_ra.replace(/\.mp4$/, '')
const dauRa = t.thu ? `${goc}_thu_${t.thu.tu}s.mp4` : t.dau_ra
// Kenh cuc bo: '/doimat' la thu muc DOIMAT_THU_MUC tren may nay
const ve = (p) =>
  process.env.DOIMAT_THU_MUC ? p.replace(/^\/doimat/, process.env.DOIMAT_THU_MUC) : p
writeFileSync(ve(dauRa), 'video ket qua ' + path.basename(t.video))
phat({ loai: 'ket_qua', du_lieu: { dau_ra: dauRa, giay: 1 } })
