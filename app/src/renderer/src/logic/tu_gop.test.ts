import { describe, expect, it } from 'vitest'
import { quet1ok } from './du_lieu_mau'
import { chiaThe, gopHieuLuc, tuGopCua } from './tu_gop'

const tap = (g: string[][]): string[][] => g.map((n) => [n[0], ...n.slice(1).sort()])
const A = '/a.png'

describe('gopHieuLuc: so do that cua 1_ok.mp4', () => {
  it('gan be + ba: n4, n7, n9 tu vao be, khong gi vao ba', () => {
    const q = quet1ok()
    const gan = { n1: A, n2: '/b.png' }
    expect(tap(gopHieuLuc(q, [], gan, []))).toEqual([['n1', 'n4', 'n7', 'n9']])
    expect(tuGopCua(q, [], gan, []).n1.sort()).toEqual(['n4', 'n7', 'n9'])
  })

  it('the co lang gieng gan nhat chua gan anh thi khong vao (n8 -> cho, n6 -> n8)', () => {
    const g = gopHieuLuc(quet1ok(), [], { n1: A }, []).flat()
    expect(g).not.toContain('n8')
    expect(g).not.toContain('n6')
  })

  it('hai the deu da gan anh khong tu gop vao nhau', () => {
    const g = tap(gopHieuLuc(quet1ok(), [], { n1: A, n4: '/c.png' }, []))
    expect(g).toContainEqual(['n1', 'n7'])
    expect(g).toContainEqual(['n4', 'n9'])
  })

  it('bo tu gop n4: canh qua n4 bi loai, n9 khong vao, n7 van vao', () => {
    expect(tap(gopHieuLuc(quet1ok(), [], { n1: A }, ['n4']))).toEqual([['n1', 'n7']])
  })

  it('cung khung voi thanh vien nhom thi khong vao', () => {
    const q = quet1ok({ cung_khung: [...(quet1ok().cung_khung ?? []), ['n7', 'n4']] })
    expect(gopHieuLuc(q, [], { n1: A }, []).flat()).not.toContain('n7')
  })

  it('nhom gop tay giu nguyen, thanh vien khong bi tu gop', () => {
    const g = gopHieuLuc(quet1ok(), [['n3', 'n8']], { n1: A }, [])
    expect(g).toContainEqual(['n3', 'n8'])
    expect(g.find((n) => n[0] === 'n1')).not.toContain('n8')
  })

  it('quet.json cu khong co cung_khung: khong loi', () => {
    const q = quet1ok({ cung_khung: undefined })
    expect(gopHieuLuc(q, [], { n1: A }, []).flat()).toContain('n4')
  })

  it('khong gan anh: khong tu gop gi', () => {
    expect(gopHieuLuc(quet1ok(), [], {}, [])).toEqual([])
  })
})

describe('chiaThe', () => {
  const dau = (t: { dau: { id: string } }[]): string[] => t.map((x) => x.dau.id).sort()
  it('gan be + ba: the chinh n1, n2, n3; nguoi khac n5, n6, n8, n10', () => {
    const q = quet1ok()
    const gan = { n1: A, n2: '/b.png' }
    const r = chiaThe(q, gopHieuLuc(q, [], gan, []), gan)
    expect(dau(r.chinh)).toEqual(['n1', 'n2', 'n3'])
    expect(dau(r.khac)).toEqual(['n10', 'n5', 'n6', 'n8'])
  })
  it('chua gan: the >= 3% tong so lan la the chinh', () => {
    const r = chiaThe(quet1ok(), [], {})
    expect(dau(r.chinh)).toEqual(['n1', 'n2', 'n3', 'n4'])
  })
  it('the it xuat hien nhung da gan anh van la the chinh', () => {
    const r = chiaThe(quet1ok(), [], { n10: A })
    expect(dau(r.chinh)).toContain('n10')
  })
})
