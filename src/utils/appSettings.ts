import { useEffect, useState } from 'react';
import { setFirestoreWritesDisabled } from '../firebase';
import { NavSection } from '../types/home';

export type AppThemeMode = 'dark' | 'light';
export type AppAccentPalette = 'sky' | 'amber' | 'emerald' | 'teal' | 'indigo';
export type DefaultStartSection = NavSection | 'remember_last';
export type AppSpesaVariantDisplayMode = 'grouped' | 'separate';
export type AppSpesaMobileLayoutMode = 'grid' | 'list';
export type AppSpesaSortKey = 'name' | 'category' | 'ins' | 'md' | 'conad' | 'saving';
export type AppRemindersLayoutMode = 'grid' | 'list';
export type AppRemindersSortKey = 'urgency' | 'due_date' | 'progress' | 'title';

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
  spesaVariantDisplayMode: AppSpesaVariantDisplayMode;
  spesaMobileLayout: AppSpesaMobileLayoutMode;
  spesaMobileGroupByCategory: boolean;
  spesaHideCartAndVouchers: boolean;
  spesaSortKey: AppSpesaSortKey;
  spesaSortDir: 'asc' | 'desc';
  remindersLayoutMode: AppRemindersLayoutMode;
  remindersGroupByUrgency: boolean;
  remindersSortKey: AppRemindersSortKey;
  remindersSortDir: 'asc' | 'desc';
  sectionOrders: Record<string, string[]>;
}

export const APP_SETTINGS_STORAGE_KEY = 'myhome_app_settings_v2';
export const APP_SETTINGS_META_STORAGE_KEY = 'myhome_app_settings_meta_v1';
export const DEVICE_START_SECTION_STORAGE_KEY = 'myhome_device_start_section_v1';
export const APP_SETTINGS_DOC_ID = 'app_settings_state';
export const SYSTEM_ROOM_APP_SETTINGS = '__app_settings__';

const LEGACY_MOBILE_LAYOUT_KEY = 'myhome_grocery_mobile_layout_v1';
const LEGACY_MOBILE_GROUPED_KEY = 'myhome_grocery_mobile_grouped_v4';
const LEGACY_GROCERY_SORT_KEY = 'myhome_grocery_sort_v1';
const LEGACY_REMINDERS_VIEW_MODE_KEY = 'myhome_reminders_view_mode_v1';
const LEGACY_REMINDERS_MOBILE_LAYOUT_KEY = 'myhome_reminders_mobile_layout_v1';
const LEGACY_REMINDERS_MOBILE_GROUPED_KEY = 'myhome_reminders_mobile_grouped_v1';
const LEGACY_REMINDERS_SORT_KEY = 'myhome_reminders_sort_v1';
const SETTINGS_META_SCHEMA_VERSION = 3;

