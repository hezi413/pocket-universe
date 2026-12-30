@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "PORT=4183"
where node.exe >nul 2>&1 || goto missing
if not exist "node_modules\esbuild\package.json" goto missing
if not exist "node_modules\three\package.json" goto missing
if not exist "node_modules\@gizmo3d\engine\package.json" goto missing
call :probe
if not errorlevel 1 goto ready
powershell.exe -NoProfile -Command "Start-Process -FilePath (Get-Command node.exe).Source -WorkingDirectory (Get-Location).Path -ArgumentList 'build.mjs','--serve' -WindowStyle Hidden"
for /L %%i in (1,1,10) do (
  timeout /t 1 /nobreak >nul
  call :probe
  if not errorlevel 1 goto ready
)
echo Cannot start Pocket Universe. Run npm start to see the error.
goto fallback
:missing
echo Install Node.js 22 and run npm ci in this folder first.
:fallback
if exist "dist\workshop.html" (
  start "" "%~dp0dist\workshop.html"
  exit /b 0
)
if exist "dist\pocket-universe.html" (
  start "" "%~dp0dist\pocket-universe.html"
  exit /b 0
)
pause
exit /b 1
:ready
start "" "http://127.0.0.1:4183/"
exit /b 0
:probe
node.exe -e "fetch('http://127.0.0.1:4183/',{signal:AbortSignal.timeout(2500)}).then(async r=>process.exit(r.ok&&(await r.text()).includes('Pocket Universe')?0:1)).catch(()=>process.exit(1))"
exit /b %errorlevel%
