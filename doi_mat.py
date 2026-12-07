#!/usr/bin/env python3
"""
DOI MAT NHIEU NHAN VAT - dua tren FaceFusion
============================================

Cach dung:
  1) Xem khung hinh va so thu tu cac khuon mat tai mot giay bat ky:
       python doi_mat.py xem --video video.mp4 --giay 12.5

  2) Chay thu nhanh (chi lam 10 giay, bat dau tu giay 130):
       python doi_mat.py doi --cau-hinh cau_hinh.json --thu 10 --tu 130

  3) Chay toan bo video:
       python doi_mat.py doi --cau-hinh cau_hinh.json

Moi nhan vat duoc xu ly trong mot luot rieng: FaceFusion tim khuon mat mau
(o giay + vi tri ban chi dinh), roi thay moi khuon mat giong nguoi do
trong ca video bang anh nguon cua ban.
"""

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time

THU_MUC_TOOL = os.path.dirname(os.path.abspath(__file__))
THU_MUC_FF = os.path.join(THU_MUC_TOOL, 'facefusion')


# ------------------------------------------------------------------ tien ich

def loi(thong_bao):
	print('\n[LOI] ' + thong_bao)
	sys.exit(1)


def kiem_tra_moi_truong():
	if not os.path.isfile(os.path.join(THU_MUC_FF, 'facefusion.py')):
		loi('Chua co FaceFusion. Hay chay cai_dat.bat (Windows) hoac cai_dat.sh (Mac/Linux) truoc.')
	if not shutil.which('ffmpeg') or not shutil.which('ffprobe'):
		loi('Khong tim thay ffmpeg. Hay cai ffmpeg va them vao PATH.')


def lay_fps(video):
	kq = subprocess.run(
		[ 'ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate',
		'-of', 'default=nw=1:nk=1', video ], capture_output = True, text = True)
	gia_tri = kq.stdout.strip()
	if not gia_tri:
		loi('Khong doc duoc video: ' + video)
	tu, _, mau = gia_tri.partition('/')
	return float(tu) / float(mau or 1)


def duong_dan(goc, p):
	return p if os.path.isabs(p) else os.path.normpath(os.path.join(goc, p))


# ------------------------------------------------------------------ lenh "xem"

def lenh_xem(tham_so):
	"""Xuat 1 khung hinh, danh so cac khuon mat giong het cach FaceFusion danh so."""
	kiem_tra_moi_truong()
	video = os.path.abspath(tham_so.video)
	if not os.path.isfile(video):
		loi('Khong thay video: ' + video)

	fps = lay_fps(video)
	so_khung = int(round(tham_so.giay * fps))
	dau_ra = os.path.abspath(tham_so.luu or 'khung_%ss.jpg' % str(tham_so.giay).replace('.', '_'))

	sys.path.insert(0, THU_MUC_FF)
	os.chdir(THU_MUC_FF)
	import cv2
	from facefusion import state_manager
	from facefusion.args import apply_args
	from facefusion.program import create_program
	from facefusion.face_creator import get_static_faces
	from facefusion.face_selector import sort_and_filter_faces
	from facefusion import face_detector, face_landmarker, face_recognizer, face_classifier

	ff_args = [ 'headless-run', '-t', video, '--face-selector-order', 'left-right' ]
	if tham_so.gpu:
		ff_args += [ '--execution-providers', tham_so.gpu ]
	program = create_program()
	ns = program.parse_args(ff_args)
	apply_args(vars(ns), state_manager.init_item)

	for module in (face_detector, face_landmarker, face_recognizer, face_classifier):
		if not module.pre_check():
			loi('Khong tai duoc model cua FaceFusion (kiem tra ket noi mang).')

	cap = cv2.VideoCapture(video)
	cap.set(cv2.CAP_PROP_POS_FRAMES, so_khung)
	ok, khung = cap.read()
	cap.release()
	if not ok:
		loi('Khong doc duoc khung hinh o giay %s.' % tham_so.giay)

	mat = sort_and_filter_faces([], get_static_faces([ khung ]))
	ve = khung.copy()
	co = max(1.0, khung.shape[1] / 1280)
	for i, f in enumerate(mat):
		x1, y1, x2, y2 = [ int(v) for v in f.bounding_box ]
		cv2.rectangle(ve, (x1, y1), (x2, y2), (0, 255, 255), int(3 * co))
		nhan = 'vi_tri %d' % i
		cv2.putText(ve, nhan, (x1, max(30, y1 - 10)), cv2.FONT_HERSHEY_SIMPLEX, 1.0 * co, (0, 0, 0), int(6 * co))
		cv2.putText(ve, nhan, (x1, max(30, y1 - 10)), cv2.FONT_HERSHEY_SIMPLEX, 1.0 * co, (0, 255, 255), int(2 * co))
	cv2.imwrite(dau_ra, ve)

	print('\nGiay %s (khung so %d): tim thay %d khuon mat.' % (tham_so.giay, so_khung, len(mat)))
	for i, f in enumerate(mat):
		print('  vi_tri %d  -> khung %s' % (i, [ int(v) for v in f.bounding_box ]))
	print('Da luu anh: ' + dau_ra)
	print('Ghi "giay" va "vi_tri" cua tung nhan vat vao cau_hinh.json.')


