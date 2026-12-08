"""Pipeline doi mat theo ket qua quet: moi nguoi duoc gan anh = 1 luot FaceFusion."""

import json
import os
import shutil
import tempfile
import time
from typing import Callable, Dict, List

import cv2

from engine import goi_ff
from engine.doan_thu import chuyen_mp4, hoan_thien_thu, tao_doan_thu
from engine.giao_thuc import (FACEFUSION_LOI, KHONG_GHI_DUOC_KET_QUA, KHONG_THAY_MAT_NGUON, LoiEngine, THAM_SO_SAI,
	VIDEO_KHONG_DOC_DUOC)
from engine.tien_do import doc_dong
from engine.tien_ich import doc_anh, ghi_anh, lay_fps

BaoTienDo = Callable[[dict], None]
TIEN_TO_TAM = 'doimat_'
RAC_CU_HON = 12 * 3600  # thu muc tam cua lan chay bi giet (SIGKILL / taskkill /F) cu hon 12 gio


def _doc_quet(duong_dan: str) -> dict:
	try:
		with open(duong_dan, encoding = 'utf-8') as f:
			return json.load(f)
	except (OSError, ValueError) as loi:
		raise LoiEngine(THAM_SO_SAI, 'Khong doc duoc ket qua quet: %s' % loi)


def gop_nguoi(nguoi: List[dict], gop: List[List[str]]) -> Dict[str, dict]:
	"""Tra id -> nguoi sau khi gop. Moi danh sach gop thanh nguoi mang id phan tu dau."""
	theo_id = { n['id']: n for n in nguoi }
	for ds in gop or []:
		if len(ds) < 2 or any(ma not in theo_id for ma in ds):
			raise LoiEngine(THAM_SO_SAI, 'Danh sach gop khong hop le: %s' % ds)
		dau = theo_id[ds[0]]
		theo_id[ds[0]] = { **dau,
			'so_lan': sum(theo_id[ma]['so_lan'] for ma in ds),
			'exemplars': [ ex for ma in ds for ex in theo_id[ma]['exemplars'] ] }
		for ma in ds[1:]:
			del theo_id[ma]
	return theo_id


def _kiem_tra_job(job: dict, theo_id: Dict[str, dict]) -> List[dict]:
	gan = job.get('gan') or {}
	if not gan:
		raise LoiEngine(THAM_SO_SAI, 'Chua gan anh mat moi cho nguoi nao')
	for ma, anh in gan.items():
		if ma not in theo_id:
			raise LoiEngine(THAM_SO_SAI, 'Khong co nguoi "%s" trong ket qua quet (hoac da bi gop)' % ma)
		if not os.path.isfile(anh):
			raise LoiEngine(KHONG_THAY_MAT_NGUON, 'Khong thay anh mat moi: ' + anh)
	if not os.path.isfile(job.get('video') or ''):
		raise LoiEngine(VIDEO_KHONG_DOC_DUOC, 'Khong thay video: %s' % job.get('video'))
	return sorted((theo_id[ma] for ma in gan), key = lambda n: -n['so_lan'])


def _them_vien(anh: str, dich: str) -> str:
	"""Anh chup can mat qua sat thuong khong nhan duoc -> them vien xam 25%."""
	im = doc_anh(anh)
	if im is None:
		raise LoiEngine(KHONG_THAY_MAT_NGUON, 'Khong doc duoc anh: ' + anh)
	v = int(max(im.shape[:2]) * 0.25)
	ghi_anh(dich, cv2.copyMakeBorder(im, v, v, v, v, cv2.BORDER_CONSTANT, value = (128, 128, 128)))
	return dich


def _ghi_file_luot(thu_muc: str, i: int, ma: str, do_giong: float, theo_id: Dict[str, dict], quet: dict) -> str:
	nhom = { k: n['exemplars'] for k, n in theo_id.items() }
	if quet.get('nguoi_it', {}).get('exemplars'):
		nhom['_it'] = quet['nguoi_it']['exemplars']
	duong_dan = os.path.join(thu_muc, 'luot_%d.json' % i)
	with open(duong_dan, 'w', encoding = 'utf-8') as f:
		json.dump({ 'luot': ma, 'do_giong': do_giong, 'nhom': nhom }, f)
	return duong_dan


def _ten_dau_ra(job: dict) -> str:
	dau_ra = os.path.abspath(job['dau_ra'])
	if job.get('thu'):
		goc, duoi = os.path.splitext(dau_ra)
		dau_ra = '%s_thu_%ds%s' % (goc, int(job['thu']['tu']), duoi)
	return dau_ra


def don_rac(thu_muc_tam: str, dang_ghi: str) -> None:
	"""Lan chay bi giet cung khong kip chay finally: xoa thu muc tam cu va file .dang_ghi cua chinh dau ra nay."""
	han = time.time() - RAC_CU_HON
	for ten in os.listdir(thu_muc_tam):
		duong_dan = os.path.join(thu_muc_tam, ten)
		if ten.startswith(TIEN_TO_TAM) and os.path.isdir(duong_dan) and os.path.getmtime(duong_dan) < han:
			shutil.rmtree(duong_dan, ignore_errors = True)
	if os.path.exists(dang_ghi):
		os.remove(dang_ghi)


