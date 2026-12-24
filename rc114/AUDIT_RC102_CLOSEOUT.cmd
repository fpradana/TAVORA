@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0"
set "PYEXE=%TAVORA_QA_PYTHON%"
if not defined PYEXE if exist "%~dp0qa\.venv\Scripts\python.exe" set "PYEXE=%~dp0qa\.venv\Scripts\python.exe"
if defined PYEXE (
  "%PYEXE%" -B "%~dp0qa\rc102_closeout.py" %*
) else (
  py -3 -B "%~dp0qa\rc102_closeout.py" %*
)
set "RC=%errorlevel%"
echo Exit %RC%: 0 review required, 1 invalid evidence, 2 pending external QA.
exit /b %RC%
