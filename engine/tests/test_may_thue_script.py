"""Script chay tren may thue vast.ai: canh gac tu tra may, onstart, chay job. curl gia ghi lai lenh xoa may."""
import os
import stat
import subprocess
import sys
import time
from pathlib import Path

import pytest

pytestmark = pytest.mark.skipif(sys.platform == 'win32', reason = 'script bash chi chay tren may thue Linux')

GOC = Path(__file__).resolve().parents[2] / 'may_thue'


def _moi_truong(tmp: Path) -> dict:
	bin_gia = tmp / 'bin'
	bin_gia.mkdir()
	curl = bin_gia / 'curl'
	curl.write_text('#!/usr/bin/env bash\necho "$@" >> "%s"\n' % (tmp / 'curl.log'))
	curl.chmod(0o755)
	d = tmp / 'doimat'
	d.mkdir()
	return { **os.environ, 'PATH': '%s:%s' % (bin_gia, os.environ['PATH']), 'DOIMAT_THU_MUC': str(d),
		'DOIMAT_CHU_KY': '0', 'CONTAINER_ID': '42', 'CONTAINER_API_KEY': 'ck' }


def _ghi(tmp: Path, ten: str, gia) -> None:
	(tmp / 'doimat' / ten).write_text(str(gia))


def _gac(tmp: Path, env: dict) -> bool:
	"""Chay mot vong canh_gac.sh; True neu da goi xoa may."""
	subprocess.run([ 'bash', str(GOC / 'canh_gac.sh') ], env = env, check = True, timeout = 20)
	log = tmp / 'curl.log'
	if not log.exists():
		return False
	noi_dung = log.read_text()
	assert 'DELETE' in noi_dung and 'instances/42/' in noi_dung and 'Bearer ck' in noi_dung
	return True


def test_xong_lau_chua_tai_ve_thi_tra_may(tmp_path):
	env = _moi_truong(tmp_path)
	_ghi(tmp_path, 'xong', int(time.time()) - 1801)
	assert _gac(tmp_path, env)


def test_xong_da_tai_ve_thi_giu(tmp_path):
	env = _moi_truong(tmp_path)
	_ghi(tmp_path, 'xong', int(time.time()) - 1801)
	_ghi(tmp_path, 'da_tai_ve', 1)
	assert not _gac(tmp_path, env)


def test_xong_chua_du_30_phut_thi_giu(tmp_path):
	env = _moi_truong(tmp_path)
	_ghi(tmp_path, 'xong', int(time.time()) - 1700)
	assert not _gac(tmp_path, env)


@pytest.mark.parametrize('gio, tra', [ (3.1, True), (2.9, False) ])
def test_vuot_1_5_lan_gioi_han_thi_tra(tmp_path, gio, tra):
	env = _moi_truong(tmp_path)
	_ghi(tmp_path, 'bat_dau', int(time.time() - gio * 3600))
	_ghi(tmp_path, 'gia_gio', 1)
	_ghi(tmp_path, 'gioi_han', 2)
	assert _gac(tmp_path, env) is tra


def test_het_gio_giu_may_thi_tra(tmp_path):
	env = _moi_truong(tmp_path)
	_ghi(tmp_path, 'giu_den', int(time.time()) - 1)
	assert _gac(tmp_path, env)


def test_cai_loi_thi_tra(tmp_path):
	env = _moi_truong(tmp_path)
	_ghi(tmp_path, 'trang_thai', 'loi_cai')
	assert _gac(tmp_path, env)


def test_doc_key_may_tu_env_vast(tmp_path):
	"""SSH session khong co CONTAINER_*: canh gac doc tu .env_vast do onstart ghi."""
	env = _moi_truong(tmp_path)
	env.pop('CONTAINER_ID')
	env.pop('CONTAINER_API_KEY')
	_ghi(tmp_path, '.env_vast', 'CONTAINER_ID=42\nCONTAINER_API_KEY=ck\n')
	_ghi(tmp_path, 'trang_thai', 'loi_cai')
	assert _gac(tmp_path, env)


def _cho(dieu_kien, giay = 5.0) -> bool:
	het = time.time() + giay
	while time.time() < het:
		if dieu_kien():
			return True
		time.sleep(0.05)
	return False


def test_onstart_ghi_env_va_tra_may_neu_app_khong_gui_script(tmp_path):
	env = { **_moi_truong(tmp_path), 'DOIMAT_CHO_SCRIPT': '0' }
	subprocess.run([ 'bash', '-c', (GOC / 'onstart.sh').read_text() ], env = env, check = True, timeout = 20)
	d = tmp_path / 'doimat'
	assert (d / 'bat_dau').read_text().strip().isdigit()
	assert 'CONTAINER_API_KEY=ck' in (d / '.env_vast').read_text()
	assert stat.S_IMODE((d / '.env_vast').stat().st_mode) == 0o600
	assert _cho(lambda: (tmp_path / 'curl.log').exists())


def test_onstart_chay_canh_gac_khi_script_toi(tmp_path):
	env = { **_moi_truong(tmp_path), 'DOIMAT_CHO_SCRIPT': '60' }
	may_thue = tmp_path / 'doimat' / 'app' / 'may_thue'
	may_thue.mkdir(parents = True)
	(may_thue / 'canh_gac.sh').write_text('touch "$DOIMAT_THU_MUC/gac_da_chay"\n')
	subprocess.run([ 'bash', '-c', (GOC / 'onstart.sh').read_text() ], env = env, check = True, timeout = 20)
	assert _cho(lambda: (tmp_path / 'doimat' / 'gac_da_chay').exists())
	assert not (tmp_path / 'curl.log').exists()


def test_chay_job_ghi_su_kien_pid_va_xong(tmp_path):
	env = _moi_truong(tmp_path)
	d = tmp_path / 'doimat'
	(d / 'app').mkdir()
	(d / 'job').mkdir()
	_ghi(tmp_path, 'xong', 1)
	_ghi(tmp_path, 'da_tai_ve', 1)
	py = tmp_path / 'py_gia'
	py.write_text('#!/usr/bin/env bash\necho "$PWD $*" > "%s"\necho \'{"loai":"bat_dau"}\'\necho \'{"loai":"ket_qua"}\'\n' % (tmp_path / 'tham_so_nhan'))
	py.chmod(0o755)
	env['DOIMAT_PYTHON_XA'] = str(py)
	subprocess.run([ 'bash', str(GOC / 'chay_job.sh'), str(d / 'job' / 'tham_so.json') ], env = env, check = True, timeout = 20)
	assert _cho(lambda: (d / 'xong').exists() and (d / 'xong').read_text().strip() != '1')
	assert not (d / 'da_tai_ve').exists()
	assert (d / 'job' / 'su_kien.jsonl').read_text().count('\n') == 2
	assert (d / 'job' / 'pid').read_text().strip().isdigit()
	nhan = (tmp_path / 'tham_so_nhan').read_text()
	assert nhan.startswith(str(d / 'app') + ' -m engine.cli doi --tham-so ' + str(d / 'job' / 'tham_so.json'))


def test_cai_dat_dung_cu_phap():
	subprocess.run([ 'bash', '-n', str(GOC / 'cai_dat.sh') ], check = True)
