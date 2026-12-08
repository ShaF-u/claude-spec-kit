@echo off
rem Starts claude-auto as Windows administrator in a new console (one UAC prompt).
rem An elevated process does not inherit environment variables or the current folder,
rem so write them into a launcher .cmd first, then run that launcher elevated.
setlocal
set "RUN=%TEMP%\claude-auto-admin-run.cmd"
> "%RUN%" echo @echo off
>> "%RUN%" echo chcp 65001 ^>nul
>> "%RUN%" echo title Claude Code - auto [Administrator]
>> "%RUN%" echo cd /d "%CD%"
if defined CLAUDE_CONFIG_DIR >> "%RUN%" echo set "CLAUDE_CONFIG_DIR=%CLAUDE_CONFIG_DIR%"
>> "%RUN%" echo call "%~dp0claude-auto.cmd" %*
>> "%RUN%" echo echo.
>> "%RUN%" echo echo exited with code %%ERRORLEVEL%%
>> "%RUN%" echo pause
powershell -NoProfile -Command "Start-Process -FilePath '%RUN%' -Verb RunAs"
if errorlevel 1 echo Elevation was cancelled or failed.
