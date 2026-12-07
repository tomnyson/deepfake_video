from engine.tien_do import doc_dong


def test_doc_dong_processing():
	dong = "processing:  45%|====      | 41/92 [00:04<00:04, 11.36frame/s, execution_providers=['coreml']]"
	assert doc_dong(dong) == (41, 92)


def test_bo_qua_dong_khac():
	assert doc_dong('analysing:  67%|======    | 62/92 [00:04<00:01, 22.35frame/s, rate=0]') is None
	assert doc_dong('') is None
	assert doc_dong('[FACEFUSION.CORE] processing step 1 of 1') is None
