#!/usr/bin/env python3
"""
Chay FaceFusion (thay cho facefusion.py) voi luat chon mat "doc quyen":

Mac dinh moi luot doi mat chi so khuon mat voi 1 nhan vat va 1 nguong do_giong.
Mat nghieng / cui thuong co do giong dao dong quanh nguong -> khung doi, khung khong
-> mat bi chop/giat. Nang nguong thi lai doi nham nguoi khac (mat mau cac nhan vat
chi cach nhau ~0.44).

Luat o day: mot khuon mat chi duoc doi khi nhan vat cua luot nay la nguoi GIONG NHAT
trong tat ca nhan vat. Nho vay nguong do_giong co the de rong (~0.42) ma khong doi nham.

Mat mau cua tat ca nhan vat duoc lay tu video GOC (truoc moi luot doi), truyen qua
bien moi truong DOIMAT_MAT_MAU = {"video": ..., "mau": [[so_khung, vi_tri], ...], "luot": i}.

Chay voi cwd = thu muc facefusion.
"""

import json
import os
import sys
import threading

os.environ['OMP_NUM_THREADS'] = '1'
sys.path.insert(0, os.getcwd())

import cv2  # noqa: E402

from facefusion import conda, core, face_selector  # noqa: E402
from facefusion.face_creator import get_one_face, get_static_faces  # noqa: E402

CAU_HINH_MAU = json.loads(os.environ.get('DOIMAT_MAT_MAU') or 'null')
_khoa = threading.Lock()
_mat_mau = {}
_dem = { 'giu': 0, 'bo': 0 }
_find_match_faces_goc = face_selector.find_match_faces


def doc_khung(video, so_khung):
	cap = cv2.VideoCapture(video)
	cap.set(cv2.CAP_PROP_POS_FRAMES, so_khung)
	ok, khung = cap.read()
	cap.release()
	if not ok:
		raise RuntimeError('Khong doc duoc khung %d cua %s' % (so_khung, video))
	return khung


def lay_mat_mau():
	"""Mat mau cua moi nhan vat (tu video goc), tinh 1 lan, an toan khi nhieu luong."""
	with _khoa:
		if 'ds' not in _mat_mau:
			ds = []
			for so_khung, vi_tri in CAU_HINH_MAU['mau']:
				mat = face_selector.sort_and_filter_faces([], get_static_faces([ doc_khung(CAU_HINH_MAU['video'], so_khung) ]))
				ds.append(get_one_face(mat, vi_tri))
			_mat_mau['ds'] = ds
		return _mat_mau['ds']


def la_gan_nhat(mat, luot, ds_mau):
	mau_minh = ds_mau[luot]
	if mau_minh is None:
		return True
	kc_minh = face_selector.calculate_face_distance(mat, mau_minh)
	return all(kc_minh < face_selector.calculate_face_distance(mat, mau)
		for i, mau in enumerate(ds_mau) if i != luot and mau is not None)


def find_match_faces_doc_quyen(reference_faces, target_faces, face_distance):
	khop = _find_match_faces_goc(reference_faces, target_faces, face_distance)
	ds_mau = lay_mat_mau()
	giu = [ mat for mat in khop if la_gan_nhat(mat, CAU_HINH_MAU['luot'], ds_mau) ]
	with _khoa:
		_dem['giu'] += len(giu)
		_dem['bo'] += len(khop) - len(giu)
	return giu


if __name__ == '__main__':
	conda.setup()
	if CAU_HINH_MAU and len(CAU_HINH_MAU['mau']) > 1:
		face_selector.find_match_faces = find_match_faces_doc_quyen
	try:
		core.cli()
	finally:
		if CAU_HINH_MAU and len(CAU_HINH_MAU['mau']) > 1:
			print('[DOIMAT] luat doc quyen: giu %d mat, bo %d mat giong nhan vat khac hon' % (_dem['giu'], _dem['bo']))
