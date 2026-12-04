import { HomeArticleRecord, HomeDocumentCategory, HomeDocumentRecord } from '../types/home';
import {
  buildRecurringDocumentRef,
  detectPayslipHolderFromText,
  extractCertificazioneUnicaMetadata,
  formatCedolinoHolderLabel,
  isCedolinoDocument,
  isOfficialCareerDocument,
  looksLikeCertificazioneUnicaText,
  parsePayslipDocumentText,
} from './recurringDocuments';

export const VAULT_E2EE_CONFIG_DOC_ID = 'doc_vault_e2ee_config';
export const SYSTEM_ROOM_DOCUMENTS_CRYPTO = '__documenti__';

const PBKDF2_ITERATIONS = 600_000;
const ACCOUNT_WRAP_ITERATIONS = 100_000;
const ACCOUNT_WRAP_PEPPER = 'my-home-google-account-vault-v1';
const DEFAULT_AUTO_LOCK_MINUTES = 0; // 0 = resta sbloccato finché sei loggato con Google
const DEFAULT_MANUAL_AUTO_LOCK_MINUTES = 15;
const ENVELOPE_MAGIC = [0x4d, 0x48, 0x45, 0x31] as const; // "MHE1" (masterKey symmetric AES-GCM)
const ENVELOPE_VERSION = 1;
const SEAL_ENVELOPE_MAGIC = [0x4d, 0x48, 0x45, 0x32] as const; // "MHE2" (sealed-box ECDH P-256 + HKDF + AES-GCM)
const SEAL_ENVELOPE_VERSION = 2;
const SEAL_HKDF_INFO = 'my-home-vault-seal-v2';
const E2EE_NOTES_PREFIX = 'E2EE1:';
const VERIFIER_PLAINTEXT = 'my-home-vault-key-verified-v1';

export const MASKED_ENCRYPTED_FILE_NAME = 'documento-protetto.enc';
export const MASKED_ENCRYPTED_MIME_TYPE = 'application/octet-stream';

export function isMaskedEncryptedFileName(fileName?: string | null): boolean {
  const clean = (fileName || '').trim().toLowerCase();
  return Boolean(clean && clean === MASKED_ENCRYPTED_FILE_NAME.toLowerCase());
}

export function resolveDocumentDisplayFileName(
  fileName?: string | null,
  docTitle?: string | null,
  fallback = 'Documento allegato'
): string {
  const cleanFile = (fileName || '').trim();
  if (cleanFile && !isMaskedEncryptedFileName(cleanFile)) {
    return cleanFile;
  }
  const cleanTitle = (docTitle || '').trim();
  if (cleanTitle && !isMaskedEncryptedFileName(cleanTitle)) {
    return cleanTitle;
  }
  return fallback;
}

export type VaultLockedReason = 'setup_required' | 'locked';

export class VaultLockedError extends Error {
  readonly code = 'VAULT_LOCKED';
  readonly reason: VaultLockedReason;

  constructor(reason: VaultLockedReason, message?: string) {
    super(
      message ||
        (reason === 'setup_required'
          ? 'Imposta prima una Chiave Segreta Vault per cifrare e aprire i documenti sensibili.'
          : 'Vault bloccato: inserisci la tua Chiave Segreta Vault per aprire questo documento.')
    );
    this.name = 'VaultLockedError';
    this.reason = reason;
  }
}

export function isVaultLockedError(err: unknown): err is VaultLockedError {
  return (
    err instanceof VaultLockedError ||
    Boolean(
      err &&
        typeof err === 'object' &&
        (err as { code?: string }).code === 'VAULT_LOCKED'
    )
  );
}

export interface VaultE2eeConfig {
  version: 1;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  saltPassphrase?: string;
  ivPassphrase?: string;
  wrappedKeyPassphrase?: string;
  saltRecovery?: string;
  ivRecovery?: string;
  wrappedKeyRecovery?: string;
  accountAutoUnlock?: boolean;
  accountWrapSalt?: string;
  accountWrapIv?: string;
  wrappedKeyAccount?: string;
  verifierIv: string;
  verifierCipher: string;
  sealPublicKeyJwk?: JsonWebKey;
  sealPrivateKeyIv?: string;
  sealWrappedPrivateKey?: string;
  autoLockMinutes: number;
  updatedAtMs: number;
}

export interface VaultCryptoStateSnapshot {
  configured: boolean;
  unlocked: boolean;
  canEncryptWhileLocked: boolean;
  accountAutoUnlock: boolean;
  hasPassphrase: boolean;
  uid: string | null;
  autoLockMinutes: number;
  lastActivityAtMs: number | null;
  biometricsSupported: boolean;
  biometricsEnrolled: boolean;
}

interface EncryptedInnerMeta {
  fileName: string;
  mimeType: string;
  originalSize: number;
  gzip: boolean;
}

export interface DecryptedVaultPayload {
  blob: Blob;
  fileName: string;
  mimeType: string;
  originalSize: number;
}

// ---------- Module memory only (master key is NEVER persisted in plaintext) ----------

interface StoredBiometricRecord {
  uid: string;
  credentialIdB64: string;
  mode: 'prf' | 'idb-wrapping-key';
  prfSaltB64?: string;
  wrappingKey?: CryptoKey;
  wrappedMasterKeyB64: string;
  wrapIvB64: string;
  createdAtMs: number;
}

const BIOMETRICS_IDB_NAME = 'myhome_vault_biometrics_v1';
const BIOMETRICS_IDB_STORE = 'credentials';
const SESSION_IDB_NAME = 'myhome_vault_session_v1';
const SESSION_IDB_STORE = 'sessions';

interface StoredSessionRecord {
  uid: string;
  masterKey: CryptoKey;
  updatedAtMs: number;
}

function detectBiometricsSupportSync(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.credentials?.create) &&
    Boolean(navigator.credentials?.get) &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof globalThis.crypto?.subtle !== 'undefined' &&
    typeof globalThis.indexedDB !== 'undefined'
  );
}

let activeMasterKey: CryptoKey | null = null;
let activeKeyUid: string | null = null;
let activeConfig: VaultE2eeConfig | null = null;
let activeConfigUid: string | null = null;
let lastActivityAtMs: number | null = null;
let idleTimerId: ReturnType<typeof setTimeout> | null = null;
let biometricsSupportedFlag: boolean = detectBiometricsSupportSync();
let cachedBiometricRecord: StoredBiometricRecord | null = null;
let biometricsHydrationUid: string | null = null;
let pendingAutoUnlockUid: string | null = null;
let pendingAutoUnlockPromise: Promise<boolean> | null = null;

const stateListeners = new Set<() => void>();

function notifyCryptoStateChanged(): void {
  stateListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  });
}

function openBiometricsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof globalThis.indexedDB === 'undefined') {
      reject(new Error('IndexedDB non disponibile'));
      return;
    }
    const req = globalThis.indexedDB.open(BIOMETRICS_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(BIOMETRICS_IDB_STORE)) {
        db.createObjectStore(BIOMETRICS_IDB_STORE, { keyPath: 'uid' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Errore apertura archivio biometria'));
  });
}

