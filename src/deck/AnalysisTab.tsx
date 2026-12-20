import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Deck } from '../db';
import { buildDeckPrompt } from '../util/prompts';
import { copyText } from '../util/files';
import { toast } from '../components/toast';
import { Markdown } from '../components/Markdown';

export function AnalysisTab({ deck }: { deck: Deck }) {
  const [text, setText] = useState('');
  const entries = useLiveQuery(() => db.history.where('deckId').equals(deck.id!).reverse().sortBy('createdAt'), [deck.id]) ?? [];
  const analyses = entries.filter((e) => e.kind !== 'mao');

  const copy = async () => {
    const ok = await copyText(buildDeckPrompt(deck));
    toast(ok ? 'Copiado! Cole numa conversa no claude.ai.' : 'Não foi possível copiar.');
  };

  const save = async () => {
    if (!text.trim()) return;
    await db.history.add({ deckId: deck.id!, kind: 'analise-deck', title: `Análise do deck ${deck.name}`, response: text, createdAt: Date.now() });
    setText('');
    toast('Análise salva.');
  };

  return (
    <div>
      <h3>Analisar deck com o Claude</h3>
      <ol className="small steps-help">
        <li>Toque em <b>Copiar para o Claude</b> (vai a lista completa com o texto de cada carta).</li>
        <li>Abra o claude.ai, cole e envie.</li>
        <li>Copie a resposta, cole abaixo e salve no histórico.</li>
      </ol>
      <div className="row wrap">
        <button className="btn primary" onClick={copy}>📋 Copiar para o Claude</button>
        <a className="btn" href="https://claude.ai/new" target="_blank" rel="noreferrer">Abrir claude.ai</a>
      </div>
      <label>Resposta do Claude<textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="Cole a resposta aqui…" /></label>
      <button className="btn primary" onClick={save} disabled={!text.trim()}>Salvar análise</button>

      <h3>Análises salvas ({analyses.length})</h3>
      {analyses.length === 0 && <p className="muted small">Nenhuma análise salva para este deck.</p>}
      {analyses.map((a) => (
        <details key={a.id} className="combo">
          <summary>
            <div className="combo-title">
              <strong>{a.title}</strong>
              <span className="muted small">{new Date(a.createdAt).toLocaleString('pt-BR')} · {a.kind === 'analise-mao' ? 'mão' : 'deck'}</span>
            </div>
          </summary>
          <div className="combo-body">
            <Markdown text={a.response ?? ''} />
            <button className="btn small danger" onClick={() => db.history.delete(a.id!)}>Excluir</button>
          </div>
        </details>
      ))}
    </div>
  );
}
