import numpy
import pytest

from engine.gom_nguoi import MatPhatHien, cap_cung_khung, chon_canh_mau, chon_dai_dien, chon_exemplars, gom_nhom
from engine.tests.du_lieu_gia import khoang_cach, tam_ngau_nhien, tao_nhom, vector_cach


def ba_nguoi(rng, so_moi_nguoi = 40):
	tam = tam_ngau_nhien(3, rng)
	nhom = [ tao_nhom(t, so_moi_nguoi, 0.04, rng) for t in tam ]
	return tam, numpy.vstack(nhom), numpy.repeat(numpy.arange(3), so_moi_nguoi)


def test_du_lieu_gia_dung_khoang_cach():
	rng = numpy.random.default_rng(0)
	tam, E, nhan = ba_nguoi(rng)
	trong = [ khoang_cach(E[i], tam[nhan[i]]) for i in range(len(E)) ]
	assert 0.05 < numpy.median(trong) < 0.35
	assert khoang_cach(tam[0], tam[1]) > 0.45


def test_tach_ba_nguoi():
	rng = numpy.random.default_rng(1)
	_, E, nhan = ba_nguoi(rng)
	nhom = gom_nhom(E)
	assert len(nhom) == 3
	for ds in nhom:
		assert len(set(nhan[ds])) == 1


def test_ngoai_le_thanh_nhom_rieng():
	rng = numpy.random.default_rng(2)
	_, E, _ = ba_nguoi(rng)
	la = tao_nhom(tam_ngau_nhien(1, rng)[0], 2, 0.04, rng)
	nhom = gom_nhom(numpy.vstack([ E, la ]))
	assert sorted(len(ds) for ds in nhom) == [ 2, 40, 40, 40 ]


def test_thu_tu_theo_kich_thuoc():
	rng = numpy.random.default_rng(3)
	tam = tam_ngau_nhien(2, rng)
	E = numpy.vstack([ tao_nhom(tam[0], 10, 0.04, rng), tao_nhom(tam[1], 50, 0.04, rng) ])
	assert [ len(ds) for ds in gom_nhom(E) ] == [ 50, 10 ]


def test_nguong_rong_gop_nguoi():
	rng = numpy.random.default_rng(4)
	_, E, _ = ba_nguoi(rng)
	assert len(gom_nhom(E, nguong = 0.6)) == 1


def test_gom_rong_va_mot_mat():
	assert gom_nhom(numpy.zeros((0, 512))) == []
	assert gom_nhom(tam_ngau_nhien(1, numpy.random.default_rng(5))) == [ [ 0 ] ]


def test_exemplars():
	rng = numpy.random.default_rng(6)
	E = tao_nhom(tam_ngau_nhien(1, rng)[0], 60, 0.04, rng)
	chon = chon_exemplars(E, bat_dau = 7)
	assert len(chon) == 20 and len(set(chon)) == 20 and chon[0] == 7
	assert sorted(chon_exemplars(E[:5], bat_dau = 0)) == [ 0, 1, 2, 3, 4 ]


def mat(do_nghieng, diem = 0.9, bbox = (0, 0, 100, 100)):
	return MatPhatHien(khung = 0, vi_tri = 0, bbox = bbox, diem = diem, do_nghieng = do_nghieng, embedding = numpy.zeros(512))


def test_dai_dien_uu_tien_chinh_dien():
	assert chon_dai_dien([ mat(0.8), mat(0.05) ]) == 1


def test_canh_mau_rai_deu():
	chon = chon_canh_mau(list(range(0, 1000, 10)))
	khung = [ list(range(0, 1000, 10))[i] for i in chon ]
	assert len(chon) == 6 and khung == sorted(khung)
	assert khung[0] < 100 and khung[-1] > 900
	assert len(chon_canh_mau([ 5, 9 ])) == 2


def test_goi_y_gop_cung_nguoi_khac_goc_mat():
	"""Cung 1 nguoi bi tach theo goc mat: gan nhau va khong bao gio cung khung -> goi y gop."""
	from engine.gom_nguoi import goi_y_gop
	rng = numpy.random.default_rng(11)
	a, xa = tam_ngau_nhien(2, rng)
	E = numpy.vstack([
		tao_nhom(a, 5, 0.01, rng),                          # 0: chinh dien
		tao_nhom(vector_cach(a, 0.3, rng), 5, 0.01, rng),   # 1: nghieng, khong chung khung voi 0
		tao_nhom(vector_cach(a, 0.3, rng), 5, 0.01, rng),   # 2: gan 0 nhung chung khung voi 0 va 1
		tao_nhom(xa, 5, 0.01, rng),                         # 3: nguoi khac
	])
	nhom = [ list(range(i * 5, i * 5 + 5)) for i in range(4) ]
	khung = [ 0, 1, 2, 3, 4, 10, 11, 12, 13, 14, 4, 10, 21, 22, 23, 30, 31, 32, 33, 34 ]
	goi_y = goi_y_gop(E, nhom, khung, can = 0.41)
	assert [ (a, b) for a, b, _ in goi_y ] == [ (0, 1) ]
	assert goi_y[0][2] == pytest.approx(0.3, abs = 0.03)


def test_goi_y_gop_it_nhom():
	from engine.gom_nguoi import goi_y_gop
	assert goi_y_gop(numpy.zeros((0, 512)), [], []) == []
	assert goi_y_gop(numpy.eye(512)[:3], [ [ 0, 1, 2 ] ], [ 0, 1, 2 ]) == []


def test_cap_cung_khung():
	"""Hai the tung co mat trong cung 1 khung -> chac chan khac nguoi (khong bao gio tu gop)."""
	assert cap_cung_khung([ [ 0, 1 ], [ 2 ], [ 3 ] ], [ 10, 20, 10, 30 ]) == [ (0, 1) ]
