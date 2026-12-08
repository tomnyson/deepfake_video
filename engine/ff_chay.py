#!/usr/bin/env python3
"""
Chay FaceFusion (thay cho facefusion.py, cwd = thu muc facefusion) voi luat "nguoi giong nhat".

Bien moi truong DOIMAT_LUOT tro toi file JSON:
  {"luot": "n1", "do_giong": 0.4, "nhom": {"n1": [[...512...], ...], "n2": [...], "_it": [...]}}
face_selector.find_match_faces bi thay han: mat duoc doi khi va chi khi engine.luat_chon.duoc_doi(...)
(so voi exemplars cua moi nhom, lay tu video goc). reference_faces cua FaceFusion bi bo qua.
"""

import json
import os
import sys
import threading

os.environ['OMP_NUM_THREADS'] = '1'
THU_MUC_TOOL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for duong_dan in (os.getcwd(), THU_MUC_TOOL):
	if duong_dan not in sys.path:
		sys.path.insert(0, duong_dan)

import numpy  # noqa: E402

from engine.luat_chon import duoc_doi  # noqa: E402

_khoa = threading.Lock()
_dem = { 'giu': 0, 'bo': 0 }


def doc_luot(duong_dan: str) -> tuple:
	with open(duong_dan, encoding = 'utf-8') as f:
		du_lieu = json.load(f)
	nhom = { ma: numpy.asarray(ex, dtype = numpy.float64) for ma, ex in du_lieu['nhom'].items() if ex }
	return du_lieu['luot'], nhom, float(du_lieu['do_giong'])


def tao_find_match_faces(luot: str, nhom: dict, do_giong: float):
	def find_match_faces(reference_faces, target_faces, face_distance):
		giu = [ mat for mat in target_faces if duoc_doi(numpy.asarray(mat.embedding_norm), luot, nhom, do_giong) ]
		with _khoa:
			_dem['giu'] += len(giu)
			_dem['bo'] += len(target_faces) - len(giu)
		return giu
	return find_match_faces


class _ThamChieuGia:
	"""Thay mat tham chieu khi khung tham chieu khong co mat: luat cua ta khong dung tham chieu."""


def bo_qua_tham_chieu(get_one_face):
	"""FaceFusion chi goi find_match_faces neu co mat tham chieu -> luon tra mot doi tuong khac None."""
	def boc(faces, position = 0):
		return get_one_face(faces, position) or _ThamChieuGia()
	return boc


if __name__ == '__main__':
	from facefusion import conda, core, face_selector
	conda.setup()
	face_selector.find_match_faces = tao_find_match_faces(*doc_luot(os.environ['DOIMAT_LUOT']))
	face_selector.get_one_face = bo_qua_tham_chieu(face_selector.get_one_face)
	try:
		core.cli()
	finally:
		print('[DOIMAT] giu %d mat, bo %d mat' % (_dem['giu'], _dem['bo']), file = sys.stderr)
