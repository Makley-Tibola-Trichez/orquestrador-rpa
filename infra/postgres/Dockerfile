# Banco local: um Postgres com dois bancos separados (orquestrador e autenticação).
FROM postgres:16-alpine
COPY init.sql /docker-entrypoint-initdb.d/01-init.sql
