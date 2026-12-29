const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('agent', {
  send: (audio, chatId) => ipcRenderer.invoke('voice', { audio, chatId }),
  listChats: () => ipcRenderer.invoke('chats:list'),
  getChat: chatId => ipcRenderer.invoke('chats:get', chatId),
  createChat: title => ipcRenderer.invoke('chats:create', title),
  deleteChat: chatId => ipcRenderer.invoke('chats:delete', chatId),
  onTranscription: callback => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('voice:transcription', listener);
    return () => ipcRenderer.removeListener('voice:transcription', listener);
  }
});
