const { app, BrowserWindow, Menu, ipcMain, dialog, shell, screen } = require('electron');
const path = require('path');
const fs = require('fs');

app.commandLine.appendSwitch('lang', 'id');

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) { app.quit(); }
let mainWindowRef = null;
app.on('second-instance', () => {
  if (mainWindowRef) {
    if (mainWindowRef.isMinimized()) mainWindowRef.restore();
    mainWindowRef.show();
    mainWindowRef.focus();
  }
});

function resolveAppIcon() {
  const icoPath = path.join(__dirname, 'build', 'icon.ico');
  const pngPath = path.join(__dirname, 'build', 'icon.png');
  if (fs.existsSync(icoPath)) return icoPath;
  if (fs.existsSync(pngPath)) return pngPath;
  return undefined;
}

function compareVer(a, b) {
  const pa = String(a || '0').split('.').map((x) => parseInt(x, 10) || 0);
  const pb = String(b || '0').split('.').map((x) => parseInt(x, 10) || 0);
  const n = Math.max(pa.length, pb.length);
  for (let i = 0; i < n; i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  }
  return 0;
}

function otaLiveDir() {
  return path.join(app.getPath('userData'), 'ota-live');
}

function getOtaLiveInfo() {
  try {
    const dir = otaLiveDir();
    const metaFile = path.join(dir, 'ota-meta.json');
    const htmlFile = path.join(dir, 'index.html');
    if (!fs.existsSync(metaFile) || !fs.existsSync(htmlFile)) return null;
    const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8').replace(/^\uFEFF/, ''));
    const ver = String((meta && meta.version) || '').trim();
    if (!ver) return null;
    if (compareVer(ver, app.getVersion()) > 0) {
      return { version: ver, htmlFile, meta };
    }
  } catch (e) {}
  return null;
}

function getEffectiveVersion() {
  const live = getOtaLiveInfo();
  return live ? live.version : app.getVersion();
}

function createMainWindow() {
  const iconFile = resolveAppIcon();
  const workArea = screen.getPrimaryDisplay().workArea;
  const mainWindow = new BrowserWindow({
    width: Math.min(1366, workArea.width),
    height: Math.min(820, workArea.height),
    minWidth: 960,
    minHeight: 640,
    icon: iconFile,
    title: 'MeggerReport Pro',
    backgroundColor: '#1B365D',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const currentUrl = mainWindow.webContents.getURL();
    if (currentUrl && url !== currentUrl) event.preventDefault();
  });

  mainWindowRef = mainWindow;
  mainWindow.on('closed', () => { if (mainWindowRef === mainWindow) mainWindowRef = null; });
  Menu.setApplicationMenu(null);
  const liveOta = getOtaLiveInfo();
  mainWindow.loadFile(liveOta ? liveOta.htmlFile : path.join(__dirname, 'index.html'));

  mainWindow.once('ready-to-show', () => {
    if (process.platform === 'win32') {
      mainWindow.maximize();
    } else {
      mainWindow.show();
      mainWindow.maximize();
    }
  });
}

