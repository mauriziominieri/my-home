import { resolveApiUrl } from './apiBase';
import {
  SpesaCloudEvent,
  SYSTEM_ROOM_GROCERY_PUSH,
} from './carGroceryStore';

const SPESA_DEVICE_ID_KEY = 'myhome_spesa_device_id_v1';
const SPESA_ACTOR_NAME_KEY = 'myhome_spesa_actor_name_v1';
const SPESA_SEEN_EVENT_ID_KEY = 'myhome_spesa_seen_event_id_v1';
const SPESA_PUSH_LAST_SENT_AT_KEY = 'myhome_spesa_push_last_sent_v1';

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
  if (clean === 'mauminieri@gmail.com') {
    return 'Maurizio';
  }
  if (clean === 'dellangeloroberta@gmail.com') {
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

export function readLastSpesaPushSentAt(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = Number(window.localStorage.getItem(SPESA_PUSH_LAST_SENT_AT_KEY) || '0');
    return Number.isFinite(raw) && raw > 0 ? raw : 0;
  } catch {
    return 0;
  }
}

export function writeLastSpesaPushSentAt(sentAt: number): void {
  if (typeof window === 'undefined' || !Number.isFinite(sentAt) || sentAt <= 0) return;
  try {
    window.localStorage.setItem(SPESA_PUSH_LAST_SENT_AT_KEY, String(Math.round(sentAt)));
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

function formatSpesaItemsPreview(items: string[], totalCount?: number): string {
  if (items.length === 0) return '';
  const effectiveTotal = Math.max(items.length, totalCount ?? 0);
  if (effectiveTotal <= 2) {
    return items.join(', ');
  }
  return `${items.slice(0, 2).join(', ')} (+${effectiveTotal - 2})`;
}

function formatSpesaClause(
  action: Exclude<SpesaCloudEvent['action'], 'cleared'>,
  items: string[],
  totalCount?: number
): string {
  const itemsText = formatSpesaItemsPreview(items, totalCount);
  switch (action) {
    case 'added':
      return itemsText
        ? `ha aggiunto ${itemsText} alla spesa`
        : 'ha aggiunto articoli alla spesa';
    case 'removed':
      return itemsText
        ? `ha tolto ${itemsText} dalla spesa`
        : 'ha tolto articoli dalla spesa';
    case 'created':
      return itemsText
        ? `ha creato "${itemsText}" nel catalogo`
        : 'ha aggiunto un nuovo prodotto';
    case 'edited':
      return itemsText
        ? `ha modificato ${itemsText}`
        : 'ha modificato un prodotto';
    case 'deleted':
      return itemsText
        ? `ha eliminato ${itemsText} dal catalogo`
        : 'ha eliminato un prodotto';
  }
}

export function formatSpesaEventSummary(event: SpesaCloudEvent): string {
  const actor = event.actorName || 'Dispositivo';
  if (event.action === 'cleared') {
    return `${actor} ha svuotato la lista da comprare`;
  }
  const primary = formatSpesaClause(event.action, event.items, event.totalCount);
  if (
    event.secondaryAction &&
    event.secondaryItems &&
    event.secondaryItems.length > 0
  ) {
    const secondary = formatSpesaClause(
      event.secondaryAction,
      event.secondaryItems,
      event.secondaryTotalCount
    ).replace(/^ha /, '');
    return `${actor} ${primary} e ${secondary}`;
  }
  return `${actor} ${primary}`;
}

export function mergeSpesaCloudEvents(events: SpesaCloudEvent[]): SpesaCloudEvent | null {
  if (events.length === 0) return null;
  const latest = events[events.length - 1];
  const added = new Set<string>();
  const removed = new Set<string>();
  const created = new Set<string>();
  const edited = new Set<string>();
  const deleted = new Set<string>();
  let extraAdded = 0;
  let extraRemoved = 0;
  let cleared = false;

  const applyClause = (
    action: SpesaCloudEvent['action'],
    items: string[],
    totalCount?: number
  ) => {
    const clean = items.map((s) => s.trim().slice(0, 40)).filter(Boolean);
    const extra = Math.max(0, (totalCount ?? clean.length) - clean.length);
    switch (action) {
      case 'cleared':
        cleared = true;
        added.clear();
        removed.clear();
        extraAdded = 0;
        extraRemoved = 0;
        break;
      case 'added':
        for (const name of clean) {
          if (removed.has(name)) {
            removed.delete(name);
          } else {
            added.add(name);
          }
        }
        extraAdded += extra;
        break;
      case 'removed':
        for (const name of clean) {
          if (added.has(name)) {
            added.delete(name);
          } else {
            removed.add(name);
          }
        }
        extraRemoved += extra;
        break;
      case 'created':
        for (const name of clean) {
          deleted.delete(name);
          created.add(name);
        }
        break;
      case 'edited':
        for (const name of clean) {
          edited.add(name);
        }
        break;
      case 'deleted':
        for (const name of clean) {
          created.delete(name);
          edited.delete(name);
          added.delete(name);
          removed.delete(name);
          deleted.add(name);
        }
        break;
    }
  };

  for (const evt of events) {
    applyClause(evt.action, evt.items, evt.totalCount);
    if (evt.secondaryAction && evt.secondaryItems && evt.secondaryItems.length > 0) {
      applyClause(evt.secondaryAction, evt.secondaryItems, evt.secondaryTotalCount);
    }
  }

  type SecondarySpesaAction = Exclude<SpesaCloudEvent['action'], 'cleared'>;
  const buckets: Array<{
    action: SecondarySpesaAction;
    items: string[];
    totalCount: number;
  }> = [
    { action: 'removed' as SecondarySpesaAction, items: Array.from(removed), totalCount: removed.size + extraRemoved },
    { action: 'added' as SecondarySpesaAction, items: Array.from(added), totalCount: added.size + extraAdded },
    { action: 'created' as SecondarySpesaAction, items: Array.from(created), totalCount: created.size },
    { action: 'edited' as SecondarySpesaAction, items: Array.from(edited), totalCount: edited.size },
    { action: 'deleted' as SecondarySpesaAction, items: Array.from(deleted), totalCount: deleted.size },
  ]
    .filter((b) => b.items.length > 0)
    .sort((a, b) => b.totalCount - a.totalCount);

  if (buckets.length === 0) {
    if (cleared) {
      return {
        id: latest.id,
        deviceId: latest.deviceId,
        actorName: latest.actorName,
        action: 'cleared',
        items: [],
        at: latest.at,
      };
    }
    return null;
  }

  const primary = buckets[0];
  const secondary = buckets[1];
  return {
    id: latest.id,
    deviceId: latest.deviceId,
    actorName: latest.actorName,
    action: primary.action,
    items: primary.items.slice(0, 12),
    at: latest.at,
    ...(primary.totalCount > 12 ? { totalCount: primary.totalCount } : {}),
    ...(secondary
      ? {
          secondaryAction: secondary.action,
          secondaryItems: secondary.items.slice(0, 12),
          ...(secondary.totalCount > 12
            ? { secondaryTotalCount: secondary.totalCount }
            : {}),
        }
      : {}),
  };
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
  | {
      ok: false;
      reason:
        | 'ios_pwa_required'
        | 'iframe_blocked'
        | 'in_app_browser'
        | 'insecure_context'
        | 'denied'
        | 'unsupported'
        | 'error';
      message: string;
    };

export interface SpesaPushEnvironmentInfo {
  isAndroid: boolean;
  isIOS: boolean;
  isInstalledPwa: boolean;
  isInIframe: boolean;
  isInAppBrowser: boolean;
  inAppBrowserLabel: string | null;
  isSecureContext: boolean;
  supportsNotification: boolean;
  supportsServiceWorker: boolean;
  supportsPushManager: boolean;
  permission: NotificationPermission | 'unsupported';
}

function detectInAppBrowserLabel(ua: string): string | null {
  if (/WhatsApp/i.test(ua)) return 'WhatsApp';
  if (/Instagram/i.test(ua)) return 'Instagram';
  if (/FBAN|FBAV/i.test(ua)) return 'Facebook';
  if (/GSA\//i.test(ua)) return 'App Google';
  if (/Line\//i.test(ua)) return 'LINE';
  if (/BytedanceWebview|Musical_ly/i.test(ua)) return 'TikTok';
  if (/;\s*wv\)/i.test(ua)) return 'WebView in-app';
  return null;
}

export function inspectSpesaPushEnvironment(): SpesaPushEnvironmentInfo {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isAndroid: false,
      isIOS: false,
      isInstalledPwa: false,
      isInIframe: false,
      isInAppBrowser: false,
      inAppBrowserLabel: null,
      isSecureContext: false,
      supportsNotification: false,
      supportsServiceWorker: false,
      supportsPushManager: false,
      permission: 'unsupported',
    };
  }
  const ua = navigator.userAgent || '';
  const isAndroid = /Android/i.test(ua);
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isInstalledPwa =
    Boolean(window.matchMedia?.('(display-mode: standalone)').matches) ||
    Boolean(window.matchMedia?.('(display-mode: fullscreen)').matches) ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  let isInIframe = false;
  try {
    isInIframe = window.self !== window.top;
  } catch {
    isInIframe = true;
  }
  const inAppBrowserLabel = detectInAppBrowserLabel(ua);
  const supportsNotification = 'Notification' in window;
  const permission: NotificationPermission | 'unsupported' = supportsNotification
    ? Notification.permission
    : 'unsupported';

  return {
    isAndroid,
    isIOS,
    isInstalledPwa,
    isInIframe,
    isInAppBrowser: Boolean(inAppBrowserLabel),
    inAppBrowserLabel,
    isSecureContext: Boolean(window.isSecureContext),
    supportsNotification,
    supportsServiceWorker: 'serviceWorker' in navigator,
    supportsPushManager: 'PushManager' in window,
    permission,
  };
}

/**
 * Invoca Notification.requestPermission() mantenendo compatibilità sia con
 * l'API a Promise sia con la firma storica a callback su WebKit/Android meno recenti.
 * VA CHIAMATO IMMEDIATAMENTE dentro il gestore del click utente prima di qualsiasi await.
 */
export function requestNotificationPermissionCompat(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return Promise.resolve('unsupported');
  }
  const current = Notification.permission;
  if (current === 'granted' || current === 'denied') {
    return Promise.resolve(current);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (perm: NotificationPermission) => {
      if (settled) return;
      settled = true;
      resolve(perm);
    };
    try {
      const maybePromise = Notification.requestPermission((perm) => {
        finish(perm);
      });
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise
          .then(finish)
          .catch(() => finish(Notification.permission === 'granted' ? 'granted' : 'denied'));
      }
    } catch {
      try {
        Notification.requestPermission()
          .then(finish)
          .catch(() => finish(Notification.permission === 'granted' ? 'granted' : 'denied'));
      } catch {
        finish(Notification.permission === 'granted' ? 'granted' : 'denied');
      }
    }
  });
}

