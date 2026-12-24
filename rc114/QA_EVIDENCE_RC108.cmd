@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0"
set "PYEXE=%TAVORA_QA_PYTHON%"
if not defined PYEXE if exist "%~dp0qa\.venv\Scripts\python.exe" set "PYEXE=%~dp0qa\.venv\Scripts\python.exe"
if defined PYEXE (
  "%PYEXE%" -B "%~dp0qa\rc108_readiness.py" %*
) else (
  py -3 -B "%~dp0qa\rc108_readiness.py" %*
)
exit /b %errorlevel%
