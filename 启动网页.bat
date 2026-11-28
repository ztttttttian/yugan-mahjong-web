@echo off
setlocal DisableDelayedExpansion
chcp 65001 >nul
cd /d "%~dp0"
where.exe node.exe >nul 2>nul
if errorlevel 1 goto no_node
echo Yugan Mahjong - local web preview
echo Keep this window open while playing. Close it to stop the server.
node.exe "web\scripts\serve.js" --open %*
set "YUGAN_LAUNCH_EXIT=%errorlevel%"
if not "%YUGAN_LAUNCH_EXIT%"=="0" pause
exit /b %YUGAN_LAUNCH_EXIT%

:no_node
echo Node.js 18 or newer is required.
echo Please install Node.js and try again. See README.md for instructions.
pause
exit /b 1
