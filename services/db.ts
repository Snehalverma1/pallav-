
import { HistoryItem, Transaction } from '../types';

const DB_NAME = 'GenAvatarDB';
const HISTORY_STORE = 'generations';
const TX_STORE = 'transactions';
const DB_VERSION = 2; // Incremented version

export const initDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      
      if (!db.objectStoreNames.contains(HISTORY_STORE)) {
        db.createObjectStore(HISTORY_STORE, { keyPath: 'id' });
      }
      
      if (!db.objectStoreNames.contains(TX_STORE)) {
        const txStore = db.createObjectStore(TX_STORE, { keyPath: 'id' });
        txStore.createIndex('userId', 'userId', { unique: false });
      }
    };
  });
};

export const saveGeneration = async (item: HistoryItem): Promise<void> => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([HISTORY_STORE], 'readwrite');
    const store = transaction.objectStore(HISTORY_STORE);
    const request = store.put(item);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};

export const getHistory = async (userId: string): Promise<HistoryItem[]> => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([HISTORY_STORE], 'readonly');
    const store = transaction.objectStore(HISTORY_STORE);
    const request = store.getAll();

    request.onsuccess = () => {
      const allResults = request.result as HistoryItem[];
      const userResults = allResults.filter(item => item.userId === userId);
      userResults.sort((a, b) => b.timestamp - a.timestamp);
      resolve(userResults);
    };
    request.onerror = () => reject(request.error);
  });
};

export const deleteGeneration = async (id: string): Promise<void> => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([HISTORY_STORE], 'readwrite');
    const store = transaction.objectStore(HISTORY_STORE);
    const request = store.delete(id);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};

// --- Transaction Methods ---

export const saveTransaction = async (tx: Transaction): Promise<void> => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([TX_STORE], 'readwrite');
    const store = transaction.objectStore(TX_STORE);
    const request = store.put(tx);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};

export const getTransactions = async (userId: string): Promise<Transaction[]> => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([TX_STORE], 'readonly');
    const store = transaction.objectStore(TX_STORE);
    // Using index would be more efficient in a real large app, but getAll + filter is fine for demo
    const request = store.getAll();

    request.onsuccess = () => {
      const allResults = request.result as Transaction[];
      const userResults = allResults.filter(item => item.userId === userId);
      userResults.sort((a, b) => b.timestamp - a.timestamp);
      resolve(userResults);
    };
    request.onerror = () => reject(request.error);
  });
};
