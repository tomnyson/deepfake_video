import { mkdtempSync, readFileSync, statSync, writeFileSync, existsSync } from 'fs'
import os from 'os'
import path from 'path'
import { describe, expect, it } from 'vitest'
import { KhoKey, type MaHoa } from './kho_key'
import { cheKey } from './che_key'

const daoNguoc = (s: string): string => [...s].reverse().join('')
const maHoaGia = (coSan = true): MaHoa => ({
  isEncryptionAvailable: () => coSan,
  encryptString: (s) => Buffer.from(daoNguoc(s), 'utf8'),
  decryptString: (b) => daoNguoc(b.toString('utf8'))
})
const tep = (): string => path.join(mkdtempSync(path.join(os.tmpdir(), 'kho-key-')), 'vast_key.bin')

describe('KhoKey', () => {
  it('luu roi doc lai dung key, tren dia khong co key tho', () => {
    const f = tep()
    const kho = new KhoKey(f, maHoaGia())
    kho.luu('abc')
    expect(kho.doc()).toBe('abc')
    expect(kho.co()).toBe(true)
    expect(readFileSync(f, 'utf8')).not.toContain('abc')
    if (process.platform !== 'win32') expect(statSync(f).mode & 0o777).toBe(0o600)
  })
  it('xoa -> khong con key', () => {
    const kho = new KhoKey(tep(), maHoaGia())
    kho.luu('abc')
    kho.xoa()
    expect(kho.co()).toBe(false)
    expect(kho.doc()).toBeNull()
  })
  it('khong ma hoa duoc -> nem KHONG_LUU_DUOC_KEY, khong tao file', () => {
    const f = tep()
    const kho = new KhoKey(f, maHoaGia(false))
    expect(() => kho.luu('abc')).toThrow('KHONG_LUU_DUOC_KEY')
    expect(existsSync(f)).toBe(false)
  })
  it('file hong -> doc null', () => {
    const f = tep()
    writeFileSync(f, 'rac')
    const kho = new KhoKey(f, {
      ...maHoaGia(),
      decryptString: () => {
        throw new Error('hong')
      }
    })
    expect(kho.doc()).toBeNull()
  })
})

describe('cheKey', () => {
  it('thay moi lan xuat hien cua key', () => {
    expect(cheKey('loi Bearer k123 tai /x?k123', 'k123')).toBe('loi Bearer *** tai /x?***')
  })
  it('key rong/null giu nguyen', () => {
    expect(cheKey('abc', null)).toBe('abc')
    expect(cheKey('abc', '')).toBe('abc')
  })
})
