import { db, type Deck, type Tag } from '../db';
import { getCard, isExtraDeckCard } from '../cardStore';
import { banLimit, banLabel, countCopies } from '../util/deckRules';
import { toast } from '../components/toast';

export type Zone = 'main' | 'extra' | 'side';

export async function saveDeck(deck: Deck, patch: Partial<Deck>) {
  if (!deck.id) return;
  await db.decks.update(deck.id, { ...patch, updatedAt: Date.now() });
}

export function grouped(ids: number[]): Array<{ id: number; n: number }> {
  const m = new Map<number, number>();
  ids.forEach((i) => m.set(i, (m.get(i) ?? 0) + 1));
  const order = (id: number) => {
    const c = getCard(id);
    if (!c) return 9;
    if (c.type.includes('Spell')) return 5;
    if (c.type.includes('Trap')) return 6;
    return 1;
  };
  return [...m.entries()]
    .map(([id, n]) => ({ id, n }))
    .sort((a, b) => order(a.id) - order(b.id) || (getCard(a.id)?.name ?? '').localeCompare(getCard(b.id)?.name ?? ''));
}

/** Adiciona uma cópia respeitando limite de 3 e banlist. Retorna o deck novo ou null. */
export function addCard(deck: Deck, id: number, zone?: Zone): Deck | null {
  const c = getCard(id);
  const target: Zone = zone ?? (isExtraDeckCard(c) ? 'extra' : 'main');
  const copies = countCopies(deck, id);
  const lim = Math.min(3, banLimit(id));
  if (copies >= lim) {
    toast(lim === 3 ? `Máximo de 3 cópias de ${c?.name}.` : `${c?.name} está ${banLabel(c?.ban)} na banlist TCG (máx. ${lim}).`);
    return null;
  }
  if (target === 'main' && isExtraDeckCard(c)) { toast(`${c?.name} vai no Extra Deck.`); return null; }
  if (target === 'extra' && !isExtraDeckCard(c)) { toast(`${c?.name} não é carta de Extra Deck.`); return null; }
  const max = target === 'main' ? 60 : 15;
  if (deck[target].length >= max) { toast(`${target === 'main' ? 'Main' : target === 'extra' ? 'Extra' : 'Side'} Deck cheio (máx. ${max}).`); return null; }
  return { ...deck, [target]: [...deck[target], id] };
}

export function removeCard(deck: Deck, id: number, zone: Zone): Deck {
  const arr = deck[zone].slice();
  const i = arr.lastIndexOf(id);
  if (i >= 0) arr.splice(i, 1);
  return { ...deck, [zone]: arr };
}

export function setTags(deck: Deck, id: number, tags: Tag[]): Deck {
  const t = { ...deck.tags };
  if (tags.length) t[String(id)] = tags;
  else delete t[String(id)];
  return { ...deck, tags: t };
}
