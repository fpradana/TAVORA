# Phone-only manual QA (synthetic)

The QA APKs call `http://127.0.0.1:4310`, i.e. the phone itself. The backend (`rc114/app/apps/unified-lab`, built-in Node modules only) runs on the same phone in Termux. No cloud, no cost, no rebuild, nothing exposed to the network. Commercial gate stays **HOLD**.

## Setup (once)
1. Install Termux from F-Droid (not the Play Store). Android settings: Termux battery = Unrestricted.
2. In the phone browser, signed in to GitHub, download
   `https://github.com/fpradana/TAVORA/archive/refs/heads/work/cp6-cp10-batch.zip`
3. In Termux:
```
pkg update && pkg install -y nodejs-lts unzip
termux-setup-storage
cd ~ && unzip ~/storage/downloads/TAVORA-work-cp6-cp10-batch.zip
bash TAVORA-work-cp6-cp10-batch/tools/phone-qa/start.sh
```
The script provisions a synthetic tenant, outlet, devices, operators and an offline grant once, then prints the activation fields. Data and credentials stay in `~/tavora-qa/` (never commit or share).

## Activate Offline QA
1. Keep Termux running. Open TAVORA Offline QA.
2. Paste the six fields from the "Offline QA APK (kasir)" block, then log in.
3. `Buka kasir offline` -> `Aktivasi PIN offline` -> choose an 8-digit PIN. The session and PIN access last at most 8 hours.

## Later runs
`bash ~/TAVORA-work-cp6-cp10-batch/tools/phone-qa/start.sh` (same data and credentials).

## Limits
- Verified on Linux (Node 22.24 and 24.24): provisioning and login for offline cashier, cashier, waiter, kitchen; rerun. **Termux and the physical phone: NOT_RUN.**
- Major Node 24 is outside the repo's `engines` (<23); used for this manual QA only.
- Server stops if Android kills Termux; rerun the script.
