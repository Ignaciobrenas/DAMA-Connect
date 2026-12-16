@echo off
setlocal
chcp 65001 >nul
title DAMA-Connect - Entorno de Desarrollo

cd /d "%~dp0"

echo.
echo ======================================================================
echo   DAMA-Connect - Arranque completo (PostgreSQL + API + Frontend)
echo ======================================================================
echo.

REM 1. Comprobar Node.js
where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js no esta instalado o no esta en el PATH.
    pause
    exit /b 1
)

REM 2. Comprobar dependencias del workspace
if not exist "node_modules" (
    echo [INFO] Instalando dependencias del workspace...
    call npm install
    if errorlevel 1 (
        echo [ERROR] Fallo npm install.
        pause
        exit /b 1
    )
)

REM 3. Comprobar PostgreSQL en puerto 5432
echo [1/3] Comprobando PostgreSQL (puerto 5432)...
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 5432 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
if %errorlevel%==0 (
    echo       [OK] PostgreSQL ya esta escuchando en localhost:5432.
    goto :db_ready
)

echo       [INFO] Puerto 5432 inactivo. Intentando iniciar servicio local de PostgreSQL...
powershell -NoProfile -Command "$svc = Get-Service -Name '*postgres*' -ErrorAction SilentlyContinue | Select-Object -First 1; if ($svc) { Start-Service -Name $svc.Name -ErrorAction SilentlyContinue }"
timeout /t 2 /nobreak >nul
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 5432 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
if %errorlevel%==0 (
    echo       [OK] Servicio local de PostgreSQL iniciado correctamente.
    goto :db_ready
)

echo       [INFO] Intentando levantar PostgreSQL con Docker Compose (crm-db)...
docker compose up -d crm-db >nul 2>&1
if %errorlevel%==0 (
    echo       [OK] Contenedor crm-db iniciado con Docker.
    goto :db_ready
)

echo       [AVISO] No se pudo iniciar PostgreSQL automaticamente.
echo               Asegurate de tener el servicio de PostgreSQL o Docker activo.

:db_ready
echo.

REM 4. Comprobar si API (4000) y Frontend (5173) ya estan levantados
set "API_UP=0"
set "CLIENT_UP=0"
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 4000 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
if %errorlevel%==0 set "API_UP=1"
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
if %errorlevel%==0 set "CLIENT_UP=1"

if "%API_UP%"=="1" if "%CLIENT_UP%"=="1" (
    echo [OK] DAMA-Connect ya estaba en ejecucion:
    echo      - Frontend: http://localhost:5173
    echo      - Backend:  http://localhost:4000
    echo      - Swagger:  http://localhost:4000/api/docs
    echo.
    start "" "http://localhost:5173"
    pause
    exit /b 0
)

REM 5. Abrir navegador automaticamente cuando ambos servidores respondan
echo [2/3] Preparando apertura automatica del navegador en http://localhost:5173 ...
start "" /b powershell -NoProfile -WindowStyle Hidden -Command "for ($i = 0; $i -lt 45; $i++) { try { $r1 = Invoke-WebRequest -Uri 'http://localhost:4000/api/health' -UseBasicParsing -TimeoutSec 2; $r2 = Invoke-WebRequest -Uri 'http://localhost:5173' -UseBasicParsing -TimeoutSec 2; if ($r1.StatusCode -eq 200 -and $r2.StatusCode -eq 200) { Start-Process 'http://localhost:5173'; break } } catch {}; Start-Sleep -Seconds 1 }" >nul 2>&1

REM 6. Arrancar Backend y Frontend
echo [3/3] Iniciando servidores locales...
echo      - Frontend: http://localhost:5173
echo      - Backend:  http://localhost:4000
echo      - Swagger:  http://localhost:4000/api/docs
echo      - Pulsa Ctrl+C para detener todo.
echo.

if "%API_UP%"=="1" (
    echo [INFO] Backend ya activo en :4000. Iniciando solo Frontend...
    call npm run dev:client
    goto :end
)

if "%CLIENT_UP%"=="1" (
    echo [INFO] Frontend ya activo en :5173. Iniciando solo Backend...
    call npm run dev:server
    goto :end
)

call npx concurrently -n API,CLIENT -c blue,cyan "npm run dev:server" "npm run dev:client"

:end
echo.
echo [INFO] Servidores detenidos.
pause
endlocal
