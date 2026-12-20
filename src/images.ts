import { db } from './db';
import { imageUrl, limited } from './api';
import { desktop } from './platform';

// O servidor de imagens não libera CORS, então quem guarda as imagens é o
// service worker (cache "ygo-imagens", CacheFirst) na versão web, ou uma
// pasta do computador na versão desktop (electron/main.cjs). Aqui controlamos:
// - quais imagens já foram baixadas (para exibir na hora, sem fila);
// - a fila de downloads novos, abaixo de 20 requisições/segundo.
const known = new Set<string>();
const loaded = new Map<string, string>();
const pending = new Map<string, Promise<string>>();
let knownReady: Promise<void> | null = null;

function loadKnown() {
  if (!knownReady) {
    knownReady = db.images
      .toCollection()
      .primaryKeys()
      .then((keys) => keys.forEach((k) => known.add(String(k))))
      .catch(() => {});
  }
  return knownReady;
}

function preload(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('falha ao carregar imagem'));
    img.src = url;
  });
}

export function getCachedImage(id: number, size: 'small' | 'large'): string | undefined {
  return loaded.get(`${id}_${size}`);
}

export function loadImage(id: number, size: 'small' | 'large'): Promise<string> {
  const key = `${id}_${size}`;
  const hit = loaded.get(key);
  if (hit) return Promise.resolve(hit);
  const p = pending.get(key);
  if (p) return p;
  const url = imageUrl(id, size);
  const job = (async () => {
    await loadKnown();
    if (known.has(key)) {
      // Já está no cache do aparelho: não passa pela fila.
      loaded.set(key, url);
      return url;
    }
    if (!navigator.onLine) throw new Error('offline');
    await limited(() => preload(url));
    known.add(key);
    db.images.put({ key }).catch(() => {});
    loaded.set(key, url);
    return url;
  })();
  pending.set(key, job);
  job.finally(() => pending.delete(key)).catch(() => {});
  return job;
}

export async function imageCacheStats() {
  return db.images.count();
}

export async function clearImageCache() {
  await db.images.clear();
  known.clear();
  loaded.clear();
  if ('caches' in window) await caches.delete('ygo-imagens');
  await desktop?.clearImages();
}
