const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('agent', {
  send: audio => ipcRenderer.invoke('voice', audio)
});
