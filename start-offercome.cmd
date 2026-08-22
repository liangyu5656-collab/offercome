@echo off
cd /d "%~dp0"
curl.exe -s -o NUL http://127.0.0.1:4173/api/health
if errorlevel 1 start "" wscript.exe "%~dp0server-launch.vbs"
start "" http://localhost:4173/companies.html
echo.
echo Offercome is ready at http://localhost:4173/companies.html
pause
