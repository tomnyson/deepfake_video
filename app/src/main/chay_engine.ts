/**
 * Chay lenh engine: python -m engine.cli <lenh> --tham-so <file> --log <file> --huy-qua-stdin.
 * Moi luc chi 1 tien trinh (CoreML hong khi 2 tien trinh cung bien dich model).
 */
import { spawn, type ChildProcess } from 'child_process'
import { createWriteStream, mkdirSync, writeFileSync } from 'fs'
import path from 'path'
import { StringDecoder } from 'string_decoder'
import type { KetQuaLenh, Lenh, SuKien } from '../shared/kieu'
import { docSuKien, taoBoTachDong } from './doc_dong'
import { gietCay } from './giet_cay'

export interface CauHinhEngine {
  lenh: string
  dau: string[]
  cwd: string
  thuMucTam: string
  thuMucLog: string
  thoiHanHuyMs?: number
  platform?: NodeJS.Platform
}

const SO_DONG_STDERR = 20
let dem = 0

export class HangDoiEngine {
  private duoi: Promise<unknown> = Promise.resolve()
  private dang: { con: ChildProcess; daHuy: boolean; hen?: NodeJS.Timeout } | null = null

  constructor(private readonly cauHinh: CauHinhEngine) {}

  chay(lenh: Lenh, thamSo: object, khiCoSuKien: (s: SuKien) => void): Promise<KetQuaLenh> {
    const p = this.duoi.then(() => this.chayMot(lenh, thamSo, khiCoSuKien))
    this.duoi = p.catch(() => undefined)
    return p
  }

  huy(): void {
    const dang = this.dang
    if (!dang || dang.daHuy) return
    dang.daHuy = true
    try {
      dang.con.stdin?.write('huy\n')
    } catch {
      // stdin da dong: van giet cung sau thoi han
    }
    dang.hen = setTimeout(() => {
      if (dang.con.pid !== undefined && dang.con.exitCode === null)
        gietCay(dang.con.pid, this.platform())
    }, this.cauHinh.thoiHanHuyMs ?? 15000)
  }

  dangChay(): boolean {
    return this.dang !== null
  }

  private platform(): NodeJS.Platform {
    return this.cauHinh.platform ?? process.platform
  }

  private chayMot(
    lenh: Lenh,
    thamSo: object,
    khiCoSuKien: (s: SuKien) => void
  ): Promise<KetQuaLenh> {
    const { thuMucTam, thuMucLog, cwd } = this.cauHinh
    const ten = `${lenh}-${new Date().toISOString().replace(/[:.]/g, '-')}-${++dem}`
    const fileThamSo = path.join(thuMucTam, `${ten}.json`)
    const fileLog = path.join(thuMucLog, `${ten}.log`)
    try {
      mkdirSync(thuMucTam, { recursive: true })
      mkdirSync(thuMucLog, { recursive: true })
      writeFileSync(fileThamSo, JSON.stringify(thamSo), 'utf8')
    } catch (loi) {
      // het dia / khong co quyen ghi: bao loi, khong de UI treo o "dang chay"
      return Promise.resolve({
        ok: false,
        ma: 'ENGINE_KHONG_CHAY',
        thong_bao: `Không ghi được dữ liệu tạm (${(loi as Error).message})`,
        log: ''
      })
    }
    const log = createWriteStream(fileLog, { flags: 'a' })
    log.on('error', () => undefined) // loi ghi log khong duoc lam sap main process

    return new Promise<KetQuaLenh>((xong) => {
      let ketQua: KetQuaLenh | null = null
      const duoiStderr: string[] = []
      const con = spawn(
        this.cauHinh.lenh,
        [...this.cauHinh.dau, lenh, '--tham-so', fileThamSo, '--log', fileLog, '--huy-qua-stdin'],
        {
          cwd,
          stdio: ['pipe', 'pipe', 'pipe'],
          detached: this.platform() !== 'win32',
          windowsHide: true,
          env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' }
        }
      )
      const dang = { con, daHuy: false } as {
        con: ChildProcess
        daHuy: boolean
        hen?: NodeJS.Timeout
      }
      this.dang = dang
      con.stdin?.on('error', () => undefined)

      const xuLyDong = (dong: string): void => {
        const s = docSuKien(dong)
        if (!s) {
          log.write(dong + '\n')
          return
        }
        if (s.loai === 'ket_qua') ketQua = { ok: true, du_lieu: s.du_lieu, log: fileLog }
        if (s.loai === 'loi') ketQua = { ok: false, ma: s.ma, thong_bao: s.thong_bao, log: fileLog }
        khiCoSuKien(s)
      }
      const giaiMa = new StringDecoder('utf8')
      const tach = taoBoTachDong()
      con.stdout?.on('data', (b: Buffer) => tach.day(giaiMa.write(b)).forEach(xuLyDong))
      const giaiMaLoi = new StringDecoder('utf8')
      con.stderr?.on('data', (b: Buffer) => {
        const chu = giaiMaLoi.write(b)
        log.write(chu)
        duoiStderr.push(...chu.split(/\r?\n/).filter(Boolean))
        duoiStderr.splice(0, Math.max(0, duoiStderr.length - SO_DONG_STDERR))
      })

      let daXong = false
      const ketThuc = (moTa: string): void => {
        if (daXong) return
        daXong = true
        tach.day(giaiMa.end()).forEach(xuLyDong)
        tach.ket().forEach(xuLyDong)
        if (dang.hen) clearTimeout(dang.hen)
        // Huy xong: don ca nhom (POSIX) phong khi chau (ffmpeg) con song sau khi engine thoat
        if (dang.daHuy && this.platform() !== 'win32' && con.pid !== undefined)
          gietCay(con.pid, this.platform())
        if (this.dang === dang) this.dang = null
        log.end()
        if (ketQua) return xong(ketQua)
        if (dang.daHuy) return xong({ ok: false, ma: 'DA_HUY', thong_bao: 'Đã hủy', log: fileLog })
        xong({
          ok: false,
          ma: 'ENGINE_KHONG_CHAY',
          thong_bao: [moTa, ...duoiStderr].join('\n'),
          log: fileLog
        })
      }
      con.on('error', (loi) => ketThuc(`Không chạy được ${this.cauHinh.lenh}: ${loi.message}`))
      con.on('close', (ma, tinHieu) =>
        ketThuc(`Bộ xử lý dừng (mã ${ma ?? tinHieu}) mà không báo kết quả`)
      )
    })
  }
}
