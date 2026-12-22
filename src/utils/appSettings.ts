import { useEffect, useState } from 'react';
import { setFirestoreWritesDisabled } from '../firebase';
import { NavSection } from '../types/home';

export type AppThemeMode = 'dark' | 'light';
export type AppAccentPalette = 'sky' | 'amber' | 'emerald' | 'teal' | 'indigo';
export type DefaultStartSection = NavSection | 'remember_last';
export type AppLayoutMode = 'grid' | 'list';
export type AppSpesaVariantDisplayMode = 'grouped' | 'separate';
export type AppSpesaMobileLayoutMode = AppLayoutMode;
export type AppSpesaSortKey = 'name' | 'category' | 'ins' | 'md' | 'conad' | 'saving';
export type AppRemindersLayoutMode = AppLayoutMode;
export type AppRemindersSortKey = 'urgency' | 'due_date' | 'progress' | 'title';
export type AppRecipesLayoutMode = AppLayoutMode;
export type AppRecipesSortKey = 'title' | 'time';
export type AppHomeMobileSortMode = 'alpha_asc' | 'alpha_desc' | 'menu';
export type AppDomoticsSortKey = 'date' | 'mode' | 'time' | 'targetTemp' | 'rooms' | 'totalKwh';
export type AppEnergySectionKey =
  | 'mappa'
  | 'classifica'
  | 'accensioni'
  | 'dettaglioMensile'
  | 'bollette';
export type AppBillsAllSortKey =
  | 'date_desc'
  | 'date_asc'
  | 'amount_desc'
  | 'amount_asc'
  | 'name_asc'
  | 'name_desc';
export type AppBillsUtilitySectionKey = 'luce' | 'acqua' | 'tari' | 'gse';
export type AppDocsSortBy = 'pinned_name' | 'name_asc' | 'product_origin' | 'date_desc';
export type AppDocsDomainSectionKey =
  | 'periodici'
  | 'casa'
  | 'lavoro'
  | 'identita'
  | 'prodotti'
  | 'auto'
  | 'bollette';
export type AppResearchesSortField =
  | 'title'
  | 'price'
  | 'brand'
  | 'store'
  | 'room'
  | 'status'
  | 'recent';
export type AppCarLogSortKey = 'date' | 'cost' | 'km';
export type AppVintedSortField = 'date' | 'profit' | 'price';
export type AppWorkPayslipSortKey = 'period' | 'net_pay';
export type AppPasticciSortField = 'order' | 'recent' | 'title';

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
  spesaExcludeNonFoodInList: boolean;
  spesaSortKey: AppSpesaSortKey;
  spesaSortDir: 'asc' | 'desc';
  remindersLayoutMode: AppRemindersLayoutMode;
  remindersGroupByUrgency: boolean;
  remindersSortKey: AppRemindersSortKey;
  remindersSortDir: 'asc' | 'desc';
  recipesMobileLayout: AppRecipesLayoutMode;
  recipesGroupByCategory: boolean;
  recipesMobileShowKpis: boolean;
  recipesSortKey: AppRecipesSortKey;
  recipesSortDir: 'asc' | 'desc';
  homeMobileLayout: AppLayoutMode;
  homeMobileGrouped: boolean;
  homeMobileSort: AppHomeMobileSortMode;
  overviewMobileLayout: AppLayoutMode;
  overviewMobileShowClimate: boolean;
  domoticsMobileLayout: AppLayoutMode;
  domoticsMobileShowAutopilot: boolean;
  domoticsSortKey: AppDomoticsSortKey;
  domoticsSortDir: 'asc' | 'desc';
  energyMobileLayout: AppLayoutMode;
  energyMobileShowKpis: boolean;
  energyMobileShowAutopilot: boolean;
  energyMobileShowLegend: boolean;
  energyOpenSections: Record<AppEnergySectionKey, boolean>;
  billsViewMode: AppLayoutMode;
  billsMobileLayout: AppLayoutMode;
  billsMobileShowKpis: boolean;
  billsMobileShowGuides: boolean;
  billsGroupAll: boolean;
  billsAllSort: AppBillsAllSortKey;
  billsCollapsedSections: Record<AppBillsUtilitySectionKey, boolean>;
  docsViewMode: AppLayoutMode;
  docsGroupByProduct: boolean;
  docsSortBy: AppDocsSortBy;
  docsSortDir: 'asc' | 'desc';
  docsGroupBillsByType: boolean;
  docsBillSortBy: AppBillsAllSortKey;
  docsCollapsedSections: Record<AppDocsDomainSectionKey, boolean>;
  docsMobileLayout: AppLayoutMode;
  docsMobileShowKpis: boolean;
  researchesViewMode: AppLayoutMode;
  researchesGroupByRoom: boolean;
  researchesSortField: AppResearchesSortField;
  researchesSortDir: 'asc' | 'desc';
  researchesCollapsedRooms: Record<string, boolean>;
  researchesMobileLayout: AppLayoutMode;
  researchesMobileShowKpis: boolean;
  tendeSoleTodoDone: Record<string, boolean>;
  carMobileLayout: AppLayoutMode;
  carMobileShowKpis: boolean;
  carLogSortKey: AppCarLogSortKey;
  carLogSortDir: 'asc' | 'desc';
  vintedMobileLayout: AppLayoutMode;
  vintedMobileShowKpis: boolean;
  vintedSortField: AppVintedSortField;
  vintedSortDir: 'asc' | 'desc';
  workMobileLayout: AppLayoutMode;
  workMobileShowKpis: boolean;
  workCollapsedSections: Record<string, boolean>;
  workPayslipSortKey: AppWorkPayslipSortKey;
  workPayslipSortDir: 'asc' | 'desc';
  pasticciMobileLayout: AppLayoutMode;
  pasticciMobileShowKpis: boolean;
  pasticciSortField: AppPasticciSortField;
  pasticciSortDir: 'asc' | 'desc';
  infoMobileLayout: AppLayoutMode;
  infoMobileShowKpis: boolean;
  settingsMobileLayout: AppLayoutMode;
  settingsMobileShowKpis: boolean;
  valigiaLayoutMode: AppLayoutMode;
  valigiaGroupByCategory: boolean;
  valigiaShowSeasonBadge: boolean;
  valigiaShowCategoryBadge: boolean;
  valigiaReturnMode: boolean;
  sectionOrders: Record<string, string[]>;
  kpisDefaultHiddenV1: boolean;
}

const SESSION_ONLY_SETTING_KEYS = [
  'spesaSortKey',
  'spesaSortDir',
  'remindersSortKey',
  'remindersSortDir',
  'recipesSortKey',
  'recipesSortDir',
  'homeMobileSort',
  'domoticsSortKey',
  'domoticsSortDir',
  'billsAllSort',
  'docsSortBy',
  'docsSortDir',
  'docsBillSortBy',
  'researchesSortField',
  'researchesSortDir',
  'carLogSortKey',
  'carLogSortDir',
  'vintedSortField',
  'vintedSortDir',
  'workPayslipSortKey',
  'workPayslipSortDir',
  'pasticciSortField',
  'pasticciSortDir',
] as const;

type SessionOnlySettingKey = (typeof SESSION_ONLY_SETTING_KEYS)[number];

function stripSessionOnlySettings<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = { ...obj };
  for (const key of SESSION_ONLY_SETTING_KEYS) {
    delete out[key];
  }
  return out;
}

function pickSessionOnlySettings(settings: AppSettings): Pick<AppSettings, SessionOnlySettingKey> {
  return {
    spesaSortKey: settings.spesaSortKey,
    spesaSortDir: settings.spesaSortDir,
    remindersSortKey: settings.remindersSortKey,
    remindersSortDir: settings.remindersSortDir,
    recipesSortKey: settings.recipesSortKey,
    recipesSortDir: settings.recipesSortDir,
    homeMobileSort: settings.homeMobileSort,
    domoticsSortKey: settings.domoticsSortKey,
    domoticsSortDir: settings.domoticsSortDir,
    billsAllSort: settings.billsAllSort,
    docsSortBy: settings.docsSortBy,
    docsSortDir: settings.docsSortDir,
    docsBillSortBy: settings.docsBillSortBy,
    researchesSortField: settings.researchesSortField,
    researchesSortDir: settings.researchesSortDir,
    carLogSortKey: settings.carLogSortKey,
    carLogSortDir: settings.carLogSortDir,
    vintedSortField: settings.vintedSortField,
    vintedSortDir: settings.vintedSortDir,
    workPayslipSortKey: settings.workPayslipSortKey,
    workPayslipSortDir: settings.workPayslipSortDir,
    pasticciSortField: settings.pasticciSortField,
    pasticciSortDir: settings.pasticciSortDir,
  };
}

