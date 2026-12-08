"""
Huy qua stdin (dung chung Mac/Windows): app ghi "huy" hoac dong stdin.

Windows khong co SIGTERM "mem" (Node chi giet cung), nen app khong dung tin hieu. Luong theo doi:
giet tien trinh con da dang ky (FaceFusion) roi ngat luong chinh -> finally don thu muc tam.
"""

import _thread
import threading
from typing import Callable, List, TextIO

da_huy = threading.Event()
_khoa = threading.Lock()
_ham_huy: List[Callable[[], None]] = []


def dang_ky(ham: Callable[[], None]) -> Callable[[], None]:
	with _khoa:
		_ham_huy.append(ham)

	def bo() -> None:
		with _khoa:
			if ham in _ham_huy:
				_ham_huy.remove(ham)
	return bo


def yeu_cau_huy() -> None:
	with _khoa:
		if da_huy.is_set():
			return
		da_huy.set()
		cac_ham = list(_ham_huy)
	# ngat TRUOC khi giet con: luong chinh dang chan o read() se nhan KeyboardInterrupt ngay khi pipe dong.
	# Chi 1 nguon ngat duy nhat -> khong co KeyboardInterrupt thu hai cat ngang finally don tam.
	o_luong_chinh = threading.current_thread() is threading.main_thread()
	if not o_luong_chinh:
		_thread.interrupt_main()
	for ham in cac_ham:
		try:
			ham()
		except OSError:
			pass  # tien trinh con da tu thoat
	if o_luong_chinh:  # goi tu luong chinh: ngat ngay se bo qua viec giet con
		_thread.interrupt_main()


def theo_doi(luong: TextIO) -> threading.Thread:
	def chay() -> None:
		for dong in iter(luong.readline, ''):
			if dong.strip() == 'huy':
				break
		yeu_cau_huy()  # "huy" hoac EOF (app chet) deu la huy
	t = threading.Thread(target = chay, name = 'theo_doi_huy', daemon = True)
	t.start()
	return t
