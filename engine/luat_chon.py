"""Luat "nguoi giong nhat": mot khuon mat chi duoc doi cho nhan vat ma no giong nhat.

nhom: moi nhom (ke ca nhom khong duoc gan va nhom nguoi it '_it') -> mang exemplars (k, 512).
"""

from typing import Mapping, Tuple

import numpy

# Chenh lech nho hon muc nay coi nhu hoa -> khong doi (tranh doi qua lai giua 2 nguoi)
SAI_SO_HOA = 1e-6


def khoang_cach_toi_nguoi(embedding: numpy.ndarray, exemplars: numpy.ndarray) -> float:
	return float(numpy.min((1 - exemplars @ embedding) / 2))


def nguoi_gan_nhat(embedding: numpy.ndarray, nhom: Mapping[str, numpy.ndarray]) -> Tuple[str, float]:
	return min(((ma, khoang_cach_toi_nguoi(embedding, ex)) for ma, ex in nhom.items()), key = lambda cap: cap[1])


def duoc_doi(embedding: numpy.ndarray, luot: str, nhom: Mapping[str, numpy.ndarray], do_giong: float) -> bool:
	if luot not in nhom:
		return False
	cua_luot = khoang_cach_toi_nguoi(embedding, nhom[luot])
	if cua_luot >= do_giong:
		return False
	nguoi_khac = [ khoang_cach_toi_nguoi(embedding, ex) for ma, ex in nhom.items() if ma != luot ]
	return all(cua_luot < kc - SAI_SO_HOA for kc in nguoi_khac)
