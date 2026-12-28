# Демо-проекты собираются отдельно: в итоговый образ попадают только готовые файлы
FROM node:22-alpine AS demos
WORKDIR /src/demos/konfigurator
COPY demos/konfigurator/package.json demos/konfigurator/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY demos/konfigurator ./
RUN npm test && npm run build
WORKDIR /src/demos/cafe
COPY demos/cafe/package.json demos/cafe/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY demos/cafe ./
RUN npm test && npm run build
WORKDIR /src/demos/booking/web
COPY demos/booking/web/package.json demos/booking/web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY demos/booking/web ./
RUN npm run build
WORKDIR /src/demos/sales/web
COPY demos/sales/web/package.json demos/sales/web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY demos/sales/web ./
RUN npm run build
WORKDIR /src/demos/status/web
COPY demos/status/web/package.json demos/status/web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY demos/status/web ./
RUN npm run build
WORKDIR /src/demos/docs/web
COPY demos/docs/web/package.json demos/docs/web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY demos/docs/web ./
RUN npm run build

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY lib ./lib
COPY public ./public
COPY --from=demos /src/public/demos ./public/demos
COPY views ./views
COPY demos/cafe/package.json ./demos/cafe/
COPY demos/cafe/server ./demos/cafe/server
COPY demos/cafe/shared ./demos/cafe/shared
COPY scripts ./scripts
COPY server.js ./
RUN mkdir -p /data && chown node:node /data
USER node
ENV PORT=3000 HOST=0.0.0.0 DATA_DIR=/data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO- http://127.0.0.1:3000/ >/dev/null || exit 1
CMD ["node", "--disable-warning=ExperimentalWarning", "server.js"]
