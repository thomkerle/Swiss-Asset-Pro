/**
 * @file ProjectStorageEngine.js
 * @description Lokale Speicher-, Basisverzeichnis- & automatische Backup-Engine für FinBundle PRO (RC15).
 * - Persistiert das gewählte Basisverzeichnis (FileSystemDirectoryHandle) und den letzten FileHandle in IndexedDB.
 * - Erstellt vor jedem Überschreiben automatisch ein zeitgestempeltes Backup im Unterordner `backups/`
 *   (inkl. automatischer Rotation nach `maxBackupCount`) sowie eine lokale Sicherheitskopie im IndexedDB-Backup-Archiv.
 * - Fällt sauber auf das Standardverzeichnis / den Datei-Dialog zurück, falls das Basisverzeichnis nicht mehr erreichbar ist.
 * 100 % lokal, keine Cloud-Übertragung, null externe Abhängigkeiten.
 */

const DB_NAME = 'FinBundleStorageHandles_v1';
const DB_VERSION = 1;
const STORE_HANDLES = 'handles';
const STORE_BACKUPS = 'backups';
const KEY_BASE_DIR = 'baseDirHandle';
const KEY_LAST_FILE = 'lastFileHandle';
const LS_LAST_FILENAME = 'finbundle_last_project_filename';
const LS_BASE_DIR_NAME = 'finbundle_base_dir_name';

const isAndroidDevice = () => {
  try {
    if (typeof window === 'undefined') return false;
    const ua = navigator.userAgent || navigator.vendor || window.opera || '';
    const capAndroid = window.Capacitor && typeof window.Capacitor.getPlatform === 'function' && window.Capacitor.getPlatform() === 'android';
    const urlForce = new URLSearchParams(window.location.search).get('android') === 'true';
    return /android/i.test(ua) || Boolean(capAndroid) || urlForce;
  } catch (e) {
    return false;
  }
};

const supportsDirectoryPicker = () => (
  typeof window !== 'undefined' &&
  typeof window.showDirectoryPicker === 'function' &&
  !isAndroidDevice()
);

const supportsFilePicker = () => (
  typeof window !== 'undefined' &&
  typeof window.showSaveFilePicker === 'function' &&
  !isAndroidDevice()
);

const supportsOpenFilePicker = () => (
  typeof window !== 'undefined' &&
  typeof window.showOpenFilePicker === 'function' &&
  !isAndroidDevice()
);

const openStorageDb = () => new Promise((resolve) => {
  if (typeof indexedDB === 'undefined') { resolve(null); return; }
  try {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_HANDLES)) {
        db.createObjectStore(STORE_HANDLES);
      }
      if (!db.objectStoreNames.contains(STORE_BACKUPS)) {
        db.createObjectStore(STORE_BACKUPS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  } catch (e) {
    resolve(null);
  }
});

const getHandleFromDb = async (key) => {
  const db = await openStorageDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_HANDLES, 'readonly');
      const req = tx.objectStore(STORE_HANDLES).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch (e) {
      resolve(null);
    }
  });
};

const putHandleInDb = async (key, handle) => {
  const db = await openStorageDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_HANDLES, 'readwrite');
      if (handle) {
        tx.objectStore(STORE_HANDLES).put(handle, key);
      } else {
        tx.objectStore(STORE_HANDLES).delete(key);
      }
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch (e) {
      resolve(false);
    }
  });
};

const getSavedBaseDirHandle = () => getHandleFromDb(KEY_BASE_DIR);
const saveBaseDirHandle = async (handle) => {
  const ok = await putHandleInDb(KEY_BASE_DIR, handle);
  try {
    if (handle && handle.name) localStorage.setItem(LS_BASE_DIR_NAME, handle.name);
    else localStorage.removeItem(LS_BASE_DIR_NAME);
  } catch (e) {}
  return ok;
};
const clearBaseDirHandle = () => saveBaseDirHandle(null);

const getSavedLastFileHandle = () => getHandleFromDb(KEY_LAST_FILE);
const saveLastFileHandle = async (handle) => {
  const ok = await putHandleInDb(KEY_LAST_FILE, handle);
  try {
    if (handle && handle.name) localStorage.setItem(LS_LAST_FILENAME, handle.name);
  } catch (e) {}
  return ok;
};
const clearLastFileHandle = () => putHandleInDb(KEY_LAST_FILE, null);

