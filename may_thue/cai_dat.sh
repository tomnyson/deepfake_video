#!/usr/bin/env bash
# Cai dat tren may thue (image nvidia/cuda Ubuntu): Python 3.12 qua uv, FaceFusion 3.9.2 + onnxruntime-gpu cuda@12.
# Engine do app gui len /doimat/app/engine. Ket qua: /doimat/trang_thai = san_sang | loi_cai.
set -Eeuo pipefail
D="${DOIMAT_THU_MUC:-/doimat}"
exec >> "$D/cai_dat.log" 2>&1
echo dang_cai > "$D/trang_thai"
trap 'echo loi_cai > "$D/trang_thai"' ERR

if [ -x "$D/venv/bin/python" ] && grep -q san_sang "$D/da_cai" 2>/dev/null; then
  echo san_sang > "$D/trang_thai"; exit 0
fi

# onstart dang cai curl bang apt luc may moi len: cho dau curl_xong de khong tranh khoa dpkg
for _ in $(seq "${DOIMAT_CHO_CURL:-300}"); do [ -f "$D/curl_xong" ] && break; sleep 1; done
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -y -q --no-install-recommends git ffmpeg curl ca-certificates
command -v uv >/dev/null || curl -LsSf https://astral.sh/uv/install.sh | sh
export PATH="$HOME/.local/bin:$PATH"
uv python install 3.12
[ -x "$D/venv/bin/python" ] || uv venv --seed -p 3.12 "$D/venv"
[ -d "$D/app/facefusion" ] || git clone --depth 1 --branch 3.9.2 https://github.com/facefusion/facefusion.git "$D/app/facefusion"
# shellcheck disable=SC1091
. "$D/venv/bin/activate"
( cd "$D/app/facefusion" && python install.py cuda@12 --skip-conda )
( cd "$D/app" && python -m engine.cli kiem_tra --log "$D/kiem_tra.log" ) | tee "$D/kiem_tra.jsonl"
grep -q '"cuda"' "$D/kiem_tra.jsonl"
echo san_sang > "$D/da_cai"
echo san_sang > "$D/trang_thai"
