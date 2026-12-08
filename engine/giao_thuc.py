"""Giao thuc giua engine va app: moi dong stdout la 1 object JSON."""

import json
import sys
from typing import Optional, TextIO

THAM_SO_SAI = 'THAM_SO_SAI'
VIDEO_KHONG_DOC_DUOC = 'VIDEO_KHONG_DOC_DUOC'
KHONG_THAY_MAT_NGUON = 'KHONG_THAY_MAT_NGUON'
NHIEU_MAT_NGUON = 'NHIEU_MAT_NGUON'
CHUA_CAI_DAT = 'CHUA_CAI_DAT'
THIEU_FFMPEG = 'THIEU_FFMPEG'
FACEFUSION_LOI = 'FACEFUSION_LOI'
KHONG_GHI_DUOC_KET_QUA = 'KHONG_GHI_DUOC_KET_QUA'  # doi ten file cuoi loi; ket qua giu o .dang_ghi.mp4
DA_HUY = 'DA_HUY'  # nguoi dung bam Huy (stdin)
LOI_KHONG_RO = 'LOI_KHONG_RO'


class LoiEngine(Exception):
	"""Loi co ma co dinh de app dich sang loi de hieu."""

	def __init__(self, ma: str, thong_bao: str) -> None:
		super().__init__('%s: %s' % (ma, thong_bao))
		self.ma = ma
		self.thong_bao = thong_bao


_dau_ra: Optional[TextIO] = None


def dat_dau_ra(dau_ra: Optional[TextIO]) -> None:
	"""CLI dat luong rieng cho JSON (stdout that), de moi thu khac in ra stdout bi chuyen sang stderr."""
	global _dau_ra
	_dau_ra = dau_ra


def phat(loai: str, **du_lieu) -> None:
	ra = _dau_ra or sys.stdout
	ra.write(json.dumps({ 'loai': loai, **du_lieu }, ensure_ascii = False) + '\n')
	ra.flush()
