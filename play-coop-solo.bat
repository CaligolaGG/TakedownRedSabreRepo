@echo off
rem Plays our co-op map TDX_CoopRoom alone: no server and no console needed. Steam must be running.
rem Uses our own copy of the game (.\game). Difficulty: 0, 1 or 2.
rem To change the number of enemies, edit the first lines of tools\solo-settings.ps1.
set DIFFICULTY=0
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\solo-settings.ps1"
if errorlevel 1 pause & exit /b 1
cd /d "%~dp0game\Binaries\Win64"
start "" ".\TakedownGame-Win64-Shipping.exe" TDX_CoopRoom?Game=TakedownGame.TDTangoHuntGame?Difficulty=%DIFFICULTY% -GAMEINI=..\..\TakedownGame\Config\TDX-SoloGame.ini %*
