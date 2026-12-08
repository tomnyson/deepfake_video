/** Duong dan toi engine va du lieu cua app. Ke hoach 3 doi sang userData/runtime qua cung cac ham nay. */
import { createHash } from 'crypto'
import { existsSync } from 'fs'
import path from 'path'

type MoiTruong = Record<string, string | undefined>

/** Do nguoc tu appPath (app/ khi dev, app/out/main khi chay ban build) toi thu muc co engine/cli.py. */
export function thuMucEngine(
  appPath: string,
  env: MoiTruong = process.env,
  tonTai: (p: string) => boolean = existsSync
): string {
  if (env.DOIMAT_THU_MUC_ENGINE) return env.DOIMAT_THU_MUC_ENGINE
  for (let d = path.resolve(appPath); ; d = path.dirname(d)) {
    if (tonTai(path.join(d, 'engine', 'cli.py'))) return d
    if (path.dirname(d) === d) return path.dirname(path.resolve(appPath))
  }
}

export function lenhEngine(
  thuMuc: string,
  platform: NodeJS.Platform = process.platform,
  env: MoiTruong = process.env
): { lenh: string; dau: string[] } {
  if (env.DOIMAT_ENGINE_LENH) {
    let mang: unknown
    try {
      mang = JSON.parse(env.DOIMAT_ENGINE_LENH)
    } catch {
      throw new Error('DOIMAT_ENGINE_LENH phai la mang JSON, vd ["node","/x/engine_gia.mjs"]')
    }
    if (!Array.isArray(mang) || mang.length === 0 || !mang.every((x) => typeof x === 'string')) {
      throw new Error('DOIMAT_ENGINE_LENH phai la mang chuoi khong rong')
    }
    return { lenh: mang[0], dau: mang.slice(1) }
  }
  const lenh =
    platform === 'win32'
      ? path.win32.join(thuMuc, 'venv', 'Scripts', 'python.exe')
      : path.posix.join(thuMuc, 'venv', 'bin', 'python')
  return { lenh, dau: ['-m', 'engine.cli'] }
}

export function khoaVideo(duongDan: string, kichThuoc: number, mtimeMs: number): string {
  return createHash('sha1')
    .update(`${path.resolve(duongDan)}|${kichThuoc}|${mtimeMs}`)
    .digest('hex')
    .slice(0, 16)
}

export function tenKetQua(video: string): string {
  const { dir, name } = path.parse(video)
  return path.join(dir, `${name}_doi_mat.mp4`)
}
