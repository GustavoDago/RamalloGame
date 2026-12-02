@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

if "%PORT%"=="" set PORT=3000

if exist "%~dp0node.exe" (
  set "NODE_BIN=%~dp0node.exe"
) else (
  where node >nul 2>nul
  if errorlevel 1 (
    echo [ERROR] No se encontro Node.js en esta PC ni "node.exe" en esta carpeta.
    echo Copie "node.exe" dentro de esta misma carpeta para ejecutarlo de forma 100%% portable.
    pause
    exit /b 1
  )
  set "NODE_BIN=node"
)

"%NODE_BIN%" "%~dp0server.mjs"
if errorlevel 1 (
  echo.
  echo El servidor se detuvo con un error.
  pause
)
