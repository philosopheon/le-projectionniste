@echo off
title Le Projectionniste - Previzualizare documentare
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js nu este instalat. Instaleaza versiunea LTS de Node.js.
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
call npm.cmd run preview-docs
pause
