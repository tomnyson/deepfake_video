import type { DoiMatApi } from '../shared/kieu'

declare global {
  interface Window {
    doimat: DoiMatApi
  }
}
