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

### 2. Backend (Cloudflare Workers)

Crea la base de datos D1 local y los buckets/ KV:

```bash
cd backend
npm run db:create   # wrangler d1 create mesa-de-rol-dev
npm run db:migrate  # wrangler d1 migrations apply
cp .env.example .env.local   # rellena los secretos locales
npm run dev         # wrangler dev
```

El Worker expone la API REST y el endpoint de WebSockets (Durable Object).

### 3. Frontend (Vite + React)

```bash
cd ../frontend
npm install
cp .env.example .env.local   # VITE_API_URL=http://127.0.0.1:8787
npm run dev                  # vite, por defecto http://localhost:5173
```

### 4. Despliegue

- Frontend: conectar el repo a Vercel, directorio raíz `frontend`, build `npm run build`, output `dist`.
- Backend: `cd backend && npx wrangler deploy` (configura secretos con `wrangler secret put <NOMBRE>`).

## Árbol de issues

Véase `ARBOL_ISSUES.md` (épcas 0-8, criterios de aceptación y orden de ataque).

## Criterios de aceptación generales

- Dos navegadores en la misma sala ven el mismo tablero y los movimientos en menos de un segundo.
- Recargar la página no pierde partida, tokens, fichas ni chat.
- Un jugador no puede mover tokens ajenos ni trucar tiradas desde el cliente.
- Funciona en el PC de Alejandro (i3, 8 GB, GT 730) sin sufrir.

## Licencia

MIT