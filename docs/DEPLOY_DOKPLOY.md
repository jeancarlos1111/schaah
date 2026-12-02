# Despliegue de SAHAD-UBV en Dokploy

## 1. Configuración en Dokploy UI
1. **Create Project** → `SAHAD-UBV` → **Create Service → Application**.
2. **Provider**: GitHub → repositorio `jeancarlos1111/schaah`, rama `feat/dokploy-migration` (o `main` tras merge).
3. **Build Type**: `Dockerfile` (ruta `./Dockerfile`).
4. **Environment Variables**:
   ```env
   NODE_ENV=production
   PORT=3000
   TRUST_PROXY=1
   DATABASE_URL=file:/app/data/sahad.db
   SAHAD_DIRECTORIO_RESPALDOS=/app/data/backups
   SESSION_SECRET=<secreto_minimo_32_caracteres>
   ```
5. **Advanced → Mounts (Bind Mount)**:
   - **Host Path**: `/var/lib/sahad-data`
   - **Mount Path**: `/app/data`
   - *(Permisos en host ya configurados para UID `1000:1000` usuario `node`)*
6. **Domains**: asignar dominio/subdominio con **Container Port `3000`** y HTTPS (Let's Encrypt).
7. Pulsar **Deploy** y verificar `GET /health` → `200 OK`.

## 2. Corte definitivo (desactivar PM2 legado)
Una vez verificado el contenedor de SAHAD en Dokploy, ejecutar en el servidor:
```bash
rm -f /etc/dokploy/traefik/dynamic/sahad-host.yml
pm2 delete sahad && pm2 save
```
