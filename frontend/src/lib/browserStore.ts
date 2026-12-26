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

export async function loadAll<T>(prefix: string): Promise<{ key: string; value: T }[]> {
  const objects = (await store("readonly")).objectStore("kv");
  const range = IDBKeyRange.bound(prefix, `${prefix}\uffff`);
  const keys = objects.getAllKeys(range);
  const values = objects.getAll(range);
  return new Promise((resolve, reject) => {
    values.onsuccess = () => resolve(values.result.map((value, i) => ({ key: String(keys.result[i]), value })));
    values.onerror = () => reject(values.error);
  });
}

export async function remove(...keys: string[]): Promise<void> {
  const transaction = await store("readwrite");
  keys.forEach((key) => transaction.objectStore("kv").delete(key));
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });
}
