@echo off
chcp 65001 >nul
title Sheikh Al-Safi - Push to GitHub
cd /d "%~dp0"

where git >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Git is not installed. Get it from https://git-scm.com/download/win
  echo.
  pause & exit /b
)

rem --- clean any stale lock files ---
if exist ".git\index.lock" del /f /q ".git\index.lock"
if exist ".git\HEAD.lock"  del /f /q ".git\HEAD.lock"

echo.
echo   Repository : https://github.com/tosa3d/ShakhSafi.git
echo   Branch     : main
echo.
echo   A GitHub sign-in window may open - approve it there.
echo.

git add -A
git commit -m "Update" 2>nul

git push -u origin main
if errorlevel 1 (
  echo.
  echo   Push failed. If it says "rejected / non-fast-forward", run:
  echo       git pull --rebase origin main   ^&^&   git push -u origin main
  echo.
) else (
  echo.
  echo   Done. Open: https://github.com/tosa3d/ShakhSafi
  echo   Note: the data\ folder ^(orders + admin password hash^) is intentionally NOT pushed.
  echo.
)
pause
