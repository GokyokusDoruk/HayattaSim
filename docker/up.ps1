# HayattaSim projesini Docker'da (yeniden) derleyip başlatır. Kullanım: docker\up.cmd
$ErrorActionPreference = 'Stop'

# Wi-Fi/Ethernet'teki yerel IPv4 (sanal/WSL/Docker bağdaştırıcıları hariç)
$ip = (Get-NetIPConfiguration | Where-Object {
  $_.IPv4DefaultGateway -ne $null -and $_.NetAdapter.Status -eq 'Up' -and $_.InterfaceAlias -notmatch 'vEthernet|WSL|Docker|VirtualBox|VMware'
} | Select-Object -First 1).IPv4Address.IPAddress
if (-not $ip) { throw 'Yerel IP bulunamadı (Wi-Fi bağlı mı?).' }
$env:HOST_IP = $ip
# Bake ile derleme bu makinede Docker motorunu kilitliyor; klasik derleyici kullan
$env:COMPOSE_BAKE = 'false'

docker info *> $null
if ($LASTEXITCODE -ne 0) {
  Start-Process "$env:LOCALAPPDATA\Programs\DockerDesktop\Docker Desktop.exe"
  do { Start-Sleep 5; docker info *> $null } while ($LASTEXITCODE -ne 0)
}

docker compose -f "$PSScriptRoot\compose.yml" up -d --build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host ""
Write-Host "HayattaSim"
Write-Host "  Tarayıcı:     http://localhost:8201   ·  telefon Safari: http://${ip}:8201"
Write-Host "  Expo Go:      exp://${ip}:8201"
Write-Host "  API:          http://${ip}:8202"
Write-Host "  PostgreSQL:   localhost:8205 (hayattasim/hayattasim)"
