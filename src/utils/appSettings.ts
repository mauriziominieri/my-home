import { useEffect, useState } from 'react';
import { setFirestoreWritesDisabled } from '../firebase';
import { NavSection } from '../types/home';

export type AppThemeMode = 'dark' | 'light';
export type AppAccentPalette = 'sky' | 'amber' | 'emerald' | 'teal' | 'indigo';
export type DefaultStartSection = NavSection | 'remember_last';

export const DEFAULT_DARK_BG_COLOR = '#23211e';
export const DEFAULT_LIGHT_BG_COLOR = '#f5f5f4';

export interface BgColorPreset {
  id: string;
  label: string;
  hint: string;
  hex: string;
}

export const DARK_BG_PRESETS: readonly BgColorPreset[] = [
  { id: 'spesa', label: 'Carbone', hint: 'Grigio caldo', hex: DEFAULT_DARK_BG_COLOR },
  { id: 'notte', label: 'Notte', hint: 'Blu notte', hex: '#020617' },
  { id: 'antracite', label: 'Antracite', hint: 'Neutro', hex: '#18181b' },
  { id: 'grafite', label: 'Grafite', hint: 'Ardesia', hex: '#0f172a' },
  { id: 'bosco', label: 'Bosco', hint: 'Verde scuro', hex: '#141e19' },
];

export const LIGHT_BG_PRESETS: readonly BgColorPreset[] = [
  { id: 'spesa_chiaro', label: 'Pietra', hint: 'Grigio tenue', hex: DEFAULT_LIGHT_BG_COLOR },
  { id: 'neve', label: 'Neve', hint: 'Chiaro', hex: '#f8fafc' },
  { id: 'puro', label: 'Bianco', hint: 'Nitido', hex: '#ffffff' },
  { id: 'sabbia', label: 'Sabbia', hint: 'Caldo', hex: '#f5f0e8' },
  { id: 'cielo', label: 'Cielo', hint: 'Azzurrino', hex: '#f0f9ff' },
];

export interface AppSettings {
  theme: AppThemeMode;
  accentPalette: AppAccentPalette;
  darkBgColor: string;
  lightBgColor: string;
  firestoreWritesDisabled: boolean;
  sidebarAlwaysExpanded: boolean;
  compactDensity: boolean;
  defaultStartSection: DefaultStartSection;
  showInlineTooltips: boolean;
  backendApiUrl: string;
}

export const APP_SETTINGS_STORAGE_KEY = 'myhome_app_settings_v2';
export const APP_SETTINGS_META_STORAGE_KEY = 'myhome_app_settings_meta_v1';
export const DEVICE_START_SECTION_STORAGE_KEY = 'myhome_device_start_section_v1';
export const APP_SETTINGS_DOC_ID = 'app_settings_state';
export const SYSTEM_ROOM_APP_SETTINGS = '__app_settings__';

interface AppSettingsSyncMeta {
  updatedAt: number;
  pendingCloudSync: boolean;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'dark',
  accentPalette: 'sky',
  darkBgColor: DEFAULT_DARK_BG_COLOR,
  lightBgColor: DEFAULT_LIGHT_BG_COLOR,
  firestoreWritesDisabled: true,
  sidebarAlwaysExpanded: false,
  compactDensity: true,
  defaultStartSection: 'home',
  showInlineTooltips: true,
  backendApiUrl: '',
};

const VALID_ACCENT_PALETTES: readonly AppAccentPalette[] = [
  'sky',
  'amber',
  'emerald',
  'teal',
  'indigo',
];

const VALID_START_SECTIONS: readonly DefaultStartSection[] = [
  'home',
  'remember_last',
  'panoramica',
  'domotica',
  'consumi',
  'bollette',
  'ricerche',
  'documenti',
  'macchina',
  'promemoria',
  'vinted',
  'lavoro',
  'spesa',
  'ricette',
  'pasticci',
  'info',
  'impostazioni',
];

