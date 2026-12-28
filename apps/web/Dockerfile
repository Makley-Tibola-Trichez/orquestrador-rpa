# Tela em produção: compila com o Vite e entrega os arquivos com nginx.
# Rode na raiz do repositório: docker build -f apps/web/Dockerfile -t orquestrador-web .
FROM node:22-alpine AS build
WORKDIR /app
RUN npm install --global pnpm@10.27.0
COPY . .
RUN pnpm install --frozen-lockfile --filter @repo/web...
RUN pnpm --filter @repo/web build

# Roda sem root e escuta na porta 8080
FROM nginxinc/nginx-unprivileged:1.28-alpine
# Endereço da API visto de dentro da rede, sem barra no fim
ENV API_URL=http://api:8080
# Na subida, a imagem troca ${API_URL} pelo valor e deixa as variáveis do próprio nginx como estão
ENV NGINX_ENVSUBST_FILTER=API_URL
COPY apps/web/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 8080
