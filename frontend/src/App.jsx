import { useState, useEffect } from 'react';
import { useRoomStore } from './store/roomStore';
import { getToken, setToken, removeToken, isTokenExpired } from './services/auth';
import { api, setAuthToken } from './services/api';
import Login from './components/Login';
import GameList from './components/GameList';
import GameCreate from './components/GameCreate';
import Room from './components/Room';

export default function App() {
  const [view, setView] = useState('auth'); // auth | lobby | room
  const user = useRoomStore((s) => s.user);

  useEffect(() => {
    const t = getToken();
    if (t && !isTokenExpired(t)) {
      setToken(t);
      api.setAuthToken(t);
    }
  }, []);

  const handleLogin = () => {
    api.setAuthToken(getToken());
    setView('lobby');
  };

  const handleLogout = () => {
    removeToken();
    api.clearAuthToken();
    setView('auth');
  };

  if (view === 'auth') return <Login onLogin={handleLogin} />;
  if (view === 'lobby') return (
    <div className="lobby">
      <header className="topbar">
        <h1>Mesa de rol</h1>
        <div className="topbar-actions">
          <span>Hola, {user?.name || 'jugador'}</span>
          <button onClick={handleLogout}>Cerrar sesión</button>
        </div>
      </header>
      <main>
        <GameCreate onCreated={() => setView('room')} />
        <GameList onJoin={(gameId) => setView('room')} />
      </main>
    </div>
  );
  return <Room gameId="demo" onLeave={() => setView('lobby')} />;
}