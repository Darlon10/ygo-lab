import { useSyncExternalStore } from 'react';
import { db, kvGet, kvSet, type Card } from './db';
import { fetchAllCards, fetchDbVersion, type DbVersion } from './api';

// Todas as cartas ficam em memória para buscas rápidas e offline.
let cards: Card[] = [];
let byId = new Map<number, Card>();
let alias = new Map<number, number>();
let state = { ready: false, loading: false, count: 0, rev: 0 };
const listeners = new Set<() => void>();

function emit() {
  state = { ...state, count: cards.length, rev: state.rev + 1 };
  listeners.forEach((l) => l());
}

function index(list: Card[]) {
  cards = list.sort((a, b) => a.name.localeCompare(b.name));
  byId = new Map(list.map((c) => [c.id, c]));
  alias = new Map();
  for (const c of list) for (const img of c.imageIds) if (img !== c.id) alias.set(img, c.id);
}

export async function loadFromDb() {
  const list = await db.cards.toArray();
  index(list);
  state.ready = true;
  emit();
}

function mapCard(c: any): Card {
  return {
    id: c.id,
    name: c.name,
    type: c.type,
    frameType: c.frameType ?? '',
    desc: c.desc ?? '',
    atk: c.atk ?? undefined,
    def: c.def ?? undefined,
    level: c.level ?? undefined,
    race: c.race ?? '',
    attribute: c.attribute ?? undefined,
    archetype: c.archetype ?? undefined,
    linkval: c.linkval ?? undefined,
    scale: c.scale ?? undefined,
    ban: c.banlist_info?.ban_tcg ?? undefined,
    imageIds: (c.card_images ?? []).map((i: any) => i.id as number),
    typeline: c.typeline ?? undefined
  };
}

/** Baixa o banco inteiro (1 requisição) e salva no IndexedDB. */
export async function downloadDatabase(onProgress?: (bytes: number) => void, version?: DbVersion) {
  state.loading = true;
  emit();
  try {
    const v = version ?? (await fetchDbVersion().catch(() => null));
    const raw = await fetchAllCards(onProgress);
    const list = raw.map(mapCard);
    await db.transaction('rw', db.cards, async () => {
      await db.cards.clear();
      await db.cards.bulkPut(list);
    });
    if (v) await kvSet('dbVersion', v);
    await kvSet('dbDownloadedAt', Date.now());
    index(list);
    state.ready = true;
  } finally {
    state.loading = false;
    emit();
  }
}

export type UpdateResult = 'atualizado' | 'ja-atualizado';

/** Checa a versão no servidor e só baixa de novo se mudou. */
export async function checkAndUpdate(onProgress?: (bytes: number) => void, force = false): Promise<UpdateResult> {
  const remote = await fetchDbVersion();
  const local = await kvGet<DbVersion | null>('dbVersion', null);
  if (!force && local && local.database_version === remote.database_version && cards.length > 0) {
    return 'ja-atualizado';
  }
  await downloadDatabase(onProgress, remote);
  return 'atualizado';
}

export function resolveId(code: number): number {
  return byId.has(code) ? code : alias.get(code) ?? code;
}

export function getCard(code: number): Card | undefined {
  return byId.get(resolveId(code));
}

export function allCards(): Card[] {
  return cards;
}

export function useCardStore() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state
  );
}

export function isExtraDeckCard(c: Card | undefined): boolean {
  if (!c) return false;
  return /fusion|synchro|xyz|link/i.test(c.frameType);
}

export function cardTypeLabel(c: Card): string {
  const parts: string[] = [];
  if (c.typeline && c.typeline.length) parts.push(c.typeline.join(' / '));
  else parts.push(c.type);
  return parts.join(' ');
}
