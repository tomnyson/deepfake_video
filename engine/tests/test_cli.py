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


@pytest.mark.skipif(not os.path.isfile(os.path.join(THU_MUC_TOOL, 'facefusion', 'facefusion.py')), reason = 'Can FaceFusion')
def test_cli_huy_qua_stdin_phat_DA_HUY(tmp_path):
	import tempfile
	import time
	import cv2
	import numpy
	ngu = tmp_path / 'ngu.py'
	ngu.write_text('import time; time.sleep(30)\n', encoding = 'utf-8')
	anh = tmp_path / 'nguon.png'
	cv2.imwrite(str(anh), numpy.full((64, 64, 3), 128, numpy.uint8))
	video = tmp_path / 'v.mp4'
	video.write_bytes(b'gia')
	quet = tmp_path / 'quet.json'
	quet.write_text(json.dumps({ 'phien_ban': 2, 'nguoi': [ { 'id': 'n1', 'so_lan': 5, 'exemplars': [ [ 0.0 ] * 512 ],
		'tham_chieu': { 'khung': 0, 'vi_tri': 0 } } ], 'nguoi_it': { 'so_lan': 0, 'exemplars': [] } }), encoding = 'utf-8')
	tham_so = tmp_path / 'd.json'
	tham_so.write_text(json.dumps({ 'quet': str(quet), 'video': str(video), 'dau_ra': str(tmp_path / 'kq.mp4'),
		'gan': { 'n1': str(anh) }, 'gpu': 'cpu' }), encoding = 'utf-8')
	truoc = { t for t in os.listdir(tempfile.gettempdir()) if t.startswith('doimat_') }
	bat_dau = time.time()
	p = subprocess.Popen([ sys.executable, '-m', 'engine.cli', 'doi', '--tham-so', str(tham_so), '--log', str(tmp_path / 'log'),
		'--huy-qua-stdin' ], cwd = THU_MUC_TOOL, stdin = subprocess.PIPE, stdout = subprocess.PIPE, text = True,
		env = dict(os.environ, DOIMAT_FF_CHAY = str(ngu)))
	assert json.loads(p.stdout.readline())['loai'] == 'bat_dau'
	time.sleep(2)
	p.stdin.write('huy\n')
	p.stdin.flush()
	dong = [ json.loads(d) for d in p.stdout.read().splitlines() ]
	assert p.wait(15) == 1
	assert dong[-1]['loai'] == 'loi' and dong[-1]['ma'] == 'DA_HUY'
	assert time.time() - bat_dau < 15
	sau = { t for t in os.listdir(tempfile.gettempdir()) if t.startswith('doimat_') }
	assert sau <= truoc