async function idbGetBiometricRecord(uid: string): Promise<StoredBiometricRecord | null> {
  try {
    const db = await openBiometricsDb();
    return await new Promise<StoredBiometricRecord | null>((resolve) => {
      const tx = db.transaction(BIOMETRICS_IDB_STORE, 'readonly');
      const store = tx.objectStore(BIOMETRICS_IDB_STORE);
      const req = store.get(uid);
      req.onsuccess = () => {
        const res = req.result as StoredBiometricRecord | undefined;
        resolve(res && res.uid === uid && res.credentialIdB64 ? res : null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function idbPutBiometricRecord(record: StoredBiometricRecord): Promise<void> {
  const db = await openBiometricsDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(BIOMETRICS_IDB_STORE, 'readwrite');
    const store = tx.objectStore(BIOMETRICS_IDB_STORE);
    store.put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Errore salvataggio credenziale biometrica'));
  });
}

async function idbDeleteBiometricRecord(uid: string): Promise<void> {
  try {
    const db = await openBiometricsDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(BIOMETRICS_IDB_STORE, 'readwrite');
      tx.objectStore(BIOMETRICS_IDB_STORE).delete(uid);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore cleanup errors
  }
}

function openSessionDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof globalThis.indexedDB === 'undefined') {
      reject(new Error('IndexedDB non disponibile'));
      return;
    }
    const req = globalThis.indexedDB.open(SESSION_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SESSION_IDB_STORE)) {
        db.createObjectStore(SESSION_IDB_STORE, { keyPath: 'uid' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Errore apertura sessione Vault'));
  });
}

async function idbGetSessionKey(uid: string): Promise<CryptoKey | null> {
  try {
    const db = await openSessionDb();
    return await new Promise<CryptoKey | null>((resolve) => {
      const tx = db.transaction(SESSION_IDB_STORE, 'readonly');
      const req = tx.objectStore(SESSION_IDB_STORE).get(uid);
      req.onsuccess = () => {
        const res = req.result as StoredSessionRecord | undefined;
        resolve(res && res.uid === uid && res.masterKey ? res.masterKey : null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function idbPutSessionKey(uid: string, masterKey: CryptoKey): Promise<void> {
  try {
    const db = await openSessionDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(SESSION_IDB_STORE, 'readwrite');
      const rec: StoredSessionRecord = {
        uid,
        masterKey,
        updatedAtMs: Date.now(),
      };
      tx.objectStore(SESSION_IDB_STORE).put(rec);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // non-blocking
  }
}

export async function clearVaultDeviceSession(uid?: string | null): Promise<void> {
  try {
    const db = await openSessionDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(SESSION_IDB_STORE, 'readwrite');
      const store = tx.objectStore(SESSION_IDB_STORE);
      if (uid) {
        store.delete(uid);
      } else {
        store.clear();
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore cleanup errors
  }
}

export async function refreshVaultBiometricsState(uid: string | null): Promise<void> {
  if (!uid) {
    const changed = Boolean(cachedBiometricRecord);
    cachedBiometricRecord = null;
    biometricsHydrationUid = null;
    if (changed) notifyCryptoStateChanged();
    return;
  }

  let supported = detectBiometricsSupportSync();
  if (
    supported &&
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
  ) {
    try {
      supported = await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch {
      // Keep base sync support status if platform query fails
    }
  }

  const record = supported ? await idbGetBiometricRecord(uid) : null;
  if (activeConfigUid && activeConfigUid !== uid) {
    return;
  }

  const prevSupported = biometricsSupportedFlag;
  const prevEnrolled = Boolean(cachedBiometricRecord);
  const prevCredId = cachedBiometricRecord?.credentialIdB64 || '';

  biometricsSupportedFlag = supported;
  cachedBiometricRecord = record;

  if (
    prevSupported !== supported ||
    prevEnrolled !== Boolean(record) ||
    prevCredId !== (record?.credentialIdB64 || '')
  ) {
    notifyCryptoStateChanged();
  }
}

export function canPromptVaultBiometricsNow(uid?: string | null): boolean {
  const targetUid = uid || activeConfigUid;
  return Boolean(
    targetUid &&
      biometricsSupportedFlag &&
      activeConfig &&
      cachedBiometricRecord &&
      cachedBiometricRecord.uid === targetUid
  );
}

function clearIdleTimer(): void {
  if (idleTimerId !== null) {
    clearTimeout(idleTimerId);
    idleTimerId = null;
  }
}

function scheduleIdleAutoLock(): void {
  clearIdleTimer();
  if (!activeMasterKey) return;
  if (activeConfig?.accountAutoUnlock !== false) return;
  const mins = activeConfig?.autoLockMinutes ?? DEFAULT_AUTO_LOCK_MINUTES;
  if (!Number.isFinite(mins) || mins <= 0) return;
  idleTimerId = setTimeout(() => {
    lockVaultCrypto();
  }, mins * 60_000);
}

export function touchVaultCryptoActivity(): void {
  if (!activeMasterKey) return;
  lastActivityAtMs = Date.now();
  scheduleIdleAutoLock();
}

function hasCompleteSealConfig(cfg: VaultE2eeConfig | null | undefined): boolean {
  return Boolean(
    cfg &&
      cfg.sealPublicKeyJwk &&
      cfg.sealPrivateKeyIv &&
      cfg.sealWrappedPrivateKey
  );
}

function hasCompleteAccountWrap(cfg: VaultE2eeConfig | null | undefined): boolean {
  return Boolean(
    cfg &&
      cfg.accountWrapSalt &&
      cfg.accountWrapIv &&
      cfg.wrappedKeyAccount
  );
}

function hasPassphraseProtection(cfg: VaultE2eeConfig | null | undefined): boolean {
  return Boolean(
    cfg &&
      cfg.saltPassphrase &&
      cfg.ivPassphrase &&
      cfg.wrappedKeyPassphrase
  );
}

export function canEncryptVaultFilesNow(uid?: string | null): boolean {
  if (!activeConfig) return false;
  if (uid && activeConfigUid && activeConfigUid !== uid) return false;
  if (activeMasterKey && (!uid || !activeKeyUid || activeKeyUid === uid)) {
    return true;
  }
  return hasCompleteSealConfig(activeConfig);
}

export function needsVaultSealKeyUpgrade(): boolean {
  return Boolean(activeConfig && !hasCompleteSealConfig(activeConfig));
}

export function needsVaultAccountAutoUpgrade(): boolean {
  if (!activeConfig) return false;
  if (!hasCompleteSealConfig(activeConfig)) return true;
  return activeConfig.accountAutoUnlock !== false && !hasCompleteAccountWrap(activeConfig);
}

export function getVaultCryptoState(): VaultCryptoStateSnapshot {
  const currentUid = activeKeyUid || activeConfigUid;
  return {
    configured: Boolean(activeConfig),
    unlocked: Boolean(activeMasterKey),
    canEncryptWhileLocked: hasCompleteSealConfig(activeConfig),
    accountAutoUnlock: activeConfig ? activeConfig.accountAutoUnlock !== false : true,
    hasPassphrase: hasPassphraseProtection(activeConfig),
    uid: currentUid,
    autoLockMinutes: activeConfig?.autoLockMinutes ?? DEFAULT_AUTO_LOCK_MINUTES,
    lastActivityAtMs,
    biometricsSupported: biometricsSupportedFlag,
    biometricsEnrolled: Boolean(
      currentUid && cachedBiometricRecord && cachedBiometricRecord.uid === currentUid
    ),
  };
}

export function subscribeVaultCryptoState(listener: () => void): () => void {
  stateListeners.add(listener);
  return () => {
    stateListeners.delete(listener);
  };
}

export function lockVaultCrypto(): void {
  clearIdleTimer();
  const prevUid = activeKeyUid;
  const wasUnlocked = Boolean(activeMasterKey);
  activeMasterKey = null;
  activeKeyUid = null;
  lastActivityAtMs = null;
  if (prevUid && activeConfig?.accountAutoUnlock === false) {
    void clearVaultDeviceSession(prevUid);
  }
  if (wasUnlocked) {
    notifyCryptoStateChanged();
  }
}

function deriveAccountWrapSecret(uid: string): string {
  return `${uid}::${ACCOUNT_WRAP_PEPPER}`;
}

async function tryAutoUnlockVaultForAccount(
  uid: string,
  cfg: VaultE2eeConfig
): Promise<boolean> {
  if (activeMasterKey && activeKeyUid === uid) return true;
  if (cfg.accountAutoUnlock === false) return false;
  if (pendingAutoUnlockPromise && pendingAutoUnlockUid === uid) {
    return pendingAutoUnlockPromise;
  }

  const run = (async (): Promise<boolean> => {
    try {
      const sessionKey = await idbGetSessionKey(uid);
      if (sessionKey) {
        const ok = await verifyMasterKey(sessionKey, cfg.verifierIv, cfg.verifierCipher);
        if (ok && activeConfigUid === uid) {
          activeMasterKey = sessionKey;
          activeKeyUid = uid;
          lastActivityAtMs = Date.now();
          scheduleIdleAutoLock();
          notifyCryptoStateChanged();
          return true;
        }
      }

      if (hasCompleteAccountWrap(cfg)) {
        const unwrapped = await unwrapMasterKeyWithSecret(
          deriveAccountWrapSecret(uid),
          cfg.accountWrapSalt!,
          cfg.accountWrapIv!,
          cfg.wrappedKeyAccount!,
          ACCOUNT_WRAP_ITERATIONS
        );
        const ok = await verifyMasterKey(unwrapped, cfg.verifierIv, cfg.verifierCipher);
        if (ok && activeConfigUid === uid) {
          activeMasterKey = unwrapped;
          activeKeyUid = uid;
          lastActivityAtMs = Date.now();
          await idbPutSessionKey(uid, unwrapped);
          scheduleIdleAutoLock();
          notifyCryptoStateChanged();
          return true;
        }
      }
      return false;
    } catch {
      return false;
    } finally {
      if (pendingAutoUnlockUid === uid) {
        pendingAutoUnlockPromise = null;
        pendingAutoUnlockUid = null;
      }
    }
  })();

  pendingAutoUnlockUid = uid;
  pendingAutoUnlockPromise = run;
  return run;
}

export async function waitForPendingAccountAutoUnlock(uid?: string | null): Promise<boolean> {
  const targetUid = uid || activeConfigUid;
  if (!targetUid) return false;
  if (activeMasterKey && activeKeyUid === targetUid) return true;
  if (pendingAutoUnlockPromise && pendingAutoUnlockUid === targetUid) {
    return pendingAutoUnlockPromise;
  }
  if (activeConfig && activeConfigUid === targetUid && activeConfig.accountAutoUnlock !== false) {
    return tryAutoUnlockVaultForAccount(targetUid, activeConfig);
  }
  return false;
}

export function syncVaultE2eeContextFromArticles(
  uid: string | null,
  articles: HomeArticleRecord[]
): void {
  if (!uid) {
    const changed = Boolean(
      activeMasterKey || activeConfig || activeConfigUid || cachedBiometricRecord
    );
    clearIdleTimer();
    activeMasterKey = null;
    activeKeyUid = null;
    activeConfig = null;
    activeConfigUid = null;
    lastActivityAtMs = null;
    cachedBiometricRecord = null;
    biometricsHydrationUid = null;
    pendingAutoUnlockUid = null;
    pendingAutoUnlockPromise = null;
    if (changed) notifyCryptoStateChanged();
    return;
  }

  if (activeKeyUid && activeKeyUid !== uid) {
    clearIdleTimer();
    activeMasterKey = null;
    activeKeyUid = null;
    lastActivityAtMs = null;
  }

  const parsed = articleToVaultE2eeConfig(articles);
  const prevJson = activeConfig ? JSON.stringify(activeConfig) : '';
  const nextJson = parsed ? JSON.stringify(parsed) : '';
  if (activeConfigUid !== uid || prevJson !== nextJson) {
    activeConfigUid = uid;
    activeConfig = parsed;
    if (!parsed && activeMasterKey) {
      clearIdleTimer();
      activeMasterKey = null;
      activeKeyUid = null;
      lastActivityAtMs = null;
    }
    notifyCryptoStateChanged();
  }

  if (parsed && parsed.accountAutoUnlock !== false && (!activeMasterKey || activeKeyUid !== uid)) {
    void tryAutoUnlockVaultForAccount(uid, parsed);
  }

  if (biometricsHydrationUid !== uid) {
    biometricsHydrationUid = uid;
    if (cachedBiometricRecord && cachedBiometricRecord.uid !== uid) {
      cachedBiometricRecord = null;
    }
    void refreshVaultBiometricsState(uid);
  }
}

// ---------- Encoding & WebCrypto Primitives ----------

function requireSubtleCrypto(): SubtleCrypto {
  if (typeof globalThis.crypto === 'undefined' || !globalThis.crypto.subtle) {
    throw new Error(
      'Web Crypto API non disponibile: usa una connessione HTTPS sicura per cifrare i documenti.'
    );
  }
  return globalThis.crypto.subtle;
}

function bytesToBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  const sliceSize = 0x8000;
  for (let i = 0; i < bytes.length; i += sliceSize) {
    const sub = bytes.subarray(i, Math.min(i + sliceSize, bytes.length));
    parts.push(String.fromCharCode(...sub));
  }
  return btoa(parts.join(''));
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function toExactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  if (
    bytes.byteOffset === 0 &&
    bytes.byteLength === bytes.buffer.byteLength &&
    bytes.buffer instanceof ArrayBuffer
  ) {
    return bytes.buffer;
  }
  return bytes.slice().buffer;
}

function randomBytes(length: number): Uint8Array {
  const buf = new Uint8Array(length);
  globalThis.crypto.getRandomValues(buf);
  return buf;
}

async function deriveWrappingKey(
  secret: string,
  salt: Uint8Array,
  iterations = PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  const subtle = requireSubtleCrypto();
  const encoder = new TextEncoder();
  const baseKey = await subtle.importKey(
    'raw',
    encoder.encode(secret),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toExactArrayBuffer(salt),
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['wrapKey', 'unwrapKey']
  );
}

async function wrapMasterKeyWithSecret(
  masterKey: CryptoKey,
  secret: string,
  iterations = PBKDF2_ITERATIONS
): Promise<{ salt: string; iv: string; wrappedKey: string }> {
  const subtle = requireSubtleCrypto();
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const kek = await deriveWrappingKey(secret, salt, iterations);
  const wrapped = await subtle.wrapKey('raw', masterKey, kek, {
    name: 'AES-GCM',
    iv: toExactArrayBuffer(iv),
  });
  return {
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    wrappedKey: bytesToBase64(new Uint8Array(wrapped)),
  };
}

async function unwrapMasterKeyWithSecret(
  secret: string,
  saltB64: string,
  ivB64: string,
  wrappedKeyB64: string,
  iterations = PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  const subtle = requireSubtleCrypto();
  const salt = base64ToBytes(saltB64);
  const iv = base64ToBytes(ivB64);
  const wrapped = base64ToBytes(wrappedKeyB64);
  const kek = await deriveWrappingKey(secret, salt, iterations);
  return subtle.unwrapKey(
    'raw',
    toExactArrayBuffer(wrapped),
    kek,
    {
      name: 'AES-GCM',
      iv: toExactArrayBuffer(iv),
    },
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

async function verifyMasterKey(
  key: CryptoKey,
  verifierIvB64: string,
  verifierCipherB64: string
): Promise<boolean> {
  try {
    const subtle = requireSubtleCrypto();
    const decrypted = await subtle.decrypt(
      { name: 'AES-GCM', iv: toExactArrayBuffer(base64ToBytes(verifierIvB64)) },
      key,
      toExactArrayBuffer(base64ToBytes(verifierCipherB64))
    );
    const decoded = new TextDecoder().decode(decrypted);
    return decoded === VERIFIER_PLAINTEXT;
  } catch {
    return false;
  }
}

export function normalizeRecoveryKeyInput(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

function generateFormattedRecoveryKey(): string {
  // 24 chars base32-like unambiguous alphabet (120+ bits entropy) -> 6 groups of 4
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const rand = randomBytes(24);
  let raw = '';
  for (let i = 0; i < 24; i++) {
    raw += alphabet[rand[i] % alphabet.length];
  }
  return raw.match(/.{1,4}/g)?.join('-') || raw;
}

// ---------- Setup, Unlock, Rotate Password ----------

async function generateSealKeyPairWrapped(masterKey: CryptoKey): Promise<{
  sealPublicKeyJwk: JsonWebKey;
  sealPrivateKeyIv: string;
  sealWrappedPrivateKey: string;
}> {
  const subtle = requireSubtleCrypto();
  const keyPair = (await subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  )) as CryptoKeyPair;

  const [publicJwk, privatePkcs8] = await Promise.all([
    subtle.exportKey('jwk', keyPair.publicKey),
    subtle.exportKey('pkcs8', keyPair.privateKey),
  ]);

  const iv = randomBytes(12);
  const wrappedPriv = await subtle.encrypt(
    { name: 'AES-GCM', iv: toExactArrayBuffer(iv) },
    masterKey,
    privatePkcs8
  );

  return {
    sealPublicKeyJwk: publicJwk,
    sealPrivateKeyIv: bytesToBase64(iv),
    sealWrappedPrivateKey: bytesToBase64(new Uint8Array(wrappedPriv)),
  };
}

async function unwrapSealPrivateKey(
  masterKey: CryptoKey,
  cfg: VaultE2eeConfig
): Promise<CryptoKey> {
  if (!cfg.sealPrivateKeyIv || !cfg.sealWrappedPrivateKey) {
    throw new Error('Chiave privata Sealed-Box mancante nella configurazione Vault.');
  }
  const subtle = requireSubtleCrypto();
  const privPkcs8 = await subtle.decrypt(
    { name: 'AES-GCM', iv: toExactArrayBuffer(base64ToBytes(cfg.sealPrivateKeyIv)) },
    masterKey,
    toExactArrayBuffer(base64ToBytes(cfg.sealWrappedPrivateKey))
  );
  return subtle.importKey(
    'pkcs8',
    privPkcs8,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveBits']
  );
}

async function deriveSealAesKey(
  localPrivateKey: CryptoKey,
  remotePublicKey: CryptoKey,
  ephemSpki: Uint8Array,
  usages: KeyUsage[]
): Promise<CryptoKey> {
  const subtle = requireSubtleCrypto();
  const sharedBits = await subtle.deriveBits(
    { name: 'ECDH', public: remotePublicKey },
    localPrivateKey,
    256
  );
  const hkdfBase = await subtle.importKey('raw', sharedBits, 'HKDF', false, ['deriveKey']);
  return subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: toExactArrayBuffer(ephemSpki),
      info: new TextEncoder().encode(SEAL_HKDF_INFO),
    },
    hkdfBase,
    { name: 'AES-GCM', length: 256 },
    false,
    usages
  );
}

export async function upgradeActiveVaultConfigWithSealKey(
  uid: string
): Promise<VaultE2eeConfig | null> {
  return upgradeUnlockedVaultToAccountAuto(uid);
}

export async function upgradeUnlockedVaultToAccountAuto(
  uid: string
): Promise<VaultE2eeConfig | null> {
  if (!activeConfig || !activeMasterKey || activeKeyUid !== uid) {
    return null;
  }
  const needSeal = !hasCompleteSealConfig(activeConfig);
  const wantAccountAuto = activeConfig.accountAutoUnlock !== false;
  const needAccountWrap = wantAccountAuto && !hasCompleteAccountWrap(activeConfig);
  if (!needSeal && !needAccountWrap) {
    return null;
  }

  const [sealFields, accountWrapped] = await Promise.all([
    needSeal ? generateSealKeyPairWrapped(activeMasterKey) : Promise.resolve(null),
    needAccountWrap
      ? wrapMasterKeyWithSecret(
          activeMasterKey,
          deriveAccountWrapSecret(uid),
          ACCOUNT_WRAP_ITERATIONS
        )
      : Promise.resolve(null),
  ]);

  const nextConfig: VaultE2eeConfig = {
    ...activeConfig,
    ...(sealFields || {}),
    ...(accountWrapped
      ? {
          accountAutoUnlock: true,
          accountWrapSalt: accountWrapped.salt,
          accountWrapIv: accountWrapped.iv,
          wrappedKeyAccount: accountWrapped.wrappedKey,
          autoLockMinutes: 0,
        }
      : {}),
    updatedAtMs: Date.now(),
  };

  activeConfig = nextConfig;
  activeConfigUid = uid;
  if (nextConfig.accountAutoUnlock !== false) {
    await idbPutSessionKey(uid, activeMasterKey);
  }
  scheduleIdleAutoLock();
  notifyCryptoStateChanged();
  return nextConfig;
}

export async function createGoogleAccountVaultSetup(params: {
  uid: string;
}): Promise<{ config: VaultE2eeConfig }> {
  const subtle = requireSubtleCrypto();
  const masterKey = (await subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  )) as CryptoKey;

  const [accountWrapped, sealFields] = await Promise.all([
    wrapMasterKeyWithSecret(
      masterKey,
      deriveAccountWrapSecret(params.uid),
      ACCOUNT_WRAP_ITERATIONS
    ),
    generateSealKeyPairWrapped(masterKey),
  ]);

  const verifierIv = randomBytes(12);
  const verifierCipher = await subtle.encrypt(
    { name: 'AES-GCM', iv: toExactArrayBuffer(verifierIv) },
    masterKey,
    new TextEncoder().encode(VERIFIER_PLAINTEXT)
  );

  const config: VaultE2eeConfig = {
    version: 1,
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    accountAutoUnlock: true,
    accountWrapSalt: accountWrapped.salt,
    accountWrapIv: accountWrapped.iv,
    wrappedKeyAccount: accountWrapped.wrappedKey,
    verifierIv: bytesToBase64(verifierIv),
    verifierCipher: bytesToBase64(new Uint8Array(verifierCipher)),
    sealPublicKeyJwk: sealFields.sealPublicKeyJwk,
    sealPrivateKeyIv: sealFields.sealPrivateKeyIv,
    sealWrappedPrivateKey: sealFields.sealWrappedPrivateKey,
    autoLockMinutes: 0,
    updatedAtMs: Date.now(),
  };

  activeConfig = config;
  activeConfigUid = params.uid;
  activeMasterKey = masterKey;
  activeKeyUid = params.uid;
  lastActivityAtMs = Date.now();
  await idbPutSessionKey(params.uid, masterKey);
  scheduleIdleAutoLock();
  notifyCryptoStateChanged();

  return { config };
}

export async function createVaultE2eeSetup(params: {
  uid: string;
  passphrase: string;
  autoLockMinutes?: number;
  accountAutoUnlock?: boolean;
}): Promise<{ config: VaultE2eeConfig; recoveryKey: string }> {
  const subtle = requireSubtleCrypto();
  const cleanPass = params.passphrase;
  if (cleanPass.length < 6) {
    throw new Error('La chiave segreta deve avere almeno 6 caratteri.');
  }

  const masterKey = (await subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  )) as CryptoKey;

  const recoveryKeyFormatted = generateFormattedRecoveryKey();
  const recoveryNormalized = normalizeRecoveryKeyInput(recoveryKeyFormatted);
  const enableAuto = params.accountAutoUnlock !== false;

  const [passWrapped, recWrapped, sealFields, accountWrapped] = await Promise.all([
    wrapMasterKeyWithSecret(masterKey, cleanPass, PBKDF2_ITERATIONS),
    wrapMasterKeyWithSecret(masterKey, recoveryNormalized, PBKDF2_ITERATIONS),
    generateSealKeyPairWrapped(masterKey),
    enableAuto
      ? wrapMasterKeyWithSecret(
          masterKey,
          deriveAccountWrapSecret(params.uid),
          ACCOUNT_WRAP_ITERATIONS
        )
      : Promise.resolve(null),
  ]);

  const verifierIv = randomBytes(12);
  const verifierCipher = await subtle.encrypt(
    { name: 'AES-GCM', iv: toExactArrayBuffer(verifierIv) },
    masterKey,
    new TextEncoder().encode(VERIFIER_PLAINTEXT)
  );

  const config: VaultE2eeConfig = {
    version: 1,
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    saltPassphrase: passWrapped.salt,
    ivPassphrase: passWrapped.iv,
    wrappedKeyPassphrase: passWrapped.wrappedKey,
    saltRecovery: recWrapped.salt,
    ivRecovery: recWrapped.iv,
    wrappedKeyRecovery: recWrapped.wrappedKey,
    accountAutoUnlock: enableAuto,
    ...(accountWrapped
      ? {
          accountWrapSalt: accountWrapped.salt,
          accountWrapIv: accountWrapped.iv,
          wrappedKeyAccount: accountWrapped.wrappedKey,
        }
      : {}),
    verifierIv: bytesToBase64(verifierIv),
    verifierCipher: bytesToBase64(new Uint8Array(verifierCipher)),
    sealPublicKeyJwk: sealFields.sealPublicKeyJwk,
    sealPrivateKeyIv: sealFields.sealPrivateKeyIv,
    sealWrappedPrivateKey: sealFields.sealWrappedPrivateKey,
    autoLockMinutes: enableAuto
      ? 0
      : Math.max(1, Math.min(120, params.autoLockMinutes ?? DEFAULT_MANUAL_AUTO_LOCK_MINUTES)),
    updatedAtMs: Date.now(),
  };

  activeConfig = config;
  activeConfigUid = params.uid;
  activeMasterKey = masterKey;
  activeKeyUid = params.uid;
  lastActivityAtMs = Date.now();
  cachedBiometricRecord = null;
  void idbDeleteBiometricRecord(params.uid);
  if (enableAuto) {
    await idbPutSessionKey(params.uid, masterKey);
  }
  scheduleIdleAutoLock();
  notifyCryptoStateChanged();

  return { config, recoveryKey: recoveryKeyFormatted };
}

// ---------- WebAuthn Face ID / Touch ID Biometrics ----------

async function derivePrfAesWrappingKey(
  prfOutput: ArrayBuffer,
  salt: Uint8Array
): Promise<CryptoKey> {
  const subtle = requireSubtleCrypto();
  const baseKey = await subtle.importKey('raw', prfOutput, 'HKDF', false, ['deriveKey']);
  return subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: toExactArrayBuffer(salt),
      info: new TextEncoder().encode('my-home-vault-prf-v1'),
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['wrapKey', 'unwrapKey']
  );
}

function isWebAuthnCancelledError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = (err as { name?: string }).name || '';
  return name === 'NotAllowedError' || name === 'AbortError';
}

export class VaultBiometricCancelledError extends Error {
  constructor(message = 'Verifica biometrica annullata o non riuscita.') {
    super(message);
    this.name = 'VaultBiometricCancelledError';
  }
}

export async function enrollVaultBiometrics(params: {
  uid: string;
  userDisplayName?: string | null;
}): Promise<void> {
  if (!biometricsSupportedFlag || typeof navigator === 'undefined' || !navigator.credentials?.create) {
    throw new Error('Face ID / Touch ID non è supportato su questo browser o dispositivo.');
  }
  const masterKey = activeMasterKey;
  if (!masterKey || activeKeyUid !== params.uid) {
    throw new VaultLockedError('locked');
  }

  // Build parameters synchronously BEFORE calling navigator.credentials.create()
  // so iOS Safari / WebKit retains the transient user tap gesture!
  const challenge = randomBytes(32);
  const userId = randomBytes(16);
  const prfSalt = randomBytes(32);

  let cred: PublicKeyCredential | null = null;
  try {
    cred = (await navigator.credentials.create({
      publicKey: {
        challenge: toExactArrayBuffer(challenge),
        rp: { name: 'my-home Vault' },
        user: {
          id: toExactArrayBuffer(userId),
          name: params.userDisplayName || params.uid,
          displayName: params.userDisplayName || 'Proprietario my-home',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60_000,
        extensions: {
          prf: {
            eval: {
              first: toExactArrayBuffer(prfSalt),
            },
          },
        } as AuthenticationExtensionsClientInputs,
      },
    })) as PublicKeyCredential | null;
  } catch (err) {
    if (isWebAuthnCancelledError(err)) {
      throw new VaultBiometricCancelledError(
        'Attivazione Face ID / Touch ID annullata.'
      );
    }
    throw err instanceof Error
      ? err
      : new Error('Impossibile registrare Face ID / Touch ID su questo dispositivo.');
  }

  if (!cred || !cred.rawId) {
    throw new Error('Credenziale biometrica non creata.');
  }

  const subtle = requireSubtleCrypto();
  const iv = randomBytes(12);
  const credentialIdB64 = bytesToBase64(new Uint8Array(cred.rawId));
  const extResults =
    typeof cred.getClientExtensionResults === 'function'
      ? (cred.getClientExtensionResults() as {
          prf?: { enabled?: boolean; results?: { first?: ArrayBuffer } };
        })
      : undefined;
  const prfFirst = extResults?.prf?.results?.first;

  let record: StoredBiometricRecord;
  if (prfFirst && prfFirst.byteLength >= 16) {
    const kek = await derivePrfAesWrappingKey(prfFirst, prfSalt);
    const wrapped = await subtle.wrapKey('raw', masterKey, kek, {
      name: 'AES-GCM',
      iv: toExactArrayBuffer(iv),
    });
    record = {
      uid: params.uid,
      credentialIdB64,
      mode: 'prf',
      prfSaltB64: bytesToBase64(prfSalt),
      wrappedMasterKeyB64: bytesToBase64(new Uint8Array(wrapped)),
      wrapIvB64: bytesToBase64(iv),
      createdAtMs: Date.now(),
    };
  } else {
    // Non-extractable AES-GCM wrapping key persisted via IndexedDB structured clone,
    // strictly gated behind a verified Face ID / Touch ID WebAuthn assertion.
    const wrappingKey = (await subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      false,
      ['wrapKey', 'unwrapKey']
    )) as CryptoKey;
    const wrapped = await subtle.wrapKey('raw', masterKey, wrappingKey, {
      name: 'AES-GCM',
      iv: toExactArrayBuffer(iv),
    });
    record = {
      uid: params.uid,
      credentialIdB64,
      mode: 'idb-wrapping-key',
      wrappingKey,
      wrappedMasterKeyB64: bytesToBase64(new Uint8Array(wrapped)),
      wrapIvB64: bytesToBase64(iv),
      createdAtMs: Date.now(),
    };
  }

  await idbPutBiometricRecord(record);
  cachedBiometricRecord = record;
  notifyCryptoStateChanged();
}

export async function unlockVaultWithBiometrics(params: {
  uid: string;
  config?: VaultE2eeConfig | null;
}): Promise<void> {
  // Read cached record & config synchronously BEFORE calling navigator.credentials.get()
  // so iOS Safari recognizes the user tap gesture immediately!
  const record = cachedBiometricRecord;
  const cfg = params.config || activeConfig;
  if (
    !biometricsSupportedFlag ||
    typeof navigator === 'undefined' ||
    !navigator.credentials?.get ||
    !record ||
    record.uid !== params.uid ||
    !cfg
  ) {
    throw new Error('Sblocco biometrico non attivo su questo dispositivo.');
  }

  const challenge = randomBytes(32);
  const credentialIdBytes = base64ToBytes(record.credentialIdB64);
  const prfSaltBytes = record.prfSaltB64 ? base64ToBytes(record.prfSaltB64) : null;

  const publicKeyOptions: PublicKeyCredentialRequestOptions = {
    challenge: toExactArrayBuffer(challenge),
    allowCredentials: [
      {
        type: 'public-key',
        id: toExactArrayBuffer(credentialIdBytes),
      },
    ],
    userVerification: 'required',
    timeout: 60_000,
    ...(record.mode === 'prf' && prfSaltBytes
      ? {
          extensions: {
            prf: {
              eval: {
                first: toExactArrayBuffer(prfSaltBytes),
              },
            },
          } as AuthenticationExtensionsClientInputs,
        }
      : {}),
  };

  let assertion: PublicKeyCredential | null = null;
  try {
    assertion = (await navigator.credentials.get({
      publicKey: publicKeyOptions,
    })) as PublicKeyCredential | null;
  } catch (err) {
    if (isWebAuthnCancelledError(err)) {
      throw new VaultBiometricCancelledError();
    }
    throw err instanceof Error
      ? err
      : new Error('Verifica biometrica non riuscita.');
  }

  if (!assertion) {
    throw new VaultBiometricCancelledError();
  }

  const subtle = requireSubtleCrypto();
  let kek: CryptoKey;
  if (record.mode === 'prf') {
    const extResults =
      typeof assertion.getClientExtensionResults === 'function'
        ? (assertion.getClientExtensionResults() as {
            prf?: { results?: { first?: ArrayBuffer } };
          })
        : undefined;
    const prfFirst = extResults?.prf?.results?.first;
    if (!prfFirst || !prfSaltBytes) {
      throw new Error('Estensione biometrica PRF non restituita dal dispositivo.');
    }
    kek = await derivePrfAesWrappingKey(prfFirst, prfSaltBytes);
  } else if (record.wrappingKey) {
    kek = record.wrappingKey;
  } else {
    await disableVaultBiometrics(params.uid);
    throw new Error('Credenziale biometrica locale incompleta: sblocca con la chiave.');
  }

  let unwrapped: CryptoKey;
  try {
    unwrapped = await subtle.unwrapKey(
      'raw',
      toExactArrayBuffer(base64ToBytes(record.wrappedMasterKeyB64)),
      kek,
      {
        name: 'AES-GCM',
        iv: toExactArrayBuffer(base64ToBytes(record.wrapIvB64)),
      },
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );
  } catch {
    await disableVaultBiometrics(params.uid);
    throw new Error(
      'Chiave biometrica locale non più compatibile: inserisci la Chiave Segreta Vault.'
    );
  }

  const ok = await verifyMasterKey(unwrapped, cfg.verifierIv, cfg.verifierCipher);
  if (!ok) {
    await disableVaultBiometrics(params.uid);
    throw new Error(
      'La Chiave Segreta Vault è cambiata su un altro dispositivo: inserisci la chiave aggiornata.'
    );
  }

  activeConfig = cfg;
  activeConfigUid = params.uid;
  activeMasterKey = unwrapped;
  activeKeyUid = params.uid;
  lastActivityAtMs = Date.now();
  if (cfg.accountAutoUnlock !== false) {
    await idbPutSessionKey(params.uid, unwrapped);
  }
  scheduleIdleAutoLock();
  notifyCryptoStateChanged();
}

export async function disableVaultBiometrics(uid: string | null): Promise<void> {
  if (!uid) return;
  if (cachedBiometricRecord?.uid === uid) {
    cachedBiometricRecord = null;
  }
  await idbDeleteBiometricRecord(uid);
  notifyCryptoStateChanged();
}

export async function unlockVaultWithPassphrase(params: {
  uid: string;
  config: VaultE2eeConfig;
  passphrase: string;
}): Promise<void> {
  const cleanPass = params.passphrase;
  if (!cleanPass) {
    throw new Error('Inserisci la Chiave Segreta Vault.');
  }
  if (
    !params.config.saltPassphrase ||
    !params.config.ivPassphrase ||
    !params.config.wrappedKeyPassphrase
  ) {
    throw new Error('Questo Vault usa l’accesso automatico con Account Google senza chiave manuale.');
  }

  let unwrapped: CryptoKey;
  try {
    unwrapped = await unwrapMasterKeyWithSecret(
      cleanPass,
      params.config.saltPassphrase,
      params.config.ivPassphrase,
      params.config.wrappedKeyPassphrase,
      params.config.iterations || PBKDF2_ITERATIONS
    );
  } catch {
    throw new Error('Chiave Segreta Vault non corretta.');
  }

  const ok = await verifyMasterKey(
    unwrapped,
    params.config.verifierIv,
    params.config.verifierCipher
  );
  if (!ok) {
    throw new Error('Chiave Segreta Vault non valida.');
  }

  activeConfig = params.config;
  activeConfigUid = params.uid;
  activeMasterKey = unwrapped;
  activeKeyUid = params.uid;
  lastActivityAtMs = Date.now();
  if (params.config.accountAutoUnlock !== false) {
    await idbPutSessionKey(params.uid, unwrapped);
  }
  scheduleIdleAutoLock();
  notifyCryptoStateChanged();
}

export async function unlockVaultWithRecoveryKey(params: {
  uid: string;
  config: VaultE2eeConfig;
  recoveryKey: string;
}): Promise<void> {
  const normalized = normalizeRecoveryKeyInput(params.recoveryKey);
  if (normalized.length < 16) {
    throw new Error('Chiave di emergenza non valida.');
  }
  if (
    !params.config.saltRecovery ||
    !params.config.ivRecovery ||
    !params.config.wrappedKeyRecovery
  ) {
    throw new Error('Chiave di emergenza non configurata per questo Vault.');
  }

  let unwrapped: CryptoKey;
  try {
    unwrapped = await unwrapMasterKeyWithSecret(
      normalized,
      params.config.saltRecovery,
      params.config.ivRecovery,
      params.config.wrappedKeyRecovery,
      params.config.iterations || PBKDF2_ITERATIONS
    );
  } catch {
    throw new Error('Chiave di emergenza non corretta.');
  }

  const ok = await verifyMasterKey(
    unwrapped,
    params.config.verifierIv,
    params.config.verifierCipher
  );
  if (!ok) {
    throw new Error('Chiave di emergenza non valida.');
  }

  activeConfig = params.config;
  activeConfigUid = params.uid;
  activeMasterKey = unwrapped;
  activeKeyUid = params.uid;
  lastActivityAtMs = Date.now();
  if (params.config.accountAutoUnlock !== false) {
    await idbPutSessionKey(params.uid, unwrapped);
  }
  scheduleIdleAutoLock();
  notifyCryptoStateChanged();
}

export async function changeVaultPassphrase(params: {
  uid: string;
  config: VaultE2eeConfig;
  newPassphrase: string;
  regenerateRecoveryKey?: boolean;
  accountAutoUnlock?: boolean;
  autoLockMinutes?: number;
}): Promise<{ config: VaultE2eeConfig; newRecoveryKey?: string }> {
  if (!activeMasterKey || activeKeyUid !== params.uid) {
    throw new VaultLockedError('locked');
  }
  if (params.newPassphrase.length < 6) {
    throw new Error('La nuova chiave deve avere almeno 6 caratteri.');
  }

  const passWrapped = await wrapMasterKeyWithSecret(
    activeMasterKey,
    params.newPassphrase,
    PBKDF2_ITERATIONS
  );

  let nextRecovery = {
    salt: params.config.saltRecovery,
    iv: params.config.ivRecovery,
    wrappedKey: params.config.wrappedKeyRecovery,
  };
  let generatedRecovery: string | undefined;
  if (params.regenerateRecoveryKey || !nextRecovery.salt || !nextRecovery.wrappedKey) {
    generatedRecovery = generateFormattedRecoveryKey();
    nextRecovery = await wrapMasterKeyWithSecret(
      activeMasterKey,
      normalizeRecoveryKeyInput(generatedRecovery),
      PBKDF2_ITERATIONS
    );
  }

  const nextAutoUnlock =
    typeof params.accountAutoUnlock === 'boolean'
      ? params.accountAutoUnlock
      : params.config.accountAutoUnlock !== false;

  const accountWrapped = nextAutoUnlock
    ? hasCompleteAccountWrap(params.config)
      ? {
          salt: params.config.accountWrapSalt!,
          iv: params.config.accountWrapIv!,
          wrappedKey: params.config.wrappedKeyAccount!,
        }
      : await wrapMasterKeyWithSecret(
          activeMasterKey,
          deriveAccountWrapSecret(params.uid),
          ACCOUNT_WRAP_ITERATIONS
        )
    : null;

  const nextConfig: VaultE2eeConfig = {
    ...params.config,
    iterations: PBKDF2_ITERATIONS,
    saltPassphrase: passWrapped.salt,
    ivPassphrase: passWrapped.iv,
    wrappedKeyPassphrase: passWrapped.wrappedKey,
    saltRecovery: nextRecovery.salt,
    ivRecovery: nextRecovery.iv,
    wrappedKeyRecovery: nextRecovery.wrappedKey,
    accountAutoUnlock: nextAutoUnlock,
    ...(nextAutoUnlock && accountWrapped
      ? {
          accountWrapSalt: accountWrapped.salt,
          accountWrapIv: accountWrapped.iv,
          wrappedKeyAccount: accountWrapped.wrappedKey,
        }
      : {
          accountWrapSalt: undefined,
          accountWrapIv: undefined,
          wrappedKeyAccount: undefined,
        }),
    autoLockMinutes: nextAutoUnlock
      ? 0
      : Math.max(
          1,
          Math.min(
            120,
            params.autoLockMinutes ??
              (params.config.autoLockMinutes > 0
                ? params.config.autoLockMinutes
                : DEFAULT_MANUAL_AUTO_LOCK_MINUTES)
          )
        ),
    updatedAtMs: Date.now(),
  };

  if (!nextAutoUnlock) {
    await clearVaultDeviceSession(params.uid);
  } else {
    await idbPutSessionKey(params.uid, activeMasterKey);
  }

  activeConfig = nextConfig;
  activeConfigUid = params.uid;
  touchVaultCryptoActivity();
  notifyCryptoStateChanged();
  return { config: nextConfig, newRecoveryKey: generatedRecovery };
}

export async function enableGoogleAccountAutoUnlock(uid: string): Promise<VaultE2eeConfig> {
  if (!activeConfig || !activeMasterKey || activeKeyUid !== uid) {
    throw new VaultLockedError('locked');
  }
  const accountWrapped = hasCompleteAccountWrap(activeConfig)
    ? {
        salt: activeConfig.accountWrapSalt!,
        iv: activeConfig.accountWrapIv!,
        wrappedKey: activeConfig.wrappedKeyAccount!,
      }
    : await wrapMasterKeyWithSecret(
        activeMasterKey,
        deriveAccountWrapSecret(uid),
        ACCOUNT_WRAP_ITERATIONS
      );
  const sealFields = hasCompleteSealConfig(activeConfig)
    ? {}
    : await generateSealKeyPairWrapped(activeMasterKey);

  const nextConfig: VaultE2eeConfig = {
    ...activeConfig,
    ...sealFields,
    accountAutoUnlock: true,
    accountWrapSalt: accountWrapped.salt,
    accountWrapIv: accountWrapped.iv,
    wrappedKeyAccount: accountWrapped.wrappedKey,
    autoLockMinutes: 0,
    updatedAtMs: Date.now(),
  };
  await idbPutSessionKey(uid, activeMasterKey);
  activeConfig = nextConfig;
  activeConfigUid = uid;
  scheduleIdleAutoLock();
  notifyCryptoStateChanged();
  return nextConfig;
}

export function updateVaultAutoLockLocal(minutes: number, uid?: string | null): VaultE2eeConfig | null {
  if (!activeConfig) return null;
  const clamped = minutes <= 0 ? 0 : Math.max(1, Math.min(120, Math.round(minutes)));
  const next: VaultE2eeConfig = {
    ...activeConfig,
    autoLockMinutes: clamped,
    updatedAtMs: Date.now(),
  };
  activeConfig = next;
  if (uid) activeConfigUid = uid;
  scheduleIdleAutoLock();
  notifyCryptoStateChanged();
  return next;
}

// ---------- Firestore HomeArticle serialization ----------

export function articleToVaultE2eeConfig(
  articles: HomeArticleRecord[]
): VaultE2eeConfig | null {
  const rawDoc = articles.find(
    (a) =>
      a.id === VAULT_E2EE_CONFIG_DOC_ID &&
      a.room === SYSTEM_ROOM_DOCUMENTS_CRYPTO
  );
  const rawJson = rawDoc?.manualExtractText || '';
  if (!rawJson.trim()) return null;
  try {
    const parsed = JSON.parse(rawJson) as Partial<VaultE2eeConfig>;
    if (parsed.version !== 1 || !parsed.verifierIv || !parsed.verifierCipher) {
      return null;
    }
    const hasPassFields = Boolean(
      parsed.saltPassphrase &&
        parsed.ivPassphrase &&
        parsed.wrappedKeyPassphrase &&
        parsed.saltRecovery &&
        parsed.ivRecovery &&
        parsed.wrappedKeyRecovery
    );
    const hasAccFields = Boolean(
      parsed.accountWrapSalt && parsed.accountWrapIv && parsed.wrappedKeyAccount
    );
    if (!hasPassFields && !hasAccFields) {
      return null;
    }
    const hasSealFields = Boolean(
      parsed.sealPublicKeyJwk &&
        typeof parsed.sealPublicKeyJwk === 'object' &&
        typeof parsed.sealPrivateKeyIv === 'string' &&
        parsed.sealPrivateKeyIv &&
        typeof parsed.sealWrappedPrivateKey === 'string' &&
        parsed.sealWrappedPrivateKey
    );
    const resolvedAccountAutoUnlock =
      typeof parsed.accountAutoUnlock === 'boolean' ? parsed.accountAutoUnlock : true;

    return {
      version: 1,
      kdf: 'PBKDF2-SHA256',
      iterations:
        typeof parsed.iterations === 'number' && parsed.iterations >= 100_000
          ? parsed.iterations
          : PBKDF2_ITERATIONS,
      ...(hasPassFields
        ? {
            saltPassphrase: parsed.saltPassphrase,
            ivPassphrase: parsed.ivPassphrase,
            wrappedKeyPassphrase: parsed.wrappedKeyPassphrase,
            saltRecovery: parsed.saltRecovery,
            ivRecovery: parsed.ivRecovery,
            wrappedKeyRecovery: parsed.wrappedKeyRecovery,
          }
        : {}),
      accountAutoUnlock: resolvedAccountAutoUnlock,
      ...(hasAccFields
        ? {
            accountWrapSalt: parsed.accountWrapSalt,
            accountWrapIv: parsed.accountWrapIv,
            wrappedKeyAccount: parsed.wrappedKeyAccount,
          }
        : {}),
      verifierIv: parsed.verifierIv,
      verifierCipher: parsed.verifierCipher,
      ...(hasSealFields
        ? {
            sealPublicKeyJwk: parsed.sealPublicKeyJwk,
            sealPrivateKeyIv: parsed.sealPrivateKeyIv,
            sealWrappedPrivateKey: parsed.sealWrappedPrivateKey,
          }
        : {}),
      autoLockMinutes:
        resolvedAccountAutoUnlock
          ? 0
          : typeof parsed.autoLockMinutes === 'number' && parsed.autoLockMinutes > 0
            ? parsed.autoLockMinutes
            : DEFAULT_MANUAL_AUTO_LOCK_MINUTES,
      updatedAtMs: typeof parsed.updatedAtMs === 'number' ? parsed.updatedAtMs : Date.now(),
    };
  } catch {
    return null;
  }
}

export function vaultE2eeConfigToArticlePayload(
  config: VaultE2eeConfig
): Omit<HomeArticleRecord, 'id'> {
  return {
    name: 'Configurazione Cifratura Vault E2EE',
    brand: 'my-home',
    model: 'vault_e2ee_v1',
    category: 'altro',
    room: SYSTEM_ROOM_DOCUMENTS_CRYPTO,
    familyWarranty: false,
    notes: 'Chiave avvolta client-side (zero-knowledge)',
    manualExtractText: JSON.stringify(config).slice(0, 11_800),
  };
}

export function getActiveVaultE2eeConfig(): VaultE2eeConfig | null {
  return activeConfig;
}

// ---------- Binary File Envelope Encryption / Decryption ----------

function isV1EnvelopeHead(bytes: Uint8Array): boolean {
  return (
    bytes.byteLength >= 33 &&
    bytes[0] === ENVELOPE_MAGIC[0] &&
    bytes[1] === ENVELOPE_MAGIC[1] &&
    bytes[2] === ENVELOPE_MAGIC[2] &&
    bytes[3] === ENVELOPE_MAGIC[3] &&
    bytes[4] === ENVELOPE_VERSION
  );
}

function isV2SealEnvelopeHead(bytes: Uint8Array): boolean {
  return (
    bytes.byteLength >= 5 &&
    bytes[0] === SEAL_ENVELOPE_MAGIC[0] &&
    bytes[1] === SEAL_ENVELOPE_MAGIC[1] &&
    bytes[2] === SEAL_ENVELOPE_MAGIC[2] &&
    bytes[3] === SEAL_ENVELOPE_MAGIC[3] &&
    bytes[4] === SEAL_ENVELOPE_VERSION
  );
}

export function isEncryptedVaultEnvelopeBytes(bytes: Uint8Array): boolean {
  if (isV1EnvelopeHead(bytes)) return true;
  if (isV2SealEnvelopeHead(bytes)) {
    if (bytes.byteLength < 7 + 32 + 12 + 16) return false;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const spkiLen = view.getUint16(5, false);
    return spkiLen >= 32 && 7 + spkiLen + 12 + 16 <= bytes.byteLength;
  }
  return false;
}

export async function isEncryptedVaultBlob(blob: Blob): Promise<boolean> {
  if (blob.size < 33) return false;
  try {
    const head = new Uint8Array(await blob.slice(0, 5).arrayBuffer());
    return (
      (head[0] === ENVELOPE_MAGIC[0] &&
        head[1] === ENVELOPE_MAGIC[1] &&
        head[2] === ENVELOPE_MAGIC[2] &&
        head[3] === ENVELOPE_MAGIC[3] &&
        head[4] === ENVELOPE_VERSION) ||
      (blob.size >= 67 &&
        head[0] === SEAL_ENVELOPE_MAGIC[0] &&
        head[1] === SEAL_ENVELOPE_MAGIC[1] &&
        head[2] === SEAL_ENVELOPE_MAGIC[2] &&
        head[3] === SEAL_ENVELOPE_MAGIC[3] &&
        head[4] === SEAL_ENVELOPE_VERSION)
    );
  } catch {
    return false;
  }
}

function getUnlockedMasterKeyOrThrow(uid?: string): CryptoKey {
  if (!activeConfig) {
    throw new VaultLockedError('setup_required');
  }
  if (!activeMasterKey || (uid && activeKeyUid && activeKeyUid !== uid)) {
    throw new VaultLockedError('locked');
  }
  touchVaultCryptoActivity();
  return activeMasterKey;
}

async function compressBytesIfHelpful(
  rawBytes: Uint8Array
): Promise<{ bytes: Uint8Array; gzip: boolean }> {
  if (typeof CompressionStream !== 'undefined' && rawBytes.length > 512) {
    try {
      const cs = new CompressionStream('gzip');
      const stream = new Blob([toExactArrayBuffer(rawBytes)]).stream().pipeThrough(cs);
      const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
      if (compressed.length + 16 < rawBytes.length) {
        return { bytes: compressed, gzip: true };
      }
    } catch {
      // keep raw bytes
    }
  }
  return { bytes: rawBytes, gzip: false };
}

async function decompressBytesIfNeeded(
  bytes: Uint8Array,
  gzip: boolean
): Promise<Uint8Array> {
  if (!gzip) return bytes;
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('DecompressionStream non supportato da questo browser.');
  }
  const ds = new DecompressionStream('gzip');
  const stream = new Blob([toExactArrayBuffer(bytes)]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function encryptVaultFileBlob(params: {
  blob: Blob;
  fileName: string;
  mimeType: string;
  uid?: string;
}): Promise<{ encryptedBlob: Blob; encryptedSize: number }> {
  await waitForPendingAccountAutoUnlock(params.uid);
  if (!activeConfig) {
    throw new VaultLockedError('setup_required');
  }
  if (params.uid && activeConfigUid && activeConfigUid !== params.uid) {
    throw new VaultLockedError('locked');
  }

  const hasUnlockedMasterKey = Boolean(
    activeMasterKey && (!params.uid || !activeKeyUid || activeKeyUid === params.uid)
  );
  const canUseSealedBox = hasCompleteSealConfig(activeConfig);

  if (!hasUnlockedMasterKey && !canUseSealedBox) {
    throw new VaultLockedError('locked');
  }

  const subtle = requireSubtleCrypto();

  const rawBytes = new Uint8Array(await params.blob.arrayBuffer());
  const { bytes: innerPayload, gzip } = await compressBytesIfHelpful(rawBytes);

  const meta: EncryptedInnerMeta = {
    fileName: (params.fileName || 'documento.pdf').trim().slice(0, 140),
    mimeType: (params.mimeType || 'application/octet-stream').trim().slice(0, 80),
    originalSize: rawBytes.byteLength,
    gzip,
  };
  const metaBytes = new TextEncoder().encode(JSON.stringify(meta));
  const plaintext = new Uint8Array(4 + metaBytes.byteLength + innerPayload.byteLength);
  const view = new DataView(plaintext.buffer);
  view.setUint32(0, metaBytes.byteLength, false);
  plaintext.set(metaBytes, 4);
  plaintext.set(innerPayload, 4 + metaBytes.byteLength);

  const iv = randomBytes(12);

  if (hasUnlockedMasterKey && activeMasterKey) {
    touchVaultCryptoActivity();
    const cipherBuf = await subtle.encrypt(
      { name: 'AES-GCM', iv: toExactArrayBuffer(iv) },
      activeMasterKey,
      toExactArrayBuffer(plaintext)
    );
    const cipherBytes = new Uint8Array(cipherBuf);

    const envelope = new Uint8Array(4 + 1 + 12 + cipherBytes.byteLength);
    envelope.set(ENVELOPE_MAGIC, 0);
    envelope[4] = ENVELOPE_VERSION;
    envelope.set(iv, 5);
    envelope.set(cipherBytes, 17);

    const encryptedBlob = new Blob([envelope], { type: MASKED_ENCRYPTED_MIME_TYPE });
    return { encryptedBlob, encryptedSize: encryptedBlob.size };
  }

  // Sealed-Box asymmetric encryption (MHE2): works even while Vault is locked,
  // using only the public ECDH P-256 key; decryption still requires unlocking activeMasterKey.
  const sealPubJwk = activeConfig.sealPublicKeyJwk!;
  const [sealPublicKey, ephemKeyPair] = await Promise.all([
    subtle.importKey(
      'jwk',
      sealPubJwk,
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      []
    ),
    subtle.generateKey(
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      ['deriveBits']
    ) as Promise<CryptoKeyPair>,
  ]);

  const ephemSpki = new Uint8Array(await subtle.exportKey('spki', ephemKeyPair.publicKey));
  const sealAesKey = await deriveSealAesKey(
    ephemKeyPair.privateKey,
    sealPublicKey,
    ephemSpki,
    ['encrypt']
  );

  const cipherBuf = await subtle.encrypt(
    { name: 'AES-GCM', iv: toExactArrayBuffer(iv) },
    sealAesKey,
    toExactArrayBuffer(plaintext)
  );
  const cipherBytes = new Uint8Array(cipherBuf);

  const envelope = new Uint8Array(4 + 1 + 2 + ephemSpki.byteLength + 12 + cipherBytes.byteLength);
  const envView = new DataView(envelope.buffer);
  envelope.set(SEAL_ENVELOPE_MAGIC, 0);
  envelope[4] = SEAL_ENVELOPE_VERSION;
  envView.setUint16(5, ephemSpki.byteLength, false);
  envelope.set(ephemSpki, 7);
  envelope.set(iv, 7 + ephemSpki.byteLength);
  envelope.set(cipherBytes, 7 + ephemSpki.byteLength + 12);

  const encryptedBlob = new Blob([envelope], { type: MASKED_ENCRYPTED_MIME_TYPE });
  return { encryptedBlob, encryptedSize: encryptedBlob.size };
}

export async function decryptVaultFileBlob(
  encryptedBlob: Blob,
  uid?: string
): Promise<DecryptedVaultPayload> {
  const bytes = new Uint8Array(await encryptedBlob.arrayBuffer());
  if (!isEncryptedVaultEnvelopeBytes(bytes)) {
    throw new Error('Formato file cifrato non riconosciuto.');
  }
  await waitForPendingAccountAutoUnlock(uid);
  const key = getUnlockedMasterKeyOrThrow(uid);
  const subtle = requireSubtleCrypto();

  let plaintextBuf: ArrayBuffer;

  if (isV2SealEnvelopeHead(bytes)) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const spkiLen = view.getUint16(5, false);
    const ephemSpki = bytes.subarray(7, 7 + spkiLen);
    const ivStart = 7 + spkiLen;
    const iv = bytes.subarray(ivStart, ivStart + 12);
    const cipherBytes = bytes.subarray(ivStart + 12);

    try {
      const cfg = activeConfig;
      if (!cfg) throw new VaultLockedError('setup_required');
      const [sealPrivKey, ephemPubKey] = await Promise.all([
        unwrapSealPrivateKey(key, cfg),
        subtle.importKey(
          'spki',
          toExactArrayBuffer(ephemSpki),
          { name: 'ECDH', namedCurve: 'P-256' },
          false,
          []
        ),
      ]);
      const sealAesKey = await deriveSealAesKey(
        sealPrivKey,
        ephemPubKey,
        ephemSpki,
        ['decrypt']
      );
      plaintextBuf = await subtle.decrypt(
        { name: 'AES-GCM', iv: toExactArrayBuffer(iv) },
        sealAesKey,
        toExactArrayBuffer(cipherBytes)
      );
    } catch (err) {
      if (isVaultLockedError(err)) throw err;
      throw new Error(
        'Impossibile decifrare questo file: la chiave Vault in uso non corrisponde a quella usata per cifrarlo.'
      );
    }
  } else {
    const iv = bytes.subarray(5, 17);
    const cipherBytes = bytes.subarray(17);

    try {
      plaintextBuf = await subtle.decrypt(
        { name: 'AES-GCM', iv: toExactArrayBuffer(iv) },
        key,
        toExactArrayBuffer(cipherBytes)
      );
    } catch {
      throw new Error(
        'Impossibile decifrare questo file: la chiave Vault in uso non corrisponde a quella usata per cifrarlo.'
      );
    }
  }

  const plainBytes = new Uint8Array(plaintextBuf);
  if (plainBytes.byteLength < 6) {
    throw new Error('Contenuto decifrato non valido.');
  }
  const view = new DataView(plainBytes.buffer, plainBytes.byteOffset, plainBytes.byteLength);
  const metaLen = view.getUint32(0, false);
  if (metaLen <= 0 || 4 + metaLen > plainBytes.byteLength) {
    throw new Error('Intestazione file cifrato danneggiata.');
  }

  const metaJson = new TextDecoder().decode(plainBytes.subarray(4, 4 + metaLen));
  const meta = JSON.parse(metaJson) as Partial<EncryptedInnerMeta>;
  const payloadSlice = plainBytes.subarray(4 + metaLen);
  const rawPayload = await decompressBytesIfNeeded(payloadSlice, Boolean(meta.gzip));

  const safeMime =
    typeof meta.mimeType === 'string' && meta.mimeType.trim()
      ? meta.mimeType.trim()
      : 'application/octet-stream';
  const safeName =
    typeof meta.fileName === 'string' && meta.fileName.trim()
      ? meta.fileName.trim()
      : 'documento.pdf';

  const outBlob = new Blob([toExactArrayBuffer(rawPayload)], { type: safeMime });
  return {
    blob: outBlob,
    fileName: safeName,
    mimeType: safeMime,
    originalSize: outBlob.size,
  };
}

// ---------- Optional Encrypted Short Notes Helper ----------

export function isEncryptedNoteValue(raw?: string): boolean {
  return Boolean(raw && raw.startsWith(E2EE_NOTES_PREFIX));
}

export async function encryptNoteIfUnlocked(raw?: string): Promise<string | undefined> {
  const clean = (raw || '').trim();
  if (!clean) return undefined;
  if (clean.startsWith(E2EE_NOTES_PREFIX)) return clean;
  if (!activeMasterKey) return clean;
  const subtle = requireSubtleCrypto();
  const iv = randomBytes(12);
  const enc = await subtle.encrypt(
    { name: 'AES-GCM', iv: toExactArrayBuffer(iv) },
    activeMasterKey,
    new TextEncoder().encode(clean)
  );
  const packed = new Uint8Array(12 + enc.byteLength);
  packed.set(iv, 0);
  packed.set(new Uint8Array(enc), 12);
  const out = `${E2EE_NOTES_PREFIX}${bytesToBase64(packed)}`;
  return out.length <= 240 ? out : clean;
}

export async function decryptNoteIfPossible(raw?: string): Promise<string> {
  const clean = (raw || '').trim();
  if (!clean) return '';
  if (!clean.startsWith(E2EE_NOTES_PREFIX)) return clean;
  if (!activeMasterKey) return '';
  try {
    const subtle = requireSubtleCrypto();
    const packed = base64ToBytes(clean.slice(E2EE_NOTES_PREFIX.length));
    if (packed.byteLength < 13) return '';
    const iv = packed.subarray(0, 12);
    const cipher = packed.subarray(12);
    const plain = await subtle.decrypt(
      { name: 'AES-GCM', iv: toExactArrayBuffer(iv) },
      activeMasterKey,
      toExactArrayBuffer(cipher)
    );
    return new TextDecoder().decode(plain);
  } catch {
    return '';
  }
}

// ---------- Sensitive Document Classification & Local Zero-AI Pre-Classifier ----------

const SENSITIVE_TEXT_REGEX =
  /(?:carta\s*(?:d['’]?\s*)?identit|passaport|patente\s*(?:di\s*guida)?|tessera\s*sanitaria|codice\s*fiscale|\bcie\b|\bcud\b|\bcu\s*20\d{2}\b|certificazione\s*unica|cedolin|busta\s*paga|buste\s*paga|statin[oi]\s*paga|foglio\s*paga|prospetto\s*(?:di\s*)?paga|libro\s*unico\s*(?:del\s*lavoro)?|netto\s*a\s*pagare|netto\s*in\s*busta|totale\s*competenze|mese\s*di\s*retribuzione|periodo\s*di\s*paga|noipa|stipendio|\bisee\b|\bdsu\b|giacenza\s*media|saldo\s*al\s*31|\b730\b|dichiarazione\s*(?:dei\s*)?redditi|modello\s*redditi|\bf24\b|\banpr\b|stato\s*di\s*famiglia|certificato\s*(?:di\s*)?residenza|certificato\s*contestuale|certificato\s*anagrafic|visura\s*catastale|rogito|mutuo|\biban\b|estratto\s*conto|estratto\s*conto\s*(?:contributivo|certificativo|unificato)|fascicolo\s*previdenziale|la\s*mia\s*pensione\s*futura|montante\s*contributivo|fondo\s*pensione|previdenza\s*complementare|prospetto\s*(?:delle\s*)?prestazioni\s*pensionistiche|posizione\s*individuale\s*maturata|\bespero\b|\bperseo\s*sirio\b|cassetto\s*fiscale|agenzia\s*(?:delle\s*)?entrate|referto|analisi\s*(?:del\s*)?sangue)/i;

export function isSensitiveDocumentCandidate(doc: {
  category?: HomeDocumentCategory | string;
  referenceCode?: string;
  title?: string;
  fileName?: string;
  notes?: string;
  provider?: string;
  textContent?: string;
}): boolean {
  if (doc.category === 'Identità & Fisco') return true;
  if (/^REC:/i.test((doc.referenceCode || '').trim())) return true;
  if (isCedolinoDocument(doc)) return true;
  if (isOfficialCareerDocument(doc)) return true;
  if (doc.textContent && parsePayslipDocumentText(doc.textContent, doc.fileName).isPayslip) {
    return true;
  }
  const hay = [
    doc.title,
    doc.fileName,
    doc.provider,
    doc.notes,
    (doc.textContent || '').slice(0, 6000),
  ]
    .filter(Boolean)
    .join(' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (!hay.trim()) return false;
  return SENSITIVE_TEXT_REGEX.test(hay);
}

export interface LocalSensitiveClassifyResult {
  target: 'document';
  confidence: 'alta' | 'media';
  documentCategory: HomeDocumentCategory;
  title: string;
  provider: string;
  referenceCode?: string;
  issueDate?: string;
  expiryDate?: string;
  notes?: string;
}

export function classifySensitiveDocumentLocally(params: {
  fileName: string;
  textContent?: string;
  denseText?: string;
  metadataText?: string;
  pdfDate?: Date | null;
  fallbackDate?: Date | null;
  cloudUrl?: string;
}): LocalSensitiveClassifyResult | null {
  const stem = params.fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const hayRaw = [
    params.fileName,
    params.textContent || '',
    params.denseText || '',
    params.metadataText || '',
    params.cloudUrl || '',
  ]
    .filter(Boolean)
    .join(' ');
  const hay = hayRaw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  const payslip = parsePayslipDocumentText(params.textContent || '', params.fileName, {
    denseText: params.denseText,
    metadataText: params.metadataText,
    pdfDate: params.pdfDate,
    fallbackDate: params.fallbackDate,
  });
  if (payslip.isPayslip) {
    return {
      target: 'document',
      confidence: 'alta',
      documentCategory: 'Identità & Fisco',
      title: payslip.title,
      provider: payslip.provider,
      referenceCode: buildRecurringDocumentRef('cedolino', payslip.holder),
      issueDate: payslip.issueDate || undefined,
    };
  }
  if (!SENSITIVE_TEXT_REGEX.test(hay) && !looksLikeCertificazioneUnicaText(hay)) {
    return null;
  }

  const yearMatch = hay.match(/\b(20[1-3]\d)\b/);
  const yearTag = yearMatch ? yearMatch[1] : '';
  const detectedHolder = detectPayslipHolderFromText(hayRaw, params.fileName);
  const holderSuffix = detectedHolder ? ` · ${formatCedolinoHolderLabel(detectedHolder)}` : '';

  if (looksLikeCertificazioneUnicaText(hay)) {
    const cuMeta = extractCertificazioneUnicaMetadata(
      params.textContent || hayRaw,
      params.fileName,
      {
        denseText: params.denseText,
        metadataText: params.metadataText,
        pdfDate: params.pdfDate,
        fallbackDate: params.fallbackDate,
        preferredHolder: detectedHolder,
      }
    );
    return {
      target: 'document',
      confidence: 'alta',
      documentCategory: 'Identità & Fisco',
      title: cuMeta.title,
      provider: cuMeta.provider,
      referenceCode: 'REC:cu_cud',
      ...(cuMeta.issueDate ? { issueDate: cuMeta.issueDate } : {}),
    };
  }

  if (
    /estratto\s*conto\s*(?:contributivo|certificativo|unificato)|fascicolo\s*previdenziale|posizione\s*assicurativa(?!\s*territoriale)|la\s*mia\s*pensione\s*futura|simulazione\s*pensione\s*inps|montante\s*contributivo\s*(?:inps|complessivo)?|\binps\b.*(?:settimane\s*utili|estratto\s*conto|pensione\s*futura|montante)/.test(
      hay
    )
  ) {
    const isSim = /la\s*mia\s*pensione\s*futura|simulazione\s*pensione/.test(hay);
    return {
      target: 'document',
      confidence: 'alta',
      documentCategory: 'Identità & Fisco',
      title: `${isSim ? 'Simulazione Pensione INPS' : 'Estratto Conto Contributivo INPS'}${yearTag ? ` ${yearTag}` : ''}${holderSuffix}`.slice(
        0,
        80
      ),
      provider: 'INPS',
      referenceCode: 'REC:inps_estratto',
    };
  }

  if (
    /fondo\s*pensione|previdenza\s*complementare|prospetto\s*(?:delle\s*)?prestazioni\s*pensionistiche|posizione\s*individuale\s*maturata|rendiconto\s*annuale.*(?:fondo|previdenza)|\bcometa\b|\bfon\.?\s*te\b|\bsecondapensione\b|\bmetafondo\b|\bespero\b|\bperseo\s*sirio\b/.test(
      hay
    )
  ) {
    const fundProvider = /cometa/i.test(hayRaw)
      ? 'Fondo Cometa'
      : /\bespero\b/i.test(hayRaw)
        ? 'Fondo Espero'
        : /\bperseo\s*sirio\b/i.test(hayRaw)
          ? 'Fondo Perseo Sirio'
          : /\bfon\.?\s*te\b/i.test(hayRaw)
            ? 'Fondo Fon.Te.'
            : /secondapensione/i.test(hayRaw)
              ? 'Amundi SecondaPensione'
              : /allianz\s*insieme/i.test(hayRaw)
                ? 'Allianz Insieme'
                : /generali/i.test(hayRaw)
                  ? 'Generali Fondo Pensione'
                  : 'Fondo Pensione';
    return {
      target: 'document',
      confidence: 'alta',
      documentCategory: 'Identità & Fisco',
      title: `Prospetto Fondo Pensione${yearTag ? ` ${yearTag}` : ''}${holderSuffix}`.slice(0, 80),
      provider: fundProvider,
      referenceCode: 'REC:fondo_pensione',
    };
  }

  if (/carta\s*(?:d['’]?\s*)?identit|\bcie\b/.test(hay)) {
    return {
      target: 'document',
      confidence: 'alta',
      documentCategory: 'Identità & Fisco',
      title: stem.length >= 6 && !/^(?:img|scan|doc|pdf)/i.test(stem) ? stem.slice(0, 80) : "Carta d'Identità",
      provider: 'Comune / Ministero Interno',
    };
  }
  if (/passaport/.test(hay)) {
    return {
      target: 'document',
      confidence: 'alta',
      documentCategory: 'Identità & Fisco',
      title: 'Passaporto',
      provider: 'Questura / Polizia di Stato',
    };
  }
  if (/tessera\s*sanitaria|codice\s*fiscale/.test(hay)) {
    return {
      target: 'document',
      confidence: 'alta',
      documentCategory: 'Identità & Fisco',
      title: 'Tessera Sanitaria / Codice Fiscale',
      provider: 'Agenzia delle Entrate',
    };
  }
  if (/patente\s*(?:di\s*guida)?/.test(hay)) {
    return {
      target: 'document',
      confidence: 'alta',
      documentCategory: 'Identità & Fisco',
      title: 'Patente di Guida',
      provider: 'Motorizzazione Civile',
    };
  }
  if (/giacenza\s*media|saldo\s*al\s*31|patrimonio\s*mobiliare/.test(hay)) {
    const isPoste = /poste|bancoposta|postepay|libretto/.test(hay);
    return {
      target: 'document',
      confidence: 'alta',
      documentCategory: 'Identità & Fisco',
      title: `Giacenza Media ${isPoste ? 'Poste' : 'Banca'}${yearTag ? ` ${yearTag}` : ''}`,
      provider: isPoste ? 'Poste Italiane' : 'Banca',
      referenceCode: isPoste ? 'REC:giacenza_poste' : 'REC:giacenza_banca',
    };
  }
  if (/\bisee\b|\bdsu\b/.test(hay)) {
    const iseeYear = yearTag || String(new Date().getFullYear());
    return {
      target: 'document',
      confidence: 'alta',
      documentCategory: 'Identità & Fisco',
      title: `Attestazione ISEE${yearTag ? ` ${yearTag}` : ''}`,
      provider: 'INPS',
      referenceCode: 'REC:isee_inps',
      expiryDate: `31/12/${iseeYear}`,
    };
  }

  if (/\b730\b|modello\s*redditi|dichiarazione\s*(?:dei\s*)?redditi/.test(hay)) {
    return {
      target: 'document',
      confidence: 'alta',
      documentCategory: 'Identità & Fisco',
      title: `Modello 730 / Redditi${yearTag ? ` ${yearTag}` : ''}`,
      provider: 'Agenzia delle Entrate',
      referenceCode: 'REC:modello_730',
    };
  }
  if (/\banpr\b|stato\s*di\s*famiglia|certificato\s*(?:di\s*)?residenza|certificato\s*contestuale|certificato\s*anagrafic/.test(hay)) {
    return {
      target: 'document',
      confidence: 'alta',
      documentCategory: 'Identità & Fisco',
      title: `Certificato Anagrafico ANPR${yearTag ? ` ${yearTag}` : ''}`,
      provider: 'ANPR · Ministero Interno',
      referenceCode: 'REC:anpr_certificati',
    };
  }
  if (/mutuo|rogito|visura\s*catastale/.test(hay)) {
    return {
      target: 'document',
      confidence: 'alta',
      documentCategory: 'Casa & Mutuo',
      title: stem.slice(0, 80) || 'Documento Casa / Mutuo',
      provider: /mutuo/.test(hay) ? 'Banca' : 'Notaio / Catasto',
    };
  }

  return {
    target: 'document',
    confidence: 'media',
    documentCategory: 'Identità & Fisco',
    title: stem.slice(0, 80) || 'Documento Riservato',
    provider: 'Archivio Personale',
  };
}
