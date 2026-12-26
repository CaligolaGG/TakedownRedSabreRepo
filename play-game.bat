@echo off
rem Starts our own copy of the game (.\game), which contains your custom maps. Steam must be running.
rem To join a server, open the console at the main menu and type: open 127.0.0.1
cd /d "%~dp0game\Binaries\Win64"
start "" ".\TakedownGame-Win64-Shipping.exe"
