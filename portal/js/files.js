/* Smart Up portal — file storage for uploads (IndexedDB; stays on this device in the demo). */
const DB = "smartup-files", STORE = "files";
let dbp;
function open() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
export async function putFile(id, file) {
  const db = await open();
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put({ blob: file, name: file.name, type: file.type, size: file.size }, id);
    tx.oncomplete = () => res(id); tx.onerror = () => rej(tx.error);
  });
}
export async function getFile(id) {
  const db = await open();
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, "readonly");
    const r = tx.objectStore(STORE).get(id);
    r.onsuccess = () => res(r.result || null); r.onerror = () => rej(r.error);
  });
}
export async function deleteFile(id) {
  const db = await open();
  return new Promise(res => { const tx = db.transaction(STORE, "readwrite"); tx.objectStore(STORE).delete(id); tx.oncomplete = tx.onerror = () => res(); });
}
export async function clearFiles() {
  const db = await open();
  return new Promise(res => { const tx = db.transaction(STORE, "readwrite"); tx.objectStore(STORE).clear(); tx.oncomplete = () => res(); });
}
export const MAX_UPLOAD = 15 * 1024 * 1024; // 15 MB
export const ACCEPT = "application/pdf,image/png,image/jpeg,image/webp";
