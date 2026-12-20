import { useState } from 'react';
import type { Deck } from '../db';
import { getCard, isExtraDeckCard } from '../cardStore';
import { CardImage } from '../components/CardImage';
import { Modal } from '../components/Modal';
import { SearchPanel } from '../components/SearchPanel';
import { CardDetail } from '../components/CardDetail';
import { TagBadges, TagEditor } from '../components/TagChips';
import { validateDeck } from '../util/deckRules';
import { addCard, grouped, removeCard, saveDeck, setTags, type Zone } from './shared';

const ZONES: Array<{ id: Zone; label: string; min?: number; max: number }> = [
  { id: 'main', label: 'Main Deck', min: 40, max: 60 },
  { id: 'extra', label: 'Extra Deck', max: 15 },
  { id: 'side', label: 'Side Deck', max: 15 }
];

export function DeckListTab({ deck }: { deck: Deck }) {
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<{ id: number; zone: Zone } | null>(null);
  const warnings = validateDeck(deck);

  const apply = (d: Deck | null) => d && saveDeck(deck, { main: d.main, extra: d.extra, side: d.side, tags: d.tags });
  const openCard = open ? getCard(open.id) : undefined;
  const countIn = (id: number, z: Zone) => deck[z].filter((x) => x === id).length;

  return (
    <div>
      {warnings.length > 0 && (
        <details className="alert" open={warnings.length <= 3}>
          <summary>⚠ {warnings.length} aviso(s) no deck</summary>
          <ul className="warn-list">{warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
        </details>
      )}
      <button className="btn primary wide" onClick={() => setAdding(true)}>+ Adicionar cartas</button>

      {ZONES.map((z) => {
        const n = deck[z.id].length;
        const bad = n > z.max || (z.min != null && n < z.min);
        return (
          <div key={z.id} className="zone">
            <h3>{z.label} <span className={bad ? 'warn-text' : 'muted'}>{n}{z.min ? `/${z.min}–${z.max}` : `/${z.max}`}</span></h3>
            {n === 0 ? <p className="muted small">Vazio.</p> : (
              <div className="card-grid">
                {grouped(deck[z.id]).map(({ id, n: copies }) => (
                  <div key={id} className="grid-cell" onClick={() => setOpen({ id, zone: z.id })}>
                    <CardImage id={id} badge={copies > 1 ? `x${copies}` : undefined} />
                    <TagBadges tags={deck.tags[String(id)] ?? []} />
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {adding && (
        <Modal title="Adicionar cartas" onClose={() => setAdding(false)}>
          <SearchPanel
            renderAction={(c) => (
              <div className="col">
                <button className="btn small primary" onClick={() => apply(addCard(deck, c.id))}>+ {isExtraDeckCard(c) ? 'Extra' : 'Main'}</button>
                <button className="btn small" onClick={() => apply(addCard(deck, c.id, 'side'))}>+ Side</button>
              </div>
            )}
            onOpen={(c) => setOpen({ id: c.id, zone: isExtraDeckCard(c) ? 'extra' : 'main' })}
          />
        </Modal>
      )}

      {open && (
        <Modal title={openCard?.name ?? `Código ${open.id}`} onClose={() => setOpen(null)}>
          {openCard ? (
            <CardDetail card={openCard}>
              <h4>Neste deck</h4>
              {(['main', 'extra', 'side'] as Zone[]).filter((z) => z !== (isExtraDeckCard(openCard) ? 'main' : 'extra')).map((z) => (
                <div key={z} className="stepper">
                  <span>{z === 'main' ? 'Main' : z === 'extra' ? 'Extra' : 'Side'}</span>
                  <button className="btn small" onClick={() => apply(removeCard(deck, open.id, z))} disabled={!countIn(open.id, z)} aria-label="Remover uma cópia">−</button>
                  <b>{countIn(open.id, z)}</b>
                  <button className="btn small" onClick={() => apply(addCard(deck, open.id, z))} aria-label="Adicionar uma cópia">+</button>
                </div>
              ))}
              <h4>Marcação</h4>
              <TagEditor tags={deck.tags[String(open.id)] ?? []} onChange={(t) => apply(setTags(deck, open.id, t))} />
            </CardDetail>
          ) : (
            <div>
              <p>Esta carta não está no banco local. Atualize o banco nas Configurações.</p>
              <button className="btn" onClick={() => { apply(removeCard(deck, open.id, open.zone)); }}>Remover uma cópia</button>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