function areSessionOnlySettingsEqual(a: AppSettings, b: AppSettings): boolean {
  for (const key of SESSION_ONLY_SETTING_KEYS) {
    if (a[key] !== b[key]) return false;
  }
  return true;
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
const LEGACY_RECIPES_MOBILE_LAYOUT_KEY = 'myhome_recipes_mobile_layout_v1';
const LEGACY_RECIPES_GROUPED_KEY = 'myhome_recipes_group_by_category_v1';
const LEGACY_RECIPES_SHOW_KPI_KEY = 'myhome_recipes_mobile_show_kpi_v1';
const LEGACY_HOME_MOBILE_LAYOUT_KEY = 'myhome_homebase_mobile_layout_v1';
const LEGACY_HOME_MOBILE_GROUPED_KEY = 'myhome_homebase_mobile_grouped_v1';
const LEGACY_HOME_MOBILE_SORT_KEY = 'myhome_homebase_mobile_sort_v1';
const LEGACY_OVERVIEW_MOBILE_LAYOUT_KEY = 'myhome_overview_mobile_layout_v1';
const LEGACY_OVERVIEW_SHOW_CLIMATE_KEY = 'myhome_overview_mobile_show_climate_v1';
const LEGACY_DOMOTICS_MOBILE_LAYOUT_KEY = 'myhome_domotics_mobile_layout_v1';
const LEGACY_DOMOTICS_SHOW_AUTOPILOT_KEY = 'myhome_domotics_mobile_show_autopilot_v1';
const LEGACY_ENERGY_MOBILE_LAYOUT_KEY = 'myhome_energy_mobile_layout_v1';
const LEGACY_ENERGY_SHOW_KPI_KEY = 'myhome_energy_mobile_show_kpi_v1';
const LEGACY_ENERGY_SHOW_AUTOPILOT_KEY = 'myhome_energy_mobile_show_autopilot_v1';
const LEGACY_ENERGY_SHOW_LEGEND_KEY = 'myhome_energy_mobile_show_legend_v1';
const LEGACY_BILLS_VIEW_MODE_KEY = 'myhome_bills_view_mode_v1';
const LEGACY_BILLS_COLLAPSED_SECTIONS_KEY = 'myhome_bills_collapsed_sections_v1';
const LEGACY_BILLS_MOBILE_LAYOUT_KEY = 'myhome_bills_mobile_layout_v1';
const LEGACY_BILLS_MOBILE_GUIDES_KEY = 'myhome_bills_mobile_show_guides_v1';
const LEGACY_DOCS_VIEW_MODE_KEY = 'myhome_documents_view_mode_v1';
const LEGACY_DOCS_GROUP_BY_PRODUCT_KEY = 'myhome_documents_group_by_product_v1';
const LEGACY_DOCS_SORT_BY_KEY = 'myhome_documents_sort_by_v1';
const LEGACY_DOCS_SORT_DIR_KEY = 'myhome_documents_sort_dir_v1';
const LEGACY_DOCS_GROUP_BILLS_BY_TYPE_KEY = 'myhome_documents_group_bills_by_type_v1';
const LEGACY_DOCS_BILL_SORT_BY_KEY = 'myhome_documents_bill_sort_v1';
const LEGACY_DOCS_COLLAPSED_SECTIONS_KEY = 'myhome_documents_collapsed_sections_v1';
const LEGACY_DOCS_MOBILE_LAYOUT_KEY = 'myhome_docs_mobile_layout_v1';
const LEGACY_DOCS_MOBILE_SHOW_KPI_KEY = 'myhome_docs_mobile_show_kpi_v1';
const LEGACY_RESEARCHES_VIEW_MODE_KEY = 'myhome_researches_view_mode';
const LEGACY_RESEARCHES_GROUP_BY_ROOM_KEY = 'myhome_researches_group_by_room';
const LEGACY_RESEARCHES_COLLAPSED_ROOMS_KEY = 'myhome_researches_collapsed_rooms_v1';
const LEGACY_RESEARCHES_MOBILE_LAYOUT_KEY = 'myhome_researches_mobile_layout_v1';
const LEGACY_RESEARCHES_MOBILE_SHOW_KPI_KEY = 'myhome_researches_mobile_show_kpi_v1';
const LEGACY_TENDE_SOLE_TODO_KEY = 'myhome:tende-sole-ecobonus-todo:v1';
const LEGACY_CAR_MOBILE_LAYOUT_KEY = 'myhome_car_mobile_layout_v1';
const LEGACY_CAR_MOBILE_SHOW_KPI_KEY = 'myhome_car_mobile_show_kpi_v1';
const LEGACY_VINTED_MOBILE_LAYOUT_KEY = 'myhome_vinted_mobile_layout_v1';
const LEGACY_VINTED_MOBILE_SHOW_KPI_KEY = 'myhome_vinted_mobile_show_kpi_v1';
const LEGACY_WORK_COLLAPSED_SECTIONS_KEY = 'myhome_lavoro_collapsed_sections_v1';
const LEGACY_WORK_MOBILE_LAYOUT_KEY = 'myhome_work_mobile_layout_v1';
const LEGACY_WORK_MOBILE_SHOW_KPI_KEY = 'myhome_work_mobile_show_kpi_v1';
const LEGACY_PASTICCI_MOBILE_LAYOUT_KEY = 'myhome_pasticci_mobile_layout_v1';
const LEGACY_PASTICCI_MOBILE_SHOW_KPI_KEY = 'myhome_pasticci_mobile_show_kpi_v1';
const LEGACY_INFO_MOBILE_LAYOUT_KEY = 'myhome_info_mobile_layout_v1';
const LEGACY_INFO_MOBILE_SHOW_KPI_KEY = 'myhome_info_mobile_show_kpi_v1';
const LEGACY_SETTINGS_MOBILE_LAYOUT_KEY = 'myhome_settings_mobile_layout_v1';
const LEGACY_SETTINGS_MOBILE_SHOW_KPI_KEY = 'myhome_settings_mobile_show_kpi_v1';
const SETTINGS_META_SCHEMA_VERSION = 3;

interface AppSettingsSyncMeta {
  updatedAt: number;
  pendingCloudSync: boolean;
  accountUid?: string | null;
  lastAccountUid?: string | null;
  schemaVer?: number;
}

export const DEFAULT_ENERGY_OPEN_SECTIONS: Record<AppEnergySectionKey, boolean> = {
  mappa: true,
  classifica: true,
  accensioni: false,
  dettaglioMensile: false,
  bollette: false,
};

export const DEFAULT_BILLS_COLLAPSED_SECTIONS: Record<AppBillsUtilitySectionKey, boolean> = {
  luce: false,
  acqua: false,
  tari: false,
  gse: false,
};

export const DEFAULT_DOCS_COLLAPSED_SECTIONS: Record<AppDocsDomainSectionKey, boolean> = {
  periodici: true,
  casa: true,
  lavoro: true,
  identita: true,
  prodotti: true,
  auto: true,
  bollette: true,
};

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
  spesaExcludeNonFoodInList: false,
  spesaSortKey: 'name',
  spesaSortDir: 'asc',
  remindersLayoutMode: 'grid',
  remindersGroupByUrgency: true,
  remindersSortKey: 'urgency',
  remindersSortDir: 'asc',
  recipesMobileLayout: 'grid',
  recipesGroupByCategory: true,
  recipesMobileShowKpis: false,
  recipesSortKey: 'title',
  recipesSortDir: 'asc',
  homeMobileLayout: 'grid',
  homeMobileGrouped: false,
  homeMobileSort: 'alpha_asc',
  overviewMobileLayout: 'grid',
  overviewMobileShowClimate: true,
  domoticsMobileLayout: 'grid',
  domoticsMobileShowAutopilot: true,
  domoticsSortKey: 'date',
  domoticsSortDir: 'desc',
  energyMobileLayout: 'grid',
  energyMobileShowKpis: false,
  energyMobileShowAutopilot: true,
  energyMobileShowLegend: true,
  energyOpenSections: { ...DEFAULT_ENERGY_OPEN_SECTIONS },
  billsViewMode: 'list',
  billsMobileLayout: 'grid',
  billsMobileShowKpis: false,
  billsMobileShowGuides: false,
  billsGroupAll: true,
  billsAllSort: 'date_desc',
  billsCollapsedSections: { ...DEFAULT_BILLS_COLLAPSED_SECTIONS },
  docsViewMode: 'list',
  docsGroupByProduct: true,
  docsSortBy: 'pinned_name',
  docsSortDir: 'asc',
  docsGroupBillsByType: true,
  docsBillSortBy: 'date_desc',
  docsCollapsedSections: { ...DEFAULT_DOCS_COLLAPSED_SECTIONS },
  docsMobileLayout: 'grid',
  docsMobileShowKpis: false,
  researchesViewMode: 'list',
  researchesGroupByRoom: false,
  researchesSortField: 'title',
  researchesSortDir: 'asc',
  researchesCollapsedRooms: {},
  researchesMobileLayout: 'grid',
  researchesMobileShowKpis: false,
  tendeSoleTodoDone: {},
  carMobileLayout: 'grid',
  carMobileShowKpis: false,
  carLogSortKey: 'date',
  carLogSortDir: 'desc',
  vintedMobileLayout: 'grid',
  vintedMobileShowKpis: false,
  vintedSortField: 'date',
  vintedSortDir: 'desc',
  workMobileLayout: 'grid',
  workMobileShowKpis: false,
  workCollapsedSections: {},
  workPayslipSortKey: 'period',
  workPayslipSortDir: 'desc',
  pasticciMobileLayout: 'list',
  pasticciMobileShowKpis: false,
  pasticciSortField: 'order',
  pasticciSortDir: 'desc',
  infoMobileLayout: 'grid',
  infoMobileShowKpis: false,
  settingsMobileLayout: 'grid',
  settingsMobileShowKpis: false,
  valigiaLayoutMode: 'grid',
  valigiaGroupByCategory: false,
  valigiaShowSeasonBadge: true,
  valigiaShowCategoryBadge: false,
  valigiaReturnMode: false,
  sectionOrders: {},
  kpisDefaultHiddenV1: true,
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
  'mappa',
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
  'valigia',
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

const VALID_RECIPES_SORT_KEYS: readonly AppRecipesSortKey[] = ['title', 'time'];

const VALID_HOME_MOBILE_SORT_MODES: readonly AppHomeMobileSortMode[] = [
  'alpha_asc',
  'alpha_desc',
  'menu',
];

const VALID_DOMOTICS_SORT_KEYS: readonly AppDomoticsSortKey[] = [
  'date',
  'mode',
  'time',
  'targetTemp',
  'rooms',
  'totalKwh',
];

const VALID_BILLS_ALL_SORTS: readonly AppBillsAllSortKey[] = [
  'date_desc',
  'date_asc',
  'amount_desc',
  'amount_asc',
  'name_asc',
  'name_desc',
];

const VALID_DOCS_SORT_BY: readonly AppDocsSortBy[] = [
  'pinned_name',
  'name_asc',
  'product_origin',
  'date_desc',
];

const VALID_RESEARCHES_SORT_FIELDS: readonly AppResearchesSortField[] = [
  'title',
  'price',
  'brand',
  'store',
  'room',
  'status',
  'recent',
];

const VALID_CAR_LOG_SORT_KEYS: readonly AppCarLogSortKey[] = ['date', 'cost', 'km'];
const VALID_VINTED_SORT_FIELDS: readonly AppVintedSortField[] = ['date', 'profit', 'price'];
const VALID_WORK_PAYSLIP_SORT_KEYS: readonly AppWorkPayslipSortKey[] = ['period', 'net_pay'];
const VALID_PASTICCI_SORT_FIELDS: readonly AppPasticciSortField[] = ['order', 'recent', 'title'];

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

function sanitizeFixedBooleanRecord<K extends string>(
  raw: unknown,
  defaults: Record<K, boolean>
): Record<K, boolean> {
  const out = { ...defaults };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const src = raw as Record<string, unknown>;
  for (const key of Object.keys(defaults) as K[]) {
    if (typeof src[key] === 'boolean') {
      out[key] = src[key] as boolean;
    }
  }
  return out;
}

function sanitizeBooleanMap(raw: unknown): Record<string, boolean> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, 64)) {
    const cleanKey = k.trim().slice(0, 80);
    if (cleanKey && v === true) {
      out[cleanKey] = true;
    }
  }
  return out;
}

