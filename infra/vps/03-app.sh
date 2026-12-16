#!/bin/bash
# Configuração do Recuperafone na VPS: Caddy oficial (HTTPS), env com segredos, serviço systemd endurecido,
# coletor do painel de infraestrutura, backup do banco do WhatsApp, fail2ban dos bloqueios do app, logrotate. Idempotente.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
DOMAIN=${DOMAIN:-recuperafone.com}
# servidor de produção desde 09/12/2026 (a 162.35.47.254 passou a ser de outro sistema)
PUBLIC_IP=${PUBLIC_IP:-162.246.17.54}
OLD_HOST=${OLD_HOST:-${PUBLIC_IP//./-}.sslip.io}

echo "== caddy oficial (2.6 do Ubuntu é antigo)"
if ! caddy version 2>/dev/null | grep -qE '^v2\.(9|1[0-9])'; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -qq && apt-get -y -qq install caddy >/dev/null
fi
caddy version

echo "== env de produção (segredos gerados aqui, nunca saem do servidor)"
gen() { openssl rand -hex 32; }
ENVF=/etc/recuperafone/env
EVO_KEY=$(sed -n 's/^EVOLUTION_API_KEY=//p' /opt/recuperafone-evolution/.env)
if [ ! -f "$ENVF" ]; then
  umask 077
  cat > "$ENVF" <<EOF
NODE_ENV=production
HOST=127.0.0.1
PORT=8080
DB_PATH=/var/lib/recuperafone/recuperafone.db
BACKUP_DIR=/var/lib/recuperafone/backups
HOST_STATUS_FILE=/var/lib/recuperafone/host-status.json
SECURITY_BAN_LOG=/var/lib/recuperafone/bans.log
SECURITY_TRUSTED_IPS=$PUBLIC_IP
PUBLIC_URL=https://$DOMAIN
APP_URL=https://$DOMAIN
ALLOWED_ORIGINS=https://$DOMAIN
TRUST_PROXY=1
JWT_SECRET=$(gen)
MASTER_KEY=$(gen)
PAYMENTS_WEBHOOK_SECRET=$(gen)
WHATSAPP_WEBHOOK_SECRET=$(gen)
LEAD_PEPPER=$(gen)
EVOLUTION_URL=http://127.0.0.1:8081
EVOLUTION_API_KEY=$EVO_KEY
WHATSAPP_HUMANIZE=1
AI_PROVIDER=gemini
EOF
fi
# segredos trazidos do ambiente local (Lastlink, IA): entram no env e o arquivo é apagado
if [ -f /root/prod-secrets.env ]; then
  while IFS= read -r line; do
    [ -z "$line" ] && continue; k=${line%%=*}
    grep -v "^$k=" "$ENVF" > "$ENVF.tmp" || true; mv "$ENVF.tmp" "$ENVF"; echo "$line" >> "$ENVF"
  done < /root/prod-secrets.env
  shred -u /root/prod-secrets.env 2>/dev/null || rm -f /root/prod-secrets.env
fi
chown root:recuperafone "$ENVF"; chmod 640 "$ENVF"
echo "variáveis: $(cut -d= -f1 "$ENVF" | paste -sd ' ' -)"

echo "== serviço systemd (usuário sem privilégio, sistema de arquivos só leitura, sem capacidades)"
cat > /etc/systemd/system/recuperafone.service <<'EOF'
[Unit]
Description=Recuperafone (API + painel)
After=network-online.target docker.service
Wants=network-online.target

[Service]
Type=simple
User=recuperafone
Group=recuperafone
WorkingDirectory=/opt/recuperafone
EnvironmentFile=/etc/recuperafone/env
Environment=PATH=/opt/node/bin:/usr/local/bin:/usr/bin:/bin
ExecStart=/opt/node/bin/tsx backend/src/main.ts
Restart=always
RestartSec=3
TimeoutStopSec=15
UMask=0027
NoNewPrivileges=yes
PrivateTmp=yes
PrivateDevices=yes
ProtectSystem=strict
ProtectHome=yes
ReadWritePaths=/var/lib/recuperafone
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectKernelLogs=yes
ProtectControlGroups=yes
ProtectClock=yes
ProtectHostname=yes
ProtectProc=invisible
RestrictSUIDSGID=yes
RestrictRealtime=yes
RestrictNamespaces=yes
LockPersonality=yes
CapabilityBoundingSet=
AmbientCapabilities=
SystemCallArchitectures=native
SystemCallFilter=@system-service
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
MemoryMax=1200M
TasksMax=512

[Install]
WantedBy=multi-user.target
EOF

echo "== coletor do painel de infraestrutura (a cada minuto)"
install -m 750 /root/rf-host-status.sh /usr/local/sbin/rf-host-status
cat > /etc/systemd/system/rf-host-status.service <<'EOF'
[Unit]
Description=Recuperafone: estado do servidor para o painel
[Service]
Type=oneshot
ExecStart=/usr/local/sbin/rf-host-status
Nice=10
EOF
cat > /etc/systemd/system/rf-host-status.timer <<'EOF'
[Unit]
Description=Recuperafone: estado do servidor a cada minuto
[Timer]
OnBootSec=30s
OnUnitActiveSec=60s
AccuracySec=5s
[Install]
WantedBy=timers.target
EOF

echo "== backup diário do banco do WhatsApp (Evolution/Postgres), 7 dias"
install -d -m 700 /var/backups/rf-evolution
cat > /usr/local/sbin/rf-evo-backup <<'EOF'
#!/bin/bash
set -euo pipefail
f=/var/backups/rf-evolution/evolution-$(date +%Y%m%d-%H%M).sql.gz
docker exec rf-evo-postgres-1 pg_dump -U evolution evolution | gzip -6 > "$f.tmp" && mv "$f.tmp" "$f" && chmod 600 "$f"
ls -1t /var/backups/rf-evolution/evolution-*.sql.gz | tail -n +8 | xargs -r rm -f
EOF
chmod 750 /usr/local/sbin/rf-evo-backup
cat > /etc/systemd/system/rf-evo-backup.service <<'EOF'
[Unit]
Description=Recuperafone: backup do banco do WhatsApp
[Service]
Type=oneshot
ExecStart=/usr/local/sbin/rf-evo-backup
EOF
cat > /etc/systemd/system/rf-evo-backup.timer <<'EOF'
[Unit]
Description=Recuperafone: backup diário do banco do WhatsApp
[Timer]
OnCalendar=*-*-* 03:30:00
Persistent=true
[Install]
WantedBy=timers.target
EOF

echo "== fail2ban: IPs bloqueados pelo app também caem no firewall do sistema"
touch /var/lib/recuperafone/bans.log; chown recuperafone:recuperafone /var/lib/recuperafone/bans.log; chmod 640 /var/lib/recuperafone/bans.log
cat > /etc/fail2ban/filter.d/recuperafone.conf <<'EOF'
[Definition]
# o fail2ban tira a data do começo da linha antes de aplicar o padrão
failregex = ^\s*BAN <HOST> \d+m
ignoreregex =
EOF
cat > /etc/fail2ban/jail.d/recuperafone.local <<EOF
[recuperafone]
enabled = true
backend = auto
logpath = /var/lib/recuperafone/bans.log
filter = recuperafone
maxretry = 1
findtime = 1h
bantime = 1h
port = http,https
ignoreip = 127.0.0.1/8 ::1 $PUBLIC_IP 172.16.0.0/12
EOF
cat > /etc/logrotate.d/recuperafone <<'EOF'
/var/lib/recuperafone/bans.log {
  weekly
  rotate 8
  compress
  missingok
  notifempty
  copytruncate
}
EOF

echo "== caddy: HTTPS automático, compressão, cabeçalhos e limites"
install -d -o caddy -g caddy /var/log/caddy
cat > /etc/caddy/Caddyfile <<EOF
{
	skip_install_trust
	servers {
		protocols h1 h2
		timeouts {
			read_header 10s
			idle 2m
		}
	}
}

$DOMAIN {
	encode zstd gzip
	# só a devolução da sessão do WhatsApp (programa do Windows) e a galeria de mídia (vídeo até 80 MB) podem ser maiores
	@devolucao path /api/v1/bridge/return
	request_body @devolucao {
		max_size 20MB
	}
	@galeria path /api/v1/media-library
	request_body @galeria {
		max_size 120MB
	}
	@resto not path /api/v1/bridge/return /api/v1/media-library
	request_body @resto {
		max_size 4MB
	}
	header {
		-Server
		-Via
		Strict-Transport-Security "max-age=63072000; includeSubDomains; preload"
		X-Content-Type-Options nosniff
		X-Frame-Options DENY
		Referrer-Policy strict-origin-when-cross-origin
	}
	reverse_proxy 127.0.0.1:8080 {
		header_up X-Forwarded-For {remote_host}
		header_up X-Real-IP {remote_host}
		flush_interval -1
	}
	log {
		output file /var/log/caddy/access.log {
			roll_size 20MiB
			roll_keep 5
		}
		format json
	}
}

# www e o endereço provisório (sslip.io) com certificado próprio, redirecionando para o domínio principal
www.$DOMAIN, $OLD_HOST {
	redir https://$DOMAIN{uri} permanent
}

# admin.: atalho para a área de admin do painel (temporário, para poder mudar o destino depois)
admin.$DOMAIN {
	redir "https://$DOMAIN/app#/admin" 302
}

http://$PUBLIC_IP, https://$PUBLIC_IP {
	tls internal
	redir https://$DOMAIN{uri} permanent
}
EOF
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null; chown -R caddy:caddy /var/log/caddy
systemctl daemon-reload
systemctl enable --now rf-host-status.timer rf-evo-backup.timer >/dev/null 2>&1
systemctl restart fail2ban
echo "== pronto"
