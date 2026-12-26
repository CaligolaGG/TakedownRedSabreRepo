@echo off
rem Starts the server on a map from the map maker and makes the file your friends need.
rem usage: play-with-friends.bat [name]        Guide: PLAY-OVER-INTERNET.md
title Takedown server
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\serve-map.ps1" %*
pause
