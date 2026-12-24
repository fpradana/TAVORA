@echo off
setlocal
cd /d "%~dp0"
call npm run typecheck || exit /b 1
call npm run build -w @tavora/backoffice || exit /b 1
cd apps\mobile
call npx --no-install expo install --check || exit /b 1
call npx --no-install expo export --platform android --output-dir .expo\qa-export-android || exit /b 1
call npx --no-install expo export --platform ios --output-dir .expo\qa-export-ios || exit /b 1
exit /b 0
