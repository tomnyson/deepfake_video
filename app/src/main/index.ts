import path from 'path'
import { app, BrowserWindow, dialog, safeStorage } from 'electron'
import { electronApp, is, optimizer } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { HangDoiEngine } from './chay_engine'
import { lenhEngine, thuMucEngine } from './duong_dan'
import { dangKyGiaoTiep } from './giao_tiep'
import { DieuPhoiVast } from './may_thue/dieu_phoi_vast'
import { traMayKhiDong } from './may_thue/dong_app'
import { DanhSachChoPhep, dangKyGiaoThuc, dangKySchemeDacQuyen } from './tep_cuc_bo'

dangKySchemeDacQuyen()

let cuaSo: BrowserWindow | null = null
let hangDoi: HangDoiEngine | null = null
let vast: DieuPhoiVast | null = null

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
  // Dang thue may: hoi truoc khi dong cua so (chon "O lai" thi cua so van con)
  cuaSo.on('close', (e) => {
    if (dangThoat || !vast?.dangBan()) return
    e.preventDefault()
    void hoiDongKhiThueMay(vast)
  })
  cuaSo.on('closed', () => (cuaSo = null))
  cuaSo.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  cuaSo.webContents.on('will-navigate', (e) => e.preventDefault())
  if (is.dev && process.env['ELECTRON_RENDERER_URL'])
    cuaSo.loadURL(process.env['ELECTRON_RENDERER_URL'])
  else cuaSo.loadFile(path.join(__dirname, '../renderer/index.html'))
}

// Hai cua so app cung thue may / cung key thi lan nhau: chi cho mot ban chay
if (!app.requestSingleInstanceLock()) app.quit()
app.on('second-instance', () => {
  if (!cuaSo) return
  if (cuaSo.isMinimized()) cuaSo.restore()
  cuaSo.focus()
})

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
  vast = new DieuPhoiVast({
    thuMucDuLieu,
    thuMucScript: process.env.DOIMAT_MAY_THUE_SCRIPT || path.join(thuMuc, 'may_thue'),
    thuMucEngine: path.join(thuMuc, 'engine'),
    maHoa: safeStorage,
    guiSuKien: (s) => cuaSo?.webContents.send('doimat:suKien', s),
    fileLog: path.join(thuMucLog, 'may_thue.log')
  })
  dangKyGiaoTiep({ hangDoi, danhSach, thuMucDuLieu, thuMucLog, cuaSo: () => cuaSo, vast })
  taoCuaSo()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) taoCuaSo()
  })
})

// Dong app khi dang chay: huy engine (stdin), cho toi 3 s roi thoat (engine tu huy khi stdin dong)
let dangThoat = false
let dangHoi = false
app.on('before-quit', (e) => {
  if (dangThoat) return
  if (vast?.dangBan()) {
    e.preventDefault()
    // Con cua so: hoi. Khong con cua so (macOS): khong ai de hoi -> tra may roi thoat
    if (cuaSo) void hoiDongKhiThueMay(vast)
    else void dongVaTraMay(vast)
    return
  }
  if (!hangDoi?.dangChay()) return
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

/** Dang chay / giu may thue: hoi, roi huy + tra may (cho toi 15 s) truoc khi thoat. */
async function hoiDongKhiThueMay(v: DieuPhoiVast): Promise<void> {
  if (dangHoi) return
  dangHoi = true
  const hoi: Electron.MessageBoxOptions = {
    type: 'warning',
    buttons: ['Ở lại', 'Hủy và đóng'],
    defaultId: 1,
    cancelId: 0,
    message:
      'Đang chạy trên máy thuê. Đóng app sẽ hủy và trả máy (đã tốn khoảng $' +
      v.daTon().toFixed(2) +
      '). Đóng?'
  }
  const r = await (cuaSo ? dialog.showMessageBox(cuaSo, hoi) : dialog.showMessageBox(hoi))
  dangHoi = false
  if (r.response === 1) await dongVaTraMay(v)
}

async function dongVaTraMay(v: DieuPhoiVast): Promise<void> {
  dangThoat = true
  hangDoi?.huy()
  await traMayKhiDong(v)
  app.quit()
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' || hangDoi?.dangChay()) app.quit()
})
