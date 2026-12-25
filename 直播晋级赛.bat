@echo off
chcp 65001 >nul
cd /d "%~dp0"
title MAPWAR 直播晋级赛
node tools\live-server\start.mjs
pause
