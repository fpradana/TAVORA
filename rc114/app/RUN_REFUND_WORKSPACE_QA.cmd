@echo off
setlocal
cd /d "%~dp0"
node --experimental-strip-types --test tests/cash-refund.test.mjs tests/android-acceptance.test.mjs tests/finance.test.mjs tests/finance-completion.test.mjs tests/owner-web.test.mjs tests/handover.test.mjs tests/shift-controls.test.mjs
exit /b %errorlevel%
