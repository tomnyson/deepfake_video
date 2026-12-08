"""Quet video: tim moi khuon mat, gom thanh tung nguoi, luu quet.json + anh dai dien."""

import json
import math
import os
from typing import Callable, Dict, List, Optional, Sequence

import cv2
import numpy

from engine.giao_thuc import KHONG_THAY_MAT_NGUON, LoiEngine, NHIEU_MAT_NGUON, VIDEO_KHONG_DOC_DUOC
from engine.gom_nguoi import MatPhatHien, cap_cung_khung, chon_canh_mau, chon_dai_dien, chon_exemplars, goi_y_gop, gom_nhom
from engine.tien_ich import doc_anh, ghi_anh, lay_fps, ma_video

PHIEN_BAN = 3  # 2: them goi_y_gop; 3: them cung_khung
TEN_FILE = 'quet.json'
TOI_DA_GOM = 6000  # qua so nay thi gom tren mau con roi gan phan con lai
CANH_ANH = 256
NOI_RONG = 0.6
SO_LAN_BAO_TIEN_DO = 100

DocMat = Callable[[numpy.ndarray, int], List[MatPhatHien]]


def _doc_mat_mac_dinh() -> DocMat:
	from engine import ff_ket_noi
	return ff_ket_noi.doc_mat


def _doc_cache(duong_dan: str, ma: str, buoc: int, nguong: float, toi_thieu: int) -> Optional[dict]:
	if not os.path.isfile(duong_dan):
		return None
	try:
		with open(duong_dan, encoding = 'utf-8') as f:
			cu = json.load(f)
	except (OSError, ValueError):
		return None
	khop = (cu.get('phien_ban') == PHIEN_BAN and cu.get('video', {}).get('ma') == ma
		and cu.get('buoc') == buoc and cu.get('nguong') == nguong and cu.get('toi_thieu') == toi_thieu)
	return cu if khop else None


