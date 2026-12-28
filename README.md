# Mesa de rol web

Mesa de rol virtual para el grupo de Alejandro y portfolio. Salas, tablero compartido, dados, fichas y chat en una web, para ahorrar dados, papel y lío.

MVP jugable primero (épicas 0-5), extras después (6, 7, 8).

## Stack

- **Frontend**: React + Vite, canvas 2D con Konva (tokens, rejilla, zoom). Desplegado en Vercel.
- **Backend**: Cloudflare Workers con Hono (API REST). Serverless por petición.
- **Tiempo real**: WebSockets nativos con Durable Objects de Cloudflare (un objeto por sala), hibernación habilitada. Socket.IO no se usa.
- **Base de datos**: Cloudflare D1 (SQLite) — usuarios, partidas, miembros, escenas, tokens, fichas, mensajes/tiradas.
- **Imágenes**: Cloudflare R2 (mapas, tokens, avatares). Nunca en la BD.
- **Caché/sesiones**: Cloudflare KV.
- **Auth**: JWT firmado en el Worker; contraseñas hasheadas con PBKDF2 (WebCrypto).
- **Secretos**: `wrangler secret`, nunca en el repo.

## Repositorio (monorepo)

```
WebDursGate/
├── frontend/   # React + Vite + Konva
├── backend/    # Cloudflare Workers + Hono + Durable Objects + D1 + R2
├── .gitignore
├── package.json (workspaces)
└── README.md
```

## Requisitos

- Node.js ≥ 18
- npm ≥ 10
- Cuenta de Cloudflare (para D1, R2, KV, Durable Objects, Workers)
- Cuenta de Vercel (para el frontend)

## Levantar en desarrollo

### 1. Instalar dependencias

```bash
npm install
```

### 2. Backend (Cloudflare Workers + wrangler dev)

Crea los recursos locales y levanta el Worker:

```bash
cd backend

# 2.1 Variables de entorno locales (secretos nunca en el repo)
cp .dev.vars.example .dev.vars   # edita JWT_SECRET y CORS_ORIGINS

# 2.2 Base de datos D1 local (SQLite)
npm run db:create   # wrangler d1 create mesa-de-rol-dev  (una sola vez)
npm run db:migrate  # wrangler d1 migrations apply --local

# 2.3 Bucket R2 local para imágenes (mapas, tokens, avatares)
# wrangler crea el bucket automáticamente al hacer wrangler dev con el binding IMAGES.
# Para crear el bucket remoto (producción): wrangler r2 bucket create mesa-de-rol-images

# 2.4 Sembrar datos de ejemplo (opcional, para probar sin front completo)
npm run db:seed

# 2.5 Levantar el Worker en local (http://127.0.0.1:8787)
npm run dev         # wrangler dev  (habilita hibernación de Durable Objects)
```

El Worker expone la API REST (`/api/...`) y el endpoint de WebSockets
(`/ws/rooms/:gameId` → Durable Object por sala, con hibernación).
Socket.IO no se usa; solo WebSocket nativo.

#### Scripts útiles de D1

| Script | Qué hace |
|--------|----------|
| `npm run db:create` | Crea la base de datos D1 local |
| `npm run db:migrate` | Aplica migraciones a la D1 local |
| `npm run db:migrate:remote` | Aplica migraciones a la D1 remota |
| `npm run db:seed` | Crea usuario/partida/escena/token de prueba |
| `npm run db:reset` | Borra y recrea todo desde cero (local) |

### 3. Frontend (Vite + React)

```bash
cd ../frontend
npm install
cp .env.example .env.local   # VITE_API_URL=http://127.0.0.1:8787
npm run dev                  # vite, por defecto http://localhost:5173
```

### 4. Despliegue (producción)

#### 4.1 Backend — Cloudflare Workers

