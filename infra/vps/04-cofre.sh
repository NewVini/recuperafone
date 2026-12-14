#!/bin/bash
# Cofre de sessões + imagem rf2 da Evolution na VPS (como root). Idempotente. A Evolution reinicia UMA vez: todas as lojas
# reconectam em segundos, com a mesma sessão. Uso, a partir da raiz do projeto:
#   tar -C infra -czf - evolution vps/evolution-compose.yml vps/04-cofre.sh | ssh recuperafone 'rm -rf /root/rf-cofre && mkdir -m 700 /root/rf-cofre && tar -xzf - -C /root/rf-cofre'
#   ssh recuperafone bash /root/rf-cofre/vps/04-cofre.sh
# Voltar: bash 04-cofre.sh voltar
set -euo pipefail
SRC=$(cd "$(dirname "$0")/.." && pwd)
DIR=/opt/recuperafone-evolution
ENVF=/etc/recuperafone/env
cd "$DIR"
key() { sed -n 's/^EVOLUTION_API_KEY=//p' .env; }
states() { curl -fsS -m 10 -H "apikey: $(key)" http://127.0.0.1:8081/instance/fetchInstances | python3 -c 'import json,sys; [print(i["name"], i["connectionStatus"]) for i in sorted(json.load(sys.stdin), key=lambda x: x["name"])]'; }
ready() { for _ in $(seq 60); do curl -fsS -m 3 -o /dev/null http://127.0.0.1:8081/ && return 0; sleep 1; done; return 1; }
# espera as lojas que estavam abertas voltarem
same() { for _ in $(seq 60); do [ "$(states 2>/dev/null | grep ' open$' || true)" = "$(grep ' open$' "$1" || true)" ] && return 0; sleep 2; done; return 1; }

if [ "${1:-}" = voltar ]; then
  states > /root/rf-antes.txt || true
  cp docker-compose.yml.prev docker-compose.yml
  docker compose up -d --no-deps --remove-orphans evolution && ready && same /root/rf-antes.txt && states
  sed -i '/^SESSION_VAULT_/d' "$ENVF" && systemctl restart recuperafone
  exit 0
fi

echo "== antes"; states | tee /root/rf-antes.txt
echo "== cópias de segurança (Postgres e Redis do WhatsApp)"
/usr/local/sbin/rf-evo-backup
docker exec rf-evo-redis-1 redis-cli save >/dev/null && docker cp -q rf-evo-redis-1:/data/dump.rdb "/var/backups/rf-evolution/redis-$(date +%Y%m%d-%H%M).rdb" && chmod 600 /var/backups/rf-evolution/redis-*.rdb

echo "== arquivos e imagem (a Evolution no ar não muda ainda)"
install -d -m 755 evolution
for f in Dockerfile pairfix.mjs segfix.mjs soltar.mjs cofre.mjs; do install -m 644 "$SRC/evolution/$f" "evolution/$f"; done
grep -q '^COFRE_TOKEN=' .env || { umask 077; echo "COFRE_TOKEN=$(openssl rand -hex 32)" >> .env; }
[ -f docker-compose.yml.prev ] || cp docker-compose.yml docker-compose.yml.prev
install -m 644 "$SRC/vps/evolution-compose.yml" docker-compose.yml
docker compose build -q evolution

echo "== troca"
docker compose up -d --no-deps evolution cofre
ready || { echo "a Evolution não subiu: voltando"; bash "$0" voltar; exit 1; }
same /root/rf-antes.txt || { echo "alguma loja não voltou em 2 minutos:"; states; echo "voltando"; bash "$0" voltar; exit 1; }
echo "== depois"; states
for _ in $(seq 30); do curl -fsS -m 3 http://127.0.0.1:8082/health && break; sleep 1; done; echo
docker exec rf-evo-cofre-1 node -e "fetch('https://1.1.1.1',{signal:AbortSignal.timeout(5000)}).then(()=>{console.log('ATENÇÃO: o cofre alcança a internet');process.exit(1)},()=>console.log('cofre sem saída para a internet'))"
ss -ltn | awk '$4 ~ /:808[0-9]$/ {print $4}' | grep -v '^127\.0\.0\.1:' && { echo "porta interna exposta"; exit 1; } || echo "portas internas só em 127.0.0.1"

echo "== app"
if ! grep -q '^SESSION_VAULT_URL=' "$ENVF"; then
  printf 'SESSION_VAULT_URL=http://127.0.0.1:8082\nSESSION_VAULT_TOKEN=%s\n' "$(sed -n 's/^COFRE_TOKEN=//p' .env)" >> "$ENVF"
fi
echo "pronto. Falta o deploy do app (infra/vps/deploy.sh) e o limite do Caddy."
