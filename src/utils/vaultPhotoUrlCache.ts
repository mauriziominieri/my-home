import {
  getLocalVaultFilesBatch,
  getVaultFile,
  listVaultFileMetadata,
  sanitizeVaultFileKey,
  VaultFileMeta,
} from './documentVault';

const MAX_CACHED_PHOTO_URLS = 260;
const photoObjectUrlCache = new Map<string, string>();
const inFlightPhotoLoads = new Map<string, Promise<string | null>>();

function makeCacheId(key: string, ownerUid?: string | null): string {
  return `${(ownerUid || 'anon').trim() || 'anon'}:${sanitizeVaultFileKey(key)}`;
}

function setLruCacheUrl(cacheId: string, objectUrl: string): void {
  const existing = photoObjectUrlCache.get(cacheId);
  if (existing) {
    if (existing === objectUrl) {
      photoObjectUrlCache.delete(cacheId);
      photoObjectUrlCache.set(cacheId, objectUrl);
      return;
    }
    photoObjectUrlCache.delete(cacheId);
    URL.revokeObjectURL(existing);
  }
  photoObjectUrlCache.set(cacheId, objectUrl);
  while (photoObjectUrlCache.size > MAX_CACHED_PHOTO_URLS) {
    const oldest = photoObjectUrlCache.keys().next();
    if (oldest.done) break;
    const oldUrl = photoObjectUrlCache.get(oldest.value);
    photoObjectUrlCache.delete(oldest.value);
    if (oldUrl) {
      URL.revokeObjectURL(oldUrl);
    }
  }
}

export function getCachedVaultPhotoMap(
  keys: string[],
  ownerUid?: string | null
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of keys) {
    if (!key) continue;
    const url = photoObjectUrlCache.get(makeCacheId(key, ownerUid));
    if (url) {
      out[key] = url;
    }
  }
  return out;
}

export function cacheVaultPhotoBlob(
  key: string,
  blob: Blob,
  ownerUid?: string | null
): string {
  const url = URL.createObjectURL(blob);
  setLruCacheUrl(makeCacheId(key, ownerUid), url);
  return url;
}

export function evictCachedVaultPhoto(
  key: string,
  ownerUid?: string | null
): void {
  if (!key) return;
  const cacheId = makeCacheId(key, ownerUid);
  const existing = photoObjectUrlCache.get(cacheId);
  if (existing) {
    photoObjectUrlCache.delete(cacheId);
    URL.revokeObjectURL(existing);
  }
}

function doesCloudMetaDifferFromLocal(
  localRec: { origin?: string; size: number; updatedAt: number },
  cloudMeta: VaultFileMeta | undefined
): boolean {
  if (!cloudMeta || cloudMeta.origin !== 'firestore') return false;
  if (localRec.origin === 'firestore') {
    return (
      cloudMeta.updatedAt > localRec.updatedAt ||
      (cloudMeta.size > 0 && cloudMeta.size !== localRec.size)
    );
  }
  if (localRec.origin === 'local') {
    return cloudMeta.updatedAt > localRec.updatedAt;
  }
  return false;
}

