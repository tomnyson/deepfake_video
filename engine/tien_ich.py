"""Tien ich dung chung: doc/ghi anh an toan unicode, fps, ma video."""

import hashlib
import os
import subprocess
from typing import Optional

import cv2
import numpy

from engine.giao_thuc import LoiEngine, VIDEO_KHONG_DOC_DUOC

THU_MUC_TOOL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
THU_MUC_FF = os.environ.get('DOIMAT_FACEFUSION') or os.path.join(THU_MUC_TOOL, 'facefusion')


def doc_anh(duong_dan: str) -> Optional[numpy.ndarray]:
	"""cv2.imread hong voi duong dan co dau tren Windows -> doc bytes roi giai ma."""
	if not os.path.isfile(duong_dan):
		return None
	du_lieu = numpy.fromfile(duong_dan, dtype = numpy.uint8)
	return cv2.imdecode(du_lieu, cv2.IMREAD_COLOR)


def ghi_anh(duong_dan: str, anh: numpy.ndarray) -> None:
	duoi = os.path.splitext(duong_dan)[1] or '.png'
	ok, du_lieu = cv2.imencode(duoi, anh)
	if not ok:
		raise ValueError('Khong ma hoa duoc anh: ' + duong_dan)
	du_lieu.tofile(duong_dan)


def lay_fps(video: str) -> float:
	kq = subprocess.run([ 'ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate',
		'-of', 'default=nw=1:nk=1', video ], capture_output = True, text = True, stdin = subprocess.DEVNULL)
	tu, _, mau = kq.stdout.strip().partition('/')
	try:
		fps = float(tu) / float(mau or 1)
	except (ValueError, ZeroDivisionError):
		fps = 0.0
	if fps <= 0:
		raise LoiEngine(VIDEO_KHONG_DOC_DUOC, 'Khong doc duoc video: ' + video)
	return fps


def lam_tron_buoc(gia_tri: float, thap: float, cao: float, buoc: float = 0.05) -> float:
	gioi_han = min(cao, max(thap, float(gia_tri)))
	return round(round(gioi_han / buoc) * buoc, 4)


def ma_video(video: str) -> str:
	thong_tin = os.stat(video)
	bam = hashlib.sha1(('%d:%d:' % (thong_tin.st_size, thong_tin.st_mtime_ns)).encode())
	with open(video, 'rb') as f:
		bam.update(f.read(1024 * 1024))
	return bam.hexdigest()[:16]