export function sanitizeBackendApiUrl(raw?: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.origin.slice(0, 200);
  } catch {
    return '';
  }
}

export function normalizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9a-f]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed.split('');
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = normalizeHexColor(hex, '#23211e');
  return [
    parseInt(clean.slice(1, 3), 16),
    parseInt(clean.slice(3, 5), 16),
    parseInt(clean.slice(5, 7), 16),
  ];
}

function mixHexColors(hexA: string, hexB: string, weightB: number): string {
  const t = Math.max(0, Math.min(1, weightB));
  const [r1, g1, b1] = parseHexRgb(hexA);
  const [r2, g2, b2] = parseHexRgb(hexB);
  const toHex = (n: number) => Math.round(n).toString(16).padStart(2, '0');
  return `#${toHex(r1 + (r2 - r1) * t)}${toHex(g1 + (g2 - g1) * t)}${toHex(b1 + (b2 - b1) * t)}`;
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHexRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function sanitizeSettings(raw: unknown): AppSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_APP_SETTINGS };
  const obj = raw as Partial<AppSettings>;
  const theme: AppThemeMode = obj.theme === 'light' ? 'light' : 'dark';
  const accentPalette: AppAccentPalette = VALID_ACCENT_PALETTES.includes(
    obj.accentPalette as AppAccentPalette
  )
    ? (obj.accentPalette as AppAccentPalette)
    : DEFAULT_APP_SETTINGS.accentPalette;

  const darkBgColor = normalizeHexColor(obj.darkBgColor, DEFAULT_APP_SETTINGS.darkBgColor);
  const lightBgColor = normalizeHexColor(obj.lightBgColor, DEFAULT_APP_SETTINGS.lightBgColor);

  const defaultStartSection: DefaultStartSection = VALID_START_SECTIONS.includes(
    obj.defaultStartSection as DefaultStartSection
  )
    ? (obj.defaultStartSection as DefaultStartSection)
    : DEFAULT_APP_SETTINGS.defaultStartSection;

  return {
    theme,
    accentPalette,
    darkBgColor,
    lightBgColor,
    firestoreWritesDisabled:
      typeof obj.firestoreWritesDisabled === 'boolean'
        ? obj.firestoreWritesDisabled
        : DEFAULT_APP_SETTINGS.firestoreWritesDisabled,
    sidebarAlwaysExpanded:
      typeof obj.sidebarAlwaysExpanded === 'boolean'
        ? obj.sidebarAlwaysExpanded
        : DEFAULT_APP_SETTINGS.sidebarAlwaysExpanded,
    compactDensity:
      typeof obj.compactDensity === 'boolean'
        ? obj.compactDensity
        : DEFAULT_APP_SETTINGS.compactDensity,
    defaultStartSection,
    showInlineTooltips:
      typeof obj.showInlineTooltips === 'boolean'
        ? obj.showInlineTooltips
        : DEFAULT_APP_SETTINGS.showInlineTooltips,
    backendApiUrl: sanitizeBackendApiUrl(obj.backendApiUrl),
  };
}

function areCloudSyncedSettingsEqual(a: AppSettings, b: AppSettings): boolean {
  return (
    a.theme === b.theme &&
    a.accentPalette === b.accentPalette &&
    a.darkBgColor === b.darkBgColor &&
    a.lightBgColor === b.lightBgColor &&
    a.sidebarAlwaysExpanded === b.sidebarAlwaysExpanded &&
    a.compactDensity === b.compactDensity &&
    a.showInlineTooltips === b.showInlineTooltips &&
    a.backendApiUrl === b.backendApiUrl
  );
}

function areSettingsEqual(a: AppSettings, b: AppSettings): boolean {
  return (
    areCloudSyncedSettingsEqual(a, b) &&
    a.defaultStartSection === b.defaultStartSection &&
    a.firestoreWritesDisabled === b.firestoreWritesDisabled
  );
}

