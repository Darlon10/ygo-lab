import { getCard } from '../cardStore';
import type { Card, Combo, Deck, Tag } from '../db';

/** Combos cadastrados que a mão consegue fazer (todas as cartas-chave na mão). */
export function matchCombos(hand: number[], combos: Combo[]): Combo[] {
  const have = new Map<number, number>();
  hand.forEach((h) => have.set(h, (have.get(h) ?? 0) + 1));
  return combos
    .filter((c) => {
      const need = new Map<number, number>();
      c.keys.forEach((k) => need.set(k, (need.get(k) ?? 0) + 1));
      for (const [k, v] of need) if ((have.get(k) ?? 0) < v) return false;
      return c.keys.length > 0;
    })
    .sort((a, b) => b.keys.length - a.keys.length || a.name.localeCompare(b.name));
}

export interface KeyInfo {
  id: number;
  score: number;
  reasons: string[];
  reach: number[]; // cartas do deck que esta carta pode acessar (pelo texto)
  mentions: string[];
}

const PATTERNS: Array<[RegExp, number, string]> = [
  [/add (?:1|one|up to \w+|\w+)?.{0,80}?from your deck to your hand/i, 3, 'Busca carta do Deck'],
  [/special summon.{0,80}?from your deck/i, 3, 'Invoca do Deck'],
  [/special summon this card from your hand|you can special summon this card \(from your hand\)/i, 2, 'Se invoca da mão'],
  [/send.{0,60}?from your deck to the gy/i, 1, 'Manda do Deck ao Cemitério'],
  [/special summon.{0,60}?from your (?:gy|graveyard)/i, 1, 'Revive do Cemitério'],
  [/\bdraw\b/i, 1, 'Compra cartas'],
  [/add.{0,60}?from your (?:gy|graveyard) to your hand/i, 1, 'Recupera do Cemitério']
];

function quoted(desc: string): string[] {
  const out = new Set<string>();
  for (const m of desc.matchAll(/"([^"]{2,60})"/g)) out.add(m[1]);
  return [...out];
}

function reachOf(card: Card, deckCards: Card[]): { reach: number[]; mentions: string[] } {
  const mentions = quoted(card.desc).filter((q) => q !== card.name);
  const reach = new Set<number>();
  for (const q of mentions) {
    const ql = q.toLowerCase();
    for (const d of deckCards) {
      if (d.id === card.id) continue;
      if (d.name.toLowerCase().includes(ql) || d.archetype?.toLowerCase() === ql) reach.add(d.id);
    }
  }
  return { reach: [...reach], mentions };
}

export function tagsOf(deck: Deck, id: number): Tag[] {
  return deck.tags[String(id)] ?? [];
}

/** Analisa as cartas do Main e sugere quais podem ser cartas-chave. */
export function analyzeKeys(deck: Deck): KeyInfo[] {
  const uniq = [...new Set(deck.main)];
  const deckCards = [...new Set([...deck.main, ...deck.extra])].map((id) => getCard(id)).filter(Boolean) as Card[];
  const out: KeyInfo[] = [];
  for (const id of uniq) {
    const c = getCard(id);
    if (!c) continue;
    const reasons: string[] = [];
    let score = 0;
    const tags = tagsOf(deck, id);
    if (tags.includes('starter')) { score += 4; reasons.push('Marcada como starter'); }
    if (tags.includes('extender')) { score += 2; reasons.push('Marcada como extender'); }
    if (tags.includes('handtrap')) score -= 3;
    if (tags.includes('brick')) score -= 6;
    for (const [re, pts, label] of PATTERNS) if (re.test(c.desc)) { score += pts; reasons.push(label); }
    const { reach, mentions } = reachOf(c, deckCards);
    if (reach.length) { score += Math.min(3, reach.length); reasons.push(`Conecta com ${reach.length} carta(s) do deck`); }
    if (score > 0) out.push({ id, score, reasons, reach, mentions });
  }
  return out.sort((a, b) => b.score - a.score);
}

export interface Possibility {
  keys: number[];
  title: string;
  lines: string[];
  score: number;
}

function nameOf(id: number) {
  return getCard(id)?.name ?? `#${id}`;
}

