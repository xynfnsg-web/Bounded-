@echo off
title Push Bounded to GitHub
cd /d "%~dp0"

echo ==========================================
echo   Pushing Bounded to xynfnsg-web/Bounded-
echo ==========================================
echo.

git add .
git commit -m "Update Bounded: Discord OAuth2 + Custom Activities" 2>nul
git branch -M main
git remote remove origin 2>nul
git remote add origin https://github.com/xynfnsg-web/Bounded-.git

echo Pushing to GitHub...
git push -u origin main

if %errorlevel% neq 0 (
    echo.
    echo [!] Push failed. Check the error above.
    pause
    exit /b %errorlevel%
)

echo.
echo [OK] Bounded pushed to GitHub!
pause
