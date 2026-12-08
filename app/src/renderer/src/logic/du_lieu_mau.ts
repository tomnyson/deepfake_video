import type { Nguoi, QuetJson } from '../../../shared/kieu'

function dongBang<T>(o: T): T {
  if (o && typeof o === 'object') {
    Object.values(o).forEach(dongBang)
    Object.freeze(o)
  }
  return o
}

const nguoi = (id: string, so_lan: number, khung: number): Nguoi => ({
  id,
  so_lan,
  anh_dai_dien: `${id}.jpg`,
  canh_mau: [{ khung, anh: `${id}_c0.jpg` }],
  tham_chieu: { khung, vi_tri: 0 }
})

/** n1 100 lan, n2 60, n3 20, n4 10; goi y: n1~n4, n2~n3. Video 30 fps, 200 giay. */
export function quetMau(): QuetJson {
  return dongBang({
    phien_ban: 2,
    video: { duong_dan: '/v/bà nội.mp4', ma: 'abc', fps: 30, tong_khung: 6000 },
    nguoi: [
      nguoi('n1', 100, 4110),
      nguoi('n2', 60, 30),
      nguoi('n3', 20, 600),
      nguoi('n4', 10, 900)
    ],
    nguoi_it: { so_lan: 7 },
    goi_y_gop: [
      { a: 'n1', b: 'n4', khoang_cach: 0.387 },
      { a: 'n2', b: 'n3', khoang_cach: 0.4 }
    ]
  })
}

/** So do that cua 1_ok.mp4 (bé n1/n4/n7/n9, bà n2, chó n3/n8/n10, n5 phụ nữ, n6 mờ). */
export function quet1ok(them: Partial<QuetJson> = {}): QuetJson {
  const so: [string, number][] = [
    ['n1', 835],
    ['n2', 264],
    ['n3', 59],
    ['n4', 45],
    ['n5', 38],
    ['n6', 31],
    ['n7', 7],
    ['n8', 5],
    ['n9', 4],
    ['n10', 3]
  ]
  const cap = (
    a: string,
    b: string,
    khoang_cach: number
  ): { a: string; b: string; khoang_cach: number } => ({ a, b, khoang_cach })
  return dongBang({
    phien_ban: 3,
    video: { duong_dan: '/v/1_ok.mp4', ma: 'ok1', fps: 30, tong_khung: 9000 },
    nguoi: so.map(([id, n], i) => nguoi(id, n, 100 * (i + 1))),
    nguoi_it: { so_lan: 0 },
    goi_y_gop: [
      cap('n1', 'n4', 0.387),
      cap('n3', 'n10', 0.394),
      cap('n1', 'n7', 0.394),
      cap('n4', 'n9', 0.399),
      cap('n3', 'n8', 0.4),
      cap('n8', 'n9', 0.406),
      cap('n6', 'n8', 0.409)
    ],
    cung_khung: [
      ['n1', 'n2'],
      ['n1', 'n3'],
      ['n1', 'n6'],
      ['n1', 'n8'],
      ['n2', 'n4'],
      ['n2', 'n6'],
      ['n3', 'n6']
    ],
    ...them
  })
}

export { dongBang }
