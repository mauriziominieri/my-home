import { GroceryMeatFishState, HomeArticleRecord } from '../types/home';
import { GroceryShoppingListCloudState } from './carGroceryStore';

const SPESA_OFFLINE_DB_NAME = 'myhome_spesa_offline_v1';
const SPESA_OFFLINE_DB_VERSION = 1;
const SPESA_OFFLINE_STORE_NAME = 'spesa_state';
const SPESA_ARTICLES_KEY = 'catalog_articles';
const SPESA_LIST_KEY = 'shopping_list';
const SPESA_MEAT_FISH_KEY = 'meat_fish_state';
const SPESA_OWNER_UID_KEY = 'owner_uid';

export interface SpesaOfflineSnapshot {
  articles: HomeArticleRecord[];
  shoppingList: GroceryShoppingListCloudState | null;
  meatFishState: GroceryMeatFishState | null;
  ownerUid: string | null;
}

function openSpesaOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(SPESA_OFFLINE_DB_NAME, SPESA_OFFLINE_DB_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(SPESA_OFFLINE_STORE_NAME)) {
          database.createObjectStore(SPESA_OFFLINE_STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGetValue<T>(key: string): Promise<T | null> {
  const database = await openSpesaOfflineDb();
  if (!database) return null;
  return new Promise((resolve) => {
    try {
      const tx = database.transaction(SPESA_OFFLINE_STORE_NAME, 'readonly');
      const store = tx.objectStore(SPESA_OFFLINE_STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => resolve(null);
      tx.oncomplete = () => database.close();
      tx.onerror = () => database.close();
      tx.onabort = () => database.close();
    } catch {
      database.close();
      resolve(null);
    }
  });
}

async function idbPutValue(key: string, value: unknown): Promise<void> {
  const database = await openSpesaOfflineDb();
  if (!database) return;
  return new Promise((resolve) => {
    try {
      const tx = database.transaction(SPESA_OFFLINE_STORE_NAME, 'readwrite');
      const store = tx.objectStore(SPESA_OFFLINE_STORE_NAME);
      if (value === null || value === undefined) {
        store.delete(key);
      } else {
        store.put(value, key);
      }
      tx.oncomplete = () => {
        database.close();
        resolve();
      };
      tx.onerror = () => {
        database.close();
        resolve();
      };
      tx.onabort = () => {
        database.close();
        resolve();
      };
    } catch {
      database.close();
      resolve();
    }
  });
}

export async function readSpesaOfflineSnapshotFromIdb(): Promise<SpesaOfflineSnapshot> {
  const [rawArticles, rawList, rawMeatFish, rawOwnerUid] = await Promise.all([
    idbGetValue<HomeArticleRecord[]>(SPESA_ARTICLES_KEY),
    idbGetValue<GroceryShoppingListCloudState>(SPESA_LIST_KEY),
    idbGetValue<GroceryMeatFishState>(SPESA_MEAT_FISH_KEY),
    idbGetValue<string>(SPESA_OWNER_UID_KEY),
  ]);

  const articles = Array.isArray(rawArticles) ? rawArticles : [];
  const shoppingList =
    rawList &&
    typeof rawList === 'object' &&
    Array.isArray(rawList.ids) &&
    Array.isArray(rawList.quickItems)
      ? rawList
      : null;
  const meatFishState =
    rawMeatFish &&
    typeof rawMeatFish === 'object' &&
    Array.isArray(rawMeatFish.butcherItems)
      ? rawMeatFish
      : null;
  const ownerUid = typeof rawOwnerUid === 'string' && rawOwnerUid.trim() ? rawOwnerUid.trim() : null;

  return { articles, shoppingList, meatFishState, ownerUid };
}

export function writeSpesaArticlesToIdb(articles: HomeArticleRecord[]): void {
  void idbPutValue(SPESA_ARTICLES_KEY, articles);
}

export function writeSpesaShoppingListToIdb(
  shoppingList: GroceryShoppingListCloudState | null
): void {
  void idbPutValue(SPESA_LIST_KEY, shoppingList);
}

export function writeSpesaMeatFishToIdb(
  meatFishState: GroceryMeatFishState | null
): void {
  void idbPutValue(SPESA_MEAT_FISH_KEY, meatFishState);
}

export function writeSpesaOwnerUidToIdb(ownerUid: string | null): void {
  void idbPutValue(SPESA_OWNER_UID_KEY, ownerUid && ownerUid.trim() ? ownerUid.trim() : null);
}
