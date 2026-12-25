#!/usr/bin/env bash
# Synthetic QA backend on the same Android phone as the QA APK (Termux). Loopback only.
# Runs from a private copy so rc114/ stays byte-identical. Never paste its output into Git, chat or CI.
set -euo pipefail
umask 077
SRC="$(cd "$(dirname "$0")/../../rc114/app" && pwd)"
APP="${TAVORA_QA_HOME:-$HOME/tavora-qa}/app"
if [ ! -d "$APP" ]; then mkdir -p "$(dirname "$APP")"; cp -R "$SRC" "$APP"; fi
cd "$APP"
if curl -fs -o /dev/null http://127.0.0.1:4310/api/v1/health; then echo "Port 4310 sudah dipakai. Tutup server lama dulu."; exit 1; fi
command -v termux-wake-lock >/dev/null && termux-wake-lock
node apps/unified-lab/run.mjs & SERVER=$!
trap 'kill $SERVER 2>/dev/null || true' EXIT
for _ in $(seq 60); do
  curl -fs -o /dev/null http://127.0.0.1:4310/api/v1/health && break
  kill -0 $SERVER || exit 1
  sleep 1
done
node scripts/ops-demo-setup.mjs >/dev/null
node scripts/offline-mobile-demo-setup.mjs >/dev/null
node -e '
const fs=require("fs"),read=f=>JSON.parse(fs.readFileSync("demo-data/unified-lab/"+f));
const ops=read("OPS_DEMO_LOCAL.json"),off=read("OFFLINE_MOBILE_LOCAL.json");
const show=(title,a)=>{console.log("\n=== "+title+" ===");for(const [k,v] of [["ID perusahaan",ops.tenantId],["ID outlet",ops.outletId],["ID perangkat",a.deviceId],["Kunci perangkat",a.deviceSecret],["Username",a.username],["Password",a.password]])if(v)console.log(k+":\n"+v);};
show("Offline QA APK (kasir)",off.actor);
show("Shared QA APK: kasir",ops.actors.CASH);
show("Shared QA APK: pelayan",ops.actors.WAIT);
show("Shared QA APK: dapur",ops.actors.KIT);
show("Web pemilik http://127.0.0.1:4310/ops",ops.actors.owner);
'
echo -e "\nServer aktif. Biarkan Termux terbuka di latar. Ctrl+C untuk berhenti."
wait $SERVER