interface AppSettingsSyncMeta {
  updatedAt: number;
  pendingCloudSync: boolean;
  accountUid?: string | null;
  schemaVer?: number;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'dark',
  accentPalette: 'sky',
  darkBgColor: DEFAULT_DARK_BG_COLOR,
  lightBgColor: DEFAULT_LIGHT_BG_COLOR,
  firestoreWritesDisabled: false,
  sidebarAlwaysExpanded: false,
  compactDensity: true,
  defaultStartSection: 'home',
  showInlineTooltips: true,
  backendApiUrl: '',
  spesaVariantDisplayMode: 'separate',
  spesaMobileLayout: 'grid',
  spesaMobileGroupByCategory: true,
  spesaHideCartAndVouchers: false,
  spesaSortKey: 'name',
  spesaSortDir: 'asc',
  remindersLayoutMode: 'grid',
  remindersGroupByUrgency: true,
  remindersSortKey: 'urgency',
  remindersSortDir: 'asc',
  sectionOrders: {},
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

const VALID_SPESA_SORT_KEYS: readonly AppSpesaSortKey[] = [
  'name',
  'category',
  'ins',
  'md',
  'conad',
  'saving',
];

const VALID_REMINDERS_SORT_KEYS: readonly AppRemindersSortKey[] = [
  'urgency',
  'due_date',
  'progress',
  'title',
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

function sanitizeSectionOrders(raw: unknown): Record<string, string[]> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const entries = Object.entries(raw as Record<string, unknown>);
  const out: Record<string, string[]> = {};
  for (const [key, val] of entries.slice(0, 24)) {
    const cleanKey = key.trim().slice(0, 80);
    if (!cleanKey || !Array.isArray(val)) continue;
    const items = val
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .map((item) => item.trim().slice(0, 60))
      .slice(0, 48);
    if (items.length > 0) {
      out[cleanKey] = Array.from(new Set(items));
    }
  }
  return out;
}

function areSectionOrdersEqual(
  a: Record<string, string[]>,
  b: Record<string, string[]>
): boolean {
  const keysA = Object.keys(a).sort();
  const keysB = Object.keys(b).sort();
  if (keysA.length !== keysB.length) return false;
  for (let i = 0; i < keysA.length; i++) {
    const k = keysA[i];
    if (k !== keysB[i]) return false;
    const arrA = a[k] || [];
    const arrB = b[k] || [];
    if (arrA.length !== arrB.length) return false;
    for (let j = 0; j < arrA.length; j++) {
      if (arrA[j] !== arrB[j]) return false;
    }
  }
  return true;
}

function sanitizeSettings(raw: unknown): AppSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_APP_SETTINGS, sectionOrders: {} };
  }
  const obj = raw as Record<string, unknown>;
  const theme: AppThemeMode = obj.theme === 'light' ? 'light' : 'dark';
  const accentPalette: AppAccentPalette = VALID_ACCENT_PALETTES.includes(
    obj.accentPalette as AppAccentPalette
  )
    ? (obj.accentPalette as AppAccentPalette)
    : DEFAULT_APP_SETTINGS.accentPalette;

  const darkBgColor = normalizeHexColor(obj.darkBgColor, DEFAULT_APP_SETTINGS.darkBgColor);
  const lightBgColor = normalizeHexColor(obj.lightBgColor, DEFAULT_APP_SETTINGS.lightBgColor);

  const rawStart = obj.defaultStartSection ?? obj.start;
  const defaultStartSection: DefaultStartSection = VALID_START_SECTIONS.includes(
    rawStart as DefaultStartSection
  )
    ? (rawStart as DefaultStartSection)
    : DEFAULT_APP_SETTINGS.defaultStartSection;

  const rawWritesDisabled =
    typeof obj.firestoreWritesDisabled === 'boolean'
      ? obj.firestoreWritesDisabled
      : typeof obj.test === 'boolean'
        ? obj.test
        : DEFAULT_APP_SETTINGS.firestoreWritesDisabled;

  const rawSpesaMode = obj.spesaVariantDisplayMode ?? obj.spesaMode;
  const spesaVariantDisplayMode: AppSpesaVariantDisplayMode =
    rawSpesaMode === 'grouped' ? 'grouped' : 'separate';

  const spesaMobileLayout: AppSpesaMobileLayoutMode =
    obj.spesaMobileLayout === 'list' ? 'list' : 'grid';

  const spesaMobileGroupByCategory =
    typeof obj.spesaMobileGroupByCategory === 'boolean'
      ? obj.spesaMobileGroupByCategory
      : DEFAULT_APP_SETTINGS.spesaMobileGroupByCategory;

  const spesaHideCartAndVouchers =
    typeof obj.spesaHideCartAndVouchers === 'boolean'
      ? obj.spesaHideCartAndVouchers
      : DEFAULT_APP_SETTINGS.spesaHideCartAndVouchers;

  const spesaSortKey: AppSpesaSortKey = VALID_SPESA_SORT_KEYS.includes(
    obj.spesaSortKey as AppSpesaSortKey
  )
    ? (obj.spesaSortKey as AppSpesaSortKey)
    : DEFAULT_APP_SETTINGS.spesaSortKey;

  const spesaSortDir: 'asc' | 'desc' = obj.spesaSortDir === 'desc' ? 'desc' : 'asc';

  const remindersLayoutMode: AppRemindersLayoutMode =
    obj.remindersLayoutMode === 'list' ? 'list' : 'grid';

  const remindersGroupByUrgency =
    typeof obj.remindersGroupByUrgency === 'boolean'
      ? obj.remindersGroupByUrgency
      : DEFAULT_APP_SETTINGS.remindersGroupByUrgency;

  const remindersSortKey: AppRemindersSortKey = VALID_REMINDERS_SORT_KEYS.includes(
    obj.remindersSortKey as AppRemindersSortKey
  )
    ? (obj.remindersSortKey as AppRemindersSortKey)
    : DEFAULT_APP_SETTINGS.remindersSortKey;

  const remindersSortDir: 'asc' | 'desc' = obj.remindersSortDir === 'desc' ? 'desc' : 'asc';

  return {
    theme,
    accentPalette,
    darkBgColor,
    lightBgColor,
    firestoreWritesDisabled: rawWritesDisabled,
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
    spesaVariantDisplayMode,
    spesaMobileLayout,
    spesaMobileGroupByCategory,
    spesaHideCartAndVouchers,
    spesaSortKey,
    spesaSortDir,
    remindersLayoutMode,
    remindersGroupByUrgency,
    remindersSortKey,
    remindersSortDir,
    sectionOrders: sanitizeSectionOrders(obj.sectionOrders),
  };
}

