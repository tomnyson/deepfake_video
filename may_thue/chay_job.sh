#!/usr/bin/env bash
# Chay engine doi mat tren may thue, tach khoi phien SSH. Su kien JSON-lines -> job/su_kien.jsonl,
# PID engine -> job/pid (app huy bang kill -TERM), xong -> ghi gio vao $D/xong.
# Khong dung --huy-qua-stdin: duoi nohup stdin da dong = huy ngay.
set -euo pipefail
D="${DOIMAT_THU_MUC:-/doimat}"
export DOIMAT_J="$D/job" DOIMAT_D="$D" DOIMAT_TS="$1"
export DOIMAT_PY="${DOIMAT_PYTHON_XA:-$D/venv/bin/python}"
rm -f "$D/xong" "$D/da_tai_ve" "$DOIMAT_J/pid"
cd "$D/app"
nohup bash -c '
"$DOIMAT_PY" -m engine.cli doi --tham-so "$DOIMAT_TS" --log "$DOIMAT_J/doi.log" > "$DOIMAT_J/su_kien.jsonl" 2>> "$DOIMAT_J/loi.txt" &
echo $! > "$DOIMAT_J/pid"
wait $! || true
date +%s > "$DOIMAT_D/xong"
' > /dev/null 2>&1 < /dev/null &
