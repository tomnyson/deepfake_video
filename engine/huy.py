"""
Huy qua stdin (dung chung Mac/Windows): app ghi "huy" hoac dong stdin.

Windows khong co SIGTERM "mem" (Node chi giet cung), nen app khong dung tin hieu. Luong theo doi:
giet tien trinh con da dang ky (FaceFusion) roi ngat luong chinh -> finally don thu muc tam.
"""

import _thread
import os
import signal
import subprocess
import sys
import threading
from typing import Callable, Dict, List, TextIO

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


def _cac_con_chau(pid: int) -> List[int]:
	"""POSIX: moi tien trinh con chau cua pid (lay truoc khi giet, vi con mo coi se doi cha)."""
	try:
		ra = subprocess.run([ 'ps', '-A', '-o', 'pid=', '-o', 'ppid=' ], capture_output = True, text = True,
			stdin = subprocess.DEVNULL, timeout = 5).stdout
	except (OSError, subprocess.SubprocessError):
		return []
	con: Dict[int, List[int]] = {}
	for dong in ra.splitlines():
		phan = dong.split()
		if len(phan) == 2 and phan[0].isdigit() and phan[1].isdigit():
			con.setdefault(int(phan[1]), []).append(int(phan[0]))
	ket, cho = [], [ pid ]
	while cho:
		for c in con.get(cho.pop(), []):
			ket.append(c)
			cho.append(c)
	return ket


def giet_cay(pid: int) -> None:
	"""Giet tien trinh va moi con chau (FaceFusion chay ffmpeg lam con: chi kill FaceFusion thi ffmpeg van ghi khung)."""
	if sys.platform == 'win32':
		subprocess.run([ 'taskkill', '/T', '/F', '/PID', str(pid) ], stdin = subprocess.DEVNULL, capture_output = True,
			creationflags = getattr(subprocess, 'CREATE_NO_WINDOW', 0))
		return
	for p in [ pid, *_cac_con_chau(pid) ]:
		try:
			os.kill(p, signal.SIGKILL)
		except OSError:
			pass
