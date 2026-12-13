@echo off
setlocal EnableExtensions EnableDelayedExpansion
title Ultimate Minecraft - TEST
cd /d "%~dp0"
set "PROJECT=%~dp0"
echo ==============================================================
echo   ULTIMATE MINECRAFT - SELF TEST
echo   Project folder: "!PROJECT!"
echo   Every test below is really executed. PASS = it ran and succeeded.
echo ==============================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [FAIL] Environment :: Node.js is not installed
  echo        possible fix: install Node.js LTS from https://nodejs.org and run SETUP.BAT
  echo [FAIL] Cannot run the remaining tests without Node.js.
  echo Node.js missing - tests could not run.> "!PROJECT!test-report.txt"
  echo.
  pause
  exit /b 1
)
if not exist "!PROJECT!tools\test.mjs" (
  echo [FAIL] tools\test.mjs is missing - re-extract the game package.
  pause
  exit /b 1
)
if not exist "!PROJECT!node_modules\" (
  echo [WARN] node_modules\ not found - dependency tests will fail. Run SETUP.BAT first.
  echo.
)

node "!PROJECT!tools\test.mjs"
set "CODE=%ERRORLEVEL%"
echo.
if "%CODE%"=="0" (
  echo ==============================================================
  echo   RESULT: ALL TESTS PASSED - run START.BAT to play!
  echo ==============================================================
) else (
  echo ==============================================================
  echo   RESULT: SOME TESTS FAILED - see the "possible fix" lines above
  echo           and the full list in test-report.txt
  echo ==============================================================
)
echo   Report file: "!PROJECT!test-report.txt"
echo.
pause
exit /b %CODE%