function areBooleanRecordsEqual(
  a: Record<string, boolean>,
  b: Record<string, boolean>
): boolean {
  const keysA = Object.keys(a).sort();
  const keysB = Object.keys(b).sort();
  if (keysA.length !== keysB.length) return false;
  for (let i = 0; i < keysA.length; i += 1) {
    const k = keysA[i];
    if (k !== keysB[i] || Boolean(a[k]) !== Boolean(b[k])) return false;
  }
  return true;
}

function sanitizeLayoutMode(raw: unknown, fallback: AppLayoutMode): AppLayoutMode {
  if (raw === 'grid' || raw === 'list') return raw;
  return fallback;
}

function sanitizeBool(raw: unknown, fallback: boolean): boolean {
  return typeof raw === 'boolean' ? raw : fallback;
}

function sanitizeEnum<T extends string>(raw: unknown, valid: readonly T[], fallback: T): T {
  return valid.includes(raw as T) ? (raw as T) : fallback;
}

function sanitizeDir(raw: unknown, fallback: 'asc' | 'desc'): 'asc' | 'desc' {
  if (raw === 'asc' || raw === 'desc') return raw;
  return fallback;
}

function createDefaultAppSettingsCopy(): AppSettings {
  return {
    ...DEFAULT_APP_SETTINGS,
    energyOpenSections: { ...DEFAULT_ENERGY_OPEN_SECTIONS },
    billsCollapsedSections: { ...DEFAULT_BILLS_COLLAPSED_SECTIONS },
    docsCollapsedSections: { ...DEFAULT_DOCS_COLLAPSED_SECTIONS },
    researchesCollapsedRooms: {},
    tendeSoleTodoDone: {},
    workCollapsedSections: {},
    sectionOrders: {},
  };
}

