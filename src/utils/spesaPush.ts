import { resolveApiUrl } from './apiBase';
import {
  SpesaCloudEvent,
  SYSTEM_ROOM_GROCERY_PUSH,
} from './carGroceryStore';

const SPESA_DEVICE_ID_KEY = 'myhome_spesa_device_id_v1';
const SPESA_ACTOR_NAME_KEY = 'myhome_spesa_actor_name_v1';
const SPESA_SEEN_EVENT_ID_KEY = 'myhome_spesa_seen_event_id_v1';

export interface SpesaPushSubscriptionRecord {
  deviceId: string;
  actorName: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  updatedAt: number;
}

export function getOrCreateSpesaDeviceId(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    const existing = window.localStorage.getItem(SPESA_DEVICE_ID_KEY)?.trim();
    if (existing && existing.length >= 4) return existing.slice(0, 64);
    const created =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `dev_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`
        : `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    window.localStorage.setItem(SPESA_DEVICE_ID_KEY, created);
    return created;
  } catch {
    return `dev_${Date.now().toString(36)}`;
  }
}

export function inferActorNameFromEmail(email?: string | null): string {
  const clean = (email || '').trim().toLowerCase();
  if (!clean) return 'Dispositivo';
  if (clean === 'mauminieri@gmail.com' || clean === 'maury.mi94@gmail.com') {
    return 'Maurizio';
  }
  if (clean === 'robertadellangelo@hotmail.it' || clean === 'd0ppia3mmec@gmail.com') {
    return 'Roberta';
  }
  const prefix = clean.split('@')[0] || 'Utente';
  return (prefix.charAt(0).toUpperCase() + prefix.slice(1)).slice(0, 32);
}

export function getSavedSpesaActorName(email?: string | null): string {
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(SPESA_ACTOR_NAME_KEY)?.trim();
      if (saved) return saved.slice(0, 40);
    } catch {
      // ignore
    }
  }
  return inferActorNameFromEmail(email);
}

export function saveSpesaActorName(name: string): string {
  const clean = name.trim().slice(0, 40) || 'Dispositivo';
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SPESA_ACTOR_NAME_KEY, clean);
    } catch {
      // ignore
    }
  }
  return clean;
}

export function readLastSeenSpesaEventId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(SPESA_SEEN_EVENT_ID_KEY);
  } catch {
    return null;
  }
}

export function writeLastSeenSpesaEventId(eventId: string): void {
  if (typeof window === 'undefined' || !eventId) return;
  try {
    window.localStorage.setItem(SPESA_SEEN_EVENT_ID_KEY, eventId);
  } catch {
    // ignore
  }
}

export function sanitizePushSubscriptions(raw: unknown): SpesaPushSubscriptionRecord[] {
  if (!Array.isArray(raw)) return [];
  const byEndpoint = new Map<string, SpesaPushSubscriptionRecord>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<SpesaPushSubscriptionRecord>;
    const deviceId = typeof obj.deviceId === 'string' ? obj.deviceId.trim().slice(0, 64) : '';
    const actorName =
      typeof obj.actorName === 'string' && obj.actorName.trim()
        ? obj.actorName.trim().slice(0, 40)
        : 'Dispositivo';
    const endpoint = typeof obj.endpoint === 'string' ? obj.endpoint.trim().slice(0, 900) : '';
    const p256dh = typeof obj.p256dh === 'string' ? obj.p256dh.trim().slice(0, 260) : '';
    const auth = typeof obj.auth === 'string' ? obj.auth.trim().slice(0, 140) : '';
    const updatedAt =
      typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) && obj.updatedAt > 0
        ? Math.round(obj.updatedAt)
        : Date.now();
    if (!deviceId || !endpoint.startsWith('https://') || !p256dh || !auth) continue;
    const prev = byEndpoint.get(endpoint);
    if (!prev || updatedAt >= prev.updatedAt) {
      byEndpoint.set(endpoint, { deviceId, actorName, endpoint, p256dh, auth, updatedAt });
    }
  }
  return Array.from(byEndpoint.values())
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 10);
}

export function parseSpesaPushSubscriptionsDoc(
  data?: Record<string, unknown> | null
): SpesaPushSubscriptionRecord[] {
  if (!data || typeof data.manualExtractText !== 'string') return [];
  try {
    const parsed = JSON.parse(data.manualExtractText) as {
      subscriptions?: unknown;
    };
    return sanitizePushSubscriptions(parsed?.subscriptions);
  } catch {
    return [];
  }
}

export function buildSpesaPushSubscriptionsPayload(
  ownerId: string,
  subscriptions: SpesaPushSubscriptionRecord[],
  createdAt: unknown
): Record<string, unknown> {
  const clean = sanitizePushSubscriptions(subscriptions);
  const working = [...clean];
  let serialized = JSON.stringify({ subscriptions: working });
  while (serialized.length > 12_000 && working.length > 0) {
    working.pop();
    serialized = JSON.stringify({ subscriptions: working });
  }
  return {
    ownerId: ownerId.slice(0, 128),
    name: 'Dispositivi notifiche Spesa',
    brand: 'spesa',
    model: 'push_subs_v1',
    category: 'altro',
    room: SYSTEM_ROOM_GROCERY_PUSH,
    familyWarranty: false,
    specs: JSON.stringify({ devices: working.length, updatedAt: Date.now() }).slice(0, 240),
    manualExtractText: serialized.slice(0, 12_000),
    createdAt,
  };
}

export function formatSpesaEventSummary(event: SpesaCloudEvent): string {
  const actor = event.actorName || 'Dispositivo';
  const itemsText =
    event.items.length > 0
      ? event.items.length <= 2
        ? event.items.join(', ')
        : `${event.items.slice(0, 2).join(', ')} (+${event.items.length - 2})`
      : '';

  switch (event.action) {
    case 'added':
      return itemsText
        ? `${actor} ha aggiunto ${itemsText} alla spesa`
        : `${actor} ha aggiunto articoli alla spesa`;
    case 'removed':
      return itemsText
        ? `${actor} ha tolto ${itemsText} dalla spesa`
        : `${actor} ha tolto articoli dalla spesa`;
    case 'created':
      return itemsText
        ? `${actor} ha creato "${itemsText}" nel catalogo`
        : `${actor} ha aggiunto un nuovo prodotto`;
    case 'edited':
      return itemsText
        ? `${actor} ha modificato ${itemsText}`
        : `${actor} ha modificato un prodotto`;
    case 'deleted':
      return itemsText
        ? `${actor} ha eliminato ${itemsText} dal catalogo`
        : `${actor} ha eliminato un prodotto`;
    case 'cleared':
      return `${actor} ha svuotato la lista da comprare`;
  }
}

export async function showLocalSpesaNotification(title: string, body: string, tag = 'myhome-spesa-sync'): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        const icon = `${import.meta.env.BASE_URL || '/'}pwa-192x192.png`;
        await reg.showNotification(title, {
          body,
          icon,
          badge: icon,
          tag,
        });
        return;
      }
    }
    new Notification(title, { body, tag });
  } catch {
    // ignore browsers disallowing direct Notification construction
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64Url(buf: ArrayBuffer | null): string {
  if (!buf) return '';
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export type EnableSpesaPushResult =
  | { ok: true; subscription: SpesaPushSubscriptionRecord | null; mode: 'webpush' | 'foreground_only'; message: string }
  | { ok: false; reason: 'ios_pwa_required' | 'denied' | 'unsupported' | 'error'; message: string };

export async function enableSpesaPushForCurrentDevice(params: {
  idToken: string | null;
  deviceId: string;
  actorName: string;
  isIOS: boolean;
  isInstalledPwa: boolean;
}): Promise<EnableSpesaPushResult> {
  if (typeof window === 'undefined') {
    return { ok: false, reason: 'unsupported', message: 'Ambiente non supportato.' };
  }
  if (params.isIOS && !params.isInstalledPwa) {
    return {
      ok: false,
      reason: 'ios_pwa_required',
      message:
        'Su iPhone le notifiche funzionano solo dalla app aggiunta a Home: tocca Condividi → Aggiungi alla schermata Home, apri l’icona e riprova.',
    };
  }
  if (!('Notification' in window)) {
    return {
      ok: false,
      reason: 'unsupported',
      message: 'Questo browser non supporta le notifiche.',
    };
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    return {
      ok: false,
      reason: 'denied',
      message:
        'Permesso notifiche negato. Abilitalo dalle impostazioni di sistema/browser per ricevere gli avvisi.',
    };
  }

  const vapidEndpoint = resolveApiUrl('/api/spesa/push/vapid-key');
  if (!vapidEndpoint || !params.idToken || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    return {
      ok: true,
      mode: 'foreground_only',
      subscription: null,
      message:
        'Notifiche in-app attive! Per riceverle anche a schermo spento imposta l’URL backend Render nelle Impostazioni.',
    };
  }

  try {
    const resp = await fetch(vapidEndpoint, {
      headers: { Authorization: `Bearer ${params.idToken}` },
    });
    const json = (await resp.json().catch(() => null)) as {
      ok?: boolean;
      publicKey?: string;
    } | null;
    if (!resp.ok || !json?.ok || !json.publicKey) {
      return {
        ok: true,
        mode: 'foreground_only',
        subscription: null,
        message: 'Notifiche in-app attive (backend push non raggiungibile al momento).',
      };
    }

    const reg = await navigator.serviceWorker.ready;
    let pushSub = await reg.pushManager.getSubscription();
    if (!pushSub) {
      const appKey = urlBase64ToUint8Array(json.publicKey);
      pushSub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appKey.buffer as ArrayBuffer,
      });
    }

    const p256dh = arrayBufferToBase64Url(pushSub.getKey('p256dh'));
    const auth = arrayBufferToBase64Url(pushSub.getKey('auth'));
    if (!pushSub.endpoint || !p256dh || !auth) {
      throw new Error('Chiavi push dispositivo incomplete');
    }

    return {
      ok: true,
      mode: 'webpush',
      subscription: {
        deviceId: params.deviceId,
        actorName: params.actorName,
        endpoint: pushSub.endpoint,
        p256dh,
        auth,
        updatedAt: Date.now(),
      },
      message: 'Notifiche push in background attive su questo telefono!',
    };
  } catch (err) {
    return {
      ok: false,
      reason: 'error',
      message:
        err instanceof Error
          ? `Impossibile attivare Web Push: ${err.message}`
          : 'Impossibile attivare le notifiche push.',
    };
  }
}

export async function dispatchSpesaPushToPeers(params: {
  idToken: string | null;
  subscriptions: SpesaPushSubscriptionRecord[];
  senderDeviceId: string;
  includeSelf?: boolean;
  title: string;
  body: string;
  tag?: string;
}): Promise<{ expiredEndpoints: string[]; sentCount: number }> {
  const notifyUrl = resolveApiUrl('/api/spesa/push/notify');
  if (!notifyUrl || !params.idToken) {
    return { expiredEndpoints: [], sentCount: 0 };
  }
  const targets = params.includeSelf
    ? params.subscriptions
    : params.subscriptions.filter((s) => s.deviceId !== params.senderDeviceId);
  if (targets.length === 0) {
    return { expiredEndpoints: [], sentCount: 0 };
  }

  try {
    const resp = await fetch(notifyUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.idToken}`,
      },
      body: JSON.stringify({
        title: params.title,
        body: params.body,
        tag: params.tag || 'myhome-spesa-sync',
        subscriptions: targets,
      }),
    });
    const json = (await resp.json().catch(() => null)) as {
      ok?: boolean;
      sentCount?: number;
      expiredEndpoints?: string[];
    } | null;
    if (!resp.ok || !json?.ok) {
      return { expiredEndpoints: [], sentCount: 0 };
    }
    return {
      sentCount: typeof json.sentCount === 'number' ? json.sentCount : 0,
      expiredEndpoints: Array.isArray(json.expiredEndpoints) ? json.expiredEndpoints : [],
    };
  } catch {
    return { expiredEndpoints: [], sentCount: 0 };
  }
}
