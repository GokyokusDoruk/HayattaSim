#!/bin/bash
# Sunucuda çalışır: /tmp/hs-tunnel içindeki token'ı docker/.env.prod'a yazar ve cloudflared'ı başlatır.
set -e
T=$(tr -d '\r\n ' < /tmp/hs-tunnel)
rm -f /tmp/hs-tunnel
case "$T" in eyJ*) ;; *) echo "Token geçersiz görünüyor"; exit 1;; esac
cd ~/hayattasim
sed -i "s|^TUNNEL_TOKEN=.*|TUNNEL_TOKEN=$T|" docker/.env.prod
sudo docker compose -f docker/compose.prod.yml --env-file docker/.env.prod up -d --force-recreate cloudflared
grep -c '^TUNNEL_TOKEN=eyJ' docker/.env.prod
