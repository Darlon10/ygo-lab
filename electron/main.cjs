// Processo principal do app de computador (Electron).
// Usa o mesmo código web de src/, compilado em dist-desktop/.
const { app, BrowserWindow, protocol, net, shell, session, ipcMain, dialog } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const fs = require('fs');

const DIST = path.join(__dirname, '..', 'dist-desktop');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.ico': 'image/x-icon'
};

// "app://ygo/" é a origem fixa do app: o IndexedDB (decks, combos, banco de cartas) fica guardado nela.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
]);

const imageDir = () => path.join(app.getPath('userData'), 'imagens-cartas');

function registerHandlers() {
  fs.mkdirSync(imageDir(), { recursive: true });

  // Arquivos do app
  protocol.handle('app', async (req) => {
    const url = new URL(req.url);
    let p = decodeURIComponent(url.pathname);
    if (!p || p === '/') p = '/index.html';
    const file = path.normalize(path.join(DIST, p));
    if (!file.startsWith(DIST)) return new Response('Proibido', { status: 403 });
    try {
      const data = await fs.promises.readFile(file);
      return new Response(data, { headers: { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' } });
    } catch {
      const data = await fs.promises.readFile(path.join(DIST, 'index.html'));
      return new Response(data, { headers: { 'content-type': MIME['.html'] } });
    }
  });

  // Imagens das cartas: baixadas uma vez e guardadas numa pasta do computador.
  session.defaultSession.protocol.handle('https', async (req) => {
    const url = new URL(req.url);
    if (url.hostname === 'images.ygoprodeck.com' && req.method === 'GET') {
      const file = path.join(imageDir(), url.pathname.replace(/[^a-z0-9._-]/gi, '_'));
      try {
        const data = await fs.promises.readFile(file);
        return new Response(data, { headers: { 'content-type': 'image/jpeg', 'access-control-allow-origin': '*' } });
      } catch {}
      const res = await net.fetch(req, { bypassCustomProtocolHandlers: true });
      if (!res.ok) return res;
      const buf = Buffer.from(await res.arrayBuffer());
      fs.promises.writeFile(file, buf).catch(() => {});
      return new Response(buf, {
        headers: { 'content-type': res.headers.get('content-type') || 'image/jpeg', 'access-control-allow-origin': '*' }
      });
    }
    return net.fetch(req, { bypassCustomProtocolHandlers: true });
  });

  ipcMain.handle('ygo:clear-images', async () => {
    await fs.promises.rm(imageDir(), { recursive: true, force: true });
    await fs.promises.mkdir(imageDir(), { recursive: true });
    return true;
  });
  ipcMain.handle('ygo:open-images-folder', () => shell.openPath(imageDir()));
  ipcMain.handle('ygo:version', () => app.getVersion());
  ipcMain.handle('ygo:check-update', () => checkUpdate(true));
}

// ---------- Atualização automática (GitHub Releases de Darlon10/ygo-lab) ----------
// Cada push na main gera uma versão nova pelo GitHub Actions. Ao abrir, o programa
// confere se há versão mais nova, baixa em segundo plano e pergunta se quer reiniciar.
const logFile = () => path.join(app.getPath('userData'), 'atualizacao.log');
function log(msg) {
  fs.appendFile(logFile(), `[${new Date().toLocaleString('pt-BR')}] ${msg}\n`, () => {});
}

let updateState = { status: 'parado', version: null, message: null };

function setupUpdater() {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('checking-for-update', () => log('Procurando atualização…'));
  autoUpdater.on('update-not-available', (i) => {
    updateState = { status: 'atualizado', version: i.version, message: null };
    log(`Já está na versão mais nova (${app.getVersion()}).`);
  });
  autoUpdater.on('update-available', (i) => {
    updateState = { status: 'baixando', version: i.version, message: null };
    log(`Versão nova encontrada: ${i.version}. Baixando…`);
  });
  autoUpdater.on('error', (e) => {
    updateState = { status: 'erro', version: null, message: String(e?.message || e) };
    log(`Erro na atualização: ${updateState.message}`);
  });
  autoUpdater.on('update-downloaded', async (info) => {
    updateState = { status: 'pronta', version: info.version, message: null };
    log(`Versão ${info.version} baixada.`);
    const r = await dialog.showMessageBox(win, {
      type: 'info',
      buttons: ['Reiniciar e atualizar', 'Depois'],
      defaultId: 0,
      cancelId: 1,
      title: 'Atualização pronta',
      message: `A versão ${info.version} do YGO Deck Lab foi baixada.`,
      detail: 'Seus decks e combos continuam salvos. Se escolher "Depois", a atualização é instalada quando você fechar o programa.'
    });
    if (r.response === 0) setImmediate(() => autoUpdater.quitAndInstall());
  });
}

async function checkUpdate(manual = false) {
  if (!app.isPackaged) return { status: 'dev', version: app.getVersion() };
  if (updateState.status === 'pronta' || updateState.status === 'baixando') return { ...updateState, current: app.getVersion() };
  try {
    const r = await autoUpdater.checkForUpdates();
    const available = r?.isUpdateAvailable ?? (r?.updateInfo?.version && r.updateInfo.version !== app.getVersion());
    return { status: available ? 'baixando' : 'atualizado', version: r?.updateInfo?.version ?? null, current: app.getVersion() };
  } catch (e) {
    if (manual) log(`Erro ao procurar manualmente: ${e?.message || e}`);
    return { status: 'erro', message: String(e?.message || e), current: app.getVersion() };
  }
}

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 380,
    minHeight: 500,
    backgroundColor: '#0f0e1a',
    title: 'YGO Deck Lab',
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false
    }
  });

  // Links externos (ex.: claude.ai) abrem no navegador padrão
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('app://')) {
      e.preventDefault();
      if (/^https?:\/\//.test(url)) shell.openExternal(url);
    }
  });

  win.loadURL('app://ygo/index.html');

  // Teste automático (usado só na verificação do build)
  if (process.env.YGO_SELFTEST) {
    win.webContents.once('did-finish-load', () => {
      setTimeout(async () => {
        let result;
        try {
          result = await win.webContents.executeJavaScript(`(async () => {
            const r = await fetch('https://images.ygoprodeck.com/images/cards_small/89631139.jpg');
            const b = await r.blob();
            return { text: document.body.innerText.slice(0, 300), img: r.status + ' ' + b.size, hash: location.href };
          })()`);
        } catch (e) {
          result = { erro: String(e) };
        }
        result.imagensSalvas = fs.readdirSync(imageDir()).length;
        fs.writeFileSync(process.env.YGO_SELFTEST, JSON.stringify(result, null, 2));
        app.quit();
      }, Number(process.env.YGO_SELFTEST_WAIT || 15000));
    });
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  app.whenReady().then(() => {
    registerHandlers();
    createWindow();
    if (app.isPackaged && !process.env.YGO_SELFTEST) {
      setupUpdater();
      // Sem internet, o programa abre normalmente com a versão que já tem.
      setTimeout(() => checkUpdate(false), 3000);
    }
  });
  app.on('window-all-closed', () => app.quit());
}
