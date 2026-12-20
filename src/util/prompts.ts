import { getCard, cardTypeLabel } from '../cardStore';
import { banLabel } from './deckRules';
import type { Deck, Tag } from '../db';

const TAG_PT: Record<Tag, string> = { starter: 'starter', extender: 'extender', handtrap: 'hand trap', brick: 'brick' };

function cardBlock(id: number, copies: number, deck: Deck): string {
  const c = getCard(id);
  if (!c) return `### Carta desconhecida (código ${id}) x${copies}\n(sem texto no banco local)`;
  const stats: string[] = [cardTypeLabel(c)];
  if (c.attribute) stats.push(c.attribute);
  if (c.race) stats.push(c.race);
  if (c.level != null) stats.push(/xyz/i.test(c.frameType) ? `Rank ${c.level}` : `Nível ${c.level}`);
  if (c.linkval != null) stats.push(`Link-${c.linkval}`);
  if (c.scale != null) stats.push(`Escala ${c.scale}`);
  if (c.atk != null) stats.push(`ATK ${c.atk}${c.def != null ? ` / DEF ${c.def}` : ''}`);
  stats.push(`Banlist TCG: ${banLabel(c.ban)}`);
  const tags = (deck.tags[String(id)] ?? []).map((t) => TAG_PT[t]);
  return `### ${c.name} x${copies}${tags.length ? ` [${tags.join(', ')}]` : ''}\n${stats.join(' | ')}\n${c.desc}`;
}

function grouped(ids: number[]): Array<[number, number]> {
  const m = new Map<number, number>();
  ids.forEach((i) => m.set(i, (m.get(i) ?? 0) + 1));
  return [...m.entries()];
}

function section(title: string, ids: number[], deck: Deck): string {
  if (!ids.length) return `## ${title} (0 cartas)\n(vazio)`;
  return `## ${title} (${ids.length} cartas)\n\n` + grouped(ids).map(([id, n]) => cardBlock(id, n, deck)).join('\n\n');
}

export function buildHandPrompt(deck: Deck, hand: number[], goingFirst: boolean): string {
  const handList = hand.map((id, i) => `${i + 1}. ${getCard(id)?.name ?? `Código ${id}`}`).join('\n');
  return `Você é um especialista em Yu-Gi-Oh! TCG (regras e rulings atuais). Analise a mão inicial abaixo do deck "${deck.name}". Estou ${goingFirst ? 'indo PRIMEIRO (5 cartas, sem compra no primeiro turno)' : 'indo SEGUNDO (6 cartas)'}. Considere só o meu turno, sem interação do oponente, a menos que eu peça.

# MÃO
${handList}

Responda em português do Brasil, em markdown, com:
1. **Linhas de combo possíveis**, cada uma passo a passo e numerada (invocações, ativações, custos e alvos).
2. **Campo final** de cada linha e as **interrupções/negações disponíveis** no turno do oponente.
3. Os efeitos **"uma vez por turno"** (OPT/HOPT) usados em cada passo, para eu conferir que não repeti nenhum.
4. O que cada linha **perde para as hand traps mais comuns** (Ash Blossom, Maxx "C"/Mulcharmy, Effect Veiler, Infinite Impermanence, Droll & Lock Bird, Nibiru) e como contornar, se der.
5. **Avisos** sempre que um passo depender de ruling incerta ou de interpretação de texto.
Use apenas as cartas do deck e do Extra Deck listadas abaixo, com o texto oficial de cada uma.

${section('MAIN DECK', deck.main, deck)}

${section('EXTRA DECK', deck.extra, deck)}
`;
}

export function buildDeckPrompt(deck: Deck): string {
  return `Você é um especialista em Yu-Gi-Oh! TCG (regras e rulings atuais). Analise o deck "${deck.name}" abaixo (Main, Extra e Side com o texto oficial de cada carta). Responda em português do Brasil, em markdown, com:
1. **Principais linhas de combo**, passo a passo e numeradas, com o campo final de cada uma e as interrupções.
2. **Starters** (cartas que iniciam o combo sozinhas) e **extenders** (que continuam após interrupção).
3. **Mãos que travam**: combinações de cartas ou bricks que deixam a mão sem jogada.
4. Pontos fracos contra as hand traps mais comuns.
5. **Sugestões** de ajuste (cortes, adições, proporções), respeitando a banlist TCG atual.
6. Avisos quando algo depender de ruling incerta.

${section('MAIN DECK', deck.main, deck)}

${section('EXTRA DECK', deck.extra, deck)}

${section('SIDE DECK', deck.side, deck)}
`;
}
