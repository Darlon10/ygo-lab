// Acesso à API do YGOPRODeck respeitando o limite (máx. 20 req/s -> usamos 12/s)
export const CARDINFO_URL = 'https://db.ygoprodeck.com/api/v7/cardinfo.php';
export const DBVER_URL = 'https://db.ygoprodeck.com/api/v7/checkDBVer.php';

const MAX_PER_SECOND = 12;
const queue: Array<() => void> = [];
let stamps: number[] = [];
let timer: number | null = null;

function pump() {
  timer = null;
  const now = Date.now();
  stamps = stamps.filter((t) => now - t < 1000);
  while (queue.length && stamps.length < MAX_PER_SECOND) {
    stamps.push(Date.now());
    queue.shift()!();
  }
  if (queue.length && timer === null) {
    const wait = Math.max(20, 1000 - (now - stamps[0]) + 10);
    timer = window.setTimeout(pump, wait);
  }
}

/** Executa fn respeitando o limite de requisições por segundo. */
export function limited<T>(fn: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    queue.push(() => {
      fn().then(resolve, reject);
    });
    pump();
  });
}

export interface DbVersion {
  database_version: string;
  last_update: string;
}

export async function fetchDbVersion(): Promise<DbVersion> {
  const res = await limited(() => fetch(DBVER_URL));
  if (!res.ok) throw new Error(`Falha ao consultar versão (${res.status})`);
  const json = await res.json();
  const v = Array.isArray(json) ? json[0] : json;
  return { database_version: String(v.database_version), last_update: String(v.last_update) };
}

/** Baixa todas as cartas numa única requisição, informando o progresso em bytes. */
export async function fetchAllCards(onProgress?: (bytes: number) => void): Promise<any[]> {
  const res = await limited(() => fetch(CARDINFO_URL));
  if (!res.ok) throw new Error(`Falha ao baixar cartas (${res.status})`);
  let text: string;
  if (res.body && onProgress) {
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.length;
      onProgress(total);
    }
    const all = new Uint8Array(total);
    let off = 0;
    for (const c of chunks) {
      all.set(c, off);
      off += c.length;
    }
    text = new TextDecoder().decode(all);
  } else {
    text = await res.text();
  }
  const json = JSON.parse(text);
  return json.data as any[];
}

export function imageUrl(id: number, size: 'small' | 'large') {
  return size === 'small'
    ? `https://images.ygoprodeck.com/images/cards_small/${id}.jpg`
    : `https://images.ygoprodeck.com/images/cards/${id}.jpg`;
}
