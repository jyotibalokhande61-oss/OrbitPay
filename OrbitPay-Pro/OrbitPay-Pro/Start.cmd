@echo off
setlocal
cd /d "%~dp0"
docker info >nul 2>&1
if errorlevel 1 (
 echo Start Docker Desktop and wait for Engine running.
 pause
 exit /b 1
)
if not exist .env (
 powershell.exe -NoProfile -Command "'ADMIN_PASSWORD='+[guid]::NewGuid().ToString('N') | Set-Content -Encoding ASCII .env"
)
echo Admin password is in .env in this folder. Keep this file private.
docker compose up -d --build
if errorlevel 1 (
 echo Build failed. Check the messages above.
 pause
 exit /b 1
)
echo Waiting for Orbit Pay Pro...
for /L %%i in (1,1,60) do (
 curl.exe -fs --max-time 3 http://localhost:8081/ >nul 2>&1 && goto ready
 timeout /t 2 /nobreak >nul
)
docker compose logs --tail 35 app
pause
exit /b 1
:ready
start "" http://localhost:8081/
