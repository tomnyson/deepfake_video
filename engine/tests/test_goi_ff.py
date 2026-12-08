import subprocess
import sys

import pytest

from engine import goi_ff


def test_chay_lenh_giet_tien_trinh_con_khi_loi(tmp_path, monkeypatch):
	"""App chet / pipe vo giua chung -> khong de FaceFusion chay mo coi."""
	con = []
	popen_goc = subprocess.Popen
	monkeypatch.setattr(subprocess, 'Popen', lambda *a, **k: con.append(popen_goc(*a, **k)) or con[-1])
	def khi_co_dong(dong):
		raise BrokenPipeError()
	with pytest.raises(BrokenPipeError):
		goi_ff._chay_lenh([ sys.executable, '-c', 'import time; print("a", flush=True); time.sleep(60)' ],
			str(tmp_path), {}, str(tmp_path / 'log'), khi_co_dong)
	assert con and con[0].poll() is not None


def test_cai_tin_hieu_dung_thanh_system_exit():
	"""Nut Huy cua app gui SIGTERM -> engine phai chay finally (don thu muc tam)."""
	ma = ('import os, signal\nfrom engine.cli import cai_tin_hieu\ncai_tin_hieu()\n'
		'try:\n\tos.kill(os.getpid(), signal.SIGTERM)\n\timport time; time.sleep(5)\nexcept SystemExit:\n\tprint("da don")\n')
	kq = subprocess.run([ sys.executable, '-c', ma ], capture_output = True, text = True, timeout = 30)
	assert 'da don' in kq.stdout


def test_chay_lenh_giet_con_khi_huy(tmp_path, monkeypatch):
	"""App bam Huy (stdin) -> giet FaceFusion con ngay, khong cho no chay het."""
	import threading
	import time
	from engine import huy
	huy.da_huy.clear()
	con = []
	popen_goc = subprocess.Popen
	monkeypatch.setattr(subprocess, 'Popen', lambda *a, **k: con.append(popen_goc(*a, **k)) or con[-1])
	threading.Timer(0.5, huy.yeu_cau_huy).start()
	bat_dau = time.time()
	try:
		with pytest.raises(KeyboardInterrupt):
			goi_ff._chay_lenh([ sys.executable, '-c', 'import time; time.sleep(30)' ],
				str(tmp_path), {}, str(tmp_path / 'log'), lambda dong: None)
	finally:
		huy.da_huy.clear()
	assert time.time() - bat_dau < 5
	assert con and con[0].poll() is not None


@pytest.mark.skipif(sys.platform == 'win32', reason = 'kiem pid chau bang os.kill(pid, 0) chi tren POSIX')
def test_huy_giet_ca_chau_ffmpeg(tmp_path):
	"""FaceFusion chay ffmpeg lam con: Huy phai giet ca cay, khong de ffmpeg ghi khung vao thu muc tam."""
	import os
	import threading
	import time
	from engine import huy
	huy.da_huy.clear()
	file_pid = tmp_path / 'pid'
	gia_ff = ('import subprocess, sys, time\n'
		'c = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(60)"])\n'
		'open(%r, "w").write(str(c.pid))\n'
		'time.sleep(60)\n' % str(file_pid))
	threading.Timer(1.0, huy.yeu_cau_huy).start()
	bat = time.time()
	try:
		with pytest.raises(KeyboardInterrupt):
			goi_ff._chay_lenh([ sys.executable, '-c', gia_ff ], str(tmp_path), dict(os.environ), str(tmp_path / 'log'), lambda d: None)
	finally:
		huy.da_huy.clear()
	assert time.time() - bat < 5, 'engine bi chan boi chau con giu pipe'
	pid_chau = int(file_pid.read_text())
	time.sleep(0.3)
	with pytest.raises(OSError):
		os.kill(pid_chau, 0)


def test_con_khong_dung_chung_stdin(tmp_path):
	"""stdin cua engine la kenh Huy: FaceFusion/ffmpeg khong duoc ke thua (Windows co the treo, ffmpeg an byte)."""
	import os
	import threading
	import time
	r, w = os.pipe()
	cu = os.dup(0)
	os.dup2(r, 0)
	dong_w = threading.Timer(3.0, os.close, (w,))  # neu con ke thua stdin thi chi het treo sau 3 s
	dong_w.start()
	try:
		bat = time.time()
		dong = []
		ma = goi_ff._chay_lenh([ sys.executable, '-c', 'import sys; print(repr(sys.stdin.read()))' ], str(tmp_path),
			dict(os.environ), str(tmp_path / 'log'), dong.append)
		da_qua = time.time() - bat
	finally:
		dong_w.join()
		os.dup2(cu, 0)
		os.close(cu)
		os.close(r)
	assert ma == 0 and "''" in dong
	assert da_qua < 2, 'con doc stdin cua engine'
