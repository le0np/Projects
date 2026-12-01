# T19: the game in one container (server + built web page + embedded PGlite database in /data).
#   docker build -t lifesim .
#   docker run -p 3000:3000 -v lifesim-data:/data lifesim
# Build stage: everything, to build the web page.
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig*.json ./
COPY packages ./packages
RUN npm ci && npm run web:build

# Run stage: only what the server needs (no Vite, Vitest or type packages).
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 PGLITE_DIR=/data/pglite
COPY package.json package-lock.json tsconfig*.json ./
COPY packages ./packages
RUN npm ci --omit=dev && npm cache clean --force && rm -rf packages/web/src packages/*/test packages/web/e2e
COPY --from=build /app/packages/web/dist ./packages/web/dist
# Not as root (T31): the database folder belongs to the image's `node` user.
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
# tsx directly (not npm) so `docker stop` (SIGTERM) reaches the server, which saves the games in play.
CMD ["node_modules/.bin/tsx", "packages/server/src/main.ts"]