```bash
cd backend
# Subir secretos (nunca en el repo)
npx wrangler secret put JWT_SECRET
npx wrangler secret put CORS_ORIGINS   # ej. https://tu-app.vercel.app

# Crear bucket R2 remoto (producción)
npx wrangler r2 bucket create mesa-de-rol-images

# Crear D1 remota y aplicar migraciones
npx wrangler d1 create mesa-de-rol-prod   # anota el database_id
# editar wrangler.toml con el database_id de la D1 remota
npx wrangler d1 migrations apply mesa-de-rol-prod

# Desplegar el Worker
npx wrangler deploy
```

El Worker quedará disponible en su dominio `workers.dev` o dominio propio. Ese URL se configura como `VITE_API_URL`/`VITE_WS_URL` del frontend y como origen permitido en `CORS_ORIGINS`.

#### 4.2 Frontend — Vercel

Conectar el repositorio a Vercel:
- Framework preset: Vite
- Directorio raíz: `frontend`
- Comando de build: `npm run build`
- Directorio de salida: `dist`
- Variables de entorno en Vercel: `VITE_API_URL` y `VITE_WS_URL` (apuntando al Worker desplegado)

El archivo `vercel.json` en la raíz ya configura la ruta y el builder de Vite.

#### 4.3 CORS

El Worker valida el header `Origin` contra `CORS_ORIGINS` (separados por coma). Asegurarse de incluir el dominio de Vercel del frontend para que las peticiones REST y WebSocket funcionen.

---

## 0.3 — CI básica (GitHub Actions)

`.github/workflows/ci.yml` corre en cada `push` a `master` y en cada PR:

1. Instala dependencias (workspaces)
2. Lint + typecheck (`tsc`) + tests del backend
3. Lint + tests del frontend
4. Build de producción del frontend (Vite)

Si algún paso falla, el PR no se puede mezclar.

## Árbol de issues

Véase `ARBOL_ISSUES.md` (épcas 0-8, criterios de aceptación y orden de ataque).

## Criterios de aceptación generales

- Dos navegadores en la misma sala ven el mismo tablero y los movimientos en menos de un segundo.
- Recargar la página no pierde partida, tokens, fichas ni chat.
- Un jugador no puede mover tokens ajenos ni trucar tiradas desde el cliente.
- Funciona en el PC de Alejandro (i3, 8 GB, GT 730) sin sufrir.

## Estado de las épicas

| Épica | Nombre | Estado |
|-------|--------|--------|
| 0 | Base del proyecto | ✅ Completa |
| 1 | Cuentas | ✅ Completa |
| 2 | Salas/partidas | ✅ Completa |
| 3 | Tablero en tiempo real | ✅ Completa |
| 4 | Dados y chat | ✅ Completa |
| 5 | Fichas | ✅ Completa |
| 6 | Herramientas de mesa | ✅ Completa |
| 7 | Extras de máster | ✅ Completa |
| 8 | Portfolio y pulido | ✅ Completa |

## Arquitectura

```
Frontend (Vercel) ──REST/WebSocket──> Backend (Cloudflare Workers)
                                        │
       ┌────────────────────────────────┼────────────────────────────────┐
       │                                │                                │
    D1 (SQLite)                    Durable Object                   R2
   (usuarios, partidas,           (estado vivo por sala,         (mapas, tokens,
    miembros, escenas, tokens,    WebSocket nativo, hibernación)  avatares)
     fichas, mensajes)             un objeto por sala
       │                                │
    KV                              WebSocket nativo
   (caché, sesiones)               (menos de 1s de latencia)
```

## Flujo de datos clave

1. **Autenticación**: JWT firmado con HMAC-SHA256, contraseñas con PBKDF2 (WebCrypto). Token en localStorage.
2. **Movimiento de token**: Cliente envía `token:move` → Durable Object valida permiso (dueño o máster) → persiste en D1 → difunde `token:updated` a todos los clientes de la sala.
3. **Tirada de dados**: Cliente envía notación → Servidor tira con `crypto.getRandomValues` → guarda en D1 → difunde a la sala (con filtro de ocultas para no-máster).
4. **Iniciativa**: Máster agrega/quita tokens → `nextTurn` rota el turno → se difunde a todos.

## Licencia

MIT