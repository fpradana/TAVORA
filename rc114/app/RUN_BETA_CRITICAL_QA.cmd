@echo off
setlocal
cd /d "%~dp0"
node --experimental-strip-types --test tests/customer-beta.test.mjs tests/customer-media.test.mjs tests/beta-local.test.mjs tests/beta-data.test.mjs tests/unified.test.mjs tests/unified-workspace.test.mjs tests/ops-workspace.test.mjs tests/shift-controls.test.mjs tests/handover.test.mjs tests/drawer-refund.test.mjs tests/drawer-expense.test.mjs tests/transfer-approval.test.mjs tests/beta-demo-login.test.mjs tests/beta-rich-history.test.mjs tests/beta-cashier-order.test.mjs tests/beta-commercial-history.test.mjs tests/beta-premium-demo.test.mjs tests/beta-live-demo.test.mjs tests/beta-restaurant-demo.test.mjs
exit /b %errorlevel%
