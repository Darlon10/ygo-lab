import { db } from '../db';

export async function exportBackup(): Promise<string> {
  const [decks, combos, history, kv] = await Promise.all([db.decks.toArray(), db.combos.toArray(), db.history.toArray(), db.kv.toArray()]);
  const settings = kv.filter((k) => k.key === 'settings');
  return JSON.stringify({ app: 'ygo-deck-lab', version: 1, exportedAt: new Date().toISOString(), decks, combos, history, settings }, null, 2);
}

export async function importBackup(text: string): Promise<{ decks: number; combos: number; history: number }> {
  const data = JSON.parse(text);
  if (data?.app !== 'ygo-deck-lab') throw new Error('Este arquivo não é um backup do YGO Deck Lab.');
  await db.transaction('rw', db.decks, db.combos, db.history, db.kv, async () => {
    await db.decks.clear();
    await db.combos.clear();
    await db.history.clear();
    await db.decks.bulkPut(data.decks ?? []);
    await db.combos.bulkPut(data.combos ?? []);
    await db.history.bulkPut(data.history ?? []);
    for (const s of data.settings ?? []) await db.kv.put(s);
  });
  return { decks: data.decks?.length ?? 0, combos: data.combos?.length ?? 0, history: data.history?.length ?? 0 };
}
