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

export { dongBang }
