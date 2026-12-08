# onstart cua may thue vast.ai (app gui nguyen van khi thue). Chua co script nao tren may luc nay.
# Ghi gio bat dau + key rieng cua may (de canh gac chay duoc trong phien SSH), roi cho app gui script.
# App khong gui script trong DOIMAT_CHO_SCRIPT giay (app chet, mat mang) -> may tu tra.
D="${DOIMAT_THU_MUC:-/doimat}"
mkdir -p "$D"
date +%s > "$D/bat_dau"
( umask 077; printf 'CONTAINER_ID=%s\nCONTAINER_API_KEY=%s\n' "$CONTAINER_ID" "$CONTAINER_API_KEY" > "$D/.env_vast" )
chmod 600 "$D/.env_vast"
nohup bash -c '
D="${DOIMAT_THU_MUC:-/doimat}"; T0=$(date +%s); CHO="${DOIMAT_CHO_SCRIPT:-1800}"
while [ ! -f "$D/app/may_thue/canh_gac.sh" ]; do
  if [ $(( $(date +%s) - T0 )) -ge "$CHO" ]; then
    echo "$(date +%s) khong nhan duoc script tu app" >> "$D/canh_gac.log"
    curl -s -X DELETE -H "Authorization: Bearer $CONTAINER_API_KEY" "${DOIMAT_VAST_URL:-https://console.vast.ai/api/v0}/instances/$CONTAINER_ID/"
    exit 0
  fi
  sleep 5
done
exec bash "$D/app/may_thue/canh_gac.sh"
' >/dev/null 2>&1 &
