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
  { id: 'spesa', label: 'Spesa', hint: 'Predefinito', hex: DEFAULT_DARK_BG_COLOR },
  { id: 'notte', label: 'Notte', hint: 'Blu notte', hex: '#020617' },
  { id: 'antracite', label: 'Antracite', hint: 'Neutro', hex: '#18181b' },
  { id: 'grafite', label: 'Grafite', hint: 'Ardesia', hex: '#0f172a' },
  { id: 'bosco', label: 'Bosco', hint: 'Verde scuro', hex: '#141e19' },
];

export const LIGHT_BG_PRESETS: readonly BgColorPreset[] = [
  { id: 'spesa_chiaro', label: 'Spesa', hint: 'Predefinito', hex: DEFAULT_LIGHT_BG_COLOR },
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
export const DEVICE_START_SECTION_STORAGE_KEY = 'myhome_device_start_section_v1';
export const APP_SETTINGS_DOC_ID = 'app_settings_state';
export const SYSTEM_ROOM_APP_SETTINGS = '__app_settings__';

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

let currentSettings: AppSettings = loadAppSettings();
const listeners = new Set<(settings: AppSettings) => void>();
let cloudSettingsSaver: ((settings: AppSettings) => void) | null = null;

export function registerCloudSettingsSaver(
  saver: ((settings: AppSettings) => void) | null
): void {
  cloudSettingsSaver = saver;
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
  const activeBg = theme === 'dark' ? darkBgColor : lightBgColor;
  root.style.setProperty('--surface-canvas', activeBg);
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
  currentSettings = next;
  persistLocalAndApplySideEffects(next);
  if (!areCloudSyncedSettingsEqual(prev, next)) {
    cloudSettingsSaver?.(next);
  }
  return currentSettings;
}

export function applySyncedAppSettingsFromCloud(
  rawSpecs?: string | null,
  rawNotes?: string | null
): boolean {
  if (!rawSpecs) return false;
  try {
    const parsed = JSON.parse(rawSpecs) as Record<string, unknown>;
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
  const specsOnly: Record<string, unknown> = {
    ...baseSpecs,
    ...(darkBgColor !== DEFAULT_DARK_BG_COLOR ? { darkBgColor } : {}),
    ...(lightBgColor !== DEFAULT_LIGHT_BG_COLOR ? { lightBgColor } : {}),
  };
  return {
    ownerId,
    name: 'Impostazioni App',
    brand: 'my-home',
    model: 'app_settings_v2',
    category: 'altro',
    room: SYSTEM_ROOM_APP_SETTINGS,
    familyWarranty: false,
    specs: JSON.stringify(specsOnly).slice(0, 240),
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
