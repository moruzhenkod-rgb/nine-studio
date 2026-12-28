# ZITAT: Node.js и две открытые модели. Модели скачиваются при сборке и лежат отдельным слоем
FROM node:22-slim AS models
WORKDIR /api
COPY src/download.ts models.lock.json ./src/
RUN mv src/models.lock.json . && MODELS_DIR=/models node --disable-warning=ExperimentalWarning src/download.ts

FROM node:22-slim
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3004 MODELS_DIR=/models THREADS=2 ONNXRUNTIME_NODE_INSTALL_CUDA=skip MALLOC_ARENA_MAX=2 MALLOC_MMAP_THRESHOLD_=65536 MALLOC_TRIM_THRESHOLD_=131072
WORKDIR /api
COPY --from=models /models /models
COPY package.json package-lock.json ./
SHELL ["/bin/bash", "-c"]
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force && rm -rf node_modules/onnxruntime-node/bin/napi-v*/{win32,darwin,linux/arm64}
COPY . .
# Быстрая проверка разбора текста и открытия моделей. Качество ответов проверяет GitHub
RUN node --disable-warning=ExperimentalWarning --test --test-name-pattern="предложения|разбор" test/docs.test.ts
USER node
EXPOSE 3004
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --start-interval=2s CMD node -e "fetch('http://127.0.0.1:3004/api/docs/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "--disable-warning=ExperimentalWarning", "src/server.ts"]
