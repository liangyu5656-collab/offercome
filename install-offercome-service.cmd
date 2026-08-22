@echo off
setlocal
cd /d "%~dp0"
rem Create a startup shortcut (no admin rights required)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install-offercome-service.ps1"
curl.exe -s -o NUL http://127.0.0.1:4173/api/health
if errorlevel 1 start "" wscript.exe "%~dp0server-launch.vbs"
echo Offercome background service is installed and running: http://localhost:4173
echo It will auto-start after login, independent of Codex.
pause
