const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('scenarioAPI', {
  isElectron: true,
  saveProject: (payload) => ipcRenderer.invoke('project:save', payload),
  saveProjectAs: (payload) => ipcRenderer.invoke('project:saveAs', payload),
  openProject: () => ipcRenderer.invoke('project:open'),
  exportText: (payload) => ipcRenderer.invoke('file:exportText', payload),
  importText: (payload) => ipcRenderer.invoke('file:importText', payload),
  exportPdf: (payload) => ipcRenderer.invoke('file:exportPdf', payload),
  getAppInfo: () => ipcRenderer.invoke('app:info'),
});