function loadDeviceStartSection(): DefaultStartSection {
  if (typeof window === 'undefined') return DEFAULT_APP_SETTINGS.defaultStartSection;
  try {
    const raw = window.localStorage.getItem(DEVICE_START_SECTION_STORAGE_KEY);
    if (raw && VALID_START_SECTIONS.includes(raw as DefaultStartSection)) {
      return raw as DefaultStartSection;
    }
  } catch {
    // ignore storage read error
  }
  return DEFAULT_APP_SETTINGS.defaultStartSection;
}

function persistDeviceStartSection(section: DefaultStartSection): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEVICE_START_SECTION_STORAGE_KEY, section);
  } catch {
    // ignore storage write error
  }
}

export function loadAppSettings(): AppSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_APP_SETTINGS };
  const deviceStartSection = loadDeviceStartSection();
  try {
    const raw = window.localStorage.getItem(APP_SETTINGS_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_APP_SETTINGS,
        defaultStartSection: deviceStartSection,
      };
    }
    return {
      ...sanitizeSettings(JSON.parse(raw)),
      defaultStartSection: deviceStartSection,
      // La Modalità Test Browser è sempre attiva di default all'avvio/ricarica.
      firestoreWritesDisabled: true,
    };
  } catch {
    return {
      ...DEFAULT_APP_SETTINGS,
      defaultStartSection: deviceStartSection,
    };
  }
}

function loadSettingsSyncMeta(settings: AppSettings): AppSettingsSyncMeta {
  if (typeof window === 'undefined') {
    return { updatedAt: 0, pendingCloudSync: false };
  }
  try {
    const rawMeta = window.localStorage.getItem(APP_SETTINGS_META_STORAGE_KEY);
    if (rawMeta) {
      const parsed = JSON.parse(rawMeta) as Partial<AppSettingsSyncMeta>;
      return {
        updatedAt:
          typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
            ? parsed.updatedAt
            : 0,
        pendingCloudSync: Boolean(parsed.pendingCloudSync),
      };
    }
    // Se il dispositivo aveva già impostazioni personalizzate salvate in localStorage
    // prima di introdurre il versioning, proteggile dalla sovrascrittura cloud.
    const rawSettings = window.localStorage.getItem(APP_SETTINGS_STORAGE_KEY);
    if (rawSettings && !areCloudSyncedSettingsEqual(settings, DEFAULT_APP_SETTINGS)) {
      const initialMeta: AppSettingsSyncMeta = {
        updatedAt: Date.now(),
        pendingCloudSync: true,
      };
      window.localStorage.setItem(APP_SETTINGS_META_STORAGE_KEY, JSON.stringify(initialMeta));
      return initialMeta;
    }
  } catch {
    // ignore storage read error
  }
  return { updatedAt: 0, pendingCloudSync: false };
}

function persistSettingsSyncMeta(meta: AppSettingsSyncMeta): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(APP_SETTINGS_META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage write error
  }
}

let currentSettings: AppSettings = loadAppSettings();
let currentSyncMeta: AppSettingsSyncMeta = loadSettingsSyncMeta(currentSettings);
const listeners = new Set<(settings: AppSettings) => void>();
let cloudSettingsSaver: ((settings: AppSettings) => Promise<boolean> | boolean | void) | null = null;

export function registerCloudSettingsSaver(
  saver: ((settings: AppSettings) => Promise<boolean> | boolean | void) | null
): void {
  cloudSettingsSaver = saver;
}

export function getLocalSettingsSyncMeta(): AppSettingsSyncMeta {
  return { ...currentSyncMeta };
}

export function hasPendingCloudSettingsSync(): boolean {
  return currentSyncMeta.pendingCloudSync;
}

export function markCloudSettingsSynced(expectedVersionMs?: number): void {
  if (
    expectedVersionMs !== undefined &&
    currentSyncMeta.updatedAt !== expectedVersionMs
  ) {
    return;
  }
  if (!currentSyncMeta.pendingCloudSync) return;
  currentSyncMeta = {
    updatedAt: currentSyncMeta.updatedAt || Date.now(),
    pendingCloudSync: false,
  };
  persistSettingsSyncMeta(currentSyncMeta);
}

