@echo off
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
 echo Please install Node.js 22 or later from https://nodejs.org/ and try again.
 pause
 exit /b 1
)
node.exe api\launch.cjs
if errorlevel 1 pause
