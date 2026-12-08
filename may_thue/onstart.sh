# onstart cua may thue vast.ai (app gui nguyen van khi thue). Chua co script nao tren may luc nay.
# Ghi gio bat dau + key rieng cua may (de canh gac chay duoc trong phien SSH), cai curl (image
# nvidia/cuda khong co), roi cho app gui xong script (dau .da_gui).
# App khong gui script trong DOIMAT_CHO_SCRIPT giay (app chet, mat mang) -> may tu tra.
D="${DOIMAT_THU_MUC:-/doimat}"
mkdir -p "$D"
date +%s > "$D/bat_dau"
( umask 077; printf 'CONTAINER_ID=%s\nCONTAINER_API_KEY=%s\n' "$CONTAINER_ID" "$CONTAINER_API_KEY" > "$D/.env_vast" )
chmod 600 "$D/.env_vast"
nohup bash -c '
D="${DOIMAT_THU_MUC:-/doimat}"; T0=$(date +%s); CHO="${DOIMAT_CHO_SCRIPT:-1800}"
cai_curl() {
  command -v curl > /dev/null 2>&1 && return 0
  apt-get update -qq >> "$D/canh_gac.log" 2>&1
  DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends curl ca-certificates >> "$D/canh_gac.log" 2>&1
}
# Xoa may; thu lai mai den khi vast.ai nhan (2xx) hoac may da mat (404)
tra_may() {
  echo "$(date +%s) tra may: $1" >> "$D/canh_gac.log"
  while true; do
    cai_curl
    ma=$(curl -s -o /dev/null -w "%{http_code}" --max-time 30 -X DELETE -H "Authorization: Bearer $CONTAINER_API_KEY" \
      "${DOIMAT_VAST_URL:-https://console.vast.ai/api/v0}/instances/$CONTAINER_ID/" 2>> "$D/canh_gac.log") || ma=000
    echo "$(date +%s) DELETE -> $ma" >> "$D/canh_gac.log"
    case "$ma" in 2??|404) exit 0 ;; esac
    sleep "${DOIMAT_CHO_THU:-30}"
  done
}
cai_curl
touch "$D/curl_xong"
while [ ! -f "$D/app/may_thue/.da_gui" ]; do
  if [ $(( $(date +%s) - T0 )) -ge "$CHO" ]; then tra_may "khong nhan duoc script tu app"; fi
  sleep 5
done
exec bash "$D/app/may_thue/canh_gac.sh"
' >/dev/null 2>&1 &
