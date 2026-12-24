@echo off
setlocal
cd /d "%~dp0"
call RUN_DIAGNOSTICS.cmd || exit /b 1
call RUN_QA.cmd || exit /b 1
call SETUP.cmd || exit /b 1
call RUN_DB.cmd || exit /b 1
call RUN_RLS_QA.cmd || exit /b 1
call RUN_FRAMEWORK_QA.cmd || exit /b 1
echo Framework, database and desktop gates completed. Start API and run RUN_API_SMOKE.cmd separately. Native build still required.
exit /b 0
