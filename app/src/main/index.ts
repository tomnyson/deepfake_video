import path from 'path'
import { app, BrowserWindow } from 'electron'
import { electronApp, is, optimizer } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { HangDoiEngine } from './chay_engine'
import { lenhEngine, thuMucEngine } from './duong_dan'
import { dangKyGiaoTiep } from './giao_tiep'
import { DanhSachChoPhep, dangKyGiaoThuc, dangKySchemeDacQuyen } from './tep_cuc_bo'

dangKySchemeDacQuyen()

let cuaSo: BrowserWindow | null = null
let hangDoi: HangDoiEngine | null = null

function taoCuaSo(): void {
  cuaSo = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 900,
    minHeight: 640,
    show: false,
    title: 'Đổi mặt',
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  cuaSo.on('ready-to-show', () => cuaSo?.show())
  cuaSo.on('closed', () => (cuaSo = null))
  cuaSo.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  cuaSo.webContents.on('will-navigate', (e) => e.preventDefault())
  if (is.dev && process.env['ELECTRON_RENDERER_URL'])
    cuaSo.loadURL(process.env['ELECTRON_RENDERER_URL'])
  else cuaSo.loadFile(path.join(__dirname, '../renderer/index.html'))
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('vn.doimat.app')
  app.on('browser-window-created', (_, w) => optimizer.watchWindowShortcuts(w))

  const thuMucDuLieu = app.getPath('userData')
  const thuMucLog = path.join(thuMucDuLieu, 'logs')
  const thuMuc = thuMucEngine(app.getAppPath())
  hangDoi = new HangDoiEngine({
    ...lenhEngine(thuMuc),
    cwd: thuMuc,
    thuMucTam: path.join(thuMucDuLieu, 'tham_so'),
    thuMucLog
  })
  const danhSach = new DanhSachChoPhep()
  dangKyGiaoThuc(danhSach)
  dangKyGiaoTiep({ hangDoi, danhSach, thuMucDuLieu, thuMucLog, cuaSo: () => cuaSo })
  taoCuaSo()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) taoCuaSo()
  })
})

// Dong app khi dang chay: huy engine (stdin), cho toi 3 s roi thoat (engine tu huy khi stdin dong)
let dangThoat = false
app.on('before-quit', (e) => {
  if (dangThoat || !hangDoi?.dangChay()) return
  e.preventDefault()
  dangThoat = true
  hangDoi.huy()
  const bat = Date.now()
  const cho = setInterval(() => {
    if (!hangDoi?.dangChay() || Date.now() - bat > 3000) {
      clearInterval(cho)
      app.quit()
    }
  }, 100)
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' || hangDoi?.dangChay()) app.quit()
})
