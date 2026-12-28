/**
 * Cliente REST contra el Worker de Cloudflare (Hono).
 * Lee VITE_API_URL del entorno (por defecto mismo origen en dev).
 */
const API_BASE = import.meta.env.VITE_API_URL || '';

let token = null;

export function setAuthToken(t) {
  token = t;
}

export function clearAuthToken() {
  token = null;
}

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (res.status === 401) {
    clearAuthToken();
    window.dispatchEvent(new Event('auth:expired'));
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.error || 'Error en la petición');
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  // Auth
  register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  patch: (path, body) => request(path, { method: 'PATCH', body: JSON.stringify(body) }),
  login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  me: () => request('/auth/me'),

  // Partidas
  listGames: () => request('/games'),
  createGame: (body) => request('/games', { method: 'POST', body: JSON.stringify(body) }),
  getGame: (id) => request(`/games/${id}`),
  joinGame: (id) => request(`/games/${id}/join`, { method: 'POST' }),
  leaveGame: (id) => request(`/games/${id}/leave`, { method: 'POST' }),
  kickMember: (id, memberId) => request(`/games/${id}/members/${memberId}`, { method: 'DELETE' }),
  transferMaster: (id, memberId) => request(`/games/${id}/transfer-master`, { method: 'POST', body: JSON.stringify({ memberId }) }),

  // Escenas
  listScenes: (gameId) => request(`/games/${gameId}/scenes`),
  createScene: (gameId, body) => request(`/games/${gameId}/scenes`, { method: 'POST', body: JSON.stringify(body) }),
  setActiveScene: (gameId, sceneId) => request(`/games/${gameId}/scenes/${sceneId}/activate`, { method: 'POST' }),
  updateScene: (gameId, sceneId, body) => request(`/games/${gameId}/scenes/${sceneId}`, { method: 'PATCH', body: JSON.stringify(body) }),

  // Tokens
  listTokens: (gameId, sceneId) => request(`/games/${gameId}/scenes/${sceneId}/tokens`),
  createToken: (gameId, sceneId, body) => request(`/games/${gameId}/scenes/${sceneId}/tokens`, { method: 'POST', body: JSON.stringify(body) }),  updateToken: (gameId, sceneId, tokenId, body) => request(`/games/${gameId}/scenes/${sceneId}/tokens/${tokenId}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteToken: (gameId, sceneId, tokenId) => request(`/games/${gameId}/scenes/${sceneId}/tokens/${tokenId}`, { method: 'DELETE' }),
  updateTokenStatus: (gameId, sceneId, tokenId, body) => request(`/games/${gameId}/scenes/${sceneId}/tokens/${tokenId}/status`, { method: 'PATCH', body: JSON.stringify(body) }),

  // Iniciativa / turnos
  listInitiative: (gameId) => request(`/games/${gameId}/initiative`),
  setInitiative: (gameId, body) => request(`/games/${gameId}/initiative`, { method: 'POST', body: JSON.stringify(body) }),
  removeInitiative: (gameId, tokenId) => request(`/games/${gameId}/initiative/${tokenId}`, { method: 'DELETE' }),
  nextTurn: (gameId) => request(`/games/${gameId}/initiative/next`, { method: 'POST' }),

  // Niebla de guerra
  listFog: (gameId, sceneId) => request(`/games/${gameId}/scenes/${sceneId}/fog`),
  createFog: (gameId, sceneId, body) => request(`/games/${gameId}/scenes/${sceneId}/fog`, { method: 'POST', body: JSON.stringify(body) }),
  revealFog: (gameId, fogId) => request(`/games/${gameId}/fog/${fogId}/reveal`, { method: 'POST' }),

  // Biblioteca
  listLibrary: () => request('/library'),
  createLibraryItem: (body) => request('/library', { method: 'POST', body: JSON.stringify(body) }),
  deleteLibraryItem: (itemId) => request(`/library/${itemId}`, { method: 'DELETE' }),

  // Notas privadas del máster
  listMasterNotes: (gameId) => request(`/games/${gameId}/master-notes`),
  createMasterNote: (gameId, body) => request(`/games/${gameId}/master-notes`, { method: 'POST', body: JSON.stringify(body) }),
  updateMasterNote: (gameId, noteId, body) => request(`/games/${gameId}/master-notes/${noteId}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteMasterNote: (gameId, noteId) => request(`/games/${gameId}/master-notes/${noteId}`, { method: 'DELETE' }),

  // Fichas
  listSheets: (gameId) => request(`/games/${gameId}/sheets`),
  createSheet: (gameId, body) => request(`/games/${gameId}/sheets`, { method: 'POST', body: JSON.stringify(body) }),
  updateSheet: (gameId, sheetId, body) => request(`/games/${gameId}/sheets/${sheetId}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteSheet: (gameId, sheetId) => request(`/games/${gameId}/sheets/${sheetId}`, { method: 'DELETE' }),
  linkSheetToToken: (gameId, sheetId, tokenId) => request(`/games/${gameId}/sheets/${sheetId}/link/${tokenId}`, { method: 'POST' }),

  // Dados / chat
  rollDice: (gameId, body) => request(`/games/${gameId}/dice/roll`, { method: 'POST', body: JSON.stringify(body) }),
  listRolls: (gameId) => request(`/games/${gameId}/dice`),
  sendMessage: (gameId, body) => request(`/games/${gameId}/messages`, { method: 'POST', body: JSON.stringify(body) }),
  listMessages: (gameId) => request(`/games/${gameId}/messages`),
};