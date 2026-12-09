# Subir EcoPrint ESPE a AWS (EC2, plan gratuito)

Todo corre en **una sola máquina EC2** con Docker:

```
Internet ──HTTPS──► Caddy (web + certificado) ──► API NestJS ──► PostgreSQL
                     puertos 80/443                (interno)       (interno, sin puerto público)
```

Costo: `t3.micro` entra en el plan gratuito / créditos. Mantén la alerta de presupuesto en 0 USD.

## 1. Crear la máquina

1. Consola AWS → **EC2 → Launch instance** (región `us-east-1`).
2. Nombre `ecoprint`, imagen **Ubuntu Server 24.04 LTS**, tipo **t3.micro**.
3. **Key pair**: crea uno (`ecoprint.pem`) y guárdalo.
4. **Network settings → Security group** nuevo `ecoprint-sg`:
   - SSH (22) → **My IP** (solo tu IP)
   - HTTP (80) → Anywhere
   - HTTPS (443) → Anywhere
5. Almacenamiento: 20 GiB gp3 → **Launch**.
6. (Recomendado) **Elastic IP → Allocate → Associate** a la instancia, para que la IP no cambie al reiniciar.

## 2. Preparar el servidor

```bash
ssh -i ecoprint.pem ubuntu@<IP-PUBLICA>

# Docker
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu && newgrp docker

# 2 GB de swap: la t3.micro tiene 1 GB de RAM y compilar la web necesita más
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## 3. Subir el proyecto y configurarlo

```bash
git clone https://github.com/<tu-usuario>/EcoPrint-ESPE.git
cd EcoPrint-ESPE/deploy
cp .env.example .env
openssl rand -hex 32   # ejecútalo 3 veces: POSTGRES_PASSWORD, JWT_SECRET y DATA_KEY
nano .env              # DOMAIN=<IP-PUBLICA>.sslip.io  y los secretos
```

`sslip.io` convierte la IP en un dominio (ej. `3.85.10.20.sslip.io`) para que Caddy obtenga un certificado HTTPS gratis. La cámara del navegador solo funciona con HTTPS.

## 4. Levantar todo

```bash
docker compose -f docker-compose.prod.yml up -d --build     # la primera vez tarda ~10 min
docker compose -f docker-compose.prod.yml exec api npm run seed   # admin, premios y puntos verdes
docker compose -f docker-compose.prod.yml logs -f api        # ver la API (y los códigos si no hay SMTP)
```

### Antes de abrirlo a estudiantes reales

- `SEED_DEMO=false` y una `SEED_ADMIN_PASSWORD` propia y fuerte: las cuentas demo tienen contraseñas publicadas en el README.
- SMTP configurado: registra una cuenta tuya y confirma que el código llega al correo `@espe.edu.ec` (revisa spam).
- Guarda el `.env` (sobre todo `DATA_KEY`) fuera de la EC2, por ejemplo en tu gestor de contraseñas. Sin `DATA_KEY` un respaldo no sirve para leer cédulas ni celulares.

Listo:
- Web: `https://<IP>.sslip.io`
- Documentación de la API: `https://<IP>.sslip.io/docs`
- Pantallas de kiosco: las URL que imprime el seed (`/kiosk/<clave>`) o desde el panel → Puntos verdes.

## 5. App Android (APK) apuntando a AWS

En `mobile/eas.json` cambia `EXPO_PUBLIC_API_URL` por `https://<IP>.sslip.io` y:

```bash
cd mobile
npx eas-cli@latest build -p android --profile preview
```

## Mantenimiento

| Tarea | Comando |
|---|---|
| Actualizar tras un `git pull` | `docker compose -f docker-compose.prod.yml up -d --build` |
| Respaldo de la base | `docker compose -f docker-compose.prod.yml exec db pg_dump -U ecoprint ecoprint > respaldo.sql` |
| Ver estado | `docker compose -f docker-compose.prod.yml ps` |

Al terminar el semestre: **Terminate** la instancia y libera la Elastic IP (cobra si queda sin usar).

## Seguridad aplicada

- PostgreSQL sin puerto público; SSH solo desde tu IP.
- HTTPS obligatorio (Caddy redirige 80 → 443) + HSTS.
- Secretos solo en `deploy/.env` (está en `.gitignore`).
- La API se niega a arrancar en producción si `JWT_SECRET` o `DATA_KEY` son débiles o faltan.

## Respaldos de la base

El servicio `backup` hace un respaldo diario en `deploy/backups/` y guarda los últimos 14 días:

```bash
docker compose -f docker-compose.prod.yml logs backup      # debe decir "respaldo OK"
ls -lh backups/
```

Esos archivos están en el mismo disco que la base: si se borra la EC2, se pierden. Cópialos a tu PC una vez por semana (desde PowerShell en tu PC):

```powershell
scp -i ecoprint.pem -r ubuntu@<IP>:~/EcoPrint-ESPE/deploy/backups .
```

Restaurar un respaldo (reemplaza los datos actuales):

```bash
docker compose -f docker-compose.prod.yml cp backups/<archivo>.dump db:/tmp/r.dump
docker compose -f docker-compose.prod.yml exec db pg_restore -U ecoprint -d ecoprint --clean --if-exists /tmp/r.dump
```

Si el piloto crece o dura más que el semestre, pasa la base a RDS (respaldos automáticos): crea la instancia, cambia `DATABASE_URL` de la API y quita los servicios `db` y `backup`.
