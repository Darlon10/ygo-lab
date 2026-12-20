const { contextBridge, ipcRenderer } = require('electron');

// Funções extras disponíveis só na versão de computador
contextBridge.exposeInMainWorld('ygoDesktop', {
  isDesktop: true,
  clearImages: () => ipcRenderer.invoke('ygo:clear-images'),
  openImagesFolder: () => ipcRenderer.invoke('ygo:open-images-folder'),
  getVersion: () => ipcRenderer.invoke('ygo:version'),
  checkUpdate: () => ipcRenderer.invoke('ygo:check-update')
});
