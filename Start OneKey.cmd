@echo off
rem Opens OneKey with voice. Needs WSL; run voice/setup.sh once first.
cd /d %SystemRoot%
set "HERE=%~dp0"
set "HERE=%HERE:\=/%"
for /f "usebackq delims=" %%p in (`wsl.exe wslpath -a "%HERE%."`) do set "DIR=%%p"
start "" /min wsl.exe -e "%DIR%/start.sh" --hold
