// Small key-value store on IndexedDB. Unlike localStorage it can hold photo files.

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("ecom-automation", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("kv");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

let database: Promise<IDBDatabase> | undefined;

async function store(mode: IDBTransactionMode) {
  database ??= open();
  try {
    return (await database).transaction("kv", mode);
  } catch (error) {
    database = undefined;
    throw error;
  }
}

export async function load<T>(key: string): Promise<T | undefined> {
  const request = (await store("readonly")).objectStore("kv").get(key);
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function save(key: string, value: unknown): Promise<void> {
  const transaction = await store("readwrite");
  transaction.objectStore("kv").put(value, key);
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });
}
