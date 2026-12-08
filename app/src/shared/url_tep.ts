/** URL doimat:// cho file cuc bo (dung ca o preload sandbox nen khong dung module Node). */
export const TIEN_TO_URL = 'doimat://tep/'

export function urlTep(duongDan: string): string {
  return TIEN_TO_URL + encodeURIComponent(duongDan)
}

export function duongDanTuUrl(url: string): string {
  const i = url.indexOf('://tep/')
  if (i < 0) throw new Error('URL khong hop le: ' + url)
  return decodeURIComponent(url.slice(i + '://tep/'.length).split(/[?#]/)[0])
}
