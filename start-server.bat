@echo off
chcp 65001 >nul
title Sheikh Al-Safi - Local Server
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js is not installed.
  echo   Download the LTS version from https://nodejs.org and install it, then run this file again.
  echo.
  pause
  exit /b
)

echo.
echo   Starting Sheikh Al-Safi server...
echo   Site        : http://localhost:3000
echo   Admin panel : http://localhost:3000/admin.html
echo   (Close this window to stop the server)
echo.

start "" http://localhost:3000
node server.js
pause
