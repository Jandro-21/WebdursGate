import { useEffect, useState } from 'react';
import { useRoomStore } from '../store/roomStore';
import { connect, subscribe, send, disconnect, isConnected } from '../services/ws';
import { api } from '../services/api';
import Board from './Board';
import Chat from './Chat';
import DiceRoller from './DiceRoller';
import CharSheet from './CharSheet';

export default function Room({ gameId, onLeave }) {
  const [connected, setConnected] = useState(false);
  const store = useRoomStore();

  useEffect(() => {
    // Cargar estado inicial de la partida (REST)
    api.getGame(gameId)
      .then((game) => {
        store.setGame(game);
        store.setMembers(game.members || []);
      })
      .catch((err) => store.setError(err.message || 'No se pudo cargar la partida'));

    api.listScenes(gameId).then((scenes) => {
      if (scenes.length) store.setScene(scenes[0]);
    });
    api.listTokens(gameId, store.sceneId || '').then((tokens) => store.setTokens(tokens));
    api.listSheets(gameId).then(store.setSheets);
    api.listRolls(gameId).then((rolls) => store.setRolls(rolls));
    api.listMessages(gameId).then((msgs) => store.setMessages(msgs));

    // Conectar WebSocket (Durable Object por sala)
    const user = { id: store.user?.id, name: store.user?.name, role: store.user?.role };
    connect(gameId, user, (msg) => {
      switch (msg.type) {
        case 'state':
          store.setScene(msg.scene);
          store.setTokens(msg.tokens || []);
          store.setMembers(msg.members || []);
          setConnected(true);
          break;
        case 'token:updated':
          store.updateToken(msg.tokenId, { x: msg.x, y: msg.y, hp: msg.hp, mp: msg.mp });
          break;
        case 'member:joined':
        case 'member:left':
          store.setMembers(msg.members || []);
          break;
        case 'roll':
          store.addRoll(msg.roll);
          store.addMessage(msg.message);
          break;
        case 'chat':
          store.addMessage(msg.message);
          break;
        case 'error':
          store.setError(msg.message);
          break;
        default:
          break;
      }
    });

    // Suscribirse a cambios del store y reenviar intenciones al servidor
    const unsub = subscribe('state:sync', (m) => send(m));

    return () => {
      unsub();
      disconnect();
      setConnected(false);
    };
  }, [gameId]);

  // Enviar intención de mover token cuando el store lo notifica
  useEffect(() => {
    // Esto se maneja via onDragEnd en Board llamando a ws.send directamente
  }, []);

  return (
    <div className="room">
      <header className="room-header">
        <h1>{store.game?.name || 'Sala'}</h1>
        <div className="room-meta">
          <span>Sistema: {store.game?.system || '—'}</span>
          <span>Escena: {store.scene?.name || '—'}</span>
          <span className={`conn ${connected ? 'online' : 'offline'}`}>
            {connected ? 'Conectado' : 'Conectando...'}
          </span>
        </div>
        <button onClick={onLeave}>Salir</button>
      </header>
      <div className="room-body">
        <aside className="sidebar">
          <h3>Miembros</h3>
          <ul>
            {(store.members || []).map((m) => (
              <li key={m.id} className={`member ${m.role === 'master' ? 'master' : ''}`}>
                {m.name} {m.role === 'master' && '(Máster)'} {m.online ? '●' : '○'}
              </li>
            ))}
          </ul>
          <DiceRoller gameId={gameId} />
          <CharSheet gameId={gameId} />
        </aside>
        <main className="board-area">
          <Board />
        </main>
        <section className="chat-area">
          <Chat gameId={gameId} />
        </section>
      </div>
    </div>
  );
}