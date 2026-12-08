/** Dong app khi dang thue may: huy va tra may song song (huy co the treo khi SSH chet). */
export interface CoTheTraMay {
  huy: () => Promise<void>
  traMay: () => Promise<void>
}

export const HAN_TRA_MAY_KHI_DONG_MS = 15_000

/** Cho toi han roi thoi; may khong tra kip thi canh gac tren may thue tu tra (mat nhip tim). */
export async function traMayKhiDong(
  v: CoTheTraMay,
  hanMs = HAN_TRA_MAY_KHI_DONG_MS
): Promise<void> {
  let hen: ReturnType<typeof setTimeout> | undefined
  const hetHan = new Promise<void>((r) => (hen = setTimeout(r, hanMs)))
  const xong = Promise.allSettled([v.huy(), v.traMay()]).then(() => undefined)
  await Promise.race([xong, hetHan])
  clearTimeout(hen)
}
