@echo off
setlocal
cd /d "%~dp0"
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U tavora_dev -d tavora_dev < scripts\test-rls.sql || exit /b 1
docker compose exec -T -e PGPASSWORD=tavora_runtime_dev_only postgres psql -h 127.0.0.1 -v ON_ERROR_STOP=1 -U tavora_runtime -d tavora_dev < scripts\test-runtime-connection.sql
exit /b %errorlevel%
