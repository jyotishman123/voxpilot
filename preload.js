const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('agent', {
  send: audio => ipcRenderer.invoke('voice', audio),
  onTranscription: callback => {
    const listener = (_event, text) => callback(text);
    ipcRenderer.on('voice:transcription', listener);
    return () => ipcRenderer.removeListener('voice:transcription', listener);
  }
});
