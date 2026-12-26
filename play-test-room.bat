@echo off
rem Starts our own copy of the game (.\game), which contains the custom maps.
rem Steam must be running. At the main menu open the console and type: open 127.0.0.1
cd /d "%~dp0game\Binaries\Win64"
start "" ".\TakedownGame-Win64-Shipping.exe"
