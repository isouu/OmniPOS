const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('omniposDesktop', {
  isElectron: true,
  platform: process.platform,
});
