@echo off
setlocal EnableExtensions
cd /d "%~dp0"

echo Menghentikan proses Node.js AIR PASTI dari folder proyek ini...
powershell -NoProfile -Command "$root = [regex]::Escape((Get-Location).Path); $targets = @(); $nodes = Get-CimInstance Win32_Process -Filter \"Name = 'node.exe'\"; foreach ($node in $nodes) { $command = $node.CommandLine; $isProjectNode = $command -and $command -match $root -and (($command -match 'backend[\\/]+server\.js') -or ($command -match 'frontend[\\/]+node_modules.*vite\.js')); if (-not $isProjectNode -and $command -match 'server\.js') { $parent = Get-CimInstance Win32_Process -Filter \"ProcessId = $($node.ParentProcessId)\" -ErrorAction SilentlyContinue; $isProjectNode = $parent.CommandLine -and $parent.CommandLine -match $root -and $parent.CommandLine -match 'backend' }; if ($isProjectNode) { $targets += $node } }; if (-not $targets) { Write-Host 'Tidak ditemukan proses AIR PASTI yang cocok.'; exit 0 }; foreach ($target in $targets) { Stop-Process -Id $target.ProcessId -Force -ErrorAction Stop; Write-Host \"Proses AIR PASTI dihentikan (PID $($target.ProcessId)).\" }"
if errorlevel 1 (
  echo [ERROR] Gagal menghentikan satu atau lebih proses AIR PASTI.
  pause
  exit /b 1
)

echo MySQL Laragon tidak dihentikan agar tidak mengganggu aplikasi lain.
pause
