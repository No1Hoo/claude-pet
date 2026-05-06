const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('petAPI', {
  setState: (state) => ipcRenderer.send('pet:set-state', state),
  getState: () => ipcRenderer.invoke('pet:get-state'),
  onStateChanged: (callback) => {
    ipcRenderer.on('pet:state-changed', (_event, state) => callback(state));
  },
  // Load config via IPC
  loadAnimationConfig: () => ipcRenderer.invoke('pet:load-animation-config'),
  loadPetManifest: () => ipcRenderer.invoke('pet:load-pet-manifest'),
  getSpritesheetUrl: () => ipcRenderer.invoke('pet:get-spritesheet-url'),
  dragStart: () => ipcRenderer.send('pet:drag-start'),
  dragMove: () => ipcRenderer.send('pet:drag-move'),
  dragEnd: () => ipcRenderer.send('pet:drag-end'),
});
