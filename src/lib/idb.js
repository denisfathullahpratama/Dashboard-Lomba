// ============================================================================
// LAYER PENYIMPANAN BINARY BESAR (INDEXEDDB: MarkasLomba_LargeFiles_DB)
// Menyimpan Blob/File hingga 50 MB per file tanpa menabrak batas 1 MB Firestore
// ============================================================================
const IDB_NAME = 'MarkasLomba_LargeFiles_DB';
const IDB_VERSION = 1;
const IDB_STORE = 'files';

function openLargeFilesDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_NAME, IDB_VERSION);
    request.onupgradeneeded = (event) => {
      const database = event.target.result;
      if (!database.objectStoreNames.contains(IDB_STORE)) {
        database.createObjectStore(IDB_STORE, { keyPath: 'fileId' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveLargeFileToIDB(fileId, fileOrBlob, metadata = {}) {
  const database = await openLargeFilesDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    store.put({
      fileId,
      blob: fileOrBlob,
      fileName: metadata.fileName || fileOrBlob.name || 'file',
      mimeType: metadata.mimeType || fileOrBlob.type || 'application/octet-stream',
      sizeBytes: fileOrBlob.size,
      savedAt: new Date().toISOString()
    });
    tx.oncomplete = () => resolve(fileId);
    tx.onerror = () => reject(tx.error);
  });
}

export async function getLargeFileFromIDB(fileId) {
  if (!fileId) return null;
  const database = await openLargeFilesDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(IDB_STORE, 'readonly');
    const store = tx.objectStore(IDB_STORE);
    const req = store.get(fileId);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteLargeFileFromIDB(fileId) {
  if (!fileId) return;
  const database = await openLargeFilesDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    store.delete(fileId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