def _quet_khung(video: str, buoc: int, doc_mat: DocMat, bao_tien_do) -> tuple:
	cap = cv2.VideoCapture(video)
	if not cap.isOpened():
		raise LoiEngine(VIDEO_KHONG_DOC_DUOC, 'Khong mo duoc video: ' + video)
	tong_khung = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
	tong_mau = max(1, math.ceil(tong_khung / buoc))
	moi_lan = max(1, tong_mau // SO_LAN_BAO_TIEN_DO)
	mat: List[MatPhatHien] = []
	so_khung = 0
	xong = 0
	try:
		while True:
			ok, khung = cap.read()
			if not ok:
				break
			if so_khung % buoc == 0:
				mat.extend(doc_mat(khung, so_khung))
				xong += 1
				if xong % moi_lan == 0 or xong == tong_mau:
					bao_tien_do(xong, tong_mau)
			so_khung += 1
	finally:
		cap.release()
	if xong != tong_mau:
		bao_tien_do(xong, xong)
	return mat, so_khung


def _gom(embeddings: numpy.ndarray, nguong: float) -> List[List[int]]:
	if len(embeddings) <= TOI_DA_GOM:
		return gom_nhom(embeddings, nguong)
	mau = numpy.linspace(0, len(embeddings) - 1, TOI_DA_GOM).round().astype(int)
	nhom_mau = gom_nhom(embeddings[mau], nguong)
	nhan_mau = numpy.empty(len(mau), dtype = int)
	for ma, ds in enumerate(nhom_mau):
		nhan_mau[ds] = ma
	nhom: Dict[int, List[int]] = {}
	for dau in range(0, len(embeddings), 2048):
		do = embeddings[dau:dau + 2048] @ embeddings[mau].T
		for i, gan in enumerate(numpy.argmax(do, axis = 1)):
			nhom.setdefault(int(nhan_mau[gan]), []).append(dau + i)
	return sorted(nhom.values(), key = lambda ds: (-len(ds), ds[0]))


def _cat_mat(khung: numpy.ndarray, bbox: Sequence[float]) -> numpy.ndarray:
	cao, rong = khung.shape[:2]
	x1, y1, x2, y2 = bbox
	them_x, them_y = (x2 - x1) * NOI_RONG / 2, (y2 - y1) * NOI_RONG / 2
	x1, y1 = max(0, int(x1 - them_x)), max(0, int(y1 - them_y))
	x2, y2 = min(rong, int(x2 + them_x)), min(cao, int(y2 + them_y))
	anh = khung[y1:max(y2, y1 + 1), x1:max(x2, x1 + 1)]
	ti_le = CANH_ANH / max(anh.shape[:2])
	if ti_le < 1:
		anh = cv2.resize(anh, (max(1, int(anh.shape[1] * ti_le)), max(1, int(anh.shape[0] * ti_le))), interpolation = cv2.INTER_AREA)
	return anh


def _ghi_anh_mat(video: str, can_cat: Dict[str, MatPhatHien], thu_muc: str) -> None:
	"""can_cat: ten file -> mat. Doc lai dung cac khung can thiet."""
	theo_khung: Dict[int, List[tuple]] = {}
	for ten, mat in can_cat.items():
		theo_khung.setdefault(mat.khung, []).append((ten, mat))
	cap = cv2.VideoCapture(video)
	try:
		for so_khung in sorted(theo_khung):
			cap.set(cv2.CAP_PROP_POS_FRAMES, so_khung)
			ok, khung = cap.read()
			if not ok:
				continue
			for ten, mat in theo_khung[so_khung]:
				ghi_anh(os.path.join(thu_muc, ten), _cat_mat(khung, mat.bbox))
	finally:
		cap.release()


def _mo_ta_nguoi(ma: str, mat: List[MatPhatHien], E: numpy.ndarray, can_cat: Dict[str, MatPhatHien]) -> dict:
	dai_dien = chon_dai_dien(mat)
	ex = chon_exemplars(E, bat_dau = dai_dien)
	canh = chon_canh_mau([ m.khung for m in mat ])
	can_cat[ma + '.jpg'] = mat[dai_dien]
	for k, i in enumerate(canh):
		can_cat['%s_c%d.jpg' % (ma, k)] = mat[i]
	return {
		'id': ma,
		'so_lan': len(mat),
		'anh_dai_dien': ma + '.jpg',
		'canh_mau': [ { 'khung': mat[i].khung, 'anh': '%s_c%d.jpg' % (ma, k) } for k, i in enumerate(canh) ],
		'tham_chieu': { 'khung': mat[dai_dien].khung, 'vi_tri': mat[dai_dien].vi_tri },
		'exemplars': E[ex].round(6).tolist(),
	}


def quet_video(video: str, thu_muc: str, buoc: int = 5, nguong: float = 0.38, toi_thieu: int = 3,
	doc_mat: Optional[DocMat] = None, bao_tien_do: Callable[[int, int], None] = lambda xong, tong: None) -> dict:
	if not os.path.isfile(video):
		raise LoiEngine(VIDEO_KHONG_DOC_DUOC, 'Khong thay video: ' + video)
	os.makedirs(thu_muc, exist_ok = True)
	file_quet = os.path.join(thu_muc, TEN_FILE)
	ma = ma_video(video)
	cu = _doc_cache(file_quet, ma, buoc, nguong, toi_thieu)
	if cu is not None:
		return cu

	fps = lay_fps(video)
	mat, tong_khung = _quet_khung(video, buoc, doc_mat or _doc_mat_mac_dinh(), bao_tien_do)
	E = numpy.array([ m.embedding for m in mat ], dtype = numpy.float64) if mat else numpy.zeros((0, 512))
	nhom = _gom(E, nguong) if len(mat) else []

	nguoi, it, can_cat, nhom_nguoi = [], [], {}, []
	for ds in nhom:
		if len(ds) < toi_thieu:
			it.extend(ds)
			continue
		nhom_nguoi.append(ds)
		nguoi.append(_mo_ta_nguoi('n%d' % (len(nguoi) + 1), [ mat[i] for i in ds ], E[ds], can_cat))
	ex_it = E[it][chon_exemplars(E[it], bat_dau = 0)].round(6).tolist() if it else []
	_ghi_anh_mat(video, can_cat, thu_muc)

	kq = {
		'phien_ban': PHIEN_BAN,
		'video': { 'duong_dan': os.path.abspath(video), 'ma': ma, 'fps': fps, 'tong_khung': tong_khung },
		'buoc': buoc, 'nguong': nguong, 'toi_thieu': toi_thieu,
		'nguoi': nguoi,
		'nguoi_it': { 'so_lan': len(it), 'exemplars': ex_it },
		'goi_y_gop': [ { 'a': nguoi[i]['id'], 'b': nguoi[j]['id'], 'khoang_cach': round(kc, 3) }
			for i, j, kc in goi_y_gop(E, nhom_nguoi, [ m.khung for m in mat ]) ],
		'cung_khung': [ [ nguoi[i]['id'], nguoi[j]['id'] ] for i, j in cap_cung_khung(nhom_nguoi, [ m.khung for m in mat ]) ],
	}
	tam = file_quet + '.dang_ghi'
	with open(tam, 'w', encoding = 'utf-8') as f:
		json.dump(kq, f, ensure_ascii = False)
	os.replace(tam, file_quet)
	return kq


def kiem_anh(duong_dan: str, doc_mat: Optional[DocMat] = None) -> dict:
	"""Anh nguon phai co dung 1 khuon mat. Them vien xam 25% nhu doi_mat.them_vien (anh can mat)."""
	anh = doc_anh(duong_dan)
	if anh is None:
		raise LoiEngine(KHONG_THAY_MAT_NGUON, 'Khong doc duoc anh: ' + duong_dan)
	vien = int(max(anh.shape[:2]) * 0.25)
	anh = cv2.copyMakeBorder(anh, vien, vien, vien, vien, cv2.BORDER_CONSTANT, value = (128, 128, 128))
	so_mat = len((doc_mat or _doc_mat_mac_dinh())(anh, 0))
	if so_mat == 0:
		raise LoiEngine(KHONG_THAY_MAT_NGUON, 'Khong tim thay khuon mat trong anh: ' + duong_dan)
	if so_mat > 1:
		raise LoiEngine(NHIEU_MAT_NGUON, 'Anh co %d khuon mat, can dung 1: %s' % (so_mat, duong_dan))
	return { 'so_mat': 1 }
