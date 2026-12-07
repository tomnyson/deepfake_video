"""Giao thuc giua engine va app: moi dong stdout la 1 object JSON."""

import json
import sys

THAM_SO_SAI = 'THAM_SO_SAI'
VIDEO_KHONG_DOC_DUOC = 'VIDEO_KHONG_DOC_DUOC'
KHONG_THAY_MAT_NGUON = 'KHONG_THAY_MAT_NGUON'
NHIEU_MAT_NGUON = 'NHIEU_MAT_NGUON'
CHUA_CAI_DAT = 'CHUA_CAI_DAT'
THIEU_FFMPEG = 'THIEU_FFMPEG'
FACEFUSION_LOI = 'FACEFUSION_LOI'
LOI_KHONG_RO = 'LOI_KHONG_RO'


class LoiEngine(Exception):
	"""Loi co ma co dinh de app dich sang loi de hieu."""

	def __init__(self, ma: str, thong_bao: str) -> None:
		super().__init__('%s: %s' % (ma, thong_bao))
		self.ma = ma
		self.thong_bao = thong_bao


def phat(loai: str, **du_lieu) -> None:
	sys.stdout.write(json.dumps({ 'loai': loai, **du_lieu }, ensure_ascii = False) + '\n')
	sys.stdout.flush()
