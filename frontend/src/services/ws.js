/**
 * Cliente WebSocket nativo hacia el Durable Object de la sala.
 * El servidor es la fuente de verdad: el cliente solo envía intenciones
 * (mover token, tirar dados, escribir chat) y aplica lo que el DO reenvía.
 */
const WS_BASE = (import.meta.env.VITE_WS_URL || '').replace(/^http/, 'ws');

let socket = null;
let listeners = new Map(); // type -> Set<cb>
let reconnectTimer = null;

function urlFor(gameId) {
  return `${WS_BASE}/ws/rooms/${gameId}`;
}

export function connect(gameId, user, onMessage) {
  disconnect();
  const url = urlFor(gameId);
  const token = localStorage.getItem('mesa_de_rol_token');
  const ws = new WebSocket(`${url}?token=${encodeURIComponent(token ?? '')}`);
  socket = ws;

  ws.onopen = () => {
    // Identificarse con la sala al conectar
    send({ type: 'join', gameId, user });
    if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
  };

  ws.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data);
      // Notificar a escuchadores por tipo
      const cbs = listeners.get(msg.type) || [];
      cbs.forEach((cb) => cb(msg));
      if (onMessage) onMessage(msg);
    } catch (e) {
      console.error('WS message parse error', e);
    }
  };

  ws.onerror = (e) => console.error('WS error', e);

  ws.onclose = () => {
    socket = null;
    // Reconexión automática simple
    if (!reconnectTimer) {
      reconnectTimer = setTimeout(() => connect(gameId, user, onMessage), 2000);
    }
  };

  return ws;
}

export function disconnect() {
  if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
  if (socket) {
    socket.close();
    socket = null;
  }
}

export function isConnected() {
  return socket && socket.readyState === WebSocket.OPEN;
}

export function subscribe(type, cb) {
  if (!listeners.has(type)) listeners.set(type, new Set());
  listeners.get(type).add(cb);
  return () => {
    const set = listeners.get(type);
    if (set) { set.delete(cb); if (set.size === 0) listeners.delete(type); }
  };
}

export function send(msg) {
  if (isConnected()) socket.send(JSON.stringify(msg));
  else console.warn('WS no conectado, mensaje descartado:', msg);
}