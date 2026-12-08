/** Viet so USD: $12.40 */
export const usd = (x: number): string => '$' + (Math.round(x * 100) / 100).toFixed(2)
