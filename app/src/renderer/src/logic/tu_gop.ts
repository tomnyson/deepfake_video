/**
 * Tu gop canh vao nhan vat da gan anh: the cung nguoi (nghieng, khoc...) tu vao nhom, khong can bam Gop.
 * Chi dung cap goi_y_gop cua engine (< 0.41, khong bao gio cung khung) + dieu kien lang gieng gan nhat.
 * Tinh lai moi lan tu trang thai, khong luu: bo anh thi tu gop cung mat.
 */
import type { QuetJson } from '../../../shared/kieu'
import { cacThe, dauCua, type Gan, type Gop, type The } from './gop_the'

/** The chinh: so lan >= 3% tong so lan (hoac da gan anh). */
export const TI_LE_THE_CHINH = 0.03

function langGiengGanNhat(
  quet: QuetJson,
  c: string,
  bo: Set<string>,
  thuTu: Map<string, number>
): string | undefined {
  let tot: { id: string; kc: number } | undefined
  for (const g of quet.goi_y_gop ?? []) {
    const kia = g.a === c ? g.b : g.b === c ? g.a : undefined
    if (kia === undefined || bo.has(kia)) continue
    const hon =
      !tot ||
      g.khoang_cach < tot.kc ||
      (g.khoang_cach === tot.kc && (thuTu.get(kia) ?? 0) < (thuTu.get(tot.id) ?? 0))
    if (hon) tot = { id: kia, kc: g.khoang_cach }
  }
  return tot?.id
}

export function gopHieuLuc(quet: QuetJson, gopTay: Gop, gan: Gan, boTuDong: string[]): Gop {
  const nhom = gopTay.map((n) => [...n])
  const daCo = new Set(nhom.flat())
  const coAnh = new Set(Object.keys(gan).map((id) => dauCua(gopTay, id)))
  for (const id of coAnh) if (!daCo.has(id)) nhom.push([id])
  const neo = nhom.filter((n) => coAnh.has(n[0]))
  const bo = new Set(boTuDong)
  const thuTu = new Map(quet.nguoi.map((n, i) => [n.id, i]))
  const cungKhung = new Set((quet.cung_khung ?? []).flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]))
  let ungVien = quet.nguoi
    .map((n) => n.id)
    .filter((id) => !daCo.has(id) && !coAnh.has(id) && !bo.has(id))
  let doi = true
  while (doi) {
    doi = false
    for (const c of ungVien) {
      const ganNhat = langGiengGanNhat(quet, c, bo, thuTu)
      const g = ganNhat === undefined ? undefined : neo.find((n) => n.includes(ganNhat))
      if (!g || g.some((m) => cungKhung.has(`${c}|${m}`))) continue
      g.push(c)
      ungVien = ungVien.filter((x) => x !== c)
      doi = true
    }
  }
  return nhom.filter((n) => n.length >= 2)
}

/** id dau nhom -> cac the duoc tu gop (khong tinh thanh vien gop tay). */
export function tuGopCua(
  quet: QuetJson,
  gopTay: Gop,
  gan: Gan,
  boTuDong: string[]
): Record<string, string[]> {
  const tay = new Set(gopTay.flat())
  return Object.fromEntries(
    gopHieuLuc(quet, gopTay, gan, boTuDong)
      .map((n) => [n[0], n.slice(1).filter((id) => !tay.has(id))] as const)
      .filter(([, ds]) => ds.length > 0)
  )
}

export function chiaThe(quet: QuetJson, gop: Gop, gan: Gan): { chinh: The[]; khac: The[] } {
  const tong = quet.nguoi.reduce((t, n) => t + n.so_lan, 0)
  const cacTheHienTai = cacThe(quet, gop)
  const laChinh = (t: The): boolean => t.dau.id in gan || t.soLan >= TI_LE_THE_CHINH * tong
  return {
    chinh: cacTheHienTai.filter(laChinh),
    khac: cacTheHienTai.filter((t) => !laChinh(t))
  }
}
