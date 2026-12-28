import { useEffect, useState } from 'react';
import { useRoomStore } from '../store/roomStore';
import { useAuthStore } from '../store/authStore';
import { connect, disconnect } from '../services/ws';
import { api } from '../services/api';
import Board from './Board';
import Chat from './Chat';
import DiceRoller from './DiceRoller';
import CharSheet from './CharSheet';
import MembersList from './MembersList';
import SceneSelector from './SceneSelector';
import TokenCreator from './TokenCreator';

export default function Room({ gameId, onLeave }) {
  const { user } = useAuthStore();
  const store = useRoomStore();
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Identificar usuario en el store de sala
    store.setGameId(gameId);
    store.setUser(user);

    // Cargar estado inicial por REST
    api.getGame(gameId)
      .then((game) => {
        store.setGame(game);
        store.setMembers(game.members || []);
      })
      .catch((err) => setError(err.message || 'No se pudo cargar la partida'));

    api.listScenes(gameId).then((scenes) => {
      if (scenes.length) store.setScene(scenes[0]);
    }).catch(() => {});

    // WebSocket (Durable Object por sala)
    const wsUser = {
      id: user?.id,
      name: user?.name,
      role: user?.role,
    };
    connect(gameId, wsUser, (msg) => {
      switch (msg.type) {
        case 'state':
          store.setScene(msg.scene);
          store.setTokens(msg.tokens || []);
          store.setMembers(msg.members || []);
          setConnected(true);
          break;
        case 'token:updated':
          store.updateToken(msg.tokenId, {
            x: msg.x,
            y: msg.y,
            hp: msg.hp,
            mp: msg.mp,
            maxHp: msg.maxHp,
            maxMp: msg.maxMp,
            name: msg.name,
          });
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
        case 'scene:changed':
          store.setScene(msg.scene);
          store.setTokens(msg.tokens || []);
          break;
        case 'error':
          break;
        default:
          break;
      }
    });

    return () => {
      disconnect();
      setConnected(false);
    };
  }, [gameId, user]);

  const isMaster = user?.role === 'master';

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
          <MembersList gameId={gameId} />
          {isMaster && <SceneSelector gameId={gameId} />}
          {isMaster && store.sceneId && (
            <TokenCreator gameId={gameId} sceneId={store.sceneId} />
          )}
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