export async function preloadVaultPhotoUrls(params: {
  keys: string[];
  ownerUid?: string | null;
  currentUrls: Record<string, string>;
  onUrlsReady: (updates: Record<string, string>) => void;
  onKeyMissing?: (key: string) => void;
  isCancelled: () => boolean;
}): Promise<void> {
  const { keys, ownerUid, currentUrls, onUrlsReady, onKeyMissing, isCancelled } = params;
  const uniqueKeys = Array.from(new Set(keys.filter(Boolean)));
  if (uniqueKeys.length === 0) return;

  // 1. Immediately hydrate anything already cached in module memory
  const memHits: Record<string, string> = {};
  const keysNotInMemory: string[] = [];
  for (const key of uniqueKeys) {
    if (currentUrls[key]) continue;
    const cached = photoObjectUrlCache.get(makeCacheId(key, ownerUid));
    if (cached) {
      memHits[key] = cached;
    } else {
      keysNotInMemory.push(key);
    }
  }
  if (Object.keys(memHits).length > 0 && !isCancelled()) {
    onUrlsReady(memHits);
  }
  if (keysNotInMemory.length === 0) return;

  // 2. Single-transaction batch read from browser IndexedDB (~1-2ms for all photos)
  const uidArg = ownerUid || undefined;
  const localMap = await getLocalVaultFilesBatch(keysNotInMemory, uidArg);
  if (isCancelled()) return;

  const localUpdates: Record<string, string> = {};
  const locallyFoundKeys: string[] = [];
  const stillMissingKeys: string[] = [];

  for (const key of keysNotInMemory) {
    const localRec = localMap[key];
    if (localRec?.blob && localRec.blob.size > 0) {
      localUpdates[key] = cacheVaultPhotoBlob(key, localRec.blob, ownerUid);
      locallyFoundKeys.push(key);
    } else {
      stillMissingKeys.push(key);
    }
  }

  if (Object.keys(localUpdates).length > 0) {
    onUrlsReady(localUpdates);
  }

  // 3. Warm cloud metadata once in background to fetch missing photos or newer edits
  if (!uidArg && stillMissingKeys.length === 0) return;

  const metaMap = uidArg
    ? await listVaultFileMetadata(uidArg).catch(() => ({} as Record<string, VaultFileMeta>))
    : ({} as Record<string, VaultFileMeta>);
  if (isCancelled()) return;

  // Check if any locally cached photo has a newer version in cloud metadata
  for (const key of locallyFoundKeys) {
    const cleanKey = sanitizeVaultFileKey(key);
    const localRec = localMap[key];
    const cloudMeta = metaMap[cleanKey] || metaMap[key];
    if (localRec && doesCloudMetaDifferFromLocal(localRec, cloudMeta)) {
      const cacheId = makeCacheId(key, ownerUid);
      if (!inFlightPhotoLoads.has(cacheId)) {
        const refreshPromise = getVaultFile(key, uidArg, { preferLocalFirst: false })
          .then((fresh) => {
            inFlightPhotoLoads.delete(cacheId);
            if (!fresh?.blob || fresh.blob.size <= 0) return null;
            const nextUrl = cacheVaultPhotoBlob(key, fresh.blob, ownerUid);
            if (!isCancelled()) {
              onUrlsReady({ [key]: nextUrl });
            }
            return nextUrl;
          })
          .catch(() => {
            inFlightPhotoLoads.delete(cacheId);
            return null;
          });
        inFlightPhotoLoads.set(cacheId, refreshPromise);
      }
    }
  }

  if (stillMissingKeys.length === 0) return;

  // 4. Download uncached photos with bounded concurrency so mobile connections stay responsive
  const CONCURRENCY = 5;
  let cursor = 0;

  async function worker() {
    while (!isCancelled() && cursor < stillMissingKeys.length) {
      const key = stillMissingKeys[cursor++];
      const cacheId = makeCacheId(key, ownerUid);

      const cachedNow = photoObjectUrlCache.get(cacheId);
      if (cachedNow) {
        onUrlsReady({ [key]: cachedNow });
        continue;
      }

      let pending = inFlightPhotoLoads.get(cacheId);
      if (!pending) {
        pending = getVaultFile(key, uidArg, { preferLocalFirst: true })
          .then((stored) => {
            inFlightPhotoLoads.delete(cacheId);
            if (!stored?.blob || stored.blob.size <= 0) return null;
            return cacheVaultPhotoBlob(key, stored.blob, ownerUid);
          })
          .catch(() => {
            inFlightPhotoLoads.delete(cacheId);
            return null;
          });
        inFlightPhotoLoads.set(cacheId, pending);
      }

      const url = await pending;
      if (isCancelled()) return;
      if (url) {
        onUrlsReady({ [key]: url });
      } else {
        onKeyMissing?.(key);
      }
    }
  }

  const workerCount = Math.min(CONCURRENCY, stillMissingKeys.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
}
