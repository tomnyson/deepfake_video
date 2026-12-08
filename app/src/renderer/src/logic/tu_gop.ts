/**
 * Tu gop canh vao nhan vat da gan anh: the cung nguoi (nghieng, khoc...) tu vao nhom, khong can bam Gop.
 * Chi dung cap goi_y_gop cua engine (< 0.41, khong bao gio cung khung) + dieu kien lang gieng gan nhat.
 * Tinh lai moi lan tu trang thai, khong luu: bo anh thi tu gop cung mat.
 */
import type { QuetJson } from '../../../shared/kieu'
import { cacThe, dauCua, nhomCungKhung, type Gan, type Gop, type The } from './gop_the'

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

/** Mot luot tu gop (khong xet cung khung giua cac ung vien voi nhau). */
function moRong(
  quet: QuetJson,
  goc: Gop,
  neoDau: Set<string>,
  ungVienDau: string[],
  bo: Set<string>
): Gop {
  const nhom = goc.map((n) => [...n])
  const neo = nhom.filter((n) => neoDau.has(n[0]))
  const thuTu = new Map(quet.nguoi.map((n, i) => [n.id, i]))
  let ungVien = ungVienDau
  let doi = true
  while (doi) {
    doi = false
    for (const c of ungVien) {
      const ganNhat = langGiengGanNhat(quet, c, bo, thuTu)
      const g = ganNhat === undefined ? undefined : neo.find((n) => n.includes(ganNhat))
      if (!g) continue
      g.push(c)
      ungVien = ungVien.filter((x) => x !== c)
      doi = true
    }
  }
  return nhom
}

/**
 * giuRieng: the khong duoc tu gop du du dieu kien (vd the dang bao loi anh).
 * Ung vien cung khung voi thanh vien goc HOAC voi ung vien khac cua cung nhom -> ca hai bi loai
 * (it nhat mot trong hai khong phai nguoi nay; sot tot hon dan nham mat), roi tinh lai.
 */
export function gopHieuLuc(
  quet: QuetJson,
  gopTay: Gop,
  gan: Gan,
  boTuDong: string[],
  giuRieng: string[] = []
): Gop {
  const goc = gopTay.map((n) => [...n])
  const daCo = new Set(goc.flat())
  const coAnh = new Set(Object.keys(gan).map((id) => dauCua(gopTay, id)))
  for (const id of coAnh) if (!daCo.has(id)) goc.push([id])
  const bo = new Set(boTuDong)
  const loai = new Set([...boTuDong, ...giuRieng])
  for (;;) {
    const ungVien = quet.nguoi
      .map((n) => n.id)
      .filter((id) => !daCo.has(id) && !coAnh.has(id) && !loai.has(id))
    const nhom = moRong(quet, goc, coAnh, ungVien, bo)
    const xungDot = nhom.flatMap((n) => {
      const goi = goc.find((g) => g[0] === n[0]) ?? [n[0]]
      const moi = n.slice(goi.length)
      return moi.filter(
        (c) =>
          nhomCungKhung(quet, [c], goi) ||
          nhomCungKhung(
            quet,
            [c],
            moi.filter((d) => d !== c)
          )
      )
    })
    if (xungDot.length === 0) return nhom.filter((n) => n.length >= 2)
    xungDot.forEach((c) => loai.add(c))
  }
}

/** id dau nhom -> cac the duoc tu gop (khong tinh thanh vien gop tay). */
export function tuGopCua(
  quet: QuetJson,
  gopTay: Gop,
  gan: Gan,
  boTuDong: string[],
  giuRieng: string[] = []
): Record<string, string[]> {
  const tay = new Set(gopTay.flat())
  return Object.fromEntries(
    gopHieuLuc(quet, gopTay, gan, boTuDong, giuRieng)
      .map((n) => [n[0], n.slice(1).filter((id) => !tay.has(id))] as const)
      .filter(([, ds]) => ds.length > 0)
  )
}

/** ghim: luon la the chinh (vd the dang bao loi anh: nguoi dung phai thay loi). */
export function chiaThe(
  quet: QuetJson,
  gop: Gop,
  gan: Gan,
  ghim: string[] = []
): { chinh: The[]; khac: The[] } {
  const tong = quet.nguoi.reduce((t, n) => t + n.so_lan, 0)
  const cacTheHienTai = cacThe(quet, gop)
  const laChinh = (t: The): boolean =>
    t.dau.id in gan || ghim.includes(t.dau.id) || t.soLan >= TI_LE_THE_CHINH * tong
  return {
    chinh: cacTheHienTai.filter(laChinh),
    khac: cacTheHienTai.filter((t) => !laChinh(t))
  }
}
