import { HomeArticleRecord, HomeDocumentCategory, HomeDocumentRecord } from '../types/home';

export const VAULT_E2EE_CONFIG_DOC_ID = 'doc_vault_e2ee_config';
export const SYSTEM_ROOM_DOCUMENTS_CRYPTO = '__documenti__';

const PBKDF2_ITERATIONS = 600_000;
const DEFAULT_AUTO_LOCK_MINUTES = 15;
const ENVELOPE_MAGIC = [0x4d, 0x48, 0x45, 0x31] as const; // "MHE1"
const ENVELOPE_VERSION = 1;
const E2EE_NOTES_PREFIX = 'E2EE1:';
const VERIFIER_PLAINTEXT = 'my-home-vault-key-verified-v1';

export const MASKED_ENCRYPTED_FILE_NAME = 'documento-protetto.enc';
export const MASKED_ENCRYPTED_MIME_TYPE = 'application/octet-stream';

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
  saltPassphrase: string;
  ivPassphrase: string;
  wrappedKeyPassphrase: string;
  saltRecovery: string;
  ivRecovery: string;
  wrappedKeyRecovery: string;
  verifierIv: string;
  verifierCipher: string;
  autoLockMinutes: number;
  updatedAtMs: number;
}

export interface VaultCryptoStateSnapshot {
  configured: boolean;
  unlocked: boolean;
  uid: string | null;
  autoLockMinutes: number;
  lastActivityAtMs: number | null;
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

// ---------- Module memory only (NEVER persisted to localStorage/sessionStorage/IndexedDB) ----------

let activeMasterKey: CryptoKey | null = null;
let activeKeyUid: string | null = null;
let activeConfig: VaultE2eeConfig | null = null;
let activeConfigUid: string | null = null;
let lastActivityAtMs: number | null = null;
let idleTimerId: ReturnType<typeof setTimeout> | null = null;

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

function clearIdleTimer(): void {
  if (idleTimerId !== null) {
    clearTimeout(idleTimerId);
    idleTimerId = null;
  }
}

function scheduleIdleAutoLock(): void {
  clearIdleTimer();
  if (!activeMasterKey) return;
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

export function getVaultCryptoState(): VaultCryptoStateSnapshot {
  return {
    configured: Boolean(activeConfig),
    unlocked: Boolean(activeMasterKey),
    uid: activeKeyUid || activeConfigUid,
    autoLockMinutes: activeConfig?.autoLockMinutes ?? DEFAULT_AUTO_LOCK_MINUTES,
    lastActivityAtMs,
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
  const wasUnlocked = Boolean(activeMasterKey);
  activeMasterKey = null;
  activeKeyUid = null;
  lastActivityAtMs = null;
  if (wasUnlocked) {
    notifyCryptoStateChanged();
  }
}

export function syncVaultE2eeContextFromArticles(
  uid: string | null,
  articles: HomeArticleRecord[]
): void {
  if (!uid) {
    const changed = Boolean(activeMasterKey || activeConfig || activeConfigUid);
    clearIdleTimer();
    activeMasterKey = null;
    activeKeyUid = null;
    activeConfig = null;
    activeConfigUid = null;
    lastActivityAtMs = null;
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

export async function createVaultE2eeSetup(params: {
  uid: string;
  passphrase: string;
  autoLockMinutes?: number;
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

  const [passWrapped, recWrapped] = await Promise.all([
    wrapMasterKeyWithSecret(masterKey, cleanPass, PBKDF2_ITERATIONS),
    wrapMasterKeyWithSecret(masterKey, recoveryNormalized, PBKDF2_ITERATIONS),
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
    verifierIv: bytesToBase64(verifierIv),
    verifierCipher: bytesToBase64(new Uint8Array(verifierCipher)),
    autoLockMinutes: Math.max(1, Math.min(120, params.autoLockMinutes ?? DEFAULT_AUTO_LOCK_MINUTES)),
    updatedAtMs: Date.now(),
  };

  activeConfig = config;
  activeConfigUid = params.uid;
  activeMasterKey = masterKey;
  activeKeyUid = params.uid;
  lastActivityAtMs = Date.now();
  scheduleIdleAutoLock();
  notifyCryptoStateChanged();

  return { config, recoveryKey: recoveryKeyFormatted };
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
  scheduleIdleAutoLock();
  notifyCryptoStateChanged();
}

export async function changeVaultPassphrase(params: {
  uid: string;
  config: VaultE2eeConfig;
  newPassphrase: string;
  regenerateRecoveryKey?: boolean;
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
  if (params.regenerateRecoveryKey) {
    generatedRecovery = generateFormattedRecoveryKey();
    nextRecovery = await wrapMasterKeyWithSecret(
      activeMasterKey,
      normalizeRecoveryKeyInput(generatedRecovery),
      PBKDF2_ITERATIONS
    );
  }

  const nextConfig: VaultE2eeConfig = {
    ...params.config,
    iterations: PBKDF2_ITERATIONS,
    saltPassphrase: passWrapped.salt,
    ivPassphrase: passWrapped.iv,
    wrappedKeyPassphrase: passWrapped.wrappedKey,
    saltRecovery: nextRecovery.salt,
    ivRecovery: nextRecovery.iv,
    wrappedKeyRecovery: nextRecovery.wrappedKey,
    updatedAtMs: Date.now(),
  };

  activeConfig = nextConfig;
  activeConfigUid = params.uid;
  touchVaultCryptoActivity();
  notifyCryptoStateChanged();
  return { config: nextConfig, newRecoveryKey: generatedRecovery };
}

export function updateVaultAutoLockLocal(minutes: number, uid?: string | null): VaultE2eeConfig | null {
  if (!activeConfig) return null;
  const clamped = Math.max(1, Math.min(120, Math.round(minutes)));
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
    if (
      parsed.version !== 1 ||
      !parsed.saltPassphrase ||
      !parsed.ivPassphrase ||
      !parsed.wrappedKeyPassphrase ||
      !parsed.saltRecovery ||
      !parsed.ivRecovery ||
      !parsed.wrappedKeyRecovery ||
      !parsed.verifierIv ||
      !parsed.verifierCipher
    ) {
      return null;
    }
    return {
      version: 1,
      kdf: 'PBKDF2-SHA256',
      iterations:
        typeof parsed.iterations === 'number' && parsed.iterations >= 100_000
          ? parsed.iterations
          : PBKDF2_ITERATIONS,
      saltPassphrase: parsed.saltPassphrase,
      ivPassphrase: parsed.ivPassphrase,
      wrappedKeyPassphrase: parsed.wrappedKeyPassphrase,
      saltRecovery: parsed.saltRecovery,
      ivRecovery: parsed.ivRecovery,
      wrappedKeyRecovery: parsed.wrappedKeyRecovery,
      verifierIv: parsed.verifierIv,
      verifierCipher: parsed.verifierCipher,
      autoLockMinutes:
        typeof parsed.autoLockMinutes === 'number' && parsed.autoLockMinutes > 0
          ? parsed.autoLockMinutes
          : DEFAULT_AUTO_LOCK_MINUTES,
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

export function isEncryptedVaultEnvelopeBytes(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 4 + 1 + 12 + 16) return false;
  return (
    bytes[0] === ENVELOPE_MAGIC[0] &&
    bytes[1] === ENVELOPE_MAGIC[1] &&
    bytes[2] === ENVELOPE_MAGIC[2] &&
    bytes[3] === ENVELOPE_MAGIC[3] &&
    bytes[4] === ENVELOPE_VERSION
  );
}

export async function isEncryptedVaultBlob(blob: Blob): Promise<boolean> {
  if (blob.size < 33) return false;
  try {
    const head = new Uint8Array(await blob.slice(0, 5).arrayBuffer());
    return (
      head[0] === ENVELOPE_MAGIC[0] &&
      head[1] === ENVELOPE_MAGIC[1] &&
      head[2] === ENVELOPE_MAGIC[2] &&
      head[3] === ENVELOPE_MAGIC[3] &&
      head[4] === ENVELOPE_VERSION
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
  const key = getUnlockedMasterKeyOrThrow(params.uid);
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
  const cipherBuf = await subtle.encrypt(
    { name: 'AES-GCM', iv: toExactArrayBuffer(iv) },
    key,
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

export async function decryptVaultFileBlob(
  encryptedBlob: Blob,
  uid?: string
): Promise<DecryptedVaultPayload> {
  const bytes = new Uint8Array(await encryptedBlob.arrayBuffer());
  if (!isEncryptedVaultEnvelopeBytes(bytes)) {
    throw new Error('Formato file cifrato non riconosciuto.');
  }
  const key = getUnlockedMasterKeyOrThrow(uid);
  const subtle = requireSubtleCrypto();

  const iv = bytes.subarray(5, 17);
  const cipherBytes = bytes.subarray(17);

  let plaintextBuf: ArrayBuffer;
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
  /(?:carta\s*(?:d['’]?\s*)?identit|passaport|patente\s*(?:di\s*guida)?|tessera\s*sanitaria|codice\s*fiscale|\bcie\b|\bcud\b|\bcu\s*20\d{2}\b|certificazione\s*unica|cedolin|busta\s*paga|buste\s*paga|statin[oi]\s*paga|foglio\s*paga|noipa|stipendio|\bisee\b|\bdsu\b|giacenza\s*media|saldo\s*al\s*31|\b730\b|dichiarazione\s*(?:dei\s*)?redditi|modello\s*redditi|\bf24\b|\banpr\b|stato\s*di\s*famiglia|certificato\s*(?:di\s*)?residenza|certificato\s*contestuale|certificato\s*anagrafic|visura\s*catastale|rogito|mutuo|\biban\b|estratto\s*conto|cassetto\s*fiscale|agenzia\s*(?:delle\s*)?entrate|referto|analisi\s*(?:del\s*)?sangue)/i;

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
  cloudUrl?: string;
}): LocalSensitiveClassifyResult | null {
  const stem = params.fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const hayRaw = [params.fileName, params.textContent || '', params.cloudUrl || '']
    .filter(Boolean)
    .join(' ');
  const hay = hayRaw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (!SENSITIVE_TEXT_REGEX.test(hay)) {
    return null;
  }

  const yearMatch = hay.match(/\b(20[1-3]\d)\b/);
  const yearTag = yearMatch ? yearMatch[1] : '';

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
    return {
      target: 'document',
      confidence: 'alta',
      documentCategory: 'Identità & Fisco',
      title: `Attestazione ISEE${yearTag ? ` ${yearTag}` : ''}`,
      provider: 'INPS',
      referenceCode: 'REC:isee_inps',
    };
  }
  if (/cedolin|busta\s*paga|buste\s*paga|statin[oi]\s*paga|foglio\s*paga|noipa|stipendio/.test(hay)) {
    return {
      target: 'document',
      confidence: 'alta',
      documentCategory: 'Identità & Fisco',
      title: stem.length >= 6 && !/^(?:img|scan|doc|pdf)/i.test(stem)
        ? stem.slice(0, 80)
        : `Cedolino / Busta Paga${yearTag ? ` ${yearTag}` : ''}`,
      provider: /noipa/.test(hay) ? 'NoiPA' : 'Datore di Lavoro',
      referenceCode: 'REC:cedolino',
    };
  }
  if (/\bcud\b|\bcu\s*20\d{2}\b|certificazione\s*unica/.test(hay)) {
    return {
      target: 'document',
      confidence: 'alta',
      documentCategory: 'Identità & Fisco',
      title: `Certificazione Unica (CU)${yearTag ? ` ${yearTag}` : ''}`,
      provider: 'Datore di Lavoro / Agenzia Entrate',
      referenceCode: 'REC:cu_cud',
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
