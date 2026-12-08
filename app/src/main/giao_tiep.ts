/** ipcMain.handle cho window.doimat (DoiMatApi). Moi kenh kiem tra dau vao tu renderer. */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'fs'
import path from 'path'
import { BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { CAI_DAT_MAC_DINH, type CaiDat, type KetQuaLenh, type QuetJson } from '../shared/kieu'
import type { HangDoiEngine } from './chay_engine'
import type { DieuPhoiVast } from './may_thue/dieu_phoi_vast'
import { khoaVideo, tenKetQua } from './duong_dan'
import type { DanhSachChoPhep } from './tep_cuc_bo'

export const KENH_SU_KIEN = 'doimat:suKien'
const DUOI_VIDEO = ['mp4', 'mov', 'm4v', 'mkv', 'avi', 'webm']
const DUOI_ANH = ['jpg', 'jpeg', 'png', 'webp']

export interface MoiTruongGiaoTiep {
  hangDoi: HangDoiEngine
  danhSach: DanhSachChoPhep
  thuMucDuLieu: string
  thuMucLog: string
  cuaSo: () => BrowserWindow | null
  vast: DieuPhoiVast
}

function kep(x: unknown, thap: number, cao: number, macDinh: number): number {
  const n = Number(x)
  return Number.isFinite(n) ? Math.min(cao, Math.max(thap, n)) : macDinh
}

export function chuanCaiDat(c: Partial<CaiDat> | null | undefined): CaiDat {
  const m = CAI_DAT_MAC_DINH
  const v = c ?? {}
  return {
    dong_y_su_dung: v.dong_y_su_dung === true,
    do_giong: kep(v.do_giong, 0.2, 0.6, m.do_giong),
    chat_luong: Math.round(kep(v.chat_luong, 50, 100, m.chat_luong)),
    so_luong: Math.round(kep(v.so_luong, 1, 16, m.so_luong)),
    gpu: typeof v.gpu === 'string' ? v.gpu : m.gpu,
    nguong: kep(v.nguong, 0.3, 0.45, m.nguong),
    lam_net_mat: v.lam_net_mat === true,
    che_do: v.che_do === 'vast' ? 'vast' : 'may_nay',
    gioi_han_tien: kep(v.gioi_han_tien, 1, 100, m.gioi_han_tien),
    dong_y_vast: v.dong_y_vast === true
  }
}

function coDuoi(p: string, duoi: string[]): boolean {
  return duoi.includes(path.extname(p).slice(1).toLowerCase())
}

function nam_trong(p: string, thuMuc: string): boolean {
  const r = path.resolve(p)
  return r.startsWith(path.resolve(thuMuc) + path.sep)
}

export function dangKyGiaoTiep(m: MoiTruongGiaoTiep): void {
  const { hangDoi, danhSach, thuMucDuLieu, thuMucLog } = m
  const thuMucDuAnGoc = path.join(thuMucDuLieu, 'du_an')
  const fileCaiDat = path.join(thuMucDuLieu, 'cai_dat.json')
  mkdirSync(thuMucDuAnGoc, { recursive: true })
  danhSach.themThuMuc(thuMucDuAnGoc)

  const guiSuKien = (s: unknown): void => m.cuaSo()?.webContents.send(KENH_SU_KIEN, s)
  const thuMucDuAn = (video: string): string => {
    const st = statSync(video)
    return path.join(thuMucDuAnGoc, khoaVideo(video, st.size, st.mtimeMs))
  }
  const ghiNhanKetQua = (kq: KetQuaLenh): KetQuaLenh => {
    if (kq.ok && typeof kq.du_lieu?.dau_ra === 'string') danhSach.them(kq.du_lieu.dau_ra)
    return kq
  }

  ipcMain.handle('doimat:kiemTra', () => hangDoi.chay('kiem_tra', {}, guiSuKien))

  // Hop thoai gan vao cua so: tren Windows thanh modal, khong bam duoc lan hai phia sau
  const cuaSoCua = (e: Electron.IpcMainInvokeEvent): BrowserWindow =>
    BrowserWindow.fromWebContents(e.sender) ?? (m.cuaSo() as BrowserWindow)

  ipcMain.handle('doimat:chonVideo', async (e) => {
    const r = await dialog.showOpenDialog(cuaSoCua(e), {
      properties: ['openFile'],
      filters: [{ name: 'Video', extensions: DUOI_VIDEO }]
    })
    if (r.canceled || !r.filePaths[0]) return null
    danhSach.them(r.filePaths[0])
    return r.filePaths[0]
  })

  ipcMain.handle('doimat:chonAnh', async (e) => {
    const r = await dialog.showOpenDialog(cuaSoCua(e), {
      properties: ['openFile'],
      filters: [{ name: 'Ảnh', extensions: DUOI_ANH }]
    })
    if (r.canceled || !r.filePaths[0]) return null
    danhSach.them(r.filePaths[0])
    return r.filePaths[0]
  })

  ipcMain.handle('doimat:chonNoiLuu', async (e, macDinh: string) => {
    const r = await dialog.showSaveDialog(cuaSoCua(e), {
      defaultPath: String(macDinh),
      filters: [{ name: 'Video MP4', extensions: ['mp4'] }]
    })
    if (r.canceled || !r.filePath) return null
    return coDuoi(r.filePath, ['mp4']) ? r.filePath : r.filePath + '.mp4'
  })

  // Keo tha: chi nhan file video/anh co that
  ipcMain.handle('doimat:choPhep', (_e, p: string) => {
    if (typeof p === 'string' && coDuoi(p, [...DUOI_VIDEO, ...DUOI_ANH]) && existsSync(p))
      danhSach.them(p)
  })

  ipcMain.handle('doimat:quet', (_e, video: string, tuyChon: { nguong?: number; gpu?: string }) => {
    if (!danhSach.co(video))
      return { ok: false, ma: 'THAM_SO_SAI', thong_bao: 'Video chưa được chọn', log: '' }
    const thamSo: Record<string, unknown> = { video, thu_muc: thuMucDuAn(video) }
    if (tuyChon?.nguong !== undefined) thamSo.nguong = kep(tuyChon.nguong, 0.3, 0.45, 0.38)
    if (tuyChon?.gpu) thamSo.gpu = tuyChon.gpu
    return hangDoi.chay('quet', thamSo, guiSuKien)
  })

  ipcMain.handle('doimat:kiemAnh', (_e, anh: string, gpu?: string) =>
    hangDoi.chay('kiem_anh', gpu ? { anh, gpu } : { anh }, guiSuKien)
  )

  const docCaiDat = (): CaiDat => {
    try {
      return chuanCaiDat(JSON.parse(readFileSync(fileCaiDat, 'utf8')))
    } catch {
      return chuanCaiDat(null)
    }
  }

  // Che do vast gui file len may khac: chi file nguoi dung da chon / file cua app
  const duocGuiDi = (t: Record<string, unknown>): boolean => {
    const gan = t?.gan && typeof t.gan === 'object' ? Object.values(t.gan) : []
    return [t?.video, t?.quet, ...gan].every((p) => typeof p === 'string' && danhSach.co(p))
  }

  ipcMain.handle('doimat:doi', async (_e, thamSo: Record<string, unknown>) => {
    const c = docCaiDat()
    if (c.che_do !== 'vast') return ghiNhanKetQua(await hangDoi.chay('doi', thamSo, guiSuKien))
    if (!duocGuiDi(thamSo))
      return { ok: false, ma: 'THAM_SO_SAI', thong_bao: 'File chưa được chọn trong app', log: '' }
    return ghiNhanKetQua(await m.vast.chay(thamSo, c.gioi_han_tien, guiSuKien))
  })

  ipcMain.handle('doimat:huy', async () => {
    hangDoi.huy()
    await m.vast.huy()
  })

  ipcMain.handle('doimat:luuKeyVast', (_e, key: string) => m.vast.luuKey(String(key ?? '')))
  ipcMain.handle('doimat:trangThaiVast', () => m.vast.trangThai())
  ipcMain.handle('doimat:xoaKeyVast', () => m.vast.xoaKey())
  ipcMain.handle('doimat:baoGiaVast', (_e, thamSo: Record<string, unknown>) =>
    duocGuiDi(thamSo)
      ? m.vast.baoGia(thamSo, docCaiDat().gioi_han_tien)
      : { ok: false, ma: 'THAM_SO_SAI', thong_bao: 'File chưa được chọn trong app' }
  )
  ipcMain.handle('doimat:traMayThue', () => m.vast.traMay())
  ipcMain.handle('doimat:traLoiVuotTien', (_e, dongY: boolean) =>
    m.vast.traLoiVuotTien(dongY === true)
  )
  ipcMain.handle('doimat:mayBoQuen', () => m.vast.mayBoQuen())
  ipcMain.handle('doimat:traMayBoQuen', (_e, id: number) => m.vast.traMayBoQuen(Number(id)))
  ipcMain.handle('doimat:moTrangKeyVast', () =>
    shell.openExternal('https://cloud.vast.ai/manage-keys/')
  )

  ipcMain.handle('doimat:docQuet', (_e, p: string): QuetJson => {
    if (!danhSach.co(p)) throw new Error('Không được phép đọc ' + p)
    return JSON.parse(readFileSync(p, 'utf8'))
  })

  ipcMain.handle('doimat:thuMucDuAn', (_e, video: string) => thuMucDuAn(video))
  ipcMain.handle('doimat:tenKetQua', (_e, video: string) => tenKetQua(video))

  ipcMain.handle('doimat:moThuMuc', (_e, p: string) => {
    if (danhSach.co(p)) shell.showItemInFolder(p)
  })

  // openPath chay ca file thuc thi -> chi mo file log cua app
  ipcMain.handle('doimat:moLog', async (_e, p: string) => {
    if (typeof p === 'string' && nam_trong(p, thuMucLog) && existsSync(p)) await shell.openPath(p)
    else await shell.openPath(thuMucLog)
  })

  ipcMain.handle('doimat:docCaiDat', (): CaiDat => docCaiDat())

  ipcMain.handle('doimat:ghiCaiDat', (_e, c: CaiDat) => {
    writeFileSync(fileCaiDat, JSON.stringify(chuanCaiDat(c), null, 2), 'utf8')
  })
}
