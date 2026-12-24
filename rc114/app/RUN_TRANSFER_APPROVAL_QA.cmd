@echo off
setlocal
cd /d "%~dp0"
node --experimental-strip-types --test tests/transfer-approval.test.mjs tests/drawer-transfer.test.mjs tests/drawer-refund.test.mjs tests/drawer-expense.test.mjs
exit /b %errorlevel%
