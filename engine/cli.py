"""
Diem vao cho app: python -m engine.cli <lenh> --tham-so <file.json> [--log <file.log>]

stdout chi chua JSON-lines (bat_dau, tien_do, ket_qua, loi). Moi thu khac (FaceFusion, onnxruntime)
bi chuyen sang stderr o muc file descriptor.
"""

import argparse
import json
import os
import shutil
import signal
import sys
import tempfile
import traceback

from engine import giao_thuc, huy
from engine.giao_thuc import DA_HUY, LOI_KHONG_RO, LoiEngine, THAM_SO_SAI, phat

def _tach_stdout_cho_json() -> None:
	fd_json = os.dup(1)
	os.dup2(2, 1)
	giao_thuc.dat_dau_ra(os.fdopen(fd_json, 'w', encoding = 'utf-8', buffering = 1))


def _dung(so_hieu, khung) -> None:
	raise SystemExit(128 + so_hieu)


def cai_tin_hieu() -> None:
	"""Nut Huy cua app gui SIGTERM (Windows: CTRL_BREAK) -> SystemExit -> cac finally don thu muc tam."""
	signal.signal(signal.SIGTERM, _dung)
	if hasattr(signal, 'SIGBREAK'):
		signal.signal(signal.SIGBREAK, _dung)


def _doc_tham_so(duong_dan: str) -> dict:
	try:
		with open(duong_dan, encoding = 'utf-8') as f:
			tham_so = json.load(f)
	except (OSError, ValueError) as loi:
		raise LoiEngine(THAM_SO_SAI, 'Khong doc duoc file tham so: %s' % loi)
	if not isinstance(tham_so, dict):
		raise LoiEngine(THAM_SO_SAI, 'File tham so phai la object JSON')
	return tham_so


def _bat_buoc(tham_so: dict, *khoa: str) -> None:
	thieu = [ k for k in khoa if not tham_so.get(k) ]
	if thieu:
		raise LoiEngine(THAM_SO_SAI, 'Thieu tham so: ' + ', '.join(thieu))


def lenh_kiem_tra(tham_so: dict, file_log: str) -> dict:
	from engine import ff_ket_noi
	gpu = ff_ket_noi.gpu_co_san()
	from facefusion.metadata import get as lay_metadata
	return { 'facefusion': lay_metadata('version'), 'ffmpeg': bool(shutil.which('ffmpeg') and shutil.which('ffprobe')),
		'gpu_co_san': gpu }


def lenh_quet(tham_so: dict, file_log: str) -> dict:
	from engine import ff_ket_noi
	from engine.quet import quet_video
	_bat_buoc(tham_so, 'video', 'thu_muc')
	video, thu_muc = os.path.abspath(tham_so['video']), os.path.abspath(tham_so['thu_muc'])
	if not os.path.isfile(video):
		raise LoiEngine(giao_thuc.VIDEO_KHONG_DOC_DUOC, 'Khong thay video: ' + video)
	ff_ket_noi.khoi_tao(tham_so.get('gpu') or '')
	kq = quet_video(video, thu_muc, buoc = int(tham_so.get('buoc', 5)), nguong = float(tham_so.get('nguong', 0.38)),
		toi_thieu = int(tham_so.get('toi_thieu', 3)),
		bao_tien_do = lambda xong, tong: phat('tien_do', buoc = 'quet', xong = xong, tong = tong))
	return { 'quet_json': os.path.join(thu_muc, 'quet.json'), 'so_nguoi': len(kq['nguoi']) }


def lenh_kiem_anh(tham_so: dict, file_log: str) -> dict:
	from engine import ff_ket_noi
	from engine.quet import kiem_anh
	_bat_buoc(tham_so, 'anh')
	anh = os.path.abspath(tham_so['anh'])
	ff_ket_noi.khoi_tao(tham_so.get('gpu') or '')
	return kiem_anh(anh)


def lenh_doi(tham_so: dict, file_log: str) -> dict:
	from engine import ff_ket_noi
	from engine.doi import chay_job
	_bat_buoc(tham_so, 'quet', 'video', 'dau_ra', 'gan')
	ff_ket_noi.kiem_gpu(tham_so.get('gpu') or '')
	job = { **tham_so, 'quet': os.path.abspath(tham_so['quet']), 'video': os.path.abspath(tham_so['video']),
		'dau_ra': os.path.abspath(tham_so['dau_ra']),
		'gan': { ma: os.path.abspath(anh) for ma, anh in tham_so['gan'].items() } }
	return { 'dau_ra': chay_job(job, lambda su_kien: phat('tien_do', **su_kien), file_log) }


LENH = { 'kiem_tra': lenh_kiem_tra, 'quet': lenh_quet, 'kiem_anh': lenh_kiem_anh, 'doi': lenh_doi }


def main(argv = None) -> int:
	_tach_stdout_cho_json()
	cai_tin_hieu()
	p = argparse.ArgumentParser(prog = 'engine.cli', add_help = False)
	p.add_argument('lenh')
	p.add_argument('--tham-so', default = '')
	p.add_argument('--log', default = os.path.join(tempfile.gettempdir(), 'doimat.log'))
	p.add_argument('--huy-qua-stdin', action = 'store_true')
	ts, _ = p.parse_known_args(argv)
	phat('bat_dau', lenh = ts.lenh)
	try:
		if ts.huy_qua_stdin:
			huy.theo_doi(sys.stdin)
		if ts.lenh not in LENH:
			raise LoiEngine(THAM_SO_SAI, 'Lenh khong hop le: %s (co: %s)' % (ts.lenh, ', '.join(LENH)))
		kq = LENH[ts.lenh](_doc_tham_so(ts.tham_so), os.path.abspath(ts.log))
		phat('ket_qua', du_lieu = kq)
		return 0
	except LoiEngine as loi:
		phat('loi', ma = loi.ma, thong_bao = loi.thong_bao)
		return 1
	except (SystemExit, KeyboardInterrupt) as loi:  # bi huy, hoac argparse cua FaceFusion thoat
		if huy.da_huy.is_set():
			phat('loi', ma = DA_HUY, thong_bao = 'Da huy')
			return 1
		phat('loi', ma = LOI_KHONG_RO, thong_bao = 'Engine dung giua chung (%s: %s)' % (type(loi).__name__, loi))
		return 1
	except Exception as loi:  # loi khong luong truoc: chi tiet vao log, app nhan ma chung
		with open(ts.log, 'a', encoding = 'utf-8', errors = 'replace') as log:
			log.write(traceback.format_exc())
		traceback.print_exc()
		phat('loi', ma = LOI_KHONG_RO, thong_bao = '%s: %s (xem log: %s)' % (type(loi).__name__, loi, ts.log))
		return 1


if __name__ == '__main__':
	sys.exit(main())
