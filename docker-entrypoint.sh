#!/bin/sh
set -e

mkdir -p /app/data/backups

echo "[SAHAD-UBV] Sincronizando esquema Prisma con SQLite..."
./node_modules/.bin/prisma db push --skip-generate --schema prisma/schema.prisma

echo "[SAHAD-UBV] Iniciando servidor SAHAD-UBV..."
exec node dist/server.js
