import type { Result } from '@zyphrate/speedtest-sdk';
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('zyphrate', 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore('results', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function transaction<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('results', mode);
      const request = action(tx.objectStore('results'));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () =>
        reject(
          tx.error ?? new Error('Browser storage transaction interrupted.'),
        );
    });
  } finally {
    db.close();
  }
}
export const saveResult = (result: Result) =>
  transaction('readwrite', (store) => store.put(result));
export const clearResults = () =>
  transaction('readwrite', (store) => store.clear());
export const getResult = (id: string) =>
  transaction<Result | undefined>('readonly', (store) => store.get(id));
export const listResults = async () =>
  (await transaction<Result[]>('readonly', (store) => store.getAll())).sort(
    (a, b) => b.timestamp.localeCompare(a.timestamp),
  );
export function downloadFile(data: BlobPart, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
