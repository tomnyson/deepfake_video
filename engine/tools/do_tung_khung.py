"""
Do ket qua doi mat tung khung (spec muc 8).

Voi moi khung cua video ket qua, so tung mat voi:
  - mat goc cung vi tri (|dx| < 150px) o khung tuong ung cua video goc,
  - anh nguon cua tung nguoi.
Danh tinh that cua mat = mat mau goc (mau_goc) gan nhat voi mat goc cung vi tri.

  "con goc"  = do giong voi mat goc > 0.8 (mat chua bi doi)
  "doi nham" = do giong voi anh nguon cua NGUOI KHAC > 0.3

Chay nhu script: python engine/tools/do_tung_khung.py <ket_qua.mp4> <goc.mp4> <khung_bat_dau>
  <ten=anh_nguon> ... --mau <ten=khung:vi_tri> ...
"""

import os
import sys
from typing import Dict, List, Optional, Tuple

import cv2
import numpy

THU_MUC_TOOL = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
if THU_MUC_TOOL not in sys.path:
	sys.path.insert(0, THU_MUC_TOOL)

from engine import ff_ket_noi  # noqa: E402
from engine.tien_ich import doc_anh  # noqa: E402

LECH_X = 150
NGUONG_CON_GOC = 0.8
NGUONG_DOI_NHAM = 0.3
NGUONG_DANH_TINH = 0.45  # khoang cach (1-cos)/2 toi mat mau goc; xa hon = nguoi la


def _doc_cac_khung(video: str, bat_dau: int = 0, so_luong: Optional[int] = None) -> List[numpy.ndarray]:
	cap = cv2.VideoCapture(video)
	cap.set(cv2.CAP_PROP_POS_FRAMES, bat_dau)
	khung = []
	while so_luong is None or len(khung) < so_luong:
		ok, anh = cap.read()
		if not ok:
			break
		khung.append(anh)
	cap.release()
	return khung


def _embedding_nguon(anh: str) -> numpy.ndarray:
	im = doc_anh(anh)
	v = int(max(im.shape[:2]) * 0.25)
	im = cv2.copyMakeBorder(im, v, v, v, v, cv2.BORDER_CONSTANT, value = (128, 128, 128))
	return ff_ket_noi.doc_mat(im, 0)[0].embedding


def _danh_tinh(embedding: numpy.ndarray, mau: Dict[str, numpy.ndarray]) -> Optional[str]:
	ten, kc = min(((t, (1 - float(e.dot(embedding))) / 2) for t, e in mau.items()), key = lambda c: c[1])
	return ten if kc < NGUONG_DANH_TINH else None


def do_ket_qua(kq: str, goc: str, khung_bat_dau: int, nguon: Dict[str, str], mau_goc: Dict[str, Tuple[int, int]]) -> dict:
	ff_ket_noi.khoi_tao()
	src = { ten: _embedding_nguon(anh) for ten, anh in nguon.items() }
	mau = { ten: ff_ket_noi.doc_mat(_doc_cac_khung(goc, khung, 1)[0], khung)[vi_tri].embedding
		for ten, (khung, vi_tri) in mau_goc.items() }
	khung_kq = _doc_cac_khung(kq)
	khung_goc = _doc_cac_khung(goc, khung_bat_dau, len(khung_kq))
	con_goc = { ten: 0 for ten in nguon }
	doi_nham, chi_tiet = 0, []
	for i, (a, b) in enumerate(zip(khung_kq, khung_goc)):
		mat_goc = ff_ket_noi.doc_mat(b, i)
		for m in ff_ket_noi.doc_mat(a, i):
			cung_cho = [ g for g in mat_goc if abs(g.bbox[0] - m.bbox[0]) < LECH_X ]
			giong_goc = max((float(m.embedding.dot(g.embedding)) for g in cung_cho), default = 0.0)
			ai = _danh_tinh(cung_cho[0].embedding, mau) if cung_cho else None
			giong_nguon = { t: float(m.embedding.dot(e)) for t, e in src.items() }
			if ai in con_goc and giong_goc > NGUONG_CON_GOC:
				con_goc[ai] += 1
			# khong thay mat goc cung cho -> khong biet danh tinh -> khong ket luan doi nham
			nham = bool(cung_cho) and any(g > NGUONG_DOI_NHAM for t, g in giong_nguon.items() if t != ai)
			doi_nham += int(nham)
			chi_tiet.append({ 'khung': i, 'x': int(m.bbox[0]), 'ai': ai, 'giong_goc': round(giong_goc, 2),
				'giong_nguon': { t: round(g, 2) for t, g in giong_nguon.items() }, 'nham': nham })
	return { 'so_khung': len(khung_kq), 'mat_con_goc': con_goc, 'doi_nham': doi_nham, 'chi_tiet': chi_tiet }


if __name__ == '__main__':
	import json
	args = sys.argv[1:]
	chia = args.index('--mau')
	kq_video, goc_video, bat_dau = args[0], args[1], int(args[2])
	nguon_cli = dict(a.split('=', 1) for a in args[3:chia])
	mau_cli = { t: tuple(int(x) for x in v.split(':')) for t, v in (a.split('=', 1) for a in args[chia + 1:]) }
	ket_qua = do_ket_qua(os.path.abspath(kq_video), os.path.abspath(goc_video), bat_dau,
		{ t: os.path.abspath(p) for t, p in nguon_cli.items() }, mau_cli)
	print(json.dumps({ k: v for k, v in ket_qua.items() if k != 'chi_tiet' }, ensure_ascii = False))
