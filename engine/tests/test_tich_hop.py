"""Test dau-cuoi tren video that (spec muc 8). Chi chay voi -m tich_hop + DOIMAT_VIDEO_TEST/DOIMAT_ANH_TEST."""

import json
import os

import numpy
import pytest

from engine.tests.test_cli import chay_cli

pytestmark = pytest.mark.tich_hop

KHUNG_AN_COM = 137 * 30  # giay 137: vi_tri 0 = be, vi_tri 1 = ba (cau_hinh.json)
KHUNG_BE_NGHIENG = 135 * 30  # giay 135: be cui mat nghieng (bi gom thanh nhom rieng)


def ghi_tham_so(thu_muc, ten, du_lieu):
	duong_dan = os.path.join(thu_muc, ten)
	with open(duong_dan, 'w', encoding = 'utf-8') as f:
		json.dump(du_lieu, f, ensure_ascii = False)
	return duong_dan


@pytest.fixture(scope = 'module')
def da_quet(tmp_path_factory, request):
	video = os.environ.get('DOIMAT_VIDEO_TEST')
	if not video or not os.path.isfile(video):
		pytest.skip('Can DOIMAT_VIDEO_TEST')
	thu_muc = str(tmp_path_factory.mktemp('quet'))
	ma, dong = chay_cli('quet', '--tham-so', ghi_tham_so(thu_muc, 'q.json', { 'video': video, 'thu_muc': thu_muc }))
	assert ma == 0, dong[-1]
	with open(dong[-1]['du_lieu']['quet_json'], encoding = 'utf-8') as f:
		return video, thu_muc, json.load(f)


def id_tai(quet, khung, vi_tri):
	"""Nguoi trong quet.json co exemplar gan nhat voi mat (khung, vi_tri) cua video goc."""
	from engine import ff_ket_noi
	from engine.luat_chon import nguoi_gan_nhat
	from engine.tools.do_tung_khung import _doc_cac_khung
	ff_ket_noi.khoi_tao()
	mat = ff_ket_noi.doc_mat(_doc_cac_khung(quet['video']['duong_dan'], khung, 1)[0], khung)[vi_tri]
	nhom = { n['id']: numpy.asarray(n['exemplars']) for n in quet['nguoi'] }
	return nguoi_gan_nhat(mat.embedding, nhom)[0]


def test_dau_cuoi_clip_135(da_quet, thu_muc_anh_test):
	from engine.tools.do_tung_khung import do_ket_qua
	video, thu_muc, quet = da_quet
	ba, be = id_tai(quet, KHUNG_AN_COM, 1), id_tai(quet, KHUNG_AN_COM, 0)
	assert ba != be
	# nguoi dung nhan cac goi y gop truc tiep voi nhom cua be (khong noi bac cau)
	gop_be = [ be ] + [ g['b'] if g['a'] == be else g['a'] for g in quet['goi_y_gop'] if be in (g['a'], g['b']) ]
	assert ba not in gop_be
	assert id_tai(quet, KHUNG_BE_NGHIENG, 0) in gop_be  # mat nghieng cua be duoc goi y gop
	anh = { 'ba': os.path.join(thu_muc_anh_test, 'ba.png'), 'be': os.path.join(thu_muc_anh_test, 'con.png') }
	job = { 'quet': os.path.join(thu_muc, 'quet.json'), 'video': video, 'dau_ra': os.path.join(thu_muc, 'kq.mp4'),
		'gan': { ba: anh['ba'], be: anh['be'] }, 'gop': [ gop_be ], 'thu': { 'tu': 135, 'dai': 3 }, 'lam_net_mat': False }
	ma, dong = chay_cli('doi', '--tham-so', ghi_tham_so(thu_muc, 'd.json', job), '--log', os.path.join(thu_muc, 'doi.log'))
	assert ma == 0, dong[-1]
	assert any(d['loai'] == 'tien_do' and d.get('buoc') == 'doi' for d in dong)
	ket_qua = do_ket_qua(dong[-1]['du_lieu']['dau_ra'], video, 135 * 30, anh,
		{ 'ba': (KHUNG_AN_COM, 1), 'be': (KHUNG_AN_COM, 0) })
	with open(os.path.join(thu_muc, 'do.json'), 'w', encoding = 'utf-8') as f:
		json.dump(ket_qua, f, ensure_ascii = False)
	assert ket_qua['so_khung'] >= 85
	assert ket_qua['mat_con_goc']['be'] == 0
	assert ket_qua['doi_nham'] == 0


def test_nguoi_khong_xuat_hien_van_ra_video(da_quet, thu_muc_anh_test):
	video, thu_muc, quet = da_quet
	me = id_tai(quet, 30, 0)  # giay 1: me
	assert me not in (id_tai(quet, KHUNG_AN_COM, 0), id_tai(quet, KHUNG_AN_COM, 1))
	job = { 'quet': os.path.join(thu_muc, 'quet.json'), 'video': video, 'dau_ra': os.path.join(thu_muc, 'kq_me.mp4'),
		'gan': { me: os.path.join(thu_muc_anh_test, 'me.png') }, 'thu': { 'tu': 135, 'dai': 2 }, 'lam_net_mat': False }
	ma, dong = chay_cli('doi', '--tham-so', ghi_tham_so(thu_muc, 'd2.json', job), '--log', os.path.join(thu_muc, 'doi2.log'))
	assert ma == 0, dong[-1]
	assert os.path.isfile(dong[-1]['du_lieu']['dau_ra'])