# ------------------------------------------------------------------ lenh "doi"

def doc_khung(video, so_khung):
	import cv2
	cap = cv2.VideoCapture(video)
	cap.set(cv2.CAP_PROP_POS_FRAMES, so_khung)
	ok, khung = cap.read()
	cap.release()
	return khung if ok else None


def tao_doan_thu(video, tu, dai, fps, nhan_vat, thu_muc):
	"""
	Tao clip thu = [K khung mau cua K nhan vat] + [doan tu..tu+dai].
	Nho vay moi nhan vat deu co khuon mat mau o khung 0..K-1, du ho xuat hien o dau trong video.
	"""
	import cv2
	anh = []
	for i, nv in enumerate(nhan_vat):
		khung = doc_khung(video, int(round(float(nv['giay']) * fps)))
		if khung is None:
			loi('Khong doc duoc khung o giay %s cua "%s".' % (nv['giay'], nv.get('ten', '?')))
		duong = os.path.join(thu_muc, 'mau_%d.png' % i)
		cv2.imwrite(duong, khung)
		anh.append(duong)
	h, w = khung.shape[:2]
	vao = []
	loc = ''
	for i, duong in enumerate(anh):
		vao += [ '-i', duong ]
		loc += '[%d:v]scale=%d:%d,setsar=1,format=yuv420p,setpts=N/(%s*TB)[m%d];' % (i, w, h, fps, i)
	k = len(anh)
	vao += [ '-ss', str(tu), '-t', str(dai), '-i', video ]
	loc += '[%d:v]scale=%d:%d,setsar=1,format=yuv420p,fps=%s,setpts=N/(%s*TB)[s];' % (k, w, h, fps, fps)
	loc += ''.join('[m%d]' % i for i in range(k)) + '[s]concat=n=%d:v=1:a=0[v]' % (k + 1)
	dich = os.path.join(thu_muc, 'doan_thu.mp4')
	subprocess.run([ 'ffmpeg', '-v', 'error', '-y', *vao, '-filter_complex', loc, '-map', '[v]',
		'-r', str(fps), '-c:v', 'libx264', '-crf', '14', '-preset', 'veryfast', dich ], check = True)
	return dich, k


def hoan_thien_thu(da_xu_ly, video, tu, dai, k, dau_ra):
	"""Cat bo K khung mau o dau va ghep lai am thanh goc cua doan thu."""
	subprocess.run([ 'ffmpeg', '-v', 'error', '-y', '-i', da_xu_ly, '-ss', str(tu), '-t', str(dai), '-i', video,
		'-filter_complex', '[0:v]trim=start_frame=%d,setpts=PTS-STARTPTS[v]' % k,
		'-map', '[v]', '-map', '1:a?', '-c:v', 'libx264', '-crf', '16', '-preset', 'veryfast',
		'-c:a', 'aac', '-shortest', dau_ra ], check = True)


def them_vien(anh, thu_muc, i):
	"""Anh chup can mat qua sat thuong khong nhan duoc -> them vien xam 25% cho chac."""
	import cv2
	im = cv2.imread(anh)
	if im is None:
		loi('Khong doc duoc anh: ' + anh)
	v = int(max(im.shape[:2]) * 0.25)
	im = cv2.copyMakeBorder(im, v, v, v, v, cv2.BORDER_CONSTANT, value = (128, 128, 128))
	dich = os.path.join(thu_muc, 'nguon_%d.png' % i)
	cv2.imwrite(dich, im)
	return dich


def lam_tron_do_giong(gia_tri):
	"""FaceFusion chi nhan 0.0..1.0 theo buoc 0.05 (vd 0.42 -> 0.4)."""
	return round(min(1.0, max(0.0, float(gia_tri))) * 20) / 20


def dung_coreml(cau_hinh):
	"""Mac: FaceFusion mac dinh chon CoreML khi 'gpu' de trong."""
	gpu = cau_hinh.get('gpu') or ''
	return gpu == 'coreml' or (not gpu and sys.platform == 'darwin')


