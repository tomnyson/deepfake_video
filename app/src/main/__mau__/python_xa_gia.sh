#!/usr/bin/env bash
# Thay python tren may thue: bo "-m engine.cli doi", chay engine gia bang node.
shift 3
exec node "$(dirname "$0")/engine_xa_gia.mjs" "$@"
