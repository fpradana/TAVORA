@echo off
setlocal
cd /d "%~dp0"
node --experimental-strip-types --test tests/catalog-media-compatibility.test.mjs tests/inventory.test.mjs tests/shared-authority.test.mjs tests/kitchen-completion.test.mjs tests/catalog.test.mjs tests/ea33-catalog-photo-order.test.mjs
exit /b %errorlevel%
