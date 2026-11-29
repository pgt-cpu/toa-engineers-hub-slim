@echo off
cd /d "%~dp0"
if "%~1"=="" (
  echo Drag a FOLDER onto this file to upload it.
  pause
  exit /b
)
echo Uploading: %~1
node hub-rounds.mjs "%~1" --go --round-mb 3000
echo.
echo Finished. Read the lines above, then press a key.
pause
