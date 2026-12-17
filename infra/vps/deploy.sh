#!/bin/bash
# Atualiza o Recuperafone na VPS: build (extensão apontando para o domínio), backup do banco, envio, troca atômica da
# versão (a anterior fica em /opt/recuperafone.prev para voltar), reinício e conferência.
# Uso: infra/vps/deploy.sh            (HOST=alias ssh, DOMAIN=domínio público)
# Voltar versão: ssh recuperafone 'mv /opt/recuperafone /opt/recuperafone.bad && mv /opt/recuperafone.prev /opt/recuperafone && systemctl restart recuperafone'
# Produção desde 09/12/2026: alias "recuperafone" = 162.246.17.54. O alias antigo "rf-vps" (162.35.47.254) é de outro sistema: não use.
set -euo pipefail
HOST=${HOST:-recuperafone}
DOMAIN=${DOMAIN:-recuperafone.com}
cd "$(dirname "$0")/../.."

echo "== testes de tipo e build"
G="$(npm root -g)"
npx -y tsc -p backend/tsconfig.json --noEmit --typeRoots "$G/@types"
RF_APP_ORIGINS="https://$DOMAIN" node frontend/build.mjs | tail -1

echo "== envio"
tar --exclude='backend/tests' --exclude='*.db' --exclude='*.db-*' -czf - package.json backend frontend/dist scripts/bootstrap-production.ts scripts/grant-lifetime.ts scripts/setup-aurora-disparo.ts scripts/aurora-perfil.ts scripts/atualizar-janaina.ts \
  | ssh "$HOST" 'set -e
    rm -rf /opt/recuperafone.new && mkdir -p /opt/recuperafone.new && tar -xzf - -C /opt/recuperafone.new
    chown -R root:root /opt/recuperafone.new
    find /opt/recuperafone.new -type d -exec chmod 755 {} + && find /opt/recuperafone.new -type f -exec chmod 644 {} +
    runuser -u recuperafone -- sqlite3 /var/lib/recuperafone/recuperafone.db ".backup /var/lib/recuperafone/backups/pre-deploy-$(date +%Y%m%d-%H%M).db"
    ls -1t /var/lib/recuperafone/backups/pre-deploy-*.db 2>/dev/null | tail -n +6 | xargs -r rm -f
    rm -rf /opt/recuperafone.prev && mv /opt/recuperafone /opt/recuperafone.prev && mv /opt/recuperafone.new /opt/recuperafone
    systemctl restart recuperafone && sleep 5 && systemctl is-active recuperafone'

echo "== conferência"
curl -fsS -o /dev/null -w "site: HTTP %{http_code}\n" "https://$DOMAIN/"
# volta o build local (extensão para localhost)
node frontend/build.mjs >/dev/null && echo "build local restaurado"
