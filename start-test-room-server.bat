@echo off
rem Custom map test server: Team Deathmatch on our custom map TDX_TestRoom.
rem Uses our copy in .\server, never the Steam install.
rem To stop the server, close its window or press Ctrl+C in it.
cd /d "%~dp0server\Binaries\Win32"
.\TakedownGameServer-Win32-Shipping.exe TDX_TestRoom?game=takedowngame.TDTeamDeathmatchGame?listen=1?bIsLanMatch=1?NumPublicConnections=12? -seekfreeloadingserver -port=7777 -QueryPort=27015
