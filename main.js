const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');

function createWindow () {
  // Prüfen, ob das System ein Mac ist
  const isMac = process.platform === 'darwin';

  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    title: "FinBundle PRO",
    // Auf Windows/Linux Rahmen komplett weg. Auf Mac Rahmen an, aber Titelleiste unsichtbar.
    frame: isMac ? true : false,
    titleBarStyle: isMac ? 'hiddenInset' : 'default',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });

  win.loadFile(path.join(__dirname, 'index.html'));

  // IPC Listener für die eigenen Fenster-Controls (Wird primär von Windows genutzt)
  ipcMain.on('window-control', (event, command) => {
    if (command === 'minimize') {
      win.minimize();
    } else if (command === 'maximize') {
      if (win.isMaximized()) {
        win.unmaximize();
      } else {
        win.maximize();
      }
    } else if (command === 'close') {
      win.close();
    }
  });
  
  // ---------------------------------------------------------
  // NEU: IPC Handler für externe API-Aufrufe (CORS Umgehung)
  // ---------------------------------------------------------
  ipcMain.handle('fetch-live-price', async (event, url) => {
    try {
      const response = await fetch(url);
      if (!response.ok) {
          throw new Error(`HTTP Error: ${response.status}`);
      }
      const data = await response.json();
      return data;
    } catch (error) {
      return { error: error.message };
    }
  });
  // ---------------------------------------------------------
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});