FROM evoapicloud/evolution-api:v2.3.8
# Conserto de pareamento: ver infra/evolution/pairfix.mjs. Remover quando a Evolution oficial incluir o Baileys PR #2765.
COPY pairfix.mjs /tmp/pairfix.mjs
RUN node /tmp/pairfix.mjs /evolution/node_modules/baileys/lib \
 && node -e "import('/evolution/node_modules/baileys/lib/index.js').then(()=>console.log('baileys ok'))" \
 && rm /tmp/pairfix.mjs
