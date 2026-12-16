FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run test && npm run build:local

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=8787 MOA_BIND_ADDRESS=0.0.0.0 MOA_DATA_DIR=/app/data MOA_CLIENT_DIR=/app/dist-local/client MOA_MIGRATIONS_DIR=/app/drizzle
COPY --from=build --chown=node:node /app/dist-local ./dist-local
COPY --from=build --chown=node:node /app/drizzle ./drizzle
RUN mkdir -p /app/data && chown node:node /app/data
USER node
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD ["node", "-e", "fetch('http://127.0.0.1:8787/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "dist-local/server.mjs"]
