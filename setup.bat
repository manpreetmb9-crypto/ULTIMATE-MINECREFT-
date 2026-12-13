@echo off
setlocal EnableExtensions EnableDelayedExpansion
title Ultimate Minecraft - SETUP
cd /d "%~dp0"
set "PROJECT=%~dp0"
set "ERRORS=0"
echo ==============================================================
echo   ULTIMATE MINECRAFT - SETUP
echo   Project folder: "!PROJECT!"
echo ==============================================================
echo.

echo [1/7] Checking Node.js ...
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   ERROR: Node.js was not found on this computer.
  echo   FIX:   Install the LTS version from https://nodejs.org
  echo          then close this window and run SETUP.BAT again.
  echo.
  start "" "https://nodejs.org/en/download"
  goto :fail
)
for /f "delims=" %%v in ('node -v') do set "NODEVER=%%v"
echo   Node.js %NODEVER% found.
for /f "tokens=1 delims=." %%m in ("%NODEVER:v=%") do set "NODEMAJOR=%%m"
if %NODEMAJOR% LSS 18 (
  echo   ERROR: Node.js 18 or newer is required ^(found %NODEVER%^).
  echo   FIX:   Install the current LTS from https://nodejs.org
  goto :fail
)
where npm >nul 2>nul
if errorlevel 1 (
  echo   ERROR: npm was not found. Re-install Node.js ^(npm is included^).
  goto :fail
)
for /f "delims=" %%v in ('npm -v') do set "NPMVER=%%v"
echo   npm %NPMVER% found.
echo.

echo [2/7] Creating required folders ^(existing worlds are never touched^) ...
for %%d in ("assets" "assets\textures" "assets\sounds" "assets\models" "saves" "src" "server" "tools") do (
  if not exist "!PROJECT!%%~d\" (
    mkdir "!PROJECT!%%~d" >nul 2>nul
    echo   created %%~d
  ) else (
    echo   ok      %%~d
  )
)
echo.

echo [3/7] Checking game files ...
set "MISSING=0"
for %%f in ("index.html" "package.json" "start.bat" "test.bat" "server\server.mjs" "tools\test.mjs" "src\main.js" "src\world.js" "src\chunks.js" "src\player.js" "src\blocks.js" "src\inventory.js" "src\crafting.js" "src\mobs.js" "src\villages.js" "src\dimensions.js" "src\bosses.js" "src\quests.js" "src\save.js" "src\ui.js") do (
  if not exist "!PROJECT!%%~f" (
    echo   MISSING: %%~f
    set /a MISSING+=1
  )
)
if !MISSING! GTR 0 (
  echo.
  echo   ERROR: !MISSING! game file^(s^) are missing.
  echo   FIX:   Re-extract the full game package into this folder and run SETUP.BAT again.
  goto :fail
)
echo   All important game files are present.
echo.

echo [4/7] Checking dependencies ^(three, ws, vite^) ...
set "NEED_INSTALL=0"
for %%p in (three ws vite) do (
  if not exist "!PROJECT!node_modules\%%p\package.json" (
    echo   missing: %%p
    set "NEED_INSTALL=1"
  ) else (
    echo   ok:      %%p
  )
)
echo.

echo [5/7] Installing npm packages ...
if "!NEED_INSTALL!"=="1" (
  echo   Running: npm install ^(this can take a minute, please wait^)
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo.
    echo   ERROR: "npm install" failed.
    echo   FIX:   Check your internet connection, then run SETUP.BAT again.
    echo          If it keeps failing delete the "node_modules" folder and retry.
    goto :fail
  )
) else (
  echo   Packages are already installed - skipping download.
)
echo.

echo [6/7] Building the game into dist\ ...
call npm run build
if errorlevel 1 (
  echo.
  echo   ERROR: The game build failed. See the messages above.
  echo   FIX:   Run TEST.BAT to find the broken file, or delete "node_modules" and run SETUP.BAT again.
  goto :fail
)
if not exist "!PROJECT!dist\index.html" (
  echo   ERROR: dist\index.html was not created.
  goto :fail
)
echo   Build finished: dist\index.html
echo.

echo [7/7] Final check ...
if not exist "!PROJECT!saves\" mkdir "!PROJECT!saves"
echo   Save folder: "!PROJECT!saves" ^(your worlds are kept safe^)
echo.
echo ==============================================================
echo   SETUP COMPLETE!
echo   Next steps:
echo     TEST.BAT  - optional: run all self-tests
echo     START.BAT - start the game server and play
echo ==============================================================
echo.
pause
exit /b 0

:fail
echo.
echo ==============================================================
echo   SETUP FAILED - please read the error message above.
echo ==============================================================
echo.
pause
exit /b 1
