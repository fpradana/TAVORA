@echo off
setlocal
cd /d "%~dp0"
node scripts\native-stage.mjs || exit /b 1
if not exist .native-lab\mobile\node_modules\expo\package.json (
 echo Run SETUP_ANDROID_ISOLATED.cmd first.
 exit /b 1
)
node scripts\android-target.mjs %1 kitchen || exit /b 1
if /i "%1"=="usb" (
 set EXPO_PUBLIC_AUTH_API_URL=http://127.0.0.1:4303
) else (
 set EXPO_PUBLIC_AUTH_API_URL=http://10.0.2.2:4303
)
set EXPO_PUBLIC_KITCHEN_LAB=1
cd /d "%~dp0.native-lab\mobile"
call npm run android -w @tavora/mobile
exit /b %errorlevel%
