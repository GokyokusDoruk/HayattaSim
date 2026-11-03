# Cloudflare Tunnel token'ını panodan okuyup Oracle sunucusuna yazar ve tunnel'ı başlatır.
# Token ekrana yazılmaz; yalnız sunucudaki docker/.env.prod'a gider.
# Önce Cloudflare'de tunnel sayfasında Docker komutunun kopyala simgesine bas, sonra çalıştır:
#   powershell -ExecutionPolicy Bypass -File docker\connect-tunnel.ps1
$ErrorActionPreference = 'Stop'
$clip = Get-Clipboard -Raw
if ($clip -notmatch '--token\s+(eyJ[A-Za-z0-9_\-=+/]+)') { throw 'Panoda tunnel komutu yok. Cloudflare sayfasında Docker komutunun kopyala simgesine bas ve tekrar dene.' }
$key = Join-Path $HOME '.ssh\hayattasim_oracle'
$server = 'ubuntu@130.61.117.187'
$tmp = Join-Path $env:TEMP 'hs-tunnel.tmp'
[IO.File]::WriteAllText($tmp, $Matches[1], (New-Object Text.UTF8Encoding($false)))
try {
  & scp -i $key $tmp "${server}:/tmp/hs-tunnel"
  if ($LASTEXITCODE -ne 0) { throw 'Sunucuya gönderilemedi (scp).' }
} finally { Remove-Item $tmp -Force -ErrorAction SilentlyContinue }
$remote = 'cd ~/hayattasim && T=$(cat /tmp/hs-tunnel) && rm -f /tmp/hs-tunnel && sed -i "s|^TUNNEL_TOKEN=.*|TUNNEL_TOKEN=$T|" docker/.env.prod && sudo docker compose -f docker/compose.prod.yml --env-file docker/.env.prod up -d --force-recreate cloudflared && grep -c "^TUNNEL_TOKEN=eyJ" docker/.env.prod'
& ssh -i $key $server $remote
if ($LASTEXITCODE -ne 0) { throw 'Sunucuda tunnel başlatılamadı.' }
Write-Host 'Tunnel başlatıldı.'
