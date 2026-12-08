/** Tach stdout cua engine thanh tung dong JSON (dong co the ket thuc \r\n tren Windows). */
import type { SuKien } from '../shared/kieu'

export function taoBoTachDong(): { day(chunk: string): string[]; ket(): string[] } {
  let conLai = ''
  const bo = (d: string): string => (d.endsWith('\r') ? d.slice(0, -1) : d)
  return {
    day(chunk: string): string[] {
      const phan = (conLai + chunk).split('\n')
      conLai = phan.pop() ?? ''
      return phan.map(bo)
    },
    ket(): string[] {
      const d = bo(conLai)
      conLai = ''
      return d ? [d] : []
    }
  }
}

export function docSuKien(dong: string): SuKien | null {
  try {
    const o = JSON.parse(dong)
    return o && typeof o === 'object' && !Array.isArray(o) && typeof o.loai === 'string'
      ? (o as SuKien)
      : null
  } catch {
    return null
  }
}
