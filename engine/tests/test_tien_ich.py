import subprocess

import numpy
import pytest

from engine.giao_thuc import LoiEngine, VIDEO_KHONG_DOC_DUOC
from engine.tien_ich import doc_anh, ghi_anh, lam_tron_buoc, lay_fps, ma_video


def test_doc_ghi_anh_duong_dan_unicode(tmp_path):
	duong_dan = tmp_path / 'ảnh mặt' / 'bà nội.png'
	duong_dan.parent.mkdir()
	anh = numpy.random.default_rng(1).integers(0, 255, (8, 8, 3), dtype = numpy.uint8)
	ghi_anh(str(duong_dan), anh)
	assert numpy.array_equal(doc_anh(str(duong_dan)), anh)


def test_doc_anh_khong_ton_tai(tmp_path):
	assert doc_anh(str(tmp_path / 'khong_co.png')) is None


@pytest.mark.parametrize('gia_tri, thap, cao, ky_vong', [
	(0.42, 0, 1, 0.4), (0.43, 0, 1, 0.45), (-1, 0, 1, 0.0), (0.7, 0, 0.5, 0.5)
])
def test_lam_tron_buoc(gia_tri, thap, cao, ky_vong):
	assert lam_tron_buoc(gia_tri, thap, cao) == pytest.approx(ky_vong)


def test_lay_fps_ntsc(tmp_path):
	video = tmp_path / 'ntsc.mp4'
	subprocess.run([ 'ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=64x64:rate=30000/1001',
		'-t', '1', str(video) ], check = True)
	assert abs(lay_fps(str(video)) - 29.97) < 0.01


def test_lay_fps_file_rac(tmp_path):
	video = tmp_path / 'rac.mp4'
	video.write_text('khong phai video')
	with pytest.raises(LoiEngine) as loi:
		lay_fps(str(video))
	assert loi.value.ma == VIDEO_KHONG_DOC_DUOC


def test_ma_video_on_dinh(tmp_path):
	video = tmp_path / 'v.mp4'
	video.write_bytes(b'a' * 1000)
	ma = ma_video(str(video))
	assert ma == ma_video(str(video)) and len(ma) == 16
	video.write_bytes(b'b' * 1000)
	assert ma_video(str(video)) != ma
