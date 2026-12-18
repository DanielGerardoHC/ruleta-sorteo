@echo off
title Ruleta
cd /d "%~dp0"
start "" "http://localhost:4747/admin"
start "" "http://localhost:4747"
node server.js
pause
