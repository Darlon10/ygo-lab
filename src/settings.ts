import { useLiveQuery } from 'dexie-react-hooks';
import { db, kvSet } from './db';

export interface Settings {
  theme: 'dark' | 'light';
  maxComboCards: 1 | 2 | 3;
  goingFirst: boolean;
}

export const defaultSettings: Settings = { theme: 'dark', maxComboCards: 3, goingFirst: true };

export function useSettings(): Settings {
  const row = useLiveQuery(() => db.kv.get('settings'), []);
  return { ...defaultSettings, ...((row?.value as Partial<Settings>) ?? {}) };
}

export async function saveSettings(s: Partial<Settings>) {
  const row = await db.kv.get('settings');
  await kvSet('settings', { ...defaultSettings, ...((row?.value as Partial<Settings>) ?? {}), ...s });
}
