import numpy
import pytest

from engine.luat_chon import duoc_doi, khoang_cach_toi_nguoi, nguoi_gan_nhat
from engine.tests.du_lieu_gia import tam_ngau_nhien, vector_cach


@pytest.fixture
def rng():
	return numpy.random.default_rng(42)


def mat_cach(rng, n1, d1, n2, d2):
	"""Vector cach n1 dung d1; voi n2 thi dung d2 nho hai tam n1, n2 truc giao nhau."""
	cos1, cos2 = 1 - 2 * d1, 1 - 2 * d2
	con_lai = numpy.sqrt(max(0.0, 1 - cos1 * cos1 - cos2 * cos2))
	phu = rng.normal(size = n1.shape)
	for truc in (n1, n2):
		phu -= phu.dot(truc) * truc
	phu /= numpy.linalg.norm(phu)
	return cos1 * n1 + cos2 * n2 + con_lai * phu


def hai_tam(rng):
	a, b = tam_ngau_nhien(2, rng)
	b = b - b.dot(a) * a
	return a, b / numpy.linalg.norm(b)


def test_doi_khi_gan_minh_nhat(rng):
	a, b = hai_tam(rng)
	m = mat_cach(rng, a, 0.2, b, 0.45)
	assert duoc_doi(m, 'n1', { 'n1': a[None], 'n2': b[None] }, 0.4)


def test_khong_doi_khi_gan_nguoi_khac_hon(rng):
	a, b = hai_tam(rng)
	m = mat_cach(rng, a, 0.30, b, 0.25)
	assert not duoc_doi(m, 'n1', { 'n1': a[None], 'n2': b[None] }, 0.4)


def test_khong_doi_khi_qua_nguong(rng):
	a, b = hai_tam(rng)
	m = mat_cach(rng, a, 0.41, b, 0.49)
	assert not duoc_doi(m, 'n1', { 'n1': a[None], 'n2': b[None] }, 0.4)


def test_nguoi_la_gan_nhom_it(rng):
	a, b = hai_tam(rng)
	m = mat_cach(rng, a, 0.35, b, 0.1)
	nhom = { 'n1': a[None], '_it': b[None] }
	assert not duoc_doi(m, 'n1', nhom, 0.4)
	assert nguoi_gan_nhat(m, nhom)[0] == '_it'


def test_nhieu_exemplars_lay_min(rng):
	a = tam_ngau_nhien(1, rng)[0]
	xa, gan = vector_cach(a, 0.5, rng), vector_cach(a, 0.1, rng)
	assert khoang_cach_toi_nguoi(a, numpy.vstack([ xa, gan ])) == pytest.approx(0.1, abs = 1e-6)


def test_hoa_khong_doi(rng):
	a, b = hai_tam(rng)
	m = mat_cach(rng, a, 0.2, b, 0.2)
	assert not duoc_doi(m, 'n1', { 'n1': a[None], 'n2': b[None] }, 0.4)
