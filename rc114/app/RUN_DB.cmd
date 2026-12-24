@echo off
setlocal
cd /d "%~dp0"
docker compose up -d --wait || exit /b 1
call npm run db:migrate || exit /b 1
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U tavora_dev -d tavora_dev < scripts\grant-runtime.sql
exit /b %errorlevel%
