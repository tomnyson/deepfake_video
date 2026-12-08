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
