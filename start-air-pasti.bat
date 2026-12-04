@echo off
setlocal EnableExtensions
cd /d "%~dp0"

echo ===============================================
echo AIR PASTI - Menjalankan Backend dan Frontend
echo ===============================================

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js tidak ditemukan di PATH.
  echo Instal Node.js LTS, tutup semua terminal, lalu jalankan file ini lagi.
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] npm tidak ditemukan di PATH.
  echo Pastikan instalasi Node.js menyertakan npm.
  pause
  exit /b 1
)

if not exist "backend\.env" (
  echo [ERROR] File backend\.env tidak ditemukan.
  echo Salin backend\.env.example menjadi backend\.env lalu atur JWT_SECRET.
  pause
  exit /b 1
)

if not exist "backend\package.json" (
  echo [ERROR] backend\package.json tidak ditemukan.
  echo Pastikan file ini dijalankan dari folder repository AIR PASTI.
  pause
  exit /b 1
)

if not exist "backend\node_modules" (
  echo [INFO] Dependency backend belum tersedia. Menjalankan npm install...
  pushd "backend"
  call npm install
  if errorlevel 1 (
    echo [ERROR] Instalasi dependency backend gagal.
    popd
    pause
    exit /b 1
  )
  popd
)

if not exist "frontend\node_modules" (
  echo [INFO] Dependency frontend belum tersedia. Menjalankan npm install...
  pushd "frontend"
  call npm install
  if errorlevel 1 (
    echo [ERROR] Instalasi dependency frontend gagal.
    popd
    pause
    exit /b 1
  )
  popd
)

powershell -NoProfile -Command "$listener = Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 3000 }; if ($listener) { exit 0 } else { exit 1 }"
if not errorlevel 1 goto backend_running

echo [INFO] Menjalankan backend pada http://127.0.0.1:3000 ...
start "AIR PASTI API" "%ComSpec%" /k "cd /d ""%~dp0backend"" && node ""%~dp0backend\server.js"""

set "HEALTH_OK="
for /l %%I in (1,1,15) do (
  powershell -NoProfile -Command "$r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 'http://127.0.0.1:3000/api/health' -ErrorAction SilentlyContinue; if ($r -and $r.StatusCode -eq 200) { exit 0 } else { exit 1 }"
  if not errorlevel 1 (
    set "HEALTH_OK=1"
    goto backend_running
  )
  timeout /t 1 /nobreak >nul
)

:backend_running
powershell -NoProfile -Command "$r = Invoke-RestMethod -TimeoutSec 3 'http://127.0.0.1:3000/api/health' -ErrorAction SilentlyContinue; if ($r -and $r.success -eq $true -and $r.server -eq 'online') { exit 0 } else { exit 1 }"
if errorlevel 1 (
  echo [ERROR] Backend AIR PASTI tidak sehat pada port 3000.
  echo Pastikan MySQL Laragon aktif dan port 3000 tidak digunakan aplikasi lain.
  pause
  exit /b 1
)

echo [OK] Backend mendengarkan pada http://127.0.0.1:3000
echo [OK] Health: http://127.0.0.1:3000/api/health
echo [OK] Status: http://127.0.0.1:3000/api/status

powershell -NoProfile -Command "$listener = Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 5173 }; if ($listener) { exit 0 } else { exit 1 }"
if not errorlevel 1 goto frontend_running

echo [INFO] Menjalankan frontend Vite pada http://127.0.0.1:5173 ...
start "AIR PASTI Frontend" "%ComSpec%" /k "cd /d ""%~dp0frontend"" && npm run dev -- --strictPort"

:frontend_running
for /l %%I in (1,1,15) do (
  powershell -NoProfile -Command "$r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 'http://127.0.0.1:5173/' -ErrorAction SilentlyContinue; if ($r -and $r.StatusCode -eq 200 -and $r.Content -match 'AIR PASTI') { exit 0 } else { exit 1 }"
  if not errorlevel 1 goto frontend_ready
  timeout /t 1 /nobreak >nul
)

echo [ERROR] Frontend AIR PASTI tidak merespons pada port 5173.
echo Pastikan port 5173 tidak digunakan aplikasi lain dan periksa jendela Vite.
pause
exit /b 1

:frontend_ready
echo.
echo ===============================================
echo AIR PASTI siap.
echo Frontend: http://localhost:5173
echo API:      http://127.0.0.1:3000
echo ===============================================
pause
