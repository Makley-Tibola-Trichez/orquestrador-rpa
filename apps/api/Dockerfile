# API, processo da fila e criação dos tópicos: uma imagem, três comandos.
# Rode na raiz do repositório: docker build -f apps/api/Dockerfile -t orquestrador-api .
#   API (padrão):    node dist/main.js
#   Fila:            node dist/fila.js
#   Criar tópicos:   node dist/topicos.js
# Debian, e não Alpine: é para onde a biblioteca do Kafka publica o binário pronto mais usado
FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN npm install --global pnpm@10.27.0
COPY . .
RUN pnpm install --frozen-lockfile --filter @repo/api...
RUN pnpm --filter @repo/api build
# Só o que a API usa em produção, sem o resto do repositório
RUN pnpm --filter @repo/api deploy --prod --legacy /saida
RUN cp -r apps/api/dist apps/api/drizzle /saida/ && mkdir -p /packages/auth && cp -r packages/auth/drizzle /packages/auth/

FROM node:22-bookworm-slim
# Certificados raiz, para o Kafka com TLS
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
WORKDIR /app/apps/api
COPY --from=build /saida ./
COPY --from=build /packages/auth/drizzle /app/packages/auth/drizzle
USER node
EXPOSE 8080 8081
CMD ["node", "dist/main.js"]
