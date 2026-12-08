#!/usr/bin/env bash
# Canh gac tren may thue: tu tra may (DELETE instance bang key rieng cua may) khi
#  (a) job xong 30 phut ma app chua tai ket qua ve, (b) tien da ton > 1.5 x gioi han,
#  (c) het gio giu may sau chay thu, (d) cai dat loi.
D="${DOIMAT_THU_MUC:-/doimat}"
CHU_KY="${DOIMAT_CHU_KY:-30}"
if [ -z "${CONTAINER_API_KEY:-}" ] && [ -f "$D/.env_vast" ]; then
  # shellcheck disable=SC1091
  . "$D/.env_vast"
fi

doc() { [ -f "$D/$1" ] && tr -d '[:space:]' < "$D/$1" || true; }

tra_may() {
  echo "$(date +%s) tra may: $1" >> "$D/canh_gac.log"
  curl -s -X DELETE -H "Authorization: Bearer $CONTAINER_API_KEY" \
    "${DOIMAT_VAST_URL:-https://console.vast.ai/api/v0}/instances/$CONTAINER_ID/" >> "$D/canh_gac.log" 2>&1
}

# In ly do neu phai tra may, khong in gi neu chua
ly_do() {
  local now xong bat gia gh giu
  now=$(date +%s)
  xong=$(doc xong); bat=$(doc bat_dau); gia=$(doc gia_gio); gh=$(doc gioi_han); giu=$(doc giu_den)
  if [ "$(doc trang_thai)" = "loi_cai" ]; then echo "cai dat loi"; return; fi
  if [ -n "$xong" ] && [ ! -f "$D/da_tai_ve" ] && [ $((now - xong)) -gt 1800 ]; then
    echo "job xong 30 phut chua tai ve"; return
  fi
  if [ -n "$giu" ] && [ "$now" -gt "$giu" ]; then echo "het gio giu may"; return; fi
  if [ -n "$bat" ] && [ -n "$gia" ] && [ -n "$gh" ] &&
    awk -v n="$now" -v b="$bat" -v g="$gia" -v h="$gh" 'BEGIN { exit !((n - b) / 3600 * g > 1.5 * h) }'; then
    echo "vuot 1.5 x gioi han tien"; return
  fi
}

while true; do
  LY_DO=$(ly_do)
  if [ -n "$LY_DO" ]; then tra_may "$LY_DO"; exit 0; fi
  [ "$CHU_KY" = "0" ] && exit 0
  sleep "$CHU_KY"
done
