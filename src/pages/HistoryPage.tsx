import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { getCard } from '../cardStore';
import { CardImage } from '../components/CardImage';
import { Markdown } from '../components/Markdown';
import { ComboCard } from '../deck/ComboCard';
import { go } from '../router';

export function HistoryPage() {
  const [tab, setTab] = useState<'combos' | 'analises'>('combos');
  const [q, setQ] = useState('');
  const [deckFilter, setDeckFilter] = useState<number | 0>(0);
  const decks = useLiveQuery(() => db.decks.toArray(), []) ?? [];
  const combos = useLiveQuery(() => db.combos.toArray(), []) ?? [];
  const history = useLiveQuery(() => db.history.orderBy('createdAt').reverse().toArray(), []) ?? [];
  const deckName = (id: number | null) => decks.find((d) => d.id === id)?.name ?? 'Deck excluído';
  const s = q.trim().toLowerCase();

  const fCombos = combos
    .filter((c) => (!deckFilter || c.deckId === deckFilter) && (!s || c.name.toLowerCase().includes(s) || c.keys.some((k) => getCard(k)?.name.toLowerCase().includes(s)) || c.steps.toLowerCase().includes(s)))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  const fHist = history.filter((h) => (!deckFilter || h.deckId === deckFilter) && (!s || h.title.toLowerCase().includes(s) || (h.response ?? '').toLowerCase().includes(s)));

  return (
    <section>
      <h1>Histórico</h1>
      <div className="seg">
        <button className={tab === 'combos' ? 'on' : ''} onClick={() => setTab('combos')}>Combos ({combos.length})</button>
        <button className={tab === 'analises' ? 'on' : ''} onClick={() => setTab('analises')}>Análises e mãos ({history.length})</button>
      </div>
      <div className="search-bar">
        <input type="search" placeholder="Buscar por carta, nome ou texto…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={deckFilter} onChange={(e) => setDeckFilter(Number(e.target.value))} aria-label="Filtrar por deck">
          <option value={0}>Todos os decks</option>
          {decks.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </div>

      {tab === 'combos' && (
        fCombos.length === 0 ? <p className="muted">Nenhum combo encontrado.</p> :
        fCombos.map((c) => <ComboCard key={c.id} combo={c} extra={deckName(c.deckId)} onEdit={() => go(`deck/${c.deckId}/combos`)} />)
      )}

      {tab === 'analises' && (
        fHist.length === 0 ? <p className="muted">Nada salvo ainda.</p> :
        fHist.map((h) => (
          <details key={h.id} className="combo">
            <summary>
              {h.hand?.length ? <div className="combo-keys">{h.hand.slice(0, 6).map((k, i) => <CardImage key={i} id={k} />)}</div> : null}
              <div className="combo-title">
                <strong>{h.kind === 'mao' ? 'Mão salva' : h.kind === 'analise-mao' ? 'Análise de mão' : 'Análise de deck'}</strong>
                <span className="muted small">{deckName(h.deckId)} · {new Date(h.createdAt).toLocaleString('pt-BR')}</span>
              </div>
            </summary>
            <div className="combo-body">
              {h.hand?.length ? <p className="small">{h.hand.map((k) => getCard(k)?.name ?? k).join(' · ')}</p> : null}
              {h.response && <Markdown text={h.response} />}
              <div className="row">
                {h.deckId && <button className="btn small" onClick={() => go(`deck/${h.deckId}/mao`)}>Abrir deck</button>}
                <button className="btn small danger" onClick={() => db.history.delete(h.id!)}>Excluir</button>
              </div>
            </div>
          </details>
        ))
      )}
    </section>
  );
}
