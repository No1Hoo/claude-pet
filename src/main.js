const { app, BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

// Disable sandbox at app level (Linux Electron requirement)
app.commandLine.appendSwitch('no-sandbox');
app.commandLine.appendSwitch('disable-gpu-sandbox');
app.commandLine.appendSwitch('disable-gpu');
app.disableHardwareAcceleration();

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
  process.exit(0);
}

let mainWindow;
let dragStartCursor = null;
let dragStartWindow = null;
let stateWatcherStarted = false;
const PROJECT_ROOT = path.resolve(__dirname, '..');

// Window position file
const WINDOW_POS_PATH = path.join(
  process.env.HOME || process.env.USERPROFILE,
  '.claude',
  'claude-pet',
  'window.json'
);
const STATE_PATH = path.join(
  process.env.HOME || process.env.USERPROFILE,
  '.claude',
  'claude-pet',
  'state.json'
);

function loadWindowPosition() {
  try {
    if (fs.existsSync(WINDOW_POS_PATH)) {
      const data = JSON.parse(fs.readFileSync(WINDOW_POS_PATH, 'utf-8'));
      if (data.x !== undefined && data.y !== undefined) {
        return { x: data.x, y: data.y };
      }
    }
  } catch (e) {
    console.error('Failed to load window position:', e);
  }
  return null;
}

function saveWindowPosition(x, y) {
  try {
    const dir = path.dirname(WINDOW_POS_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(WINDOW_POS_PATH, JSON.stringify({ x, y }), 'utf-8');
  } catch (e) {
    console.error('Failed to save window position:', e);
  }
}

function readPetState() {
  try {
    if (fs.existsSync(STATE_PATH)) {
      return JSON.parse(fs.readFileSync(STATE_PATH, 'utf-8'));
    }
  } catch (e) {
    console.error('Failed to read state:', e);
  }
  return { state: 'idle' };
}

function sendPetState() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('pet:state-changed', readPetState());
}

function startStateWatcher() {
  if (stateWatcherStarted) return;
  stateWatcherStarted = true;
  const stateDir = path.dirname(STATE_PATH);
  fs.mkdirSync(stateDir, { recursive: true });
  try {
    fs.watch(stateDir, (_eventType, filename) => {
      if (filename && filename.toString() !== path.basename(STATE_PATH)) return;
      sendPetState();
    });
  } catch (e) {
    console.error('Failed to watch state file:', e);
  }
}

function createWindow() {
  const savedPos = loadWindowPosition();
  const display = screen.getPrimaryDisplay();
  const { width: displayWidth, height: displayHeight } = display.workAreaSize;

  const defaultX = displayWidth - 220;
  const defaultY = displayHeight - 240;

  const winX = savedPos ? savedPos.x : defaultX;
  const winY = savedPos ? savedPos.y : defaultY;

  mainWindow = new BrowserWindow({
    width: 180,
    height: 200,
    x: winX,
    y: winY,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: false,
    skipTaskbar: true,
    focusable: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
  });

  // DO NOT use setIgnoreMouseEvents
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.webContents.once('did-finish-load', sendPetState);
  startStateWatcher();

  // Save position on move
  mainWindow.on('move', () => {
    const [x, y] = mainWindow.getPosition();
    saveWindowPosition(x, y);
  });

  // IPC: load animation config
  ipcMain.handle('pet:load-animation-config', () => {
    try {
      const filePath = path.join(PROJECT_ROOT, 'config', 'animation.json');
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    } catch (e) {
      console.error('Failed to load animation config:', e);
      return null;
    }
  });

  // IPC: load pet manifest
  ipcMain.handle('pet:load-pet-manifest', () => {
    try {
      const filePath = path.join(PROJECT_ROOT, 'pets', 'momo', 'pet.json');
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    } catch (e) {
      console.error('Failed to load pet manifest:', e);
      return null;
    }
  });

  // IPC: get spritesheet URL from the selected pet directory
  ipcMain.handle('pet:get-spritesheet-url', () => {
    try {
      const manifestPath = path.join(PROJECT_ROOT, 'pets', 'momo', 'pet.json');
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
      const spritesheetPath = manifest.spritesheetPath || 'spritesheet.webp';
      const filePath = path.join(PROJECT_ROOT, 'pets', 'momo', spritesheetPath);
      if (!fs.existsSync(filePath)) {
        throw new Error(`Missing spritesheet: ${filePath}`);
      }
      return pathToFileURL(filePath).toString();
    } catch (e) {
      console.error('Failed to resolve spritesheet URL:', e);
      return null;
    }
  });

  // IPC: set state
  ipcMain.on('pet:set-state', (_event, state) => {
    if (mainWindow) {
      mainWindow.webContents.send('pet:state-changed', state);
    }
  });

  // IPC: get state
  ipcMain.handle('pet:get-state', () => {
    return readPetState();
  });

  ipcMain.on('pet:drag-start', () => {
    if (!mainWindow) return;
    dragStartCursor = screen.getCursorScreenPoint();
    const [x, y] = mainWindow.getPosition();
    dragStartWindow = { x, y };
  });

  ipcMain.on('pet:drag-move', () => {
    if (!mainWindow || !dragStartCursor || !dragStartWindow) return;
    const cursor = screen.getCursorScreenPoint();
    mainWindow.setPosition(
      dragStartWindow.x + cursor.x - dragStartCursor.x,
      dragStartWindow.y + cursor.y - dragStartCursor.y,
      false
    );
  });

  ipcMain.on('pet:drag-end', () => {
    if (mainWindow) {
      const [x, y] = mainWindow.getPosition();
      saveWindowPosition(x, y);
    }
    dragStartCursor = null;
    dragStartWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) {
      mainWindow.restore();
    }
    mainWindow.show();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