function areCloudSyncedSettingsEqual(a: AppSettings, b: AppSettings): boolean {
  return (
    a.theme === b.theme &&
    a.accentPalette === b.accentPalette &&
    a.darkBgColor === b.darkBgColor &&
    a.lightBgColor === b.lightBgColor &&
    a.firestoreWritesDisabled === b.firestoreWritesDisabled &&
    a.sidebarAlwaysExpanded === b.sidebarAlwaysExpanded &&
    a.compactDensity === b.compactDensity &&
    a.defaultStartSection === b.defaultStartSection &&
    a.showInlineTooltips === b.showInlineTooltips &&
    a.backendApiUrl === b.backendApiUrl &&
    a.spesaVariantDisplayMode === b.spesaVariantDisplayMode &&
    a.spesaMobileLayout === b.spesaMobileLayout &&
    a.spesaMobileGroupByCategory === b.spesaMobileGroupByCategory &&
    a.spesaHideCartAndVouchers === b.spesaHideCartAndVouchers &&
    a.spesaSortKey === b.spesaSortKey &&
    a.spesaSortDir === b.spesaSortDir &&
    a.remindersLayoutMode === b.remindersLayoutMode &&
    a.remindersGroupByUrgency === b.remindersGroupByUrgency &&
    a.remindersSortKey === b.remindersSortKey &&
    a.remindersSortDir === b.remindersSortDir &&
    areSectionOrdersEqual(a.sectionOrders, b.sectionOrders)
  );
}

function areSettingsEqual(a: AppSettings, b: AppSettings): boolean {
  return areCloudSyncedSettingsEqual(a, b);
}

function loadLegacyStartSection(): DefaultStartSection {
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

function syncLegacyStorageMirrors(settings: AppSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEVICE_START_SECTION_STORAGE_KEY, settings.defaultStartSection);
    window.localStorage.setItem(LEGACY_MOBILE_LAYOUT_KEY, settings.spesaMobileLayout);
    window.localStorage.setItem(
      LEGACY_MOBILE_GROUPED_KEY,
      settings.spesaMobileGroupByCategory ? 'true' : 'false'
    );
    window.localStorage.setItem(
      LEGACY_GROCERY_SORT_KEY,
      JSON.stringify({ key: settings.spesaSortKey, dir: settings.spesaSortDir })
    );
    window.localStorage.setItem(LEGACY_REMINDERS_VIEW_MODE_KEY, settings.remindersLayoutMode);
    window.localStorage.setItem(LEGACY_REMINDERS_MOBILE_LAYOUT_KEY, settings.remindersLayoutMode);
    window.localStorage.setItem(
      LEGACY_REMINDERS_MOBILE_GROUPED_KEY,
      settings.remindersGroupByUrgency ? 'true' : 'false'
    );
    window.localStorage.setItem(
      LEGACY_REMINDERS_SORT_KEY,
      JSON.stringify({ key: settings.remindersSortKey, dir: settings.remindersSortDir })
    );
    for (const [storageKey, order] of Object.entries(settings.sectionOrders)) {
      if (storageKey && Array.isArray(order) && order.length > 0) {
        window.localStorage.setItem(storageKey, JSON.stringify(order));
      }
    }
  } catch {
    // ignore storage write error
  }
}