def _cung_file(a: str, b: str) -> bool:
	return os.path.normcase(os.path.abspath(a)) == os.path.normcase(os.path.abspath(b)) or (
		os.path.exists(a) and os.path.exists(b) and os.path.samefile(a, b))


def chay_job(job: dict, bao_tien_do: BaoTienDo, file_log: str) -> str:
	quet = _doc_quet(job.get('quet', ''))
	theo_id = gop_nguoi(quet.get('nguoi', []), job.get('gop') or [])
	cac_luot = _kiem_tra_job(job, theo_id)
	video = os.path.abspath(job['video'])
	dau_ra = _ten_dau_ra(job)
	if _cung_file(video, dau_ra):
		raise LoiEngine(THAM_SO_SAI, 'File ket qua trung video goc, chon ten khac: ' + dau_ra)
	dang_ghi = os.path.splitext(dau_ra)[0] + '.dang_ghi.mp4'
	os.makedirs(os.path.dirname(dau_ra), exist_ok = True)
	don_rac(tempfile.gettempdir(), dang_ghi)
	tam = tempfile.mkdtemp(prefix = TIEN_TO_TAM)
	xong = False
	try:
		_chay_cac_luot(job, quet, theo_id, cac_luot, video, dang_ghi, tam, bao_tien_do, file_log)
		xong = True
		_doi_ten_ket_qua(dang_ghi, dau_ra)
	finally:
		shutil.rmtree(tam, ignore_errors = True)
		if not xong and os.path.exists(dang_ghi):
			os.remove(dang_ghi)
	return dau_ra


def _doi_ten_ket_qua(dang_ghi: str, dau_ra: str) -> None:
	"""Doi ten loi (Windows: file cu dang mo trong trinh phat) -> giu ket qua, khong xoa ban render."""
	try:
		os.replace(dang_ghi, dau_ra)
	except OSError as loi:
		raise LoiEngine(KHONG_GHI_DUOC_KET_QUA, 'Khong ghi duoc %s (%s). Ket qua da luu tai: %s' % (dau_ra, loi, dang_ghi))


def _chay_cac_luot(job, quet, theo_id, cac_luot, video, dang_ghi, tam, bao_tien_do, file_log) -> None:
	hien_tai = video
	khung_mau = [ n['tham_chieu']['khung'] for n in cac_luot ]
	thu = job.get('thu')
	if thu:
		hien_tai, k = tao_doan_thu(video, thu['tu'], thu['dai'], lay_fps(video), khung_mau, tam)
		khung_mau = list(range(k))
	# FaceFusion bat output cung duoi voi target: moi luot ghi theo duoi cua nguon (.mov -> .mov)
	duoi = os.path.splitext(hien_tai)[1].lower()
	ra_cuoi = dang_ghi if not thu and duoi == '.mp4' else os.path.join(tam, 'xong' + duoi)
	so_luot = len(cac_luot)
	for i, nguoi in enumerate(cac_luot):
		ma = nguoi['id']
		cuoi = i == so_luot - 1
		ra = ra_cuoi if cuoi else os.path.join(tam, 'buoc_%d%s' % (i + 1, duoi))
		do_giong = float((job.get('do_giong_rieng') or {}).get(ma, job.get('do_giong', 0.4)))
		nguon = _them_vien(job['gan'][ma], os.path.join(tam, 'nguon_%d.png' % i))
		# face_enhancer cung qua luat chon -> moi luot chi lam net mat cua nguoi do: bat o moi luot
		lenh = goi_ff.tao_lenh(nguon, hien_tai, ra, khung_mau[i], int(nguoi['tham_chieu']['vi_tri']), do_giong,
			bool(job.get('lam_net_mat')), job, tam)
		file_luot = _ghi_file_luot(tam, i, ma, do_giong, theo_id, quet)
		if goi_ff.dung_coreml(job.get('gpu') or ''):
			bao_tien_do({ 'buoc': 'lam_nong' })

		def khi_co_dong(dong, luot = i + 1, ma = ma):
			cap = doc_dong(dong)
			if cap:
				bao_tien_do({ 'buoc': 'doi', 'luot': luot, 'so_luot': so_luot, 'nguoi': ma, 'xong': cap[0], 'tong': cap[1] })

		if not goi_ff.chay_luot(lenh, file_luot, file_log, khi_co_dong, job.get('gpu') or ''):
			raise LoiEngine(FACEFUSION_LOI, 'FaceFusion loi o nguoi %s. Xem log: %s' % (ma, file_log))
		hien_tai = ra
	if thu:
		hoan_thien_thu(ra_cuoi, video, thu['tu'], thu['dai'], len(khung_mau), dang_ghi)
	elif ra_cuoi != dang_ghi:
		chuyen_mp4(ra_cuoi, dang_ghi)