export function applyThemeToDocument(
  theme: AppThemeMode,
  accentPalette: AppAccentPalette = currentSettings.accentPalette,
  darkBgColor: string = currentSettings.darkBgColor,
  lightBgColor: string = currentSettings.lightBgColor
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark');
    root.style.colorScheme = 'light';
  }
  root.setAttribute('data-accent', accentPalette);
  const activeBg = normalizeHexColor(
    theme === 'dark' ? darkBgColor : lightBgColor,
    theme === 'dark' ? DEFAULT_DARK_BG_COLOR : DEFAULT_LIGHT_BG_COLOR
  );
  root.style.setProperty('--surface-canvas', activeBg);

  if (theme === 'dark') {
    const lum = relativeLuminance(activeBg);
    const surfaceBase = lum > 0.35 ? mixHexColors(activeBg, '#111113', 0.78) : activeBg;

    root.style.setProperty('--surface-card-light', '#ffffff');
    root.style.setProperty('--adaptive-slate-950', mixHexColors(surfaceBase, '#000000', 0.16));
    root.style.setProperty('--adaptive-slate-900', mixHexColors(surfaceBase, '#ffffff', 0.08));
    root.style.setProperty('--adaptive-slate-800', mixHexColors(surfaceBase, '#ffffff', 0.16));
    root.style.setProperty('--adaptive-slate-700', mixHexColors(surfaceBase, '#ffffff', 0.26));
    root.style.setProperty('--adaptive-slate-600', mixHexColors(surfaceBase, '#ffffff', 0.40));
    root.style.setProperty('--adaptive-slate-500', mixHexColors(surfaceBase, '#d4d4d8', 0.64));
    root.style.setProperty('--adaptive-slate-400', mixHexColors(surfaceBase, '#e4e4e7', 0.76));
    root.style.setProperty('--adaptive-slate-300', mixHexColors(surfaceBase, '#f4f4f5', 0.85));
    root.style.setProperty('--adaptive-slate-200', mixHexColors(surfaceBase, '#fafafa', 0.91));
    root.style.setProperty('--adaptive-slate-100', mixHexColors(surfaceBase, '#ffffff', 0.95));
    root.style.setProperty('--adaptive-slate-50', mixHexColors(surfaceBase, '#ffffff', 0.98));

    root.style.setProperty('--adaptive-spesa-canvas', surfaceBase);
    root.style.setProperty('--adaptive-spesa-card', mixHexColors(surfaceBase, '#ffffff', 0.095));
    root.style.setProperty('--adaptive-spesa-subtle', mixHexColors(surfaceBase, '#ffffff', 0.145));
    root.style.setProperty('--adaptive-spesa-control', mixHexColors(surfaceBase, '#ffffff', 0.205));
    root.style.setProperty('--adaptive-spesa-strong', mixHexColors(surfaceBase, '#ffffff', 0.275));
    root.style.setProperty('--adaptive-spesa-border', mixHexColors(surfaceBase, '#ffffff', 0.165));
    root.style.setProperty(
      '--adaptive-spesa-border-strong',
      mixHexColors(surfaceBase, '#ffffff', 0.24)
    );
    root.style.setProperty(
      '--adaptive-spesa-border-focus',
      mixHexColors(surfaceBase, '#ffffff', 0.32)
    );
  } else {
    const lum = relativeLuminance(activeBg);
    const lightBase = lum < 0.45 ? mixHexColors(activeBg, '#ffffff', 0.86) : activeBg;

    root.style.setProperty('--surface-card-light', mixHexColors(lightBase, '#ffffff', 0.8));
    root.style.setProperty('--adaptive-slate-50', mixHexColors(lightBase, '#000000', 0.035));
    root.style.setProperty('--adaptive-slate-100', mixHexColors(lightBase, '#000000', 0.075));
    root.style.setProperty('--adaptive-slate-200', mixHexColors(lightBase, '#000000', 0.13));
    root.style.setProperty('--adaptive-slate-300', mixHexColors(lightBase, '#000000', 0.22));
    root.style.setProperty('--adaptive-slate-400', mixHexColors(lightBase, '#18181b', 0.48));
    root.style.setProperty('--adaptive-slate-500', mixHexColors(lightBase, '#18181b', 0.62));
    root.style.setProperty('--adaptive-slate-600', mixHexColors(lightBase, '#18181b', 0.74));
    root.style.setProperty('--adaptive-slate-700', mixHexColors(lightBase, '#18181b', 0.84));
    root.style.setProperty('--adaptive-slate-800', mixHexColors(lightBase, '#18181b', 0.90));
    root.style.setProperty('--adaptive-slate-900', mixHexColors(lightBase, '#09090b', 0.94));
    root.style.setProperty('--adaptive-slate-950', mixHexColors(lightBase, '#09090b', 0.97));
  }

  if (document.body) {
    document.body.style.backgroundColor = activeBg;
  }
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', activeBg);
  }
}

