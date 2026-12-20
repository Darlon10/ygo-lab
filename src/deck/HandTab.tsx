import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Combo, type Deck, type Tag } from '../db';
import { getCard } from '../cardStore';
import { CardImage } from '../components/CardImage';
import { Modal } from '../components/Modal';
import { Markdown } from '../components/Markdown';
import { toast } from '../components/toast';
import { useSettings } from '../settings';
import { matchCombos, handPossibilities } from '../util/combos';
import { atLeast, none, atLeastOneEach, oneAndNone, comboProbability, pct } from '../util/hypergeo';
import { buildHandPrompt } from '../util/prompts';
import { copyText } from '../util/files';
import { ComboCard } from './ComboCard';
import { ComboForm } from './ComboForm';
import { grouped } from './shared';
import { TagBadges } from '../components/TagChips';

function shuffleTake(arr: number[], n: number) {
  const a = arr.slice();
  for (let i = 0; i < Math.min(n, a.length); i++) {
    const j = i + Math.floor(Math.random() * (a.length - i));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

export function HandTab({ deck }: { deck: Deck }) {
  const settings = useSettings();
  const [first, setFirst] = useState(settings.goingFirst);
  const [mode, setMode] = useState<'sorteio' | 'manual'>('sorteio');
  const [hand, setHand] = useState<number[]>([]);
  const [comboForm, setComboForm] = useState<Partial<Combo> | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const combos = useLiveQuery(() => db.combos.where('deckId').equals(deck.id!).toArray(), [deck.id]) ?? [];
  const size = first ? 5 : 6;

  const draw = () => {
    if (!deck.main.length) { toast('O Main Deck está vazio.'); return; }
    setHand(shuffleTake(deck.main, size));
  };

  const addManual = (id: number) => {
    const avail = deck.main.filter((x) => x === id).length;
    const used = hand.filter((x) => x === id).length;
    if (used >= avail) { toast('Todas as cópias dessa carta já estão na mão.'); return; }
    if (hand.length >= size) { toast(`A mão já tem ${size} cartas.`); return; }
    setHand([...hand, id]);
  };
  const removeAt = (i: number) => setHand(hand.filter((_, j) => j !== i));

  const matched = useMemo(() => matchCombos(hand, combos), [hand, combos]);
  const possibilities = useMemo(() => (hand.length ? handPossibilities(hand, deck, settings.maxComboCards) : []), [hand, deck, settings.maxComboCards]);

  const copyPrompt = async () => {
    if (!hand.length) { toast('Sorteie ou monte uma mão primeiro.'); return; }
    const ok = await copyText(buildHandPrompt(deck, hand, first));
    toast(ok ? 'Copiado! Cole numa conversa no claude.ai.' : 'Não foi possível copiar.');
  };

  const saveHand = async () => {
    if (!hand.length) return;
    await db.history.add({ deckId: deck.id!, kind: 'mao', title: hand.map((h) => getCard(h)?.name ?? h).join(', '), hand, createdAt: Date.now() });
    toast('Mão salva no histórico.');
  };

  const savePasted = async () => {
    if (!pasteText.trim()) return;
    await db.history.add({ deckId: deck.id!, kind: 'analise-mao', title: `Mão: ${hand.map((h) => getCard(h)?.name ?? h).join(', ')}`, hand, response: pasteText, createdAt: Date.now() });
    toast('Análise salva no histórico.');
    setPasteOpen(false);
  };

  // Probabilidades
  const N = deck.main.length;
  const withTag = (t: Tag) => deck.main.filter((id) => (deck.tags[String(id)] ?? []).includes(t)).length;
  const union = (a: Tag, b: Tag) => deck.main.filter((id) => { const t = deck.tags[String(id)] ?? []; return t.includes(a) || t.includes(b); }).length;
  const S = withTag('starter'), E = withTag('extender'), H = withTag('handtrap'), B = withTag('brick');
  const probRows: Array<[string, (n: number) => number, boolean]> = [
    ['Pelo menos 1 starter', (n) => atLeast(N, S, n, 1), S > 0],
    ['2 ou mais starters', (n) => atLeast(N, S, n, 2), S > 0],
    ['Pelo menos 1 extender', (n) => atLeast(N, E, n, 1), E > 0],
    ['Starter + extender', (n) => atLeastOneEach(N, S, E, union('starter', 'extender'), n), S > 0 && E > 0],
    ['Pelo menos 1 hand trap', (n) => atLeast(N, H, n, 1), H > 0],
    ['2 ou mais hand traps', (n) => atLeast(N, H, n, 2), H > 0],
    ['Starter + hand trap', (n) => atLeastOneEach(N, S, H, union('starter', 'handtrap'), n), S > 0 && H > 0],
    ['Nenhum brick', (n) => none(N, B, n), B > 0],
    ['Starter e nenhum brick', (n) => oneAndNone(N, S, B, union('starter', 'brick'), n), S > 0 && B > 0]
  ];

  return (
    <div>
      <div className="seg">
        <button className={first ? 'on' : ''} onClick={() => { setFirst(true); setHand([]); }}>Indo primeiro (5)</button>
        <button className={!first ? 'on' : ''} onClick={() => { setFirst(false); setHand([]); }}>Indo segundo (6)</button>
      </div>
      <div className="seg">
        <button className={mode === 'sorteio' ? 'on' : ''} onClick={() => setMode('sorteio')}>Sortear</button>
        <button className={mode === 'manual' ? 'on' : ''} onClick={() => { setMode('manual'); setHand([]); }}>Montar manualmente</button>
      </div>

      {mode === 'sorteio' && <button className="btn primary wide" onClick={draw}>{hand.length ? '🔀 Sortear de novo' : `🔀 Sortear ${size} cartas`}</button>}

      <h3>Mão ({hand.length}/{size})</h3>
      <div className="hand">
        {hand.length === 0 && <p className="muted small">{mode === 'manual' ? 'Toque nas cartas do deck abaixo para montar a mão.' : 'Nenhuma mão sorteada.'}</p>}
        {hand.map((id, i) => (
          <div key={i} className="hand-card" onClick={() => mode === 'manual' && removeAt(i)}>
            <CardImage id={id} />
            <TagBadges tags={deck.tags[String(id)] ?? []} />
          </div>
        ))}
      </div>
      {mode === 'manual' && hand.length > 0 && <button className="btn small ghost" onClick={() => setHand([])}>Limpar mão</button>}

      {mode === 'manual' && (
        <>
          <h4>Cartas do Main Deck ({deck.main.length})</h4>
          <div className="card-grid compact">
            {grouped(deck.main).map(({ id, n }) => {
              const used = hand.filter((x) => x === id).length;
              return (
                <div key={id} className={`grid-cell ${used >= n ? 'dim' : ''}`} onClick={() => addManual(id)}>
                  <CardImage id={id} badge={`${n - used}/${n}`} />
                </div>
              );
            })}
          </div>
        </>
      )}

      {hand.length > 0 && (
        <>
          <div className="row wrap">
            <button className="btn primary" onClick={copyPrompt}>📋 Copiar para o Claude</button>
            <a className="btn" href="https://claude.ai/new" target="_blank" rel="noreferrer">Abrir claude.ai</a>
            <button className="btn" onClick={() => { setPasteText(''); setPasteOpen(true); }}>Colar resposta</button>
            <button className="btn ghost" onClick={saveHand}>Salvar mão</button>
          </div>

          <h3>Combos cadastrados para esta mão</h3>
          {matched.length === 0 ? <p className="muted small">Nenhum combo cadastrado bate com esta mão.</p> : matched.map((c) => <ComboCard key={c.id} combo={c} defaultOpen={matched.length === 1} />)}

          <h3>Possibilidades sugeridas pelo app</h3>
          {possibilities.length === 0 ? (
            <p className="muted small">Nenhuma carta-chave detectada nesta mão. Marque starters/extenders na aba Cartas para melhorar as sugestões.</p>
          ) : (
            possibilities.map((p, i) => (
              <div key={i} className="possibility">
                <div className="combo-keys">{p.keys.map((k) => <CardImage key={k} id={k} />)}</div>
                <div>
                  <strong>{p.title}</strong>
                  <Markdown text={p.lines.map((l) => `- ${l}`).join('\n')} />
                  <button className="btn small" onClick={() => setComboForm({ keys: p.keys, name: p.title, steps: '', notes: p.lines.join('\n'), source: 'auto' })}>Salvar como combo</button>
                </div>
              </div>
            ))
          )}
        </>
      )}

      <h3>Probabilidades (hipergeométrica)</h3>
      {N === 0 ? <p className="muted small">Adicione cartas ao Main Deck.</p> : S + E + H + B === 0 ? (
        <p className="muted small">Marque cartas como starter, extender, hand trap ou brick (aba Cartas) para ver as probabilidades.</p>
      ) : (
        <table className="prob">
          <thead><tr><th>Abrir com…</th><th>1º (5)</th><th>2º (6)</th></tr></thead>
          <tbody>
            {probRows.filter((r) => r[2]).map(([label, fn]) => (
              <tr key={label}><td>{label}</td><td>{pct(fn(5))}</td><td>{pct(fn(6))}</td></tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="muted small">Deck: {N} cartas · {S} starters · {E} extenders · {H} hand traps · {B} bricks</p>

      {combos.length > 0 && (
        <>
          <h4>Chance de abrir cada combo</h4>
          <table className="prob">
            <thead><tr><th>Combo</th><th>1º (5)</th><th>2º (6)</th></tr></thead>
            <tbody>
              {combos.map((c) => (
                <tr key={c.id}><td>{c.name}</td><td>{pct(comboProbability(deck.main, c.keys, 5))}</td><td>{pct(comboProbability(deck.main, c.keys, 6))}</td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {comboForm && <ComboForm deck={deck} maxCards={settings.maxComboCards} initial={comboForm} pool={deck.main} onClose={() => setComboForm(null)} />}

      {pasteOpen && (
        <Modal title="Colar resposta do Claude" onClose={() => setPasteOpen(false)} footer={
          <>
            <button className="btn" onClick={() => setPasteOpen(false)}>Cancelar</button>
            <button className="btn" onClick={() => { setPasteOpen(false); setComboForm({ keys: [], steps: pasteText, source: 'claude' }); }} disabled={!pasteText.trim()}>Criar combo com isto</button>
            <button className="btn primary" onClick={savePasted} disabled={!pasteText.trim()}>Salvar no histórico</button>
          </>
        }>
          <textarea rows={12} value={pasteText} onChange={(e) => setPasteText(e.target.value)} placeholder="Cole aqui a resposta do Claude…" autoFocus />
          {pasteText.trim() && <details><summary>Pré-visualizar</summary><Markdown text={pasteText} /></details>}
        </Modal>
      )}
    </div>
  );
}
