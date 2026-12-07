import numpy

from engine.gom_nguoi import MatPhatHien, chon_canh_mau, chon_dai_dien, chon_exemplars, gom_nhom
from engine.tests.du_lieu_gia import khoang_cach, tam_ngau_nhien, tao_nhom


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
