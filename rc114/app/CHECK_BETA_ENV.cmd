@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 22.13 or newer first. & exit /b 1)
node -e "const {DatabaseSync}=require('node:sqlite');const d=new DatabaseSync(':memory:');d.close()"
if errorlevel 1 (echo SQLite capability unavailable. & exit /b 1)
node scripts\beta-preflight.mjs %*
exit /b %errorlevel%
