@echo off
setlocal EnableExtensions EnableDelayedExpansion
title Ultimate Minecraft - SERVER
cd /d "%~dp0"
set "PROJECT=%~dp0"
if "%PORT%"=="" set "PORT=8080"
set "URL=http://localhost:%PORT%"
echo ==============================================================
echo   ULTIMATE MINECRAFT - START
echo   Project folder: "!PROJECT!"
echo ==============================================================
echo.

echo [1/4] Checking that setup was completed ...
where node >nul 2>nul
if errorlevel 1 (
  echo   ERROR: Node.js is not installed. Run SETUP.BAT first.
  goto :fail
)
if not exist "!PROJECT!node_modules\ws\package.json" (
  echo   ERROR: Dependencies are not installed.
  echo   FIX:   Run SETUP.BAT first ^(double-click setup.bat^).
  goto :fail
)
if not exist "!PROJECT!server\server.mjs" (
  echo   ERROR: server\server.mjs is missing. Run SETUP.BAT / re-extract the game.
  goto :fail
)
if not exist "!PROJECT!dist\index.html" (
  echo   The game has not been built yet - building now ...
  call npm run build
  if errorlevel 1 (
    echo   ERROR: Build failed. Run SETUP.BAT and read the messages.
    goto :fail
  )
)
if not exist "!PROJECT!saves\" mkdir "!PROJECT!saves"
echo   Setup looks complete.
echo.

echo [2/4] Checking for an already running game server on port %PORT% ...
set "RUNNING=0"
netstat -ano | findstr /R /C:":%PORT% .*LISTENING" >nul 2>nul
if not errorlevel 1 set "RUNNING=1"
if "!RUNNING!"=="1" (
  set "OURS=1"
  where curl >nul 2>nul
  if not errorlevel 1 (
    curl -s --max-time 3 "%URL%/api/ping" 2>nul | findstr /C:"UltimateMinecraft" >nul 2>nul
    if errorlevel 1 set "OURS=0"
  )
  if "!OURS!"=="0" (
    echo   ERROR: Port %PORT% is already used by another program ^(not this game^).
    echo   FIX:   Close that program, or choose another port:  set PORT=9090 ^&^& start.bat
    goto :fail
  )
  echo   The game server is already running on port %PORT% - not starting a duplicate.
  echo   Opening the game in your browser: %URL%
  start "" "%URL%"
  echo.
  echo   You can close this window. ^(The existing server window keeps running.^)
  timeout /t 6 >nul
  exit /b 0
)
echo   Port %PORT% is free.
echo.

echo [3/4] Starting the local game server ...
echo   Server status: STARTING on %URL%
echo   Saves are stored in: "!PROJECT!saves"
echo.
echo [4/4] Opening the game in your default browser in 3 seconds ...
start "" /min cmd /c "ping -n 4 127.0.0.1 >nul & start "" "%URL%""
echo.
echo ==============================================================
echo   Server status: RUNNING  ^(keep this window open while you play^)
echo   Game address : %URL%
echo   To stop      : close this window, press CTRL+C,
echo                  or use "Quit Game" in the main menu.
echo ==============================================================
echo.
node "!PROJECT!server\server.mjs"
set "CODE=%ERRORLEVEL%"
echo.
if "%CODE%"=="0" (
  echo   Server stopped.
  exit /b 0
)
if "%CODE%"=="2" (
  echo   ERROR: Port %PORT% is in use by another program.
  echo   FIX:   Close that program, or start with a different port:
  echo            set PORT=9090 ^&^& start.bat
  goto :fail
)
echo   ERROR: The server stopped unexpectedly ^(exit code %CODE%^).
echo   FIX:   Run TEST.BAT to diagnose the problem, or re-run SETUP.BAT.
goto :fail

:fail
echo.
pause
exit /b 1
