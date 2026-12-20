import Dexie, { type Table } from 'dexie';

export type BanStatus = 'Banned' | 'Limited' | 'Semi-Limited';

export interface Card {
  id: number;
  name: string;
  type: string;
  frameType: string;
  desc: string;
  atk?: number;
  def?: number;
  level?: number;
  race: string;
  attribute?: string;
  archetype?: string;
  linkval?: number;
  scale?: number;
  ban?: BanStatus;
  imageIds: number[];
  typeline?: string[];
}

export type Tag = 'starter' | 'extender' | 'handtrap' | 'brick';

export interface Deck {
  id?: number;
  name: string;
  main: number[];
  extra: number[];
  side: number[];
  tags: Record<string, Tag[]>;
  createdAt: number;
  updatedAt: number;
}

export interface Combo {
  id?: number;
  deckId: number;
  keys: number[];
  name: string;
  steps: string;
  finalField: string;
  notes: string;
  source: 'manual' | 'claude' | 'auto';
  createdAt: number;
  updatedAt: number;
}

export type HistoryKind = 'analise-mao' | 'analise-deck' | 'mao';

export interface HistoryEntry {
  id?: number;
  deckId: number | null;
  kind: HistoryKind;
  title: string;
  hand?: number[];
  response?: string;
  createdAt: number;
}

export interface Kv {
  key: string;
  value: unknown;
}

export interface ImgBlob {
  key: string; // "<id>_small" ou "<id>_large": imagem já guardada no cache
}

class YgoDB extends Dexie {
  cards!: Table<Card, number>;
  decks!: Table<Deck, number>;
  combos!: Table<Combo, number>;
  history!: Table<HistoryEntry, number>;
  kv!: Table<Kv, string>;
  images!: Table<ImgBlob, string>;

  constructor() {
    super('ygo-deck-lab');
    this.version(1).stores({
      cards: 'id, name, *imageIds',
      decks: '++id, name',
      combos: '++id, deckId',
      history: '++id, deckId, createdAt',
      kv: 'key',
      images: 'key'
    });
  }
}

export const db = new YgoDB();

export async function kvGet<T>(key: string, fallback: T): Promise<T> {
  const row = await db.kv.get(key);
  return row ? (row.value as T) : fallback;
}

export async function kvSet(key: string, value: unknown) {
  await db.kv.put({ key, value });
}
