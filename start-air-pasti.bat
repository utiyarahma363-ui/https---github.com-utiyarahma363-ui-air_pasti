@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js belum terpasang atau tidak ada di PATH.
  echo Instal Node.js lalu jalankan file ini kembali.
  pause
  exit /b 1
)

if not exist "backend\.env" (
  echo File backend\.env belum tersedia.
  echo Salin backend\.env.example ke backend\.env lalu isi JWT_SECRET sebelum menjalankan aplikasi.
  pause
  exit /b 1
)

start "AIR PASTI API" "%ComSpec%" /k "node backend\server.js"
echo AIR PASTI API sedang dimulai. Tunggu pesan SERVER AKTIF sebelum memuat ulang web.
