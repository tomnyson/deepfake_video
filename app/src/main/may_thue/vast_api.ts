/** Client REST vast.ai. Key chi nam trong header; moi loi deu qua cheKey. */
import type { MayChao } from '../../shared/kieu'
import { cheKey } from './che_key'

export type { MayChao }

export const VAST_URL_MAC_DINH = 'https://console.vast.ai/api/v0'

export class LoiVast extends Error {
  constructor(
    readonly ma: string,
    message: string
  ) {
    super(message)
    this.name = 'LoiVast'
  }
}

export interface MayThue {
  id: number
  /** actual_status cua vast: loading, running, exited... */
  trangThai: string
  sshHost?: string
  sshPort?: number
  giaGio: number
  nhan?: string
}

export interface CauThue {
  image: string
  disk: number
  nhan: string
  onstart: string
  env?: Record<string, string>
}

export const BO_LOC_MAY = {
  verified: { eq: true },
  datacenter: { eq: true },
  rentable: { eq: true },
  external: { eq: false },
  reliability: { gte: 0.98 },
  num_gpus: { eq: 1 },
  gpu_ram: { gte: 12000 },
  cuda_max_good: { gte: 12.8 },
  disk_space: { gte: 40 },
  inet_down: { gte: 200 },
  inet_up: { gte: 100 },
  order: [['dph_total', 'asc']],
  type: 'on-demand',
  limit: 5
}

type Json = Record<string, unknown>

const so = (x: unknown): number => (typeof x === 'number' ? x : Number(x) || 0)

function mayTuJson(m: Json): MayThue {
  const ports = m.ports as Record<string, { HostPort?: string }[]> | undefined
  const congTrucTiep = ports?.['22/tcp']?.[0]?.HostPort
  const truc = congTrucTiep && typeof m.public_ipaddr === 'string'
  const may: MayThue = {
    id: so(m.id),
    trangThai: String(m.actual_status ?? ''),
    giaGio: so(m.dph_total)
  }
  const host = truc ? String(m.public_ipaddr).trim() : (m.ssh_host as string | undefined)
  const port = truc ? Number(congTrucTiep) : (m.ssh_port as number | undefined)
  return {
    ...may,
    ...(host ? { sshHost: host } : {}),
    ...(port ? { sshPort: port } : {}),
    ...(typeof m.label === 'string' ? { nhan: m.label } : {})
  }
}

export class VastApi {
  private readonly url: string
  private readonly f: typeof fetch

  constructor(
    private readonly key: string,
    o: { url?: string; fetch?: typeof fetch } = {}
  ) {
    this.url = (o.url ?? process.env.DOIMAT_VAST_URL ?? VAST_URL_MAC_DINH).replace(/\/$/, '')
    this.f = o.fetch ?? fetch
  }

  private async goi(method: string, duong: string, body?: unknown, cho404 = false): Promise<Json> {
    let r: Response
    try {
      r = await this.f(this.url + duong, {
        method,
        headers: {
          Authorization: 'Bearer ' + this.key,
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {})
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {})
      })
    } catch (e) {
      throw new LoiVast('VAST_MAT_KET_NOI', cheKey(String((e as Error)?.message ?? e), this.key))
    }
    if (r.status === 404 && cho404) return {}
    if (r.status === 401 || r.status === 403)
      throw new LoiVast('VAST_KEY_SAI', 'API key vast.ai không đúng')
    const chu = await r.text().catch(() => '')
    if (!r.ok)
      throw new LoiVast(
        'VAST_LOI_API',
        cheKey(`vast.ai ${method} ${duong} -> ${r.status}: ${chu.slice(0, 300)}`, this.key)
      )
    try {
      return chu ? (JSON.parse(chu) as Json) : {}
    } catch {
      throw new LoiVast('VAST_LOI_API', `vast.ai ${duong}: trả về không phải JSON`)
    }
  }

  async soDu(): Promise<number> {
    return so((await this.goi('GET', '/users/current/')).credit)
  }

  async timMay(): Promise<MayChao[]> {
    const r = await this.goi('POST', '/bundles/', BO_LOC_MAY)
    const ds = Array.isArray(r.offers) ? (r.offers as Json[]) : []
    return ds.map((o) => ({
      id: so(o.id),
      gpu: String(o.gpu_name ?? ''),
      giaGio: so(o.dph_total),
      gpuRamMb: so(o.gpu_ram),
      inetUp: so(o.inet_up),
      inetDown: so(o.inet_down)
    }))
  }

  async thue(id: number, cau: CauThue): Promise<number> {
    const r = await this.goi('PUT', `/asks/${id}/`, {
      image: cau.image,
      disk: cau.disk,
      label: cau.nhan,
      onstart: cau.onstart,
      runtype: 'ssh_direct',
      cancel_unavail: true,
      ...(cau.env ? { env: cau.env } : {})
    })
    const ma = so(r.new_contract)
    if (!ma) throw new LoiVast('VAST_KHONG_CO_MAY', 'vast.ai không tạo được máy')
    return ma
  }

  async ganKhoaSsh(id: number, khoaCongKhai: string): Promise<void> {
    await this.goi('POST', `/instances/${id}/ssh/`, { ssh_key: khoaCongKhai })
  }

  async layMay(id: number): Promise<MayThue> {
    const r = await this.goi('GET', `/instances/${id}/?owner=me`)
    const m = (Array.isArray(r.instances) ? r.instances[0] : r.instances) as Json | undefined
    if (!m) throw new LoiVast('VAST_KHONG_CO_MAY', `Không thấy máy ${id}`)
    return mayTuJson(m)
  }

  async cacMayDoimat(): Promise<MayThue[]> {
    const r = await this.goi('GET', '/instances/?owner=me')
    const ds = Array.isArray(r.instances) ? (r.instances as Json[]) : []
    return ds.map(mayTuJson).filter((m) => m.nhan?.startsWith('doimat-'))
  }

  async traMay(id: number): Promise<void> {
    await this.goi('DELETE', `/instances/${id}/`, undefined, true)
  }
}
