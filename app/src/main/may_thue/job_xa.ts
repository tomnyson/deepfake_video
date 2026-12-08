/** Doi tham so job sang duong dan tren may thue (ten ASCII co dinh) va liet ke file can gui. */
import path from 'path'

export interface JobXa {
  thamSoXa: Record<string, unknown>
  guiLen: { local: string; xa: string }[]
  /** Duong dan ket qua tren may thue -> noi luu tren may nguoi dung */
  ketQuaLocal: (xa: string) => string
}

const duoi = (p: string, macDinh: string): string => {
  const d = path.win32.extname(p).toLowerCase()
  return /^\.[a-z0-9]{1,5}$/.test(d) ? d : macDinh
}

export function taoJobXa(thamSo: Record<string, unknown>, goc: string): JobXa {
  const video = String(thamSo.video)
  const quet = String(thamSo.quet)
  const dauRa = String(thamSo.dau_ra)
  const xaVideo = `${goc}/video${duoi(video, '.mp4')}`
  const xaQuet = `${goc}/quet.json`
  const guiLen = [
    { local: video, xa: xaVideo },
    { local: quet, xa: xaQuet }
  ]
  const ganGoc = (thamSo.gan ?? {}) as Record<string, string>
  const gan = Object.fromEntries(
    Object.entries(ganGoc).map(([id, anh], i) => {
      const xa = `${goc}/anh_${i}${duoi(anh, '.jpg')}`
      guiLen.push({ local: anh, xa })
      return [id, xa]
    })
  )
  const thamSoXa = {
    ...thamSo,
    video: xaVideo,
    quet: xaQuet,
    dau_ra: `${goc}/ket_qua.mp4`,
    gan,
    gpu: 'cuda'
  }
  const thuMucLocal = path.dirname(dauRa)
  const tenLocal = path.basename(dauRa, path.extname(dauRa))
  const ketQuaLocal = (xa: string): string => {
    const hauTo = path.posix.basename(xa, '.mp4').replace(/^ket_qua/, '')
    return path.join(thuMucLocal, tenLocal + hauTo + '.mp4')
  }
  return { thamSoXa, guiLen, ketQuaLocal }
}
