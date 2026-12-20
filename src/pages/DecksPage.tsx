import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Deck } from '../db';
import { go } from '../router';
import { emptyDeck, validateDeck } from '../util/deckRules';
import { parseYdk, deckNameFromFile, type ParsedYdk } from '../util/ydk';
import { Modal } from '../components/Modal';
import { CardImage } from '../components/CardImage';
import { getCard } from '../cardStore';
import { toast } from '../components/toast';

interface Pending {
  name: string;
  parsed: ParsedYdk;
}

export function DecksPage() {
  const decks = useLiveQuery(() => db.decks.orderBy('name').toArray(), []) ?? [];
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [queue, setQueue] = useState<Pending[]>([]);
  const [pasting, setPasting] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteName, setPasteName] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const create = async () => {
    const name = newName.trim() || 'Novo deck';
    const id = await db.decks.add(emptyDeck(name));
    setCreating(false);
    setNewName('');
    go(`deck/${id}`);
  };

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const list: Pending[] = [];
    for (const f of Array.from(files)) list.push({ name: deckNameFromFile(f.name), parsed: parseYdk(await f.text()) });
    setQueue(list);
    if (fileRef.current) fileRef.current.value = '';
  };

  const current = queue[0];
  const existing = current ? decks.find((d) => d.name.toLowerCase() === current.name.toLowerCase()) : undefined;
  const previewDeck: Deck | null = current ? { ...emptyDeck(current.name), ...current.parsed } : null;
  const warnings = previewDeck ? validateDeck(previewDeck).filter((w) => !w.startsWith('Código')) : [];

  const doImport = async (mode: 'new' | 'replace' | 'copy') => {
    if (!current) return;
    const p = current.parsed;
    if (mode === 'replace' && existing?.id) {
      const keep = new Set([...p.main, ...p.extra, ...p.side].map(String));
      const tags = Object.fromEntries(Object.entries(existing.tags).filter(([k]) => keep.has(k)));
      await db.decks.update(existing.id, { main: p.main, extra: p.extra, side: p.side, tags, updatedAt: Date.now() });
    } else {
      let name = current.name;
      if (mode === 'copy') {
        let i = 2;
        while (decks.some((d) => d.name.toLowerCase() === `${current.name} (${i})`.toLowerCase())) i++;
        name = `${current.name} (${i})`;
      }
      await db.decks.add({ ...emptyDeck(name), main: p.main, extra: p.extra, side: p.side });
    }
    toast(`Deck "${current.name}" importado.`);
    setQueue((q) => q.slice(1));
  };

  return (
    <section>
      <div className="row-between">
        <h1>Decks</h1>
        <div className="row">
          <button className="btn" onClick={() => fileRef.current?.click()}>Importar .ydk</button>
          <button className="btn primary" onClick={() => setCreating(true)}>Novo deck</button>
        </div>
      </div>
      <input ref={fileRef} type="file" accept=".ydk,text/plain" multiple hidden onChange={(e) => onFiles(e.target.files)} />
      <button className="btn ghost small" onClick={() => setPasting(true)}>Colar texto de .ydk</button>

      {decks.length === 0 && (
        <div className="empty">
          <p>Você ainda não tem decks.</p>
          <p className="muted">Crie um deck do zero ou importe um arquivo .ydk do YGOPRODeck, EDOPro ou Duelingbook.</p>
        </div>
      )}
      <ul className="deck-list">
        {decks.map((d) => {
          const cover = d.main.find((id) => getCard(id)) ?? d.extra[0];
          const warn = validateDeck(d).length;
          return (
            <li key={d.id} className="deck-item" onClick={() => go(`deck/${d.id}`)}>
              {cover ? <CardImage id={cover} /> : <div className="card-img small empty-cover" />}
              <div>
                <strong>{d.name}</strong>
                <span className="muted small">Main {d.main.length} · Extra {d.extra.length} · Side {d.side.length}</span>
                {warn > 0 && <span className="warn-text small">⚠ {warn} aviso(s)</span>}
              </div>
            </li>
          );
        })}
      </ul>

      {creating && (
        <Modal title="Novo deck" onClose={() => setCreating(false)} footer={<><button className="btn" onClick={() => setCreating(false)}>Cancelar</button><button className="btn primary" onClick={create}>Criar deck</button></>}>
          <label>Nome do deck<input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} placeholder="Ex.: Shiranui" /></label>
        </Modal>
      )}

      {pasting && (
        <Modal title="Colar texto de .ydk" onClose={() => setPasting(false)} footer={<><button className="btn" onClick={() => setPasting(false)}>Cancelar</button><button className="btn primary" onClick={() => { setQueue([{ name: pasteName.trim() || 'Deck importado', parsed: parseYdk(pasteText) }]); setPasting(false); setPasteText(''); setPasteName(''); }}>Ler deck</button></>}>
          <label>Nome do deck<input value={pasteName} onChange={(e) => setPasteName(e.target.value)} /></label>
          <label>Conteúdo do .ydk<textarea rows={10} value={pasteText} onChange={(e) => setPasteText(e.target.value)} placeholder={'#main\n14558127\n...'} /></label>
        </Modal>
      )}

      {current && previewDeck && (
        <Modal
          title={`Importar "${current.name}"`}
          onClose={() => setQueue((q) => q.slice(1))}
          footer={
            existing ? (
              <>
                <button className="btn" onClick={() => setQueue((q) => q.slice(1))}>Cancelar</button>
                <button className="btn" onClick={() => doImport('copy')}>Criar cópia</button>
                <button className="btn primary" onClick={() => doImport('replace')}>Substituir</button>
              </>
            ) : (
              <>
                <button className="btn" onClick={() => setQueue((q) => q.slice(1))}>Cancelar</button>
                <button className="btn primary" onClick={() => doImport('new')}>{warnings.length || current.parsed.unknown.length ? 'Importar mesmo assim' : 'Importar deck'}</button>
              </>
            )
          }
        >
          <p>Main: <b>{current.parsed.main.length}</b> · Extra: <b>{current.parsed.extra.length}</b> · Side: <b>{current.parsed.side.length}</b></p>
          {current.parsed.unknown.length > 0 && (
            <div className="alert">
              ⚠ {current.parsed.unknown.length} código(s) não encontrados: {current.parsed.unknown.join(', ')}.<br />
              Provavelmente são cartas novas. Atualize o banco em Configurações; elas aparecem sozinhas depois.
            </div>
          )}
          {warnings.length > 0 && <ul className="warn-list">{warnings.map((w, i) => <li key={i}>⚠ {w}</li>)}</ul>}
          {existing && <p className="alert">Já existe um deck chamado "{existing.name}". Substituir mantém as marcações das cartas que continuam no deck.</p>}
          {queue.length > 1 && <p className="muted small">Mais {queue.length - 1} arquivo(s) na fila.</p>}
        </Modal>
      )}
    </section>
  );
}
