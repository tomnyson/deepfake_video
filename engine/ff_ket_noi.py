"""Ket noi FaceFusion de phat hien + nhan dien khuon mat (dung cho quet va kiem_anh)."""

import os
import sys
from typing import List

import numpy

from engine.giao_thuc import CHUA_CAI_DAT, FACEFUSION_LOI, LoiEngine, THAM_SO_SAI
from engine.gom_nguoi import MatPhatHien
from engine.tien_ich import THU_MUC_FF

_da_khoi_tao = False


def _nap_facefusion() -> None:
	if not os.path.isfile(os.path.join(THU_MUC_FF, 'facefusion.py')):
		raise LoiEngine(CHUA_CAI_DAT, 'Chua cai FaceFusion o ' + THU_MUC_FF)
	if THU_MUC_FF not in sys.path:
		sys.path.insert(0, THU_MUC_FF)


def gpu_co_san() -> List[str]:
	"""Dung danh sach FaceFusion chap nhan cho --execution-providers."""
	_nap_facefusion()
	from facefusion.execution import get_available_execution_providers
	return list(get_available_execution_providers())


def kiem_gpu(gpu: str) -> None:
	"""gpu sai -> argparse cua FaceFusion goi sys.exit(2) khong loi nao: bat truoc, bao THAM_SO_SAI."""
	if gpu and gpu not in gpu_co_san():
		raise LoiEngine(THAM_SO_SAI, 'May nay khong co "%s". Co: %s' % (gpu, ', '.join(gpu_co_san())))


def khoi_tao(gpu: str = '') -> None:
	global _da_khoi_tao
	if _da_khoi_tao:
		return
	_nap_facefusion()
	kiem_gpu(gpu)
	os.chdir(THU_MUC_FF)
	from facefusion import face_classifier, face_detector, face_landmarker, face_recognizer, state_manager
	from facefusion.args import apply_args
	from facefusion.program import create_program

	tham_so = [ 'headless-run', '--face-selector-order', 'left-right', '--face-detector-score', '0.5' ]
	if gpu:
		tham_so += [ '--execution-providers', gpu ]
	apply_args(vars(create_program().parse_args(tham_so)), state_manager.init_item)
	for module in (face_detector, face_landmarker, face_recognizer, face_classifier):
		if not module.pre_check():
			raise LoiEngine(FACEFUSION_LOI, 'Khong tai duoc model cua FaceFusion (kiem tra mang)')
	_da_khoi_tao = True


def tinh_do_nghieng(landmark_5: numpy.ndarray) -> float:
	mat_trai, mat_phai, mui = landmark_5[0], landmark_5[1], landmark_5[2]
	giua_mat = (mat_trai[0] + mat_phai[0]) / 2
	return float(abs(mui[0] - giua_mat) / max(abs(mat_phai[0] - mat_trai[0]), 1.0))


def doc_mat(khung_anh: numpy.ndarray, so_khung: int) -> List[MatPhatHien]:
	from facefusion.face_creator import get_static_faces
	from facefusion.face_selector import sort_and_filter_faces

	mat = sort_and_filter_faces([], get_static_faces([ khung_anh ]))
	return [
		MatPhatHien(
			khung = so_khung,
			vi_tri = vi_tri,
			bbox = tuple(float(v) for v in f.bounding_box),
			diem = float(f.score_set.get('detector', 0.0)),
			do_nghieng = tinh_do_nghieng(numpy.asarray(f.landmark_set.get('5/68'))),
			embedding = numpy.asarray(f.embedding_norm, dtype = numpy.float64),
		)
		for vi_tri, f in enumerate(mat)
	]
