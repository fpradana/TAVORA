@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0"
set "NODE_OPTIONS="
set "PYEXE=%TAVORA_QA_PYTHON%"
if not defined PYEXE if exist "%~dp0qa\.venv\Scripts\python.exe" set "PYEXE=%~dp0qa\.venv\Scripts\python.exe"
if defined PYEXE (
  "%PYEXE%" -B -u "%~dp0qa\run_rc60.py" %*
) else (
  py -3 -B -u "%~dp0qa\run_rc60.py" %*
)
set "RC=%errorlevel%"
echo RC60 validation exit: %RC%
echo Evidence: RC60_VALIDATION_RESULTS
pause
exit /b %RC%
