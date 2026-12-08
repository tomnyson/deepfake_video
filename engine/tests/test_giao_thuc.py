import json

from engine.giao_thuc import LoiEngine, THAM_SO_SAI, phat


def test_phat_mot_dong_json_tieng_viet(capsys):
	phat('tien_do', buoc = 'quet', xong = 1, tong = 2, nguoi = 'Bà')
	ra = capsys.readouterr().out
	dong = ra.splitlines()
	assert len(dong) == 1
	assert json.loads(dong[0]) == { 'loai': 'tien_do', 'buoc': 'quet', 'xong': 1, 'tong': 2, 'nguoi': 'Bà' }
	assert 'Bà' in ra and '\\u' not in ra


def test_loi_engine_mang_ma_va_thong_bao():
	loi = LoiEngine(THAM_SO_SAI, 'thieu video')
	assert loi.ma == 'THAM_SO_SAI'
	assert loi.thong_bao == 'thieu video'


def test_dat_dau_ra_rieng():
	import io
	from engine import giao_thuc
	ra = io.StringIO()
	giao_thuc.dat_dau_ra(ra)
	try:
		phat('ket_qua', du_lieu = { 'a': 1 })
	finally:
		giao_thuc.dat_dau_ra(None)
	assert json.loads(ra.getvalue()) == { 'loai': 'ket_qua', 'du_lieu': { 'a': 1 } }