export function loadAppSettings(): AppSettings {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_APP_SETTINGS, sectionOrders: {} };
  }
  const legacyStart = loadLegacyStartSection();
  let legacyLayout: AppSpesaMobileLayoutMode = DEFAULT_APP_SETTINGS.spesaMobileLayout;
  let legacyGrouped = DEFAULT_APP_SETTINGS.spesaMobileGroupByCategory;
  let legacySortKey: AppSpesaSortKey = DEFAULT_APP_SETTINGS.spesaSortKey;
  let legacySortDir: 'asc' | 'desc' = DEFAULT_APP_SETTINGS.spesaSortDir;
  let legacyRemindersGrouped = DEFAULT_APP_SETTINGS.remindersGroupByUrgency;
  let legacyRemindersSortKey: AppRemindersSortKey = DEFAULT_APP_SETTINGS.remindersSortKey;
  let legacyRemindersSortDir: 'asc' | 'desc' = DEFAULT_APP_SETTINGS.remindersSortDir;

  try {
    const rawLayout = window.localStorage.getItem(LEGACY_MOBILE_LAYOUT_KEY);
    if (rawLayout === 'list' || rawLayout === 'grid') legacyLayout = rawLayout;
    const rawGrouped = window.localStorage.getItem(LEGACY_MOBILE_GROUPED_KEY);
    if (rawGrouped === 'false') legacyGrouped = false;
    const rawSort = window.localStorage.getItem(LEGACY_GROCERY_SORT_KEY);
    if (rawSort) {
      const parsedSort = JSON.parse(rawSort) as { key?: string; dir?: string };
      if (parsedSort.key && VALID_SPESA_SORT_KEYS.includes(parsedSort.key as AppSpesaSortKey)) {
        legacySortKey = parsedSort.key as AppSpesaSortKey;
      }
      if (parsedSort.dir === 'asc' || parsedSort.dir === 'desc') {
        legacySortDir = parsedSort.dir;
      }
    }
    const rawRemGrouped = window.localStorage.getItem(LEGACY_REMINDERS_MOBILE_GROUPED_KEY);
    if (rawRemGrouped === 'false') legacyRemindersGrouped = false;
    const rawRemSort = window.localStorage.getItem(LEGACY_REMINDERS_SORT_KEY);
    if (rawRemSort) {
      const parsedRemSort = JSON.parse(rawRemSort) as { key?: string; dir?: string };
      if (
        parsedRemSort.key &&
        VALID_REMINDERS_SORT_KEYS.includes(parsedRemSort.key as AppRemindersSortKey)
      ) {
        legacyRemindersSortKey = parsedRemSort.key as AppRemindersSortKey;
      }
      if (parsedRemSort.dir === 'asc' || parsedRemSort.dir === 'desc') {
        legacyRemindersSortDir = parsedRemSort.dir;
      }
    }
  } catch {
    // ignore storage read error
  }

  try {
    const raw = window.localStorage.getItem(APP_SETTINGS_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_APP_SETTINGS,
        defaultStartSection: legacyStart,
        spesaMobileLayout: legacyLayout,
        spesaMobileGroupByCategory: legacyGrouped,
        spesaSortKey: legacySortKey,
        spesaSortDir: legacySortDir,
        remindersGroupByUrgency: legacyRemindersGrouped,
        remindersSortKey: legacyRemindersSortKey,
        remindersSortDir: legacyRemindersSortDir,
        sectionOrders: {},
      };
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const hydrated: Record<string, unknown> = { ...parsed };
    if (hydrated.defaultStartSection === undefined && legacyStart !== DEFAULT_APP_SETTINGS.defaultStartSection) {
      hydrated.defaultStartSection = legacyStart;
    }
    if (hydrated.spesaMobileLayout === undefined) {
      hydrated.spesaMobileLayout = legacyLayout;
    }
    if (hydrated.spesaMobileGroupByCategory === undefined) {
      hydrated.spesaMobileGroupByCategory = legacyGrouped;
    }
    if (hydrated.spesaSortKey === undefined) {
      hydrated.spesaSortKey = legacySortKey;
      hydrated.spesaSortDir = legacySortDir;
    }
    if (hydrated.remindersGroupByUrgency === undefined) {
      hydrated.remindersGroupByUrgency = legacyRemindersGrouped;
    }
    if (hydrated.remindersSortKey === undefined) {
      hydrated.remindersSortKey = legacyRemindersSortKey;
      hydrated.remindersSortDir = legacyRemindersSortDir;
    }
    return sanitizeSettings(hydrated);
  } catch {
    return {
      ...DEFAULT_APP_SETTINGS,
      defaultStartSection: legacyStart,
      spesaMobileLayout: legacyLayout,
      spesaMobileGroupByCategory: legacyGrouped,
      spesaSortKey: legacySortKey,
      spesaSortDir: legacySortDir,
      remindersGroupByUrgency: legacyRemindersGrouped,
      remindersSortKey: legacyRemindersSortKey,
      remindersSortDir: legacyRemindersSortDir,
      sectionOrders: {},
    };
  }
}