/** Monta uma "possibilidade" simples a partir de 1–3 cartas-chave. */
export function describePossibility(keys: number[], infos: Map<number, KeyInfo>, deck: Deck): Possibility {
  const lines: string[] = [];
  const union = new Set<number>();
  let score = 0;
  for (const k of keys) {
    const info = infos.get(k);
    const c = getCard(k);
    if (!c) continue;
    if (info) {
      score += info.score;
      const what = info.reasons.filter((r) => !r.startsWith('Marcada') && !r.startsWith('Conecta')).join(', ');
      let line = `**${c.name}**${what ? ` — ${what}` : ''}`;
      if (info.reach.length) {
        const ext = info.reach.filter((r) => deck.extra.includes(r));
        const main = info.reach.filter((r) => !deck.extra.includes(r));
        if (main.length) line += `. Pode acessar: ${main.slice(0, 6).map(nameOf).join(', ')}${main.length > 6 ? '…' : ''}`;
        if (ext.length) line += `. Do Extra: ${ext.slice(0, 4).map(nameOf).join(', ')}`;
        info.reach.forEach((r) => union.add(r));
      }
      lines.push(line + '.');
    } else {
      lines.push(`**${c.name}** — sem efeito de acesso detectado.`);
    }
  }
  if (keys.length > 1) {
    // Conexões entre as cartas da combinação
    for (const a of keys)
      for (const b of keys)
        if (a !== b && infos.get(a)?.reach.includes(b)) {
          lines.push(`${nameOf(a)} menciona ${nameOf(b)} — as duas se conectam.`);
          score += 2;
        }
    const archs = keys.map((k) => getCard(k)?.archetype).filter(Boolean);
    if (archs.length === keys.length && new Set(archs).size === 1) {
      lines.push(`Todas são do arquétipo "${archs[0]}".`);
      score += 1;
    }
    const extraHits = [...union].filter((r) => deck.extra.includes(r));
    if (extraHits.length) lines.push(`Juntas, podem levar a: ${extraHits.slice(0, 5).map(nameOf).join(', ')}.`);
  }
  return { keys, title: keys.map(nameOf).join(' + '), lines, score };
}

function combinations<T>(arr: T[], k: number): T[][] {
  const out: T[][] = [];
  const rec = (start: number, acc: T[]) => {
    if (acc.length === k) { out.push(acc.slice()); return; }
    for (let i = start; i < arr.length; i++) { acc.push(arr[i]); rec(i + 1, acc); acc.pop(); }
  };
  rec(0, []);
  return out;
}

/** Possibilidades automáticas para uma mão (combinações de até maxCards cartas-chave presentes). */
export function handPossibilities(hand: number[], deck: Deck, maxCards: number): Possibility[] {
  const infos = new Map(analyzeKeys(deck).map((i) => [i.id, i]));
  const keysInHand = [...new Set(hand)].filter((h) => infos.has(h));
  const out: Possibility[] = [];
  for (let k = Math.min(maxCards, keysInHand.length); k >= 1; k--) {
    for (const combo of combinations(keysInHand, k)) out.push(describePossibility(combo, infos, deck));
  }
  return out.sort((a, b) => b.keys.length - a.keys.length || b.score - a.score).slice(0, 12);
}

/** Sugestões de combinações (pares/trios) de cartas-chave para o deck. */
export function suggestedGroups(deck: Deck, maxCards: number): Possibility[] {
  const list = analyzeKeys(deck);
  const infos = new Map(list.map((i) => [i.id, i]));
  const top = list.slice(0, 10).map((i) => i.id);
  const out: Possibility[] = [];
  for (let k = 2; k <= maxCards; k++) {
    for (const combo of combinations(top, k)) {
      const p = describePossibility(combo, infos, deck);
      const connected = combo.some((a) => combo.some((b) => a !== b && infos.get(a)?.reach.includes(b)));
      const roles = combo.map((c) => tagsOf(deck, c));
      const starterExt = roles.some((r) => r.includes('starter')) && roles.some((r) => r.includes('extender'));
      if (connected || starterExt) out.push(p);
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 12);
}
