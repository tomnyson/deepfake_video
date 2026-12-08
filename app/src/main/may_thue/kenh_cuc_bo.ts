/** "May thue" la mot thu muc tren may nay: dung cho test va E2E (DOIMAT_KENH_CUC_BO). */
import { spawn } from 'child_process'
import {
  closeSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  openSync,
  readSync,
  readdirSync,
  statSync
} from 'fs'
import path from 'path'
import { BO_QUA_KHI_GUI, catDong, type Kenh, type TienDoTruyen } from './kenh'

export class KenhCucBo implements Kenh {
  constructor(private readonly goc: string) {}

  private ve(xa: string): string {
    return path.join(this.goc, xa)
  }

  chay(lenh: string): Promise<{ ma: number; ra: string }> {
    const doi = lenh.replace(/(^|[\s'"=;(])\/doimat(?=[/\s'";)]|$)/g, `$1${this.goc}/doimat`)
    return new Promise((xong) => {
      const p = spawn('bash', ['-c', doi], {
        env: { ...process.env, DOIMAT_THU_MUC: path.join(this.goc, 'doimat') },
        stdio: ['ignore', 'pipe', 'pipe']
      })
      let ra = ''
      p.stdout.on('data', (d) => (ra += d))
      p.stderr.on('data', (d) => (ra += d))
      p.on('error', (e) => xong({ ma: -1, ra: ra + String(e) }))
      p.on('close', (ma) => xong({ ma: ma ?? -1, ra }))
    })
  }

  async guiTep(local: string, xa: string, tienDo?: TienDoTruyen): Promise<void> {
    const dich = this.ve(xa)
    mkdirSync(path.dirname(dich), { recursive: true })
    copyFileSync(local, dich)
    const n = statSync(dich).size
    tienDo?.(n, n)
  }

  async guiThuMuc(local: string, xa: string): Promise<void> {
    for (const ten of readdirSync(local)) {
      if (BO_QUA_KHI_GUI.includes(ten)) continue
      const p = path.join(local, ten)
      if (statSync(p).isDirectory()) await this.guiThuMuc(p, `${xa}/${ten}`)
      else await this.guiTep(p, `${xa}/${ten}`)
    }
  }

  async layTep(xa: string, local: string, tienDo?: TienDoTruyen): Promise<void> {
    copyFileSync(this.ve(xa), local)
    const n = statSync(local).size
    tienDo?.(n, n)
  }

  async docTu(xa: string, viTri: number): Promise<{ noiDung: string; viTri: number }> {
    const f = this.ve(xa)
    if (!existsSync(f)) return { noiDung: '', viTri }
    const con = statSync(f).size - viTri
    if (con <= 0) return { noiDung: '', viTri }
    const buf = Buffer.alloc(con)
    const fd = openSync(f, 'r')
    try {
      readSync(fd, buf, 0, con, viTri)
    } finally {
      closeSync(fd)
    }
    return catDong(buf, viTri)
  }

  dong(): void {
    // Khong co ket noi that de dong
  }
}
