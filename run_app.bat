@echo off
cd /d "%~dp0"
echo Starting App...
start "" cmd /c "npm run start"
timeout /t 3 /nobreak > nul

echo Opening app in browser...
start http://localhost:5173/