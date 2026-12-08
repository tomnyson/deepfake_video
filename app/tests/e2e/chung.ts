import { mkdtempSync } from 'fs'
import os from 'os'
import path from 'path'
import { _electron, type ElectronApplication, type Page } from '@playwright/test'

export const THU_MUC_E2E = path.join(os.tmpdir(), 'doimat-e2e')
export const VIDEO_KQ_MAU = path.join(THU_MUC_E2E, 'mau.mp4')
export const VIDEO_NGUON = path.join(THU_MUC_E2E, 'Video nhà', 'bà nội.mp4')
export const MAU = path.join(__dirname, 'mau')
export const ENGINE_GIA = path.join(__dirname, 'engine_gia.mjs')
const APP = path.join(__dirname, '..', '..')

export function taoUserData(): string {
  return mkdtempSync(path.join(os.tmpdir(), 'doimat-ud-'))
}

export async function moApp(
  userData: string,
  env: Record<string, string> = {},
  engineGia = true
): Promise<{ app: ElectronApplication; w: Page }> {
  const app = await _electron.launch({
    args: [path.join(APP, 'out', 'main', 'index.js'), `--user-data-dir=${userData}`],
    env: {
      ...(process.env as Record<string, string>),
      ...(engineGia
        ? { DOIMAT_ENGINE_LENH: JSON.stringify(['node', ENGINE_GIA]), DOIMAT_E2E_GHI: userData }
        : {}),
      ...env
    }
  })
  const w = await app.firstWindow()
  return { app, w }
}

export async function giaMoFile(app: ElectronApplication, file: string): Promise<void> {
  await app.evaluate(({ dialog }, f) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [f] })
  }, file)
}

export async function giaLuuFile(app: ElectronApplication, file: string): Promise<void> {
  await app.evaluate(({ dialog }, f) => {
    dialog.showSaveDialog = () => Promise.resolve({ canceled: false, filePath: f })
  }, file)
}

export async function dongY(w: Page): Promise<void> {
  await w.getByTestId('dong-y').click()
}
