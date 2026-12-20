import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { go } from '../router';
import { Modal } from '../components/Modal';
import { toast } from '../components/toast';
import { buildYdk } from '../util/ydk';
import { copyText, saveFile, safeFileName } from '../util/files';
import { getCard } from '../cardStore';
import { DeckListTab } from '../deck/DeckListTab';
import { HandTab } from '../deck/HandTab';
import { CombosTab } from '../deck/CombosTab';
import { AnalysisTab } from '../deck/AnalysisTab';
import { grouped } from '../deck/shared';

type TabId = 'cartas' | 'mao' | 'combos' | 'analise';
const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'cartas', label: 'Cartas' },
  { id: 'mao', label: 'Mão' },
  { id: 'combos', label: 'Combos' },
  { id: 'analise', label: 'Análise' }
];

export function DeckPage({ id, tab }: { id: number; tab?: string }) {
  const deck = useLiveQuery(() => db.decks.get(id), [id]);
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [menu, setMenu] = useState(false);
  const active: TabId = (TABS.find((t) => t.id === tab)?.id ?? 'cartas');

  if (deck === undefined) return <p className="muted">Carregando…</p>;
  if (!deck) return <p>Deck não encontrado. <a href="#/decks">Voltar</a></p>;

  const exportYdk = async () => {
    await saveFile(`${safeFileName(deck.name)}.ydk`, buildYdk(deck), 'text/plain');
    setMenu(false);
  };
  const copyList = async () => {
    const part = (t: string, ids: number[]) => `${t} (${ids.length})\n` + grouped(ids).map(({ id, n }) => `${n}x ${getCard(id)?.name ?? id}`).join('\n');
    const ok = await copyText([deck.name, '', part('Main', deck.main), '', part('Extra', deck.extra), '', part('Side', deck.side)].join('\n'));
    toast(ok ? 'Lista copiada.' : 'Não foi possível copiar.');
    setMenu(false);
  };
  const duplicate = async () => {
    const { id: _omit, ...rest } = deck;
    const newId = await db.decks.add({ ...rest, name: `${deck.name} (cópia)`, createdAt: Date.now(), updatedAt: Date.now() });
    const combos = await db.combos.where('deckId').equals(deck.id!).toArray();
    await db.combos.bulkAdd(combos.map(({ id: _x, ...c }) => ({ ...c, deckId: newId })));
    toast('Deck duplicado.');
    go(`deck/${newId}`);
  };
  const remove = async () => {
    await db.transaction('rw', db.decks, db.combos, db.history, async () => {
      await db.combos.where('deckId').equals(deck.id!).delete();
      await db.history.where('deckId').equals(deck.id!).delete();
      await db.decks.delete(deck.id!);
    });
    toast(`Deck "${deck.name}" excluído.`);
    go('decks');
  };

  return (
    <section>
      <div className="row-between">
        <button className="btn ghost" onClick={() => go('decks')}>← Decks</button>
        <button className="btn" onClick={() => setMenu(true)} aria-label="Opções do deck">⋯ Opções</button>
      </div>
      <h1 className="deck-title" onClick={() => { setName(deck.name); setRenaming(true); }} title="Toque para renomear">{deck.name} <span className="muted small">✎</span></h1>
      <nav className="tabs" role="tablist">
        {TABS.map((t) => (
          <a key={t.id} role="tab" aria-selected={active === t.id} className={active === t.id ? 'on' : ''} href={`#/deck/${id}/${t.id}`}>{t.label}</a>
        ))}
      </nav>
      {active === 'cartas' && <DeckListTab deck={deck} />}
      {active === 'mao' && <HandTab deck={deck} />}
      {active === 'combos' && <CombosTab deck={deck} />}
      {active === 'analise' && <AnalysisTab deck={deck} />}

      {menu && (
        <Modal title="Opções do deck" onClose={() => setMenu(false)}>
          <div className="col">
            <button className="btn" onClick={exportYdk}>Exportar .ydk</button>
            <button className="btn" onClick={copyList}>Copiar lista (texto)</button>
            <button className="btn" onClick={() => { setMenu(false); setName(deck.name); setRenaming(true); }}>Renomear</button>
            <button className="btn" onClick={duplicate}>Duplicar deck</button>
            <button className="btn danger" onClick={() => { setMenu(false); setDeleting(true); }}>Excluir deck</button>
          </div>
        </Modal>
      )}
      {renaming && (
        <Modal title="Renomear deck" onClose={() => setRenaming(false)} footer={<><button className="btn" onClick={() => setRenaming(false)}>Cancelar</button><button className="btn primary" onClick={async () => { await db.decks.update(deck.id!, { name: name.trim() || deck.name, updatedAt: Date.now() }); setRenaming(false); }}>Salvar nome</button></>}>
          <label>Nome<input autoFocus value={name} onChange={(e) => setName(e.target.value)} /></label>
        </Modal>
      )}
      {deleting && (
        <Modal title="Excluir deck" onClose={() => setDeleting(false)} footer={<><button className="btn" onClick={() => setDeleting(false)}>Cancelar</button><button className="btn danger" onClick={remove}>Excluir "{deck.name}"</button></>}>
          <p>O deck "{deck.name}" será excluído junto com os combos e análises dele. Isso não pode ser desfeito (a não ser por um backup).</p>
        </Modal>
      )}
    </section>
  );
}
