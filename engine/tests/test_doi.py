import json
import os
import shutil
import subprocess
import tempfile

import numpy
import pytest

from engine import goi_ff
from engine.doi import chay_job
from engine.giao_thuc import FACEFUSION_LOI, KHONG_GHI_DUOC_KET_QUA, KHONG_THAY_MAT_NGUON, LoiEngine, THAM_SO_SAI
from engine.tests.du_lieu_gia import tam_ngau_nhien
from engine.tien_ich import ghi_anh


@pytest.fixture(scope = 'module')
def video_gia(tmp_path_factory):
	duong_dan = tmp_path_factory.mktemp('v') / 'goc.mp4'
	subprocess.run([ 'ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=160x120:rate=30', '-t', '2',
		'-pix_fmt', 'yuv420p', str(duong_dan) ], check = True)
	return str(duong_dan)


def nguoi(ma, so_lan, ex, khung):
	return { 'id': ma, 'so_lan': so_lan, 'anh_dai_dien': ma + '.jpg', 'canh_mau': [],
		'tham_chieu': { 'khung': khung, 'vi_tri': 0 }, 'exemplars': ex.tolist() }


@pytest.fixture
def job(tmp_path, video_gia):
	tam = tam_ngau_nhien(5, numpy.random.default_rng(3))
	quet = { 'phien_ban': 1, 'video': { 'duong_dan': video_gia, 'ma': 'x', 'fps': 30.0, 'tong_khung': 60 },
		'buoc': 5, 'nguong': 0.38, 'toi_thieu': 3,
		'nguoi': [ nguoi('n1', 50, tam[0:1], 10), nguoi('n2', 10, tam[1:2], 20), nguoi('n4', 5, tam[3:4], 30) ],
		'nguoi_it': { 'so_lan': 2, 'exemplars': tam[4:5].tolist() } }
	(tmp_path / 'quet.json').write_text(json.dumps(quet), encoding = 'utf-8')
	anh = tmp_path / 'ảnh'
	anh.mkdir()
	for ten in ('ba.png', 'con.png'):
		ghi_anh(str(anh / ten), numpy.full((40, 40, 3), 200, numpy.uint8))
	return { 'quet': str(tmp_path / 'quet.json'), 'video': video_gia, 'dau_ra': str(tmp_path / 'ra' / 'kq.mp4'),
		'gan': { 'n2': str(anh / 'con.png'), 'n1': str(anh / 'ba.png') }, 'thu': None,
		'lam_net_mat': True, 'do_giong': 0.4, 'do_giong_rieng': { 'n1': 0.45 }, 'chat_luong': 90, 'so_luong': 4,
		'gpu': 'cpu', 'theo_doi': 0.3, 'model': 'hyperswap_1a_256' }


class FaceFusionGia:
	"""Thay _chay_lenh: chep video dich sang output, ghi lai lenh + file DOIMAT_LUOT."""

	def __init__(self, ma_thoat = 0):
		self.lan = []
		self.ma_thoat = ma_thoat

	def __call__(self, lenh, cwd, env, file_log, khi_co_dong):
		with open(env['DOIMAT_LUOT'], encoding = 'utf-8') as f:
			luot = json.load(f)
		self.lan.append({ 'lenh': lenh, 'luot': luot })
		# Giong FaceFusion that: target va output phai cung duoi (match_target_and_output_extension)
		if os.path.splitext(gia_tri(lenh, '-t'))[1] != os.path.splitext(gia_tri(lenh, '-o'))[1]:
			return 1
		khi_co_dong('processing:  50%|=====     | 46/92 [00:01<00:01, 30frame/s]')
		if self.ma_thoat == 0:
			shutil.copy(lenh[lenh.index('-t') + 1], lenh[lenh.index('-o') + 1])
		return self.ma_thoat


def gia_tri(lenh, co):
	return lenh[lenh.index(co) + 1]


def test_doi_tham_so_sai(job):
	for gan in ({}, { 'n9': job['gan']['n1'] }):
		with pytest.raises(LoiEngine) as loi:
			chay_job({ **job, 'gan': gan }, lambda e: None, os.devnull)
		assert loi.value.ma == THAM_SO_SAI


