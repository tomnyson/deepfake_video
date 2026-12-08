/** Luu API key vast.ai ma hoa bang safeStorage (keychain / DPAPI). Khong ma hoa duoc -> khong luu. */
import { chmodSync, existsSync, readFileSync, rmSync, writeFileSync } from 'fs'

/** Khop voi electron.safeStorage, de test thay bang ban gia. */
export interface MaHoa {
  isEncryptionAvailable(): boolean
  encryptString(s: string): Buffer
  decryptString(b: Buffer): string
}

export class KhoKey {
  constructor(
    private readonly file: string,
    private readonly maHoa: MaHoa
  ) {}

  luu(key: string): void {
    if (!this.maHoa.isEncryptionAvailable()) throw new Error('KHONG_LUU_DUOC_KEY')
    writeFileSync(this.file, this.maHoa.encryptString(key), { mode: 0o600 })
    chmodSync(this.file, 0o600)
  }

  doc(): string | null {
    if (!existsSync(this.file)) return null
    try {
      const key = this.maHoa.decryptString(readFileSync(this.file))
      return key || null
    } catch {
      return null
    }
  }

  co(): boolean {
    return this.doc() !== null
  }

  xoa(): void {
    rmSync(this.file, { force: true })
  }
}
