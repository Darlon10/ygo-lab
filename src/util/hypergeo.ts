// Distribuição hipergeométrica: N = tamanho do deck, K = cópias "sucesso", n = cartas na mão
const lnFactCache: number[] = [0];
function lnFact(n: number): number {
  for (let i = lnFactCache.length; i <= n; i++) lnFactCache[i] = lnFactCache[i - 1] + Math.log(i);
  return lnFactCache[n];
}
function lnC(n: number, k: number): number {
  if (k < 0 || k > n) return -Infinity;
  return lnFact(n) - lnFact(k) - lnFact(n - k);
}
/** C(a, n) / C(N, n) — chance de todas as n cartas virem de um grupo de tamanho a */
function ratio(a: number, N: number, n: number): number {
  if (n > a) return 0;
  return Math.exp(lnC(a, n) - lnC(N, n));
}

export function pmf(N: number, K: number, n: number, k: number): number {
  if (k < 0 || k > K || k > n || n - k > N - K) return 0;
  return Math.exp(lnC(K, k) + lnC(N - K, n - k) - lnC(N, n));
}

/** P(X >= k) */
export function atLeast(N: number, K: number, n: number, k: number): number {
  if (N <= 0 || n <= 0) return 0;
  let s = 0;
  for (let i = k; i <= Math.min(K, n); i++) s += pmf(N, K, n, i);
  return Math.min(1, s);
}

/** P(nenhuma carta do grupo) */
export function none(N: number, K: number, n: number): number {
  if (N <= 0) return 0;
  return ratio(N - K, N, n);
}

/** P(>=1 de A e >=1 de B). unionSize = quantidade de cartas que estão em A ou B. */
export function atLeastOneEach(N: number, a: number, b: number, unionSize: number, n: number): number {
  if (N <= 0) return 0;
  return Math.max(0, 1 - ratio(N - a, N, n) - ratio(N - b, N, n) + ratio(N - unionSize, N, n));
}

/** P(>=1 de A e 0 de B) */
export function oneAndNone(N: number, a: number, b: number, unionSize: number, n: number): number {
  if (N <= 0) return 0;
  return Math.max(0, ratio(N - b, N, n) - ratio(N - unionSize, N, n));
}

/** P(a mão contém pelo menos 1 cópia de cada grupo) — grupos disjuntos, inclusão-exclusão */
export function allGroupsPresent(N: number, counts: number[], n: number): number {
  if (N <= 0 || counts.some((c) => c <= 0)) return 0;
  const m = counts.length;
  let total = 0;
  for (let mask = 0; mask < 1 << m; mask++) {
    let removed = 0;
    let bits = 0;
    for (let i = 0; i < m; i++)
      if (mask & (1 << i)) {
        removed += counts[i];
        bits++;
      }
    total += (bits % 2 ? -1 : 1) * ratio(N - removed, N, n);
  }
  return Math.max(0, Math.min(1, total));
}

/** Probabilidade de uma mão conter o multiconjunto de cartas pedido (exata se sem repetição, senão simulação). */
export function comboProbability(deck: number[], keys: number[], n: number): number {
  const N = deck.length;
  const need = new Map<number, number>();
  keys.forEach((k) => need.set(k, (need.get(k) ?? 0) + 1));
  const counts = [...need.keys()].map((k) => deck.filter((d) => d === k).length);
  if ([...need.values()].every((v) => v === 1)) return allGroupsPresent(N, counts, n);
  // Simulação para combos que pedem 2+ cópias da mesma carta
  const trials = 20000;
  let ok = 0;
  const arr = deck.slice();
  for (let t = 0; t < trials; t++) {
    for (let i = 0; i < n && i < arr.length; i++) {
      const j = i + Math.floor(Math.random() * (arr.length - i));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    const hand = arr.slice(0, n);
    let good = true;
    for (const [k, v] of need) if (hand.filter((h) => h === k).length < v) { good = false; break; }
    if (good) ok++;
  }
  return ok / trials;
}

export function pct(p: number): string {
  return (p * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
}