def test_doi_anh_nguon_khong_co(job):
	with pytest.raises(LoiEngine) as loi:
		chay_job({ **job, 'gan': { 'n1': '/khong/co.png' } }, lambda e: None, os.devnull)
	assert loi.value.ma == KHONG_THAY_MAT_NGUON


def test_doi_loi_khong_de_file_do(job, monkeypatch):
	tao = []
	mkdtemp_goc = tempfile.mkdtemp
	monkeypatch.setattr(tempfile, 'mkdtemp', lambda *a, **k: tao.append(mkdtemp_goc(*a, **k)) or tao[-1])
	monkeypatch.setattr(goi_ff, '_chay_lenh', FaceFusionGia(ma_thoat = 1))
	with pytest.raises(LoiEngine) as loi:
		chay_job(job, lambda e: None, os.devnull)
	assert loi.value.ma == FACEFUSION_LOI
	thu_muc_ra = os.path.dirname(job['dau_ra'])
	assert not os.path.exists(job['dau_ra'])
	assert not [ f for f in os.listdir(thu_muc_ra) if 'dang_ghi' in f ]
	assert tao and not any(os.path.exists(t) for t in tao)


def test_doi_thu_tu_luot_va_lam_net(job, monkeypatch):
	ff = FaceFusionGia()
	monkeypatch.setattr(goi_ff, '_chay_lenh', ff)
	su_kien = []
	ra = chay_job(job, su_kien.append, os.devnull)
	assert ra == job['dau_ra'] and os.path.isfile(ra)
	assert [ l['luot']['luot'] for l in ff.lan ] == [ 'n1', 'n2' ]
	assert gia_tri(ff.lan[0]['lenh'], '--reference-face-distance') == '0.45'
	assert gia_tri(ff.lan[1]['lenh'], '--reference-face-distance') == '0.4'
	assert gia_tri(ff.lan[0]['lenh'], '--face-tracker-score') == '0.3'
	# cua so theo doi +-5 khung: noi duoc doan mat detector bo sot toi ~9 khung (bo chop)
	assert gia_tri(ff.lan[0]['lenh'], '--target-frame-amount') == '5'
	assert gia_tri(ff.lan[0]['lenh'], '--reference-frame-number') == '10'
	assert set(ff.lan[0]['luot']['nhom']) == { 'n1', 'n2', 'n4', '_it' }
	assert { 'buoc': 'doi', 'luot': 1, 'so_luot': 2, 'nguoi': 'n1', 'xong': 46, 'tong': 92 } in su_kien


def test_doi_gop_nguoi(job, monkeypatch):
	ff = FaceFusionGia()
	monkeypatch.setattr(goi_ff, '_chay_lenh', ff)
	chay_job({ **job, 'gan': { 'n2': job['gan']['n1'] }, 'gop': [ [ 'n2', 'n4' ] ] }, lambda e: None, os.devnull)
	nhom = ff.lan[0]['luot']['nhom']
	assert 'n4' not in nhom and len(nhom['n2']) == 2
	with pytest.raises(LoiEngine) as loi:
		chay_job({ **job, 'gan': { 'n4': job['gan']['n1'] }, 'gop': [ [ 'n2', 'n4' ] ] }, lambda e: None, os.devnull)
	assert loi.value.ma == THAM_SO_SAI


def test_doi_che_do_thu(job, monkeypatch):
	ff = FaceFusionGia()
	monkeypatch.setattr(goi_ff, '_chay_lenh', ff)
	ra = chay_job({ **job, 'thu': { 'tu': 0.5, 'dai': 1.0 } }, lambda e: None, os.devnull)
	assert ra.endswith('kq_thu_0s.mp4') and os.path.isfile(ra)
	assert [ gia_tri(l['lenh'], '--reference-frame-number') for l in ff.lan ] == [ '0', '1' ]
	so_khung = subprocess.run([ 'ffprobe', '-v', 'error', '-count_frames', '-select_streams', 'v:0',
		'-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', ra ], capture_output = True, text = True).stdout.strip()
	assert abs(int(so_khung) - 30) <= 1


