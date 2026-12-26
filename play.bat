@echo off
rem Starts Takedown: Red Sabre with your maps. Everything else is chosen in the game: F2 opens the menu there.
rem The very first start prepares everything (some minutes). The same file works in a friend's game folder, where it comes from TDX_Maps.zip. For the map maker: play.bat [map] goes straight into that map.
title Takedown
if exist "%~dp0tools\play.ps1" goto project
rem --- in a friend's game folder: Steam must be running
if not exist "%~dp0Binaries\Win64\TakedownGame-Win64-Shipping.exe" (
  echo Put this file into the game's folder: in Steam, right-click the game, Manage, Browse local files.
  pause
  exit /b 1
)
cd /d "%~dp0Binaries\Win64"
start "" ".\TakedownGame-Win64-Shipping.exe" TakedownEntry?Mutator=TDXMenu.TDXMutator
exit /b 0

:project
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\setup.ps1"
if errorlevel 1 (
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\play.ps1" %*
if errorlevel 1 pause
exit /b
