# Imagem do Recuperafone (API + SPA). Node 22 tem node:sqlite; o TypeScript roda via tsx.
FROM node:22-slim
WORKDIR /app
RUN npm install -g tsx@4 esbuild@0.24 react@19 react-dom@19 && mkdir -p /opt/npm-tools/node_modules && ln -s "$(npm root -g)/esbuild" /opt/npm-tools/node_modules/esbuild
COPY package.json ./
COPY backend ./backend
COPY frontend ./frontend
RUN node frontend/build.mjs
ENV NODE_ENV=production PORT=8080
EXPOSE 8080
USER node
CMD ["tsx", "backend/src/main.ts"]