function sanitizeSettings(raw: unknown): AppSettings {
  if (!raw || typeof raw !== 'object') {
    return createDefaultAppSettingsCopy();
  }
  const obj = raw as Record<string, unknown>;
  const theme: AppThemeMode = obj.theme === 'light' ? 'light' : 'dark';
  const accentPalette = sanitizeEnum(
    obj.accentPalette,
    VALID_ACCENT_PALETTES,
    DEFAULT_APP_SETTINGS.accentPalette
  );

  const darkBgColor = normalizeHexColor(obj.darkBgColor, DEFAULT_APP_SETTINGS.darkBgColor);
  const lightBgColor = normalizeHexColor(obj.lightBgColor, DEFAULT_APP_SETTINGS.lightBgColor);

  const rawStart = obj.defaultStartSection ?? obj.start;
  const defaultStartSection = sanitizeEnum(
    rawStart,
    VALID_START_SECTIONS,
    DEFAULT_APP_SETTINGS.defaultStartSection
  );

  const rawWritesDisabled =
    typeof obj.firestoreWritesDisabled === 'boolean'
      ? obj.firestoreWritesDisabled
      : typeof obj.test === 'boolean'
        ? obj.test
        : DEFAULT_APP_SETTINGS.firestoreWritesDisabled;

  const rawSpesaMode = obj.spesaVariantDisplayMode ?? obj.spesaMode;
  const spesaVariantDisplayMode: AppSpesaVariantDisplayMode =
    rawSpesaMode === 'grouped' ? 'grouped' : 'separate';

  const forceHideLegacyKpis = obj.kpisDefaultHiddenV1 !== true;
  const sanitizeKpiVisible = (raw: unknown, fallback: boolean): boolean =>
    forceHideLegacyKpis ? false : sanitizeBool(raw, fallback);

  return {
    theme,
    accentPalette,
    darkBgColor,
    lightBgColor,
    firestoreWritesDisabled: rawWritesDisabled,
    sidebarAlwaysExpanded: sanitizeBool(
      obj.sidebarAlwaysExpanded,
      DEFAULT_APP_SETTINGS.sidebarAlwaysExpanded
    ),
    compactDensity: sanitizeBool(obj.compactDensity, DEFAULT_APP_SETTINGS.compactDensity),
    defaultStartSection,
    showInlineTooltips: sanitizeBool(
      obj.showInlineTooltips,
      DEFAULT_APP_SETTINGS.showInlineTooltips
    ),
    backendApiUrl: sanitizeBackendApiUrl(obj.backendApiUrl),
    spesaVariantDisplayMode,
    spesaMobileLayout: sanitizeLayoutMode(
      obj.spesaMobileLayout,
      DEFAULT_APP_SETTINGS.spesaMobileLayout
    ),
    spesaMobileGroupByCategory: sanitizeBool(
      obj.spesaMobileGroupByCategory,
      DEFAULT_APP_SETTINGS.spesaMobileGroupByCategory
    ),
    spesaHideCartAndVouchers: sanitizeBool(
      obj.spesaHideCartAndVouchers,
      DEFAULT_APP_SETTINGS.spesaHideCartAndVouchers
    ),
    spesaExcludeNonFoodInList: sanitizeBool(
      obj.spesaExcludeNonFoodInList,
      DEFAULT_APP_SETTINGS.spesaExcludeNonFoodInList
    ),
    spesaSortKey: sanitizeEnum(
      obj.spesaSortKey,
      VALID_SPESA_SORT_KEYS,
      DEFAULT_APP_SETTINGS.spesaSortKey
    ),
    spesaSortDir: sanitizeDir(obj.spesaSortDir, DEFAULT_APP_SETTINGS.spesaSortDir),
    remindersLayoutMode: sanitizeLayoutMode(
      obj.remindersLayoutMode,
      DEFAULT_APP_SETTINGS.remindersLayoutMode
    ),
    remindersGroupByUrgency: sanitizeBool(
      obj.remindersGroupByUrgency,
      DEFAULT_APP_SETTINGS.remindersGroupByUrgency
    ),
    remindersSortKey: sanitizeEnum(
      obj.remindersSortKey,
      VALID_REMINDERS_SORT_KEYS,
      DEFAULT_APP_SETTINGS.remindersSortKey
    ),
    remindersSortDir: sanitizeDir(obj.remindersSortDir, DEFAULT_APP_SETTINGS.remindersSortDir),
    recipesMobileLayout: sanitizeLayoutMode(
      obj.recipesMobileLayout,
      DEFAULT_APP_SETTINGS.recipesMobileLayout
    ),
    recipesGroupByCategory: sanitizeBool(
      obj.recipesGroupByCategory,
      DEFAULT_APP_SETTINGS.recipesGroupByCategory
    ),
    recipesMobileShowKpis: sanitizeKpiVisible(
      obj.recipesMobileShowKpis,
      DEFAULT_APP_SETTINGS.recipesMobileShowKpis
    ),
    recipesSortKey: sanitizeEnum(
      obj.recipesSortKey,
      VALID_RECIPES_SORT_KEYS,
      DEFAULT_APP_SETTINGS.recipesSortKey
    ),
    recipesSortDir:
      typeof obj.recipesSortKey === 'string' &&
      (VALID_RECIPES_SORT_KEYS as readonly string[]).includes(obj.recipesSortKey)
        ? sanitizeDir(obj.recipesSortDir, DEFAULT_APP_SETTINGS.recipesSortDir)
        : DEFAULT_APP_SETTINGS.recipesSortDir,
    homeMobileLayout: sanitizeLayoutMode(
      obj.homeMobileLayout,
      DEFAULT_APP_SETTINGS.homeMobileLayout
    ),
    homeMobileGrouped: sanitizeBool(
      obj.homeMobileGrouped,
      DEFAULT_APP_SETTINGS.homeMobileGrouped
    ),
    homeMobileSort: sanitizeEnum(
      obj.homeMobileSort,
      VALID_HOME_MOBILE_SORT_MODES,
      DEFAULT_APP_SETTINGS.homeMobileSort
    ),
    overviewMobileLayout: sanitizeLayoutMode(
      obj.overviewMobileLayout,
      DEFAULT_APP_SETTINGS.overviewMobileLayout
    ),
    overviewMobileShowClimate: sanitizeBool(
      obj.overviewMobileShowClimate,
      DEFAULT_APP_SETTINGS.overviewMobileShowClimate
    ),
    domoticsMobileLayout: sanitizeLayoutMode(
      obj.domoticsMobileLayout,
      DEFAULT_APP_SETTINGS.domoticsMobileLayout
    ),
    domoticsMobileShowAutopilot: sanitizeBool(
      obj.domoticsMobileShowAutopilot,
      DEFAULT_APP_SETTINGS.domoticsMobileShowAutopilot
    ),
    domoticsSortKey: sanitizeEnum(
      obj.domoticsSortKey,
      VALID_DOMOTICS_SORT_KEYS,
      DEFAULT_APP_SETTINGS.domoticsSortKey
    ),
    domoticsSortDir: sanitizeDir(obj.domoticsSortDir, DEFAULT_APP_SETTINGS.domoticsSortDir),
    energyMobileLayout: sanitizeLayoutMode(
      obj.energyMobileLayout,
      DEFAULT_APP_SETTINGS.energyMobileLayout
    ),
    energyMobileShowKpis: sanitizeKpiVisible(
      obj.energyMobileShowKpis,
      DEFAULT_APP_SETTINGS.energyMobileShowKpis
    ),
    energyMobileShowAutopilot: sanitizeBool(
      obj.energyMobileShowAutopilot,
      DEFAULT_APP_SETTINGS.energyMobileShowAutopilot
    ),
    energyMobileShowLegend: sanitizeBool(
      obj.energyMobileShowLegend,
      DEFAULT_APP_SETTINGS.energyMobileShowLegend
    ),
    energyOpenSections: sanitizeFixedBooleanRecord(
      obj.energyOpenSections,
      DEFAULT_ENERGY_OPEN_SECTIONS
    ),
    billsViewMode: sanitizeLayoutMode(obj.billsViewMode, DEFAULT_APP_SETTINGS.billsViewMode),
    billsMobileLayout: sanitizeLayoutMode(
      obj.billsMobileLayout,
      DEFAULT_APP_SETTINGS.billsMobileLayout
    ),
    billsMobileShowKpis: sanitizeKpiVisible(
      obj.billsMobileShowKpis,
      DEFAULT_APP_SETTINGS.billsMobileShowKpis
    ),
    billsMobileShowGuides: sanitizeBool(
      obj.billsMobileShowGuides,
      DEFAULT_APP_SETTINGS.billsMobileShowGuides
    ),
    billsGroupAll: sanitizeBool(obj.billsGroupAll, DEFAULT_APP_SETTINGS.billsGroupAll),
    billsAllSort: sanitizeEnum(
      obj.billsAllSort,
      VALID_BILLS_ALL_SORTS,
      DEFAULT_APP_SETTINGS.billsAllSort
    ),
    billsCollapsedSections: sanitizeFixedBooleanRecord(
      obj.billsCollapsedSections,
      DEFAULT_BILLS_COLLAPSED_SECTIONS
    ),
    docsViewMode: sanitizeLayoutMode(obj.docsViewMode, DEFAULT_APP_SETTINGS.docsViewMode),
    docsGroupByProduct: sanitizeBool(
      obj.docsGroupByProduct,
      DEFAULT_APP_SETTINGS.docsGroupByProduct
    ),
    docsSortBy: sanitizeEnum(obj.docsSortBy, VALID_DOCS_SORT_BY, DEFAULT_APP_SETTINGS.docsSortBy),
    docsSortDir: sanitizeDir(obj.docsSortDir, DEFAULT_APP_SETTINGS.docsSortDir),
    docsGroupBillsByType: sanitizeBool(
      obj.docsGroupBillsByType,
      DEFAULT_APP_SETTINGS.docsGroupBillsByType
    ),
    docsBillSortBy: sanitizeEnum(
      obj.docsBillSortBy,
      VALID_BILLS_ALL_SORTS,
      DEFAULT_APP_SETTINGS.docsBillSortBy
    ),
    docsCollapsedSections: sanitizeFixedBooleanRecord(
      obj.docsCollapsedSections,
      DEFAULT_DOCS_COLLAPSED_SECTIONS
    ),
    docsMobileLayout: sanitizeLayoutMode(
      obj.docsMobileLayout,
      DEFAULT_APP_SETTINGS.docsMobileLayout
    ),
    docsMobileShowKpis: sanitizeKpiVisible(
      obj.docsMobileShowKpis,
      DEFAULT_APP_SETTINGS.docsMobileShowKpis
    ),
    researchesViewMode: sanitizeLayoutMode(
      obj.researchesViewMode,
      DEFAULT_APP_SETTINGS.researchesViewMode
    ),
    researchesGroupByRoom: sanitizeBool(
      obj.researchesGroupByRoom,
      DEFAULT_APP_SETTINGS.researchesGroupByRoom
    ),
    researchesSortField: sanitizeEnum(
      obj.researchesSortField,
      VALID_RESEARCHES_SORT_FIELDS,
      DEFAULT_APP_SETTINGS.researchesSortField
    ),
    researchesSortDir: sanitizeDir(obj.researchesSortDir, DEFAULT_APP_SETTINGS.researchesSortDir),
    researchesCollapsedRooms: sanitizeBooleanMap(obj.researchesCollapsedRooms),
    researchesMobileLayout: sanitizeLayoutMode(
      obj.researchesMobileLayout,
      DEFAULT_APP_SETTINGS.researchesMobileLayout
    ),
    researchesMobileShowKpis: sanitizeKpiVisible(
      obj.researchesMobileShowKpis,
      DEFAULT_APP_SETTINGS.researchesMobileShowKpis
    ),
    tendeSoleTodoDone: sanitizeBooleanMap(obj.tendeSoleTodoDone),
    carMobileLayout: sanitizeLayoutMode(
      obj.carMobileLayout,
      DEFAULT_APP_SETTINGS.carMobileLayout
    ),
    carMobileShowKpis: sanitizeKpiVisible(
      obj.carMobileShowKpis,
      DEFAULT_APP_SETTINGS.carMobileShowKpis
    ),
    carLogSortKey: sanitizeEnum(
      obj.carLogSortKey,
      VALID_CAR_LOG_SORT_KEYS,
      DEFAULT_APP_SETTINGS.carLogSortKey
    ),
    carLogSortDir: sanitizeDir(obj.carLogSortDir, DEFAULT_APP_SETTINGS.carLogSortDir),
    vintedMobileLayout: sanitizeLayoutMode(
      obj.vintedMobileLayout,
      DEFAULT_APP_SETTINGS.vintedMobileLayout
    ),
    vintedMobileShowKpis: sanitizeKpiVisible(
      obj.vintedMobileShowKpis,
      DEFAULT_APP_SETTINGS.vintedMobileShowKpis
    ),
    vintedSortField: sanitizeEnum(
      obj.vintedSortField,
      VALID_VINTED_SORT_FIELDS,
      DEFAULT_APP_SETTINGS.vintedSortField
    ),
    vintedSortDir: sanitizeDir(obj.vintedSortDir, DEFAULT_APP_SETTINGS.vintedSortDir),
    workMobileLayout: sanitizeLayoutMode(
      obj.workMobileLayout,
      DEFAULT_APP_SETTINGS.workMobileLayout
    ),
    workMobileShowKpis: sanitizeKpiVisible(
      obj.workMobileShowKpis,
      DEFAULT_APP_SETTINGS.workMobileShowKpis
    ),
    workCollapsedSections: sanitizeBooleanMap(obj.workCollapsedSections),
    workPayslipSortKey: sanitizeEnum(
      obj.workPayslipSortKey,
      VALID_WORK_PAYSLIP_SORT_KEYS,
      DEFAULT_APP_SETTINGS.workPayslipSortKey
    ),
    workPayslipSortDir: sanitizeDir(
      obj.workPayslipSortDir,
      DEFAULT_APP_SETTINGS.workPayslipSortDir
    ),
    pasticciMobileLayout: sanitizeLayoutMode(
      obj.pasticciMobileLayout,
      DEFAULT_APP_SETTINGS.pasticciMobileLayout
    ),
    pasticciMobileShowKpis: sanitizeKpiVisible(
      obj.pasticciMobileShowKpis,
      DEFAULT_APP_SETTINGS.pasticciMobileShowKpis
    ),
    pasticciSortField: sanitizeEnum(
      obj.pasticciSortField,
      VALID_PASTICCI_SORT_FIELDS,
      DEFAULT_APP_SETTINGS.pasticciSortField
    ),
    pasticciSortDir: sanitizeDir(obj.pasticciSortDir, DEFAULT_APP_SETTINGS.pasticciSortDir),
    infoMobileLayout: sanitizeLayoutMode(
      obj.infoMobileLayout,
      DEFAULT_APP_SETTINGS.infoMobileLayout
    ),
    infoMobileShowKpis: sanitizeKpiVisible(
      obj.infoMobileShowKpis,
      DEFAULT_APP_SETTINGS.infoMobileShowKpis
    ),
    settingsMobileLayout: sanitizeLayoutMode(
      obj.settingsMobileLayout,
      DEFAULT_APP_SETTINGS.settingsMobileLayout
    ),
    settingsMobileShowKpis: sanitizeKpiVisible(
      obj.settingsMobileShowKpis,
      DEFAULT_APP_SETTINGS.settingsMobileShowKpis
    ),
    valigiaLayoutMode: sanitizeLayoutMode(
      obj.valigiaLayoutMode,
      DEFAULT_APP_SETTINGS.valigiaLayoutMode
    ),
    valigiaGroupByCategory: sanitizeBool(
      obj.valigiaGroupByCategory,
      DEFAULT_APP_SETTINGS.valigiaGroupByCategory
    ),
    valigiaShowSeasonBadge: sanitizeBool(
      obj.valigiaShowSeasonBadge,
      DEFAULT_APP_SETTINGS.valigiaShowSeasonBadge
    ),
    valigiaShowCategoryBadge: sanitizeBool(
      obj.valigiaShowCategoryBadge,
      DEFAULT_APP_SETTINGS.valigiaShowCategoryBadge
    ),
    valigiaReturnMode: sanitizeBool(
      obj.valigiaReturnMode,
      DEFAULT_APP_SETTINGS.valigiaReturnMode
    ),
    sectionOrders: sanitizeSectionOrders(obj.sectionOrders),
    kpisDefaultHiddenV1: true,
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
    a.spesaExcludeNonFoodInList === b.spesaExcludeNonFoodInList &&
    a.remindersLayoutMode === b.remindersLayoutMode &&
    a.remindersGroupByUrgency === b.remindersGroupByUrgency &&
    a.recipesMobileLayout === b.recipesMobileLayout &&
    a.recipesGroupByCategory === b.recipesGroupByCategory &&
    a.recipesMobileShowKpis === b.recipesMobileShowKpis &&
    a.homeMobileLayout === b.homeMobileLayout &&
    a.homeMobileGrouped === b.homeMobileGrouped &&
    a.overviewMobileLayout === b.overviewMobileLayout &&
    a.overviewMobileShowClimate === b.overviewMobileShowClimate &&
    a.domoticsMobileLayout === b.domoticsMobileLayout &&
    a.domoticsMobileShowAutopilot === b.domoticsMobileShowAutopilot &&
    a.energyMobileLayout === b.energyMobileLayout &&
    a.energyMobileShowKpis === b.energyMobileShowKpis &&
    a.energyMobileShowAutopilot === b.energyMobileShowAutopilot &&
    a.energyMobileShowLegend === b.energyMobileShowLegend &&
    areBooleanRecordsEqual(a.energyOpenSections, b.energyOpenSections) &&
    a.billsViewMode === b.billsViewMode &&
    a.billsMobileLayout === b.billsMobileLayout &&
    a.billsMobileShowKpis === b.billsMobileShowKpis &&
    a.billsMobileShowGuides === b.billsMobileShowGuides &&
    a.billsGroupAll === b.billsGroupAll &&
    areBooleanRecordsEqual(a.billsCollapsedSections, b.billsCollapsedSections) &&
    a.docsViewMode === b.docsViewMode &&
    a.docsGroupByProduct === b.docsGroupByProduct &&
    a.docsGroupBillsByType === b.docsGroupBillsByType &&
    areBooleanRecordsEqual(a.docsCollapsedSections, b.docsCollapsedSections) &&
    a.docsMobileLayout === b.docsMobileLayout &&
    a.docsMobileShowKpis === b.docsMobileShowKpis &&
    a.researchesViewMode === b.researchesViewMode &&
    a.researchesGroupByRoom === b.researchesGroupByRoom &&
    areBooleanRecordsEqual(a.researchesCollapsedRooms, b.researchesCollapsedRooms) &&
    a.researchesMobileLayout === b.researchesMobileLayout &&
    a.researchesMobileShowKpis === b.researchesMobileShowKpis &&
    areBooleanRecordsEqual(a.tendeSoleTodoDone, b.tendeSoleTodoDone) &&
    a.carMobileLayout === b.carMobileLayout &&
    a.carMobileShowKpis === b.carMobileShowKpis &&
    a.vintedMobileLayout === b.vintedMobileLayout &&
    a.vintedMobileShowKpis === b.vintedMobileShowKpis &&
    a.workMobileLayout === b.workMobileLayout &&
    a.workMobileShowKpis === b.workMobileShowKpis &&
    areBooleanRecordsEqual(a.workCollapsedSections, b.workCollapsedSections) &&
    a.pasticciMobileLayout === b.pasticciMobileLayout &&
    a.pasticciMobileShowKpis === b.pasticciMobileShowKpis &&
    a.infoMobileLayout === b.infoMobileLayout &&
    a.infoMobileShowKpis === b.infoMobileShowKpis &&
    a.settingsMobileLayout === b.settingsMobileLayout &&
    a.settingsMobileShowKpis === b.settingsMobileShowKpis &&
    a.valigiaLayoutMode === b.valigiaLayoutMode &&
    a.valigiaGroupByCategory === b.valigiaGroupByCategory &&
    a.valigiaShowSeasonBadge === b.valigiaShowSeasonBadge &&
    a.valigiaShowCategoryBadge === b.valigiaShowCategoryBadge &&
    a.valigiaReturnMode === b.valigiaReturnMode &&
    areSectionOrdersEqual(a.sectionOrders, b.sectionOrders) &&
    a.kpisDefaultHiddenV1 === b.kpisDefaultHiddenV1
  );
}

