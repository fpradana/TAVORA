@echo off
setlocal
cd /d "%~dp0"
node scripts\diagnose.mjs --setup || exit /b 1
if not exist apps\api\.env copy apps\api\.env.example apps\api\.env >nul
if not exist apps\mobile\.env copy apps\mobile\.env.example apps\mobile\.env >nul
if exist package-lock.json (
 call npm ci --no-audit --no-fund || exit /b 1
) else (
 call npm install --no-audit --no-fund || exit /b 1
)
cd apps\mobile
call npx --no-install expo install --check || exit /b 1
cd ..\..
call npm run db:generate || exit /b 1
call npm run typecheck || exit /b 1
call npm run build -w @tavora/backoffice || exit /b 1
exit /b 0