def lam_nong_coreml():
	"""
	CoreML bien dich model vao thu muc .caches. Neu nhieu luong cung bien dich 1 model
	thi bi loi "Error copying compiled model to cache path" -> FaceFusion bao
	"loading model ... failed". Bien dich truoc tung model mot (lan sau doc tu cache, rat nhanh).
	"""
	ma = (
		'import glob, os, sys\n'
		'from onnxruntime import InferenceSession\n'
		'from facefusion.execution import create_inference_providers\n'
		'providers = create_inference_providers(0, [ "coreml" ])\n'
		'# duong dan tuyet doi giong FaceFusion: cache key CoreML phu thuoc duong dan model\n'
		'for model in sorted(glob.glob(os.path.abspath(".assets/models/*.onnx"))):\n'
		'\ttry:\n'
		'\t\tInferenceSession(model, providers = providers)\n'
		'\texcept Exception as e:\n'
		'\t\tprint("[CANH BAO] Khong bien dich duoc " + model + ": " + str(e)[:200], file = sys.stderr)\n'
	)
	print('Chuan bi model CoreML (lan dau hoi lau)...')
	subprocess.run([ sys.executable, '-c', ma ], cwd = THU_MUC_FF)


def chay_facefusion(nguon, dich, dau_ra, nv, so_khung, cau_hinh, lam_net, mat_mau):
	coreml = dung_coreml(cau_hinh)
	if coreml:
		lam_nong_coreml()
	kq = goi_facefusion(nguon, dich, dau_ra, nv, so_khung, cau_hinh, lam_net, mat_mau)
	if coreml and (kq.returncode != 0 or not os.path.isfile(dau_ra)):
		print('\nFaceFusion loi, co the do model moi tai chua bien dich CoreML -> thu lai 1 lan...')
		lam_nong_coreml()
		kq = goi_facefusion(nguon, dich, dau_ra, nv, so_khung, cau_hinh, lam_net, mat_mau)
	if kq.returncode != 0 or not os.path.isfile(dau_ra):
		loi('FaceFusion bao loi o nhan vat "%s". Xem thong bao phia tren.\n'
			'  - "no source face detected": anh mat nguon khong ro, hay dung anh chinh dien, du sang.\n'
			'  - "loading model ... failed" tren Mac: dat "gpu": "cpu" trong cau_hinh.json.\n'
			'  - Ket qua khong doi mat nao: kiem tra lai "giay"/"vi_tri" bang lenh xem.' % nv.get('ten', '?'))


def goi_facefusion(nguon, dich, dau_ra, nv, so_khung, cau_hinh, lam_net, mat_mau):
	"""mat_mau: mat mau cua moi nhan vat trong video goc, cho luat doc quyen trong ff_chay.py."""
	lenh = [
		sys.executable, os.path.join(THU_MUC_TOOL, 'ff_chay.py'), 'headless-run',
		'-s', nguon, '-t', dich, '-o', dau_ra,
		'--processors', 'face_swapper', *([ 'face_enhancer' ] if lam_net else []),
		'--face-swapper-model', cau_hinh.get('model', 'hyperswap_1a_256'),
		'--face-selector-mode', 'reference',
		'--face-selector-order', 'left-right',
		'--reference-frame-number', str(so_khung),
		'--reference-face-position', str(int(nv['vi_tri'])),
		'--reference-face-distance', str(lam_tron_do_giong(nv.get('do_giong', cau_hinh.get('do_giong', 0.3)))),
		'--face-mask-types', 'box', 'occlusion',
		# lap khung bi mat phat hien mat (noi suy vi tri tu khung truoc/sau) -> bot chop
		'--face-tracker-score', str(min(0.5, lam_tron_do_giong(cau_hinh.get('theo_doi', 0.3)))),
		'--output-video-quality', str(cau_hinh.get('chat_luong', 90)),
		'--output-video-preset', 'medium',
		'--execution-thread-count', str(cau_hinh.get('so_luong', 4)),
		'--log-level', 'info',
	]
	if lam_net:
		lenh += [ '--face-enhancer-model', 'gfpgan_1.4', '--face-enhancer-blend', '70' ]
	if cau_hinh.get('gpu'):
		lenh += [ '--execution-providers', cau_hinh['gpu'] ]
	moi_truong = dict(os.environ, DOIMAT_MAT_MAU = json.dumps(mat_mau))
	return subprocess.run(lenh, cwd = THU_MUC_FF, env = moi_truong)


