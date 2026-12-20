import { useMemo, useState, type ReactNode } from 'react';
import { allCards, useCardStore, cardTypeLabel } from '../cardStore';
import type { Card } from '../db';
import { CardImage } from './CardImage';
import { banLabel } from '../util/deckRules';

export interface Filters {
  q: string;
  inText: boolean;
  kind: '' | 'Monster' | 'Spell' | 'Trap';
  type: string;
  attribute: string;
  race: string;
  level: string;
  archetype: string;
}

const empty: Filters = { q: '', inText: false, kind: '', type: '', attribute: '', race: '', level: '', archetype: '' };

function kindOf(c: Card): 'Monster' | 'Spell' | 'Trap' | 'Other' {
  if (c.type.includes('Spell')) return 'Spell';
  if (c.type.includes('Trap')) return 'Trap';
  if (c.type.includes('Monster')) return 'Monster';
  return 'Other';
}

const ATTR_PT: Record<string, string> = { DARK: 'TREVAS', LIGHT: 'LUZ', EARTH: 'TERRA', WATER: 'ÁGUA', FIRE: 'FOGO', WIND: 'VENTO', DIVINE: 'DIVINO' };

interface Props {
  renderAction?: (c: Card) => ReactNode;
  onOpen?: (c: Card) => void;
  initial?: Partial<Filters>;
}

export function SearchPanel({ renderAction, onOpen, initial }: Props) {
  const store = useCardStore();
  const [f, setF] = useState<Filters>({ ...empty, ...initial });
  const [limit, setLimit] = useState(60);
  const [showFilters, setShowFilters] = useState(false);

  const options = useMemo(() => {
    const types = new Set<string>(), races = new Set<string>(), archs = new Set<string>();
    for (const c of allCards()) {
      types.add(c.type);
      if (c.race) races.add(c.race);
      if (c.archetype) archs.add(c.archetype);
    }
    const s = (x: Set<string>) => [...x].sort((a, b) => a.localeCompare(b));
    return { types: s(types), races: s(races), archs: s(archs) };
  }, [store.rev]);

  const results = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    const lvl = f.level === '' ? null : Number(f.level);
    return allCards().filter((c) => {
      if (q && !c.name.toLowerCase().includes(q) && !(f.inText && c.desc.toLowerCase().includes(q))) return false;
      if (f.kind && kindOf(c) !== f.kind) return false;
      if (f.type && c.type !== f.type) return false;
      if (f.attribute && c.attribute !== f.attribute) return false;
      if (f.race && c.race !== f.race) return false;
      if (lvl !== null && (c.level ?? c.linkval) !== lvl) return false;
      if (f.archetype && c.archetype !== f.archetype) return false;
      return true;
    });
  }, [f, store.rev]);

  const set = (patch: Partial<Filters>) => {
    setF((x) => ({ ...x, ...patch }));
    setLimit(60);
  };
  const activeFilters = [f.kind, f.type, f.attribute, f.race, f.level, f.archetype].filter(Boolean).length;

  return (
    <div className="search-panel">
      <div className="search-bar">
        <input type="search" placeholder="Buscar carta pelo nome…" value={f.q} onChange={(e) => set({ q: e.target.value })} aria-label="Nome da carta" />
        <button className={`btn ${activeFilters ? 'primary' : ''}`} onClick={() => setShowFilters((s) => !s)}>
          Filtros{activeFilters ? ` (${activeFilters})` : ''}
        </button>
      </div>
      {showFilters && (
        <div className="filters">
          <label className="check"><input type="checkbox" checked={f.inText} onChange={(e) => set({ inText: e.target.checked })} /> Buscar também no texto</label>
          <label>Categoria
            <select value={f.kind} onChange={(e) => set({ kind: e.target.value as Filters['kind'], type: '' })}>
              <option value="">Todas</option><option value="Monster">Monstro</option><option value="Spell">Magia</option><option value="Trap">Armadilha</option>
            </select>
          </label>
          <label>Tipo
            <select value={f.type} onChange={(e) => set({ type: e.target.value })}>
              <option value="">Todos</option>
              {options.types.filter((t) => !f.kind || t.includes(f.kind)).map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
          <label>Atributo
            <select value={f.attribute} onChange={(e) => set({ attribute: e.target.value })}>
              <option value="">Todos</option>
              {Object.keys(ATTR_PT).map((a) => <option key={a} value={a}>{ATTR_PT[a]}</option>)}
            </select>
          </label>
          <label>Raça / Tipo de magia
            <select value={f.race} onChange={(e) => set({ race: e.target.value })}>
              <option value="">Todas</option>
              {options.races.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </label>
          <label>Nível / Rank / Link
            <input type="number" min={0} max={13} value={f.level} onChange={(e) => set({ level: e.target.value })} />
          </label>
          <label>Arquétipo
            <input list="arch-list" value={f.archetype} onChange={(e) => set({ archetype: e.target.value })} placeholder="Ex.: Shiranui" />
            <datalist id="arch-list">{options.archs.map((a) => <option key={a} value={a} />)}</datalist>
          </label>
          <button className="btn" onClick={() => set({ ...empty, q: f.q })}>Limpar filtros</button>
        </div>
      )}
      <p className="muted small">{results.length.toLocaleString('pt-BR')} carta(s)</p>
      <ul className="card-list">
        {results.slice(0, limit).map((c) => (
          <li key={c.id} className="card-row">
            <CardImage id={c.id} onClick={() => onOpen?.(c)} />
            <div className="card-row-info" onClick={() => onOpen?.(c)}>
              <strong>{c.name}</strong>
              <span className="muted small">{cardTypeLabel(c)}{c.attribute ? ` · ${ATTR_PT[c.attribute] ?? c.attribute}` : ''}{c.level != null ? ` · Nv ${c.level}` : ''}{c.linkval != null ? ` · Link ${c.linkval}` : ''}</span>
              {c.ban && <span className={`ban ban-${c.ban}`}>{banLabel(c.ban)}</span>}
            </div>
            {renderAction && <div className="card-row-act">{renderAction(c)}</div>}
          </li>
        ))}
      </ul>
      {results.length > limit && <button className="btn wide" onClick={() => setLimit((l) => l + 60)}>Mostrar mais</button>}
    </div>
  );
}
