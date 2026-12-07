#!/usr/bin/env bash
# Cai dat tool doi mat cho macOS / Linux
set -e
cd "$(dirname "$0")"

command -v git >/dev/null || { echo "[LOI] Chua co git"; exit 1; }
# FaceFusion can Python 3.12 (python3 mac dinh co the la 3.13/3.14 -> loi onnxruntime)
PY=$(command -v python3.12 || true)
[ -n "$PY" ] || { echo "[LOI] Chua co Python 3.12 (macOS: brew install python@3.12 hoac uv python install 3.12)"; exit 1; }
command -v ffmpeg >/dev/null || { echo "[LOI] Chua co ffmpeg (macOS: brew install ffmpeg | Ubuntu: sudo apt install ffmpeg)"; exit 1; }

[ -d facefusion ] || git clone --depth 1 --branch 3.9.2 https://github.com/facefusion/facefusion.git facefusion
[ -d venv ] || "$PY" -m venv venv
source venv/bin/activate
python -m pip install --upgrade pip -q

if [ "$(uname)" = "Darwin" ]; then
	ORT=default          # Mac: tu dung CoreML
else
	echo "Chon: 1) NVIDIA CUDA 12   2) CPU"
	read -r CHON
	if [ "$CHON" = "1" ]; then ORT=cuda@12; else ORT=default; fi
fi

cd facefusion && python install.py "$ORT" --skip-conda && cd ..
echo "Xong! Doc HUONG_DAN.txt de biet cach dung."
