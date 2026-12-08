import os

import pytest


@pytest.fixture
def duong_dan_video_test():
	duong_dan = os.environ.get('DOIMAT_VIDEO_TEST')
	if not duong_dan or not os.path.isfile(duong_dan):
		pytest.skip('Can DOIMAT_VIDEO_TEST tro toi video that')
	return duong_dan


@pytest.fixture
def thu_muc_anh_test():
	thu_muc = os.environ.get('DOIMAT_ANH_TEST')
	if not thu_muc or not os.path.isdir(thu_muc):
		pytest.skip('Can DOIMAT_ANH_TEST tro toi thu muc co ba.png, me.png, con.png')
	return thu_muc
