/** KenhSsh voi ssh2 Server that tren 127.0.0.1: mat ket noi thi moi thao tac phai bao loi, khong treo. */
import { mkdtempSync } from 'fs'
import type { AddressInfo } from 'net'
import os from 'os'
import path from 'path'
import { Server, utils, type Connection } from 'ssh2'
import { afterEach, describe, expect, it } from 'vitest'
import { KenhSsh, taoKhoaSsh } from './kenh_ssh'

let srv: Server | null = null
afterEach(() => {
  srv?.close()
  srv = null
})

async function mayGia(): Promise<{ port: number; ketNoi: () => Connection | null }> {
  let cuoi: Connection | null = null
  srv = new Server({ hostKeys: [utils.generateKeyPairSync('ed25519').private] }, (conn) => {
    cuoi = conn
    conn.on('error', () => undefined)
    conn.on('authentication', (ctx) => ctx.accept())
    conn.on('ready', () =>
      conn.on('session', (accept) => {
        const s = accept()
        s.on('exec', (acc) => {
          const st = acc()
          st.write('hi\n')
          st.exit(0)
          st.end()
        })
        s.on('sftp', (acc) => {
          const sf = acc()
          sf.on('STAT', (id) =>
            sf.attrs(id, { size: 0, mode: 0o100644, uid: 0, gid: 0, atime: 0, mtime: 0 })
          )
        })
      })
    )
  })
  await new Promise<void>((r) => srv!.listen(0, '127.0.0.1', r))
  return { port: (srv.address() as AddressInfo).port, ketNoi: () => cuoi }
}

const khoa = (): string => taoKhoaSsh(mkdtempSync(path.join(os.tmpdir(), 'k-'))).rieng

describe('KenhSsh', () => {
  it('chay va docTu khi ket noi tot', async () => {
    const m = await mayGia()
    const k = await KenhSsh.noi({ host: '127.0.0.1', port: m.port, khoaRieng: khoa(), maMay: 1 })
    expect(await k.chay('echo')).toEqual({ ma: 0, ra: 'hi\n' })
    expect(await k.docTu('/x', 0)).toEqual({ noiDung: '', viTri: 0 })
    k.dong()
  })

  it('mat ket noi: docTu va chay bao loi ngay, khong treo', async () => {
    const m = await mayGia()
    const k = await KenhSsh.noi({ host: '127.0.0.1', port: m.port, khoaRieng: khoa(), maMay: 2 })
    await k.docTu('/x', 0)
    ;(m.ketNoi() as unknown as { _sock: { destroy: () => void } })._sock.destroy()
    await new Promise((r) => setTimeout(r, 200))
    await expect(k.docTu('/x', 0)).rejects.toThrow()
    await expect(k.chay('echo')).rejects.toThrow()
  }, 10_000)

  it('dong() tu choi thao tac dang cho', async () => {
    const m = await mayGia()
    const k = await KenhSsh.noi({ host: '127.0.0.1', port: m.port, khoaRieng: khoa(), maMay: 3 })
    k.dong()
    await expect(k.docTu('/x', 0)).rejects.toThrow()
  })

  it('huy trong luc dang noi -> dung ngay', async () => {
    const bat = Date.now()
    await expect(
      KenhSsh.noi({
        host: '127.0.0.1',
        port: 1,
        khoaRieng: khoa(),
        maMay: 4,
        thuLai: 50,
        choMs: 200,
        daHuy: () => Date.now() - bat > 300
      })
    ).rejects.toThrow()
    expect(Date.now() - bat).toBeLessThan(3000)
  })
})
