"""Goi FaceFusion (qua engine/ff_chay.py) cho 1 luot doi mat; lam nong CoreML tren Mac."""

import os
import re
import subprocess
import sys
from typing import Callable, List, Mapping

from engine import huy
from engine.tien_ich import THU_MUC_FF, THU_MUC_TOOL, lam_tron_buoc

FF_CHAY = os.environ.get('DOIMAT_FF_CHAY') or os.path.join(THU_MUC_TOOL, 'engine', 'ff_chay.py')
_TACH_DONG = re.compile(r'[\r\n]')
KHUNG_THEO_DOI = 5

_MA_LAM_NONG = '''import glob, os, sys
from onnxruntime import InferenceSession
from facefusion.execution import create_inference_providers
providers = create_inference_providers(0, [ "coreml" ])
# duong dan tuyet doi giong FaceFusion: cache key CoreML phu thuoc duong dan model
for model in sorted(glob.glob(os.path.abspath(".assets/models/*.onnx"))):
	try:
		InferenceSession(model, providers = providers)
	except Exception as e:
		print("[CANH BAO] Khong bien dich duoc " + model + ": " + str(e)[:200], file = sys.stderr)
'''


def _chay_lenh(lenh: List[str], cwd: str, env: Mapping[str, str], file_log: str, khi_co_dong: Callable[[str], None]) -> int:
	"""Chay lenh, ghi toan bo output vao log, goi khi_co_dong cho tung dong (tach theo \\r va \\n)."""
	with open(file_log, 'a', encoding = 'utf-8', errors = 'replace') as log:
		log.write('\n$ ' + ' '.join(lenh) + '\n')
		log.flush()
		# stdin cua engine la kenh Huy: con khong duoc ke thua (Windows co the treo, ffmpeg doc byte cua no)
		tien_trinh = subprocess.Popen(lenh, cwd = cwd, env = dict(env), stdin = subprocess.DEVNULL, stdout = subprocess.PIPE,
			stderr = subprocess.STDOUT)
		bo_dang_ky = huy.dang_ky(lambda: huy.giet_cay(tien_trinh.pid))
		try:
			con_lai = ''
			for khoi in iter(lambda: tien_trinh.stdout.read1(4096), b''):
				chu = khoi.decode('utf-8', errors = 'replace')
				log.write(chu)
				*dong_xong, con_lai = _TACH_DONG.split(con_lai + chu)
				for dong in dong_xong:
					khi_co_dong(dong)
			if con_lai:
				khi_co_dong(con_lai)
			return tien_trinh.wait()  # bi huy: KeyboardInterrupt tu huy.yeu_cau_huy toi ngay khi pipe dong
		finally:
			bo_dang_ky()
			# loi / bi huy giua chung -> khong de FaceFusion chay mo coi tren thu muc tam sap bi xoa
			if tien_trinh.poll() is None:
				huy.giet_cay(tien_trinh.pid)
				tien_trinh.wait()


def dung_coreml(gpu: str) -> bool:
	"""Mac: FaceFusion mac dinh chon CoreML khi gpu de trong."""
	return gpu == 'coreml' or (not gpu and sys.platform == 'darwin')


def lam_nong_coreml(file_log: str) -> None:
	"""
	CoreML bien dich model vao .caches; nhieu luong cung bien dich 1 model -> "Error copying compiled
	model to cache path". Bien dich truoc tung model mot (lan sau doc tu cache, rat nhanh).
	"""
	_chay_lenh([ sys.executable, '-c', _MA_LAM_NONG ], THU_MUC_FF, os.environ, file_log, lambda dong: None)


def tao_lenh(nguon: str, dich: str, dau_ra: str, khung_tham_chieu: int, vi_tri: int, do_giong: float,
	lam_net: bool, tuy_chon: Mapping, thu_muc_tam: str) -> List[str]:
	lenh = [
		sys.executable, FF_CHAY, 'headless-run',
		'-s', nguon, '-t', dich, '-o', dau_ra,
		# khung PNG cua FaceFusion (hang chuc GB) nam trong thu muc tam cua job -> bi xoa cung job
		'--temp-path', thu_muc_tam,
		'--processors', 'face_swapper', *([ 'face_enhancer' ] if lam_net else []),
		'--face-swapper-model', tuy_chon.get('model') or 'hyperswap_1a_256',
		'--face-selector-mode', 'reference',
		'--face-selector-order', 'left-right',
		'--reference-frame-number', str(khung_tham_chieu),
		'--reference-face-position', str(vi_tri),
		'--reference-face-distance', str(lam_tron_buoc(do_giong, 0, 1)),
		'--face-mask-types', 'box', 'occlusion',
		# lap khung bi mat phat hien mat (noi suy vi tri tu khung truoc/sau) -> bot chop
		'--face-tracker-score', str(lam_tron_buoc(tuy_chon.get('theo_doi', 0.3), 0, 0.5)),
		# FaceFusion chi noi suy trong cua so +-N khung (mac dinh 2): +-5 noi duoc khoang trong dai hon
		'--target-frame-amount', str(KHUNG_THEO_DOI),
		'--output-video-quality', str(int(tuy_chon.get('chat_luong', 90))),
		'--output-video-preset', 'medium',
		'--execution-thread-count', str(int(tuy_chon.get('so_luong', 4))),
		'--log-level', 'info',
	]
	if lam_net:
		lenh += [ '--face-enhancer-model', 'gfpgan_1.4', '--face-enhancer-blend', '70' ]
	if tuy_chon.get('gpu'):
		lenh += [ '--execution-providers', tuy_chon['gpu'] ]
	return lenh


def chay_luot(lenh: List[str], file_luot: str, file_log: str, khi_co_dong: Callable[[str], None], gpu: str) -> bool:
	"""Chay 1 luot; tren CoreML lam nong truoc va thu lai 1 lan neu loi. Tra True neu co file output."""
	dau_ra = lenh[lenh.index('-o') + 1]
	moi_truong = dict(os.environ, DOIMAT_LUOT = file_luot)
	coreml = dung_coreml(gpu)
	for _ in range(2 if coreml else 1):
		if coreml:
			lam_nong_coreml(file_log)
		if _chay_lenh(lenh, THU_MUC_FF, moi_truong, file_log, khi_co_dong) == 0 and os.path.isfile(dau_ra):
			return True
	return False
