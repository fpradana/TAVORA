@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 22.13 or newer first. & exit /b 1)
node --input-type=module -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||a===22&&b>=13?0:1)"
if errorlevel 1 (echo Node.js 22.13 or newer required. & exit /b 1)
node -e "const {DatabaseSync}=require('node:sqlite');const d=new DatabaseSync(':memory:');d.prepare('SELECT 1').get();d.close()"
if errorlevel 1 (echo SQLite capability unavailable. & exit /b 1)
echo ISOLATED COMMERCIAL DEMO - separate database. LOCAL SYNTHETIC DEMO ONLY - anyone using this browser can choose demo roles.
set TAVORA_BETA_QUICK_LOGIN=1
node scripts\beta-local.mjs --commercial-demo
exit /b %errorlevel%
