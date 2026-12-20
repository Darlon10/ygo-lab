import { getCard, isExtraDeckCard } from '../cardStore';
import type { Deck } from '../db';

export function banLimit(id: number): number {
  const c = getCard(id);
  if (!c?.ban) return 3;
  return c.ban === 'Banned' ? 0 : c.ban === 'Limited' ? 1 : 2;
}

export function banLabel(ban?: string): string {
  if (ban === 'Banned') return 'Proibida';
  if (ban === 'Limited') return 'Limitada';
  if (ban === 'Semi-Limited') return 'Semi-limitada';
  return 'Liberada';
}

export function countCopies(deck: Deck, id: number): number {
  return [...deck.main, ...deck.extra, ...deck.side].filter((x) => x === id).length;
}

export function validateDeck(deck: Deck): string[] {
  const w: string[] = [];
  if (deck.main.length < 40) w.push(`Main Deck com ${deck.main.length} cartas (mínimo 40).`);
  if (deck.main.length > 60) w.push(`Main Deck com ${deck.main.length} cartas (máximo 60).`);
  if (deck.extra.length > 15) w.push(`Extra Deck com ${deck.extra.length} cartas (máximo 15).`);
  if (deck.side.length > 15) w.push(`Side Deck com ${deck.side.length} cartas (máximo 15).`);
  const all = [...deck.main, ...deck.extra, ...deck.side];
  const counts = new Map<number, number>();
  all.forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1));
  for (const [id, n] of counts) {
    const c = getCard(id);
    const name = c?.name ?? `Carta desconhecida (${id})`;
    if (n > 3) w.push(`${name}: ${n} cópias (máximo 3).`);
    const lim = banLimit(id);
    if (lim < 3 && n > lim) w.push(`${name}: ${n} cópias, mas está ${banLabel(c?.ban)} na banlist TCG (máx. ${lim}).`);
    if (!c) w.push(`Código ${id} não encontrado no banco (atualize o banco de cartas).`);
  }
  for (const id of new Set(deck.main)) if (isExtraDeckCard(getCard(id))) w.push(`${getCard(id)!.name} é de Extra Deck, mas está no Main.`);
  for (const id of new Set(deck.extra)) {
    const c = getCard(id);
    if (c && !isExtraDeckCard(c)) w.push(`${c.name} não é de Extra Deck, mas está no Extra.`);
  }
  return w;
}

export function emptyDeck(name: string): Deck {
  const now = Date.now();
  return { name, main: [], extra: [], side: [], tags: {}, createdAt: now, updatedAt: now };
}
