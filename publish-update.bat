@echo off
chcp 65001 >nul
title Publish Update Online - MeggerReport Pro
cd /d "%~dp0"

echo ========================================================
echo   PUBLISH UPDATE ONLINE (GITHUB) - MeggerReport Pro
echo ========================================================
echo.
echo   [1] Update Cepat (Patch UI/HTML -> otomatis push ke GitHub ~3 detik)
echo       Cocok untuk perubahan tampilan, form, laporan, tabel, fitur UI.
echo.
echo   [2] Update Penuh (Build Installer .exe + push manifest ke GitHub)
echo       Cocok jika ada perubahan di main.js, preload.js, atau icon aplikasi.
echo.
set /p CHOICE="Pilih mode [1 atau 2, default 1]: "
if "%CHOICE%"=="" set CHOICE=1

set MODE=Patch
if "%CHOICE%"=="2" set MODE=Full

echo.
set /p NOTES="Catatan perubahan singkat (boleh dikosongkan): "

echo.
if "%NOTES%"=="" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0publish-ota.ps1" -Mode %MODE%
) else (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0publish-ota.ps1" -Mode %MODE% -Notes "%NOTES%"
)

if errorlevel 1 (
  echo.
  echo [GAGAL] Proses publish update mengalami error. Lihat pesan di atas.
  pause
  exit /b 1
)

echo.
echo Selesai! Jendela ini akan menutup otomatis dalam 3 detik...
timeout /t 3 /nobreak >nul
exit
