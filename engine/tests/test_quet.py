import json
import os
import subprocess

import numpy
import pytest

from engine.giao_thuc import KHONG_THAY_MAT_NGUON, LoiEngine, NHIEU_MAT_NGUON
from engine.gom_nguoi import MatPhatHien
from engine.quet import kiem_anh, quet_video
from engine.tests.du_lieu_gia import tam_ngau_nhien, tao_nhom
from engine.tien_ich import ghi_anh


@pytest.fixture(scope = 'module')
def video_gia(tmp_path_factory):
	"""2 giay, 30fps, 320x240 -> 60 khung."""
	duong_dan = tmp_path_factory.mktemp('video') / 'gia.mp4'
	subprocess.run([ 'ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=30',
		'-t', '2', '-pix_fmt', 'yuv420p', str(duong_dan) ], check = True)
	return str(duong_dan)


class DocMatGia:
	"""Moi khung lay mau: nguoi A, B; nguoi C chi o 2 khung dau tien duoc goi."""

	def __init__(self, co_c = True, rong = False):
		rng = numpy.random.default_rng(7)
		tam = tam_ngau_nhien(3, rng)
		self.mau = [ tao_nhom(t, 100, 0.04, rng) for t in tam ]
		self.goi = []
		self.co_c = co_c
		self.rong = rong

	def __call__(self, anh, so_khung):
		self.goi.append(so_khung)
		if self.rong:
			return []
		lan = len(self.goi) - 1
		mat = [
			MatPhatHien(so_khung, 0, (20.0, 20.0, 80.0, 90.0), 0.9, 0.1, self.mau[0][lan]),
			MatPhatHien(so_khung, 1, (200.0, 20.0, 260.0, 90.0), 0.8, 0.3, self.mau[1][lan]),
		]
		if self.co_c and lan < 2:
			mat.append(MatPhatHien(so_khung, 2, (120.0, 120.0, 160.0, 170.0), 0.7, 0.2, self.mau[2][lan]))
		return mat


def test_quet_khong_co_mat(video_gia, tmp_path):
	kq = quet_video(video_gia, str(tmp_path), doc_mat = DocMatGia(rong = True))
	assert kq['nguoi'] == [] and kq['nguoi_it']['so_lan'] == 0
	assert os.path.isfile(tmp_path / 'quet.json')


def test_quet_gom_va_nhom_it(video_gia, tmp_path):
	kq = quet_video(video_gia, str(tmp_path), doc_mat = DocMatGia())
	assert [ n['id'] for n in kq['nguoi'] ] == [ 'n1', 'n2' ]
	assert kq['nguoi_it']['so_lan'] == 2
	assert kq['nguoi'][0]['so_lan'] >= kq['nguoi'][1]['so_lan']
	for nguoi in kq['nguoi']:
		assert 1 <= len(nguoi['exemplars']) <= 20 and len(nguoi['exemplars'][0]) == 512
		assert 3 <= len(nguoi['canh_mau']) <= 6
		assert os.path.isfile(tmp_path / nguoi['anh_dai_dien'])
		assert all(os.path.isfile(tmp_path / c['anh']) for c in nguoi['canh_mau'])
		assert set(nguoi['tham_chieu']) == { 'khung', 'vi_tri' }
	assert kq['video']['fps'] == pytest.approx(30.0) and kq['video']['tong_khung'] == 60
	assert kq['phien_ban'] == 3 and kq['goi_y_gop'] == []  # A, B luon cung khung -> khong goi y
	assert kq['cung_khung'] == [ [ 'n1', 'n2' ] ]
	assert json.loads((tmp_path / 'quet.json').read_text(encoding = 'utf-8')) == kq


def test_quet_lay_mau_dung_buoc(video_gia, tmp_path):
	doc = DocMatGia()
	quet_video(video_gia, str(tmp_path), buoc = 5, doc_mat = doc)
	assert doc.goi == list(range(0, 60, 5))


def test_quet_dung_cache(video_gia, tmp_path):
	quet_video(video_gia, str(tmp_path), doc_mat = DocMatGia())
	lan_hai = DocMatGia()
	quet_video(video_gia, str(tmp_path), doc_mat = lan_hai)
	assert lan_hai.goi == []
	doi_nguong = DocMatGia()
	quet_video(video_gia, str(tmp_path), nguong = 0.3, doc_mat = doi_nguong)
	assert doi_nguong.goi != []


def test_bao_tien_do(video_gia, tmp_path):
	goi = []
	quet_video(video_gia, str(tmp_path), doc_mat = DocMatGia(), bao_tien_do = lambda xong, tong: goi.append((xong, tong)))
	assert goi and all(tong == 12 for _, tong in goi)
	assert goi[-1] == (12, 12)


@pytest.mark.parametrize('so_mat, ma', [ (0, KHONG_THAY_MAT_NGUON), (2, NHIEU_MAT_NGUON) ])
def test_kiem_anh_0_va_2_mat(tmp_path, so_mat, ma):
	anh = tmp_path / 'ảnh nguồn' / 'bà.png'
	anh.parent.mkdir()
	ghi_anh(str(anh), numpy.zeros((40, 40, 3), numpy.uint8))
	nhan = []
	doc = lambda img, khung: nhan.append(img.shape) or [ None ] * so_mat
	with pytest.raises(LoiEngine) as loi:
		kiem_anh(str(anh), doc_mat = doc)
	assert loi.value.ma == ma
	assert nhan == [ (60, 60, 3) ]  # da them vien 25% moi canh


def test_kiem_anh_mot_mat(tmp_path):
	anh = tmp_path / 'a.png'
	ghi_anh(str(anh), numpy.zeros((40, 40, 3), numpy.uint8))
	assert kiem_anh(str(anh), doc_mat = lambda img, khung: [ None ]) == { 'so_mat': 1 }


@pytest.mark.tich_hop
def test_quet_that_clip_135(duong_dan_video_test, tmp_path):
	from engine import ff_ket_noi
	clip = tmp_path / 'clip.mp4'
	subprocess.run([ 'ffmpeg', '-v', 'error', '-y', '-ss', '135', '-t', '3', '-i', duong_dan_video_test, '-an',
		'-c:v', 'libx264', '-crf', '16', str(clip) ], check = True)
	ff_ket_noi.khoi_tao()
	kq = quet_video(str(clip), str(tmp_path / 'quet'), buoc = 1)
	assert len([ n for n in kq['nguoi'] if n['so_lan'] >= 20 ]) == 2


@pytest.mark.tich_hop
def test_kiem_anh_that(thu_muc_anh_test):
	from engine import ff_ket_noi
	ff_ket_noi.khoi_tao()
	assert kiem_anh(os.path.join(thu_muc_anh_test, 'con.png'))['so_mat'] == 1
