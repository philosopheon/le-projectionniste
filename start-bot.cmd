@echo off
title Le Projectionniste
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js nu este instalat. Instaleaza Node.js 20 sau mai nou.
  pause
  exit /b 1
)

if not exist ".env" (
  echo Lipseste fisierul .env.
  echo Copiaza .env.example ca .env si completeaza cele trei chei.
  pause
  exit /b 1
)

if not exist "node_modules" call npm.cmd install
call npm.cmd start
pause
