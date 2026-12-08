import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { DoiMatApi, SuKien } from '../shared/kieu'
import { urlTep } from '../shared/url_tep'

const goi =
  (kenh: string) =>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (...a: unknown[]): Promise<any> =>
    ipcRenderer.invoke('doimat:' + kenh, ...a)

const api: DoiMatApi = {
  kiemTra: goi('kiemTra'),
  chonVideo: goi('chonVideo'),
  chonAnh: goi('chonAnh'),
  chonNoiLuu: goi('chonNoiLuu'),
  duongDanCuaTep: (file: File) => webUtils.getPathForFile(file),
  choPhep: goi('choPhep'),
  urlTep,
  quet: goi('quet'),
  kiemAnh: goi('kiemAnh'),
  doi: goi('doi'),
  huy: goi('huy'),
  docQuet: goi('docQuet'),
  thuMucDuAn: goi('thuMucDuAn'),
  tenKetQua: goi('tenKetQua'),
  moThuMuc: goi('moThuMuc'),
  moLog: goi('moLog'),
  docCaiDat: goi('docCaiDat'),
  ghiCaiDat: goi('ghiCaiDat'),
  khiCoSuKien(cb: (s: SuKien) => void) {
    const h = (_e: unknown, s: SuKien): void => cb(s)
    ipcRenderer.on('doimat:suKien', h)
    return () => ipcRenderer.removeListener('doimat:suKien', h)
  }
}

contextBridge.exposeInMainWorld('doimat', api)
