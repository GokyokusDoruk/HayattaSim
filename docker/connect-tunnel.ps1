# Cloudflare Tunnel token'ını panodan okuyup Oracle sunucusuna yazar ve tunnel'ı başlatır.
# Token ekrana yazılmaz, hiçbir yere kaydedilmez (yalnız sunucudaki docker/.env.prod'a gider).
# Önce Cloudflare'de tunnel sayfasında "Docker" sekmesindeki komutun kopyala düğmesine bas, sonra çalıştır:
#   powershell -ExecutionPolicy Bypass -File docker\connect-tunnel.ps1
$ErrorActionPreference = 'Stop'
$clip = Get-Clipboard -Raw
if ($clip -notmatch '--token\s+(eyJ[A-Za-z0-9_\-=+/]+)') { throw 'Panoda tunnel komutu yok. Cloudflare sayfasında Docker sekmesindeki kopyala düğmesine bas ve tekrar dene.' }
$token = $Matches[1]
$key = Join-Path $HOME '.ssh\hayattasim_oracle'
$server = 'ubuntu@130.61.117.187'
$token | ssh -i $key $server 'read -r T; cd ~/hayattasim && sed -i "s|^TUNNEL_TOKEN=.*|TUNNEL_TOKEN=$T|" docker/.env.prod && sudo docker compose -f docker/compose.prod.yml --env-file docker/.env.prod up -d cloudflared'
Write-Host 'Tunnel başlatıldı.'