function areSettingsEqual(a: AppSettings, b: AppSettings): boolean {
  return areCloudSyncedSettingsEqual(a, b) && areSessionOnlySettingsEqual(a, b);
}

function loadLegacyStartSection(): DefaultStartSection {
  if (typeof window === 'undefined') return DEFAULT_APP_SETTINGS.defaultStartSection;
  try {
    const raw = window.localStorage.getItem(DEVICE_START_SECTION_STORAGE_KEY);
    const normalized = raw;
    if (normalized && VALID_START_SECTIONS.includes(normalized as DefaultStartSection)) {
      return normalized as DefaultStartSection;
    }
  } catch {
    // ignore storage read error
  }
  return DEFAULT_APP_SETTINGS.defaultStartSection;
}

function readLegacyBool(key: string): boolean | undefined {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
  } catch {
    // ignore
  }
  return undefined;
}

function readLegacyLayout(key: string): AppLayoutMode | undefined {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === 'list' || raw === 'grid') return raw;
  } catch {
    // ignore
  }
  return undefined;
}

function readLegacyJsonObject(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return undefined;
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function hydrateLegacyPageSettings(target: Record<string, unknown>): void {
  if (typeof window === 'undefined') return;
  try {
    if (target.defaultStartSection === undefined) {
      const legacyStart = loadLegacyStartSection();
      if (legacyStart !== DEFAULT_APP_SETTINGS.defaultStartSection) {
        target.defaultStartSection = legacyStart;
      }
    }
    if (target.spesaMobileLayout === undefined) {
      const v = readLegacyLayout(LEGACY_MOBILE_LAYOUT_KEY);
      if (v) target.spesaMobileLayout = v;
    }
    if (target.spesaMobileGroupByCategory === undefined) {
      const v = readLegacyBool(LEGACY_MOBILE_GROUPED_KEY);
      if (v !== undefined) target.spesaMobileGroupByCategory = v;
    }
    if (target.remindersLayoutMode === undefined) {
      const v =
        readLegacyLayout(LEGACY_REMINDERS_MOBILE_LAYOUT_KEY) ??
        readLegacyLayout(LEGACY_REMINDERS_VIEW_MODE_KEY);
      if (v) target.remindersLayoutMode = v;
    }
    if (target.remindersGroupByUrgency === undefined) {
      const v = readLegacyBool(LEGACY_REMINDERS_MOBILE_GROUPED_KEY);
      if (v !== undefined) target.remindersGroupByUrgency = v;
    }
    if (target.recipesMobileLayout === undefined) {
      const v = readLegacyLayout(LEGACY_RECIPES_MOBILE_LAYOUT_KEY);
      if (v) target.recipesMobileLayout = v;
    }
    if (target.recipesGroupByCategory === undefined) {
      const v = readLegacyBool(LEGACY_RECIPES_GROUPED_KEY);
      if (v !== undefined) target.recipesGroupByCategory = v;
    }
    if (target.recipesMobileShowKpis === undefined) {
      const v = readLegacyBool(LEGACY_RECIPES_SHOW_KPI_KEY);
      if (v !== undefined) target.recipesMobileShowKpis = v;
    }

    if (target.homeMobileLayout === undefined) {
      const v = readLegacyLayout(LEGACY_HOME_MOBILE_LAYOUT_KEY);
      if (v) target.homeMobileLayout = v;
    }
    if (target.homeMobileGrouped === undefined) {
      const v = readLegacyBool(LEGACY_HOME_MOBILE_GROUPED_KEY);
      if (v !== undefined) target.homeMobileGrouped = v;
    }

    if (target.overviewMobileLayout === undefined) {
      const v = readLegacyLayout(LEGACY_OVERVIEW_MOBILE_LAYOUT_KEY);
      if (v) target.overviewMobileLayout = v;
    }
    if (target.overviewMobileShowClimate === undefined) {
      const v = readLegacyBool(LEGACY_OVERVIEW_SHOW_CLIMATE_KEY);
      if (v !== undefined) target.overviewMobileShowClimate = v;
    }

    if (target.domoticsMobileLayout === undefined) {
      const v = readLegacyLayout(LEGACY_DOMOTICS_MOBILE_LAYOUT_KEY);
      if (v) target.domoticsMobileLayout = v;
    }
    if (target.domoticsMobileShowAutopilot === undefined) {
      const v = readLegacyBool(LEGACY_DOMOTICS_SHOW_AUTOPILOT_KEY);
      if (v !== undefined) target.domoticsMobileShowAutopilot = v;
    }

    if (target.energyMobileLayout === undefined) {
      const v = readLegacyLayout(LEGACY_ENERGY_MOBILE_LAYOUT_KEY);
      if (v) target.energyMobileLayout = v;
    }
    if (target.energyMobileShowKpis === undefined) {
      const v = readLegacyBool(LEGACY_ENERGY_SHOW_KPI_KEY);
      if (v !== undefined) target.energyMobileShowKpis = v;
    }
    if (target.energyMobileShowAutopilot === undefined) {
      const v = readLegacyBool(LEGACY_ENERGY_SHOW_AUTOPILOT_KEY);
      if (v !== undefined) target.energyMobileShowAutopilot = v;
    }
    if (target.energyMobileShowLegend === undefined) {
      const v = readLegacyBool(LEGACY_ENERGY_SHOW_LEGEND_KEY);
      if (v !== undefined) target.energyMobileShowLegend = v;
    }

    if (target.billsViewMode === undefined) {
      const v = readLegacyLayout(LEGACY_BILLS_VIEW_MODE_KEY);
      if (v) target.billsViewMode = v;
    }
    if (target.billsCollapsedSections === undefined) {
      const v = readLegacyJsonObject(LEGACY_BILLS_COLLAPSED_SECTIONS_KEY);
      if (v) target.billsCollapsedSections = v;
    }
    if (target.billsMobileLayout === undefined) {
      const v = readLegacyLayout(LEGACY_BILLS_MOBILE_LAYOUT_KEY);
      if (v) target.billsMobileLayout = v;
    }
    if (target.billsMobileShowGuides === undefined) {
      const v = readLegacyBool(LEGACY_BILLS_MOBILE_GUIDES_KEY);
      if (v !== undefined) target.billsMobileShowGuides = v;
    }

    if (target.docsViewMode === undefined) {
      const v = readLegacyLayout(LEGACY_DOCS_VIEW_MODE_KEY);
      if (v) target.docsViewMode = v;
    }
    if (target.docsGroupByProduct === undefined) {
      const v = readLegacyBool(LEGACY_DOCS_GROUP_BY_PRODUCT_KEY);
      if (v !== undefined) target.docsGroupByProduct = v;
    }
    if (target.docsGroupBillsByType === undefined) {
      const v = readLegacyBool(LEGACY_DOCS_GROUP_BILLS_BY_TYPE_KEY);
      if (v !== undefined) target.docsGroupBillsByType = v;
    }
    if (target.docsCollapsedSections === undefined) {
      const v = readLegacyJsonObject(LEGACY_DOCS_COLLAPSED_SECTIONS_KEY);
      if (v) target.docsCollapsedSections = v;
    }
    if (target.docsMobileLayout === undefined) {
      const v = readLegacyLayout(LEGACY_DOCS_MOBILE_LAYOUT_KEY);
      if (v) target.docsMobileLayout = v;
    }
    if (target.docsMobileShowKpis === undefined) {
      const v = readLegacyBool(LEGACY_DOCS_MOBILE_SHOW_KPI_KEY);
      if (v !== undefined) target.docsMobileShowKpis = v;
    }

    if (target.researchesViewMode === undefined) {
      const v = readLegacyLayout(LEGACY_RESEARCHES_VIEW_MODE_KEY);
      if (v) target.researchesViewMode = v;
    }
    if (target.researchesGroupByRoom === undefined) {
      const v = readLegacyBool(LEGACY_RESEARCHES_GROUP_BY_ROOM_KEY);
      if (v !== undefined) target.researchesGroupByRoom = v;
    }
    if (target.researchesCollapsedRooms === undefined) {
      const v = readLegacyJsonObject(LEGACY_RESEARCHES_COLLAPSED_ROOMS_KEY);
      if (v) target.researchesCollapsedRooms = v;
    }
    if (target.researchesMobileLayout === undefined) {
      const v = readLegacyLayout(LEGACY_RESEARCHES_MOBILE_LAYOUT_KEY);
      if (v) target.researchesMobileLayout = v;
    }
    if (target.researchesMobileShowKpis === undefined) {
      const v = readLegacyBool(LEGACY_RESEARCHES_MOBILE_SHOW_KPI_KEY);
      if (v !== undefined) target.researchesMobileShowKpis = v;
    }
    if (target.tendeSoleTodoDone === undefined) {
      const v = readLegacyJsonObject(LEGACY_TENDE_SOLE_TODO_KEY);
      if (v) target.tendeSoleTodoDone = v;
    }

    if (target.carMobileLayout === undefined) {
      const v = readLegacyLayout(LEGACY_CAR_MOBILE_LAYOUT_KEY);
      if (v) target.carMobileLayout = v;
    }
    if (target.carMobileShowKpis === undefined) {
      const v = readLegacyBool(LEGACY_CAR_MOBILE_SHOW_KPI_KEY);
      if (v !== undefined) target.carMobileShowKpis = v;
    }

    if (target.vintedMobileLayout === undefined) {
      const v = readLegacyLayout(LEGACY_VINTED_MOBILE_LAYOUT_KEY);
      if (v) target.vintedMobileLayout = v;
    }
    if (target.vintedMobileShowKpis === undefined) {
      const v = readLegacyBool(LEGACY_VINTED_MOBILE_SHOW_KPI_KEY);
      if (v !== undefined) target.vintedMobileShowKpis = v;
    }

    if (target.workCollapsedSections === undefined) {
      const v = readLegacyJsonObject(LEGACY_WORK_COLLAPSED_SECTIONS_KEY);
      if (v) target.workCollapsedSections = v;
    }
    if (target.workMobileLayout === undefined) {
      const v = readLegacyLayout(LEGACY_WORK_MOBILE_LAYOUT_KEY);
      if (v) target.workMobileLayout = v;
    }
    if (target.workMobileShowKpis === undefined) {
      const v = readLegacyBool(LEGACY_WORK_MOBILE_SHOW_KPI_KEY);
      if (v !== undefined) target.workMobileShowKpis = v;
    }

    if (target.pasticciMobileLayout === undefined) {
      const v = readLegacyLayout(LEGACY_PASTICCI_MOBILE_LAYOUT_KEY);
      if (v) target.pasticciMobileLayout = v;
    }
    if (target.pasticciMobileShowKpis === undefined) {
      const v = readLegacyBool(LEGACY_PASTICCI_MOBILE_SHOW_KPI_KEY);
      if (v !== undefined) target.pasticciMobileShowKpis = v;
    }

    if (target.infoMobileLayout === undefined) {
      const v = readLegacyLayout(LEGACY_INFO_MOBILE_LAYOUT_KEY);
      if (v) target.infoMobileLayout = v;
    }
    if (target.infoMobileShowKpis === undefined) {
      const v = readLegacyBool(LEGACY_INFO_MOBILE_SHOW_KPI_KEY);
      if (v !== undefined) target.infoMobileShowKpis = v;
    }

    if (target.settingsMobileLayout === undefined) {
      const v = readLegacyLayout(LEGACY_SETTINGS_MOBILE_LAYOUT_KEY);
      if (v) target.settingsMobileLayout = v;
    }
    if (target.settingsMobileShowKpis === undefined) {
      const v = readLegacyBool(LEGACY_SETTINGS_MOBILE_SHOW_KPI_KEY);
      if (v !== undefined) target.settingsMobileShowKpis = v;
    }
  } catch {
    // ignore storage read error
  }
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
    window.localStorage.removeItem(LEGACY_GROCERY_SORT_KEY);
    window.localStorage.setItem(LEGACY_REMINDERS_VIEW_MODE_KEY, settings.remindersLayoutMode);
    window.localStorage.setItem(LEGACY_REMINDERS_MOBILE_LAYOUT_KEY, settings.remindersLayoutMode);
    window.localStorage.setItem(
      LEGACY_REMINDERS_MOBILE_GROUPED_KEY,
      settings.remindersGroupByUrgency ? 'true' : 'false'
    );
    window.localStorage.removeItem(LEGACY_REMINDERS_SORT_KEY);
    window.localStorage.setItem(LEGACY_RECIPES_MOBILE_LAYOUT_KEY, settings.recipesMobileLayout);
    window.localStorage.setItem(
      LEGACY_RECIPES_GROUPED_KEY,
      settings.recipesGroupByCategory ? 'true' : 'false'
    );
    window.localStorage.setItem(
      LEGACY_RECIPES_SHOW_KPI_KEY,
      settings.recipesMobileShowKpis ? 'true' : 'false'
    );

    window.localStorage.setItem(LEGACY_HOME_MOBILE_LAYOUT_KEY, settings.homeMobileLayout);
    window.localStorage.setItem(
      LEGACY_HOME_MOBILE_GROUPED_KEY,
      settings.homeMobileGrouped ? 'true' : 'false'
    );
    window.localStorage.removeItem(LEGACY_HOME_MOBILE_SORT_KEY);

    window.localStorage.setItem(LEGACY_OVERVIEW_MOBILE_LAYOUT_KEY, settings.overviewMobileLayout);
    window.localStorage.setItem(
      LEGACY_OVERVIEW_SHOW_CLIMATE_KEY,
      settings.overviewMobileShowClimate ? 'true' : 'false'
    );

    window.localStorage.setItem(LEGACY_DOMOTICS_MOBILE_LAYOUT_KEY, settings.domoticsMobileLayout);
    window.localStorage.setItem(
      LEGACY_DOMOTICS_SHOW_AUTOPILOT_KEY,
      settings.domoticsMobileShowAutopilot ? 'true' : 'false'
    );

    window.localStorage.setItem(LEGACY_ENERGY_MOBILE_LAYOUT_KEY, settings.energyMobileLayout);
    window.localStorage.setItem(
      LEGACY_ENERGY_SHOW_KPI_KEY,
      settings.energyMobileShowKpis ? 'true' : 'false'
    );
    window.localStorage.setItem(
      LEGACY_ENERGY_SHOW_AUTOPILOT_KEY,
      settings.energyMobileShowAutopilot ? 'true' : 'false'
    );
    window.localStorage.setItem(
      LEGACY_ENERGY_SHOW_LEGEND_KEY,
      settings.energyMobileShowLegend ? 'true' : 'false'
    );

    window.localStorage.setItem(LEGACY_BILLS_VIEW_MODE_KEY, settings.billsViewMode);
    window.localStorage.setItem(
      LEGACY_BILLS_COLLAPSED_SECTIONS_KEY,
      JSON.stringify(settings.billsCollapsedSections)
    );
    window.localStorage.setItem(LEGACY_BILLS_MOBILE_LAYOUT_KEY, settings.billsMobileLayout);
    window.localStorage.setItem(
      LEGACY_BILLS_MOBILE_GUIDES_KEY,
      settings.billsMobileShowGuides ? 'true' : 'false'
    );

    window.localStorage.setItem(LEGACY_DOCS_VIEW_MODE_KEY, settings.docsViewMode);
    window.localStorage.setItem(
      LEGACY_DOCS_GROUP_BY_PRODUCT_KEY,
      settings.docsGroupByProduct ? 'true' : 'false'
    );
    window.localStorage.removeItem(LEGACY_DOCS_SORT_BY_KEY);
    window.localStorage.removeItem(LEGACY_DOCS_SORT_DIR_KEY);
    window.localStorage.setItem(
      LEGACY_DOCS_GROUP_BILLS_BY_TYPE_KEY,
      settings.docsGroupBillsByType ? 'true' : 'false'
    );
    window.localStorage.removeItem(LEGACY_DOCS_BILL_SORT_BY_KEY);
    window.localStorage.setItem(
      LEGACY_DOCS_COLLAPSED_SECTIONS_KEY,
      JSON.stringify(settings.docsCollapsedSections)
    );
    window.localStorage.setItem(LEGACY_DOCS_MOBILE_LAYOUT_KEY, settings.docsMobileLayout);
    window.localStorage.setItem(
      LEGACY_DOCS_MOBILE_SHOW_KPI_KEY,
      settings.docsMobileShowKpis ? 'true' : 'false'
    );

    window.localStorage.setItem(LEGACY_RESEARCHES_VIEW_MODE_KEY, settings.researchesViewMode);
    window.localStorage.setItem(
      LEGACY_RESEARCHES_GROUP_BY_ROOM_KEY,
      settings.researchesGroupByRoom ? 'true' : 'false'
    );
    window.localStorage.setItem(
      LEGACY_RESEARCHES_COLLAPSED_ROOMS_KEY,
      JSON.stringify(settings.researchesCollapsedRooms)
    );
    window.localStorage.setItem(
      LEGACY_RESEARCHES_MOBILE_LAYOUT_KEY,
      settings.researchesMobileLayout
    );
    window.localStorage.setItem(
      LEGACY_RESEARCHES_MOBILE_SHOW_KPI_KEY,
      settings.researchesMobileShowKpis ? 'true' : 'false'
    );
    window.localStorage.setItem(
      LEGACY_TENDE_SOLE_TODO_KEY,
      JSON.stringify(settings.tendeSoleTodoDone)
    );

    window.localStorage.setItem(LEGACY_CAR_MOBILE_LAYOUT_KEY, settings.carMobileLayout);
    window.localStorage.setItem(
      LEGACY_CAR_MOBILE_SHOW_KPI_KEY,
      settings.carMobileShowKpis ? 'true' : 'false'
    );

    window.localStorage.setItem(LEGACY_VINTED_MOBILE_LAYOUT_KEY, settings.vintedMobileLayout);
    window.localStorage.setItem(
      LEGACY_VINTED_MOBILE_SHOW_KPI_KEY,
      settings.vintedMobileShowKpis ? 'true' : 'false'
    );

    window.localStorage.setItem(
      LEGACY_WORK_COLLAPSED_SECTIONS_KEY,
      JSON.stringify(settings.workCollapsedSections)
    );
    window.localStorage.setItem(LEGACY_WORK_MOBILE_LAYOUT_KEY, settings.workMobileLayout);
    window.localStorage.setItem(
      LEGACY_WORK_MOBILE_SHOW_KPI_KEY,
      settings.workMobileShowKpis ? 'true' : 'false'
    );

    window.localStorage.setItem(LEGACY_PASTICCI_MOBILE_LAYOUT_KEY, settings.pasticciMobileLayout);
    window.localStorage.setItem(
      LEGACY_PASTICCI_MOBILE_SHOW_KPI_KEY,
      settings.pasticciMobileShowKpis ? 'true' : 'false'
    );

    window.localStorage.setItem(LEGACY_INFO_MOBILE_LAYOUT_KEY, settings.infoMobileLayout);
    window.localStorage.setItem(
      LEGACY_INFO_MOBILE_SHOW_KPI_KEY,
      settings.infoMobileShowKpis ? 'true' : 'false'
    );

    window.localStorage.setItem(LEGACY_SETTINGS_MOBILE_LAYOUT_KEY, settings.settingsMobileLayout);
    window.localStorage.setItem(
      LEGACY_SETTINGS_MOBILE_SHOW_KPI_KEY,
      settings.settingsMobileShowKpis ? 'true' : 'false'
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
    return createDefaultAppSettingsCopy();
  }
  try {
    const raw = window.localStorage.getItem(APP_SETTINGS_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    const hydrated: Record<string, unknown> =
      parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? { ...parsed } : {};
    hydrateLegacyPageSettings(hydrated);
    return sanitizeSettings(stripSessionOnlySettings(hydrated));
  } catch {
    const hydrated: Record<string, unknown> = {};
    hydrateLegacyPageSettings(hydrated);
    return sanitizeSettings(stripSessionOnlySettings(hydrated));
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
        lastAccountUid:
          typeof parsed.lastAccountUid === 'string'
            ? parsed.lastAccountUid
            : typeof parsed.accountUid === 'string'
              ? parsed.accountUid
              : null,
        schemaVer: typeof parsed.schemaVer === 'number' ? parsed.schemaVer : 1,
      };
    }
    const rawSettings = window.localStorage.getItem(APP_SETTINGS_STORAGE_KEY);
    if (rawSettings && !areCloudSyncedSettingsEqual(settings, DEFAULT_APP_SETTINGS)) {
      const initialMeta: AppSettingsSyncMeta = {
        updatedAt: Date.now(),
        pendingCloudSync: true,
        lastAccountUid: null,
        schemaVer: SETTINGS_META_SCHEMA_VERSION,
      };
      window.localStorage.setItem(APP_SETTINGS_META_STORAGE_KEY, JSON.stringify(initialMeta));
      return initialMeta;
    }
  } catch {
    // ignore storage read error
  }
  return {
    updatedAt: 0,
    pendingCloudSync: false,
    lastAccountUid: null,
    schemaVer: SETTINGS_META_SCHEMA_VERSION,
  };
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
    const rememberedUid = currentSyncMeta.lastAccountUid ?? currentSyncMeta.accountUid ?? null;
    if (currentSyncMeta.accountUid !== null || currentSyncMeta.lastAccountUid !== rememberedUid) {
      currentSyncMeta = {
        ...currentSyncMeta,
        accountUid: null,
        lastAccountUid: rememberedUid,
      };
      persistSettingsSyncMeta(currentSyncMeta);
    }
    return;
  }
  const prevUid = currentSyncMeta.lastAccountUid ?? currentSyncMeta.accountUid ?? null;
  if (prevUid && prevUid !== cleanUid) {
    // Switched to another signed-in account: clear previous account's cached settings
    // and session-only sorts so the new account loads its own cloud settings cleanly.
    currentSyncMeta = {
      updatedAt: 0,
      pendingCloudSync: false,
      accountUid: cleanUid,
      lastAccountUid: cleanUid,
      schemaVer: SETTINGS_META_SCHEMA_VERSION,
    };
    persistSettingsSyncMeta(currentSyncMeta);
    const defaults = createDefaultAppSettingsCopy();
    currentSettings = defaults;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(APP_SETTINGS_STORAGE_KEY);
      } catch {
        // ignore storage remove error
      }
    }
    syncLegacyStorageMirrors(defaults);
    applyThemeToDocument(
      defaults.theme,
      defaults.accentPalette,
      defaults.darkBgColor,
      defaults.lightBgColor
    );
    setFirestoreWritesDisabled(defaults.firestoreWritesDisabled);
    listeners.forEach((listener) => listener(defaults));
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
      lastAccountUid: cleanUid,
      schemaVer: SETTINGS_META_SCHEMA_VERSION,
    };
    persistSettingsSyncMeta(currentSyncMeta);
    return;
  }
  if (currentSyncMeta.accountUid !== cleanUid || currentSyncMeta.lastAccountUid !== cleanUid) {
    currentSyncMeta = {
      ...currentSyncMeta,
      accountUid: cleanUid,
      lastAccountUid: cleanUid,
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
      window.localStorage.setItem(
        APP_SETTINGS_STORAGE_KEY,
        JSON.stringify(stripSessionOnlySettings(next as unknown as Record<string, unknown>))
      );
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
    const next = sanitizeSettings({
      ...stripSessionOnlySettings(mergedRaw),
      ...pickSessionOnlySettings(currentSettings),
    });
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
  const persistedRest = stripSessionOnlySettings(rest as Record<string, unknown>);
  const versionStamp = currentSyncMeta.updatedAt || Date.now();

  const fullPayloadObj: Record<string, unknown> = {
    ...persistedRest,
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
  return updateAppSettings(createDefaultAppSettingsCopy());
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
