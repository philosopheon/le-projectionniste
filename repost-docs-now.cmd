@echo off
title Le Projectionniste - Republicare documentare
cd /d "%~dp0"

if not exist ".env" (
  echo Lipseste fisierul .env.
  pause
  exit /b 1
)

if not exist "node_modules" call npm.cmd install
call npm.cmd run repost-docs
pause
