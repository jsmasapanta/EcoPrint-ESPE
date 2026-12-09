# EcoPrint ESPE — Prototipo

Aplicación móvil para la economía circular en la ESPE: reciclas botellas PET en los puntos verdes, escaneas un QR, ganas puntos y los canjeas por descuentos en figuras impresas en 3D.

## Qué hace

| Para el estudiante | Para el equipo (operador / administrador) |
|---|---|
| Registro **solo con correo @espe.edu.ec**, verificado con código de 6 dígitos | Panel con estadísticas: botellas, kg de PET, CO₂ evitado, ventas |
| Perfil con **foto**, nombres, cédula, celular, correo alternativo, carrera y nivel | Lista de estudiantes (cédula y celular enmascarados) y cambio de rol |
| **Escanear el QR** del punto verde → +10 puntos por botella | Pedidos: Pendiente → Imprimiendo → Listo → Entregado (avisa al estudiante) |
| **Máximo 8 botellas por día** (hora de Ecuador); luego el escáner se bloquea hasta mañana | Productos con foto, precio, **puntos** y stock |
| **Tienda de premios 3D** (llaveros, armables, animales…) con barra "te faltan X puntos" | Puntos verdes: crear, mover en el mapa, abrir su pantalla QR |
| **Mapa** de puntos verdes (OpenStreetMap) con "¿cuál me queda cerca?" | Validar cupones al entregar beneficios |
| Ranking del mes y por carrera, avisos, modo **claro / oscuro** | |

Tres roles: `USER` (estudiante), `OPERATOR` (entrega premios y actualiza pedidos) y `ADMIN`.

## Arquitectura

```
┌──────────────────────────┐   HTTPS / JSON (JWT)   ┌────────────────────────┐     ┌──────────────┐
│ Web + App (Expo)         │ ─────────────────────► │ API REST (NestJS)      │ ──► │ PostgreSQL   │
│ un solo código: navegador│                        │ /api  /docs  /mapa     │     │ (Prisma ORM) │
│ y Android/iOS            │                        └────────────────────────┘     └──────────────┘
└──────────────────────────┘                                   ▲
┌──────────────────────────┐   pide un QR nuevo cada 2 s       │
│ Pantalla del punto verde │ ──────────────────────────────────┘
│ /kiosk/<clave>           │   (tablet o celular viejo junto al contenedor)
└──────────────────────────┘
```

| Carpeta | Contenido |
|---|---|
| `backend/` | API NestJS + Prisma: `auth`, `products`, `orders`, `recycling` (QR, mapa), `rewards`, `notifications`, `stats`, `admin` |
| `mobile/` | Web y app con Expo Router. Pestañas: Inicio, Tienda, Reciclar, Mapa, Perfil + panel `/admin` |
| `deploy/` | Producción en AWS EC2: Docker Compose + Caddy (HTTPS). Guía en [deploy/AWS.md](deploy/AWS.md) |

### ¿Por qué un QR en la pantalla y no pegado en cada botella?

Un sticker se fotocopia y cualquiera sumaría puntos sin reciclar. La pantalla del punto verde muestra un QR que:

1. Va **firmado con HMAC-SHA256** con la clave secreta del punto verde: nadie puede fabricar uno válido.
2. Tiene un **nonce único** en la BD: sirve **una sola vez**; al usarse, la pantalla muestra otro en 2 s.
3. **Vence** a los ~45 s: una foto del QR no sirve después.
4. Por estudiante: **60 s de espera** entre botellas y **máximo 8 por día**.
5. Límite de peticiones por IP y transacción `SERIALIZABLE` al sumar puntos.

Canjes y premios descuentan puntos y stock con actualizaciones condicionales (`points >= costo`, `stock > 0`): dos clics simultáneos no dejan saldo negativo. Si se cancela un premio, los puntos vuelven una sola vez.

### Seguridad de los datos personales (LOPDP)

- Cédula y celular **cifrados con AES-256-GCM**; la cédula se busca por una huella HMAC (única) sin guardarla en claro. Se valida con el dígito verificador ecuatoriano.
- Contraseñas con **bcrypt** (costo 12) y política fuerte; **bloqueo 15 min tras 5 intentos fallidos**.
- Correo verificado con código de 6 dígitos (guardado como hash, vence en 15 min, 5 intentos).
- JWT que se revalida contra la base en cada petición: cambiar un rol o eliminar una cuenta surte efecto al instante.
- Consentimiento explícito al registrarse y **derecho de eliminación** (la cuenta se anonimiza).
- Cabeceras de seguridad (Helmet), CORS restringido, rate limiting y validación estricta de cada campo.

## Correr en tu PC

Requisitos: Node 20+, Docker Desktop.

```bash
# 1. Base de datos
docker compose up -d db

# 2. Backend
cd backend
cp .env.example .env
npm install
npx prisma migrate dev      # crea las tablas
npm run seed                # datos de prueba; imprime las URLs de los kioscos
npm run start:dev           # http://localhost:3000  ·  documentación: http://localhost:3000/docs

# 3. App (otra terminal)
cd mobile
cp .env.example .env        # pon la IP de tu PC si vas a usar el celular
npm install
npx expo start              # "w" abre la versión web; escanea el QR con Expo Go para el celular
```

**Usuarios de prueba** (los crea `npm run seed`):
- Estudiante: `estudiante@espe.edu.ec` / `Estudiante2026!` (empieza con 120 puntos)
- Operador: `operador@espe.edu.ec` / `Operador2026!`
- Administrador: `admin@espe.edu.ec` / `EcoAdmin2026!`

**Registrar una cuenta nueva:** sin SMTP configurado, el código de verificación aparece en la consola del backend (`[DESARROLLO] Código de verificación para …`).

**Pruebas:** `cd backend && npm test` (cédula, cifrado, día de Ecuador).

**Probar el reciclaje:** abre en el navegador la URL del kiosco que imprimió el seed (`http://localhost:3000/kiosk/<clave>`) y escanéala con la app. En la versión web de la app, abre el kiosco con `?demo=1`, copia el código y pégalo en "¿Sin cámara?".

> En el celular con Expo Go, `localhost` no funciona: usa la IP de tu PC en `mobile/.env` (`ipconfig` → "Dirección IPv4") y que ambos estén en la misma red Wi‑Fi.

## Subirlo a internet (AWS)

Guía paso a paso en **[deploy/AWS.md](deploy/AWS.md)**: una EC2 `t3.micro` con Docker, HTTPS automático con Caddy y la base sin puerto público.

## Generar el APK de Android

```bash
cd mobile
# edita eas.json: EXPO_PUBLIC_API_URL = https://<IP>.sslip.io
npx eas-cli@latest build -p android --profile preview
```

## Próximos pasos (fase 2)

- **Contenedor inteligente:** ESP32 + sensor infrarrojo en la boca del contenedor; el QR solo aparece cuando detecta que entró una botella. Celda de carga para pesar el PET.
- Notificaciones push al celular (hoy los avisos se ven dentro de la app).
- Visor 3D (`.glb`) de las figuras y fotos reales en un almacenamiento de imágenes (S3).
- Pago en línea (Deuna) para las figuras que se compran.
