@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0"
set "NODE_OPTIONS="
set "PYEXE=%TAVORA_QA_PYTHON%"
if not defined PYEXE if exist "%~dp0qa\.venv\Scripts\python.exe" set "PYEXE=%~dp0qa\.venv\Scripts\python.exe"
if defined PYEXE (
  "%PYEXE%" -B -u "%~dp0qa\rc114_handoff.py" %*
) else (
  py -3 -B -u "%~dp0qa\rc114_handoff.py" %*
)
set "RC=%errorlevel%"
echo RC114 handoff exit %RC%: 0 review or package check only; 1 invalid; 2 blocked or incomplete. Never release approval.
exit /b %RC%
