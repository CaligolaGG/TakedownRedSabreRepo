@echo off
rem Opens our map maker in the browser. Keep this window open while you use it.
title Map maker
if not exist "%~dp0mapmaker\web\assets\assets.json" (
  echo Please run setup.bat first. See README.md.
  pause
  exit /b 1
)
python "%~dp0mapmaker\server.py"
if errorlevel 1 pause
