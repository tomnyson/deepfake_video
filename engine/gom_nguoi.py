"""Gom cac khuon mat phat hien duoc thanh tung nguoi (thuan numpy/scipy, khong can FaceFusion).

Khoang cach mat dung thang cua FaceFusion: (1 - cos) / 2.
"""

import math
from dataclasses import dataclass
from typing import List, Sequence, Tuple

import numpy
from scipy.cluster.hierarchy import fcluster, linkage


@dataclass(frozen = True)
class MatPhatHien:
	khung: int
	vi_tri: int  # thu tu trai -> phai trong khung (giong --face-selector-order left-right)
	bbox: Tuple[float, float, float, float]
	diem: float  # score_set['detector']
	# 0 = chinh dien. Tu landmark 5 diem [mat trai, mat phai, mui, mieng trai, mieng phai]:
	# abs(x_mui - (x_mat_trai + x_mat_phai) / 2) / max(khoang_cach_2_mat, 1)
	do_nghieng: float
	embedding: numpy.ndarray  # embedding_norm, shape (512,)


def gom_nhom(embeddings: numpy.ndarray, nguong: float = 0.38) -> List[List[int]]:
	"""Chi so cac mat theo tung nhom, nhom lon truoc."""
	so_mat = len(embeddings)
	if so_mat == 0:
		return []
	if so_mat == 1:
		return [ [ 0 ] ]
	# metric 'cosine' cua scipy = 1 - cos = 2 * khoang cach FaceFusion
	cay = linkage(embeddings, method = 'average', metric = 'cosine')
	nhan = fcluster(cay, t = 2 * nguong, criterion = 'distance')
	nhom = {}
	for chi_so, ma_nhom in enumerate(nhan):
		nhom.setdefault(int(ma_nhom), []).append(chi_so)
	return sorted(nhom.values(), key = lambda ds: (-len(ds), ds[0]))


def diem_dai_dien(mat: MatPhatHien) -> float:
	x1, y1, x2, y2 = mat.bbox
	dien_tich = max(0.0, x2 - x1) * max(0.0, y2 - y1)
	return mat.diem * (1 - min(mat.do_nghieng, 1.0)) * math.sqrt(dien_tich)


def chon_dai_dien(mat: Sequence[MatPhatHien]) -> int:
	return max(range(len(mat)), key = lambda i: diem_dai_dien(mat[i]))


def chon_exemplars(embeddings: numpy.ndarray, bat_dau: int, toi_da: int = 20) -> List[int]:
	"""Farthest-point sampling: cac mat mau khac nhau nhat (nhieu goc mat) trong 1 nguoi."""
	so_mat = len(embeddings)
	chon = [ bat_dau ]
	gan_nhat = (1 - embeddings @ embeddings[bat_dau]) / 2
	while len(chon) < min(toi_da, so_mat):
		tiep = int(numpy.argmax(gan_nhat))
		chon.append(tiep)
		gan_nhat = numpy.minimum(gan_nhat, (1 - embeddings @ embeddings[tiep]) / 2)
		gan_nhat[chon] = -1.0
	return chon


def chon_canh_mau(khung: Sequence[int], toi_da: int = 6) -> List[int]:
	"""Chi so cac mat rai deu theo thoi gian (khung tang dan)."""
	thu_tu = sorted(range(len(khung)), key = lambda i: khung[i])
	so_luong = min(toi_da, len(thu_tu))
	if so_luong == 0:
		return []
	vi_tri = numpy.linspace(0, len(thu_tu) - 1, so_luong).round().astype(int)
	return [ thu_tu[i] for i in dict.fromkeys(vi_tri.tolist()) ]


GOI_Y_GOP = 0.41  # cung 1 nguoi khac goc mat do duoc ~0.39; nguoi khac nhau ~0.44-0.48
TOI_DA_MAU_GOP = 400  # moi nhom lay toi da bay nhieu mat de tinh khoang cach trung binh


def cap_cung_khung(nhom: List[List[int]], khung: Sequence[int]) -> List[Tuple[int, int]]:
	"""Cap nhom (i < j) tung co mat trong cung 1 khung: chac chan la hai nguoi khac nhau."""
	cac_khung = [ { khung[i] for i in ds } for ds in nhom ]
	return [ (i, j) for i in range(len(nhom)) for j in range(i + 1, len(nhom)) if cac_khung[i] & cac_khung[j] ]


def goi_y_gop(E: numpy.ndarray, nhom: List[List[int]], khung: Sequence[int],
	can: float = GOI_Y_GOP) -> List[Tuple[int, int, float]]:
	"""
	Cap nhom (i, j, khoang cach trung binh) co the la cung 1 nguoi bi tach theo goc mat:
	khoang cach trung binh < can VA khong bao gio xuat hien cung khung. Chi goi y, khong tu gop
	(gop nham -> doi nham mat, te hon de sot). Gan nhau truoc.
	"""
	mau = [ numpy.asarray(ds)[numpy.linspace(0, len(ds) - 1, min(len(ds), TOI_DA_MAU_GOP)).round().astype(int)]
		for ds in nhom ]
	cung_khung = set(cap_cung_khung(nhom, khung))
	goi_y = []
	for i in range(len(nhom)):
		for j in range(i + 1, len(nhom)):
			if (i, j) in cung_khung:
				continue
			kc = float(((1 - E[mau[i]] @ E[mau[j]].T) / 2).mean())
			if kc < can:
				goi_y.append((i, j, kc))
	return sorted(goi_y, key = lambda c: c[2])
