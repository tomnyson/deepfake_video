"""Che do chay thu: clip = [khung mau cua tung nguoi] + [doan tu..tu+dai], roi cat bo khung mau."""

import os
import subprocess
from typing import List, Tuple

import cv2

from engine.giao_thuc import LoiEngine, VIDEO_KHONG_DOC_DUOC
from engine.tien_ich import ghi_anh


def _ffmpeg(tham_so: List[str]) -> None:
	kq = subprocess.run([ 'ffmpeg', '-v', 'error', '-y', *tham_so ], capture_output = True, text = True, stdin = subprocess.DEVNULL)
	if kq.returncode != 0:
		raise LoiEngine(VIDEO_KHONG_DOC_DUOC, 'ffmpeg loi: ' + kq.stderr.strip()[-300:])


def _doc_khung(video: str, so_khung: int):
	cap = cv2.VideoCapture(video)
	cap.set(cv2.CAP_PROP_POS_FRAMES, so_khung)
	ok, khung = cap.read()
	cap.release()
	if not ok:
		raise LoiEngine(VIDEO_KHONG_DOC_DUOC, 'Khong doc duoc khung %d cua video' % so_khung)
	return khung


def tao_doan_thu(video: str, tu: float, dai: float, fps: float, khung_mau: List[int], thu_muc: str) -> Tuple[str, int]:
	"""Tra (duong dan clip, so khung mau K). Khung mau thu i nam o vi tri i cua clip."""
	anh = []
	for i, so_khung in enumerate(khung_mau):
		khung = _doc_khung(video, so_khung)
		duong = os.path.join(thu_muc, 'mau_%d.png' % i)
		ghi_anh(duong, khung)
		anh.append(duong)
	cao, rong = khung.shape[:2]
	vao, loc = [], ''
	for i, duong in enumerate(anh):
		vao += [ '-i', duong ]
		loc += '[%d:v]scale=%d:%d,setsar=1,format=yuv420p,setpts=N/(%s*TB)[m%d];' % (i, rong, cao, fps, i)
	k = len(anh)
	vao += [ '-ss', str(tu), '-t', str(dai), '-i', video ]
	loc += '[%d:v]scale=%d:%d,setsar=1,format=yuv420p,fps=%s,setpts=N/(%s*TB)[s];' % (k, rong, cao, fps, fps)
	loc += ''.join('[m%d]' % i for i in range(k)) + '[s]concat=n=%d:v=1:a=0[v]' % (k + 1)
	dich = os.path.join(thu_muc, 'doan_thu.mp4')
	_ffmpeg([ *vao, '-filter_complex', loc, '-map', '[v]', '-r', str(fps), '-c:v', 'libx264', '-crf', '14',
		'-preset', 'veryfast', dich ])
	return dich, k


def hoan_thien_thu(da_xu_ly: str, video: str, tu: float, dai: float, k: int, dau_ra: str) -> None:
	"""Cat bo K khung mau o dau, ghep lai am thanh goc cua doan thu."""
	_ffmpeg([ '-i', da_xu_ly, '-ss', str(tu), '-t', str(dai), '-i', video,
		'-filter_complex', '[0:v]trim=start_frame=%d,setpts=PTS-STARTPTS[v]' % k,
		'-map', '[v]', '-map', '1:a?', '-c:v', 'libx264', '-crf', '16', '-preset', 'veryfast',
		'-c:a', 'aac', '-shortest', '-f', 'mp4', dau_ra ])


def chuyen_mp4(vao: str, dau_ra: str) -> None:
	"""Ket qua luot cuoi khac duoi .mp4 (nguon .mov, .mkv...): chep hinh sang mp4, tieng doi sang aac."""
	_ffmpeg([ '-i', vao, '-map', '0:v:0', '-map', '0:a?', '-c:v', 'copy', '-c:a', 'aac', '-movflags', '+faststart',
		'-f', 'mp4', dau_ra ])
