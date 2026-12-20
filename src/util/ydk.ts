import { resolveId, getCard } from '../cardStore';
import type { Deck } from '../db';

export interface ParsedYdk {
  main: number[];
  extra: number[];
  side: number[];
  unknown: number[];
}

/** Lê o texto de um .ydk. Códigos de artes alternativas viram o código principal. */
export function parseYdk(text: string): ParsedYdk {
  const out: ParsedYdk = { main: [], extra: [], side: [], unknown: [] };
  let section: 'main' | 'extra' | 'side' = 'main';
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const lower = line.toLowerCase();
    if (lower.startsWith('#main')) { section = 'main'; continue; }
    if (lower.startsWith('#extra')) { section = 'extra'; continue; }
    if (lower.startsWith('!side')) { section = 'side'; continue; }
    if (line.startsWith('#') || line.startsWith('!')) continue;
    const m = line.match(/^(\d+)/);
    if (!m) continue;
    const code = parseInt(m[1], 10);
    const id = resolveId(code);
    if (!getCard(id) && !out.unknown.includes(code)) out.unknown.push(code);
    out[section].push(id);
  }
  return out;
}

export function buildYdk(deck: Deck): string {
  const lines = ['#created by YGO Deck Lab', '#main', ...deck.main.map(String), '#extra', ...deck.extra.map(String), '!side', ...deck.side.map(String)];
  return lines.join('\n') + '\n';
}

export function deckNameFromFile(fileName: string): string {
  return fileName.replace(/\.ydk$/i, '').replace(/[_]+/g, ' ').trim() || 'Deck importado';
}
