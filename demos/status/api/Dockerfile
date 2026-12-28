# Монитор: Node.js без сторонних пакетов, SQLite встроен
FROM node:22-alpine
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3003 DB_FILE=/data/puls.db
WORKDIR /api
COPY . .
RUN npm test && rm -r test && mkdir /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3003
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO- http://127.0.0.1:3003/api/status/health >/dev/null || exit 1
CMD ["node", "--disable-warning=ExperimentalWarning", "src/server.ts"]
