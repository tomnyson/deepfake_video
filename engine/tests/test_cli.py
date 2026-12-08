import json
import os
import subprocess
import sys

import pytest

THU_MUC_TOOL = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def chay_cli(*tham_so):
	kq = subprocess.run([ sys.executable, '-m', 'engine.cli', *tham_so ], cwd = THU_MUC_TOOL,
		capture_output = True, text = True, timeout = 300)
	dong = [ json.loads(d) for d in kq.stdout.splitlines() ]  # moi dong stdout phai la JSON
	return kq.returncode, dong


def test_cli_tham_so_hong(tmp_path):
	hong = tmp_path / 'hong.json'
	hong.write_text('{khong phai json', encoding = 'utf-8')
	ma, dong = chay_cli('quet', '--tham-so', str(hong))
	assert ma == 1
	assert dong[0] == { 'loai': 'bat_dau', 'lenh': 'quet' }
	assert dong[-1]['loai'] == 'loi' and dong[-1]['ma'] == 'THAM_SO_SAI'


def test_cli_lenh_la(tmp_path):
	ma, dong = chay_cli('xyz', '--tham-so', str(tmp_path / 'khong_co.json'))
	assert ma == 1 and dong[-1]['loai'] == 'loi' and dong[-1]['ma'] == 'THAM_SO_SAI'


def test_cli_quet_video_khong_co(tmp_path):
	tham_so = tmp_path / 't.json'
	tham_so.write_text(json.dumps({ 'video': str(tmp_path / 'khong_co.mp4'), 'thu_muc': str(tmp_path / 'q') }), encoding = 'utf-8')
	ma, dong = chay_cli('quet', '--tham-so', str(tham_so))
	assert ma == 1 and dong[-1]['ma'] == 'VIDEO_KHONG_DOC_DUOC'


@pytest.mark.tich_hop
def test_cli_kiem_tra(tmp_path):
	tham_so = tmp_path / 't.json'
	tham_so.write_text('{}', encoding = 'utf-8')
	ma, dong = chay_cli('kiem_tra', '--tham-so', str(tham_so))
	assert ma == 0
	kq = dong[-1]['du_lieu']
	assert kq['facefusion'] == '3.9.2' and kq['ffmpeg'] is True and 'cpu' in kq['gpu_co_san']


@pytest.mark.tich_hop
def test_cli_gpu_khong_co(tmp_path):
	video = tmp_path / 'v.mp4'
	subprocess.run([ 'ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=160x120:rate=30', '-t', '1',
		'-pix_fmt', 'yuv420p', str(video) ], check = True)
	tham_so = tmp_path / 't.json'
	tham_so.write_text(json.dumps({ 'video': str(video), 'thu_muc': str(tmp_path / 'q'), 'gpu': 'khong_co_gpu' }), encoding = 'utf-8')
	ma, dong = chay_cli('quet', '--tham-so', str(tham_so))
	assert ma == 1 and dong[-1]['loai'] == 'loi' and dong[-1]['ma'] == 'THAM_SO_SAI'
