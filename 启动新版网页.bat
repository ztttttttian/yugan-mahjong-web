@echo off
setlocal DisableDelayedExpansion
set "YUGAN_V2_URL=http://localhost:5174/?v=accounts-rooms-entry-1#/home"

pushd "%~dp0frontend-v2" 2>nul
if errorlevel 1 goto missing_project
if not exist package.json goto missing_manifest
if not exist package-lock.json goto missing_manifest

where.exe node.exe >nul 2>nul
if errorlevel 1 goto missing_node
node.exe -e "const [major,minor]=process.versions.node.split('.').map(Number); process.exit((major===20&&minor>=19)||(major===22&&minor>=12)||major>22?0:1)"
if errorlevel 1 goto missing_node
where.exe npm.cmd >nul 2>nul
if errorlevel 1 goto missing_npm
call npm.cmd --version >nul 2>nul
if errorlevel 1 goto missing_npm

rem Check for this game's Vite app before attempting to use the fixed port.
node.exe -e "const base='http://127.0.0.1:5174'; const get=path=>fetch(base+path,{signal:AbortSignal.timeout(2500),redirect:'manual',headers:{connection:'close'}}); get('/').then(async response=>{const html=await response.text(); if(!response.ok||!html.includes('/@vite/client')||!html.includes('/src/main.js'))return 2; const main=await get('/src/main.js'); if(!main.ok||!(await main.text()).includes('views/AccountView.vue'))return 2; const health=await get('/api/health'); if(!health.ok)return 2; const data=await health.json(); const project=require('node:crypto').createHash('sha256').update(require('node:path').resolve(process.cwd()).toLowerCase()).digest('hex').slice(0,16); return data.ok&&data.seats===4&&data.project===project?0:2},()=>1).catch(()=>2).then(code=>{process.exitCode=code})"
if errorlevel 2 goto port_in_use
if not errorlevel 1 goto open_existing

echo Checking frontend-v2 dependencies...
node.exe scripts/check-install.mjs
if not errorlevel 1 goto launch

:install
echo Installing frontend-v2 dependencies with npm ci...
call npm.cmd ci --include=dev
if errorlevel 1 goto install_failed
node.exe scripts/check-install.mjs
if errorlevel 1 goto install_failed

:launch
echo Starting Yugan Mahjong at %YUGAN_V2_URL%
echo Keep this window open while playing. Press Ctrl+C to stop the server.
set "BROWSER="
call npm.cmd run dev -- --open "%YUGAN_V2_URL%"
if errorlevel 1 goto launch_failed
popd
exit /b 0

:open_existing
echo Yugan Mahjong is already running. Opening %YUGAN_V2_URL%
node.exe -e "const opener=require('node:child_process').spawn('rundll32.exe',['url.dll,FileProtocolHandler',process.env.YUGAN_V2_URL],{detached:true,windowsHide:true,stdio:'ignore'}); opener.on('error',error=>{console.error(error.message);process.exitCode=1}); opener.unref()"
if errorlevel 1 goto browser_failed
popd
exit /b 0

:missing_project
echo ERROR: frontend-v2 was not found next to this launcher.
goto fail
:missing_manifest
echo ERROR: frontend-v2 is missing package.json or package-lock.json.
goto fail_in_project
:missing_node
echo ERROR: Install Node.js 20.19+ on the 20.x line, or Node.js 22.12+, then try again.
goto fail_in_project
:missing_npm
echo ERROR: npm.cmd could not run. Check your Node.js installation and PATH.
goto fail_in_project
:port_in_use
echo ERROR: Port 5174 is running a different folder or an older webpage.
echo Close the previous server window, then run this launcher again.
goto fail_in_project
:install_failed
echo ERROR: Frontend dependencies are incomplete. See the installation or validation error above.
goto fail_in_project
:launch_failed
echo ERROR: The Vite server could not start or exited with an error. See the output above.
goto fail_in_project
:browser_failed
echo ERROR: The default browser could not be opened. Visit %YUGAN_V2_URL% manually.
:fail_in_project
popd
:fail
pause
exit /b 1
