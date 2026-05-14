/**
 * electron/main.js
 * App window + lifecycle only.
 * All database logic → electron/database.js
 * All IPC handlers registered via registerAllHandlers()
 * KOT handlers added: getKots, saveKot, completeKot
 */

const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const path = require('path');
const fs   = require('fs');
const XLSX = require('xlsx');
const { initDb, registerAllHandlers } = require('./database');

let mainWindow;

// ─── Window ───────────────────────────────────────────────────────────────────
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 720,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    autoHideMenuBar: true,
    frame: false,
    titleBarStyle: 'hidden',
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http') || url.startsWith('mailto:')) shell.openExternal(url);
    return { action: 'deny' };
  });
}

// ─── App Lifecycle ────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  // 1. Open SQLite DB
  const dbPath = path.join(app.getPath('userData'), 'pos_billing.db');
  initDb(dbPath);

  // 2. Register all IPC handlers
  registerAllHandlers();

  // 3. Open window
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ─── Window Controls ──────────────────────────────────────────────────────────
ipcMain.on('window-minimize', () => mainWindow?.minimize());
ipcMain.on('window-maximize', () => mainWindow?.isMaximized() ? mainWindow.unmaximize() : mainWindow.maximize());
ipcMain.on('window-close',    () => mainWindow?.close());

// ─── Folder Import ────────────────────────────────────────────────────────────
ipcMain.handle('folder:select', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Import Folder',
    properties: ['openDirectory'],
  });
  if (canceled || !filePaths.length) return null;
  return filePaths[0];
});

ipcMain.handle('folder:read', async (_, folderPath) => {
  try {
    const files = fs.readdirSync(folderPath);

    // Find first Excel/CSV file
    const excelFile = files.find(f => /\.(xlsx|xls|csv)$/i.test(f));
    if (!excelFile) return { error: 'No Excel (.xlsx) or CSV file found in the selected folder.' };

    // Parse spreadsheet
    const excelPath = path.join(folderPath, excelFile);
    let rows = [];
    if (/\.csv$/i.test(excelFile)) {
      const content = fs.readFileSync(excelPath, 'utf8');
      const wb = XLSX.read(content, { type: 'string' });
      rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
    } else {
      const buffer = fs.readFileSync(excelPath);
      const wb = XLSX.read(buffer, { type: 'buffer' });
      rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
    }

    // Build image map: lowercase-name-without-ext → base64 data URL (max 700 KB)
    const imageMap = {};
    const imageFiles = files.filter(f => /\.(jpg|jpeg|png|webp|gif)$/i.test(f));
    for (const imgFile of imageFiles) {
      const imgPath = path.join(folderPath, imgFile);
      const stat = fs.statSync(imgPath);
      if (stat.size > 716800) continue; // skip > 700 KB
      const buffer = fs.readFileSync(imgPath);
      const ext    = path.extname(imgFile).toLowerCase().slice(1);
      const mime   = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`;
      const key    = path.basename(imgFile, path.extname(imgFile)).toLowerCase();
      imageMap[key] = `data:${mime};base64,${buffer.toString('base64')}`;
    }

    return { rows, imageMap, excelFileName: excelFile };
  } catch (err) {
    return { error: err.message || 'Unknown error reading folder.' };
  }
});
