# Cloudflare Tunnel token'ını panodan okuyup Oracle sunucusuna yazar ve tunnel'ı başlatır.
# Token ekrana yazılmaz; yalnız sunucudaki docker/.env.prod'a gider.
# Önce Cloudflare'de tunnel sayfasında Docker komutunun kopyala simgesine bas, sonra çalıştır:
#   powershell -ExecutionPolicy Bypass -File docker\connect-tunnel.ps1
$ErrorActionPreference = 'Stop'
$clip = (Get-Clipboard) -join ' '
$m = [regex]::Match($clip, 'eyJ[A-Za-z0-9+/=_-]{40,}')
Write-Host ('Panodaki metin uzunluğu: ' + $clip.Length + ', bulunan token uzunluğu: ' + $m.Value.Length)
if (-not $m.Success) { throw 'Panoda tam tunnel anahtarı yok (maskeli kopyalanmış olabilir). Cloudflare sayfasında Docker komutunun kopyala simgesine bas ve tekrar dene.' }
$key = Join-Path $HOME '.ssh\hayattasim_oracle'
$server = 'ubuntu@130.61.117.187'
$tmp = Join-Path $env:TEMP 'hs-tunnel.tmp'
[IO.File]::WriteAllText($tmp, $m.Value, (New-Object Text.UTF8Encoding($false)))
try {
  & scp -i $key $tmp "${server}:/tmp/hs-tunnel"
  if ($LASTEXITCODE -ne 0) { throw 'Sunucuya gönderilemedi (scp).' }
} finally { Remove-Item $tmp -Force -ErrorAction SilentlyContinue }
& scp -i $key (Join-Path $PSScriptRoot 'set-tunnel-token.sh') "${server}:/tmp/set-tunnel-token.sh"
if ($LASTEXITCODE -ne 0) { throw 'Betik gönderilemedi (scp).' }
& ssh -i $key $server 'bash /tmp/set-tunnel-token.sh'
if ($LASTEXITCODE -ne 0) { throw 'Sunucuda tunnel başlatılamadı.' }
Write-Host 'Tunnel başlatıldı.'
