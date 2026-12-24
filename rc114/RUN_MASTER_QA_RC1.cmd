@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0"
node qa\verify_rc1.mjs
if errorlevel 1 (pause & exit /b 1)
set "PYEXE=%TAVORA_QA_PYTHON%"
if not defined PYEXE if exist "%~dp0qa\.venv\Scripts\python.exe" set "PYEXE=%~dp0qa\.venv\Scripts\python.exe"
if defined PYEXE (
  "%PYEXE%" -u "%~dp0qa\run_qa_v41.py" "%~dp0app" %*
) else (
  py -3 -u "%~dp0qa\run_qa_v41.py" "%~dp0app" %*
)
set "RC=%errorlevel%"
echo QA runner exit: %RC% . Evidence: qa\QA_RESULTS_V41
pause
exit /b %RC%