const getRememberedFileName = () => {
  try { return localStorage.getItem(LS_LAST_FILENAME) || ''; } catch (e) { return ''; }
};
const setRememberedFileName = (name) => {
  try {
    const clean = String(name || '').trim();
    if (clean) localStorage.setItem(LS_LAST_FILENAME, clean);
  } catch (e) {}
};

const sanitizeFileName = (rawName, isZip) => {
  const ext = isZip ? '.zip' : '.json';
  let base = String(rawName || '').trim();
  if (!base) base = 'FinBundle_Projekt';
  base = base.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').trim();
  base = base.replace(/\.(json|zip)$/i, '').trim() || 'FinBundle_Projekt';
  return `${base}${ext}`;
};

const pad2 = (n) => String(n).padStart(2, '0');

const buildBackupFileName = (originalFileName, dateObj = new Date()) => {
  const clean = String(originalFileName || 'FinBundle_Projekt.json').trim();
  const dotIdx = clean.lastIndexOf('.');
  const stem = dotIdx > 0 ? clean.slice(0, dotIdx) : clean;
  const ext = dotIdx > 0 ? clean.slice(dotIdx) : '.json';
  const d = dateObj instanceof Date ? dateObj : new Date();
  const stamp = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}_${pad2(d.getHours())}-${pad2(d.getMinutes())}-${pad2(d.getSeconds())}`;
  return `${stem}_backup_${stamp}${ext}`;
};

const verifyHandlePermission = async (handle, mode = 'readwrite', allowRequest = true) => {
  if (!handle) return false;
  try {
    const opts = { mode };
    if (typeof handle.queryPermission === 'function') {
      const state = await handle.queryPermission(opts);
      if (state === 'granted') return true;
    }
    if (allowRequest && typeof handle.requestPermission === 'function') {
      const reqState = await handle.requestPermission(opts);
      return reqState === 'granted';
    }
    return false;
  } catch (e) {
    return false;
  }
};

// Prüft, ob das Basisverzeichnis physisch noch existiert & schreibbar ist (z.B. nicht verschoben/gelöscht/abgeklemmt)
const verifyDirectoryAccessible = async (dirHandle, allowRequest = true) => {
  if (!dirHandle) return { ok: false, reason: 'missing' };
  const permitted = await verifyHandlePermission(dirHandle, 'readwrite', allowRequest);
  if (!permitted) return { ok: false, reason: 'permission_denied' };
  try {
    // Versuche einen Lese-Iterator über das Verzeichnis -> schlägt mit NotFoundError fehl, falls Ordner gelöscht wurde!
    if (typeof dirHandle.entries === 'function') {
      const iter = dirHandle.entries();
      await iter.next();
    }
    return { ok: true, name: dirHandle.name || '' };
  } catch (err) {
    return { ok: false, reason: err?.name || 'not_found', error: err };
  }
};

const pickBaseDirectory = async () => {
  if (!supportsDirectoryPicker()) {
    return { ok: false, unsupported: true };
  }
  try {
    const prev = await getSavedBaseDirHandle();
    const opts = { id: 'finbundle-base-dir', mode: 'readwrite' };
    if (prev) opts.startIn = prev;
    else opts.startIn = 'documents';

    const dirHandle = await window.showDirectoryPicker(opts);
    if (!dirHandle) return { ok: false, aborted: true };
    const granted = await verifyHandlePermission(dirHandle, 'readwrite', true);
    if (!granted) return { ok: false, reason: 'permission_denied' };
    await saveBaseDirHandle(dirHandle);
    return { ok: true, handle: dirHandle, name: dirHandle.name || '' };
  } catch (err) {
    if (err && err.name === 'AbortError') return { ok: false, aborted: true };
    return { ok: false, error: err };
  }
};

// Erzeugt ein physisches Backup einer bestehenden Datei im Unterordner `backups/` des Basisverzeichnisses
const writeBackupInDirectory = async (dirHandle, targetFileName, maxBackups = 10) => {
  if (!dirHandle || !targetFileName) return { created: false, reason: 'invalid_args' };
  try {
    let existingFileHandle = null;
    try {
      existingFileHandle = await dirHandle.getFileHandle(targetFileName, { create: false });
    } catch (notFoundErr) {
      // Datei existiert noch nicht -> kein altes Backup nötig
      return { created: false, reason: 'no_existing_file' };
    }

    const existingFile = await existingFileHandle.getFile();
    if (!existingFile || existingFile.size === 0) {
      return { created: false, reason: 'empty_existing_file' };
    }

    const oldBytes = await existingFile.arrayBuffer();
    const backupDir = await dirHandle.getDirectoryHandle('backups', { create: true });
    const backupName = buildBackupFileName(targetFileName);
    const backupFileHandle = await backupDir.getFileHandle(backupName, { create: true });
    const writable = await backupFileHandle.createWritable();
    await writable.write(oldBytes);
    await writable.close();

    // Backup-Rotation: Älteste Backups dieser Projektdatei über `maxBackups` hinaus sauber bereinigen
    const cap = Math.max(1, Math.min(100, Number(maxBackups) || 10));
    try {
      const dotIdx = targetFileName.lastIndexOf('.');
      const stemPrefix = `${dotIdx > 0 ? targetFileName.slice(0, dotIdx) : targetFileName}_backup_`;
      const extSuffix = dotIdx > 0 ? targetFileName.slice(dotIdx).toLowerCase() : '';
      const matchingNames = [];
      for await (const [entryName, entryHandle] of backupDir.entries()) {
        if (entryHandle.kind === 'file' && entryName.startsWith(stemPrefix) && entryName.toLowerCase().endsWith(extSuffix)) {
          matchingNames.push(entryName);
        }
      }
      matchingNames.sort(); // ISO-Timestamp YYYY-MM-DD_HH-MM-SS sortiert chronologisch!
      while (matchingNames.length > cap) {
        const oldest = matchingNames.shift();
        try { await backupDir.removeEntry(oldest); } catch (e) {}
      }
    } catch (pruneErr) {
      console.warn('[ProjectStorageEngine] Backup-Rotation Warnung:', pruneErr);
    }

    return {
      created: true,
      backupName,
      folder: `${dirHandle.name}/backups`,
      size: oldBytes.byteLength
    };
  } catch (err) {
    console.warn('[ProjectStorageEngine] Physisches Backup fehlgeschlagen:', err);
    return { created: false, reason: 'write_failed', error: err };
  }
};

// Schreibt das Projekt direkt ins Basisverzeichnis (mit vorherigem Backup falls aktiviert)
const writeProjectToBaseDirectory = async (dirHandle, fileName, content, options = {}) => {
  const autoBackup = options.autoBackup !== false;
  const maxBackups = Math.max(1, Math.min(100, Number(options.maxBackups) || 10));

  const check = await verifyDirectoryAccessible(dirHandle, true);
  if (!check.ok) {
    return { ok: false, fallbackNeeded: true, reason: check.reason, error: check.error };
  }

  try {
    let backupInfo = { created: false };
    if (autoBackup) {
      backupInfo = await writeBackupInDirectory(dirHandle, fileName, maxBackups);
    }

    const fileHandle = await dirHandle.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(content);
    await writable.close();

    await saveLastFileHandle(fileHandle);
    setRememberedFileName(fileName);

    return {
      ok: true,
      fileHandle,
      fileName,
      dirName: dirHandle.name || '',
      backupInfo
    };
  } catch (err) {
    console.warn('[ProjectStorageEngine] Schreiben ins Basisverzeichnis fehlgeschlagen:', err);
    return { ok: false, fallbackNeeded: true, reason: err?.name || 'write_error', error: err };
  }
};

// Lokales IndexedDB-Backup-Archiv (funktioniert auf allen Plattformen: Web, Desktop, Android)
const listLocalBackups = async () => {
  const db = await openStorageDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_BACKUPS, 'readonly');
      const req = tx.objectStore(STORE_BACKUPS).getAll();
      req.onsuccess = () => {
        const list = Array.isArray(req.result) ? req.result : [];
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        resolve(list.map(item => ({
          id: item.id,
          fileName: item.fileName,
          backupName: item.backupName,
          createdAt: item.createdAt,
          isZip: Boolean(item.isZip),
          size: Number(item.size || 0),
          source: item.source || 'pre-save'
        })));
      };
      req.onerror = () => resolve([]);
    } catch (e) {
      resolve([]);
    }
  });
};

const getLocalBackupById = async (id) => {
  const db = await openStorageDb();
  if (!db || !id) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_BACKUPS, 'readonly');
      const req = tx.objectStore(STORE_BACKUPS).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch (e) {
      resolve(null);
    }
  });
};

const deleteLocalBackup = async (id) => {
  const db = await openStorageDb();
  if (!db || !id) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_BACKUPS, 'readwrite');
      tx.objectStore(STORE_BACKUPS).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch (e) {
      resolve(false);
    }
  });
};

const clearLocalBackups = async () => {
  const db = await openStorageDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_BACKUPS, 'readwrite');
      tx.objectStore(STORE_BACKUPS).clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch (e) {
      resolve(false);
    }
  });
};

const saveLocalIndexedDbBackup = async ({ fileName, content, isZip = false, maxBackups = 10, source = 'pre-save' }) => {
  if (!content) return null;
  const db = await openStorageDb();
  if (!db) return null;
  const now = Date.now();
  const safeName = sanitizeFileName(fileName || 'FinBundle_Projekt', isZip);
  const backupName = buildBackupFileName(safeName, new Date(now));

  let payload = content;
  let byteSize = 0;
  if (content instanceof ArrayBuffer) {
    payload = new Uint8Array(content);
    byteSize = payload.byteLength;
  } else if (content instanceof Uint8Array) {
    byteSize = content.byteLength;
  } else {
    payload = String(content);
    byteSize = new Blob([payload]).size;
  }
  if (byteSize === 0) return null;

  const rec = {
    id: `bak_${now}_${Math.random().toString(36).slice(2, 7)}`,
    fileName: safeName,
    backupName,
    createdAt: now,
    isZip: Boolean(isZip),
    size: byteSize,
    source,
    content: payload
  };

  const saved = await new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_BACKUPS, 'readwrite');
      tx.objectStore(STORE_BACKUPS).put(rec);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch (e) {
      resolve(false);
    }
  });
  if (!saved) return null;

  // Rotation auf maxBackups begrenzen
  const cap = Math.max(1, Math.min(50, Number(maxBackups) || 10));
  try {
    const all = await listLocalBackups();
    if (all.length > cap) {
      const toRemove = all.slice(cap);
      for (let i = 0; i < toRemove.length; i++) {
        await deleteLocalBackup(toRemove[i].id);
      }
    }
  } catch (e) {}

  return rec;
};

const downloadLocalBackup = async (id) => {
  const rec = await getLocalBackupById(id);
  if (!rec || !rec.content) return false;
  const mime = rec.isZip ? 'application/zip' : 'application/json';
  const blob = new Blob([rec.content], { type: mime });
  const targetName = rec.backupName || rec.fileName || `FinBundle_Backup.${rec.isZip ? 'zip' : 'json'}`;
  if (typeof window !== 'undefined' && typeof window.finbundleSaveOrShare === 'function') {
    await window.finbundleSaveOrShare(blob, targetName, mime);
    return true;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = targetName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
};

const ProjectStorageEngine = {
  supportsDirectoryPicker,
  supportsFilePicker,
  supportsOpenFilePicker,
  getSavedBaseDirHandle,
  saveBaseDirHandle,
  clearBaseDirHandle,
  getSavedLastFileHandle,
  saveLastFileHandle,
  clearLastFileHandle,
  getRememberedFileName,
  setRememberedFileName,
  sanitizeFileName,
  buildBackupFileName,
  verifyHandlePermission,
  verifyDirectoryAccessible,
  pickBaseDirectory,
  writeBackupInDirectory,
  writeProjectToBaseDirectory,
  listLocalBackups,
  getLocalBackupById,
  deleteLocalBackup,
  clearLocalBackups,
  saveLocalIndexedDbBackup,
  downloadLocalBackup
};

if (typeof window !== 'undefined') {
  window.FinBundleStorage = ProjectStorageEngine;
}

module.exports = ProjectStorageEngine;
