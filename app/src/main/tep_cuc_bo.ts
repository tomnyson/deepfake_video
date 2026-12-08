/** Giao thuc doimat:// phat video/anh cuc bo cho renderer: co Range (tua video), chi file duoc cho phep. */
import { createReadStream, statSync } from 'fs'
import path from 'path'
import { Readable } from 'stream'
import { protocol } from 'electron'
import { duongDanTuUrl } from '../shared/url_tep'

export const SCHEME = 'doimat'

const LOAI: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp'
}

export function loaiNoiDung(duongDan: string): string {
  return LOAI[path.extname(duongDan).toLowerCase()] ?? 'application/octet-stream'
}

export function phanTichRange(
  header: string | null,
  kichThuoc: number
): { dau: number; cuoi: number } | null | 'sai' {
  if (!header) return null
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!m || (m[1] === '' && m[2] === '')) return null
  let dau: number
  let cuoi: number
  if (m[1] === '') {
    dau = Math.max(0, kichThuoc - Number(m[2]))
    cuoi = kichThuoc - 1
  } else {
    dau = Number(m[1])
    cuoi = m[2] === '' ? kichThuoc - 1 : Math.min(Number(m[2]), kichThuoc - 1)
  }
  if (dau >= kichThuoc || dau > cuoi) return 'sai'
  return { dau, cuoi }
}

export class DanhSachChoPhep {
  private readonly tep = new Set<string>()
  private readonly thuMuc = new Set<string>()

  constructor(private readonly platform: NodeJS.Platform = process.platform) {}

  private chuan(p: string): string {
    const lib = this.platform === 'win32' ? path.win32 : path.posix
    const r = lib.resolve(p)
    return this.platform === 'win32' ? r.toLowerCase() : r
  }

  them(duongDan: string): void {
    this.tep.add(this.chuan(duongDan))
  }

  themThuMuc(thuMuc: string): void {
    this.thuMuc.add(this.chuan(thuMuc))
  }

  co(duongDan: string): boolean {
    const p = this.chuan(duongDan)
    if (this.tep.has(p)) return true
    const sep = this.platform === 'win32' ? '\\' : '/'
    for (const t of this.thuMuc) if (p.startsWith(t.endsWith(sep) ? t : t + sep)) return true
    return false
  }
}

/** Goi truoc app.ready. */
export function dangKySchemeDacQuyen(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: SCHEME,
      privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true }
    }
  ])
}

export function dangKyGiaoThuc(danhSach: DanhSachChoPhep): void {
  protocol.handle(SCHEME, (req) => {
    let duongDan: string
    try {
      duongDan = duongDanTuUrl(req.url)
    } catch {
      return new Response('Sai URL', { status: 400 })
    }
    if (!danhSach.co(duongDan)) return new Response('Khong duoc phep', { status: 403 })
    let kichThuoc: number
    try {
      kichThuoc = statSync(duongDan).size
    } catch {
      return new Response('Khong thay file', { status: 404 })
    }
    const loai = loaiNoiDung(duongDan)
    const r = phanTichRange(req.headers.get('range'), kichThuoc)
    if (r === 'sai') {
      return new Response(null, {
        status: 416,
        headers: { 'Content-Range': `bytes */${kichThuoc}` }
      })
    }
    const { dau, cuoi } = r ?? { dau: 0, cuoi: kichThuoc - 1 }
    const luong =
      kichThuoc === 0
        ? null
        : (Readable.toWeb(createReadStream(duongDan, { start: dau, end: cuoi })) as ReadableStream)
    const headers: Record<string, string> = {
      'Content-Type': loai,
      'Content-Length': String(kichThuoc === 0 ? 0 : cuoi - dau + 1),
      'Accept-Ranges': 'bytes'
    }
    if (r) headers['Content-Range'] = `bytes ${dau}-${cuoi}/${kichThuoc}`
    return new Response(luong, { status: r ? 206 : 200, headers })
  })
}