def test_doi_lam_net_moi_luot(job, monkeypatch):
	"""face_enhancer cung qua luat chon -> moi luot chi lam net mat cua chinh no: phai bat o moi luot."""
	ff = FaceFusionGia()
	monkeypatch.setattr(goi_ff, '_chay_lenh', ff)
	chay_job(job, lambda e: None, os.devnull)
	assert all('face_enhancer' in l['lenh'] for l in ff.lan)


def test_doi_temp_facefusion_nam_trong_thu_muc_tam(job, monkeypatch):
	ff = FaceFusionGia()
	monkeypatch.setattr(goi_ff, '_chay_lenh', ff)
	chay_job(job, lambda e: None, os.devnull)
	for l in ff.lan:
		assert os.path.basename(gia_tri(l['lenh'], '--temp-path')).startswith('doimat_')


def test_doi_doi_ten_loi_giu_ket_qua(job, monkeypatch):
	monkeypatch.setattr(goi_ff, '_chay_lenh', FaceFusionGia())
	def doi_ten_loi(a, b):
		raise PermissionError('file dang mo')
	monkeypatch.setattr(os, 'replace', doi_ten_loi)
	with pytest.raises(LoiEngine) as loi:
		chay_job(job, lambda e: None, os.devnull)
	assert loi.value.ma == KHONG_GHI_DUOC_KET_QUA
	giu = os.path.splitext(job['dau_ra'])[0] + '.dang_ghi.mp4'
	assert giu in loi.value.thong_bao and os.path.isfile(giu)


def test_doi_khong_ghi_de_video_goc(job, monkeypatch):
	monkeypatch.setattr(goi_ff, '_chay_lenh', FaceFusionGia())
	kich_thuoc = os.path.getsize(job['video'])
	with pytest.raises(LoiEngine) as loi:
		chay_job({ **job, 'dau_ra': job['video'] }, lambda e: None, os.devnull)
	assert loi.value.ma == THAM_SO_SAI and os.path.getsize(job['video']) == kich_thuoc


def test_don_rac_lan_chay_bi_giet(tmp_path):
	from engine.doi import don_rac
	cu, moi = tmp_path / 'doimat_cu', tmp_path / 'doimat_moi'
	cu.mkdir()
	moi.mkdir()
	os.utime(cu, (0, 0))
	dang_ghi = tmp_path / 'kq.dang_ghi.mp4'
	dang_ghi.write_bytes(b'x')
	don_rac(str(tmp_path), str(dang_ghi))
	assert not cu.exists() and moi.exists() and not dang_ghi.exists()


@pytest.fixture(scope = 'module')
def video_mov(tmp_path_factory):
	duong_dan = tmp_path_factory.mktemp('v') / 'goc quay.mov'
	subprocess.run([ 'ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=160x120:rate=30', '-f', 'lavfi',
		'-i', 'sine=frequency=440', '-t', '2', '-pix_fmt', 'yuv420p', '-c:a', 'pcm_s16le', str(duong_dan) ], check = True)
	return str(duong_dan)


def test_doi_video_mov_ra_mp4(job, video_mov, monkeypatch):
	"""Video .mov (Camo, iPhone): moi luot cung duoi voi nguon; ket qua cuoi la mp4 that."""
	ff = FaceFusionGia()
	monkeypatch.setattr(goi_ff, '_chay_lenh', ff)
	ra = chay_job({ **job, 'video': video_mov }, lambda _: None, os.devnull)
	assert ra == job['dau_ra'] and os.path.isfile(ra)
	for lan in ff.lan:
		assert os.path.splitext(gia_tri(lan['lenh'], '-t'))[1] == os.path.splitext(gia_tri(lan['lenh'], '-o'))[1]
	dinh_dang = subprocess.run([ 'ffprobe', '-v', 'error', '-show_entries', 'format=format_name', '-of', 'csv=p=0', ra ],
		capture_output = True, text = True, check = True).stdout
	assert 'mp4' in dinh_dang
	am = subprocess.run([ 'ffprobe', '-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=codec_name', '-of', 'csv=p=0', ra ],
		capture_output = True, text = True, check = True).stdout.strip()
	assert am == 'aac'
	assert not [ f for f in os.listdir(os.path.dirname(ra)) if 'dang_ghi' in f ]
