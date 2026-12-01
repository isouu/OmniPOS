const { app, BrowserWindow, shell } = require('electron');
const path = require('node:path');
const http = require('node:http');

let mainWindow = null;

function waitForServer(url, retries = 30) {
  return new Promise((resolve, reject) => {
    const attempt = (n) => {
      http
        .get(url, (res) => {
          res.resume();
          resolve();
        })
        .on('error', () => {
          if (n <= 0) reject(new Error('OmniPOS server failed to start'));
          else setTimeout(() => attempt(n - 1), 300);
        });
    };
    attempt(retries);
  });
}

async function createWindow() {
  const port = process.env.PORT || 3000;
  const targetUrl = `http://127.0.0.1:${port}`;

  // Boot embedded Express + SQLite backend in-process when launched from packaged desktop app
  if (!process.env.OMNIPOS_EXTERNAL_SERVER) {
    process.env.NODE_ENV = process.env.NODE_ENV || 'production';
    await import('../server.ts').catch((err) => {
      console.error('Failed to start embedded OmniPOS server:', err);
    });
  }

  await waitForServer(`${targetUrl}/api/health`);

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    title: 'OmniPOS',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadURL(targetUrl);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
