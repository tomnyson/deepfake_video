#!/usr/bin/env bash
# Canh gac tren may thue: tu tra may (DELETE instance bang key rieng cua may) khi
#  (a) job xong 30 phut ma app chua tai ket qua ve, (b) tien da ton > 1.5 x gioi han,
#  (c) het gio giu may sau chay thu, (d) cai dat loi,
#  (e) app mat lien lac (nhip tim $D/song cu hon DOIMAT_HAN_SONG giay) va khong co job dang chay.
# Tra may: thu lai mai den khi vast.ai nhan; khong bao gio bo cuoc.
D="${DOIMAT_THU_MUC:-/doimat}"
CHU_KY="${DOIMAT_CHU_KY:-30}"
if [ -z "${CONTAINER_API_KEY:-}" ] && [ -f "$D/.env_vast" ]; then
  # shellcheck disable=SC1091
  . "$D/.env_vast"
fi

doc() { [ -f "$D/$1" ] && tr -d '[:space:]' < "$D/$1" || true; }

cai_curl() {
  command -v curl > /dev/null 2>&1 && return 0
  apt-get update -qq >> "$D/canh_gac.log" 2>&1
  DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends curl ca-certificates >> "$D/canh_gac.log" 2>&1
}

# Xoa may; thu lai den khi vast.ai nhan (2xx) hoac may da mat (404)
tra_may() {
  local ma
  echo "$(date +%s) tra may: $1" >> "$D/canh_gac.log"
  while true; do
    cai_curl
    ma=$(curl -s -o /dev/null -w '%{http_code}' --max-time 30 -X DELETE -H "Authorization: Bearer $CONTAINER_API_KEY" \
      "${DOIMAT_VAST_URL:-https://console.vast.ai/api/v0}/instances/$CONTAINER_ID/" 2>> "$D/canh_gac.log") || ma=000
    echo "$(date +%s) DELETE -> $ma" >> "$D/canh_gac.log"
    case "$ma" in 2??|404) return 0 ;; esac
    sleep "${DOIMAT_CHO_THU:-30}"
  done
}

job_dang_chay() {
  local p
  p=$(doc job/pid)
  [ -n "$p" ] && [ ! -f "$D/xong" ] && kill -0 "$p" 2> /dev/null
}

# In ly do neu phai tra may, khong in gi neu chua
ly_do() {
  local now xong bat gia gh giu song
  now=$(date +%s)
  xong=$(doc xong); bat=$(doc bat_dau); gia=$(doc gia_gio); gh=$(doc gioi_han); giu=$(doc giu_den)
  if [ "$(doc trang_thai)" = "loi_cai" ]; then echo "cai dat loi"; return; fi
  if [ -n "$xong" ] && [ ! -f "$D/da_tai_ve" ] && [ $((now - xong)) -gt 1800 ]; then
    echo "job xong 30 phut chua tai ve"; return
  fi
  if [ -n "$giu" ] && [ "$now" -gt "$giu" ]; then echo "het gio giu may"; return; fi
  song=$(doc song)
  if [ -n "$song" ] && [ $((now - song)) -gt "${DOIMAT_HAN_SONG:-900}" ] && ! job_dang_chay; then
    echo "app mat lien lac"; return
  fi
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
