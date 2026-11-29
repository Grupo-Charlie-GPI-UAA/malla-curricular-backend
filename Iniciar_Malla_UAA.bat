@echo off
title Sistema de Gestion de Malla Curricular - UAA
cd /d "%~dp0"

echo ====================================================
echo   Sistema de Gestion de Malla Curricular - UAA
echo ====================================================
echo.

if not exist ".env" (
    echo [Config] Creando archivo .env desde .env.example...
    copy /y ".env.example" ".env" >nul
)

if not exist "node_modules" (
    echo [Setup] Instalando dependencias por primera vez...
    call pnpm install
    if errorlevel 1 (
        echo [ERROR] Fallo pnpm install. Verifica tener Node.js y pnpm instalados.
        pause
        exit /b 1
    )
)

if not exist "dist\main.js" (
    echo [Build] Compilando servidor por primera vez...
    call pnpm run build
    if errorlevel 1 (
        echo [ERROR] Fallo la compilacion del servidor.
        pause
        exit /b 1
    )
)

echo [1/3] Iniciando base de datos PostgreSQL (Docker)...
docker compose up -d
if errorlevel 1 (
    echo [ERROR] Abre Docker Desktop, espera a que inicie y vuelve a intentar.
    pause
    exit /b 1
)

echo [2/3] Abriendo el sistema en http://localhost:3000 en 5 segundos...
start "" /b cmd /c "timeout /t 5 /nobreak >nul && start http://localhost:3000"

echo [3/3] Iniciando servidor Stand Alone (puerto 3000)...
echo Manten esta ventana abierta mientras usas el sistema.
echo.
node dist/main.js

echo.
pause