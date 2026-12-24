@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0"
set "NODE_OPTIONS="
set "PYEXE=%TAVORA_QA_PYTHON%"
if not defined PYEXE if exist "%~dp0qa\.venv\Scripts\python.exe" set "PYEXE=%~dp0qa\.venv\Scripts\python.exe"
if defined PYEXE (
  "%PYEXE%" -B -u "%~dp0qa\rc108_readiness.py" preflight --browser
) else (
  py -3 -B -u "%~dp0qa\rc108_readiness.py" preflight --browser
)
set "RC=%errorlevel%"
echo Preflight exit %RC%: 0 prerequisites ready; 1 invalid; 2 blocked. Not acceptance.
pause
exit /b %RC%
