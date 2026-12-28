import { useState } from 'react';

export default function Landing({ onEnterDemo, onLogin }) {
  return (
    <div className="landing">
      <nav className="landing-nav">
        <div className="logo">Mesa de rol</div>
        <div className="landing-nav-actions">
          <button onClick={onLogin}>Iniciar sesión</button>
          <button onClick={onEnterDemo} className="demo">Demo sin registro</button>
        </div>
      </nav>
      <header className="landing-hero">
        <h1>Mesa de rol virtual</h1>
        <p>Salas, tablero compartido, dados, fichas y chat en una web. Para ahorrar dados, papel y lío.</p>
        <div className="landing-hero-actions">
          <button onClick={onEnterDemo} className="primary">Probar demo (sin registro)</button>
          <button onClick={onLogin}>Iniciar sesión</button>
        </div>
      </header>
      <section className="landing-features">
        <h2>¿Qué ofrece?</h2>
        <div className="features-grid">
          <div className="feature-card">
            <span className="feature-icon">🎲</span>
            <h3>Dados en servidor</h3>
            <p>Tiradas XdY+Z calculadas y validadas en el servidor. Sin trucos.</p>
          </div>
          <div className="feature-card">
            <span className="feature-icon">🗺</span>
            <h3>Tablero compartido</h3>
            <p>Tokens, rejilla, zoom y cámara sincronizados en tiempo real.</p>
          </div>
          <div className="feature-card">
            <span className="feature-icon">📋</span>
            <h3>Fichas de personaje</h3>
            <p>Atributos libres clave/valor vinculadas a tokens.</p>
          </div>
          <div className="feature-card">
            <span className="feature-icon">💬</span>
            <h3>Chat y tiradas</h3>
            <p>Mismo hilo para mensajes y tiradas, con tiradas ocultas del máster.</p>
          </div>
        </div>
      </section>
      <section className="landing-stack">
        <h2>Tecnología</h2>
        <div className="stack-tags">
          <span>React + Vite</span>
          <span>Konva (canvas 2D)</span>
          <span>Cloudflare Workers + Hono</span>
          <span>Durable Objects (WebSocket)</span>
          <span>D1 (SQLite)</span>
          <span>R2 (imágenes)</span>
          <span>Vercel</span>
        </div>
      </section>
      <footer className="landing-footer">
        <p>Proyecto de Alejandro — Portfolio</p>
      </footer>
    </div>
  );
}