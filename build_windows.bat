@echo off
cd /d "%~dp0"
title Build Installer Windows - MeggerReport Pro
color 1F

echo ============================================================================
echo   MEMBANGUN INSTALLER WINDOWS (.EXE) - MEGGERREPORT PRO
echo ============================================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
echo [ERROR] Node.js belum terpasang di komputer Anda!
echo Silakan unduh dan install Node.js LTS dari: https://nodejs.org/
pause
exit /b 1
)

if not exist "index.html" (
if exist "megger_report_pro.html" (
copy /Y "megger_report_pro.html" "index.html" >nul
) else (
echo [ERROR] File index.html atau megger_report_pro.html tidak ditemukan!
pause
exit /b 1
)
)

if not exist "build\icon.ico" (
if exist "build\icon.png" (
echo [INFO] Mengonversi build\icon.png menjadi build\icon.ico via PowerShell...
if not exist "build" mkdir "build"
powershell -NoProfile -ExecutionPolicy Bypass -Command "Add-Type -AssemblyName System.Drawing; $img = [System.Drawing.Image]::FromFile((Resolve-Path 'build\icon.png').Path);$bmp = New-Object System.Drawing.Bitmap($img, 256, 256);$hIcon = $bmp.GetHicon();$ico = [System.Drawing.Icon]::FromHandle($hIcon);$fs = [System.IO.File]::Open((Join-Path (Resolve-Path 'build').Path 'icon.ico'), [System.IO.FileMode]::Create); $ico.Save($fs); $fs.Close();$ico.Dispose(); $bmp.Dispose();$img.Dispose()"
)
)

echo [1/2] Menginstall paket Electron & Electron Builder...
call npm install
if %errorlevel% neq 0 (
echo [ERROR] Gagal menginstall dependensi npm.
pause
exit /b 1
)

echo.
echo [2/2] Mengompilasi Installer Windows (.exe)...
call npx electron-builder --win --x64
if %errorlevel% neq 0 (
echo [ERROR] Proses build installer gagal.
pause
exit /b 1
)

for /f "delims=" %%V in ('node -p "require('./package.json').version"') do set APP_VER=%%V
echo.
echo ============================================================================
echo   SELESAI! Installer Windows berhasil dibuat di folder: dist
echo   Nama File: MeggerReport Pro Setup %APP_VER%.exe
echo ============================================================================
start "" "dist"
pause