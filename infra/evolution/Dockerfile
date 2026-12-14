FROM evoapicloud/evolution-api:v2.3.8
# pairfix.mjs: conserto de pareamento. Remover quando a Evolution oficial incluir o Baileys PR #2765.
# segfix.mjs: CVE-2026-48063 (mensagens forjadas). Remover quando a Evolution usar Baileys 7.0.0-rc12 ou mais novo.
# soltar.mjs: solta a conexão de uma loja sem deslogar o aparelho (a sessão vai para o programa do Windows, via cofre.mjs).
COPY pairfix.mjs segfix.mjs soltar.mjs /tmp/
RUN node /tmp/pairfix.mjs /evolution/node_modules/baileys/lib \
 && node /tmp/segfix.mjs /evolution/node_modules/baileys/lib \
 && node /tmp/soltar.mjs /evolution/node_modules/baileys/lib \
 && node -e "import('/evolution/node_modules/baileys/lib/index.js').then(()=>console.log('baileys ok'))" \
 && rm /tmp/pairfix.mjs /tmp/segfix.mjs /tmp/soltar.mjs
