@echo off
setlocal
cd /d "%~dp0"
if "%~1"=="" (
  echo Usage: RUN_CUSTOMER_LAN_DEMO.cmd PRIVATE_IPV4
  echo Use ipconfig to find the IPv4 of the private Wi-Fi or Ethernet adapter.
  exit /b 1
)
node --input-type=module -e "import {privateIPv4} from './apps/unified-lab/customer-lan.mjs'; process.exit(privateIPv4(process.argv[1])?0:1)" "%~1"
if errorlevel 1 (echo Private IPv4 and Node 22.13+ required. & exit /b 1)
set "TAVORA_CUSTOMER_LAN_IP=%~1"
echo CUSTOMER LAN: TRUSTED PRIVATE NETWORK ONLY. HTTP NOT ENCRYPTED. SYNTHETIC ONLY.
echo Staff remains on 127.0.0.1:4310. Customer uses port 4311.
call RUN_BETA_RESTAURANT_DEMO.cmd
exit /b %errorlevel%
