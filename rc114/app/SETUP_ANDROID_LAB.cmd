@echo off
setlocal
cd /d "%~dp0"
rem Dependency installation still needs internet; no PostgreSQL, Prisma generation, or Next build required here.
node scripts\diagnose.mjs --setup || exit /b 1
if not exist apps\mobile\.env copy apps\mobile\.env.example apps\mobile\.env >nul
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