async function waitForServiceWorkerRegistration(
  timeoutMs = 4500
): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing?.active) return existing;
  } catch {
    // ignore
  }
  return new Promise<ServiceWorkerRegistration | null>((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, timeoutMs);
    navigator.serviceWorker.ready
      .then((reg) => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          resolve(reg);
        }
      })
      .catch(() => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          resolve(null);
        }
      });
  });
}

export async function enableSpesaPushForCurrentDevice(params: {
  idToken: string | null;
  deviceId: string;
  actorName: string;
  isIOS?: boolean;
  isInstalledPwa?: boolean;
  preRequestedPermission?: NotificationPermission | 'unsupported';
}): Promise<EnableSpesaPushResult> {
  if (typeof window === 'undefined') {
    return { ok: false, reason: 'unsupported', message: 'Ambiente non supportato.' };
  }
  const env = inspectSpesaPushEnvironment();
  const isIOS = params.isIOS ?? env.isIOS;
  const isInstalledPwa = params.isInstalledPwa ?? env.isInstalledPwa;

  if (!env.isSecureContext) {
    return {
      ok: false,
      reason: 'insecure_context',
      message: 'Le notifiche push funzionano solo su connessione sicura HTTPS.',
    };
  }
  if (env.isInIframe) {
    return {
      ok: false,
      reason: 'iframe_blocked',
      message:
        'Su Android il browser blocca i permessi notifiche quando l’app è aperta dentro un riquadro. Apri il sito in una scheda diretta di Chrome e riprova.',
    };
  }
  if (env.isInAppBrowser) {
    return {
      ok: false,
      reason: 'in_app_browser',
      message: `Hai aperto My Home dentro ${env.inAppBrowserLabel || "un'app esterna"}, dove le notifiche vengono bloccate. Tocca i tre puntini (⋮) in alto e scegli "Apri in Chrome", poi riprova.`,
    };
  }
  if (isIOS && !isInstalledPwa) {
    return {
      ok: false,
      reason: 'ios_pwa_required',
      message:
        'Su iPhone le notifiche funzionano solo dalla app aggiunta a Home: tocca Condividi → Aggiungi alla schermata Home, apri l’icona e riprova.',
    };
  }
  if (!env.supportsNotification) {
    return {
      ok: false,
      reason: 'unsupported',
      message: 'Questo browser non supporta le notifiche.',
    };
  }

  let permission: NotificationPermission | 'unsupported' =
    params.preRequestedPermission && params.preRequestedPermission !== 'unsupported'
      ? params.preRequestedPermission
      : Notification.permission;

  // Se il browser ha già permesso granted in live, fidati dello stato attuale
  if (Notification.permission === 'granted') {
    permission = 'granted';
  } else if (permission === 'default') {
    permission = await requestNotificationPermissionCompat();
  }

  if (permission !== 'granted') {
    return {
      ok: false,
      reason: 'denied',
      message: env.isAndroid
        ? 'Permesso notifiche negato su Android. Sblocca "Notifiche → Consenti" dalle impostazioni del sito in Chrome (icona accanto all’URL) o dalle Info app di Android.'
        : 'Permesso notifiche negato. Abilitalo dalle impostazioni di sistema/browser per ricevere gli avvisi.',
    };
  }

  const vapidEndpoint = resolveApiUrl('/api/spesa/push/vapid-key');
  if (!vapidEndpoint || !params.idToken || !env.supportsServiceWorker || !env.supportsPushManager) {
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

    const reg = await waitForServiceWorkerRegistration(4500);
    if (!reg || !reg.pushManager) {
      return {
        ok: true,
        mode: 'foreground_only',
        subscription: null,
        message:
          'Permesso notifiche concesso! Gli avvisi in-app sono attivi (Service Worker background non ancora pronto in questa modalità).',
      };
    }

    let pushSub = await reg.pushManager.getSubscription();
    if (pushSub) {
      const existingServerKey = arrayBufferToBase64Url(
        pushSub.options?.applicationServerKey || null
      );
      const normalizedServerKey = json.publicKey.replace(/=+$/g, '');
      if (existingServerKey && existingServerKey !== normalizedServerKey) {
        await pushSub.unsubscribe().catch(() => false);
        pushSub = null;
      }
    }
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

export async function warmPushBackendHealth(): Promise<void> {
  const healthUrl = resolveApiUrl('/api/health');
  if (!healthUrl || typeof fetch === 'undefined') return;
  try {
    await fetch(healthUrl, { method: 'GET', cache: 'no-store' });
  } catch {
    // non-blocking Render cold-start warmup
  }
}

/**
 * Se il browser ha già permesso granted, verifica silenziosamente che la
 * PushSubscription esista, usi la VAPID key attuale del server e restituisce
 * il record aggiornato (o null se invariato / non necessario).
 */
export async function syncGrantedSpesaPushSubscription(params: {
  idToken: string | null;
  deviceId: string;
  actorName: string;
  existingSubscriptions: SpesaPushSubscriptionRecord[];
}): Promise<SpesaPushSubscriptionRecord | null> {
  if (typeof window === 'undefined' || !params.idToken) return null;
  const env = inspectSpesaPushEnvironment();
  if (
    !env.isSecureContext ||
    env.isInIframe ||
    env.isInAppBrowser ||
    !env.supportsNotification ||
    !env.supportsServiceWorker ||
    !env.supportsPushManager ||
    env.permission !== 'granted'
  ) {
    return null;
  }
  const vapidEndpoint = resolveApiUrl('/api/spesa/push/vapid-key');
  if (!vapidEndpoint) return null;

  try {
    const resp = await fetch(vapidEndpoint, {
      headers: { Authorization: `Bearer ${params.idToken}` },
    });
    const json = (await resp.json().catch(() => null)) as {
      ok?: boolean;
      publicKey?: string;
    } | null;
    if (!resp.ok || !json?.ok || !json.publicKey) return null;

    const reg = await waitForServiceWorkerRegistration(4500);
    if (!reg || !reg.pushManager) return null;

    const normalizedServerKey = json.publicKey.replace(/=+$/g, '');
    let pushSub = await reg.pushManager.getSubscription();
    if (pushSub) {
      const existingServerKey = arrayBufferToBase64Url(
        pushSub.options?.applicationServerKey || null
      );
      if (existingServerKey && existingServerKey !== normalizedServerKey) {
        await pushSub.unsubscribe().catch(() => false);
        pushSub = null;
      }
    }
    if (!pushSub) {
      const appKey = urlBase64ToUint8Array(json.publicKey);
      pushSub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appKey.buffer as ArrayBuffer,
      });
    }

    const p256dh = arrayBufferToBase64Url(pushSub.getKey('p256dh'));
    const auth = arrayBufferToBase64Url(pushSub.getKey('auth'));
    if (!pushSub.endpoint || !p256dh || !auth) return null;

    const matched = params.existingSubscriptions.find(
      (s) => s.deviceId === params.deviceId && s.endpoint === pushSub.endpoint
    );
    if (
      matched &&
      matched.p256dh === p256dh &&
      matched.auth === auth &&
      matched.actorName === params.actorName
    ) {
      return null;
    }

    return {
      deviceId: params.deviceId,
      actorName: params.actorName,
      endpoint: pushSub.endpoint,
      p256dh,
      auth,
      updatedAt: Date.now(),
    };
  } catch {
    return null;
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
  event?: SpesaCloudEvent | null;
  immediate?: boolean;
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
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.idToken}`,
      },
      body: JSON.stringify({
        title: params.title,
        body: params.body,
        tag: params.tag || 'myhome-spesa-sync',
        ...(params.event ? { event: params.event } : {}),
        ...(params.immediate ? { immediate: true } : {}),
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
