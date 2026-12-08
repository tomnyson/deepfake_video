/** Gop / bo gop the nguoi. Phan tu dau moi nhom la id con lai (engine dung id nay cho gan/do_giong_rieng). */
import type { Nguoi, QuetJson } from '../../../shared/kieu'

export type Gop = string[][]
export type Gan = Record<string, string>

export interface The {
  dau: Nguoi
  thanhVien: Nguoi[]
  soLan: number
}

function nhomCua(gop: Gop, id: string): string[] {
  return gop.find((n) => n.includes(id)) ?? [id]
}

/** Hai nhom tung co mat trong cung 1 khung -> chac chan khac nguoi, khong bao gio gop. */
export function nhomCungKhung(quet: QuetJson, a: string[], b: string[]): boolean {
  return (quet.cung_khung ?? []).some(
    ([x, y]) => (a.includes(x) && b.includes(y)) || (a.includes(y) && b.includes(x))
  )
}

function soLanCua(quet: QuetJson): Map<string, number> {
  return new Map(quet.nguoi.map((n) => [n.id, n.so_lan]))
}

export function gopThe(
  quet: QuetJson,
  gop: Gop,
  gan: Gan,
  a: string,
  b: string
): { gop: Gop; gan: Gan } {
  const nhomA = nhomCua(gop, a)
  const nhomB = nhomCua(gop, b)
  if (nhomA.includes(b) || nhomCungKhung(quet, nhomA, nhomB)) return { gop, gan }
  const soLan = soLanCua(quet)
  const thanhVien = [...nhomA, ...nhomB]
  const dau = thanhVien.reduce((tot, id) =>
    (soLan.get(id) ?? 0) > (soLan.get(tot) ?? 0) ? id : tot
  )
  const conLai = thanhVien
    .filter((id) => id !== dau)
    .sort((x, y) => (soLan.get(y) ?? 0) - (soLan.get(x) ?? 0))
  const anh = gan[dau] ?? thanhVien.map((id) => gan[id]).find((x) => x !== undefined)
  const ganMoi: Gan = Object.fromEntries(
    Object.entries(gan).filter(([id]) => !thanhVien.includes(id))
  )
  if (anh !== undefined) ganMoi[dau] = anh
  return { gop: [...gop.filter((n) => n !== nhomA && n !== nhomB), [dau, ...conLai]], gan: ganMoi }
}

export function boGop(gop: Gop, gan: Gan, dau: string): { gop: Gop; gan: Gan } {
  return { gop: gop.filter((n) => n[0] !== dau), gan: { ...gan } }
}

export function dauCua(gop: Gop, id: string): string {
  return nhomCua(gop, id)[0]
}

export function cacThe(quet: QuetJson, gop: Gop): The[] {
  const theoId = new Map(quet.nguoi.map((n) => [n.id, n]))
  const daGop = new Set(gop.flat())
  const nhom = [...gop, ...quet.nguoi.filter((n) => !daGop.has(n.id)).map((n) => [n.id])]
  const thuTu = new Map(quet.nguoi.map((n, i) => [n.id, i]))
  return nhom
    .map((ids) => {
      const thanhVien = ids.map((id) => theoId.get(id)).filter((n): n is Nguoi => n !== undefined)
      return { dau: thanhVien[0], thanhVien, soLan: thanhVien.reduce((t, n) => t + n.so_lan, 0) }
    })
    .filter((t) => t.dau !== undefined)
    .sort((x, y) => y.soLan - x.soLan || (thuTu.get(x.dau.id) ?? 0) - (thuTu.get(y.dau.id) ?? 0))
}

export function goiYChoThe(
  quet: QuetJson,
  gop: Gop,
  dau: string
): { id: string; khoang_cach: number }[] {
  const nhom = nhomCua(gop, dau)
  const tot = new Map<string, number>()
  for (const g of quet.goi_y_gop ?? []) {
    const kia =
      nhom.includes(g.a) && !nhom.includes(g.b)
        ? g.b
        : nhom.includes(g.b) && !nhom.includes(g.a)
          ? g.a
          : null
    if (kia === null || nhomCungKhung(quet, nhom, nhomCua(gop, kia))) continue
    const d = dauCua(gop, kia)
    tot.set(d, Math.min(tot.get(d) ?? Infinity, g.khoang_cach))
  }
  return [...tot]
    .map(([id, khoang_cach]) => ({ id, khoang_cach }))
    .sort((x, y) => x.khoang_cach - y.khoang_cach)
}

export function tenThe(id: string): string {
  const m = /^n(\d+)$/.exec(id)
  return m ? `Người ${m[1]}` : id
}
