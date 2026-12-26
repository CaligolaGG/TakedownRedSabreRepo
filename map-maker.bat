@echo off
rem Opens our map maker in the browser. Keep this window open while you use it. The very first start prepares everything (some minutes).
title Map maker
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\setup.ps1"
if errorlevel 1 (
  pause
  exit /b 1
)
python "%~dp0mapmaker\server.py"
if errorlevel 1 pause