function loadSettingsSyncMeta(settings: AppSettings): AppSettingsSyncMeta {
  if (typeof window === 'undefined') {
    return { updatedAt: 0, pendingCloudSync: false, schemaVer: SETTINGS_META_SCHEMA_VERSION };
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
        accountUid: typeof parsed.accountUid === 'string' ? parsed.accountUid : null,
        schemaVer: typeof parsed.schemaVer === 'number' ? parsed.schemaVer : 1,
      };
    }
    const rawSettings = window.localStorage.getItem(APP_SETTINGS_STORAGE_KEY);
    if (rawSettings && !areCloudSyncedSettingsEqual(settings, DEFAULT_APP_SETTINGS)) {
      const initialMeta: AppSettingsSyncMeta = {
        updatedAt: Date.now(),
        pendingCloudSync: true,
        schemaVer: SETTINGS_META_SCHEMA_VERSION,
      };
      window.localStorage.setItem(APP_SETTINGS_META_STORAGE_KEY, JSON.stringify(initialMeta));
      return initialMeta;
    }
  } catch {
    // ignore storage read error
  }
  return { updatedAt: 0, pendingCloudSync: false, schemaVer: SETTINGS_META_SCHEMA_VERSION };
}

function persistSettingsSyncMeta(meta: AppSettingsSyncMeta): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      APP_SETTINGS_META_STORAGE_KEY,
      JSON.stringify({ ...meta, schemaVer: SETTINGS_META_SCHEMA_VERSION })
    );
  } catch {
    // ignore storage write error
  }
}

let currentSettings: AppSettings = loadAppSettings();
let currentSyncMeta: AppSettingsSyncMeta = loadSettingsSyncMeta(currentSettings);
const listeners = new Set<(settings: AppSettings) => void>();
let cloudSettingsSaver:
  | ((
      settings: AppSettings,
      options?: { bypassTestMode?: boolean }
    ) => Promise<boolean> | boolean | void)
  | null = null;

export function registerCloudSettingsSaver(
  saver:
    | ((
        settings: AppSettings,
        options?: { bypassTestMode?: boolean }
      ) => Promise<boolean> | boolean | void)
    | null
): void {
  cloudSettingsSaver = saver;
}

