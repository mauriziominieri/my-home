import { HomeArticleRecord } from '../types/home';

export const SYSTEM_ROOM_APP_SETTINGS = '__app_settings__';
const AVATAR_CACHE_PREFIX = 'myhome_user_avatar_cache_v1_';
const MAX_AVATAR_DATA_URL_LENGTH = 10_800;

export function getUserAvatarDocId(email: string | null | undefined): string {
  const normalized = (email || '').trim().toLowerCase();
  if (!normalized) return 'app_avatar_default';
  const safeSlug = normalized.replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_').slice(0, 46);
  return `app_avatar_${safeSlug || 'default'}`;
}

export function isUserAvatarArticle(article: HomeArticleRecord): boolean {
  return (
    article.id.startsWith('app_avatar_') ||
    (article.room === SYSTEM_ROOM_APP_SETTINGS && article.model === 'user_avatar')
  );
}

export function parseUserAvatarFromArticles(
  articles: HomeArticleRecord[],
  email: string | null | undefined
): string | null {
  if (!email) return null;
  const docId = getUserAvatarDocId(email);
  const match = articles.find((a) => a.id === docId);
  if (!match || !match.manualExtractText) return null;
  try {
    const parsed = JSON.parse(match.manualExtractText) as { dataUrl?: unknown };
    if (typeof parsed?.dataUrl === 'string' && parsed.dataUrl.startsWith('data:image/')) {
      return parsed.dataUrl;
    }
  } catch {
    if (match.manualExtractText.startsWith('data:image/')) {
      return match.manualExtractText;
    }
  }
  return null;
}

export function userAvatarToArticlePayload(
  email: string,
  dataUrl: string
): Omit<HomeArticleRecord, 'id'> {
  const safeEmail = email.trim().toLowerCase().slice(0, 60) || 'utente';
  return {
    name: `Avatar ${safeEmail}`.slice(0, 80),
    brand: safeEmail,
    model: 'user_avatar',
    category: 'altro',
    room: SYSTEM_ROOM_APP_SETTINGS,
    familyWarranty: false,
    notes: 'Immagine profilo sidebar',
    manualExtractText: JSON.stringify({
      dataUrl,
      updatedAtMs: Date.now(),
    }).slice(0, 12_000),
  };
}

export function readCachedUserAvatar(email: string | null | undefined): string | null {
  if (typeof window === 'undefined' || !email) return null;
  try {
    const key = `${AVATAR_CACHE_PREFIX}${email.trim().toLowerCase()}`;
    const raw = window.localStorage.getItem(key);
    return raw && raw.startsWith('data:image/') ? raw : null;
  } catch {
    return null;
  }
}

export function writeCachedUserAvatar(
  email: string | null | undefined,
  dataUrl: string | null
): void {
  if (typeof window === 'undefined' || !email) return;
  try {
    const key = `${AVATAR_CACHE_PREFIX}${email.trim().toLowerCase()}`;
    if (!dataUrl) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, dataUrl);
    }
  } catch {
    // ignore storage quota errors
  }
}

export async function compressImageToAvatarDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Seleziona un file immagine valido (JPG, PNG, WebP).');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Impossibile leggere immagine selezionata.'));
      el.src = bitmapUrl;
    });

    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) {
      throw new Error('Dimensioni immagine non valide.');
    }

    const cropSize = Math.min(srcW, srcH);
    const sx = Math.round((srcW - cropSize) / 2);
    const sy = Math.round((srcH - cropSize) / 2);

    const dimensions = [192, 160, 128, 96];
    const qualities = [0.86, 0.74, 0.62, 0.5, 0.4];

    for (const dim of dimensions) {
      const canvas = document.createElement('canvas');
      canvas.width = dim;
      canvas.height = dim;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, cropSize, cropSize, 0, 0, dim, dim);

      for (const mime of ['image/webp', 'image/jpeg']) {
        for (const q of qualities) {
          const out = canvas.toDataURL(mime, q);
          if (out.startsWith('data:image/') && out.length <= MAX_AVATAR_DATA_URL_LENGTH) {
            return out;
          }
        }
      }
    }

    throw new Error('Immagine troppo pesante anche dopo compressione. Scegli un altro scatto.');
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
