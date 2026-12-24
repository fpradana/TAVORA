@echo off
setlocal
cd /d "%~dp0"
node scripts\native-stage.mjs || exit /b 1
if not exist .native-lab\mobile\node_modules\expo\package.json (
 echo Run SETUP_ANDROID_ISOLATED.cmd first.
 exit /b 1
)
node scripts\android-target.mjs %1 unified || exit /b 1
set "EXPO_PUBLIC_AUTH_API_URL=http://127.0.0.1:4310"
set "EXPO_PUBLIC_UNIFIED_LAB=1"
set "EXPO_PUBLIC_OFFLINE_LAB=0"
if /i "%~2"=="offline" set "EXPO_PUBLIC_OFFLINE_LAB=1"
set "EXPO_PUBLIC_KITCHEN_LAB=0"
cd /d "%~dp0.native-lab\mobile"
call npm run android -w @tavora/mobile
exit /b %errorlevel%
