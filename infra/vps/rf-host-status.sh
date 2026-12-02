#!/bin/bash
# Coletor do painel de infraestrutura (roda como root a cada minuto). O app não tem privilégio: só lê este JSON.
set -u
OUT=/var/lib/recuperafone/host-status.json
TMP=$(mktemp)
ufw_active=false; ufw status 2>/dev/null | head -1 | grep -q "Status: active" && ufw_active=true
ufw_ports=$(ufw status 2>/dev/null | awk '/ALLOW|LIMIT/ && $0 !~ /\(v6\)/ {print $1}' | sort -u | paste -sd ',' - | sed 's/,/, /g')
ufw_rules=$(ufw status numbered 2>/dev/null | grep -c '^\[')
f2b_active=false; systemctl is-active --quiet fail2ban && f2b_active=true
jails_json="[]"; banned_total=0
if [ "$f2b_active" = true ]; then
  for j in $(fail2ban-client status 2>/dev/null | sed -n 's/.*Jail list:\s*//p' | tr ',' ' '); do
    st=$(fail2ban-client status "$j" 2>/dev/null)
    cur=$(echo "$st" | awk -F: '/Currently banned/ {gsub(/[ \t]/,"",$2); print $2}'); tot=$(echo "$st" | awk -F: '/Total banned/ {gsub(/[ \t]/,"",$2); print $2}')
    cur=${cur:-0}; tot=${tot:-0}; banned_total=$((banned_total + cur))
    jails_json=$(echo "$jails_json" | jq -c --arg n "$j" --argjson b "$cur" --argjson t "$tot" '. + [{name:$n, banned:$b, total:$t}]')
  done
fi
pw=$(sshd -T 2>/dev/null | awk '/^passwordauthentication/ {print $2}'); root=$(sshd -T 2>/dev/null | awk '/^permitrootlogin/ {print $2}')
sec=0; total=0
if [ -x /usr/lib/update-notifier/apt-check ]; then r=$(/usr/lib/update-notifier/apt-check 2>&1); total=${r%%;*}; sec=${r##*;}
else total=$(apt list --upgradable 2>/dev/null | grep -c upgradable); sec=$(apt list --upgradable 2>/dev/null | grep -c -- '-security'); fi
reboot=false; [ -f /var/run/reboot-required ] && reboot=true
docker_json=$(docker ps -a --format '{{json .}}' 2>/dev/null | jq -sc '[.[] | {name: .Names, status: .Status}]' 2>/dev/null || echo '[]')
caddy=false; systemctl is-active --quiet caddy && caddy=true
evo_json=$(find /var/backups/rf-evolution -maxdepth 1 -name 'evolution-*.sql.gz' -printf '%f %s %T@\n' 2>/dev/null | sort -k3 -nr | head -7 | jq -Rsc 'split("\n") | map(select(length>0) | split(" ") | {file: .[0], size: (.[1]|tonumber), at: ((.[2]|tonumber)*1000|floor)})')
jq -n --argjson at "$(date +%s%3N)" --argjson ua "$ufw_active" --arg up "$ufw_ports" --argjson ur "${ufw_rules:-0}" \
  --argjson fa "$f2b_active" --argjson fb "$banned_total" --argjson jails "$jails_json" \
  --argjson pw "$([ "$pw" = yes ] && echo true || echo false)" --arg root "${root:-?}" \
  --argjson sec "${sec:-0}" --argjson tot "${total:-0}" --argjson rb "$reboot" --argjson docker "${docker_json:-[]}" --argjson caddy "$caddy" --argjson evo "${evo_json:-[]}" \
  '{at:$at, ufw:{active:$ua, ports:$up, rules:$ur}, fail2ban:{active:$fa, banned:$fb, jails:$jails}, ssh:{passwordAuth:$pw, rootLogin:$root}, updates:{security:$sec, total:$tot, rebootRequired:$rb}, docker:$docker, caddy:{active:$caddy}, evolutionBackups:$evo}' > "$TMP" \
  && install -m 644 -o root -g root "$TMP" "$OUT"
rm -f "$TMP"
