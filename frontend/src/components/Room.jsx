import { useEffect, useState } from 'react';
import { useRoomStore } from '../store/roomStore';
import { useAuthStore } from '../store/authStore';
import { connect, disconnect, subscribe } from '../services/ws';
import { api } from '../services/api';
import Board from './Board';
import Chat from './Chat';
import DiceRoller from './DiceRoller';
import CharSheet from './CharSheet';
import MembersList from './MembersList';
import SceneSelector from './SceneSelector';
import TokenCreator from './TokenCreator';
import InitiativeTracker from './InitiativeTracker';
import MeasureTool from './MeasureTool';
import DrawTool from './DrawTool';
import AreaTemplates from './AreaTemplates';
import TokenStatus from './TokenStatus';
import FogOfWar from './FogOfWar';
import LibraryPanel from './LibraryPanel';
import MasterNotes from './MasterNotes';

export default function Room({ gameId, onLeave }) {
  const { user } = useAuthStore();
  const store = useRoomStore();
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    store.setGameId(gameId);
    store.setUser(user);

    api.getGame(gameId)
      .then((game) => {
        store.setGame(game);
        store.setMembers(game.members || []);
      })
      .catch((err) => setError(err.message || 'No se pudo cargar la partida'));

    api.listScenes(gameId).then((scenes) => {
      if (scenes.length) store.setScene(scenes[0]);
    }).catch(() => {});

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
            x: msg.x, y: msg.y, hp: msg.hp, mp: msg.mp,
            maxHp: msg.maxHp, maxMp: msg.maxMp, name: msg.name,
            status_effects: msg.status_effects,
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
        case 'initiative:updated':
          setInitiative(msg.initiative || []);
          setCurrentTurn(msg.current_turn || null);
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

  const [initiative, setInitiative] = useState([]);
  const [currentTurn, setCurrentTurn] = useState(null);
  const isMaster = user?.role === 'master';
  const activeToken = store.tokens.find((t) => t.id === store.selectedTokenId) || null;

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
          <InitiativeTracker
            gameId={gameId}
            initiative={initiative}
            currentTurn={currentTurn}
          />
          <MeasureTool gameId={gameId} sceneId={store.sceneId} gridSize={store.scene?.gridSize || 40} />
          <DrawTool gameId={gameId} sceneId={store.sceneId} />
          <AreaTemplates gameId={gameId} sceneId={store.sceneId} />
          {isMaster && (
            <>
              <FogOfWar gameId={gameId} sceneId={store.sceneId} />
              <MasterNotes gameId={gameId} />
            </>
          )}
          <LibraryPanel />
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
      {activeToken && (
        <div className="token-status-panel">
          <TokenStatus gameId={gameId} sceneId={store.sceneId} token={activeToken} />
          <button onClick={() => store.setSelectedTokenId(null)}>Cerrar</button>
        </div>
      )}
    </div>
  );
}