function persistLocalAndApplySideEffects(next: AppSettings): void {
  if (typeof window !== 'undefined') {
    try {
      const { firestoreWritesDisabled: _runtimeOnly, ...persisted } = next;
      window.localStorage.setItem(APP_SETTINGS_STORAGE_KEY, JSON.stringify(persisted));
    } catch {
      // ignore localStorage quota errors
    }
  }
  applyThemeToDocument(next.theme, next.accentPalette, next.darkBgColor, next.lightBgColor);
  setFirestoreWritesDisabled(next.firestoreWritesDisabled);
  listeners.forEach((listener) => listener(next));
}

export function initAppSettings(): AppSettings {
  currentSettings = loadAppSettings();
  currentSyncMeta = loadSettingsSyncMeta(currentSettings);
  persistLocalAndApplySideEffects(currentSettings);
  return currentSettings;
}

export function getAppSettings(): AppSettings {
  return currentSettings;
}

export function updateAppSettings(patch: Partial<AppSettings>): AppSettings {
  const prev = currentSettings;
  const next = sanitizeSettings({ ...prev, ...patch });
  if (patch.defaultStartSection !== undefined) {
    persistDeviceStartSection(next.defaultStartSection);
  }
  if (areSettingsEqual(prev, next)) {
    return prev;
  }
  const cloudSyncedChanged = !areCloudSyncedSettingsEqual(prev, next);
  const editVersion = cloudSyncedChanged ? Date.now() : currentSyncMeta.updatedAt;
  if (cloudSyncedChanged) {
    currentSyncMeta = {
      updatedAt: editVersion,
      pendingCloudSync: true,
    };
    persistSettingsSyncMeta(currentSyncMeta);
  }
  currentSettings = next;
  persistLocalAndApplySideEffects(next);
  if (cloudSyncedChanged && cloudSettingsSaver) {
    try {
      const saveResult = cloudSettingsSaver(next);
      if (saveResult && typeof (saveResult as Promise<unknown>).then === 'function') {
        void (saveResult as Promise<unknown>).then((ok) => {
          if (ok === true) {
            markCloudSettingsSynced(editVersion);
          }
        });
      } else if (saveResult === true) {
        markCloudSettingsSynced(editVersion);
      }
    } catch {
      // keep pendingCloudSync = true on failure
    }
  }
  return currentSettings;
}

