import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  statSync,
  writeFileSync,
  existsSync
} from 'fs'
import os from 'os'
import path from 'path'
import { describe, expect, it } from 'vitest'
import { KenhCucBo } from './kenh_cuc_bo'
import { taoKhoaSsh } from './kenh_ssh'

const tmp = (): string => mkdtempSync(path.join(os.tmpdir(), 'kenh-'))

describe('KenhCucBo', () => {
  it('guiTep + layTep khu hoi, tien do cuoi = tong', async () => {
    const goc = tmp()
    const k = new KenhCucBo(goc)
    const src = path.join(tmp(), 'a.bin')
    writeFileSync(src, Buffer.alloc(100_000, 7))
    const td: [number, number][] = []
    await k.guiTep(src, '/doimat/job/a.bin', (x, t) => td.push([x, t]))
    expect(existsSync(path.join(goc, 'doimat/job/a.bin'))).toBe(true)
    expect(td.at(-1)).toEqual([100_000, 100_000])
    const ve = path.join(tmp(), 've.bin')
    const td2: [number, number][] = []
    await k.layTep('/doimat/job/a.bin', ve, (x, t) => td2.push([x, t]))
    expect(readFileSync(ve).equals(readFileSync(src))).toBe(true)
    expect(td2.at(-1)).toEqual([100_000, 100_000])
  })

  it('docTu doc phan noi them', async () => {
    const goc = tmp()
    const k = new KenhCucBo(goc)
    const f = path.join(goc, 'doimat/job/su_kien.jsonl')
    expect(await k.docTu('/doimat/job/su_kien.jsonl', 0)).toEqual({ noiDung: '', viTri: 0 })
    mkdirSync(path.dirname(f), { recursive: true })
    writeFileSync(f, 'a\n')
    const r1 = await k.docTu('/doimat/job/su_kien.jsonl', 0)
    expect(r1).toEqual({ noiDung: 'a\n', viTri: 2 })
    appendFileSync(f, 'bé\n')
    expect(await k.docTu('/doimat/job/su_kien.jsonl', r1.viTri)).toEqual({
      noiDung: 'bé\n',
      viTri: 6
    })
  })

  it('chay thay /doimat va dat DOIMAT_THU_MUC', async () => {
    const goc = tmp()
    const k = new KenhCucBo(goc)
    const r = await k.chay('echo $DOIMAT_THU_MUC; mkdir -p /doimat/x && ls /doimat; exit 3')
    expect(r.ma).toBe(3)
    expect(r.ra).toContain(path.join(goc, 'doimat') + '\n')
    expect(r.ra).toContain('x')
  })

  it('guiThuMuc chep ca cay, bo qua __pycache__', async () => {
    const goc = tmp()
    const k = new KenhCucBo(goc)
    const src = tmp()
    mkdirSync(path.join(src, 'con/__pycache__'), { recursive: true })
    writeFileSync(path.join(src, 'con/b.py'), 'b')
    writeFileSync(path.join(src, 'con/__pycache__/b.pyc'), 'x')
    writeFileSync(path.join(src, 'a.sh'), 'a')
    await k.guiThuMuc(src, '/doimat/app/engine')
    expect(readFileSync(path.join(goc, 'doimat/app/engine/con/b.py'), 'utf8')).toBe('b')
    expect(existsSync(path.join(goc, 'doimat/app/engine/con/__pycache__'))).toBe(false)
  })
})

describe('taoKhoaSsh', () => {
  it('tao mot lan roi dung lai, file rieng 600', () => {
    const d = tmp()
    const a = taoKhoaSsh(d)
    const b = taoKhoaSsh(d)
    expect(a).toEqual(b)
    expect(a.congKhai).toMatch(/^ssh-ed25519 /)
    if (process.platform !== 'win32')
      expect(statSync(path.join(d, 'ssh_vast')).mode & 0o777).toBe(0o600)
  })
})
