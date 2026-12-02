#!/bin/bash
# Runtime do Recuperafone: Node 24 (tarball oficial com checksum), tsx, Docker (Evolution), Caddy (HTTPS). Idempotente.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
NODE_V=v24.19.0

echo "== node $NODE_V"
if [ "$(/usr/local/bin/node -v 2>/dev/null || true)" != "$NODE_V" ]; then
  cd /tmp
  curl -fsSLO "https://nodejs.org/dist/$NODE_V/node-$NODE_V-linux-x64.tar.xz"
  curl -fsSLO "https://nodejs.org/dist/$NODE_V/SHASUMS256.txt"
  grep " node-$NODE_V-linux-x64.tar.xz\$" SHASUMS256.txt | sha256sum -c -
  rm -rf /opt/node && mkdir -p /opt/node && tar -xJf "node-$NODE_V-linux-x64.tar.xz" -C /opt/node --strip-components=1
  ln -sf /opt/node/bin/node /usr/local/bin/node; ln -sf /opt/node/bin/npm /usr/local/bin/npm; ln -sf /opt/node/bin/npx /usr/local/bin/npx
  rm -f "node-$NODE_V-linux-x64.tar.xz" SHASUMS256.txt
fi
node -v
npm i -g --no-fund --no-audit tsx@4.23.15 >/dev/null
ln -sf /opt/node/bin/tsx /usr/local/bin/tsx
tsx --version | head -1

echo "== docker"
if ! command -v docker >/dev/null; then
  apt-get -y -qq install docker.io docker-compose-v2 docker-buildx >/dev/null 2>&1 || apt-get -y -qq install docker.io docker-compose-plugin >/dev/null
fi
mkdir -p /etc/docker
cat > /etc/docker/daemon.json <<'EOF'
{
  "log-driver": "json-file",
  "log-opts": { "max-size": "10m", "max-file": "3" },
  "no-new-privileges": true,
  "live-restore": true,
  "userland-proxy": false
}
EOF
systemctl enable --now docker >/dev/null 2>&1
systemctl restart docker
docker --version; docker compose version

echo "== caddy"
if ! command -v caddy >/dev/null; then apt-get -y -qq install caddy >/dev/null; fi
caddy version

echo "== usuário e pastas do app"
id recuperafone >/dev/null 2>&1 || useradd --system --home /var/lib/recuperafone --shell /usr/sbin/nologin recuperafone
install -d -o root -g root -m 755 /opt/recuperafone
install -d -o recuperafone -g recuperafone -m 750 /var/lib/recuperafone /var/lib/recuperafone/backups
install -d -o root -g recuperafone -m 750 /etc/recuperafone
install -d -o root -g root -m 755 /opt/recuperafone-evolution
echo "== pronto"