export function applySyncedAppSettingsFromCloud(
  rawSpecs?: string | null,
  rawNotes?: string | null,
  cloudUpdatedAtMs?: number
): boolean {
  if (!rawSpecs) return false;
  // Se l'utente ha modificato le impostazioni localmente (es. in Test Browser o offline),
  // non sovrascrivere mai le scelte locali con la copia precedente su Firestore.
  if (currentSyncMeta.pendingCloudSync) {
    return false;
  }
  try {
    const parsed = JSON.parse(rawSpecs) as Record<string, unknown>;
    const cloudVersion =
      typeof parsed.v === 'number' && Number.isFinite(parsed.v)
        ? parsed.v
        : typeof cloudUpdatedAtMs === 'number' && Number.isFinite(cloudUpdatedAtMs)
          ? cloudUpdatedAtMs
          : 0;
    if (currentSyncMeta.updatedAt > 0 && cloudVersion <= currentSyncMeta.updatedAt) {
      return false;
    }
    const mergedRaw =
      typeof rawNotes === 'string' && rawNotes.trim()
        ? { ...parsed, backendApiUrl: rawNotes.trim() }
        : parsed;
    const next: AppSettings = {
      ...sanitizeSettings(mergedRaw),
      // La pagina iniziale resta una preferenza locale di questo dispositivo/smartphone.
      defaultStartSection: currentSettings.defaultStartSection,
      // Non sovrascrivere mai lo stato locale della Modalità Test Browser con vecchi dati cloud.
      firestoreWritesDisabled: currentSettings.firestoreWritesDisabled,
    };
    const nextVersion = cloudVersion > 0 ? cloudVersion : Date.now();
    currentSyncMeta = {
      updatedAt: nextVersion,
      pendingCloudSync: false,
    };
    persistSettingsSyncMeta(currentSyncMeta);
    if (areSettingsEqual(currentSettings, next)) {
      return false;
    }
    currentSettings = next;
    persistLocalAndApplySideEffects(next);
    return true;
  } catch {
    return false;
  }
}

export function buildAppSettingsFirestorePayload(
  ownerId: string,
  settings: AppSettings,
  createdAt: unknown
): Record<string, unknown> {
  const clean = sanitizeSettings(settings);
  const {
    backendApiUrl,
    firestoreWritesDisabled: _runtimeOnly,
    defaultStartSection: _deviceLocalOnly,
    darkBgColor,
    lightBgColor,
    ...baseSpecs
  } = clean;
  const specsBase: Record<string, unknown> = {
    ...baseSpecs,
    ...(darkBgColor !== DEFAULT_DARK_BG_COLOR ? { darkBgColor } : {}),
    ...(lightBgColor !== DEFAULT_LIGHT_BG_COLOR ? { lightBgColor } : {}),
  };
  const versionStamp = currentSyncMeta.updatedAt || Date.now();
  const withVersionJson = JSON.stringify({ ...specsBase, v: versionStamp });
  const specsStr =
    withVersionJson.length <= 240
      ? withVersionJson
      : JSON.stringify(specsBase).slice(0, 240);
  return {
    ownerId,
    name: 'Impostazioni App',
    brand: 'my-home',
    model: 'app_settings_v2',
    category: 'altro',
    room: SYSTEM_ROOM_APP_SETTINGS,
    familyWarranty: false,
    specs: specsStr,
    ...(backendApiUrl ? { notes: backendApiUrl.slice(0, 200) } : {}),
    createdAt,
  };
}

export function resetAppSettings(): AppSettings {
  persistDeviceStartSection(DEFAULT_APP_SETTINGS.defaultStartSection);
  return updateAppSettings({ ...DEFAULT_APP_SETTINGS });
}

export function subscribeAppSettings(listener: (settings: AppSettings) => void): () => void {
  listeners.add(listener);
  listener(currentSettings);
  return () => {
    listeners.delete(listener);
  };
}

export function useAppSettings(): {
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetSettings: () => void;
} {
  const [settings, setSettings] = useState<AppSettings>(() => getAppSettings());

  useEffect(() => {
    return subscribeAppSettings(setSettings);
  }, []);

  return {
    settings,
    updateSettings: (patch) => {
      updateAppSettings(patch);
    },
    resetSettings: () => {
      resetAppSettings();
    },
  };
}
