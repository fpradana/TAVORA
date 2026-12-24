@echo off
setlocal
cd /d "%~dp0"
node scripts\native-stage.mjs || exit /b 1
cd /d "%~dp0.native-lab\mobile"
if exist package-lock.json (
 call npm ci --no-audit --no-fund || exit /b 1
) else (
 call npm install --no-audit --no-fund || exit /b 1
)
cd apps\mobile
call npx --no-install expo install --check || exit /b 1
call npm run typecheck || exit /b 1
call npx --no-install expo export --platform android --output-dir .expo\qa-export-android || exit /b 1
exit /b 0
