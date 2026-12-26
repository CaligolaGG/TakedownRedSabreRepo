@echo off
rem Plays a map made with the map maker alone. Steam must be running.
rem usage: play-map.bat [name]
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\play-map.ps1" %*
if errorlevel 1 pause
