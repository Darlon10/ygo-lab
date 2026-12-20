import { useEffect, useState } from 'react';
import { useRoute } from './router';
import { useCardStore, loadFromDb, downloadDatabase } from './cardStore';
import { useSettings } from './settings';
import { ToastHost } from './components/toast';
import { SearchPage } from './pages/SearchPage';
import { CardPage } from './pages/CardPage';
import { DecksPage } from './pages/DecksPage';
import { DeckPage } from './pages/DeckPage';
import { HistoryPage } from './pages/HistoryPage';
import { SettingsPage } from './pages/SettingsPage';

const NAV = [
  { path: 'decks', label: 'Decks', icon: '🗂' },
  { path: 'cartas', label: 'Cartas', icon: '🔎' },
  { path: 'historico', label: 'Histórico', icon: '📜' },
  { path: 'config', label: 'Config.', icon: '⚙' }
];

function FirstRun() {
  const [bytes, setBytes] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const start = () => {
    setError(null);
    setBytes(0);
    downloadDatabase(setBytes).catch((e) => setError(navigator.onLine ? (e as Error).message : 'Sem internet.'));
  };
  useEffect(start, []);
  return (
    <div className="first-run">
      <h1>YGO Deck Lab</h1>
      {error ? (
        <>
          <p>Não foi possível baixar o banco de cartas: {error}</p>
          <p className="muted small">Na primeira abertura é preciso internet. Depois tudo funciona offline.</p>
          <button className="btn primary" onClick={start}>Tentar de novo</button>
        </>
      ) : (
        <>
          <div className="spinner" aria-hidden />
          <p>Baixando o banco de cartas (só na primeira vez)…</p>
          <p className="muted small">{(bytes / 1048576).toFixed(1)} MB recebidos</p>
        </>
      )}
    </div>
  );
}

export function App() {
  const store = useCardStore();
  const settings = useSettings();
  const route = useRoute();
  const [dbLoaded, setDbLoaded] = useState(false);

  useEffect(() => { loadFromDb().then(() => setDbLoaded(true)); }, []);
  useEffect(() => { document.documentElement.dataset.theme = settings.theme; }, [settings.theme]);

  const [page, a, b] = route;
  let content;
  if (!dbLoaded) content = <div className="first-run"><div className="spinner" /></div>;
  else if (store.count === 0) content = <FirstRun />;
  else if (page === 'cartas') content = <SearchPage />;
  else if (page === 'carta' && a) content = <CardPage id={Number(a)} />;
  else if (page === 'deck' && a) content = <DeckPage id={Number(a)} tab={b} />;
  else if (page === 'historico') content = <HistoryPage />;
  else if (page === 'config') content = <SettingsPage />;
  else content = <DecksPage />;

  const current = page === 'deck' ? 'decks' : page === 'carta' ? 'cartas' : page || 'decks';
  return (
    <>
      <main className="container">{content}</main>
      {store.count > 0 && (
        <nav className="bottom-nav">
          {NAV.map((n) => (
            <a key={n.path} href={`#/${n.path}`} className={current === n.path ? 'on' : ''}>
              <span aria-hidden>{n.icon}</span>
              {n.label}
            </a>
          ))}
        </nav>
      )}
      <ToastHost />
    </>
  );
}
