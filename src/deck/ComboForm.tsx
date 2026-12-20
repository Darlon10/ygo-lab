import { useState } from 'react';
import { db, type Combo, type Deck } from '../db';
import { getCard } from '../cardStore';
import { Modal } from '../components/Modal';
import { CardImage } from '../components/CardImage';
import { readClipboard } from '../util/files';
import { toast } from '../components/toast';
import { grouped } from './shared';

interface Props {
  deck: Deck;
  maxCards: number;
  initial?: Partial<Combo>;
  pool?: number[]; // cartas disponíveis para escolher como chave (padrão: Main)
  onClose: () => void;
}

export function ComboForm({ deck, maxCards, initial, pool, onClose }: Props) {
  const [keys, setKeys] = useState<number[]>(initial?.keys ?? []);
  const [name, setName] = useState(initial?.name ?? '');
  const [steps, setSteps] = useState(initial?.steps ?? '');
  const [finalField, setFinalField] = useState(initial?.finalField ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [source, setSource] = useState<Combo['source']>(initial?.source ?? 'manual');
  const options = grouped(pool ?? deck.main);

  const toggle = (id: number) => {
    const have = keys.filter((k) => k === id).length;
    const avail = (pool ?? deck.main).filter((x) => x === id).length;
    if (have > 0 && (have >= avail || keys.length >= maxCards)) setKeys(keys.filter((k) => k !== id));
    else if (keys.length < maxCards) setKeys([...keys, id]);
    else toast(`Máximo de ${maxCards} carta(s)-chave por combo (ajuste nas Configurações).`);
  };

  const paste = async () => {
    const t = await readClipboard();
    if (t) { setSteps(t); setSource('claude'); }
    else toast('Não consegui ler a área de transferência. Cole manualmente no campo.');
  };

  const save = async () => {
    if (!keys.length) { toast('Escolha pelo menos 1 carta-chave.'); return; }
    const now = Date.now();
    const data = {
      deckId: deck.id!, keys, name: name.trim() || keys.map((k) => getCard(k)?.name ?? k).join(' + '),
      steps, finalField, notes, source, updatedAt: now
    };
    if (initial?.id) await db.combos.update(initial.id, data);
    else await db.combos.add({ ...data, createdAt: now });
    toast('Combo salvo.');
    onClose();
  };

  return (
    <Modal title={initial?.id ? 'Editar combo' : 'Novo combo'} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" onClick={save}>Salvar combo</button></>}>
      <p className="small muted">Cartas-chave ({keys.length}/{maxCards}) — toque para escolher. Toque de novo para tirar (ou para usar 2 cópias, se houver).</p>
      <div className="key-picked">
        {keys.length ? keys.map((k, i) => <CardImage key={i} id={k} />) : <span className="muted small">Nenhuma escolhida.</span>}
      </div>
      <div className="card-grid compact">
        {options.map(({ id, n }) => {
          const sel = keys.filter((k) => k === id).length;
          return (
            <div key={id} className={`grid-cell ${sel ? 'selected' : ''}`} onClick={() => toggle(id)}>
              <CardImage id={id} badge={sel ? `✓${sel > 1 ? sel : ''}` : n > 1 ? `x${n}` : undefined} />
            </div>
          );
        })}
      </div>
      <label>Nome do combo<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Linha principal" /></label>
      <label>
        <span className="row-between">Passos <button type="button" className="btn small ghost" onClick={paste}>Colar resposta do Claude</button></span>
        <textarea rows={8} value={steps} onChange={(e) => setSteps(e.target.value)} placeholder={'1. Normal Summon ...\n2. Ativa ...'} />
      </label>
      <label>Campo final<textarea rows={3} value={finalField} onChange={(e) => setFinalField(e.target.value)} /></label>
      <label>Observações<textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
    </Modal>
  );
}
