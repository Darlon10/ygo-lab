import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Combo, type Deck } from '../db';
import { getCard } from '../cardStore';
import { useSettings } from '../settings';
import { analyzeKeys, suggestedGroups } from '../util/combos';
import { comboProbability, pct } from '../util/hypergeo';
import { CardImage } from '../components/CardImage';
import { Markdown } from '../components/Markdown';
import { Modal } from '../components/Modal';
import { toast } from '../components/toast';
import { ComboCard } from './ComboCard';
import { ComboForm } from './ComboForm';

export function CombosTab({ deck }: { deck: Deck }) {
  const settings = useSettings();
  const combos = useLiveQuery(() => db.combos.where('deckId').equals(deck.id!).toArray(), [deck.id]) ?? [];
  const [q, setQ] = useState('');
  const [form, setForm] = useState<Partial<Combo> | null>(null);
  const [del, setDel] = useState<Combo | null>(null);
  const keys = useMemo(() => analyzeKeys(deck), [deck]);
  const groups = useMemo(() => suggestedGroups(deck, settings.maxComboCards), [deck, settings.maxComboCards]);

  const filtered = combos
    .filter((c) => {
      const s = q.trim().toLowerCase();
      if (!s) return true;
      return c.name.toLowerCase().includes(s) || c.keys.some((k) => getCard(k)?.name.toLowerCase().includes(s)) || c.steps.toLowerCase().includes(s);
    })
    .sort((a, b) => b.keys.length - a.keys.length || a.name.localeCompare(b.name));

  return (
    <div>
      <div className="row-between">
        <h3>Combos cadastrados ({combos.length})</h3>
        <button className="btn primary" onClick={() => setForm({})}>+ Novo combo</button>
      </div>
      {combos.length > 0 && <input type="search" placeholder="Buscar combo por nome ou carta…" value={q} onChange={(e) => setQ(e.target.value)} />}
      {combos.length === 0 && <p className="muted small">Nenhum combo ainda. Crie um do zero ou a partir das sugestões abaixo.</p>}
      {filtered.map((c) => (
        <ComboCard key={c.id} combo={c} extra={`abre ${pct(comboProbability(deck.main, c.keys, 5))}`} onEdit={() => setForm(c)} onDelete={() => setDel(c)} />
      ))}

      <h3>Cartas-chave sugeridas</h3>
      <p className="muted small">O app lê o texto das cartas (buscas, invocações do Deck, conexões por nome) e as suas marcações de starter/extender.</p>
      {keys.length === 0 ? <p className="muted small">Nenhuma carta-chave detectada no Main.</p> : (
        <ul className="key-list">
          {keys.slice(0, 15).map((k) => (
            <li key={k.id}>
              <CardImage id={k.id} />
              <div>
                <strong>{getCard(k.id)?.name}</strong>
                <span className="muted small">{k.reasons.join(' · ')}</span>
                {k.reach.length > 0 && <span className="small">Acessa: {k.reach.slice(0, 5).map((r) => getCard(r)?.name).join(', ')}{k.reach.length > 5 ? '…' : ''}</span>}
                <button className="btn small" onClick={() => setForm({ keys: [k.id] })}>Criar combo com esta carta</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {settings.maxComboCards > 1 && (
        <>
          <h3>Combinações sugeridas (até {settings.maxComboCards} cartas)</h3>
          {groups.length === 0 ? <p className="muted small">Marque starters e extenders para receber sugestões de pares e trios.</p> : groups.map((g, i) => (
            <div key={i} className="possibility">
              <div className="combo-keys">{g.keys.map((k) => <CardImage key={k} id={k} />)}</div>
              <div>
                <strong>{g.title}</strong> <span className="muted small">· abre {pct(comboProbability(deck.main, g.keys, 5))}</span>
                <Markdown text={g.lines.map((l) => `- ${l}`).join('\n')} />
                <button className="btn small" onClick={() => setForm({ keys: g.keys, name: g.title, notes: g.lines.join('\n'), source: 'auto' })}>Criar combo</button>
              </div>
            </div>
          ))}
        </>
      )}

      {form && <ComboForm deck={deck} maxCards={settings.maxComboCards} initial={form} onClose={() => setForm(null)} />}
      {del && (
        <Modal title="Excluir combo" onClose={() => setDel(null)} footer={<><button className="btn" onClick={() => setDel(null)}>Cancelar</button><button className="btn danger" onClick={async () => { await db.combos.delete(del.id!); setDel(null); toast('Combo excluído.'); }}>Excluir "{del.name}"</button></>}>
          <p>O combo "{del.name}" será excluído. Isso não pode ser desfeito (a não ser por um backup).</p>
        </Modal>
      )}
    </div>
  );
}
