import { useState } from 'react';
import { api } from '../services/api';
import { setToken, removeToken } from '../services/auth';

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const { token } = await api.login({ email, password });
        setToken(token);
        onLogin();
      } else {
        await api.register({ email, password, name });
        const { token } = await api.login({ email, password });
        setToken(token);
        onLogin();
      }
    } catch (err) {
      setError(err.data?.error || err.message || 'Error inesperado');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    removeToken();
    api.clearAuthToken();
  };

  return (
    <div className="login">
      <div className="login-card">
        <h1>{mode === 'login' ? 'Iniciar sesión' : 'Registrarse'}</h1>
        <form onSubmit={handleSubmit} className="login-form">
          {mode === 'register' && (
            <>
              <label>Nombre visible</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tu nombre"
              />
            </>
          )}
          <label>Email</label>
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="correo@ejemplo.com" />
          <label>Contraseña</label>
          <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
          {error && <p className="error">{error}</p>}
          <button type="submit" disabled={loading}>
            {loading ? 'Procesando...' : mode === 'login' ? 'Entrar' : 'Crear cuenta'}
          </button>
        </form>
        <p className="switch">
          {mode === 'login'
            ? '¿No tienes cuenta? <button type="button" onClick={() => setMode("register")}>Regístrate</button>'
            : '¿Ya tienes cuenta? <button type="button" onClick={() => setMode("login")}>Inicia sesión</button>'}
        </p>
        <button type="button" onClick={handleLogout} className="logout">
          Cerrar sesión
        </button>
      </div>
    </div>
  );
}