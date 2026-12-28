/**
 * Helpers de auth con JWT guardado en localStorage (sesión persistente).
 */
const TOKEN_KEY = 'mesa_de_rol_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(t) {
  localStorage.setItem(TOKEN_KEY, t);
}

export function removeToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export function decodePayload(token) {
  try {
    const payload = token.split('.')[1];
    return JSON.parse(atob(payload));
  } catch {
    return null;
  }
}

export function isTokenExpired(token) {
  const payload = decodePayload(token);
  if (!payload || !payload.exp) return true;
  return Date.now() >= payload.exp * 1000;
}