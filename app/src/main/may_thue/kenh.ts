/** Kenh toi may thue: chay lenh, gui/lay file. Ban SSH that va ban cuc bo cho test cung giao dien nay. */
export type TienDoTruyen = (xong: number, tong: number) => void

export interface Kenh {
  chay(lenh: string): Promise<{ ma: number; ra: string }>
  guiTep(local: string, xa: string, tienDo?: TienDoTruyen): Promise<void>
  guiThuMuc(local: string, xa: string): Promise<void>
  layTep(xa: string, local: string, tienDo?: TienDoTruyen): Promise<void>
  /** Doc phan file tu byte viTri toi dong cuoi cung da xong (khong cat ngang ky tu UTF-8). */
  docTu(xa: string, viTri: number): Promise<{ noiDung: string; viTri: number }>
  dong(): void
}

export const BO_QUA_KHI_GUI = ['__pycache__', '.pytest_cache', '.DS_Store']

/** Giu toi het dong cuoi ('\n') cua buf doc tu viTri. */
export function catDong(buf: Buffer, viTri: number): { noiDung: string; viTri: number } {
  const cuoi = buf.lastIndexOf(0x0a)
  if (cuoi < 0) return { noiDung: '', viTri }
  return { noiDung: buf.subarray(0, cuoi + 1).toString('utf8'), viTri: viTri + cuoi + 1 }
}

/** Bao chuoi cho shell bang nhay don. */
export const nhay = (s: string): string => `'${s.replace(/'/g, `'\\''`)}'`
