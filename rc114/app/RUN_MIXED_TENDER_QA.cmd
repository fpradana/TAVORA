@echo off
setlocal
cd /d "%~dp0"
node --experimental-strip-types --test tests/payment.test.mjs tests/finance.test.mjs tests/finance-completion.test.mjs tests/shift-controls.test.mjs tests/handover.test.mjs tests/cash-refund.test.mjs tests/hardware.test.mjs tests/android-acceptance.test.mjs tests/owner-web.test.mjs
exit /b %errorlevel%
