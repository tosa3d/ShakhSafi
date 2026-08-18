@echo off
chcp 65001 >nul
title Sheikh Al-Safi - Git init and push
cd /d "%~dp0"

where git >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Git is not installed. Get it from https://git-scm.com/download/win  then run this file again.
  echo.
  pause & exit /b
)

if "%~1"=="" (
  echo.
  echo   Usage:  git-init-push.bat  ^<remote-url^>
  echo   Example: git-init-push.bat https://github.com/USERNAME/shakh-safi.git
  echo.
  echo   Create the empty repository on GitHub first ^(no README, no .gitignore^).
  echo.
  pause & exit /b
)

if not exist ".git" (
  git init
  git branch -M main
)

git add -A
git -c user.name="%USERNAME%" -c user.email="%USERNAME%@local" commit -m "Sheikh Al-Safi: site, admin panel, Node API, handoff docs" || echo (nothing new to commit)

git remote remove origin 2>nul
git remote add origin %~1
git push -u origin main

echo.
echo   Done. Repository: %~1
echo   Note: the data/ folder ^(orders + admin password hash^) is intentionally NOT pushed.
echo.
pause