def lenh_doi(tham_so):
	kiem_tra_moi_truong()
	file_cau_hinh = os.path.abspath(tham_so.cau_hinh)
	if not os.path.isfile(file_cau_hinh):
		loi('Khong thay file cau hinh: ' + file_cau_hinh)
	goc = os.path.dirname(file_cau_hinh)
	with open(file_cau_hinh, encoding = 'utf-8') as f:
		cau_hinh = json.load(f)

	video = duong_dan(goc, cau_hinh['video'])
	dau_ra = duong_dan(goc, cau_hinh.get('dau_ra', 'ket_qua.mp4'))
	nhan_vat = cau_hinh.get('nhan_vat', [])
	if not os.path.isfile(video):
		loi('Khong thay video: ' + video)
	if not nhan_vat:
		loi('Chua khai bao nhan vat nao trong cau_hinh.json.')
	for nv in nhan_vat:
		nv['anh_mat'] = duong_dan(goc, nv['anh_mat'])
		if not os.path.isfile(nv['anh_mat']):
			loi('Khong thay anh mat cua "%s": %s' % (nv.get('ten', '?'), nv['anh_mat']))
		if 'giay' not in nv or 'vi_tri' not in nv:
			loi('Nhan vat "%s" thieu "giay" hoac "vi_tri".' % nv.get('ten', '?'))

	fps = lay_fps(video)
	tam = tempfile.mkdtemp(prefix = 'doimat_')
	bat_dau = time.time()
	try:
		hien_tai = video
		khung_mau = [ int(round(float(nv['giay']) * fps)) for nv in nhan_vat ]
		ra_cuoi = dau_ra
		if tham_so.thu:
			goc_ra, duoi = os.path.splitext(dau_ra)
			dau_ra = '%s_thu_%ss%s' % (goc_ra, int(tham_so.tu), duoi)
			print('Che do thu: lam doan %ss tu giay %s...' % (tham_so.thu, tham_so.tu))
			hien_tai, k = tao_doan_thu(video, tham_so.tu, tham_so.thu, fps, nhan_vat, tam)
			khung_mau = list(range(k))
			ra_cuoi = os.path.join(tam, 'thu_xong.mp4')

		# Mat mau lay tu video GOC (truoc khi doi) de so "ai giong nhat" cho dung o moi luot
		video_goc = hien_tai
		ds_mau = [ [ khung_mau[j], int(n['vi_tri']) ] for j, n in enumerate(nhan_vat) ]

		for i, nv in enumerate(nhan_vat):
			cuoi = i == len(nhan_vat) - 1
			ra = ra_cuoi if cuoi else os.path.join(tam, 'buoc_%d.mp4' % (i + 1))
			print('\n=== [%d/%d] Doi mat: %s (giay %s, vi_tri %s) ===' % (i + 1, len(nhan_vat), nv.get('ten', 'nhan vat %d' % (i + 1)), nv['giay'], nv['vi_tri']))
			nguon = them_vien(nv['anh_mat'], tam, i)
			mat_mau = { 'video': video_goc, 'mau': ds_mau, 'luot': i }
			chay_facefusion(nguon, hien_tai, ra, nv, khung_mau[i], cau_hinh, cuoi and cau_hinh.get('lam_net_mat', False), mat_mau)
			hien_tai = ra

		if tham_so.thu:
			hoan_thien_thu(ra_cuoi, video, tham_so.tu, tham_so.thu, k, dau_ra)
	finally:
		shutil.rmtree(tam, ignore_errors = True)

	phut = (time.time() - bat_dau) / 60
	print('\nXONG sau %.1f phut. File ket qua: %s' % (phut, dau_ra))


# ------------------------------------------------------------------ main

def main():
	p = argparse.ArgumentParser(description = 'Doi mat nhieu nhan vat trong video bang FaceFusion')
	sub = p.add_subparsers(dest = 'lenh', required = True)

	x = sub.add_parser('xem', help = 'Xuat khung hinh co danh so khuon mat')
	x.add_argument('--video', required = True)
	x.add_argument('--giay', type = float, required = True, help = 'Thoi diem (giay) can xem')
	x.add_argument('--luu', help = 'Ten file anh luu ra')
	x.add_argument('--gpu', help = 'cuda / directml / coreml (bo trong = CPU)')

	d = sub.add_parser('doi', help = 'Doi mat theo cau_hinh.json')
	d.add_argument('--cau-hinh', default = 'cau_hinh.json')
	d.add_argument('--thu', type = float, help = 'Chi lam N giay de chay thu')
	d.add_argument('--tu', type = float, default = 0, help = 'Giay bat dau cua doan chay thu (mac dinh 0)')

	tham_so = p.parse_args()
	if tham_so.lenh == 'xem':
		lenh_xem(tham_so)
	else:
		lenh_doi(tham_so)


if __name__ == '__main__':
	main()
