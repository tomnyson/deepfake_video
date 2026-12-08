import { describe, expect, it } from 'vitest'
import { boGop, cacThe, gopThe, goiYChoThe, tenThe } from './gop_the'
import { dongBang, quetMau } from './du_lieu_mau'

const q = quetMau()

describe('gopThe', () => {
  it('dau nhom la nguoi xuat hien nhieu nhat, anh chuyen sang dau', () => {
    const r = gopThe(q, dongBang([]), dongBang({ n4: 'x.png' }), 'n4', 'n1')
    expect(r.gop).toEqual([['n1', 'n4']])
    expect(r.gan).toEqual({ n1: 'x.png' })
  })
  it('ca hai co anh: giu anh cua dau', () => {
    const r = gopThe(q, [], dongBang({ n1: 'a.png', n4: 'b.png' }), 'n4', 'n1')
    expect(r.gan).toEqual({ n1: 'a.png' })
  })
  it('dau chua co anh, ca hai thanh vien kia co: uu tien nhom chua a', () => {
    const r = gopThe(q, [], dongBang({ n3: 'c.png', n4: 'd.png' }), 'n4', 'n3')
    expect(r.gop).toEqual([['n3', 'n4']])
    expect(r.gan).toEqual({ n3: 'c.png' })
    const r2 = gopThe(q, [], dongBang({ n2: 'b.png', n4: 'd.png' }), 'n4', 'n1')
    expect(r2.gan).toEqual({ n1: 'd.png', n2: 'b.png' })
  })
  it('gop noi: khong id nao lap, thanh vien sau dau xep theo so lan', () => {
    const g1 = gopThe(q, [], {}, 'n1', 'n4')
    const r = gopThe(q, dongBang(g1.gop), {}, 'n3', 'n4')
    expect(r.gop).toEqual([['n1', 'n3', 'n4']])
  })
  it('gop lai cung cap khong doi', () => {
    const g1 = gopThe(q, [], { n1: 'a.png' }, 'n1', 'n4')
    expect(gopThe(q, g1.gop, g1.gan, 'n4', 'n1')).toEqual(g1)
  })
})

describe('boGop', () => {
  it('tach ve tung the, anh o lai dau', () => {
    const g1 = gopThe(q, [], { n4: 'x.png' }, 'n1', 'n4')
    expect(boGop(dongBang(g1.gop), dongBang(g1.gan), 'n1')).toEqual({
      gop: [],
      gan: { n1: 'x.png' }
    })
  })
})

describe('cacThe', () => {
  it('moi nhom 1 the, sap theo tong so lan', () => {
    const the = cacThe(q, [['n3', 'n2']])
    expect(the.map((t) => t.dau.id)).toEqual(['n1', 'n3', 'n4'])
    expect(the[1].soLan).toBe(80)
    expect(the[1].thanhVien.map((n) => n.id)).toEqual(['n3', 'n2'])
  })
})

describe('goiYChoThe', () => {
  it('goi y cua the, bo khi da gop', () => {
    expect(goiYChoThe(q, [], 'n1')).toEqual([{ id: 'n4', khoang_cach: 0.387 }])
    expect(goiYChoThe(q, [['n1', 'n4']], 'n1')).toEqual([])
    expect(goiYChoThe(q, [['n1', 'n4']], 'n2')).toEqual([{ id: 'n3', khoang_cach: 0.4 }])
  })
  it('phia kia da gop vao nhom khac: tra dau nhom do', () => {
    expect(goiYChoThe(q, [['n3', 'n2']], 'n1')).toEqual([{ id: 'n4', khoang_cach: 0.387 }])
    expect(goiYChoThe(q, [['n1', 'n4']], 'n3')).toEqual([{ id: 'n2', khoang_cach: 0.4 }])
  })
})

describe('tenThe', () => {
  it('n12 -> Người 12', () => {
    expect(tenThe('n12')).toBe('Người 12')
    expect(tenThe('x')).toBe('x')
  })
})
