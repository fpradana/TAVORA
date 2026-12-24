@echo off
setlocal
cd /d "%~dp0"
node --experimental-strip-types --test tests/waiter-draft.test.mjs tests/workspace-poll.test.mjs tests/native-receipt-void.test.mjs tests/native-unified.test.mjs tests/native-commerce.test.mjs tests/admin-controls.test.mjs tests/android-acceptance.test.mjs
exit /b %errorlevel%
