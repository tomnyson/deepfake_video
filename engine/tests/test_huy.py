import io
import time

import pytest

from engine import huy


@pytest.fixture(autouse = True)
def xoa_co():
	huy.da_huy.clear()
	yield
	huy.da_huy.clear()


def _cho_bi_ngat(giay: float = 2.0) -> None:
	het = time.time() + giay
	while time.time() < het:
		time.sleep(0.01)
	raise AssertionError('khong bi ngat')


def test_dong_huy_goi_ham_da_dang_ky():
	goi = []
	bo = huy.dang_ky(lambda: goi.append(1))
	try:
		with pytest.raises(KeyboardInterrupt):
			huy.theo_doi(io.StringIO('huy\n'))
			_cho_bi_ngat()
	finally:
		bo()
	assert goi == [ 1 ]
	assert huy.da_huy.is_set()


def test_eof_cung_la_huy():
	with pytest.raises(KeyboardInterrupt):
		huy.theo_doi(io.StringIO(''))
		_cho_bi_ngat()
	assert huy.da_huy.is_set()


def test_huy_bo_dang_ky():
	goi = []
	bo = huy.dang_ky(lambda: goi.append(1))
	bo()
	with pytest.raises(KeyboardInterrupt):
		huy.yeu_cau_huy()
		_cho_bi_ngat()
	assert goi == []


def test_huy_hai_lan_khong_lam_gi_them():
	goi = []
	bo = huy.dang_ky(lambda: goi.append(1))
	try:
		with pytest.raises(KeyboardInterrupt):
			huy.yeu_cau_huy()
			_cho_bi_ngat()
		huy.yeu_cau_huy()
		time.sleep(0.1)
	finally:
		bo()
	assert goi == [ 1 ]
