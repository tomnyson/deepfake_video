"""Tao embedding tong hop cho test (khong can FaceFusion)."""

import numpy


def tam_ngau_nhien(so_luong: int, rng: numpy.random.Generator, chieu: int = 512) -> numpy.ndarray:
	"""Cac vector don vi gan truc giao (khoang cach (1-cos)/2 ~ 0.5)."""
	tam = rng.normal(size = (so_luong, chieu))
	return tam / numpy.linalg.norm(tam, axis = 1, keepdims = True)


def tao_nhom(tam: numpy.ndarray, n: int, nhieu: float, rng: numpy.random.Generator) -> numpy.ndarray:
	"""n vector don vi quanh tam; nhieu=0.04 -> khoang cach (1-cos)/2 toi tam ~0.1-0.3."""
	diem = tam + rng.normal(scale = nhieu, size = (n, tam.shape[0]))
	return diem / numpy.linalg.norm(diem, axis = 1, keepdims = True)


def vector_cach(goc: numpy.ndarray, khoang_cach: float, rng: numpy.random.Generator) -> numpy.ndarray:
	"""Vector don vi co (1-cos)/2 == khoang_cach so voi goc."""
	cos = 1 - 2 * khoang_cach
	truc = rng.normal(size = goc.shape)
	truc -= truc.dot(goc) * goc
	truc /= numpy.linalg.norm(truc)
	return cos * goc + numpy.sqrt(max(0.0, 1 - cos * cos)) * truc


def khoang_cach(a: numpy.ndarray, b: numpy.ndarray) -> float:
	return float((1 - a.dot(b)) / 2)