app.whenReady().then(() => {
  if (!gotTheLock) return;
  ipcMain.handle('megger:print-to-pdf', async (event, opts) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return { ok: false, error: 'window not found' };
    const fileName = String((opts && opts.fileName) || 'MeggerReport.pdf').replace(/[\\/:*?"<>|]/g, '-');
    const save = await dialog.showSaveDialog(win, {
      title: 'Simpan PDF A4',
      defaultPath: fileName,
      filters: [{ name: 'PDF', extensions: ['pdf'] }]
    });
    if (save.canceled || !save.filePath) return { ok: false, canceled: true };
    const pdf = await win.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4',
      margins: { marginType: 'none' },
      scale: 1.0
    });
    fs.writeFileSync(save.filePath, pdf);
    return { ok: true, path: save.filePath, bytes: pdf.length };
  });

  // Render HTML dokumen terpisah (mis. Paket Form Lapangan A4 Portrait/Landscape) ke PDF atau Printer
  async function withTempHtmlWindow(html, fn) {
    const os = require('os');
    const tmpFile = path.join(os.tmpdir(), 'megger-fieldform-' + process.pid + '-' + Date.now() + '.html');
    fs.writeFileSync(tmpFile, String(html || ''), 'utf8');
    const printWin = new BrowserWindow({
      width: 1120,
      height: 820,
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true
      }
    });
    try {
      await printWin.loadFile(tmpFile);
      return await fn(printWin);
    } finally {
      try { if (!printWin.isDestroyed()) printWin.close(); } catch (e) {}
      try { if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile); } catch (e) {}
    }
  }

  ipcMain.handle('megger:print-html-to-pdf', async (event, opts) => {
    try {
      const win = BrowserWindow.fromWebContents(event.sender) || mainWindowRef;
      const html = String((opts && opts.html) || '');
      if (!html) return { ok: false, error: 'Konten HTML kosong.' };
      const fileName = String((opts && opts.fileName) || 'Form-Lapangan-Megger.pdf').replace(/[\\/:*?"<>|]/g, '-');
      const save = await dialog.showSaveDialog(win, {
        title: String((opts && opts.dialogTitle) || 'Simpan PDF'),
        defaultPath: fileName,
        filters: [{ name: 'PDF', extensions: ['pdf'] }]
      });
      if (save.canceled || !save.filePath) return { ok: false, canceled: true };
      const pdf = await withTempHtmlWindow(html, async (printWin) => {
        return await printWin.webContents.printToPDF({
          printBackground: true,
          preferCSSPageSize: true,
          displayHeaderFooter: false,
          margins: { marginType: 'none' }
        });
      });
      fs.writeFileSync(save.filePath, pdf);
      return { ok: true, path: save.filePath, bytes: pdf.length };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  ipcMain.handle('megger:print-html', async (event, opts) => {
    try {
      const html = String((opts && opts.html) || '');
      if (!html) return { ok: false, error: 'Konten HTML kosong.' };
      return await withTempHtmlWindow(html, (printWin) => new Promise((resolve) => {
        printWin.webContents.print({ silent: false, printBackground: true, margins: { marginType: 'none' } }, (success, failureReason) => {
          if (success) resolve({ ok: true });
          else resolve({ ok: false, canceled: failureReason === 'cancelled', error: failureReason || 'Cetak dibatalkan.' });
        });
      }));
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  // Dialog pilih gambar asli Windows (Explorer modern, bukan picker bawaan Chromium)
  ipcMain.handle('megger:pick-image', async (event, opts) => {
    const win = BrowserWindow.fromWebContents(event.sender) || mainWindowRef;
    const multi = !!(opts && opts.multiple);
    const res = await dialog.showOpenDialog(win, {
      title: String((opts && opts.title) || 'Pilih Gambar'),
      buttonLabel: 'Pilih',
      properties: multi ? ['openFile', 'multiSelections', 'dontAddToRecent'] : ['openFile', 'dontAddToRecent'],
      filters: [
        { name: 'Gambar', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif'] },
        { name: 'Semua File', extensions: ['*'] }
      ]
    });
    if (res.canceled || !res.filePaths || !res.filePaths.length) return { canceled: true };
    const mimeOf = (fp) => {
      const ext = path.extname(fp).toLowerCase();
      return ext === '.png' ? 'image/png'
        : ext === '.webp' ? 'image/webp'
        : ext === '.bmp' ? 'image/bmp'
        : ext === '.gif' ? 'image/gif'
        : 'image/jpeg';
    };
    const files = [];
    for (const fp of res.filePaths) {
      try {
        const buf = fs.readFileSync(fp);
        files.push({ name: path.basename(fp), path: fp, dataUrl: 'data:' + mimeOf(fp) + ';base64,' + buf.toString('base64') });
      } catch (err) {
        // lewati file yang gagal dibaca
      }
    }
    if (!files.length) return { ok: false, error: 'Tidak ada file yang bisa dibaca.' };
    return Object.assign({ ok: true, files: files }, files[0]);
  });


  // Helper tulis JSON atomik agar file tidak korup saat listrik padam/crash
  function writeJsonAtomic(filePath, obj) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const tmp = filePath + '.tmp-' + process.pid + '-' + Date.now();
    fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), 'utf8');
    fs.renameSync(tmp, filePath);
  }

  // Registry nomor, draft, & pengaturan di file JSON userData (tahan Clear browsing data & bebas batas 5MB localStorage)
  const registryFile = () => path.join(app.getPath('userData'), 'megger-registry.json');
  const draftFile = () => path.join(app.getPath('userData'), 'megger-draft.json');
  const settingsFile = () => path.join(app.getPath('userData'), 'megger-settings.json');
  const archiveDirFallback = () => path.join(app.getPath('userData'), 'Arsip Megger');
  const archiveDir = () => {
    try { return path.join(app.getPath('documents'), 'Arsip Megger'); }
    catch (e) { return archiveDirFallback(); }
  };
  function archiveRoots() {
    const roots = [];
    [archiveDir(), archiveDirFallback()].forEach((d) => { if (!roots.includes(d)) roots.push(d); });
    return roots;
  }
  function backupStamp(d) {
    const p = (n) => String(n).padStart(2, '0');
    const x = d || new Date();
    return x.getFullYear() + p(x.getMonth() + 1) + p(x.getDate()) + '-' + p(x.getHours()) + p(x.getMinutes()) + p(x.getSeconds());
  }
  function pruneRegistryBackups(dir, maxKeep) {
    try {
      const keep = Math.max(1, maxKeep || 5);
      const files = fs.readdirSync(dir)
        .filter((f) => /^megger-registry-backup-\d{8}-\d{6}\.json$/i.test(f))
        .sort()
        .reverse();
      for (let i = keep; i < files.length; i++) {
        try { fs.unlinkSync(path.join(dir, files[i])); } catch (e) { /* abaikan */ }
      }
    } catch (e) { /* abaikan */ }
  }
  function writeRegistryBackup(entries) {
    const content = JSON.stringify({ updatedAt: new Date().toISOString(), entries }, null, 2);
    for (const dir of archiveRoots()) {
      try {
        fs.mkdirSync(dir, { recursive: true });
        const bp = path.join(dir, 'megger-registry-backup-' + backupStamp() + '.json');
        fs.writeFileSync(bp, content, 'utf8');
        pruneRegistryBackups(dir, 5);
        return bp;
      } catch (err) { /* coba root berikutnya */ }
    }
    return null;
  }

  ipcMain.handle('megger:registry-get', async () => {
    try {
      const f = registryFile();
      if (!fs.existsSync(f)) return { ok: true, entries: null, path: f };
      const data = JSON.parse(fs.readFileSync(f, 'utf8'));
      return { ok: true, entries: Array.isArray(data.entries) ? data.entries : [], path: f };
    } catch (err) {
      return { ok: false, error: String(err && err.message || err) };
    }
  });

  ipcMain.handle('megger:registry-set', async (event, args) => {
    try {
      const entries = (args && Array.isArray(args.entries)) ? args.entries : [];
      const f = registryFile();
      writeJsonAtomic(f, { updatedAt: new Date().toISOString(), entries });
      const backupPath = writeRegistryBackup(entries);
      return { ok: true, path: f, count: entries.length, backupPath };
    } catch (err) {
      return { ok: false, error: String(err && err.message || err) };
    }
  });

  // Draft di userData (bebas batas kuota 5MB localStorage untuk banyak foto)
  ipcMain.handle('megger:draft-get', async () => {
    try {
      const f = draftFile();
      if (!fs.existsSync(f)) return { ok: true, state: null, path: f };
      const data = JSON.parse(fs.readFileSync(f, 'utf8'));
      const st = (data && data.state && typeof data.state === 'object') ? data.state : null;
      return { ok: true, state: st, path: f };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  ipcMain.handle('megger:draft-set', async (event, args) => {
    try {
      const st = (args && args.state && typeof args.state === 'object') ? args.state : null;
      if (!st) return { ok: false, error: 'State draft tidak valid.' };
      const f = draftFile();
      writeJsonAtomic(f, { updatedAt: new Date().toISOString(), state: st });
      return { ok: true, path: f };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  ipcMain.on('megger:draft-flush-sync', (event, args) => {
    try {
      const st = (args && args.state && typeof args.state === 'object') ? args.state : null;
      if (st) writeJsonAtomic(draftFile(), { updatedAt: new Date().toISOString(), state: st });
      event.returnValue = { ok: true };
    } catch (err) {
      event.returnValue = { ok: false, error: String((err && err.message) || err) };
    }
  });

  ipcMain.handle('megger:draft-delete', async () => {
    try {
      const f = draftFile();
      if (fs.existsSync(f)) fs.unlinkSync(f);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  // Pengaturan & kabel kustom di userData (tahan hapus cache browser)
  ipcMain.handle('megger:settings-get', async () => {
    try {
      const f = settingsFile();
      if (!fs.existsSync(f)) return { ok: true, settings: null, customCables: null, path: f };
      const data = JSON.parse(fs.readFileSync(f, 'utf8'));
      return {
        ok: true,
        settings: (data && data.settings && typeof data.settings === 'object') ? data.settings : null,
        customCables: (data && Array.isArray(data.customCables)) ? data.customCables : null,
        path: f
      };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  ipcMain.handle('megger:settings-set', async (event, args) => {
    try {
      const f = settingsFile();
      const payload = {
        updatedAt: new Date().toISOString(),
        settings: (args && args.settings && typeof args.settings === 'object') ? args.settings : {},
        customCables: (args && Array.isArray(args.customCables)) ? args.customCables : []
      };
      writeJsonAtomic(f, payload);
      return { ok: true, path: f };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  // Helper indeks arsip ringan (archive-index.json) agar daftar arsip tidak mem-parse base64 foto berulang kali
  const ARCHIVE_INDEX_NAME = 'archive-index.json';
  const isReservedArchiveFile = (f) => /^megger-registry-backup-/i.test(f) || f.toLowerCase() === ARCHIVE_INDEX_NAME;

  function buildArchiveMeta(f, full, dir, stat, parsed) {
    const st = parsed && parsed.state && typeof parsed.state === 'object' ? parsed.state : null;
    return {
      fileName: f,
      filePath: full,
      dir: dir,
      sizeBytes: stat.size,
      mtimeMs: stat.mtimeMs,
      archivedAt: (parsed && parsed.archivedAt) || stat.mtime.toISOString(),
      baFull: (parsed && parsed.baFull) || (st && st.baSeq ? `${st.baSeq}/BA-MEGGER/MEP/${st.baRoman || ''}/${st.baYear || ''}` : f),
      meggerFull: (parsed && parsed.meggerFull) || '',
      location: (parsed && parsed.location) || (st && st.location) || '',
      phaseType: (st && st.phaseType) || '',
      testVoltage: (st && st.testVoltage) || '',
      inspectorName: (st && st.inspectorName) || '',
      witnessName: (st && st.witnessName) || '',
      conclusionStatus: (st && st.conclusionStatus) || '',
      recordId: (st && st.recordId) || '',
      hasState: !!st
    };
  }

  function readArchiveIndexMap(dir) {
    const map = new Map();
    try {
      const idxFile = path.join(dir, ARCHIVE_INDEX_NAME);
      if (!fs.existsSync(idxFile)) return map;
      const data = JSON.parse(fs.readFileSync(idxFile, 'utf8'));
      const arr = Array.isArray(data && data.items) ? data.items : [];
      arr.forEach((it) => {
        if (it && it.fileName) map.set(String(it.fileName).toLowerCase(), it);
      });
    } catch (e) { /* abaikan indeks rusak, akan dibangun ulang */ }
    return map;
  }

  function writeArchiveIndexFiles(dir, items) {
    try {
      const sorted = items.slice().sort((a, b) => String(b.archivedAt || '').localeCompare(String(a.archivedAt || '')));
      writeJsonAtomic(path.join(dir, ARCHIVE_INDEX_NAME), {
        updatedAt: new Date().toISOString(),
        items: sorted
      });
      const txtLines = sorted.map((it) => JSON.stringify({
        archivedAt: it.archivedAt || '',
        baFull: it.baFull || '',
        meggerFull: it.meggerFull || '',
        location: it.location || '',
        fileName: it.fileName
      })).join('\n');
      fs.writeFileSync(path.join(dir, 'index.txt'), txtLines ? (txtLines + '\n') : '', 'utf8');
    } catch (e) { /* abaikan jika gagal tulis indeks */ }
  }

  // Arsip permanen: JSON per nomor + archive-index.json + index.txt (tidak bergantung browser).
  // Coba folder Documents dulu; bila ditolak (mis. folder tersinkronisasi
  // OneDrive bermasalah), otomatis fallback ke folder data aplikasi.
  ipcMain.handle('megger:archive-record', async (event, args) => {
    const payload = args && typeof args === 'object' ? args : {};
    const rawName = String(payload.fileName || 'laporan').replace(/[\\/:*?"<>|]/g, '-').trim() || 'laporan';
    const fileName = rawName + '.json';
    const errors = [];
    for (const dir of archiveRoots()) {
      try {
        fs.mkdirSync(dir, { recursive: true });
        const jsonPath = path.join(dir, fileName);
        writeJsonAtomic(jsonPath, payload);
        const stat = fs.statSync(jsonPath);
        const meta = buildArchiveMeta(fileName, jsonPath, dir, stat, payload);
        const idxMap = readArchiveIndexMap(dir);
        idxMap.set(fileName.toLowerCase(), meta);
        writeArchiveIndexFiles(dir, Array.from(idxMap.values()));
        return { ok: true, dir, jsonPath, indexPath: path.join(dir, 'index.txt'), fallback: dir !== archiveDir() };
      } catch (err) {
        errors.push(dir + ': ' + String((err && err.message) || err));
      }
    }
    return { ok: false, error: errors.join(' | ') || 'Gagal menulis arsip' };
  });

  function isInsideArchiveRoots(targetPath) {
    if (!targetPath) return false;
    const resolved = path.resolve(targetPath).toLowerCase();
    return archiveRoots().some((root) => {
      const r = path.resolve(root).toLowerCase();
      return resolved.startsWith(r + path.sep);
    });
  }

  ipcMain.handle('megger:archive-list', async () => {
    const items = [];
    const seenNames = new Set();
    for (const dir of archiveRoots()) {
      try {
        if (!fs.existsSync(dir)) continue;
        const files = fs.readdirSync(dir).filter((f) =>
          /\.json$/i.test(f) && !isReservedArchiveFile(f)
        );
        const cachedMap = readArchiveIndexMap(dir);
        const dirItems = [];
        const presentKeys = new Set();
        let dirty = false;

        for (const f of files) {
          const key = f.toLowerCase();
          presentKeys.add(key);
          const full = path.join(dir, f);
          try {
            const stat = fs.statSync(full);
            if (!stat.isFile()) continue;
            const cached = cachedMap.get(key);
            let meta = null;
            if (cached && cached.sizeBytes === stat.size && cached.mtimeMs === stat.mtimeMs) {
              meta = Object.assign({}, cached, { fileName: f, filePath: full, dir: dir });
            } else {
              const parsed = JSON.parse(fs.readFileSync(full, 'utf8'));
              if (!parsed || typeof parsed !== 'object') continue;
              meta = buildArchiveMeta(f, full, dir, stat, parsed);
              dirty = true;
            }
            dirItems.push(meta);
            if (!seenNames.has(key)) {
              seenNames.add(key);
              items.push(meta);
            }
          } catch (e) { /* lewati file JSON rusak */ }
        }

        if (!dirty && cachedMap.size !== presentKeys.size) dirty = true;
        if (dirty) writeArchiveIndexFiles(dir, dirItems);
      } catch (e) { /* lewati root yang tidak terbaca */ }
    }
    items.sort((a, b) => String(b.archivedAt || '').localeCompare(String(a.archivedAt || '')));
    return { ok: true, items, primaryDir: archiveDir() };
  });

  ipcMain.handle('megger:archive-load', async (event, args) => {
    try {
      const fileName = path.basename(String((args && args.fileName) || ''));
      if (!fileName || !/\.json$/i.test(fileName) || isReservedArchiveFile(fileName)) {
        return { ok: false, error: 'Nama file arsip tidak valid.' };
      }
      for (const dir of archiveRoots()) {
        const candidate = path.join(dir, fileName);
        if (fs.existsSync(candidate) && isInsideArchiveRoots(candidate)) {
          const parsed = JSON.parse(fs.readFileSync(candidate, 'utf8'));
          if (!parsed || !parsed.state) return { ok: false, error: 'File arsip tidak memuat state laporan lengkap.' };
          return { ok: true, fileName, filePath: candidate, record: parsed };
        }
      }
      return { ok: false, error: 'File arsip tidak ditemukan.' };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  ipcMain.handle('megger:archive-delete', async (event, args) => {
    try {
      const fileName = path.basename(String((args && args.fileName) || ''));
      if (!fileName || !/\.json$/i.test(fileName) || isReservedArchiveFile(fileName)) {
        return { ok: false, error: 'Nama file arsip tidak valid untuk dihapus.' };
      }
      let deleted = false;
      for (const dir of archiveRoots()) {
        const candidate = path.join(dir, fileName);
        if (fs.existsSync(candidate) && isInsideArchiveRoots(candidate)) {
          fs.unlinkSync(candidate);
          deleted = true;
        }
        const idxMap = readArchiveIndexMap(dir);
        if (idxMap.delete(fileName.toLowerCase())) {
          writeArchiveIndexFiles(dir, Array.from(idxMap.values()));
        }
      }
      return deleted ? { ok: true, fileName } : { ok: false, error: 'File arsip tidak ditemukan.' };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  ipcMain.handle('megger:project-save', async (event, args) => {
    try {
      const win = BrowserWindow.fromWebContents(event.sender) || mainWindowRef;
      const defName = String((args && args.defaultName) || 'Laporan_Megger.json').replace(/[\\/:*?"<>|]/g, '-');
      const save = await dialog.showSaveDialog(win, {
        title: 'Simpan File Proyek Megger (.json)',
        defaultPath: defName,
        filters: [{ name: 'Megger Project JSON', extensions: ['json'] }]
      });
      if (save.canceled || !save.filePath) return { ok: false, canceled: true };
      const payload = (args && args.data) ? args.data : {};
      fs.writeFileSync(save.filePath, JSON.stringify(payload, null, 2), 'utf8');
      return { ok: true, path: save.filePath };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  ipcMain.handle('megger:export-csv', async (event, args) => {
    try {
      const win = BrowserWindow.fromWebContents(event.sender) || mainWindowRef;
      const defName = String((args && args.defaultName) || 'Hasil_Megger.csv').replace(/[\\/:*?"<>|]/g, '-');
      const save = await dialog.showSaveDialog(win, {
        title: 'Export Tabel Hasil Megger (.csv)',
        defaultPath: defName,
        filters: [{ name: 'CSV (Excel)', extensions: ['csv'] }]
      });
      if (save.canceled || !save.filePath) return { ok: false, canceled: true };
      const csvText = String((args && args.content) || '');
      fs.writeFileSync(save.filePath, '\uFEFF' + csvText, 'utf8');
      return { ok: true, path: save.filePath };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  ipcMain.handle('megger:export-excel', async (event, args) => {
    try {
      const win = BrowserWindow.fromWebContents(event.sender) || mainWindowRef;
      const defName = String((args && args.defaultName) || 'Laporan_Megger.xlsx').replace(/[\\/:*?"<>|]/g, '-');
      const save = await dialog.showSaveDialog(win, {
        title: 'Export Laporan Excel Rapi (.xlsx)',
        defaultPath: defName,
        filters: [{ name: 'Excel Workbook (*.xlsx)', extensions: ['xlsx'] }]
      });
      if (save.canceled || !save.filePath) return { ok: false, canceled: true };
      const { buildExcelWorkbook } = require('./excel-exporter');
      const wb = await buildExcelWorkbook(args || {});
      await wb.xlsx.writeFile(save.filePath);
      return { ok: true, path: save.filePath };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  ipcMain.handle('megger:project-open', async (event) => {
    try {
      const win = BrowserWindow.fromWebContents(event.sender) || mainWindowRef;
      const res = await dialog.showOpenDialog(win, {
        title: 'Buka File Proyek Megger (.json)',
        buttonLabel: 'Buka Proyek',
        properties: ['openFile', 'dontAddToRecent'],
        filters: [{ name: 'Megger Project JSON', extensions: ['json'] }]
      });
      if (res.canceled || !res.filePaths || !res.filePaths.length) return { ok: false, canceled: true };
      const fp = res.filePaths[0];
      const parsed = JSON.parse(fs.readFileSync(fp, 'utf8').replace(/^\uFEFF/, ''));
      const state = (parsed && parsed.state && typeof parsed.state === 'object') ? parsed.state : parsed;
      if (!state || typeof state !== 'object' || (!state.phaseType && !state.baSeq && !state.meggerGroups3P)) {
        return { ok: false, error: 'Format file JSON bukan proyek MeggerReport Pro.' };
      }
      return { ok: true, path: fp, name: path.basename(fp), state };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  ipcMain.handle('megger:open-folder', async (event, args) => {
    try {
      const target = String((args && args.target) || 'archive');
      let dir = archiveDir();
      if (target === 'update') dir = updateDir();
      else if (target === 'userdata') dir = app.getPath('userData');
      else {
        try { fs.mkdirSync(dir, { recursive: true }); }
        catch (e) { dir = archiveDirFallback(); fs.mkdirSync(dir, { recursive: true }); }
      }
      fs.mkdirSync(dir, { recursive: true });
      const errMsg = await shell.openPath(dir);
      if (errMsg) return { ok: false, error: errMsg, dir };
      return { ok: true, dir };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  ipcMain.handle('megger:app-info', async () => {
    const live = getOtaLiveInfo();
    return {
      ok: true,
      version: getEffectiveVersion(),
      baseVersion: app.getVersion(),
      isPatched: !!live,
      archiveDir: archiveDir(),
      archiveFallbackDir: archiveDirFallback(),
      updateDir: updateDir(),
      updateUrl: getConfiguredUpdateUrl(),
      userDataDir: app.getPath('userData'),
      registryPath: registryFile()
    };
  });

  // ===== OTA Update Hybrid (Patch Cepat 2 Detik + Installer Penuh + URL Online / Folder Lokal) =====
  const crypto = require('crypto');
  const http = require('http');
  const https = require('https');
  const { spawn } = require('child_process');

  function updateDir() {
    const env = process.env.MEGGER_UPDATE_DIR;
    if (env && env.trim()) return env.trim();
    return path.join(app.getPath('userData'), 'MeggerUpdate');
  }

  function getDefaultOnlineUpdateUrl() {
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'));
      const r = pkg && pkg.otaRepo;
      if (r && r.owner && r.repo) {
        const br = r.branch || 'main';
        const p = (r.path || 'ota/latest.json').replace(/^\/+/, '');
        return ['https:/', 'raw.githubusercontent.com', r.owner, r.repo, br, p].join('/');
      }
    } catch (e) { /* abaikan */ }
    return '';
  }

  function getConfiguredUpdateUrl() {
    try {
      const f = settingsFile();
      if (fs.existsSync(f)) {
        const data = JSON.parse(fs.readFileSync(f, 'utf8'));
        const u = data && data.settings && data.settings.updateUrl;
        if (typeof u === 'string' && u.trim()) return u.trim();
      }
    } catch (e) { /* fallback ke default GitHub */ }
    return getDefaultOnlineUpdateUrl();
  }

  function sha256Buffer(buf) {
    const h = crypto.createHash('sha256');
    h.update(buf);
    return h.digest('hex').toLowerCase();
  }

  function sha256File(file) {
    return sha256Buffer(fs.readFileSync(file));
  }

  function fetchUrlBuffer(urlStr, redirectsLeft, timeoutMs) {
    return new Promise((resolve, reject) => {
      const left = typeof redirectsLeft === 'number' ? redirectsLeft : 5;
      const tMs = typeof timeoutMs === 'number' ? timeoutMs : 30000;
      let parsed;
      try { parsed = new URL(urlStr); } catch (e) { return reject(new Error('URL update tidak valid: ' + urlStr)); }
      const lib = parsed.protocol === 'https:' ? https : http;
      const req = lib.get(parsed, { headers: { 'User-Agent': 'MeggerReport-Pro-Updater', 'Cache-Control': 'no-cache', 'Pragma': 'no-cache' } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && left > 0) {
          res.resume();
          const nextUrl = new URL(res.headers.location, parsed).toString();
          return resolve(fetchUrlBuffer(nextUrl, left - 1, tMs));
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error('HTTP ' + res.statusCode + ' saat mengambil ' + urlStr));
        }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve(Buffer.concat(chunks)));
      });
      req.setTimeout(tMs, () => { req.destroy(new Error('Timeout mengambil update dari URL.')); });
      req.on('error', reject);
    });
  }

  function normalizeManifest(m, sourceInfo) {
    const version = String((m && m.version) || '').trim();
    const fileName = String((m && m.fileName) || '').trim();
    const rawType = String((m && m.type) || '').toLowerCase().trim();
    const type = rawType === 'patch' || /\.html?$/i.test(fileName) ? 'patch' : 'installer';
    const downloadUrl = String((m && m.downloadUrl) || '').trim();
    if (!version || (!fileName && !downloadUrl)) {
      return { ok: false, error: 'latest.json tidak lengkap (version/fileName).', dir: sourceInfo.dir, source: sourceInfo.source };
    }
    const safeFileName = fileName ? path.basename(fileName) : (type === 'patch' ? ('patch-v' + version + '.html') : ('MeggerReport-Setup-' + version + '.exe'));
    const resolvedDownloadUrl = downloadUrl || (sourceInfo.baseUrl ? new URL(safeFileName, sourceInfo.baseUrl).toString() : '');
    return {
      ok: true,
      source: sourceInfo.source,
      dir: sourceInfo.dir,
      type,
      version,
      fileName: safeFileName,
      localPath: sourceInfo.dir ? path.join(sourceInfo.dir, safeFileName) : '',
      downloadUrl: resolvedDownloadUrl,
      sha256: String((m && m.sha256) || '').toLowerCase().trim(),
      notes: String((m && m.notes) || ''),
      publishedAt: (m && m.publishedAt) || ''
    };
  }

  async function readManifest() {
    const url = getConfiguredUpdateUrl();
    const dir = updateDir();
    if (url && /^https?:\/\//i.test(url)) {
      try {
        const sep = url.includes('?') ? '&' : '?';
        const raw = await fetchUrlBuffer(url + sep + 't=' + Date.now(), 5, 20000);
        const m = JSON.parse(raw.toString('utf8').replace(/^\uFEFF/, ''));
        return normalizeManifest(m, { source: 'url', dir, baseUrl: url });
      } catch (err) {
        const localManifest = path.join(dir, 'latest.json');
        if (!fs.existsSync(localManifest)) {
          return { ok: false, error: 'Gagal cek URL update (' + (err.message || err) + ') dan tidak ada latest.json lokal.', dir, source: 'url' };
        }
      }
    }
    const manifestPath = path.join(dir, 'latest.json');
    if (!fs.existsSync(manifestPath)) {
      return { ok: false, error: 'Belum ada paket update di ' + dir + '. Jalankan publish-update.bat setelah ada perubahan.', dir, source: 'local' };
    }
    const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8').replace(/^\uFEFF/, ''));
    return normalizeManifest(m, { source: 'local', dir, baseUrl: '' });
  }

  ipcMain.handle('megger:update-check', async () => {
    try {
      const curVer = getEffectiveVersion();
      const m = await readManifest();
      if (!m.ok) return { ok: false, error: m.error, dir: m.dir, currentVersion: curVer, updateAvailable: false };
      const hasPayload = m.source === 'url' ? !!m.downloadUrl : (!!m.localPath && fs.existsSync(m.localPath));
      const available = compareVer(m.version, curVer) > 0 && hasPayload;
      return {
        ok: true,
        source: m.source,
        type: m.type,
        dir: m.dir,
        currentVersion: curVer,
        version: m.version,
        fileName: m.fileName,
        notes: m.notes,
        publishedAt: m.publishedAt,
        updateAvailable: available
      };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err), currentVersion: getEffectiveVersion(), updateAvailable: false };
    }
  });

  let otaInstallStarted = false;
  ipcMain.handle('megger:update-install', async () => {
    try {
      if (otaInstallStarted) return { ok: false, error: 'Proses update sudah berjalan.' };
      const curVer = getEffectiveVersion();
      const m = await readManifest();
      if (!m.ok) return { ok: false, error: m.error };
      if (compareVer(m.version, curVer) <= 0) {
        return { ok: false, error: 'Versi update (' + m.version + ') tidak lebih baru dari aplikasi saat ini (v' + curVer + ').' };
      }

      // MODE 1: HOT-PATCH RINGAN (HTML UI) -> Restart otomatis dalam ~2 detik
      if (m.type === 'patch') {
        let payloadBuf;
        if (m.source === 'url' && m.downloadUrl) {
          payloadBuf = await fetchUrlBuffer(m.downloadUrl);
        } else {
          if (!m.localPath || !fs.existsSync(m.localPath)) return { ok: false, error: 'File patch tidak ditemukan: ' + m.localPath };
          payloadBuf = fs.readFileSync(m.localPath);
        }
        if (m.sha256) {
          const actual = sha256Buffer(payloadBuf);
          if (actual !== m.sha256) return { ok: false, error: 'Checksum patch tidak cocok (file rusak/berubah). Update dibatalkan.' };
        }
        otaInstallStarted = true;
        const liveDir = otaLiveDir();
        fs.mkdirSync(liveDir, { recursive: true });
        const tmpHtml = path.join(liveDir, 'index.html.tmp-' + Date.now());
        const targetHtml = path.join(liveDir, 'index.html');
        fs.writeFileSync(tmpHtml, payloadBuf);
        fs.renameSync(tmpHtml, targetHtml);
        writeJsonAtomic(path.join(liveDir, 'ota-meta.json'), {
          version: m.version,
          notes: m.notes,
          publishedAt: m.publishedAt,
          installedAt: new Date().toISOString(),
          sha256: m.sha256 || sha256Buffer(payloadBuf)
        });
        setTimeout(() => {
          try {
            app.relaunch();
            app.exit(0);
          } catch (e) { app.quit(); }
        }, 450);
        return { ok: true, mode: 'patch', version: m.version };
      }

      // MODE 2: INSTALLER PENUH (.exe)
      let installer = m.localPath;
      if (m.source === 'url' && m.downloadUrl) {
        const dlBuf = await fetchUrlBuffer(m.downloadUrl, 5, 120000);
        fs.mkdirSync(updateDir(), { recursive: true });
        installer = path.join(updateDir(), m.fileName);
        fs.writeFileSync(installer, dlBuf);
      }
      if (!installer || !fs.existsSync(installer)) return { ok: false, error: 'File installer tidak ditemukan: ' + installer };
      if (m.sha256) {
        const actual = sha256File(installer);
        if (actual !== m.sha256) return { ok: false, error: 'Checksum installer tidak cocok (file rusak/berubah). Update dibatalkan.' };
      }
      const fileVer = path.basename(installer).match(/(\d+\.\d+\.\d+)/);
      if (fileVer && compareVer(fileVer[1], m.version) !== 0) {
        return { ok: false, error: 'File installer di latest.json tidak sesuai versi: ' + path.basename(installer) + ' untuk v' + m.version + '. Publish ulang OTA-nya.' };
      }
      otaInstallStarted = true;
      const escPs = (s) => String(s || '').replace(/'/g, "''");
      const exePath = process.execPath;
      const appPid = process.pid;
      const tmpPs1 = path.join(app.getPath('temp'), 'megger-ota-' + Date.now() + '.ps1');
      const psLines = [
        '$ErrorActionPreference = "SilentlyContinue"',
        '$appPid = ' + appPid,
        'for ($i = 0; $i -lt 30; $i++) {',
        '  if (-not (Get-Process -Id $appPid -ErrorAction SilentlyContinue)) { break }',
        '  Start-Sleep -Milliseconds 700',
        '}',
        'Start-Sleep -Milliseconds 800',
        "$installer = '" + escPs(installer) + "'",
        "$exePath = '" + escPs(exePath) + "'",
        'if (Test-Path -LiteralPath $installer) {',
        '  Start-Process -FilePath $installer -ArgumentList "/S" -Wait -WindowStyle Hidden',
        '}',
        'Start-Sleep -Milliseconds 1200',
        'if (Test-Path -LiteralPath $exePath) {',
        '  Start-Process -FilePath $exePath',
        '}',
        'Remove-Item -LiteralPath $MyInvocation.MyCommand.Path -Force -ErrorAction SilentlyContinue',
        'exit 0'
      ];
      fs.writeFileSync(tmpPs1, psLines.join('\r\n'), 'utf8');
      const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-ExecutionPolicy', 'Bypass', '-File', tmpPs1], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true
      });
      if (child && typeof child.unref === 'function') child.unref();
      child.on('error', () => {});
      setTimeout(() => { try { app.quit(); } catch (e) { /* abaikan */ } }, 400);
      return { ok: true, mode: 'installer', version: m.version, installerPath: installer };
    } catch (err) {
      otaInstallStarted = false;
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});