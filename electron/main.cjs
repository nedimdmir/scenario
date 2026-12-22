const { app, BrowserWindow, dialog, ipcMain, Menu, shell } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

let mainWindow = null;

function createWindow() {
  const iconPath = path.join(__dirname, '../assets/icon.png');
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#0f1117',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: true,
    show: false,
    title: 'Scenario Studio',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  Menu.setApplicationMenu(null);

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

function sanitizeDefaultName(name, fallback) {
  const cleaned = String(name || fallback).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim();
  return cleaned || fallback;
}

ipcMain.handle('project:save', async (_event, payload) => {
  const { content, filePath, defaultName } = payload || {};
  let targetPath = filePath;
  if (!targetPath) {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Save Project',
      defaultPath: sanitizeDefaultName(defaultName, 'project.scenario.json'),
      filters: [
        { name: 'Scenario Project', extensions: ['scenario.json', 'json'] },
      ],
    });
    if (result.canceled || !result.filePath) {
      return { canceled: true, filePath: null };
    }
    targetPath = result.filePath;
    if (!targetPath.endsWith('.json')) {
      targetPath += '.scenario.json';
    }
  }
  fs.writeFileSync(targetPath, String(content ?? ''), 'utf8');
  return { canceled: false, filePath: targetPath };
});

ipcMain.handle('project:saveAs', async (_event, payload) => {
  const { content, defaultName } = payload || {};
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Save Project As',
    defaultPath: sanitizeDefaultName(defaultName, 'project.scenario.json'),
    filters: [
      { name: 'Scenario Project', extensions: ['scenario.json', 'json'] },
    ],
  });
  if (result.canceled || !result.filePath) {
    return { canceled: true, filePath: null };
  }
  let targetPath = result.filePath;
  if (!targetPath.endsWith('.json')) {
    targetPath += '.scenario.json';
  }
  fs.writeFileSync(targetPath, String(content ?? ''), 'utf8');
  return { canceled: false, filePath: targetPath };
});

ipcMain.handle('project:open', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Open Project',
    properties: ['openFile'],
    filters: [
      { name: 'Scenario Project', extensions: ['json'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  });
  if (result.canceled || !result.filePaths.length) {
    return { canceled: true, filePath: null, content: null };
  }
  const filePath = result.filePaths[0];
  const content = fs.readFileSync(filePath, 'utf8');
  return { canceled: false, filePath, content };
});

ipcMain.handle('file:exportText', async (_event, payload) => {
  const { content, defaultName, filters } = payload || {};
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Export File',
    defaultPath: sanitizeDefaultName(defaultName, 'export.txt'),
    filters: Array.isArray(filters) && filters.length > 0
      ? filters
      : [{ name: 'All Files', extensions: ['*'] }],
  });
  if (result.canceled || !result.filePath) {
    return { canceled: true, filePath: null };
  }
  fs.writeFileSync(result.filePath, String(content ?? ''), 'utf8');
  return { canceled: false, filePath: result.filePath };
});

ipcMain.handle('file:importText', async (_event, payload) => {
  const { filters } = payload || {};
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Import File',
    properties: ['openFile'],
    filters: Array.isArray(filters) && filters.length > 0
      ? filters
      : [
          { name: 'Fountain / Text', extensions: ['fountain', 'txt'] },
          { name: 'All Files', extensions: ['*'] },
        ],
  });
  if (result.canceled || !result.filePaths.length) {
    return { canceled: true, filePath: null, content: null };
  }
  const filePath = result.filePaths[0];
  const content = fs.readFileSync(filePath, 'utf8');
  return { canceled: false, filePath, content };
});

ipcMain.handle('file:exportPdf', async (_event, payload) => {
  const { html, defaultName, landscape } = payload || {};
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Export PDF',
    defaultPath: sanitizeDefaultName(defaultName, 'export.pdf'),
    filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
  });
  if (result.canceled || !result.filePath) {
    return { canceled: true, filePath: null };
  }

  const tempPath = path.join(os.tmpdir(), `scenario-pdf-${Date.now()}-${Math.random().toString(36).slice(2)}.html`);
  let printWin = null;
  try {
    fs.writeFileSync(tempPath, String(html ?? ''), 'utf8');
    printWin = new BrowserWindow({
      show: false,
      width: 1200,
      height: 900,
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        javascript: false,
      },
    });
    await printWin.loadFile(tempPath);
    // Allow embedded images & layout to settle before printing
    await new Promise((resolve) => setTimeout(resolve, 250));
    const pdfBuffer = await printWin.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4',
      landscape: Boolean(landscape),
      margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 },
    });
    fs.writeFileSync(result.filePath, pdfBuffer);
    return { canceled: false, filePath: result.filePath };
  } finally {
    if (printWin && !printWin.isDestroyed()) printWin.destroy();
    try {
      if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    } catch {
      // Ignore temp cleanup failures
    }
  }
});

ipcMain.handle('app:info', () => ({
  version: app.getVersion(),
  platform: process.platform,
}));
