import { describe, expect, it } from 'vitest'
import { LoiVast, VastApi } from './vast_api'

interface Goi {
  url: string
  method: string
  headers: Record<string, string>
  body: unknown
}

function fetchGia(traLoi: (g: Goi) => { status?: number; json?: unknown } | Error): {
  f: typeof fetch
  goi: Goi[]
} {
  const goi: Goi[] = []
  const f = (async (url: string, init: RequestInit = {}) => {
    const g: Goi = {
      url: String(url),
      method: init.method ?? 'GET',
      headers: (init.headers ?? {}) as Record<string, string>,
      body: init.body ? JSON.parse(String(init.body)) : undefined
    }
    goi.push(g)
    const r = traLoi(g)
    if (r instanceof Error) throw r
    const status = r.status ?? 200
    return new Response(JSON.stringify(r.json ?? {}), { status })
  }) as unknown as typeof fetch
  return { f, goi }
}

const tao = (tl: Parameters<typeof fetchGia>[0]): { api: VastApi; goi: Goi[] } => {
  const { f, goi } = fetchGia(tl)
  return { api: new VastApi('k1', { url: 'https://v.test/api/v0', fetch: f }), goi }
}

describe('VastApi', () => {
  it('soDu gui Bearer, tra credit', async () => {
    const { api, goi } = tao(() => ({ json: { credit: 12.4 } }))
    expect(await api.soDu()).toBe(12.4)
    expect(goi[0].url).toBe('https://v.test/api/v0/users/current/')
    expect(goi[0].headers.Authorization).toBe('Bearer k1')
  })

  it('timMay gui bo loc va map gia', async () => {
    const { api, goi } = tao(() => ({
      json: {
        offers: [
          {
            id: 7,
            gpu_name: 'RTX 4090',
            dph_total: 0.4,
            gpu_ram: 24564,
            inet_up: 500,
            inet_down: 800
          }
        ]
      }
    }))
    const may = await api.timMay()
    expect(goi[0].method).toBe('POST')
    expect(goi[0].url).toBe('https://v.test/api/v0/bundles/')
    expect(goi[0].body).toMatchObject({
      cuda_max_good: { gte: 12.8 },
      datacenter: { eq: true },
      external: { eq: false },
      verified: { eq: true },
      rentable: { eq: true },
      num_gpus: { eq: 1 },
      gpu_ram: { gte: 12000 },
      reliability: { gte: 0.98 },
      disk_space: { gte: 40 },
      order: [['dph_total', 'asc']],
      type: 'on-demand',
      limit: 5
    })
    expect(may).toEqual([
      { id: 7, gpu: 'RTX 4090', giaGio: 0.4, gpuRamMb: 24564, inetUp: 500, inetDown: 800 }
    ])
  })

  it('thue gui ssh_direct + cancel_unavail, tra new_contract', async () => {
    const { api, goi } = tao(() => ({ json: { success: true, new_contract: 99 } }))
    const id = await api.thue(7, { image: 'img', disk: 40, nhan: 'doimat-a', onstart: 'echo' })
    expect(id).toBe(99)
    expect(goi[0].method).toBe('PUT')
    expect(goi[0].url).toBe('https://v.test/api/v0/asks/7/')
    expect(goi[0].body).toMatchObject({
      image: 'img',
      disk: 40,
      label: 'doimat-a',
      onstart: 'echo',
      runtype: 'ssh_direct',
      cancel_unavail: true
    })
  })

  it('401 -> VAST_KEY_SAI', async () => {
    const { api } = tao(() => ({ status: 401, json: { msg: 'bad' } }))
    await expect(api.soDu()).rejects.toMatchObject({ ma: 'VAST_KEY_SAI' })
  })

  it('mang loi -> VAST_MAT_KET_NOI, khong lo key', async () => {
    const { api } = tao(() => new TypeError('fetch failed https://x?k1'))
    const loi = await api.soDu().catch((e) => e)
    expect(loi).toBeInstanceOf(LoiVast)
    expect(loi.ma).toBe('VAST_MAT_KET_NOI')
    expect(loi.message).not.toContain('k1')
  })

  it('traMay 404 coi nhu xong', async () => {
    const { api, goi } = tao(() => ({ status: 404 }))
    await expect(api.traMay(5)).resolves.toBeUndefined()
    expect(goi[0]).toMatchObject({ method: 'DELETE', url: 'https://v.test/api/v0/instances/5/' })
  })

  it('layMay doc ssh_direct tu ports', async () => {
    const { api } = tao(() => ({
      json: {
        instances: {
          id: 5,
          actual_status: 'running',
          public_ipaddr: '1.2.3.4',
          ports: { '22/tcp': [{ HostPort: '40022' }] },
          ssh_host: 'ssh5.vast.ai',
          ssh_port: 1234,
          dph_total: 0.4,
          label: 'doimat-a'
        }
      }
    }))
    expect(await api.layMay(5)).toEqual({
      id: 5,
      trangThai: 'running',
      sshHost: '1.2.3.4',
      sshPort: 40022,
      giaGio: 0.4,
      nhan: 'doimat-a'
    })
  })

  it('cacMayDoimat chi tra may nhan doimat-', async () => {
    const { api } = tao(() => ({
      json: {
        instances: [
          { id: 1, actual_status: 'running', label: 'doimat-x', dph_total: 0.3 },
          { id: 2, actual_status: 'running', label: 'khac', dph_total: 0.3 },
          { id: 3, actual_status: 'running', label: null, dph_total: 0.3 }
        ]
      }
    }))
    expect((await api.cacMayDoimat()).map((m) => m.id)).toEqual([1])
  })

  it('ganKhoaSsh POST ssh_key', async () => {
    const { api, goi } = tao(() => ({ json: { success: true } }))
    await api.ganKhoaSsh(5, 'ssh-ed25519 AAA')
    expect(goi[0]).toMatchObject({
      method: 'POST',
      url: 'https://v.test/api/v0/instances/5/ssh/',
      body: { ssh_key: 'ssh-ed25519 AAA' }
    })
  })
})
