/* eslint-disable @typescript-eslint/explicit-function-return-type */
// Engine gia cho test chay_engine: hanh vi theo tham_so.hanh_vi
import { appendFileSync, readFileSync, writeFileSync } from 'fs'
import { spawn } from 'child_process'

const args = process.argv.slice(2)
const lenh = args[0]
const thamSo = JSON.parse(readFileSync(args[args.indexOf('--tham-so') + 1], 'utf8'))
const ra = (o) => process.stdout.write(JSON.stringify(o) + '\n')
const ngu = (ms) => new Promise((r) => setTimeout(r, ms))

ra({ loai: 'bat_dau', lenh })
switch (thamSo.hanh_vi) {
  case 'ket_qua':
    ra({ loai: 'tien_do', buoc: 'quet', xong: 1, tong: 2 })
    process.stdout.write('dong rac khong phai json\n')
    ra({ loai: 'tien_do', buoc: 'quet', xong: 2, tong: 2 })
    ra({ loai: 'ket_qua', du_lieu: { so_nguoi: 3 } })
    break
  case 'loi':
    ra({ loai: 'loi', ma: 'KHONG_THAY_MAT_NGUON', thong_bao: 'khong thay' })
    process.exit(1)
    break
  case 'thoat_3':
    process.stderr.write('Traceback rac\nloi native\n')
    process.exit(3)
    break
  case 'cham':
    appendFileSync(thamSo.file, `bat_dau ${Date.now()}\n`)
    await ngu(300)
    appendFileSync(thamSo.file, `ket_thuc ${Date.now()}\n`)
    ra({ loai: 'ket_qua', du_lieu: {} })
    break
  case 'tung_byte': {
    const b = Buffer.from(
      JSON.stringify({ loai: 'ket_qua', du_lieu: { ten: 'Bà nội' } }) + '\r\n',
      'utf8'
    )
    for (const x of b) {
      process.stdout.write(Buffer.from([x]))
      await ngu(2)
    }
    break
  }
  case 'cho_huy':
    ra({ loai: 'tien_do', buoc: 'doi', luot: 1, so_luot: 1, nguoi: 'n1', xong: 1, tong: 10 })
    process.stdin.setEncoding('utf8')
    process.stdin.on('data', (d) => {
      if (d.includes('huy')) {
        ra({ loai: 'loi', ma: 'DA_HUY', thong_bao: 'Da huy' })
        process.exit(1)
      }
    })
    await ngu(60000)
    break
  case 'huy_de_chau': {
    // engine thoat dung DA_HUY nhung chau (ffmpeg) con song trong nhom tien trinh
    const con = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { stdio: 'ignore' })
    writeFileSync(thamSo.file_pid, String(con.pid))
    ra({ loai: 'tien_do', buoc: 'lam_nong' })
    process.stdin.on('data', () => {
      ra({ loai: 'loi', ma: 'DA_HUY', thong_bao: 'Da huy' })
      process.exit(1)
    })
    await ngu(60000)
    break
  }
  case 'bo_qua_huy': {
    const con = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { stdio: 'ignore' })
    writeFileSync(thamSo.file_pid, String(con.pid))
    ra({ loai: 'tien_do', buoc: 'lam_nong' })
    await ngu(60000)
    break
  }
}
