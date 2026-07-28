@echo off
title Bitcoin Forecast Lab Server
cd /d "%~dp0"
echo Memulai Local Server Bitcoin Forecast UI...
start "" http://127.0.0.1:5173/
"C:\Program Files\nodejs\node.exe" server.mjs
if %ERRORLEVEL% NEQ 0 (
    node server.mjs
)
pause
