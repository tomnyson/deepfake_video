import path from 'path'
import { describe, expect, it } from 'vitest'
import { khoaVideo, lenhEngine, tenKetQua, thuMucEngine } from './duong_dan'

describe('lenhEngine', () => {
  it('mac/linux dung python cua venv', () => {
    expect(lenhEngine('/a/Tool', 'darwin', {})).toEqual({
      lenh: '/a/Tool/venv/bin/python',
      dau: ['-m', 'engine.cli']
    })
  })
  it('windows dung venv\\Scripts\\python.exe', () => {
    const { lenh, dau } = lenhEngine('C:\\Tool', 'win32', {})
    expect(lenh).toBe(path.win32.join('C:\\Tool', 'venv', 'Scripts', 'python.exe'))
    expect(dau).toEqual(['-m', 'engine.cli'])
  })
  it('DOIMAT_ENGINE_LENH thay the lenh (E2E)', () => {
    expect(lenhEngine('/a', 'darwin', { DOIMAT_ENGINE_LENH: '["node","/x/g.mjs"]' })).toEqual({
      lenh: 'node',
      dau: ['/x/g.mjs']
    })
  })
  it('DOIMAT_ENGINE_LENH hong thi bao loi ro', () => {
    expect(() => lenhEngine('/a', 'darwin', { DOIMAT_ENGINE_LENH: '[node' })).toThrow(
      /DOIMAT_ENGINE_LENH/
    )
    expect(() => lenhEngine('/a', 'darwin', { DOIMAT_ENGINE_LENH: '[]' })).toThrow(
      /DOIMAT_ENGINE_LENH/
    )
  })
})

describe('thuMucEngine', () => {
  const coEngine = (p: string): boolean => p === path.join('/a/Tool', 'engine', 'cli.py')
  it('do nguoc len tu appPath toi thu muc co engine/cli.py', () => {
    expect(thuMucEngine('/a/Tool/app', {}, coEngine)).toBe('/a/Tool')
    expect(thuMucEngine('/a/Tool/app/out/main', {}, coEngine)).toBe('/a/Tool')
  })
  it('khong thay thi tra thu muc cha cua appPath', () => {
    expect(thuMucEngine('/x/app', {}, () => false)).toBe('/x')
  })
  it('bien moi truong uu tien', () => {
    expect(thuMucEngine('/a/Tool/app', { DOIMAT_THU_MUC_ENGINE: '/khac' }, coEngine)).toBe('/khac')
  })
})

describe('khoaVideo', () => {
  it('16 ky tu, on dinh, doi khi mtime doi', () => {
    const k = khoaVideo('/v/bà nội.mp4', 10, 5)
    expect(k).toMatch(/^[0-9a-f]{16}$/)
    expect(khoaVideo('/v/bà nội.mp4', 10, 5)).toBe(k)
    expect(khoaVideo('/v/bà nội.mp4', 10, 6)).not.toBe(k)
  })
})

describe('tenKetQua', () => {
  it('canh video goc, them _doi_mat', () => {
    expect(tenKetQua('/v/bà nội.mp4')).toBe(path.join('/v', 'bà nội_doi_mat.mp4'))
  })
})
