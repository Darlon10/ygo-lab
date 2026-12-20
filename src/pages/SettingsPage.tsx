import { useEffect, useRef, useState } from 'react';
import { kvGet } from '../db';
import { useSettings, saveSettings } from '../settings';
import { checkAndUpdate, useCardStore } from '../cardStore';
import { imageCacheStats, clearImageCache } from '../images';
import { exportBackup, importBackup } from '../util/backup';
import { saveFile } from '../util/files';
import { toast } from '../components/toast';
import { Modal } from '../components/Modal';
import type { DbVersion } from '../api';
import { desktop, platform } from '../platform';

export function SettingsPage() {
  const s = useSettings();
  const store = useCardStore();
  const [ver, setVer] = useState<DbVersion | null>(null);
  const [downloadedAt, setDownloadedAt] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [imgs, setImgs] = useState(0);
  const [restore, setRestore] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [appVersion, setAppVersion] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  useEffect(() => { desktop?.getVersion().then(setAppVersion).catch(() => {}); }, []);

  const checkUpdate = async () => {
    if (!desktop) return;
    setChecking(true);
    try {
      const r = await desktop.checkUpdate();
      if (r.status === 'atualizado') toast(`Você já está na versão mais nova (${r.current}).`);
      else if (r.status === 'baixando') toast(`Versão ${r.version} encontrada. Baixando… o programa avisa quando estiver pronta.`);
      else if (r.status === 'pronta') toast(`Versão ${r.version} já baixada. Feche o programa para instalar.`);
      else if (r.status === 'dev') toast('Modo de teste: atualização só funciona no programa instalado.');
      else toast(`Não foi possível procurar atualização${navigator.onLine ? '' : ' (sem internet)'}.`);
    } finally {
      setChecking(false);
    }
  };

  const refresh = async () => {
    setVer(await kvGet<DbVersion | null>('dbVersion', null));
    setDownloadedAt(await kvGet<number | null>('dbDownloadedAt', null));
    setImgs(await imageCacheStats());
  };
  useEffect(() => { refresh(); }, [store.rev]);

  const update = async (force = false) => {
    if (!navigator.onLine) { toast('Sem internet. Conecte-se para atualizar o banco.'); return; }
    setBusy('Verificando versão…');
    try {
      const r = await checkAndUpdate((b) => setBusy(`Baixando cartas… ${(b / 1048576).toFixed(1)} MB`), force);
      toast(r === 'atualizado' ? 'Banco de cartas atualizado!' : 'O banco já está na versão mais recente.');
    } catch (e) {
      toast(`Não foi possível atualizar: ${(e as Error).message}`);
    } finally {
      setBusy(null);
      refresh();
    }
  };

  const backup = async () => {
    const json = await exportBackup();
    await saveFile(`ygo-backup-${new Date().toISOString().slice(0, 10)}.json`, json, 'application/json');
  };

  const doRestore = async () => {
    if (!restore) return;
    try {
      const r = await importBackup(restore);
      toast(`Backup restaurado: ${r.decks} decks, ${r.combos} combos, ${r.history} registros.`);
    } catch (e) {
      toast((e as Error).message || 'Arquivo inválido.');
    }
    setRestore(null);
  };

  return (
    <section>
      <h1>Configurações</h1>

      {desktop && (
        <div className="panel">
          <h3>Atualizações</h3>
          <p className="small">Versão instalada: <b>{appVersion ?? '…'}</b></p>
          <p className="small muted">O programa procura versão nova no GitHub toda vez que abre e avisa quando a atualização estiver pronta.</p>
          <button className="btn" disabled={checking} onClick={checkUpdate}>{checking ? 'Procurando…' : 'Procurar atualização agora'}</button>
        </div>
      )}

      <div className="panel">
        <h3>Aparência</h3>
        <div className="seg">
          <button className={s.theme === 'dark' ? 'on' : ''} onClick={() => saveSettings({ theme: 'dark' })}>Escuro</button>
          <button className={s.theme === 'light' ? 'on' : ''} onClick={() => saveSettings({ theme: 'light' })}>Claro</button>
        </div>
      </div>

      <div className="panel">
        <h3>Combos e mão</h3>
        <label>Máximo de cartas-chave por combo
          <select value={s.maxComboCards} onChange={(e) => saveSettings({ maxComboCards: Number(e.target.value) as 1 | 2 | 3 })}>
            <option value={1}>1 carta</option><option value={2}>Até 2 cartas</option><option value={3}>Até 3 cartas</option>
          </select>
        </label>
        <label>Padrão ao abrir a mão
          <select value={s.goingFirst ? '1' : '2'} onChange={(e) => saveSettings({ goingFirst: e.target.value === '1' })}>
            <option value="1">Indo primeiro (5 cartas)</option><option value="2">Indo segundo (6 cartas)</option>
          </select>
        </label>
      </div>

      <div className="panel">
        <h3>Banco de cartas</h3>
        <p className="small">{store.count.toLocaleString('pt-BR')} cartas salvas no aparelho.</p>
        {ver && <p className="small muted">Versão {ver.database_version} (atualizada no servidor em {ver.last_update})</p>}
        {downloadedAt && <p className="small muted">Baixado em {new Date(downloadedAt).toLocaleString('pt-BR')}</p>}
        <button className="btn primary" disabled={!!busy} onClick={() => update(false)}>{busy ?? 'Atualizar banco'}</button>
        <button className="btn ghost small" disabled={!!busy} onClick={() => update(true)}>Forçar novo download</button>
        <p className="small muted">{imgs.toLocaleString('pt-BR')} imagens guardadas no aparelho.</p>
        <button className="btn small" onClick={async () => { await clearImageCache(); refresh(); toast('Imagens apagadas. Serão baixadas de novo quando aparecerem.'); }}>Limpar imagens salvas</button>
        {desktop && <button className="btn small" onClick={() => desktop?.openImagesFolder()}>Abrir pasta das imagens</button>}
      </div>

      <div className="panel">
        <h3>Backup</h3>
        <p className="small muted">Salva decks, marcações, combos, histórico e configurações num arquivo JSON. O banco de cartas e as imagens não entram (são baixados de novo).</p>
        <div className="row wrap">
          <button className="btn primary" onClick={backup}>Fazer backup</button>
          <button className="btn" onClick={() => fileRef.current?.click()}>Restaurar backup</button>
        </div>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setRestore(await f.text()); e.target.value = ''; }} />
      </div>

      <div className="panel">
        <h3>Sobre</h3>
        <p className="small muted">Versão {platform() === 'desktop' ? 'para computador' : platform() === 'mobile' ? 'para celular' : 'web'}. Dados das cartas e imagens: YGOPRODeck (db.ygoprodeck.com). Tudo fica guardado só neste aparelho.</p>
      </div>

      {restore && (
        <Modal title="Restaurar backup" onClose={() => setRestore(null)} footer={<><button className="btn" onClick={() => setRestore(null)}>Cancelar</button><button className="btn danger" onClick={doRestore}>Substituir meus dados</button></>}>
          <p>Restaurar vai <b>substituir</b> todos os decks, combos e histórico atuais pelos do arquivo. Faça um backup antes se quiser guardar os atuais.</p>
        </Modal>
      )}
    </section>
  );
}