export function setAppSettingsAccountUid(uid: string | null): void {
  const cleanUid = uid?.trim() || null;
  if (!cleanUid) {
    if (currentSyncMeta.accountUid !== null) {
      currentSyncMeta = {
        ...currentSyncMeta,
        accountUid: null,
      };
      persistSettingsSyncMeta(currentSyncMeta);
    }
    return;
  }
  const prevUid = currentSyncMeta.accountUid ?? null;
  if (prevUid && prevUid !== cleanUid) {
    // Switched to another signed-in account: pull that account's cloud settings cleanly.
    currentSyncMeta = {
      updatedAt: 0,
      pendingCloudSync: false,
      accountUid: cleanUid,
      schemaVer: SETTINGS_META_SCHEMA_VERSION,
    };
    persistSettingsSyncMeta(currentSyncMeta);
    return;
  }
  if (!prevUid && !currentSyncMeta.pendingCloudSync) {
    currentSyncMeta = {
      updatedAt:
        currentSyncMeta.schemaVer === SETTINGS_META_SCHEMA_VERSION
          ? currentSyncMeta.updatedAt
          : 0,
      pendingCloudSync: false,
      accountUid: cleanUid,
      schemaVer: SETTINGS_META_SCHEMA_VERSION,
    };
    persistSettingsSyncMeta(currentSyncMeta);
  }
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
    ...currentSyncMeta,
    updatedAt: currentSyncMeta.updatedAt || Date.now(),
    pendingCloudSync: false,
    schemaVer: SETTINGS_META_SCHEMA_VERSION,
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
      window.localStorage.setItem(APP_SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore localStorage quota errors
    }
    syncLegacyStorageMirrors(next);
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
  const next = sanitizeSettings({
    ...prev,
    ...patch,
    ...(patch.sectionOrders !== undefined
      ? { sectionOrders: patch.sectionOrders }
      : { sectionOrders: prev.sectionOrders }),
  });
  if (areSettingsEqual(prev, next)) {
    return prev;
  }
  const cloudSyncedChanged = !areCloudSyncedSettingsEqual(prev, next);
  const editVersion = cloudSyncedChanged ? Date.now() : currentSyncMeta.updatedAt;
  const enablingTestModeNow =
    prev.firestoreWritesDisabled === false && next.firestoreWritesDisabled === true;
  if (cloudSyncedChanged) {
    currentSyncMeta = {
      ...currentSyncMeta,
      updatedAt: editVersion,
      pendingCloudSync: true,
      schemaVer: SETTINGS_META_SCHEMA_VERSION,
    };
    persistSettingsSyncMeta(currentSyncMeta);
  }
  currentSettings = next;
  persistLocalAndApplySideEffects(next);
  if (cloudSyncedChanged && cloudSettingsSaver) {
    try {
      const saveResult = cloudSettingsSaver(
        next,
        enablingTestModeNow ? { bypassTestMode: true } : undefined
      );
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
  cloudUpdatedAtMs?: number,
  rawManualExtractText?: string | null
): boolean {
  const candidateJson =
    typeof rawManualExtractText === 'string' && rawManualExtractText.trim().startsWith('{')
      ? rawManualExtractText
      : rawSpecs;
  if (!candidateJson) return false;
  try {
    const parsedFull = JSON.parse(candidateJson) as Record<string, unknown>;
    let parsedSpecsFallback: Record<string, unknown> = {};
    if (rawSpecs && rawSpecs !== candidateJson && rawSpecs.trim().startsWith('{')) {
      try {
        parsedSpecsFallback = JSON.parse(rawSpecs) as Record<string, unknown>;
      } catch {
        // ignore invalid fallback specs json
      }
    }
    const parsed = { ...parsedSpecsFallback, ...parsedFull };
    const cloudVersion =
      typeof parsed.v === 'number' && Number.isFinite(parsed.v)
        ? parsed.v
        : typeof cloudUpdatedAtMs === 'number' && Number.isFinite(cloudUpdatedAtMs)
          ? cloudUpdatedAtMs
          : 0;

    // Se ci sono modifiche locali non ancora inviate su cloud e la copia cloud non è più recente, mantieni le modifiche locali.
    if (
      currentSyncMeta.pendingCloudSync &&
      currentSyncMeta.updatedAt > 0 &&
      cloudVersion <= currentSyncMeta.updatedAt
    ) {
      return false;
    }
    if (currentSyncMeta.updatedAt > 0 && cloudVersion <= currentSyncMeta.updatedAt) {
      return false;
    }

    const mergedRaw =
      typeof rawNotes === 'string' && rawNotes.trim()
        ? { ...parsed, backendApiUrl: rawNotes.trim() }
        : parsed;
    const next = sanitizeSettings(mergedRaw);
    const nextVersion = cloudVersion > 0 ? cloudVersion : Date.now();
    currentSyncMeta = {
      ...currentSyncMeta,
      updatedAt: nextVersion,
      pendingCloudSync: false,
      schemaVer: SETTINGS_META_SCHEMA_VERSION,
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
    darkBgColor,
    lightBgColor,
    ...rest
  } = clean;
  const versionStamp = currentSyncMeta.updatedAt || Date.now();

  const fullPayloadObj: Record<string, unknown> = {
    ...rest,
    ...(darkBgColor !== DEFAULT_DARK_BG_COLOR ? { darkBgColor } : {}),
    ...(lightBgColor !== DEFAULT_LIGHT_BG_COLOR ? { lightBgColor } : {}),
    v: versionStamp,
  };
  const fullJson = JSON.stringify(fullPayloadObj).slice(0, 12_000);

  // Compact summary inside specs (strictly <= 240 chars per firestore.rules)
  const compactSpecsObj: Record<string, unknown> = {
    theme: clean.theme,
    accentPalette: clean.accentPalette,
    start: clean.defaultStartSection,
    test: clean.firestoreWritesDisabled,
    spesaMode: clean.spesaVariantDisplayMode,
    v: versionStamp,
  };
  const compactJson = JSON.stringify(compactSpecsObj);
  const specsStr =
    compactJson.length <= 240
      ? compactJson
      : JSON.stringify({
          theme: clean.theme,
          accentPalette: clean.accentPalette,
          test: clean.firestoreWritesDisabled,
          v: versionStamp,
        }).slice(0, 240);

  return {
    ownerId,
    name: 'Impostazioni App',
    brand: 'my-home',
    model: 'app_settings_v3',
    category: 'altro',
    room: SYSTEM_ROOM_APP_SETTINGS,
    familyWarranty: false,
    specs: specsStr,
    ...(backendApiUrl ? { notes: backendApiUrl.slice(0, 200) } : {}),
    manualExtractText: fullJson,
    createdAt,
  };
}

export function resetAppSettings(): AppSettings {
  return updateAppSettings({
    ...DEFAULT_APP_SETTINGS,
    sectionOrders: {},
  });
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
