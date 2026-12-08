from engine.ff_chay import bo_qua_tham_chieu


def test_khung_tham_chieu_khong_co_mat_van_chay_luat():
	"""FaceFusion chi goi find_match_faces khi co mat tham chieu; luat cua ta khong dung tham chieu."""
	boc = bo_qua_tham_chieu(lambda faces, position = 0: faces[position] if len(faces) > position else None)
	assert boc([], 0)
	assert boc([ 'mat' ], 0) == 'mat'
