@echo off
rem Run this once after downloading the project. It can be started again at any time: finished steps are skipped.
rem It copies the game, server and level editor from Steam into this folder and prepares them. Steam's own folders are only read.
title Setup
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\setup.ps1" %*
pause
