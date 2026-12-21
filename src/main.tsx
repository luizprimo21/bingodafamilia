import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { firebaseConfigured } from './lib/firebase';
import { AdminPage } from './pages/AdminPage';
import { PlayerPage } from './pages/PlayerPage';
import './styles.css';

function App() {
  if (!firebaseConfigured) {
    return (
      <main className="screen center">
        <h1 className="logo">🎄 Bingo da Família</h1>
        <p className="muted">
          O Firebase ainda não foi configurado. Siga o README para preencher as variáveis <code>VITE_FIREBASE_*</code>.
        </p>
      </main>
    );
  }
  return window.location.pathname.replace(/\/+$/, '') === '/admin' ? <AdminPage /> : <PlayerPage />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
