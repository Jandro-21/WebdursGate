/**
 * Seed de la base de datos D1 LOCAL para desarrollo.
 * Crea un usuario de prueba y una partida de ejemplo para poder probar
 * el tablero sin depender de un despliegue remoto.
 *
 * Uso: npm run db:seed  (requiere D1 local creada y migrada)
 */
import { execSync } from 'child_process';
import crypto from 'crypto';

const DB_NAME = 'mesa-de-rol-dev';

function d1(sql) {
  return execSync(`wrangler d1 execute ${DB_NAME} --local --command="${sql}"`, {
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
  });
}

/**
 * PBKDF2-HMAC-SHA256 a 256 bits, 100 000 iters, sal de 16 bytes.
 * Formato: `pbkdf2$iterations$salt$hash` (base64url) — igual que el Worker.
 */
function hashPasswordDev(password) {
  const iterations = 100_000;
  const salt = crypto.randomBytes(16);
  const derived = crypto.pbkdf2Sync(password, salt, iterations, 32, 'sha256');
  const b64url = (buf) =>
    buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `pbkdf2$${iterations}$${b64url(salt)}$${b64url(derived)}`;
}

function uuid() {
  return crypto.randomBytes(16).toString('hex');
}

async function main() {
  console.log('🌱 Sembrando D1 local...');

  const now = Math.floor(Date.now() / 1000);
  const userId = uuid();
  const passwordHash = hashPasswordDev('prueba123');
  const gameId = uuid();
  const inviteCode = 'abc1234';
  const sceneId = uuid();
  const sheetId = uuid();
  const tokenId = uuid();

  // Usuario de prueba
  d1(
    `INSERT INTO users (id, email, password_hash, name, avatar_url, created_at) VALUES ('${userId}', 'prueba@mesaderol.local', '${passwordHash.replace(
      /'/g,
      "''"
    )}', 'Jugador Prueba', NULL, ${now});`
  );

  // Partida de ejemplo (creador = máster)
  d1(
    `INSERT INTO games (id, name, system, master_id, invite_code, created_at) VALUES ('${gameId}', 'Partida de prueba', 'D&D 5e', '${userId}', '${inviteCode}', ${now});`
  );

  // Miembro: el creador es máster
  d1(
    `INSERT INTO members (id, game_id, user_id, role, joined_at) VALUES ('${uuid()}', '${gameId}', '${userId}', 'master', ${now});`
  );

  // Escena activa con mapa de ejemplo (placeholder)
  d1(
    `INSERT INTO scenes (id, game_id, name, map_url, grid_size, show_grid, snap, is_active, created_at) VALUES ('${sceneId}', '${gameId}', 'Escena Principal', NULL, 40, 1, 1, 1, ${now});`
  );

  // Ficha de ejemplo
  d1(
    `INSERT INTO sheets (id, game_id, owner_id, name, attributes, created_at, updated_at) VALUES ('${sheetId}', '${gameId}', '${userId}', 'Guerrero de prueba', '{"Fuerza": "1d8+2", "Destreza": "1d6", "Vida": "20"}', ${now}, ${now});`
  );

  // Token de ejemplo vinculado a la ficha
  d1(
    `INSERT INTO tokens (id, game_id, scene_id, owner_id, name, image_url, x, y, hp, max_hp, mp, max_mp, master_only, sheet_id, created_at) VALUES ('${tokenId}', '${gameId}', '${sceneId}', '${userId}', 'Guerrero', NULL, 100, 100, 20, 20, 10, 10, 0, '${sheetId}', ${now});`
  );

  console.log('✅ Datos de ejemplo creados:');
  console.log(`   Usuario: prueba@mesaderol.local / prueba123`);
  console.log(`   Partida: Partida de prueba (código: ${inviteCode})`);
  console.log(`   Máster: el propio usuario`);
  console.log(`   Escena: Escena Principal (activa)`);
  console.log(`   Token: Guerrero en (100, 100) con ficha vinculada`);
  console.log('');
  console.log('👉 Ahora levanta el front (http://localhost:5173) y el backend (wrangler dev).');
}

main().catch((err) => {
  console.error('❌ Error en seed:', err.message);
  process.exit(1);
});