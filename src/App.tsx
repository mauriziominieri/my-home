import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { signOut, User } from 'firebase/auth';
import {
  collection,
  deleteField,
  doc,
  DocumentData,
  getDocFromServer,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
} from 'firebase/firestore';
import {
  AlertTriangle,
  BellRing,
  BookOpen,
  Box,
  Briefcase,
  Camera,
  Car,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  Clock,
  CloudUpload,
  Database,
  Download,
  ExternalLink,
  FlaskConical,
  FolderOpen,
  Home,
  Laugh,
  LayoutDashboard,
  LayoutGrid,
  Loader2,
  LogOut,
  Luggage,
  MessageCircle,
  Receipt,
  RefreshCw,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Thermometer,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import {
  applyBatchOpsToRawDocs,
  auth,
  clearGmailAccessToken,
  clearSimulatedFirestoreOps,
  connectGmailAccount,
  db,
  dismissSimulatedFlushResult,
  FIREBASE_PROJECT_ID,
  FIRESTORE_DATABASE_ID,
  FirestoreWriteStats,
  flushSimulatedFirestoreOps,
  getFirestoreQuotaDayIsoDate,
  getGmailAccessToken,
  getRegisteredBaseDocData,
  getSimulatedBatchPlan,
  getSimulatedFirestoreOps,
  GMAIL_OAUTH_PROJECT_ID,
  guardedDeleteDoc as deleteDoc,
  guardedSetDoc as setDoc,
  guardedWriteBatch as writeBatch,
  handleFirestoreError,
  hasRegisteredBaseDoc,
  isFirestoreQuotaError,
  isFirestoreQuotaExceededActive,
  isFirestoreWritesDisabled,
  liveDeleteDoc,
  liveSetDoc,
  mergeSimulatedOpsIntoRawDocs,
  notifyFirestoreQuotaExceeded,
  OperationType,
  raceWithFirestoreQuotaAbort,
  recordFirestoreReadsExecuted,
  recordFirestoreWritesExecuted,
  saveSystemStateDoc,
  setSimulatedOpDetailHint,
  setSimulatedOpTitleHint,
  shouldAutoFlushQuotaQueue,
  signInPrimaryOwner,
  SimulatedFirestoreOp,
  SimulatedFlushState,
  subscribeAuthWithGmailCleanup,
  subscribeDailyFirestoreUsage,
  subscribeFirestoreQuotaExceeded,
  subscribeFirestoreWriteStats,
  subscribeSimulatedDocsCommitted,
  subscribeSimulatedFirestoreOps,
  subscribeSimulatedFlushState,
  trackedGetDoc as getDoc,
  trackedGetDocs as getDocs,
  trackedOnSnapshot as onSnapshot,
} from './firebase';
import {
  ArticleAttachmentType,
  BillRecord,
  CarInsurancePolicy,
  CarLogEntry,
  CarProfile,
  ClimateAutopilotConfig,
  ClimateMode,
  ClimateRoomTempMap,
  ClimateScheduleKind,
  ClimateSession,
  DEFAULT_HOME_CONFIG,
  EnergyReading,
  GroceryMeatFishState,
  GroceryProduct,
  GsePaymentRecord,
  GsePaymentType,
  HomeArticleCategory,
  HomeArticleRecord,
  HomeDocumentRecord,
  HomeReminderRecord,
  HomeSystemConfig,
  NavSection,
  ParsedCarStructuredData,
  PasticcioRecord,
  ProductResearchCategory,
  ProductResearchRecord,
  ProductResearchStatus,
  ReadingSource,
  RecipeRecord,
  ReminderNotificationConfig,
  RoomId,
  TariBillRecord,
  VintedSaleRecord,
  VmcDayRecord,
  WaterBillRecord,
  WorkCareerProfile,
  WorkHealthClaimRecord,
  WorkHealthPolicyInfo,
  WorkWelfareConfig,
  WorkWelfareEntry,
  WorkHolderId,
  WorkLockableProfileField,
  WorkPayslipEntry,
  WorkProfileFieldLock,
} from './types/home';
import { diffResearchSpecs, diffVariantOptionLists } from './utils/researchDiff';
import {
  formatFileSize,
  isProductUserManualAttachment,
  resolveDefaultCategoryForResearchDoc,
} from './utils/documentVault';
import { autoTrimMultilingualManualPdf } from './utils/pdfItalianExtractor';
import {
  hasCompletedBillsCollectionReparse,
  markBillsCollectionReparseDone,
  needsElectricityBillRepair,
  needsTariBillRepair,
  needsWaterBillPeriodRepair,
  repairElectricityBillsFromVault,
  repairTariBillsFromVault,
  repairWaterBillsFromVault,
} from './utils/waterBillRepair';
import { installGlobalMobileKeyboardScroll } from './utils/mobileKeyboardScroll';

function normalizeResearchStatus(raw: unknown): ProductResearchStatus {
  if (raw === 'da_acquistare' || raw === 'acquistato' || raw === 'da_valutare') {
    return raw;
  }
  return 'da_valutare';
}

const RESEARCH_STATUS_LABELS: Record<ProductResearchStatus, string> = {
  da_valutare: 'Da valutare',
  da_acquistare: 'Da acquistare',
  acquistato: 'Acquistato',
};

const RESEARCH_CATEGORY_LABELS: Record<ProductResearchCategory, string> = {
  elettrodomestici: 'Elettrodomestici',
  elettronica: 'Elettronica & Tech',
  casa_arredo: 'Casa & Arredo',
  lavori_casa: 'Lavori & Finiture',
  fai_da_te: 'Fai da te & Giardino',
  auto: 'Auto & Accessori',
  abbigliamento: 'Abbigliamento',
  altro: 'Altro',
};

function formatSimulatedEuro(val?: number): string {
  if (typeof val !== 'number' || !Number.isFinite(val)) return '—';
  return `€${val.toFixed(2).replace('.', ',')}`;
}

function normSimulatedMoney(val?: number): number | undefined {
  if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) return undefined;
  return Math.min(1000000, Math.round(val * 100) / 100);
}

function truncateDetailVal(val: string, max = 30): string {
  const clean = val.trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1)}…`;
}

function diffProductResearchFields(
  prev: ProductResearchRecord | undefined,
  next: Omit<ProductResearchRecord, 'id' | 'ownerId' | 'createdAtMs'>
): { changedFields: string[]; changedDetails: string[] } {
  const nextStatus = normalizeResearchStatus(next.status);
  const nextRoom = normalizeResearchRoom(next.room);
  const nextPrice = normSimulatedMoney(next.priceEur);
  const nextPaid =
    nextStatus === 'acquistato' ? normSimulatedMoney(next.paidPriceEur) : undefined;

  if (!prev) {
    const details = [
      nextRoom ? `Stanza: ${getResearchRoomLabel(nextRoom)}` : '',
      next.color?.trim() ? `Colore: ${next.color.trim()}` : '',
      next.size?.trim() ? `Taglia: ${next.size.trim()}` : '',
      typeof nextPrice === 'number' ? `Prezzo: ${formatSimulatedEuro(nextPrice)}` : '',
      resolveEffectiveFamilyWarranty(next) ? 'Assicurazione Extra Family: Attiva' : '',
      `Stato: ${RESEARCH_STATUS_LABELS[nextStatus]}`,
    ].filter(Boolean);
    return {
      changedFields: ['__new__'],
      changedDetails: details,
    };
  }

  const changedFields: string[] = [];
  const changedDetails: string[] = [];

  const prevColor = (prev.color || '').trim();
  const nextColor = (next.color || '').trim();
  if (prevColor !== nextColor) {
    changedFields.push('color');
    changedDetails.push(`Colore: ${prevColor || 'Nessuno'} → ${nextColor || 'Rimosso'}`);
  }

  const prevSize = (prev.size || '').trim();
  const nextSize = (next.size || '').trim();
  if (prevSize !== nextSize) {
    changedFields.push('size');
    changedDetails.push(`Taglia: ${prevSize || 'Nessuna'} → ${nextSize || 'Rimossa'}`);
  }

  const prevRoom = normalizeResearchRoom(prev.room);
  if ((prevRoom || '') !== (nextRoom || '')) {
    changedFields.push('room');
    changedDetails.push(
      `Stanza: ${getResearchRoomLabel(prevRoom)} → ${getResearchRoomLabel(nextRoom)}`
    );
  }

  const prevStatus = normalizeResearchStatus(prev.status);
  if (prevStatus !== nextStatus) {
    changedFields.push('status');
    changedDetails.push(
      `Stato: ${RESEARCH_STATUS_LABELS[prevStatus]} → ${RESEARCH_STATUS_LABELS[nextStatus]}`
    );
  }

  const prevPrice = normSimulatedMoney(prev.priceEur);
  if (prevPrice !== nextPrice) {
    changedFields.push('priceEur');
    changedDetails.push(
      `Prezzo: ${formatSimulatedEuro(prevPrice)} → ${formatSimulatedEuro(nextPrice)}`
    );
  }

  const prevPaid =
    prevStatus === 'acquistato' ? normSimulatedMoney(prev.paidPriceEur) : undefined;
  if (prevPaid !== nextPaid) {
    changedFields.push('paidPriceEur');
    changedDetails.push(
      `Pagato: ${formatSimulatedEuro(prevPaid)} → ${formatSimulatedEuro(nextPaid)}`
    );
  }

  const prevBrand = (prev.brand || '').trim().slice(0, 60);
  const nextBrand = (next.brand || '').trim().slice(0, 60);
  if (prevBrand !== nextBrand) {
    changedFields.push('brand');
    changedDetails.push(`Marca: ${prevBrand || '—'} → ${nextBrand || '—'}`);
  }

  const prevStore = (prev.store || '').trim().slice(0, 60);
  const nextStore = (next.store || '').trim().slice(0, 60);
  if (prevStore !== nextStore) {
    changedFields.push('store');
    changedDetails.push(`Negozio: ${prevStore || '—'} → ${nextStore || '—'}`);
  }

  if (prev.category !== next.category) {
    changedFields.push('category');
    changedDetails.push(
      `Categoria: ${RESEARCH_CATEGORY_LABELS[prev.category]} → ${RESEARCH_CATEGORY_LABELS[next.category]}`
    );
  }

  const prevModel = (prev.model || '').trim().slice(0, 80);
  const nextModel = (next.model || '').trim().slice(0, 80);
  if (prevModel !== nextModel) {
    changedFields.push('model');
    changedDetails.push(`Modello: ${prevModel || '—'} → ${nextModel || '—'}`);
  }

  const prevTitle = (prev.title || '').trim().slice(0, 160);
  const nextTitle = (next.title || '').trim().slice(0, 160);
  if (prevTitle !== nextTitle) {
    changedFields.push('title');
    changedDetails.push('Titolo aggiornato');
  }

  const prevImg = (prev.imageUrl || '').trim().slice(0, 1000);
  const nextImg = (next.imageUrl || '').trim().slice(0, 1000);
  if (prevImg !== nextImg) {
    changedFields.push('imageUrl');
    changedDetails.push('Immagine aggiornata');
  }

  const prevUrl = (prev.url || '').trim().slice(0, 1000);
  const nextUrl = (next.url || '').trim().slice(0, 1000);
  if (prevUrl !== nextUrl) {
    changedFields.push('url');
    changedDetails.push('Link URL aggiornato');
  }

  const prevSpecs = (prev.specs || '').trim().slice(0, 2000);
  const nextSpecs = (next.specs || '').trim().slice(0, 2000);
  if (prevSpecs !== nextSpecs) {
    changedFields.push('specs');
    const specsDiff = diffResearchSpecs(prevSpecs, nextSpecs);
    changedDetails.push(...specsDiff.details);
  }

  const prevNotes = (prev.notes || '').trim().slice(0, 400);
  const nextNotes = (next.notes || '').trim().slice(0, 400);
  if (prevNotes !== nextNotes) {
    changedFields.push('notes');
    changedDetails.push(
      nextNotes ? `Note: "${truncateDetailVal(nextNotes, 26)}"` : 'Note rimosse'
    );
  }

  const prevColors = Array.isArray(prev.availableColors) ? prev.availableColors : [];
  const nextColors = Array.isArray(next.availableColors) ? next.availableColors : [];
  if (JSON.stringify(prevColors) !== JSON.stringify(nextColors)) {
    changedFields.push('availableColors');
    const colorDiff = diffVariantOptionLists(prevColors, nextColors, 'color');
    changedDetails.push(...colorDiff.details);
  }

  const prevSizes = Array.isArray(prev.availableSizes) ? prev.availableSizes : [];
  const nextSizes = Array.isArray(next.availableSizes) ? next.availableSizes : [];
  if (JSON.stringify(prevSizes) !== JSON.stringify(nextSizes)) {
    changedFields.push('availableSizes');
    const sizeDiff = diffVariantOptionLists(prevSizes, nextSizes, 'size');
    changedDetails.push(...sizeDiff.details);
  }

  if (JSON.stringify(prev.colorImages || {}) !== JSON.stringify(next.colorImages || {})) {
    changedFields.push('colorImages');
    changedDetails.push('Foto per variante aggiornate');
  }

  if (!areProductComponentsEqual(prev.components, next.components)) {
    const nextLen = sanitizeProductComponents(next.components)?.length || 0;
    changedFields.push('components');
    changedDetails.push(
      nextLen > 0 ? `Componenti: ${nextLen} configurati` : 'Componenti rimossi'
    );
  }

  if (!areProductComponentsEqual(prev.desiredComponents, next.desiredComponents)) {
    const nextLen = sanitizeProductComponents(next.desiredComponents)?.length || 0;
    changedFields.push('desiredComponents');
    changedDetails.push(
      nextLen > 0
        ? `Desiderati: ${nextLen} componenti`
        : 'Configurazione desiderata svuotata'
    );
  }

  if (!areProductPeripheralsEqual(prev.peripherals, next.peripherals)) {
    const nextLen = sanitizeProductPeripherals(next.peripherals)?.length || 0;
    changedFields.push('peripherals');
    changedDetails.push(
      nextLen > 0 ? `Periferiche: ${nextLen} configurate` : 'Periferiche rimosse'
    );
  }

  if (
    sanitizeParentProductId(prev.parentProductId) !==
    sanitizeParentProductId(next.parentProductId)
  ) {
    changedFields.push('parentProductId');
    changedDetails.push(
      sanitizeParentProductId(next.parentProductId)
        ? 'Collegata come periferica di un prodotto'
        : 'Collegamento periferica rimosso'
    );
  }

  const prevFamilyWarranty = resolveEffectiveFamilyWarranty(prev);
  const nextFamilyWarranty = resolveEffectiveFamilyWarranty(next);
  if (prevFamilyWarranty !== nextFamilyWarranty) {
    changedFields.push('familyWarranty');
    changedDetails.push(
      nextFamilyWarranty
        ? 'Extra Family: Attivata'
        : 'Extra Family: Disattivata'
    );
  }

  return { changedFields, changedDetails };
}

const ALLOWED_RESEARCH_DOC_KEYS = new Set([
  'ownerId', 'url', 'title', 'store', 'category', 'status', 'room',
  'priceEur', 'paidPriceEur', 'imageUrl', 'brand', 'color', 'availableColors',
  'colorImages', 'size', 'availableSizes', 'model', 'specs', 'notes', 'components',
  'desiredComponents', 'peripherals', 'parentProductId', 'familyWarranty', 'createdAt',
]);
const REQUIRED_RESEARCH_DOC_KEYS = [
  'ownerId', 'url', 'title', 'store', 'category', 'status', 'createdAt',
];
const ALLOWED_RESEARCH_ROOMS = new Set([
  'salone', 'cucina', 'bagno1', 'bagno2', 'stanza_maurizio',
  'stanza_roberta', 'stanza_matrimoniale', 'terrazza_ovest', 'terrazza_est',
]);
const ALLOWED_RESEARCH_CATEGORIES = new Set([
  'elettrodomestici', 'elettronica', 'casa_arredo', 'lavori_casa', 'fai_da_te', 'auto', 'abbigliamento', 'altro',
]);
const ALLOWED_RESEARCH_STATUSES = new Set(['da_valutare', 'da_acquistare', 'acquistato']);
const ALLOWED_COMPONENT_ROLES = new Set([
  'cpu', 'gpu', 'motherboard', 'ram', 'storage', 'psu', 'cooler', 'case', 'fan', 'other',
]);
const ALLOWED_COMPONENT_KEYS = new Set([
  'id', 'role', 'name', 'priceEur', 'url', 'imageUrl', 'store', 'notes', 'purchased',
]);
const ALLOWED_PERIPHERAL_ROLES = new Set([
  'monitor', 'controller', 'keyboard', 'mouse', 'audio', 'webcam', 'mic', 'dock', 'desk_mat', 'other',
]);

function checkResearchSubItemRule(
  label: string,
  entry: unknown,
  allowedRoles: Set<string>
): string[] {
  const issues: string[] = [];
  if (!entry || typeof entry !== 'object') {
    issues.push(`${label}: non è un oggetto`);
    return issues;
  }
  const c = entry as Record<string, unknown>;
  const keys = Object.keys(c);
  for (const req of ['id', 'role', 'name']) {
    if (!(req in c)) issues.push(`${label}.${req} mancante`);
  }
  const extra = keys.filter((k) => !ALLOWED_COMPONENT_KEYS.has(k));
  if (extra.length > 0) issues.push(`${label}: chiavi non consentite (${extra.join(', ')})`);
  if (typeof c.id !== 'string' || c.id.length < 1 || c.id.length > 64 || !/^[a-zA-Z0-9_-]+$/.test(c.id)) {
    issues.push(`${label}.id non valido`);
  }
  if (typeof c.role !== 'string' || !allowedRoles.has(c.role)) {
    issues.push(`${label}.role non valido (${String(c.role)})`);
  }
  if (typeof c.name !== 'string' || c.name.length < 1 || c.name.length > 120) {
    issues.push(`${label}.name lunghezza non valida (${typeof c.name === 'string' ? c.name.length : typeof c.name})`);
  }
  if ('priceEur' in c && (typeof c.priceEur !== 'number' || !Number.isFinite(c.priceEur) || c.priceEur < 0 || c.priceEur > 1000000)) {
    issues.push(`${label}.priceEur non valido`);
  }
  if ('url' in c && (typeof c.url !== 'string' || c.url.length < 8 || c.url.length > 1000 || !/^https?:\/\/[^\r\n]+$/.test(c.url))) {
    issues.push(`${label}.url non valido (len ${typeof c.url === 'string' ? c.url.length : typeof c.url})`);
  }
  if ('imageUrl' in c && (typeof c.imageUrl !== 'string' || c.imageUrl.length < 8 || c.imageUrl.length > 1000 || !/^https?:\/\/[^\r\n]+$/.test(c.imageUrl))) {
    issues.push(`${label}.imageUrl non valido (len ${typeof c.imageUrl === 'string' ? c.imageUrl.length : typeof c.imageUrl})`);
  }
  if ('store' in c && (typeof c.store !== 'string' || c.store.length > 60)) {
    issues.push(`${label}.store non valido (len ${typeof c.store === 'string' ? c.store.length : typeof c.store})`);
  }
  if ('notes' in c && (typeof c.notes !== 'string' || c.notes.length > 200)) {
    issues.push(`${label}.notes non valido (len ${typeof c.notes === 'string' ? c.notes.length : typeof c.notes})`);
  }
  if ('purchased' in c && typeof c.purchased !== 'boolean') {
    issues.push(`${label}.purchased non valido`);
  }
  return issues;
}

function diagnoseProductResearchRuleIssues(
  rawExisting: DocumentData | undefined,
  writePayload: Record<string, unknown>,
  expectedOwnerId: string,
  researchId?: string,
  currentAuthUid?: string | null
): string[] {
  const issues: string[] = [];
  if (researchId && (researchId.length < 1 || researchId.length > 128 || !/^[a-zA-Z0-9_-]+$/.test(researchId))) {
    issues.push(`researchId non valido (${researchId})`);
  }
  if (currentAuthUid && currentAuthUid !== expectedOwnerId) {
    issues.push(`uid diverso da owner (${currentAuthUid} vs ${expectedOwnerId})`);
  }
  if (!rawExisting) {
    issues.push('documento originale non trovato in cache');
    return issues;
  }
  if (rawExisting.ownerId !== expectedOwnerId) {
    issues.push(`ownerId esistente diverso (${String(rawExisting.ownerId)} vs ${expectedOwnerId})`);
  }
  if (!(rawExisting.createdAt instanceof Timestamp) && !(rawExisting.createdAt instanceof Date)) {
    issues.push(`createdAt esistente non è un timestamp (${typeof rawExisting.createdAt})`);
  }
  const merged: Record<string, unknown> = { ...rawExisting };
  for (const [k, v] of Object.entries(writePayload)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Timestamp) && !(v instanceof Date)) {
      // FieldValue.delete() sentinel cannot be inspected directly without instanceof, skip deletion markers
      if (v.constructor?.name !== 'Object') {
        delete merged[k];
        continue;
      }
    }
    merged[k] = v;
  }
  for (const req of REQUIRED_RESEARCH_DOC_KEYS) {
    if (!(req in merged)) issues.push(`campo obbligatorio mancante: ${req}`);
  }
  const extraKeys = Object.keys(merged).filter((k) => !ALLOWED_RESEARCH_DOC_KEYS.has(k));
  if (extraKeys.length > 0) issues.push(`chiavi extra non consentite: ${extraKeys.join(', ')}`);
  if (merged.ownerId !== expectedOwnerId) {
    issues.push(`ownerId mismatch (${String(merged.ownerId)} vs ${expectedOwnerId})`);
  }
  if (typeof merged.url !== 'string' || merged.url.length < 8 || merged.url.length > 1000 || !/^https?:\/\/[^\r\n]+$/.test(merged.url)) {
    issues.push(`url non valido (len ${typeof merged.url === 'string' ? merged.url.length : typeof merged.url})`);
  }
  if (typeof merged.title !== 'string' || merged.title.length < 1 || merged.title.length > 160) {
    issues.push(`title non valido (len ${typeof merged.title === 'string' ? merged.title.length : typeof merged.title})`);
  }
  if (typeof merged.store !== 'string' || merged.store.length < 1 || merged.store.length > 60) {
    issues.push(`store non valido (len ${typeof merged.store === 'string' ? merged.store.length : typeof merged.store})`);
  }
  if (typeof merged.category !== 'string' || !ALLOWED_RESEARCH_CATEGORIES.has(merged.category)) {
    issues.push(`category non valida (${String(merged.category)})`);
  }
  if (typeof merged.status !== 'string' || !ALLOWED_RESEARCH_STATUSES.has(merged.status)) {
    issues.push(`status non valido (${String(merged.status)})`);
  }
  if ('room' in merged && (typeof merged.room !== 'string' || !ALLOWED_RESEARCH_ROOMS.has(merged.room))) {
    issues.push(`room non valida (${String(merged.room)})`);
  }
  if ('imageUrl' in merged && (typeof merged.imageUrl !== 'string' || merged.imageUrl.length > 1000 || !/^https?:\/\/[^\r\n]+$/.test(merged.imageUrl))) {
    issues.push(`imageUrl non valido (len ${typeof merged.imageUrl === 'string' ? merged.imageUrl.length : typeof merged.imageUrl})`);
  }
  if ('specs' in merged && (typeof merged.specs !== 'string' || merged.specs.length > 2000)) {
    issues.push(`specs troppo lunghe (${typeof merged.specs === 'string' ? merged.specs.length : typeof merged.specs})`);
  }
  if ('notes' in merged && (typeof merged.notes !== 'string' || merged.notes.length > 400)) {
    issues.push(`notes troppo lunghe (${typeof merged.notes === 'string' ? merged.notes.length : typeof merged.notes})`);
  }
  if ('brand' in merged && (typeof merged.brand !== 'string' || merged.brand.length > 60)) {
    issues.push(`brand non valido (len ${typeof merged.brand === 'string' ? merged.brand.length : typeof merged.brand})`);
  }
  if ('color' in merged && (typeof merged.color !== 'string' || merged.color.length > 60)) {
    issues.push(`color non valido (len ${typeof merged.color === 'string' ? merged.color.length : typeof merged.color})`);
  }
  if ('size' in merged && (typeof merged.size !== 'string' || merged.size.length > 60)) {
    issues.push(`size non valido (len ${typeof merged.size === 'string' ? merged.size.length : typeof merged.size})`);
  }
  if ('model' in merged && (typeof merged.model !== 'string' || merged.model.length > 80)) {
    issues.push(`model non valido (len ${typeof merged.model === 'string' ? merged.model.length : typeof merged.model})`);
  }
  for (const field of ['components', 'desiredComponents', 'peripherals'] as const) {
    if (field in merged) {
      const list = merged[field];
      if (!Array.isArray(list) || list.length < 1 || list.length > 24) {
        issues.push(`${field}: lista non valida (len ${Array.isArray(list) ? list.length : typeof list})`);
      } else {
        const roles = field === 'peripherals' ? ALLOWED_PERIPHERAL_ROLES : ALLOWED_COMPONENT_ROLES;
        issues.push(...checkResearchSubItemRule(`${field}[0]`, list[0], roles));
        if (list.length >= 2) {
          issues.push(...checkResearchSubItemRule(`${field}[${list.length - 1}]`, list[list.length - 1], roles));
        }
      }
    }
  }
  if ('priceEur' in merged && (typeof merged.priceEur !== 'number' || !Number.isFinite(merged.priceEur) || merged.priceEur < 0 || merged.priceEur > 1000000)) {
    issues.push(`priceEur non valido (${String(merged.priceEur)})`);
  }
  if ('paidPriceEur' in merged && (typeof merged.paidPriceEur !== 'number' || !Number.isFinite(merged.paidPriceEur) || merged.paidPriceEur < 0 || merged.paidPriceEur > 1000000)) {
    issues.push(`paidPriceEur non valido (${String(merged.paidPriceEur)})`);
  }
  if ('availableColors' in merged) {
    const arr = merged.availableColors;
    if (!Array.isArray(arr) || arr.length < 1 || arr.length > 24 || typeof arr[0] !== 'string' || arr[0].length > 60) {
      issues.push(`availableColors non valido (len ${Array.isArray(arr) ? arr.length : typeof arr})`);
    }
  }
  if ('colorImages' in merged) {
    const obj = merged.colorImages;
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      issues.push(`colorImages non è una mappa`);
    } else {
      const len = Object.keys(obj as Record<string, unknown>).length;
      if (len < 1 || len > 24) {
        issues.push(`colorImages dimensione non valida (${len})`);
      }
    }
  }
  if ('availableSizes' in merged) {
    const arr = merged.availableSizes;
    if (!Array.isArray(arr) || arr.length < 1 || arr.length > 24 || typeof arr[0] !== 'string' || arr[0].length > 60) {
      issues.push(`availableSizes non valido (len ${Array.isArray(arr) ? arr.length : typeof arr})`);
    }
  }
  if ('familyWarranty' in merged && typeof merged.familyWarranty !== 'boolean') {
    issues.push(`familyWarranty non booleano (${typeof merged.familyWarranty})`);
  }
  if ('parentProductId' in merged && (typeof merged.parentProductId !== 'string' || merged.parentProductId.length < 1 || merged.parentProductId.length > 80 || !/^[a-zA-Z0-9_-]+$/.test(merged.parentProductId))) {
    issues.push(`parentProductId non valido`);
  }
  if ('createdAt' in merged && !(merged.createdAt instanceof Timestamp) && !(merged.createdAt instanceof Date)) {
    issues.push(`createdAt non è un timestamp`);
  }
  return issues;
}

function diffHomeArticleFields(
  prev: HomeArticleRecord | undefined,
  next: Omit<HomeArticleRecord, 'id'>,
  docId: string
): { changedFields: string[]; changedDetails: string[] } {
  if (!prev) {
    const details = [
      next.room && !next.room.startsWith('__') ? `Stanza: ${next.room}` : '',
      next.brand?.trim() && next.room !== '__spesa__' ? `Marca: ${next.brand.trim()}` : '',
      typeof next.purchasePriceEur === 'number'
        ? `Prezzo: ${formatSimulatedEuro(next.purchasePriceEur)}`
        : '',
    ].filter(Boolean);
    return {
      changedFields: ['__new__'],
      changedDetails: details,
    };
  }

  const changedFields: string[] = [];
  const changedDetails: string[] = [];
  const isDocRecord =
    next.room === '__documenti__' ||
    docId.startsWith('doc_') ||
    docId.startsWith('resdoc_') ||
    docId.startsWith('artdoc_');
  const isSpesaRecord = next.room === '__spesa__' || docId.startsWith('spesa_');
  const isReminderRecord = next.room === '__promemoria__' || docId.startsWith('rem_');
  const isVintedRecord = next.room === '__vinted__' || docId.startsWith('vinted_');
  const isLavoroRecord = next.room === '__lavoro__' || docId.startsWith('lavoro_');
  const isRecipeRecord = next.room === '__ricette__' || docId.startsWith('ricetta_');
  const isPasticcioRecord = next.room === '__pasticci__' || docId.startsWith('pasticcio_');

  if (prev.name.trim() !== next.name.trim()) {
    changedFields.push('name');
    changedDetails.push(`Nome: ${truncateDetailVal(next.name, 26)}`);
  }
  if ((prev.brand || '').trim() !== (next.brand || '').trim()) {
    changedFields.push('brand');
    changedDetails.push(
      `${
        isDocRecord
          ? 'Fornitore'
          : isRecipeRecord || isPasticcioRecord
            ? 'Autore'
            : isSpesaRecord || isReminderRecord || isVintedRecord
              ? 'Categoria'
              : 'Marca'
      }: ${next.brand?.trim() || '—'}`
    );
  }
  if ((prev.model || '').trim() !== (next.model || '').trim()) {
    changedFields.push('model');
    changedDetails.push(
      `${
        isDocRecord
          ? 'Categoria'
          : isRecipeRecord || isPasticcioRecord
            ? 'Categoria'
            : isReminderRecord
              ? 'Ciclo'
              : isVintedRecord
                ? 'Brand/Taglia'
                : 'Modello'
      }: ${next.model?.trim() || '—'}`
    );
  }
  if ((prev.room || '').trim() !== (next.room || '').trim()) {
    changedFields.push('room');
    changedDetails.push(`Stanza: ${prev.room || '—'} → ${next.room || '—'}`);
  }
  if (prev.category !== next.category) {
    changedFields.push('category');
    changedDetails.push(`Categoria: ${prev.category} → ${next.category}`);
  }
  if ((prev.purchaseDate || '').trim() !== (next.purchaseDate || '').trim()) {
    changedFields.push('purchaseDate');
    changedDetails.push(
      `${
        isDocRecord
          ? 'Data emissione'
          : isRecipeRecord
            ? 'Aggiornata il'
            : isPasticcioRecord
              ? 'Data episodio'
              : isReminderRecord
                ? 'Data inizio'
                : isVintedRecord
                  ? 'Data vendita'
                  : 'Data acquisto'
      }: ${next.purchaseDate?.trim() || 'Rimossa'}`
    );
  }
  if (normSimulatedMoney(prev.purchasePriceEur) !== normSimulatedMoney(next.purchasePriceEur)) {
    changedFields.push('purchasePriceEur');
    changedDetails.push(
      `${isVintedRecord ? 'Prezzo vendita' : 'Prezzo'}: ${formatSimulatedEuro(normSimulatedMoney(prev.purchasePriceEur))} → ${formatSimulatedEuro(normSimulatedMoney(next.purchasePriceEur))}`
    );
  }
  if ((prev.warrantyEnd || '').trim() !== (next.warrantyEnd || '').trim()) {
    changedFields.push('warrantyEnd');
    changedDetails.push(
      `${isDocRecord || isReminderRecord ? 'Scadenza' : 'Fine garanzia'}: ${next.warrantyEnd?.trim() || 'Rimossa'}`
    );
  }
  if (Boolean(prev.familyWarranty) !== Boolean(next.familyWarranty)) {
    changedFields.push('familyWarranty');
    changedDetails.push(
      isSpesaRecord
        ? next.familyWarranty
          ? 'Aggiunto a lista spesa'
          : 'Rimosso da lista spesa'
        : isRecipeRecord
          ? next.familyWarranty
            ? 'Segnata tra le preferite'
            : 'Rimossa dalle preferite'
          : isDocRecord
            ? next.familyWarranty
              ? 'Documento in evidenza'
              : 'Rimosso da evidenza'
            : isReminderRecord
              ? next.familyWarranty
                ? 'Notifiche attive'
                : 'Notifiche disattivate'
              : isVintedRecord
                ? next.familyWarranty
                  ? 'Vendita completata'
                  : 'Vendita in corso'
                : next.familyWarranty
                  ? 'Garanzia Extra Family attivata'
                  : 'Garanzia Extra Family disattivata'
    );
  }
  if ((prev.serialNumber || '').trim() !== (next.serialNumber || '').trim()) {
    changedFields.push('serialNumber');
    const nextResDoc = parseResearchDocumentRef(next.serialNumber);
    const prevResDoc = parseResearchDocumentRef(prev.serialNumber);
    if (nextResDoc && prevResDoc && nextResDoc.docType !== prevResDoc.docType) {
      changedDetails.push(`Tipo allegato: ${prevResDoc.docType} → ${nextResDoc.docType}`);
    } else {
      changedDetails.push(
        isDocRecord || isReminderRecord || isVintedRecord || isRecipeRecord
          ? 'Stato aggiornato'
          : 'Seriale aggiornato'
      );
    }
  }
  if ((prev.specs || '').trim() !== (next.specs || '').trim()) {
    changedFields.push('specs');
    changedDetails.push(
      isSpesaRecord
        ? 'Prezzi supermercati aggiornati'
        : isRecipeRecord
          ? 'Dettagli ricetta aggiornati'
          : isVintedRecord
            ? 'Profitto aggiornato'
            : 'Specifiche aggiornate'
    );
  }
  if ((prev.notes || '').trim() !== (next.notes || '').trim()) {
    changedFields.push('notes');
    changedDetails.push(
      next.notes?.trim() ? `Note: "${truncateDetailVal(next.notes.trim(), 24)}"` : 'Note rimosse'
    );
  }
  if ((prev.manualFileKey || '') !== (next.manualFileKey || '')) {
    changedFields.push('manualFileKey');
    changedDetails.push(next.manualFileName ? `Manuale: ${truncateDetailVal(next.manualFileName, 24)}` : 'Manuale aggiornato');
  }
  if ((prev.manualExtractText || '').trim() !== (next.manualExtractText || '').trim()) {
    if (isSpesaRecord) {
      changedFields.push('manualExtractText');
      changedDetails.push(next.manualExtractText?.trim() ? 'Foto prodotto aggiornata' : 'Foto prodotto rimossa');
    } else if (isRecipeRecord) {
      changedFields.push('manualExtractText');
      changedDetails.push('Ingredienti o preparazione aggiornati');
    } else if (isLavoroRecord) {
      changedFields.push('manualExtractText');
      changedDetails.push(
        docId.startsWith('lavoro_profile_')
          ? 'Profilo lavoro/pensione aggiornato'
          : docId.startsWith('lavoro_health_policy_')
            ? 'Polizza sanitaria aggiornata'
            : docId.startsWith('lavoro_health_claim_')
              ? 'Pratica sanitaria aggiornata'
              : 'Dati cedolino aggiornati'
      );
    } else if (docId === MAPPA_DOC_ID || next.room === SYSTEM_ROOM_MAPPA) {
      changedFields.push('manualExtractText');
      changedDetails.push('Configurazione mappa e collegamenti arredi aggiornati');
    } else if (docId === VALIGIA_DOC_ID || next.room === SYSTEM_ROOM_VALIGIA) {
      changedFields.push('manualExtractText');
      changedDetails.push('Lista valigia aggiornata');
    }
  }

  return { changedFields, changedDetails };
}
import { ParsedReadingInput } from './utils/edistribuzioneCsv';
import {
  GmailAuthExpiredError,
  GmailProcessedMessage,
  scanGmailInbox,
  sendGmailMessage,
  trashGmailMessages,
} from './utils/gmailSync';
import {
  articleToCarInsurance,
  articleToCarLog,
  articleToCarProfile,
  articleToGroceryProduct,
  buildGroceryMeatFishFirestorePayload,
  buildGroceryShoppingListFirestorePayload,
  mergeGroceryShoppingListStates,
  buildResearchDocumentRef,
  buildSpesaUserPrefsPayload,
  CAR_POLICY_ID,
  CAR_PROFILE_ID,
  carInsuranceToArticlePayload,
  carLogToArticlePayload,
  carProfileToArticlePayload,
  computeButcherCycleStatus,
  DEFAULT_CONTE_POLICY_OWNER,
  getDocumentsForResearch,
  getSpesaUserPrefsDocId,
  GROCERY_MEAT_FISH_DOC_ID,
  GROCERY_SHOPPING_LIST_DOC_ID,
  GroceryShoppingListCloudState,
  GroceryVariantDisplayMode,
  groceryProductToArticlePayload,
  isCarLinkedDocument,
  isSpesaSystemDocId,
  parseArticleDocumentRef,
  parseButcherCadenceDuration,
  parseCarDocumentRef,
  parseGroceryMeatFishDoc,
  parseGroceryShoppingListDoc,
  parseResearchDocumentRef,
  parseSpesaUserPrefsDoc,
  sanitizeGroceryMeatFishState,
  SPESA_PUSH_SUBSCRIPTIONS_DOC_ID,
  SpesaCloudEvent,
  SpesaUserPrefsRecord,
  SYSTEM_ROOM_CAR,
  SYSTEM_ROOM_GROCERY,
  SYSTEM_ROOM_GROCERY_META,
} from './utils/carGroceryStore';
import { prewarmIosHaptics } from './utils/haptics';
import {
  buildSpesaPushSubscriptionsPayload,
  dispatchSpesaPushToPeers,
  enableSpesaPushForCurrentDevice,
  EnableSpesaPushResult,
  formatSpesaEventSummary,
  getOrCreateSpesaDeviceId,
  getSavedSpesaActorName,
  inspectSpesaPushEnvironment,
  mergeSpesaCloudEvents,
  parseSpesaPushSubscriptionsDoc,
  readLastSpesaPushSentAt,
  requestNotificationPermissionCompat,
  saveSpesaActorName,
  showLocalSpesaNotification,
  SpesaPushSubscriptionRecord,
  syncGrantedSpesaPushSubscription,
  warmPushBackendHealth,
  writeLastSpesaPushSentAt,
} from './utils/spesaPush';
import {
  articleToHomeDocument,
  clearVaultSessionMetadataCaches,
  deleteVaultFiles,
  deleteVaultFile,
  getElectricityBillFileKey,
  getLocalVaultFile,
  getVaultFile,
  getTariBillFileKey,
  getWaterBillFileKey,
  IOS_PENDING_DOWNLOAD_EVENT,
  IosPendingDownloadDetail,
  isOctopusContractRecord,
  listVaultFileMetadata,
  homeDocumentToArticlePayload,
  MAX_CLOUD_FILE_BYTES,
  notifyVaultUpdated,
  sanitizeVaultFileKey,
  saveVaultFile,
  setVaultHouseOwnerUid,
  SYSTEM_ROOM_DOCUMENTS,
  triggerBlobDownload,
  VAULT_UPDATED_EVENT,
} from './utils/documentVault';
import {
  articleToVaultE2eeConfig,
  canEncryptVaultFilesNow,
  classifySensitiveDocumentLocally,
  clearVaultDeviceSession,
  createGoogleAccountVaultSetup,
  getVaultCryptoState,
  isSensitiveDocumentCandidate,
  lockVaultCrypto,
  resolveDocumentDisplayFileName,
  syncVaultE2eeContextFromArticles,
  VAULT_E2EE_CONFIG_DOC_ID,
  VaultE2eeConfig,
  vaultE2eeConfigToArticlePayload,
  waitForPendingAccountAutoUnlock,
} from './utils/vaultCrypto';
import {
  articleToRecurringConfig,
  buildRecurringDocumentRef,
  extractMonthAndYearFromDoc,
  formatCedolinoHolderLabel,
  getCedolinoHolder,
  getOfficialCareerDocKind,
  isCedolinoDocument,
  isCorruptedPayslipCompanyLabel,
  isOfficialCareerDocument,
  OfficialCareerDocKind,
  parsePayslipDocumentText,
  RECURRING_DOCS_CONFIG_DOC_ID,
  recurringConfigToArticlePayload,
  RecurringDocumentsConfig,
  resolveCedolinoHolderConfigs,
} from './utils/recurringDocuments';
import {
  buildBillIdentityKeySet,
  derivePlantParamsFromBills,
  DuplicateBillError,
  extractPdfTextAndMetadataFromBytes,
  extractPdfTextFromBytes,
  extractPodCodeFromText,
  fingerprintBillFile,
  getBillImportIdentityKeys,
} from './utils/billImporter';
import {
  addDaysIso,
  articleToClimateAutopilot,
  buildAutopilotSessionForDate,
  CLIMATE_AUTOPILOT_DOC_ID,
  climateAutopilotToArticlePayload,
  enumerateIsoDatesInclusive,
  getAutopilotSlots,
  getAutoClimateDocId,
  getLocalTodayIso,
  SYSTEM_ROOM_CLIMATE_AUTO,
} from './utils/climateAutopilot';
import {
  DEFAULT_PRESENCE_ROOMS,
  formatTimeSlotString,
  getDayEffectiveSlots,
  getRomeDateAndTime,
  getSessionRoomTempMaps,
  isPresenceScheduleSession,
  roomTempMapsSignature,
} from './utils/climateTime';
import {
  MIGRATION_DONE_DOC_ID,
  migrateFromLegacyProject,
  SYSTEM_ROOM_MIGRATION_META,
} from './utils/legacyMigration';
import {
  areProductComponentsEqual,
  areProductPeripheralsEqual,
  getResearchRoomLabel,
  isDefaultExtraFamilyProduct,
  normalizeResearchRoom,
  ResearchRoomId,
  resolveEffectiveFamilyWarranty,
  sanitizeColorImagesMap,
  sanitizeParentProductId,
  sanitizeProductComponents,
  sanitizeProductPeripherals,
} from './utils/researchHelpers';
import {
  APP_SETTINGS_DOC_ID,
  applySyncedAppSettingsFromCloud,
  applyThemeToDocument,
  buildAppSettingsFirestorePayload,
  getAppSettings,
  getLocalSettingsSyncMeta,
  hasPendingCloudSettingsSync,
  markCloudSettingsSynced,
  registerCloudSettingsSaver,
  setAppSettingsAccountUid,
  SYSTEM_ROOM_APP_SETTINGS,
  useAppSettings,
} from './utils/appSettings';
import {
  articleToReminder,
  articleToReminderConfig,
  buildDailyReminderDigestText,
  BUTCHER_ORDER_REMINDER_ID,
  computeReminderLifecycle,
  dedupeButcherReminders,
  formatIsoToItDate,
  REMINDERS_CONFIG_DOC_ID,
  reminderConfigToArticlePayload,
  ReminderLifecycleInfo,
  reminderToArticlePayload,
  SYSTEM_ROOM_REMINDERS,
} from './utils/remindersStore';
import {
  buildCarSyncFromReminder,
  buildRemindersSyncFromCarUpdate,
  buildSyncFromCarLog,
  buildSyncPlanFromDocument,
  isAutoCreatedNonExpiringDocReminder,
  isCarRelatedReminder,
} from './utils/crossModuleSync';
import {
  articleToVintedSale,
  SYSTEM_ROOM_VINTED,
  vintedSaleDedupeKey,
  vintedSaleToArticlePayload,
} from './utils/vintedStore';
import {
  getMissingVintedSeedSales,
  VINTED_CSV_SEED_MARKER_ID,
} from './utils/vintedCsvSeed';
import { resolveApiUrl } from './utils/apiBase';
import {
  buildBrowserTelemetryArticlePayload,
  checkRenderTelemetrySupport,
  getBrowserDeviceInfo,
  getTelemetryDocId,
  parseBrowserTelemetryFromArticles,
  SYSTEM_ROOM_TELEMETRY,
} from './utils/telemetrySync';
import { HomeBaseView } from './components/HomeBaseView';
import { OverviewView } from './components/OverviewView';
import { DomoticsView } from './components/DomoticsView';
import { EnergyDatabaseView } from './components/EnergyDatabaseView';
import { BillsView } from './components/BillsView';
import { ResearchesView } from './components/ResearchesView';
import { CarView } from './components/CarView';
import { GroceryView } from './components/GroceryView';
import { DocumentsView } from './components/DocumentsView';
import { RemindersView } from './components/RemindersView';
import {
  applyParsedOfficialCareerDocToProfile,
  articleToWorkPayslip,
  articleToWorkProfile,
  buildWorkPayslipDocId,
  computeLockedProfileFromPayslips,
  CURRENT_OFFICIAL_CAREER_SYNC_VERSION,
  CURRENT_PAYSLIP_DEEP_VERSION,
  getWorkProfileDocId,
  isWorkPayslipArticle,
  isWorkProfileArticle,
  parseOfficialCareerDocumentText,
  parsePayslipFinancialsFromText,
  resolveLatestMealVoucherUnitEur,
  SYSTEM_ROOM_LAVORO,
  workPayslipToArticlePayload,
  workProfileToArticlePayload,
} from './utils/workCareerStore';
import {
  articleToWorkHealthClaim,
  articleToWorkHealthPolicy,
  buildWorkHealthClaimDocId,
  getWorkHealthPolicyDocId,
  isWorkHealthClaimArticle,
  workHealthClaimToArticlePayload,
  workHealthPolicyToArticlePayload,
} from './utils/workHealthStore';
import {
  articleToWorkWelfareConfig,
  buildWorkWelfareEntryDocId,
  getMissingWorkWelfareSeedEntries,
  getWorkWelfareConfigDocId,
  INITIAL_WORK_WELFARE_ID_SET,
  markLocalDeletedWorkWelfareSeedId,
  readLocalDeletedWorkWelfareSeedIds,
  resolveEffectiveWorkWelfareEntries,
  WORK_WELFARE_SEED_MARKER_ID,
  workWelfareConfigToArticlePayload,
  workWelfareEntryToArticlePayload,
} from './utils/workWelfareStore';
import { VintedView } from './components/VintedView';
import { PasticciView } from './components/PasticciView';
import {
  getMissingPasticciSeedItems,
  INITIAL_PASTICCI_ID_SET,
  markLocalDeletedPasticcioSeedId,
  PASTICCI_SEED_MARKER_ID,
  pasticcioToArticlePayload,
  readLocalDeletedPasticciSeedIds,
  resolveEffectivePasticci,
  SYSTEM_ROOM_PASTICCI,
} from './utils/pasticciStore';
import { RecipesView } from './components/RecipesView';
import {
  articleToRecipe,
  recipeToArticlePayload,
  SYSTEM_ROOM_RECIPES,
} from './utils/recipesStore';
import { WorkCareerView } from './components/WorkCareerView';
import { ClimateAutopilotInput } from './components/ClimateAutopilotCard';
import { InfoGuideView } from './components/InfoGuideView';
import { MappaView } from './components/MappaView';
import {
  buildMappaModel,
  DEFAULT_MAPPA_CONFIG,
  MAPPA_DOC_ID,
  MappaDimensionsConfig,
  mappaConfigToArticlePayload,
  parseMappaConfigFromArticles,
  readLocalMappaConfig,
  sanitizeMappaConfig,
  SYSTEM_ROOM_MAPPA,
  writeLocalMappaConfig,
} from './utils/mappaModel';
import { ValigiaView } from './components/ValigiaView';
import {
  articleToValigiaItems,
  SYSTEM_ROOM_VALIGIA,
  VALIGIA_DOC_ID,
  ValigiaItem,
  valigiaItemsToArticlePayload,
} from './utils/valigiaStore';
import type { MappaLinkableTarget } from './components/LinkedFurnitureMapLinks';
import { SettingsView } from './components/SettingsView';
import {
  SimulatedOpsQueueList,
  SimulatedQueueContext,
} from './components/SimulatedOpsQueueList';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallPrompt';
import { MobileSidebarDrawer } from './components/MobileSidebarDrawer';
import { UserAvatarModal } from './components/UserAvatarModal';
import {
  getUserAvatarDocId,
  parseUserAvatarFromArticles,
  readCachedUserAvatar,
  userAvatarToArticlePayload,
  writeCachedUserAvatar,
} from './utils/userAvatarStore';
import {
  readSpesaOfflineSnapshotFromIdb,
  writeSpesaArticlesToIdb,
  writeSpesaMeatFishToIdb,
  writeSpesaOwnerUidToIdb,
  writeSpesaShoppingListToIdb,
} from './utils/spesaOfflineCache';

const EXTENDED_ROOM_OVERRIDES_KEY = 'myhome_research_terrace_rooms_v1';

function readExtendedRoomOverrides(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(EXTENDED_ROOM_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
}

function writeExtendedRoomOverride(
  docId: string,
  url: string,
  value: ResearchRoomId | '__none__' | 'clear'
) {
  try {
    const map = readExtendedRoomOverrides();
    const idKey = `id:${docId}`;
    const urlKey = `url:${url.trim()}`;
    if (value === 'clear') {
      delete map[idKey];
      delete map[urlKey];
    } else {
      map[idKey] = value;
      if (url.trim()) map[urlKey] = value;
    }
    window.localStorage.setItem(EXTENDED_ROOM_OVERRIDES_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function resolveResearchRoomWithFallback(
  docId: string,
  url: string,
  firestoreRoom: string | undefined,
  title: string
): ResearchRoomId | undefined {
  const fromDoc = normalizeResearchRoom(firestoreRoom);
  if (fromDoc) return fromDoc;

  const overrides = readExtendedRoomOverrides();
  const overrideVal = overrides[`id:${docId}`] || overrides[`url:${url.trim()}`];
  if (overrideVal === '__none__') return undefined;
  const fromOverride = normalizeResearchRoom(overrideVal);
  if (fromOverride) return fromOverride;

  if (/\bkomodo(?:\s*5)?\b/i.test(`${title} ${url}`)) {
    return 'terrazza_ovest';
  }
  return undefined;
}

function isFirestorePermissionDenied(err: unknown): boolean {
  const code = (err as { code?: string })?.code || '';
  const msg = err instanceof Error ? err.message : String(err || '');
  return (
    code === 'permission-denied' ||
    /permission[-_ ]denied|insufficient permissions/i.test(msg)
  );
}

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'home', label: 'Pagina Base', icon: Home },
  { id: 'spesa', label: 'Spesa', icon: ShoppingCart },
  { id: 'ricette', label: 'Ricette', icon: ChefHat },
  { id: 'promemoria', label: 'Promemoria', icon: BellRing },
  { id: 'panoramica', label: 'Panoramica', icon: LayoutDashboard },
  { id: 'consumi', label: 'Consumi Annuali', icon: Database },
  { id: 'domotica', label: 'Clima & Domotica', icon: Thermometer },
  { id: 'mappa', label: 'Mappa', icon: Box },
  { id: 'bollette', label: 'Bollette', icon: Receipt },
  { id: 'documenti', label: 'Documenti', icon: FolderOpen },
  { id: 'lavoro', label: 'Lavoro', icon: Briefcase },
  { id: 'macchina', label: 'Macchina', icon: Car },
  { id: 'ricerche', label: 'Prodotti', icon: ShoppingBag },
  { id: 'vinted', label: 'Vinted', icon: Tag },
  { id: 'pasticci', label: 'Pasticci', icon: Laugh },
  { id: 'valigia', label: 'Valigia', icon: Luggage },
  { id: 'info', label: 'Info Utili', icon: BookOpen },
  { id: 'impostazioni', label: 'Impostazioni', icon: Settings },
];

const SIDEBAR_DAILY_ITEMS = NAV_ITEMS.slice(0, 4);
const SIDEBAR_HOME_ITEMS = NAV_ITEMS.slice(4, 9);
const SIDEBAR_MORE_ITEMS = NAV_ITEMS.slice(9, 16);
const SIDEBAR_MORE_IDS = new Set<NavSection>(SIDEBAR_MORE_ITEMS.map((item) => item.id));

const VALID_NAV_SECTIONS = new Set<NavSection>(NAV_ITEMS.map((item) => item.id));
const ACTIVE_NAV_STORAGE_KEY = 'myhome_active_nav';

function resolveInitialNavSection(): NavSection {
  if (typeof window !== 'undefined') {
    const hashStr = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase() as NavSection;
    if (VALID_NAV_SECTIONS.has(hashStr)) {
      return hashStr;
    }
    const startSetting = getAppSettings().defaultStartSection;
    if (startSetting !== 'remember_last' && VALID_NAV_SECTIONS.has(startSetting)) {
      return startSetting;
    }
    try {
      const saved = window.localStorage.getItem(ACTIVE_NAV_STORAGE_KEY) as NavSection | null;
      if (saved && VALID_NAV_SECTIONS.has(saved)) {
        return saved;
      }
    } catch {
      // ignore storage access issues
    }
  }
  return 'home';
}

function isResilientFirestoreOutage(error: unknown): boolean {
  const raw =
    error instanceof Error
      ? `${(error as { code?: string }).code || ''} ${error.message}`
      : String(error);
  const lower = raw.toLowerCase();
  if (lower.includes('permission-denied') || lower.includes('unauthenticated')) {
    return false;
  }
  if (lower.includes('resource-exhausted') || (lower.includes('quota') && lower.includes('exceeded'))) {
    notifyFirestoreQuotaExceeded();
    return true;
  }
  return (
    lower.includes('quota') ||
    lower.includes('unavailable') ||
    lower.includes('deadline-exceeded') ||
    lower.includes('internal') ||
    lower.includes('unknown') ||
    lower.includes('failed-precondition') ||
    lower.includes('offline') ||
    lower.includes('network') ||
    lower.includes('aborted')
  );
}

const CURRENT_YEAR = new Date().getFullYear();
const MIN_HOME_YEAR = 2025;
const AVAILABLE_YEARS = Array.from(
  { length: Math.max(1, CURRENT_YEAR - MIN_HOME_YEAR + 1) },
  (_, idx) => CURRENT_YEAR - idx
);
const PUBLIC_GROCERY_CACHE_KEY = 'myhome_spesa_cache_public';
const PUBLIC_GROCERY_LIST_CACHE_KEY = 'myhome_spesa_list_cache_public';
const PUBLIC_GROCERY_MEAT_FISH_CACHE_KEY = 'myhome_public_grocery_meat_fish_v1';
const PUBLIC_OWNER_UID_CACHE_KEY = 'myhome_public_owner_uid_cache_v1';
const SPESA_EDITOR_SESSION_HINT_KEY = 'myhome_spesa_editor_session_hint_v1';
const QUOTA_BANNER_DISMISSED_KEY = 'myhome_quota_banner_dismissed_v1';
const FALLBACK_BANNER_DISMISSED_KEY = 'myhome_fallback_banner_dismissed_v1';
const MAX_FAST_GROCERY_CACHE_CHARS = 350_000;

function readDismissedBannerFlag(key: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function persistDismissedBannerFlag(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, '1');
  } catch {
    // ignore localStorage quota errors
  }
}

function readCachedPublicOwnerUid(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PUBLIC_OWNER_UID_CACHE_KEY)?.trim();
    return raw ? raw : null;
  } catch {
    return null;
  }
}

function writeCachedPublicOwnerUid(uid: string | null): void {
  writeSpesaOwnerUidToIdb(uid);
  if (typeof window === 'undefined') return;
  try {
    if (uid && uid.trim()) {
      window.localStorage.setItem(PUBLIC_OWNER_UID_CACHE_KEY, uid.trim());
    } else {
      window.localStorage.removeItem(PUBLIC_OWNER_UID_CACHE_KEY);
    }
  } catch {
    // ignore localStorage quota errors
  }
}

function readCachedSpesaEditorHint(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SPESA_EDITOR_SESSION_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

function stripHeavySpesaFields(
  list: HomeArticleRecord[],
  stripAllManualExtract = false
): HomeArticleRecord[] {
  return list.map((item) => {
    if (stripAllManualExtract || item.manualExtractText?.startsWith('data:')) {
      return { ...item, manualExtractText: undefined };
    }
    return item;
  });
}

function readCachedSpesaArticles(): HomeArticleRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PUBLIC_GROCERY_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HomeArticleRecord[]) : [];
  } catch {
    return [];
  }
}

function writeCachedSpesaArticles(list: HomeArticleRecord[]): void {
  writeSpesaArticlesToIdb(list);
  if (typeof window === 'undefined') return;
  try {
    const full = JSON.stringify(list);
    if (full.length <= MAX_FAST_GROCERY_CACHE_CHARS) {
      window.localStorage.setItem(PUBLIC_GROCERY_CACHE_KEY, full);
      return;
    }
    const slim = JSON.stringify(stripHeavySpesaFields(list, false));
    if (slim.length <= MAX_FAST_GROCERY_CACHE_CHARS * 2) {
      window.localStorage.setItem(PUBLIC_GROCERY_CACHE_KEY, slim);
      return;
    }
    window.localStorage.setItem(
      PUBLIC_GROCERY_CACHE_KEY,
      JSON.stringify(stripHeavySpesaFields(list, true))
    );
  } catch {
    try {
      window.localStorage.setItem(
        PUBLIC_GROCERY_CACHE_KEY,
        JSON.stringify(stripHeavySpesaFields(list, true))
      );
    } catch {
      // ignore localStorage quota errors (IndexedDB retains full copy)
    }
  }
}

function readCachedCloudShoppingListState(): GroceryShoppingListCloudState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PUBLIC_GROCERY_LIST_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GroceryShoppingListCloudState;
    if (!parsed || !Array.isArray(parsed.ids) || !Array.isArray(parsed.quickItems)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedCloudShoppingListState(
  state: GroceryShoppingListCloudState | null
): void {
  writeSpesaShoppingListToIdb(state);
  if (typeof window === 'undefined') return;
  try {
    if (state) {
      window.localStorage.setItem(PUBLIC_GROCERY_LIST_CACHE_KEY, JSON.stringify(state));
    } else {
      window.localStorage.removeItem(PUBLIC_GROCERY_LIST_CACHE_KEY);
    }
  } catch {
    // ignore localStorage quota errors (IndexedDB retains full copy)
  }
}

function readCachedMeatFishState(): GroceryMeatFishState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PUBLIC_GROCERY_MEAT_FISH_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GroceryMeatFishState> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    return sanitizeGroceryMeatFishState(parsed);
  } catch {
    return null;
  }
}

function writeCachedMeatFishState(state: GroceryMeatFishState | null): void {
  writeSpesaMeatFishToIdb(state);
  if (typeof window === 'undefined') return;
  try {
    if (state) {
      window.localStorage.setItem(PUBLIC_GROCERY_MEAT_FISH_CACHE_KEY, JSON.stringify(state));
    } else {
      window.localStorage.removeItem(PUBLIC_GROCERY_MEAT_FISH_CACHE_KEY);
    }
  } catch {
    // ignore localStorage quota errors (IndexedDB retains full copy)
  }
}

function readSpesaFallbackFromArticlesCache(ownerUid?: string | null): {
  articles: HomeArticleRecord[];
  shoppingList: GroceryShoppingListCloudState | null;
  meatFishState: GroceryMeatFishState | null;
} {
  if (typeof window === 'undefined') {
    return { articles: [], shoppingList: null, meatFishState: null };
  }
  const candidateKeys: string[] = [];
  if (ownerUid) {
    candidateKeys.push(`myhome_articles_cache_${ownerUid}`);
  }
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('myhome_articles_cache_') && !candidateKeys.includes(k)) {
        candidateKeys.push(k);
      }
    }
  } catch {
    // ignore
  }
  for (const key of candidateKeys) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) continue;
      const spesaItems = (parsed as HomeArticleRecord[]).filter(
        (a) =>
          a &&
          a.room === SYSTEM_ROOM_GROCERY &&
          !isSpesaSystemDocId(a.id) &&
          Boolean(a.name)
      );
      const listDoc = (parsed as HomeArticleRecord[]).find(
        (a) => a && a.id === GROCERY_SHOPPING_LIST_DOC_ID
      );
      let shoppingList: GroceryShoppingListCloudState | null = null;
      if (listDoc) {
        shoppingList = parseGroceryShoppingListDoc(listDoc as unknown as DocumentData);
      }
      const meatFishDoc = (parsed as HomeArticleRecord[]).find(
        (a) => a && a.id === GROCERY_MEAT_FISH_DOC_ID
      );
      let meatFishState: GroceryMeatFishState | null = null;
      if (meatFishDoc) {
        meatFishState = parseGroceryMeatFishDoc(meatFishDoc as unknown as DocumentData);
      }
      if (spesaItems.length > 0 || shoppingList || meatFishState) {
        return { articles: spesaItems, shoppingList, meatFishState };
      }
    } catch {
      // ignore malformed cache entry
    }
  }
  return { articles: [], shoppingList: null, meatFishState: null };
}

function applySimulatedOpsToSpesaArticles(
  baseList: HomeArticleRecord[],
  ownerUid: string | null | undefined
): HomeArticleRecord[] {
  if (!ownerUid) return baseList;
  const spesaPath = `users/${ownerUid}/homeArticles`;
  const rawDocs: RawDocEntry[] = baseList.map((item) => ({
    id: item.id,
    data: { ...item },
  }));
  const merged = mergeSimulatedOpsIntoRawDocs(spesaPath, rawDocs, { registerBase: false });
  return mapRawHomeArticles(merged).filter(
    (a) =>
      a.room === SYSTEM_ROOM_GROCERY &&
      !isSpesaSystemDocId(a.id) &&
      Boolean(a.name)
  );
}

function applySimulatedOpsToSpesaShoppingList(
  baseState: GroceryShoppingListCloudState | null,
  ownerUid: string | null | undefined
): GroceryShoppingListCloudState | null {
  if (!ownerUid) return baseState;
  const spesaPath = `users/${ownerUid}/homeArticles`;
  const rawDocs: RawDocEntry[] = baseState
    ? [
        {
          id: GROCERY_SHOPPING_LIST_DOC_ID,
          data: buildGroceryShoppingListFirestorePayload(ownerUid, baseState, baseState.updatedAt),
        },
      ]
    : [];
  const merged = mergeSimulatedOpsIntoRawDocs(spesaPath, rawDocs, { registerBase: false });
  const docEntry = merged.find((d) => d.id === GROCERY_SHOPPING_LIST_DOC_ID);
  return docEntry ? parseGroceryShoppingListDoc(docEntry.data) : null;
}

function applySimulatedOpsToMeatFishState(
  baseState: GroceryMeatFishState | null,
  ownerUid: string | null | undefined
): GroceryMeatFishState | null {
  if (!ownerUid) return baseState;
  const spesaPath = `users/${ownerUid}/homeArticles`;
  const rawDocs: RawDocEntry[] = baseState
    ? [
        {
          id: GROCERY_MEAT_FISH_DOC_ID,
          data: buildGroceryMeatFishFirestorePayload(ownerUid, baseState, baseState.updatedAt),
        },
      ]
    : [];
  const merged = mergeSimulatedOpsIntoRawDocs(spesaPath, rawDocs, { registerBase: false });
  const docEntry = merged.find((d) => d.id === GROCERY_MEAT_FISH_DOC_ID);
  return docEntry ? parseGroceryMeatFishDoc(docEntry.data) : null;
}

const DEFAULT_SPESA_PARTNER_EMAILS = new Set([
  'mauminieri@gmail.com',
  'dellangeloroberta@gmail.com'
]);
const PRIMARY_OWNER_EMAIL = 'mauminieri@gmail.com';
const HOUSEHOLD_OWNER_EMAILS = new Set([
  PRIMARY_OWNER_EMAIL,
  'dellangeloroberta@gmail.com',
]);

interface RawDocEntry {
  id: string;
  data: DocumentData;
}

function mapRawReadings(docs: RawDocEntry[], ownerUid: string): EnergyReading[] {
  const currentTodayIso = getLocalTodayIso();
  return docs
    .map((d) => {
      const data = d.data;
      return {
        id: d.id,
        ownerId: String(data.ownerId || ownerUid),
        date: String(data.date || ''),
        f1Kwh: Number(data.f1Kwh || 0),
        f2Kwh: Number(data.f2Kwh || 0),
        f3Kwh: Number(data.f3Kwh || 0),
        totalKwh: Number(data.totalKwh || 0),
        peakKw: Number(data.peakKw || 0),
        estimatedCostEur: Number(data.estimatedCostEur || 0),
        source: (data.source as ReadingSource) || 'e-distribuzione-api',
        notes: data.notes ? String(data.notes) : undefined,
      };
    })
    .filter((r) => Boolean(r.date) && r.date <= currentTodayIso);
}

function mapRawHomeConfig(docs: RawDocEntry[], ownerUid: string): HomeSystemConfig {
  const mainDoc = docs.find((d) => d.id === 'main');
  if (!mainDoc) {
    return { ownerId: ownerUid, ...DEFAULT_HOME_CONFIG };
  }
  const data = mainDoc.data;
  return {
    ownerId: ownerUid,
    aristonMode: data.aristonMode || DEFAULT_HOME_CONFIG.aristonMode,
    aristonProfile: data.aristonProfile || DEFAULT_HOME_CONFIG.aristonProfile,
    floorFlowTemp: Number(data.floorFlowTemp ?? DEFAULT_HOME_CONFIG.floorFlowTemp),
    dhwTargetTemp: Number(data.dhwTargetTemp ?? DEFAULT_HOME_CONFIG.dhwTargetTemp),
    zoneLivingTarget: Number(data.zoneLivingTarget ?? DEFAULT_HOME_CONFIG.zoneLivingTarget),
    zoneBedroomTarget: Number(data.zoneBedroomTarget ?? DEFAULT_HOME_CONFIG.zoneBedroomTarget),
    neasmartPower: Boolean(data.neasmartPower ?? DEFAULT_HOME_CONFIG.neasmartPower),
    neasmartTargetHumidity: Number(
      data.neasmartTargetHumidity ?? DEFAULT_HOME_CONFIG.neasmartTargetHumidity
    ),
    neasmartFanSpeed: data.neasmartFanSpeed || DEFAULT_HOME_CONFIG.neasmartFanSpeed,
    dewPointProtection: Boolean(
      data.dewPointProtection ?? DEFAULT_HOME_CONFIG.dewPointProtection
    ),
    tariffEurPerKwh: Number(data.tariffEurPerKwh ?? DEFAULT_HOME_CONFIG.tariffEurPerKwh),
    podCode: String(data.podCode || DEFAULT_HOME_CONFIG.podCode),
  };
}

function parseRawRoomTempMap(raw: unknown): ClimateRoomTempMap | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Record<string, unknown>;
  const validIds: RoomId[] = [
    'salone',
    'roberta',
    'bagno1',
    'matrimoniale',
    'bagno2',
    'maurizio',
  ];
  const out: ClimateRoomTempMap = {};
  let hasAny = false;
  for (const id of validIds) {
    const val = src[id];
    if (typeof val === 'number' && Number.isFinite(val) && val >= 14 && val <= 30) {
      out[id] = Math.round(val * 2) / 2;
      hasAny = true;
    }
  }
  return hasAny ? out : undefined;
}

function mapRawClimateLogs(docs: RawDocEntry[], ownerUid: string): ClimateSession[] {
  const byId = new Map<string, ClimateSession>();
  for (const d of docs) {
    if (!d.data?.date) continue;
    const data = d.data;
    const rawKind = data.scheduleKind;
    const scheduleKind: ClimateScheduleKind | undefined =
      rawKind === 'presenza_assenza' || rawKind === 'legacy' ? rawKind : undefined;
    byId.set(d.id, {
      id: d.id,
      ownerId: String(data.ownerId || ownerUid),
      date: String(data.date || ''),
      mode: (data.mode as ClimateMode) || 'riscaldamento',
      scheduleKind,
      startTime: String(data.startTime || '09:00'),
      endTime: String(data.endTime || '20:00'),
      timeSlots: Array.isArray(data.timeSlots)
        ? data.timeSlots.map((s) => String(s))
        : undefined,
      vmcMax: typeof data.vmcMax === 'boolean' ? data.vmcMax : undefined,
      targetTemp: typeof data.targetTemp === 'number' ? data.targetTemp : 21,
      presenceRoomTemps: parseRawRoomTempMap(data.presenceRoomTemps),
      absenceRoomTemps: parseRawRoomTempMap(data.absenceRoomTemps),
      rooms: Array.isArray(data.rooms) ? (data.rooms as RoomId[]) : [],
      notes: data.notes ? String(data.notes) : undefined,
    });
  }
  return Array.from(byId.values());
}

function mapRawElectricityBills(docs: RawDocEntry[]): BillRecord[] {
  return docs.map((d) => {
    const data = d.data;
    return {
      invoiceNumber: String(data.invoiceNumber || ''),
      issueDate: String(data.issueDate || ''),
      sortKey: String(data.sortKey || ''),
      year: Number(data.year || 2025),
      period: String(data.period || ''),
      supplier: String(data.supplier || ''),
      offerName: String(data.offerName || ''),
      kwh: Number(data.kwh || 0),
      punText: String(data.punText || ''),
      variableCostPerKwh: Number(data.variableCostPerKwh || 0),
      canoneTv: Number(data.canoneTv || 0),
      electricityOnly: Number(data.electricityOnly || 0),
      totalPaid: Number(data.totalPaid || 0),
      note: data.note ? String(data.note) : undefined,
      pdfFileKey: data.pdfFileKey ? String(data.pdfFileKey) : undefined,
    };
  });
}

function mapRawWaterBills(docs: RawDocEntry[]): WaterBillRecord[] {
  return docs.map((d) => {
    const data = d.data;
    return {
      id: d.id,
      invoiceNumber: String(data.invoiceNumber || ''),
      issueDate: String(data.issueDate || ''),
      year: Number(data.year || 2025),
      period: String(data.period || ''),
      cubicMeters: Number(data.cubicMeters || 0),
      fixedCostEur: Number(data.fixedCostEur || 0),
      totalPaid: Number(data.totalPaid || 0),
      note: data.note ? String(data.note) : undefined,
      pdfFileKey: data.pdfFileKey ? String(data.pdfFileKey) : undefined,
    };
  });
}

function mapRawTariBills(docs: RawDocEntry[]): TariBillRecord[] {
  return docs.map((d) => {
    const data = d.data;
    return {
      id: d.id,
      noticeNumber: String(data.noticeNumber || ''),
      issueDate: String(data.issueDate || ''),
      dueDate: String(data.dueDate || ''),
      year: Number(data.year || new Date().getFullYear()),
      period: String(data.period || ''),
      supplier: String(data.supplier || 'AcegasApsAmga / TARI'),
      totalPaid: Number(data.totalPaid || 0),
      paid: Boolean(data.paid),
      source: data.source === 'gmail-pdf' ? 'gmail-pdf' : 'manuale',
      note: data.note ? String(data.note) : undefined,
      pdfFileKey: data.pdfFileKey ? String(data.pdfFileKey) : undefined,
    };
  });
}

function mapRawGsePayments(docs: RawDocEntry[]): GsePaymentRecord[] {
  return docs.map((d) => {
    const data = d.data;
    return {
      id: d.id,
      paymentDate: String(data.paymentDate || ''),
      year: Number(data.year || new Date().getFullYear()),
      paymentType: (data.paymentType as GsePaymentType) || 'acconto',
      period: String(data.period || ''),
      amountEur: Number(data.amountEur || 0),
      kwhInjected:
        typeof data.kwhInjected === 'number' ? Number(data.kwhInjected) : undefined,
      reference: data.reference ? String(data.reference) : undefined,
      note: data.note ? String(data.note) : undefined,
      attachmentFileKey: data.attachmentFileKey
        ? String(data.attachmentFileKey)
        : undefined,
    };
  });
}

function mapRawHomeArticles(docs: RawDocEntry[]): HomeArticleRecord[] {
  return docs
    .filter(
      (d) =>
        !isSpesaSystemDocId(d.id) &&
        d.id !== VINTED_CSV_SEED_MARKER_ID &&
        d.id !== APP_SETTINGS_DOC_ID &&
        Boolean(d.data?.name)
    )
    .map((d) => {
      const data = d.data;
      return {
        id: d.id,
        name: String(data.name || ''),
        brand: String(data.brand || ''),
        model: String(data.model || ''),
        category: (data.category as HomeArticleCategory) || 'altro',
        room: String(data.room || 'Casa'),
        purchaseDate: data.purchaseDate ? String(data.purchaseDate) : undefined,
        purchasePriceEur:
          typeof data.purchasePriceEur === 'number'
            ? Number(data.purchasePriceEur)
            : undefined,
        warrantyEnd: data.warrantyEnd ? String(data.warrantyEnd) : undefined,
        familyWarranty: Boolean(data.familyWarranty),
        serialNumber: data.serialNumber ? String(data.serialNumber) : undefined,
        specs: data.specs ? String(data.specs) : undefined,
        notes: data.notes ? String(data.notes) : undefined,
        manualFileKey: data.manualFileKey ? String(data.manualFileKey) : undefined,
        manualFileName: data.manualFileName ? String(data.manualFileName) : undefined,
        manualExtractText: data.manualExtractText
          ? String(data.manualExtractText)
          : undefined,
      };
    });
}

function mapRawVmcDays(docs: RawDocEntry[], ownerUid: string): VmcDayRecord[] {
  return docs
    .filter((d) => Boolean(d.data?.date))
    .map((d) => {
      const data = d.data;
      return {
        id: d.id,
        ownerId: String(data.ownerId || ownerUid),
        date: String(data.date || ''),
        enabled: Boolean(data.enabled),
        note: data.note ? String(data.note) : undefined,
      };
    });
}

function mapRawProductResearches(
  docs: RawDocEntry[],
  ownerUid: string
): ProductResearchRecord[] {
  return docs
    .filter((d) => Boolean(d.data?.url) && Boolean(d.data?.title))
    .map((d) => {
      const data = d.data;
      const createdTs = data.createdAt as { toMillis?: () => number } | undefined;
      const urlStr = String(data.url || '');
      const titleStr = String(data.title || '');
      const normalizedStatus = normalizeResearchStatus(data.status);
      return {
        id: d.id,
        ownerId: String(data.ownerId || ownerUid),
        url: urlStr,
        title: titleStr,
        store: String(data.store || ''),
        category: (data.category as ProductResearchCategory) || 'altro',
        status: normalizedStatus,
        room: resolveResearchRoomWithFallback(
          d.id,
          urlStr,
          data.room ? String(data.room) : undefined,
          titleStr
        ),
        priceEur: typeof data.priceEur === 'number' ? Number(data.priceEur) : undefined,
        paidPriceEur:
          normalizedStatus === 'acquistato' && typeof data.paidPriceEur === 'number'
            ? Number(data.paidPriceEur)
            : undefined,
        imageUrl: data.imageUrl ? String(data.imageUrl) : undefined,
        brand: data.brand ? String(data.brand) : undefined,
        color: data.color ? String(data.color) : undefined,
        availableColors: Array.isArray(data.availableColors)
          ? data.availableColors.map((c) => String(c).trim()).filter(Boolean).slice(0, 24)
          : undefined,
        colorImages: sanitizeColorImagesMap(data.colorImages),
        size: data.size ? String(data.size) : undefined,
        availableSizes: Array.isArray(data.availableSizes)
          ? data.availableSizes.map((s) => String(s).trim()).filter(Boolean).slice(0, 24)
          : undefined,
        model: data.model ? String(data.model) : undefined,
        specs: data.specs ? String(data.specs) : undefined,
        notes: data.notes ? String(data.notes) : undefined,
        components: sanitizeProductComponents(data.components),
        desiredComponents: sanitizeProductComponents(data.desiredComponents),
        peripherals: sanitizeProductPeripherals(data.peripherals),
        parentProductId: sanitizeParentProductId(data.parentProductId),
        ...(typeof data.familyWarranty === 'boolean'
          ? { familyWarranty: data.familyWarranty }
          : {}),
        createdAtMs:
          typeof createdTs?.toMillis === 'function'
            ? createdTs.toMillis()
            : typeof data.createdAtMs === 'number'
              ? data.createdAtMs
              : 0,
      };
    });
}

export default function App() {
  const { settings: appSettings, updateSettings: updateAppSettings } = useAppSettings();
  const [writeStats, setWriteStats] = useState<FirestoreWriteStats>({
    writesDisabled: appSettings.firestoreWritesDisabled,
    writesSavedCount: 0,
    writesExecutedCount: 0,
    lastActionLabel: null,
    lastActionAt: null,
  });
  const [simulatedOps, setSimulatedOps] = useState<SimulatedFirestoreOp[]>([]);
  const [flushState, setFlushState] = useState<SimulatedFlushState>({
    flushing: false,
    lastResult: null,
  });
  const [showSimulatedQueuePanel, setShowSimulatedQueuePanel] = useState(false);
  const [pendingDbActionModal, setPendingDbActionModal] = useState<'reenable' | null>(null);
  const simulatedBatchPlan = useMemo(
    () => getSimulatedBatchPlan(simulatedOps),
    [simulatedOps]
  );
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [firestoreQuotaExceeded, setFirestoreQuotaExceeded] = useState(() =>
    isFirestoreQuotaExceededActive()
  );
  const [quotaBannerDismissed, setQuotaBannerDismissed] = useState<boolean>(() =>
    readDismissedBannerFlag(QUOTA_BANNER_DISMISSED_KEY)
  );
  const showQuotaBanner = firestoreQuotaExceeded && !quotaBannerDismissed;
  const [activeNav, setActiveNav] = useState<NavSection>(() => resolveInitialNavSection());
  const activeNavRef = useRef<NavSection>(activeNav);
  activeNavRef.current = activeNav;
  const [mappaMounted, setMappaMounted] = useState<boolean>(() => activeNav === 'mappa');
  useEffect(() => {
    if (activeNav === 'mappa') {
      setMappaMounted(true);
      return;
    }
    if (mappaMounted || activeNav !== 'ricerche') return;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(() => setMappaMounted(true), { timeout: 2200 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => setMappaMounted(true), 1400);
    return () => window.clearTimeout(timer);
  }, [activeNav, mappaMounted]);
  const initialHashPresentRef = useRef<boolean>(
    typeof window !== 'undefined' && Boolean(window.location.hash.replace(/^#\/?/, '').trim())
  );
  const hasUserNavigatedRef = useRef<boolean>(false);
  const initialCloudNavAppliedRef = useRef<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [localAvatarOverride, setLocalAvatarOverride] = useState<
    { email: string; url: string | null } | null
  >(null);

  useEffect(() => {
    return subscribeFirestoreQuotaExceeded((active) => {
      setFirestoreQuotaExceeded(active);
    });
  }, []);

  useEffect(() => {
    return subscribeFirestoreWriteStats(setWriteStats);
  }, []);

  useEffect(() => {
    return subscribeSimulatedDocsCommitted((committedOps) => {
      const raw = rawSnapshotsRef.current;
      const uid = raw.uid;
      if (uid) {
        if (raw.energyReadings) {
          const res = applyBatchOpsToRawDocs(
            `users/${uid}/energyReadings`,
            raw.energyReadings,
            committedOps
          );
          if (res.changed) {
            raw.energyReadings = res.docs;
            try {
              const serialized = JSON.stringify(mapRawReadings(res.docs, uid));
              localStorage.setItem(`myhome_readings_cache_${uid}`, serialized);
              localStorage.setItem('myhome_readings_cache_last', serialized);
            } catch {
              // ignore storage quota
            }
          }
        }
        if (raw.homeConfig) {
          const res = applyBatchOpsToRawDocs(
            `users/${uid}/homeConfig`,
            raw.homeConfig,
            committedOps
          );
          if (res.changed) {
            raw.homeConfig = res.docs;
            try {
              localStorage.setItem(
                `myhome_config_cache_${uid}`,
                JSON.stringify(mapRawHomeConfig(res.docs, uid))
              );
            } catch {
              // ignore
            }
          }
        }
        if (raw.climateLogs) {
          const res = applyBatchOpsToRawDocs(
            `users/${uid}/climateLogs`,
            raw.climateLogs,
            committedOps
          );
          if (res.changed) {
            raw.climateLogs = res.docs;
            try {
              localStorage.setItem(
                `myhome_climate_cache_${uid}`,
                JSON.stringify(mapRawClimateLogs(res.docs, uid))
              );
            } catch {
              // ignore
            }
          }
        }
        if (raw.electricityBills) {
          const res = applyBatchOpsToRawDocs(
            `users/${uid}/electricityBills`,
            raw.electricityBills,
            committedOps
          );
          if (res.changed) {
            raw.electricityBills = res.docs;
            try {
              localStorage.setItem(
                `myhome_elec_bills_cache_${uid}`,
                JSON.stringify(mapRawElectricityBills(res.docs))
              );
            } catch {
              // ignore
            }
          }
        }
        if (raw.waterBills) {
          const res = applyBatchOpsToRawDocs(
            `users/${uid}/waterBills`,
            raw.waterBills,
            committedOps
          );
          if (res.changed) {
            raw.waterBills = res.docs;
            try {
              localStorage.setItem(
                `myhome_water_bills_cache_${uid}`,
                JSON.stringify(mapRawWaterBills(res.docs))
              );
            } catch {
              // ignore
            }
          }
        }
        if (raw.tariBills) {
          const res = applyBatchOpsToRawDocs(
            `users/${uid}/tariBills`,
            raw.tariBills,
            committedOps
          );
          if (res.changed) {
            raw.tariBills = res.docs;
            try {
              localStorage.setItem(
                `myhome_tari_bills_cache_${uid}`,
                JSON.stringify(mapRawTariBills(res.docs))
              );
            } catch {
              // ignore
            }
          }
        }
        if (raw.gsePayments) {
          const res = applyBatchOpsToRawDocs(
            `users/${uid}/gsePayments`,
            raw.gsePayments,
            committedOps
          );
          if (res.changed) {
            raw.gsePayments = res.docs;
            try {
              localStorage.setItem(
                `myhome_gse_payments_cache_${uid}`,
                JSON.stringify(mapRawGsePayments(res.docs))
              );
            } catch {
              // ignore
            }
          }
        }
        if (raw.homeArticles) {
          const res = applyBatchOpsToRawDocs(
            `users/${uid}/homeArticles`,
            raw.homeArticles,
            committedOps
          );
          if (res.changed) {
            raw.homeArticles = res.docs;
            const nextList = mapRawHomeArticles(res.docs);
            latestHomeArticlesRef.current = nextList;
            syncVaultE2eeContextFromArticles(uid, nextList);
            try {
              localStorage.setItem(`myhome_articles_cache_${uid}`, JSON.stringify(nextList));
            } catch {
              // ignore
            }
          }
        }
        if (raw.vmcDays) {
          const res = applyBatchOpsToRawDocs(
            `users/${uid}/vmcDays`,
            raw.vmcDays,
            committedOps
          );
          if (res.changed) {
            raw.vmcDays = res.docs;
            try {
              localStorage.setItem(
                `myhome_vmc_cache_${uid}`,
                JSON.stringify(mapRawVmcDays(res.docs, uid))
              );
            } catch {
              // ignore
            }
          }
        }
        if (raw.productResearches) {
          const res = applyBatchOpsToRawDocs(
            `users/${uid}/productResearches`,
            raw.productResearches,
            committedOps
          );
          if (res.changed) {
            raw.productResearches = res.docs;
            try {
              localStorage.setItem(
                `myhome_ricerche_cache_${uid}`,
                JSON.stringify(mapRawProductResearches(res.docs, uid))
              );
            } catch {
              // ignore
            }
          }
        }
      }

      const rawSpesaOwnerUid = raw.spesaOwnerUid;
      if (raw.spesaArticles && rawSpesaOwnerUid) {
        const res = applyBatchOpsToRawDocs(
          `users/${rawSpesaOwnerUid}/homeArticles`,
          raw.spesaArticles,
          committedOps,
          (docId, subOp, existingDoc) => {
            if (existingDoc) return true;
            if (subOp.op === 'delete') return true;
            if (
              docId === GROCERY_SHOPPING_LIST_DOC_ID ||
              docId === GROCERY_MEAT_FISH_DOC_ID
            ) {
              return true;
            }
            return subOp.data?.room === SYSTEM_ROOM_GROCERY;
          }
        );
        if (res.changed) {
          const filteredRawSpesa = res.docs.filter(
            (d) =>
              d.id === GROCERY_SHOPPING_LIST_DOC_ID ||
              d.id === GROCERY_MEAT_FISH_DOC_ID ||
              d.data?.room === SYSTEM_ROOM_GROCERY
          );
          raw.spesaArticles = filteredRawSpesa;
          const listStateDoc = filteredRawSpesa.find((d) => d.id === GROCERY_SHOPPING_LIST_DOC_ID);
          if (listStateDoc) {
            writeCachedCloudShoppingListState(parseGroceryShoppingListDoc(listStateDoc.data));
          }
          const meatFishDoc = filteredRawSpesa.find((d) => d.id === GROCERY_MEAT_FISH_DOC_ID);
          if (meatFishDoc) {
            writeCachedMeatFishState(parseGroceryMeatFishDoc(meatFishDoc.data));
          }
          const nextSpesaList = mapRawHomeArticles(filteredRawSpesa).filter(
            (a) =>
              a.room === SYSTEM_ROOM_GROCERY &&
              !isSpesaSystemDocId(a.id) &&
              Boolean(a.name)
          );
          writeCachedSpesaArticles(nextSpesaList);
        }
      }
    });
  }, []);

  useEffect(() => {
    return subscribeSimulatedFirestoreOps((ops) => {
      setSimulatedOps(ops);
      if (ops.length === 0) {
        setShowSimulatedQueuePanel(false);
      }
    });
  }, []);

  useEffect(() => {
    return subscribeSimulatedFlushState(setFlushState);
  }, []);

  const quotaPendingOpsCount = useMemo(
    () => simulatedOps.filter((op) => op.queuedReason === 'quota_exceeded').length,
    [simulatedOps]
  );

  const [sidebarMoreOpen, setSidebarMoreOpen] = useState<boolean>(() =>
    SIDEBAR_MORE_IDS.has(activeNav)
  );
  const [settingsFocusRequest, setSettingsFocusRequest] = useState<{
    section: 'start_page';
    nonce: number;
  } | null>(null);
  const [mapFocusFurnitureRequest, setMapFocusFurnitureRequest] = useState<{
    furnitureId: string;
    nonce: number;
  } | null>(null);
  const [researchesFocusRequest, setResearchesFocusRequest] = useState<{
    researchId: string;
    nonce: number;
  } | null>(null);
  const [remindersFocusRequest, setRemindersFocusRequest] = useState<{
    reminderId: string;
    nonce: number;
  } | null>(null);

  const navigateToSection = useCallback(
    (section: NavSection, options?: { skipScrollTop?: boolean }) => {
      hasUserNavigatedRef.current = true;
      setActiveNav(section);
      if (section !== 'impostazioni') {
        setSettingsFocusRequest(null);
      }
      if (section !== 'promemoria') {
        setRemindersFocusRequest(null);
      }
      if (SIDEBAR_MORE_IDS.has(section)) {
        setSidebarMoreOpen(true);
      }
      try {
        window.localStorage.setItem(ACTIVE_NAV_STORAGE_KEY, section);
      } catch {
        // ignore storage errors
      }
      if (typeof window !== 'undefined') {
        if (window.location.hash !== `#${section}`) {
          window.location.hash = `#${section}`;
        }
        if (!options?.skipScrollTop) {
          window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
        }
      }
    },
    []
  );

  useEffect(() => {
    const syncFromHash = () => {
      const rawHash = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase() as NavSection;
      if (VALID_NAV_SECTIONS.has(rawHash)) {
        hasUserNavigatedRef.current = true;
        setActiveNav(rawHash);
        try {
          window.localStorage.setItem(ACTIVE_NAV_STORAGE_KEY, rawHash);
        } catch {
          // ignore
        }
      }
    };
    if (!window.location.hash) {
      try {
        window.history.replaceState(null, '', `#${activeNav}`);
      } catch {
        // ignore
      }
    }
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  const [selectedYear, setSelectedYear] = useState<number>(CURRENT_YEAR);

  const [firestoreReadings, setFirestoreReadings] = useState<EnergyReading[]>([]);
  const [climateLogs, setClimateLogs] = useState<ClimateSession[]>([]);
  const [vmcDays, setVmcDays] = useState<VmcDayRecord[]>([]);
  const [productResearches, setProductResearches] = useState<ProductResearchRecord[]>([]);
  const [publicOwnerUid, setPublicOwnerUid] = useState<string | null>(() =>
    readCachedPublicOwnerUid()
  );
  const [ownerMetaLoaded, setOwnerMetaLoaded] = useState(false);
  const [cachedSpesaEditorHint, setCachedSpesaEditorHint] = useState<boolean>(() =>
    readCachedSpesaEditorHint()
  );
  const [liveCloudAutopilot, setLiveCloudAutopilot] =
    useState<ClimateAutopilotConfig | null>(null);
  const [liveCloudAutopilotLoaded, setLiveCloudAutopilotLoaded] = useState(false);
  const [liveCloudAutopilotServerSynced, setLiveCloudAutopilotServerSynced] = useState(false);
  const [publicMappaArticle, setPublicMappaArticle] =
    useState<HomeArticleRecord | null>(null);
  const [publicMappaLoaded, setPublicMappaLoaded] = useState(false);
  const [electricityBills, setElectricityBills] = useState<BillRecord[]>([]);
  const [waterBills, setWaterBills] = useState<WaterBillRecord[]>([]);
  const [tariBills, setTariBills] = useState<TariBillRecord[]>([]);
  const [gsePayments, setGsePayments] = useState<GsePaymentRecord[]>([]);
  const [homeArticles, setHomeArticles] = useState<HomeArticleRecord[]>([]);
  const latestHomeArticlesRef = useRef<HomeArticleRecord[]>([]);
  latestHomeArticlesRef.current = homeArticles;
  const [spesaArticles, setSpesaArticles] = useState<HomeArticleRecord[]>(() => {
    const ownerHint = readCachedPublicOwnerUid();
    const cached = readCachedSpesaArticles();
    const initialList =
      cached.length > 0 ? cached : readSpesaFallbackFromArticlesCache(ownerHint).articles;
    return applySimulatedOpsToSpesaArticles(initialList, ownerHint);
  });
  const latestSpesaArticlesRef = useRef<HomeArticleRecord[]>(spesaArticles);
  latestSpesaArticlesRef.current = spesaArticles;
  const [spesaArticlesLoaded, setSpesaArticlesLoaded] = useState<boolean>(
    () =>
      readCachedSpesaArticles().length > 0 ||
      readSpesaFallbackFromArticlesCache(readCachedPublicOwnerUid()).articles.length > 0
  );
  const [spesaServerSynced, setSpesaServerSynced] = useState(false);
  const [cloudShoppingListState, setCloudShoppingListState] =
    useState<GroceryShoppingListCloudState | null>(() => {
      const ownerHint = readCachedPublicOwnerUid();
      const cached =
        readCachedCloudShoppingListState() ??
        readSpesaFallbackFromArticlesCache(ownerHint).shoppingList;
      return applySimulatedOpsToSpesaShoppingList(cached, ownerHint);
    });
  const [meatFishState, setMeatFishState] = useState<GroceryMeatFishState | null>(() => {
    const ownerHint = readCachedPublicOwnerUid();
    const cached =
      readCachedMeatFishState() ??
      readSpesaFallbackFromArticlesCache(ownerHint).meatFishState;
    return applySimulatedOpsToMeatFishState(cached, ownerHint);
  });
  const [spesaPartnerEmails, setSpesaPartnerEmails] = useState<string[]>([]);
  const [spesaPushSubscriptions, setSpesaPushSubscriptions] = useState<
    SpesaPushSubscriptionRecord[]
  >([]);
  const spesaPushSubscriptionsRef = useRef<SpesaPushSubscriptionRecord[]>([]);
  spesaPushSubscriptionsRef.current = spesaPushSubscriptions;
  const [spesaPushLoaded, setSpesaPushLoaded] = useState(false);
  const [spesaPushSyncTick, setSpesaPushSyncTick] = useState(0);
  const lastBackendWarmupAtRef = useRef(0);
  const spesaDeviceId = useMemo(() => getOrCreateSpesaDeviceId(), []);
  const pendingSpesaPushRef = useRef<{
    events: SpesaCloudEvent[];
    includeSelf: boolean;
    startedAt: number;
  } | null>(null);
  const pendingSpesaPushTimerRef = useRef<number | null>(null);
  const lastSpesaPushTagRef = useRef<{ tag: string; sentAt: number } | null>(null);
  const flushPendingSpesaPushRef = useRef<() => Promise<void>>(async () => {});
  const [spesaActorName, setSpesaActorName] = useState<string>(() =>
    getSavedSpesaActorName(null)
  );
  const [userSpesaPrefs, setUserSpesaPrefs] = useState<SpesaUserPrefsRecord | null>(null);
  const userSpesaPrefsDocId = useMemo(
    () => (user?.email ? getSpesaUserPrefsDocId(user.email) : null),
    [user?.email]
  );
  const [homeArticlesLoaded, setHomeArticlesLoaded] = useState(false);
  const [homeArticlesServerSynced, setHomeArticlesServerSynced] = useState(false);
  const [climateLogsServerSynced, setClimateLogsServerSynced] = useState(false);
  const [readingsLoading, setReadingsLoading] = useState(true);
  const [firestoreFallbackNotice, setFirestoreFallbackNotice] = useState<string | null>(null);
  const [fallbackBannerDismissed, setFallbackBannerDismissed] = useState<boolean>(() =>
    readDismissedBannerFlag(FALLBACK_BANNER_DISMISSED_KEY)
  );
  const showFallbackBanner = Boolean(firestoreFallbackNotice) && !fallbackBannerDismissed;
  const [migratingDb, setMigratingDb] = useState(false);
  const [migrationProgress, setMigrationProgress] = useState<string | null>(null);
  const [migrationDismissed, setMigrationDismissed] = useState(false);
  const clearingBillArchiveRef = useRef(false);
  const carPolicySeededRef = useRef(false);
  const vintedCsvSeededRef = useRef(false);
  const pasticciSeededRef = useRef(false);
  const [localDeletedPasticciSeeds, setLocalDeletedPasticciSeeds] = useState<Set<string>>(() =>
    readLocalDeletedPasticciSeedIds()
  );
  const workWelfareSeededRef = useRef(false);
  const [localDeletedWelfareSeeds, setLocalDeletedWelfareSeeds] = useState<Set<string>>(() =>
    readLocalDeletedWorkWelfareSeedIds()
  );
  const ownerCheckedUidRef = useRef<string | null>(null);
  const autoReminderEmailAttemptedDateRef = useRef<string | null>(null);
  const skippedTrashIdsRef = useRef<Set<string>>(new Set());
  const gmailSyncInFlightRef = useRef(false);
  const autopilotSyncInFlightRef = useRef(false);
  const lastAutopilotSyncKeyRef = useRef<string | null>(null);
  const lastSyncedButcherReminderKeyRef = useRef<string | null>(null);
  const butcherSyncInFlightRef = useRef(false);
  const rawSnapshotsRef = useRef<{
    uid: string | null;
    spesaOwnerUid: string | null;
    energyReadings: RawDocEntry[] | null;
    homeConfig: RawDocEntry[] | null;
    climateLogs: RawDocEntry[] | null;
    electricityBills: RawDocEntry[] | null;
    waterBills: RawDocEntry[] | null;
    tariBills: RawDocEntry[] | null;
    gsePayments: RawDocEntry[] | null;
    homeArticles: RawDocEntry[] | null;
    spesaArticles: RawDocEntry[] | null;
    vmcDays: RawDocEntry[] | null;
    productResearches: RawDocEntry[] | null;
  }>({
    uid: null,
    spesaOwnerUid: null,
    energyReadings: null,
    homeConfig: null,
    climateLogs: null,
    electricityBills: null,
    waterBills: null,
    tariBills: null,
    gsePayments: null,
    homeArticles: null,
    spesaArticles: null,
    vmcDays: null,
    productResearches: null,
  });
  const [todayIso, setTodayIso] = useState<string>(() => getLocalTodayIso());
  const [gmailToken, setGmailToken] = useState<string | null>(() => getGmailAccessToken());
  const [gmailSyncing, setGmailSyncing] = useState(false);
  const [sendingReminderEmail, setSendingReminderEmail] = useState(false);
  const [gmailNotice, setGmailNotice] = useState<{
    tone: 'ok' | 'info' | 'warn';
    text: string;
  } | null>(null);
  const [pendingTrashMessages, setPendingTrashMessages] = useState<GmailProcessedMessage[]>([]);
  const [trashingEmails, setTrashingEmails] = useState(false);
  const [homeConfig, setHomeConfig] = useState<HomeSystemConfig>({
    ownerId: '',
    ...DEFAULT_HOME_CONFIG,
  });

  const [isAppForeground, setIsAppForeground] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : !document.hidden
  );

  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    let hideTimer: number | null = null;

    const clearHideTimer = () => {
      if (hideTimer !== null) {
        window.clearTimeout(hideTimer);
        hideTimer = null;
      }
    };

    const syncVisibility = () => {
      if (document.hidden) {
        clearHideTimer();
        // Grace period so quick app switches or pull-down Notification Center keep sockets warm
        hideTimer = window.setTimeout(() => {
          hideTimer = null;
          if (document.hidden) {
            setIsAppForeground(false);
          }
        }, 12_000);
      } else {
        clearHideTimer();
        setIsAppForeground(true);
        const next = getLocalTodayIso();
        setTodayIso((prev) => (prev === next ? prev : next));
      }
    };

    const handleResume = () => {
      clearHideTimer();
      setIsAppForeground(true);
    };

    document.addEventListener('visibilitychange', syncVisibility);
    window.addEventListener('pageshow', handleResume);
    window.addEventListener('focus', handleResume);
    return () => {
      clearHideTimer();
      document.removeEventListener('visibilitychange', syncVisibility);
      window.removeEventListener('pageshow', handleResume);
      window.removeEventListener('focus', handleResume);
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      const next = getLocalTodayIso();
      setTodayIso((prev) => (prev === next ? prev : next));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const [pendingIosDownload, setPendingIosDownload] = useState<IosPendingDownloadDetail | null>(
    null
  );

  useEffect(() => {
    const handleIosPendingDownload = (event: Event) => {
      const detail = (event as CustomEvent<IosPendingDownloadDetail>).detail;
      if (detail?.file) {
        setPendingIosDownload(detail);
      }
    };
    window.addEventListener(IOS_PENDING_DOWNLOAD_EVENT, handleIosPendingDownload);
    return () => {
      window.removeEventListener(IOS_PENDING_DOWNLOAD_EVENT, handleIosPendingDownload);
    };
  }, []);

  useEffect(() => {
    prewarmIosHaptics();
    const handleSwMessage = (event: MessageEvent) => {
      if (!event.data || typeof event.data !== 'object') return;
      if (event.data.type === 'MYHOME_OPEN_SPESA') {
        navigateToSection('spesa');
      } else if (event.data.type === 'MYHOME_PUSH_SUBSCRIPTION_CHANGED') {
        setSpesaPushSyncTick((n) => n + 1);
      }
    };
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }
    const unsubscribe = subscribeAuthWithGmailCleanup((currentUser) => {
      const nextUid = currentUser?.uid ?? null;
      if (activeUidRef.current !== nextUid) {
        initialCloudNavAppliedRef.current = false;
        cloudSettingsSeededRef.current = null;
      }
      setAppSettingsAccountUid(nextUid);
      setUser(currentUser);
      setSpesaActorName(getSavedSpesaActorName(currentUser?.email || null));
      if (!currentUser) {
        setGmailToken(null);
        setPendingTrashMessages([]);
        lockVaultCrypto();
        clearVaultSessionMetadataCaches();
        syncVaultE2eeContextFromArticles(null, []);
      }
      setAuthReady(true);
      notifyVaultUpdated();
    });
    return () => {
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
      unsubscribe();
    };
  }, [navigateToSection]);

  const activeUid = user?.uid ?? null;
  const activeUidRef = useRef<string | null>(activeUid);
  activeUidRef.current = activeUid;
  const userEmailLower = (user?.email || '').trim().toLowerCase();
  const isPrimaryOwner = Boolean(user && userEmailLower === PRIMARY_OWNER_EMAIL);
  const isHouseholdEmail = Boolean(user && HOUSEHOLD_OWNER_EMAILS.has(userEmailLower));
  const dataOwnerUid = useMemo<string | null>(() => {
    if (!user) return null;
    if (isPrimaryOwner) return user.uid;
    if (isHouseholdEmail) {
      if (publicOwnerUid) return publicOwnerUid;
      return ownerMetaLoaded && !isFirestoreQuotaExceededActive() ? user.uid : null;
    }
    if (publicOwnerUid && user.uid === publicOwnerUid) return user.uid;
    return null;
  }, [user, isPrimaryOwner, isHouseholdEmail, ownerMetaLoaded, publicOwnerUid]);

  useEffect(() => {
    setVaultHouseOwnerUid(dataOwnerUid);
  }, [dataOwnerUid]);

  const isHouseOwner = Boolean(user && dataOwnerUid);
  const autopilotOwnerUid = useMemo<string | null>(() => {
    if (isPrimaryOwner && user) return user.uid;
    return publicOwnerUid || dataOwnerUid || null;
  }, [isPrimaryOwner, user, publicOwnerUid, dataOwnerUid]);
  const effectiveMappaArticles = useMemo<HomeArticleRecord[]>(() => {
    if (dataOwnerUid) return homeArticles;
    return publicMappaArticle ? [publicMappaArticle] : [];
  }, [dataOwnerUid, homeArticles, publicMappaArticle]);
  const effectiveMappaArticlesLoaded = Boolean(
    dataOwnerUid ? homeArticlesLoaded : publicMappaLoaded
  );
  const resolvedMappaModel = useMemo(() => {
    const fromCloud = parseMappaConfigFromArticles(effectiveMappaArticles);
    const cfg =
      fromCloud ??
      (effectiveMappaArticlesLoaded
        ? DEFAULT_MAPPA_CONFIG
        : (readLocalMappaConfig() ?? DEFAULT_MAPPA_CONFIG));
    return buildMappaModel(cfg);
  }, [effectiveMappaArticles, effectiveMappaArticlesLoaded]);
  const linkedFurnitureByResearchId = useMemo(() => {
    const map: Record<string, MappaLinkableTarget[]> = {};
    for (const furn of resolvedMappaModel.furniture) {
      if (!furn.linkedProductId) continue;
      if (!map[furn.linkedProductId]) map[furn.linkedProductId] = [];
      map[furn.linkedProductId].push(furn);
    }
    for (const wp of resolvedMappaModel.wallpapers) {
      if (!wp.linkedProductId) continue;
      if (!map[wp.linkedProductId]) map[wp.linkedProductId] = [];
      map[wp.linkedProductId].push(wp);
    }
    return map;
  }, [resolvedMappaModel]);
  const canEdit = isHouseOwner;
  const spesaOwnerUid = dataOwnerUid || publicOwnerUid;
  const canEditSpesa = Boolean(
    user &&
      spesaOwnerUid &&
      (isHouseOwner ||
        DEFAULT_SPESA_PARTNER_EMAILS.has(userEmailLower) ||
        spesaPartnerEmails.includes(userEmailLower))
  );
  const canFlushSimulatedOps = Boolean(
    user &&
      (canEdit ||
        (canEditSpesa &&
          simulatedOps.every(
            (op) =>
              op.section === 'Spesa' ||
              (op.path || '').includes(`/${APP_SETTINGS_DOC_ID}`)
          )))
  );

  useEffect(() => {
    if (!authReady) return;
    const nextHint = Boolean(user && canEditSpesa);
    setCachedSpesaEditorHint(nextHint);
    try {
      if (nextHint) {
        window.localStorage.setItem(SPESA_EDITOR_SESSION_HINT_KEY, '1');
      } else {
        window.localStorage.removeItem(SPESA_EDITOR_SESSION_HINT_KEY);
      }
    } catch {
      // ignore
    }
  }, [authReady, user, canEditSpesa]);

  // Automatically flush queued quota-fallback ops once Firestore quota resets (00:00 PT / 09:00 IT)
  useEffect(() => {
    if (!authReady || !user || !canFlushSimulatedOps || appSettings.firestoreWritesDisabled) {
      return;
    }

    const tryAutoFlush = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (shouldAutoFlushQuotaQueue()) {
        void flushSimulatedFirestoreOps({ silentQuotaProbe: true });
      }
    };

    tryAutoFlush();
    const timer = window.setInterval(tryAutoFlush, 60_000);
    window.addEventListener('focus', tryAutoFlush);
    window.addEventListener('online', tryAutoFlush);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', tryAutoFlush);
      window.removeEventListener('online', tryAutoFlush);
    };
  }, [authReady, user, canFlushSimulatedOps, appSettings.firestoreWritesDisabled, quotaPendingOpsCount]);

  const cloudSettingsSeededRef = useRef<string | null>(null);
  const [vaultRevision, setVaultRevision] = useState(0);
  const autoVaultInitAttemptedRef = useRef<string | null>(null);
  const [detectedBillPod, setDetectedBillPod] = useState<{
    invoiceNumber: string;
    podCode: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onVaultUpdated = () => setVaultRevision((n) => n + 1);
    window.addEventListener(VAULT_UPDATED_EVENT, onVaultUpdated);
    return () => window.removeEventListener(VAULT_UPDATED_EVENT, onVaultUpdated);
  }, []);

  const waterBillRepairInFlightRef = useRef(false);
  useEffect(() => {
    if (
      !authReady ||
      !user ||
      !dataOwnerUid ||
      !canEdit ||
      waterBills.length === 0 ||
      appSettings.firestoreWritesDisabled ||
      isFirestoreWritesDisabled() ||
      isFirestoreQuotaExceededActive()
    ) {
      return;
    }
    const forceMigration = !hasCompletedBillsCollectionReparse(dataOwnerUid, 'acqua');
    if (
      (!forceMigration && !waterBills.some(needsWaterBillPeriodRepair)) ||
      waterBillRepairInFlightRef.current
    ) {
      return;
    }
    waterBillRepairInFlightRef.current = true;
    void repairWaterBillsFromVault({
      bills: waterBills,
      onUpdateWaterBill: handleUpdateWaterBill,
      forceAll: forceMigration,
      ownerUid: dataOwnerUid,
    })
      .then((summary) => {
        if (forceMigration && (summary.inspectedCount > 0 || summary.skippedNoPdfCount === 0)) {
          markBillsCollectionReparseDone(dataOwnerUid, 'acqua');
        }
      })
      .finally(() => {
        waterBillRepairInFlightRef.current = false;
      });
  }, [authReady, user, dataOwnerUid, canEdit, waterBills, vaultRevision, appSettings.firestoreWritesDisabled]);

  const elecBillRepairInFlightRef = useRef(false);
  useEffect(() => {
    if (
      !authReady ||
      !user ||
      !dataOwnerUid ||
      !canEdit ||
      electricityBills.length === 0 ||
      appSettings.firestoreWritesDisabled ||
      isFirestoreWritesDisabled() ||
      isFirestoreQuotaExceededActive()
    ) {
      return;
    }
    const forceMigration = !hasCompletedBillsCollectionReparse(dataOwnerUid, 'luce');
    if (
      (!forceMigration && !electricityBills.some(needsElectricityBillRepair)) ||
      elecBillRepairInFlightRef.current
    ) {
      return;
    }
    elecBillRepairInFlightRef.current = true;
    void repairElectricityBillsFromVault({
      bills: electricityBills,
      onUpdateElectricityBill: handleUpdateElectricityBill,
      forceAll: forceMigration,
      ownerUid: dataOwnerUid,
    })
      .then((summary) => {
        if (forceMigration && (summary.inspectedCount > 0 || summary.skippedNoPdfCount === 0)) {
          markBillsCollectionReparseDone(dataOwnerUid, 'luce');
        }
      })
      .finally(() => {
        elecBillRepairInFlightRef.current = false;
      });
  }, [authReady, user, dataOwnerUid, canEdit, electricityBills, vaultRevision, appSettings.firestoreWritesDisabled]);

  const tariBillRepairInFlightRef = useRef(false);
  useEffect(() => {
    if (
      !authReady ||
      !user ||
      !dataOwnerUid ||
      !canEdit ||
      tariBills.length === 0 ||
      appSettings.firestoreWritesDisabled ||
      isFirestoreWritesDisabled() ||
      isFirestoreQuotaExceededActive()
    ) {
      return;
    }
    const forceMigration = !hasCompletedBillsCollectionReparse(dataOwnerUid, 'tari');
    if (
      (!forceMigration && !tariBills.some(needsTariBillRepair)) ||
      tariBillRepairInFlightRef.current
    ) {
      return;
    }
    tariBillRepairInFlightRef.current = true;
    void repairTariBillsFromVault({
      bills: tariBills,
      onUpdateTariBill: handleUpdateTariBill,
      forceAll: forceMigration,
      ownerUid: dataOwnerUid,
    })
      .then((summary) => {
        if (forceMigration && (summary.inspectedCount > 0 || summary.skippedNoPdfCount === 0)) {
          markBillsCollectionReparseDone(dataOwnerUid, 'tari');
        }
      })
      .finally(() => {
        tariBillRepairInFlightRef.current = false;
      });
  }, [authReady, user, dataOwnerUid, canEdit, tariBills, vaultRevision, appSettings.firestoreWritesDisabled]);

  useEffect(() => {
    if (!activeUid) {
      registerCloudSettingsSaver(null);
      cloudSettingsSeededRef.current = null;
      return;
    }
    const settingsPath = `users/${activeUid}/homeArticles/${APP_SETTINGS_DOC_ID}`;
    registerCloudSettingsSaver((nextSettings, options) => {
      return saveSystemStateDoc(
        settingsPath,
        buildAppSettingsFirestorePayload(activeUid, nextSettings, serverTimestamp()),
        options
      ).catch((err) => {
        console.warn('Errore sincronizzazione impostazioni app su Firestore:', err);
        return false;
      });
    });
    return () => {
      registerCloudSettingsSaver(null);
    };
  }, [activeUid]);

  useEffect(() => {
    if (!activeUid || appSettings.firestoreWritesDisabled) return;
    if (!hasPendingCloudSettingsSync()) return;
    const targetVersion = getLocalSettingsSyncMeta().updatedAt;
    const settingsPath = `users/${activeUid}/homeArticles/${APP_SETTINGS_DOC_ID}`;
    void saveSystemStateDoc(
      settingsPath,
      buildAppSettingsFirestorePayload(activeUid, getAppSettings(), serverTimestamp())
    )
      .then((ok) => {
        if (ok) {
          markCloudSettingsSynced(targetVersion);
        }
      })
      .catch((err) => {
        console.warn('Errore invio impostazioni pendenti su Firestore:', err);
      });
  }, [activeUid, appSettings.firestoreWritesDisabled]);

  // Per-account real-time AppSettings sync across all devices (works for owners and partners alike)
  useEffect(() => {
    if (!authReady || !activeUid || !isAppForeground) return;
    const settingsPath = `users/${activeUid}/homeArticles/${APP_SETTINGS_DOC_ID}`;
    const unsubUserSettings = onSnapshot(
      doc(db, settingsPath),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Record<string, unknown>;
          const rawCreated = data.createdAt as { toMillis?: () => number } | undefined;
          const cloudCreatedAtMs =
            rawCreated && typeof rawCreated.toMillis === 'function'
              ? rawCreated.toMillis()
              : undefined;
          applySyncedAppSettingsFromCloud(
            typeof data.specs === 'string' ? data.specs : null,
            typeof data.notes === 'string' ? data.notes : null,
            cloudCreatedAtMs,
            typeof data.manualExtractText === 'string' ? data.manualExtractText : null
          );
          const latestSettings = getAppSettings();
          if (
            !initialCloudNavAppliedRef.current &&
            !hasUserNavigatedRef.current &&
            !initialHashPresentRef.current
          ) {
            initialCloudNavAppliedRef.current = true;
            if (
              latestSettings.defaultStartSection !== 'remember_last' &&
              VALID_NAV_SECTIONS.has(latestSettings.defaultStartSection) &&
              latestSettings.defaultStartSection !== activeNavRef.current
            ) {
              navigateToSection(latestSettings.defaultStartSection);
            }
          } else {
            initialCloudNavAppliedRef.current = true;
          }
        } else if (
          !snap.metadata.fromCache &&
          !appSettings.firestoreWritesDisabled &&
          cloudSettingsSeededRef.current !== activeUid
        ) {
          cloudSettingsSeededRef.current = activeUid;
          const targetVersion = getLocalSettingsSyncMeta().updatedAt;
          void saveSystemStateDoc(
            settingsPath,
            buildAppSettingsFirestorePayload(activeUid, getAppSettings(), serverTimestamp())
          )
            .then((ok) => {
              if (ok) {
                markCloudSettingsSynced(targetVersion);
              }
            })
            .catch(() => {});
        }
      },
      () => {
        // Ignore transient offline/quota errors for user settings doc
      }
    );
    return () => unsubUserSettings();
  }, [authReady, activeUid, isAppForeground, appSettings.firestoreWritesDisabled, navigateToSection]);

  const telemetrySyncStateRef = useRef<{
    lastRenderSignature: string;
    hasSyncedHistoryToRender: boolean;
    lastCloudDate: string;
    lastCloudReadUnits: number;
    lastCloudWriteUnits: number;
    lastCloudSavedAt: number;
    latestEntries: Array<{
      date: string;
      reads: number;
      readUnits: number;
      writes: number;
      deletes: number;
      writeUnits: number;
      savedInTestMode: number;
      settingsWrites: number;
      quotaHit?: boolean;
    }>;
    latestToday: {
      date: string;
      reads: number;
      readUnits: number;
      writes: number;
      deletes: number;
      writeUnits: number;
      savedInTestMode: number;
      quotaHit?: boolean;
    } | null;
  }>({
    lastRenderSignature: '',
    hasSyncedHistoryToRender: false,
    lastCloudDate: '',
    lastCloudReadUnits: -1,
    lastCloudWriteUnits: -1,
    lastCloudSavedAt: 0,
    latestEntries: [],
    latestToday: null,
  });

  useEffect(() => {
    if (!user || !canEdit || !dataOwnerUid || !homeArticlesLoaded) return;
    const { browserId, browserLabel } = getBrowserDeviceInfo();
    const todayKey = getFirestoreQuotaDayIsoDate();
    const existingCloud = parseBrowserTelemetryFromArticles(homeArticles, todayKey).find(
      (d) => d.browserId === browserId
    );
    if (existingCloud && telemetrySyncStateRef.current.lastCloudDate !== todayKey) {
      telemetrySyncStateRef.current.lastCloudDate = todayKey;
      telemetrySyncStateRef.current.lastCloudReadUnits = existingCloud.readUnits;
      telemetrySyncStateRef.current.lastCloudWriteUnits = existingCloud.writeUnits;
    }

    const pushToRender = async (
      entry: NonNullable<typeof telemetrySyncStateRef.current.latestToday>
    ) => {
      const endpoint = resolveApiUrl('/api/firestore/telemetry');
      const healthEndpoint = resolveApiUrl('/api/health');
      if (!endpoint || !healthEndpoint || !auth.currentUser) return;
      const sig = `${entry.date}:${entry.readUnits}:${entry.writeUnits}:${entry.savedInTestMode}:${entry.reads}`;
      if (
        sig === telemetrySyncStateRef.current.lastRenderSignature &&
        telemetrySyncStateRef.current.hasSyncedHistoryToRender
      ) {
        return;
      }
      try {
        const supported = await checkRenderTelemetrySupport(healthEndpoint);
        if (!supported) return;
        const idToken = await auth.currentUser.getIdToken();
        const includeHistory = !telemetrySyncStateRef.current.hasSyncedHistoryToRender;
        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            ptDate: entry.date,
            browserId,
            browserLabel,
            reads: entry.reads,
            readUnits: entry.readUnits,
            writes: entry.writes,
            deletes: entry.deletes,
            writeUnits: entry.writeUnits,
            savedInTestMode: entry.savedInTestMode,
            quotaHit: Boolean(entry.quotaHit),
            ...(includeHistory && telemetrySyncStateRef.current.latestEntries.length > 0
              ? { entries: telemetrySyncStateRef.current.latestEntries }
              : {}),
          }),
          signal: AbortSignal.timeout(10_000),
        });
        if (resp.ok) {
          telemetrySyncStateRef.current.lastRenderSignature = sig;
          if (includeHistory) {
            telemetrySyncStateRef.current.hasSyncedHistoryToRender = true;
          }
        }
      } catch {
        // silent background sync
      }
    };

    const pushToFirestoreIfNeeded = async (
      entry: NonNullable<typeof telemetrySyncStateRef.current.latestToday>,
      minReadDelta: number,
      minWriteDelta: number,
      minIntervalMs: number
    ) => {
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) return;
      const now = Date.now();
      const st = telemetrySyncStateRef.current;
      if (st.lastCloudDate !== entry.date) {
        st.lastCloudDate = entry.date;
        st.lastCloudReadUnits = 0;
        st.lastCloudWriteUnits = 0;
      }
      if (entry.readUnits === 0 && entry.writeUnits === 0) return;
      const deltaR = entry.readUnits - Math.max(0, st.lastCloudReadUnits);
      const deltaW = entry.writeUnits - Math.max(0, st.lastCloudWriteUnits);
      if (deltaR < minReadDelta && deltaW < minWriteDelta) return;
      if (now - st.lastCloudSavedAt < minIntervalMs) return;

      st.lastCloudSavedAt = now;
      st.lastCloudReadUnits = entry.readUnits;
      st.lastCloudWriteUnits = entry.writeUnits;
      const docPath = `users/${dataOwnerUid}/homeArticles/${getTelemetryDocId(browserId)}`;
      await saveSystemStateDoc(
        docPath,
        buildBrowserTelemetryArticlePayload(
          dataOwnerUid,
          browserId,
          browserLabel,
          {
            ...entry,
            settingsWrites: 0,
          },
          serverTimestamp(),
          st.latestEntries
        )
      ).catch(() => {
        // ignore quota/network errors
      });
    };

    let renderTimer: number | null = null;
    const unsubscribe = subscribeDailyFirestoreUsage((entries) => {
      telemetrySyncStateRef.current.latestEntries = entries;
      const currentPt = getFirestoreQuotaDayIsoDate();
      const todayEntry = entries.find((e) => e.date === currentPt);
      if (!todayEntry) return;
      telemetrySyncStateRef.current.latestToday = todayEntry;

      if (renderTimer !== null) window.clearTimeout(renderTimer);
      renderTimer = window.setTimeout(() => {
        void pushToRender(todayEntry);
      }, 4_000);

      void pushToFirestoreIfNeeded(todayEntry, 600, 25, 30 * 60 * 1000);
    });

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && telemetrySyncStateRef.current.latestToday) {
        const latest = telemetrySyncStateRef.current.latestToday;
        void pushToRender(latest);
        void pushToFirestoreIfNeeded(latest, 400, 10, 15 * 60 * 1000);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      unsubscribe();
      if (renderTimer !== null) window.clearTimeout(renderTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [user, canEdit, dataOwnerUid, homeArticlesLoaded, appSettings.backendApiUrl, appSettings.firestoreWritesDisabled]);

  const autoPlantParams = useMemo(
    () => derivePlantParamsFromBills(electricityBills),
    [electricityBills]
  );

  useEffect(() => {
    const latestBill = autoPlantParams.latestBill;
    if (!latestBill) {
      setDetectedBillPod(null);
      return;
    }
    const cacheKey = 'myhome_bill_pod_cache_v1';
    try {
      const cachedRaw = localStorage.getItem(cacheKey);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw) as { invoiceNumber?: string; podCode?: string };
        if (parsed.invoiceNumber === latestBill.invoiceNumber && parsed.podCode) {
          setDetectedBillPod({ invoiceNumber: latestBill.invoiceNumber, podCode: parsed.podCode });
          return;
        }
      }
    } catch {
      // ignore localStorage read errors
    }

    const fileKey =
      latestBill.pdfFileKey || getElectricityBillFileKey(latestBill.invoiceNumber);
    if (!fileKey) {
      setDetectedBillPod(null);
      return;
    }
    let cancelled = false;
    void getLocalVaultFile(fileKey)
      .then((localStored) => localStored)
      .then(async (stored) => {
        if (cancelled || !stored) return null;
        const buf = await stored.blob.arrayBuffer();
        const text = await extractPdfTextFromBytes(new Uint8Array(buf), 3);
        return extractPodCodeFromText(text);
      })
      .then((pod) => {
        if (cancelled) return;
        if (pod) {
          try {
            localStorage.setItem(
              cacheKey,
              JSON.stringify({ invoiceNumber: latestBill.invoiceNumber, podCode: pod })
            );
          } catch {
            // ignore cache write error
          }
          setDetectedBillPod({ invoiceNumber: latestBill.invoiceNumber, podCode: pod });
        } else {
          setDetectedBillPod(null);
        }
      })
      .catch(() => {
        if (!cancelled) setDetectedBillPod(null);
      });
    return () => {
      cancelled = true;
    };
  }, [autoPlantParams.latestBill, dataOwnerUid, vaultRevision]);

  const effectiveHomeConfig = useMemo<HomeSystemConfig>(() => {
    const autoTariff = autoPlantParams.tariffEurPerKwh;
    const autoPod =
      detectedBillPod &&
      autoPlantParams.latestBill &&
      detectedBillPod.invoiceNumber === autoPlantParams.latestBill.invoiceNumber
        ? detectedBillPod.podCode
        : null;
    return {
      ...homeConfig,
      tariffEurPerKwh: autoTariff ?? homeConfig.tariffEurPerKwh,
      podCode: autoPod ?? homeConfig.podCode,
    };
  }, [homeConfig, autoPlantParams, detectedBillPod]);

  // Hydrate Spesa catalog, shopping list & owner UID from IndexedDB on Android/mobile even if localStorage was tight or Firestore quota ran out
  useEffect(() => {
    let cancelled = false;
    void readSpesaOfflineSnapshotFromIdb().then((snap) => {
      if (cancelled) return;
      const effectiveOwnerHint = snap.ownerUid || readCachedPublicOwnerUid();
      if (snap.ownerUid) {
        setPublicOwnerUid((prev) => prev || snap.ownerUid);
        try {
          if (!window.localStorage.getItem(PUBLIC_OWNER_UID_CACHE_KEY)) {
            window.localStorage.setItem(PUBLIC_OWNER_UID_CACHE_KEY, snap.ownerUid);
          }
        } catch {
          // ignore
        }
      }
      if (!spesaServerSynced && snap.articles.length > 0) {
        const mergedIdbArticles = applySimulatedOpsToSpesaArticles(
          snap.articles,
          effectiveOwnerHint
        );
        setSpesaArticles((prev) => {
          if (prev.length === 0) return mergedIdbArticles;
          const idbHasMoreOrPhotos =
            mergedIdbArticles.length > prev.length ||
            (mergedIdbArticles.some((a) => Boolean(a.manualExtractText)) &&
              !prev.some((a) => Boolean(a.manualExtractText)));
          return idbHasMoreOrPhotos ? mergedIdbArticles : prev;
        });
        setSpesaArticlesLoaded(true);
      }
      if (!spesaServerSynced && snap.shoppingList) {
        const mergedIdbList = applySimulatedOpsToSpesaShoppingList(
          snap.shoppingList,
          effectiveOwnerHint
        );
        setCloudShoppingListState((prev) => {
          if (!prev) return mergedIdbList;
          if (mergedIdbList && mergedIdbList.updatedAt > prev.updatedAt) {
            return mergedIdbList;
          }
          return prev;
        });
      }
      if (!spesaServerSynced && snap.meatFishState) {
        const mergedIdbMeatFish = applySimulatedOpsToMeatFishState(
          snap.meatFishState,
          effectiveOwnerHint
        );
        setMeatFishState((prev) => {
          if (!prev) return mergedIdbMeatFish;
          if (mergedIdbMeatFish && mergedIdbMeatFish.updatedAt > prev.updatedAt) {
            return mergedIdbMeatFish;
          }
          return prev;
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [spesaServerSynced]);

  useEffect(() => {
    if (!authReady) return;

    const ownerPath = 'appMeta/owner';
    const unsubscribe = onSnapshot(
      doc(db, ownerPath),
      (snap) => {
        const ownerUid = snap.exists() ? snap.data().ownerUid : null;
        if (typeof ownerUid !== 'string' || ownerUid.length === 0) {
          if (!snap.metadata.fromCache) {
            setPublicOwnerUid(null);
            writeCachedPublicOwnerUid(null);
            setOwnerMetaLoaded(true);
            if (!activeUid) {
              setFirestoreReadings([]);
              setClimateLogs([]);
              setReadingsLoading(false);
            }
          }
          return;
        }
        setPublicOwnerUid(ownerUid);
        writeCachedPublicOwnerUid(ownerUid);
        setOwnerMetaLoaded(true);
      },
      (error) => {
        if (isResilientFirestoreOutage(error)) {
          console.warn('Firestore unavailable/quota for appMeta/owner; keeping cached owner.');
          const cachedOwner = readCachedPublicOwnerUid();
          if (cachedOwner) {
            setPublicOwnerUid(cachedOwner);
          }
          setOwnerMetaLoaded(true);
          setFirestoreFallbackNotice(
            'Connessione Firestore temporaneamente non disponibile o quota raggiunta: utilizzo della cache locale.'
          );
          if (!activeUidRef.current && !cachedOwner) {
            setFirestoreReadings([]);
            setClimateLogs([]);
            setReadingsLoading(false);
          }
          return;
        }
        setPublicOwnerUid(null);
        setOwnerMetaLoaded(true);
        if (!activeUidRef.current) {
          setFirestoreReadings([]);
          setClimateLogs([]);
          setReadingsLoading(false);
        }
        handleFirestoreError(error, OperationType.GET, ownerPath);
      }
    );

    return () => unsubscribe();
  }, [authReady]);

  useEffect(() => {
    if (!authReady || !user) {
      setSpesaPartnerEmails([]);
      return;
    }
    const accessPath = 'appMeta/spesaAccess';
    const unsubscribe = onSnapshot(
      doc(db, accessPath),
      (snap) => {
        const raw = snap.exists() ? snap.data()?.partnerEmails : null;
        if (!Array.isArray(raw)) {
          setSpesaPartnerEmails([]);
          return;
        }
        const normalized = Array.from(
          new Set(
            raw
              .map((entry) =>
                typeof entry === 'string' ? entry.trim().toLowerCase() : ''
              )
              .filter((email) => email.includes('@') && email.length <= 120)
          )
        );
        setSpesaPartnerEmails(normalized);
      },
      (error) => {
        if (isResilientFirestoreOutage(error)) {
          return;
        }
        setSpesaPartnerEmails([]);
      }
    );
    return () => unsubscribe();
  }, [authReady, user]);

  // Registra l'ownerUid su appMeta/owner solo se mancante o diverso, una volta per UID
  useEffect(() => {
    if (!authReady || !user || userEmailLower !== PRIMARY_OWNER_EMAIL) return;
    if (isFirestoreWritesDisabled()) return;
    if (ownerCheckedUidRef.current === user.uid) return;
    ownerCheckedUidRef.current = user.uid;
    let cancelled = false;
    const ownerRef = doc(db, 'appMeta', 'owner');
    void getDoc(ownerRef)
      .then((snap) => {
        if (cancelled) return;
        const currentOwner = snap.exists() ? snap.data()?.ownerUid : null;
        if (currentOwner === user.uid) return;
        return setDoc(
          ownerRef,
          { ownerUid: user.uid, updatedAt: serverTimestamp() },
          { merge: true }
        );
      })
      .catch(() => {
        ownerCheckedUidRef.current = null;
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, userEmailLower, user]);

  // Subscribe to private Firestore data when signed in as house owner or co-owner.
  useEffect(() => {
    if (!authReady) return;
    if (!dataOwnerUid || !isHouseOwner) {
      rawSnapshotsRef.current = {
        uid: null,
        spesaOwnerUid: rawSnapshotsRef.current.spesaOwnerUid,
        energyReadings: null,
        homeConfig: null,
        climateLogs: null,
        electricityBills: null,
        waterBills: null,
        tariBills: null,
        gsePayments: null,
        homeArticles: null,
        spesaArticles: rawSnapshotsRef.current.spesaArticles,
        vmcDays: null,
        productResearches: null,
      };
      setFirestoreReadings([]);
      setClimateLogs([]);
      setVmcDays([]);
      setProductResearches([]);
      setHomeConfig({ ownerId: '', ...DEFAULT_HOME_CONFIG });
      setHomeArticles([]);
      setHomeArticlesLoaded(false);
      setHomeArticlesServerSynced(false);
      setClimateLogsServerSynced(false);
      syncVaultE2eeContextFromArticles(null, []);
      carPolicySeededRef.current = false;
      vintedCsvSeededRef.current = false;
      pasticciSeededRef.current = false;
      workWelfareSeededRef.current = false;
      setReadingsLoading(true);
      return;
    }

    if (!isAppForeground) return;

    rawSnapshotsRef.current = {
      uid: dataOwnerUid,
      spesaOwnerUid: rawSnapshotsRef.current.spesaOwnerUid,
      energyReadings: null,
      homeConfig: null,
      climateLogs: null,
      electricityBills: null,
      waterBills: null,
      tariBills: null,
      gsePayments: null,
      homeArticles: null,
      spesaArticles: rawSnapshotsRef.current.spesaArticles,
      vmcDays: null,
      productResearches: null,
    };

    setHomeArticlesServerSynced(false);
    setClimateLogsServerSynced(false);
    setReadingsLoading(true);
    const readingsPath = `users/${dataOwnerUid}/energyReadings`;
    const readingsQuery = query(
      collection(db, readingsPath),
      where('ownerId', '==', dataOwnerUid)
    );

    const unsubReadings = onSnapshot(
      readingsQuery,
      (snap) => {
        const rawDocs: RawDocEntry[] = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
        rawSnapshotsRef.current.energyReadings = rawDocs;
        const baseFiltered = mapRawReadings(rawDocs, dataOwnerUid);
        const mergedDocs = mergeSimulatedOpsIntoRawDocs(readingsPath, rawDocs);
        setFirestoreReadings(mapRawReadings(mergedDocs, dataOwnerUid));
        if (!snap.metadata.fromCache) {
          setFirestoreFallbackNotice(null);
        }
        try {
          const serialized = JSON.stringify(baseFiltered);
          localStorage.setItem(`myhome_readings_cache_${dataOwnerUid}`, serialized);
          localStorage.setItem('myhome_readings_cache_last', serialized);
        } catch {
          // ignore storage quota
        }
        setReadingsLoading(false);
      },
      (error) => {
        if (isResilientFirestoreOutage(error)) {
          console.warn('Firestore unavailable/quota for energyReadings; using local cache.');
          setFirestoreFallbackNotice(
            'Connessione Firestore temporaneamente non disponibile o quota raggiunta: utilizzo della cache locale.'
          );
          const currentTodayIso = getLocalTodayIso();
          const byDate = new Map<string, EnergyReading>();
          try {
            const cached = localStorage.getItem(`myhome_readings_cache_${dataOwnerUid}`);
            if (cached) {
              const parsed = JSON.parse(cached) as EnergyReading[];
              for (const r of parsed) {
                if (r?.date && r.date <= currentTodayIso) byDate.set(r.date, r);
              }
            }
          } catch {
            // ignore
          }
          const rawFallback: RawDocEntry[] = Array.from(byDate.values()).map((r) => ({
            id: r.id,
            data: { ...r },
          }));
          rawSnapshotsRef.current.energyReadings = rawFallback;
          const mergedDocs = mergeSimulatedOpsIntoRawDocs(readingsPath, rawFallback);
          setFirestoreReadings(mapRawReadings(mergedDocs, dataOwnerUid));
          setReadingsLoading(false);
          return;
        }
        handleFirestoreError(error, OperationType.LIST, readingsPath);
      }
    );

    const configCollectionPath = `users/${dataOwnerUid}/homeConfig`;
    const configPath = `${configCollectionPath}/main`;
    const unsubConfig = onSnapshot(
      doc(db, configPath),
      (snap) => {
        const rawDocs: RawDocEntry[] = snap.exists()
          ? [{ id: 'main', data: snap.data() }]
          : [];
        rawSnapshotsRef.current.homeConfig = rawDocs;
        const baseCfg = mapRawHomeConfig(rawDocs, dataOwnerUid);
        const mergedDocs = mergeSimulatedOpsIntoRawDocs(configCollectionPath, rawDocs);
        setHomeConfig(mapRawHomeConfig(mergedDocs, dataOwnerUid));
        try {
          localStorage.setItem(`myhome_config_cache_${dataOwnerUid}`, JSON.stringify(baseCfg));
        } catch {
          // ignore
        }
      },
      (error) => {
        if (isResilientFirestoreOutage(error)) {
          console.warn('Firestore unavailable/quota for homeConfig; using local cache / defaults.');
          setFirestoreFallbackNotice(
            'Connessione Firestore temporaneamente non disponibile o quota raggiunta: utilizzo della cache locale e dei dati predefiniti.'
          );
          let rawFallback: RawDocEntry[] = [];
          try {
            const cached = localStorage.getItem(`myhome_config_cache_${dataOwnerUid}`);
            if (cached) {
              const parsedCfg = JSON.parse(cached) as HomeSystemConfig;
              rawFallback = [{ id: 'main', data: { ...parsedCfg } }];
            }
          } catch {
            // ignore
          }
          rawSnapshotsRef.current.homeConfig = rawFallback;
          const mergedDocs = mergeSimulatedOpsIntoRawDocs(configCollectionPath, rawFallback);
          setHomeConfig(mapRawHomeConfig(mergedDocs, dataOwnerUid));
          return;
        }
        handleFirestoreError(error, OperationType.GET, configPath);
      }
    );

    const climatePath = `users/${dataOwnerUid}/climateLogs`;
    const climateQuery = query(
      collection(db, climatePath),
      where('ownerId', '==', dataOwnerUid)
    );
    const unsubClimate = onSnapshot(
      climateQuery,
      (snap) => {
        const rawDocs: RawDocEntry[] = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
        rawSnapshotsRef.current.climateLogs = rawDocs;
        const baseList = mapRawClimateLogs(rawDocs, dataOwnerUid);
        const mergedDocs = mergeSimulatedOpsIntoRawDocs(climatePath, rawDocs);
        setClimateLogs(mapRawClimateLogs(mergedDocs, dataOwnerUid));
        if (!snap.metadata.fromCache) {
          setClimateLogsServerSynced(true);
        }
        try {
          localStorage.setItem(`myhome_climate_cache_${dataOwnerUid}`, JSON.stringify(baseList));
        } catch {
          // ignore
        }
      },
      (error) => {
        if (isResilientFirestoreOutage(error)) {
          console.warn('Firestore unavailable/quota for climateLogs; using local cache.');
          setFirestoreFallbackNotice(
            'Connessione Firestore temporaneamente non disponibile o quota raggiunta: utilizzo della cache locale e dei dati predefiniti.'
          );
          let rawFallback: RawDocEntry[] = [];
          try {
            const cached = localStorage.getItem(`myhome_climate_cache_${dataOwnerUid}`);
            if (cached) {
              const parsed = JSON.parse(cached) as ClimateSession[];
              rawFallback = parsed.map((c) => ({ id: c.id, data: { ...c } }));
            }
          } catch {
            // ignore
          }
          rawSnapshotsRef.current.climateLogs = rawFallback;
          const mergedDocs = mergeSimulatedOpsIntoRawDocs(climatePath, rawFallback);
          setClimateLogs(mapRawClimateLogs(mergedDocs, dataOwnerUid));
          return;
        }
        handleFirestoreError(error, OperationType.LIST, climatePath);
      }
    );

    const elecBillsPath = `users/${dataOwnerUid}/electricityBills`;
    const elecBillsQuery = query(
      collection(db, elecBillsPath),
      where('ownerId', '==', dataOwnerUid)
    );
    const unsubElecBills = onSnapshot(
      elecBillsQuery,
      (snap) => {
        const rawDocs: RawDocEntry[] = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
        rawSnapshotsRef.current.electricityBills = rawDocs;
        const baseList = mapRawElectricityBills(rawDocs);
        const mergedDocs = mergeSimulatedOpsIntoRawDocs(elecBillsPath, rawDocs);
        setElectricityBills(mapRawElectricityBills(mergedDocs));
        try {
          localStorage.setItem(`myhome_elec_bills_cache_${dataOwnerUid}`, JSON.stringify(baseList));
        } catch {
          // ignore
        }
      },
      (error) => {
        if (isResilientFirestoreOutage(error)) {
          setFirestoreFallbackNotice(
            'Connessione Firestore temporaneamente non disponibile o quota raggiunta: utilizzo della cache locale.'
          );
          let rawFallback: RawDocEntry[] = [];
          try {
            const cached = localStorage.getItem(`myhome_elec_bills_cache_${dataOwnerUid}`);
            if (cached) {
              const parsed = JSON.parse(cached) as BillRecord[];
              rawFallback = parsed.map((b, idx) => ({
                id: `manual_elec_${b.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '') || idx}`,
                data: { ...b },
              }));
            }
          } catch {
            // ignore
          }
          rawSnapshotsRef.current.electricityBills = rawFallback;
          const mergedDocs = mergeSimulatedOpsIntoRawDocs(elecBillsPath, rawFallback);
          setElectricityBills(mapRawElectricityBills(mergedDocs));
          return;
        }
        handleFirestoreError(error, OperationType.LIST, elecBillsPath);
      }
    );

    const waterBillsPath = `users/${dataOwnerUid}/waterBills`;
    const waterBillsQuery = query(
      collection(db, waterBillsPath),
      where('ownerId', '==', dataOwnerUid)
    );
    const unsubWaterBills = onSnapshot(
      waterBillsQuery,
      (snap) => {
        const rawDocs: RawDocEntry[] = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
        rawSnapshotsRef.current.waterBills = rawDocs;
        const baseList = mapRawWaterBills(rawDocs);
        const mergedDocs = mergeSimulatedOpsIntoRawDocs(waterBillsPath, rawDocs);
        setWaterBills(mapRawWaterBills(mergedDocs));
        try {
          localStorage.setItem(`myhome_water_bills_cache_${dataOwnerUid}`, JSON.stringify(baseList));
        } catch {
          // ignore
        }
      },
      (error) => {
        if (isResilientFirestoreOutage(error)) {
          setFirestoreFallbackNotice(
            'Connessione Firestore temporaneamente non disponibile o quota raggiunta: utilizzo della cache locale e dei dati predefiniti.'
          );
          let rawFallback: RawDocEntry[] = [];
          try {
            const cached = localStorage.getItem(`myhome_water_bills_cache_${dataOwnerUid}`);
            if (cached) {
              const parsed = JSON.parse(cached) as WaterBillRecord[];
              rawFallback = parsed.map((w) => ({ id: w.id, data: { ...w } }));
            }
          } catch {
            // ignore
          }
          rawSnapshotsRef.current.waterBills = rawFallback;
          const mergedDocs = mergeSimulatedOpsIntoRawDocs(waterBillsPath, rawFallback);
          setWaterBills(mapRawWaterBills(mergedDocs));
          return;
        }
        handleFirestoreError(error, OperationType.LIST, waterBillsPath);
      }
    );

    const tariBillsPath = `users/${dataOwnerUid}/tariBills`;
    const tariBillsQuery = query(
      collection(db, tariBillsPath),
      where('ownerId', '==', dataOwnerUid)
    );
    const unsubTariBills = onSnapshot(
      tariBillsQuery,
      (snap) => {
        const rawDocs: RawDocEntry[] = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
        rawSnapshotsRef.current.tariBills = rawDocs;
        const baseList = mapRawTariBills(rawDocs);
        const mergedDocs = mergeSimulatedOpsIntoRawDocs(tariBillsPath, rawDocs);
        setTariBills(mapRawTariBills(mergedDocs));
        try {
          localStorage.setItem(`myhome_tari_bills_cache_${dataOwnerUid}`, JSON.stringify(baseList));
        } catch {
          // ignore
        }
      },
      (error) => {
        if (isResilientFirestoreOutage(error)) {
          setFirestoreFallbackNotice(
            'Connessione Firestore temporaneamente non disponibile o quota raggiunta: utilizzo della cache locale.'
          );
          let rawFallback: RawDocEntry[] = [];
          try {
            const cached = localStorage.getItem(`myhome_tari_bills_cache_${dataOwnerUid}`);
            if (cached) {
              const parsed = JSON.parse(cached) as TariBillRecord[];
              rawFallback = parsed.map((t) => ({ id: t.id, data: { ...t } }));
            }
          } catch {
            // ignore
          }
          rawSnapshotsRef.current.tariBills = rawFallback;
          const mergedDocs = mergeSimulatedOpsIntoRawDocs(tariBillsPath, rawFallback);
          setTariBills(mapRawTariBills(mergedDocs));
          return;
        }
        handleFirestoreError(error, OperationType.LIST, tariBillsPath);
      }
    );

    const gsePath = `users/${dataOwnerUid}/gsePayments`;
    const gseQuery = query(collection(db, gsePath), where('ownerId', '==', dataOwnerUid));
    const unsubGse = onSnapshot(
      gseQuery,
      (snap) => {
        const rawDocs: RawDocEntry[] = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
        rawSnapshotsRef.current.gsePayments = rawDocs;
        const baseList = mapRawGsePayments(rawDocs);
        const mergedDocs = mergeSimulatedOpsIntoRawDocs(gsePath, rawDocs);
        setGsePayments(mapRawGsePayments(mergedDocs));
        try {
          localStorage.setItem(`myhome_gse_payments_cache_${dataOwnerUid}`, JSON.stringify(baseList));
        } catch {
          // ignore
        }
      },
      (error) => {
        if (isResilientFirestoreOutage(error)) {
          setFirestoreFallbackNotice(
            'Connessione Firestore temporaneamente non disponibile o quota raggiunta: utilizzo della cache locale e dei dati predefiniti.'
          );
          let rawFallback: RawDocEntry[] = [];
          try {
            const cached = localStorage.getItem(`myhome_gse_payments_cache_${dataOwnerUid}`);
            if (cached) {
              const parsed = JSON.parse(cached) as GsePaymentRecord[];
              rawFallback = parsed.map((g) => ({ id: g.id, data: { ...g } }));
            }
          } catch {
            // ignore
          }
          rawSnapshotsRef.current.gsePayments = rawFallback;
          const mergedDocs = mergeSimulatedOpsIntoRawDocs(gsePath, rawFallback);
          setGsePayments(mapRawGsePayments(mergedDocs));
          return;
        }
        handleFirestoreError(error, OperationType.LIST, gsePath);
      }
    );

    const articlesPath = `users/${dataOwnerUid}/homeArticles`;
    const articlesQuery = query(
      collection(db, articlesPath),
      where('ownerId', '==', dataOwnerUid)
    );
    const unsubArticles = onSnapshot(
      articlesQuery,
      (snap) => {
        const rawDocs: RawDocEntry[] = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
        rawSnapshotsRef.current.homeArticles = rawDocs;
        const baseList = mapRawHomeArticles(rawDocs);
        const mergedDocs = mergeSimulatedOpsIntoRawDocs(articlesPath, rawDocs);
        const mergedList = mapRawHomeArticles(mergedDocs);
        setHomeArticles(mergedList);
        syncVaultE2eeContextFromArticles(dataOwnerUid, mergedList);
        if (!snap.empty || !snap.metadata.fromCache) {
          setHomeArticlesLoaded(true);
        }
        if (!snap.metadata.fromCache) {
          setHomeArticlesServerSynced(true);
        }
        try {
          if (baseList.some((a) => a.id === MIGRATION_DONE_DOC_ID)) {
            localStorage.setItem(`myhome_migration_done_${dataOwnerUid}`, '1');
          }
          localStorage.setItem(`myhome_articles_cache_${dataOwnerUid}`, JSON.stringify(baseList));
        } catch {
          // ignore
        }
      },
      (error) => {
        if (isResilientFirestoreOutage(error)) {
          setFirestoreFallbackNotice(
            'Connessione Firestore temporaneamente non disponibile o quota raggiunta: utilizzo della cache locale.'
          );
          let rawFallback: RawDocEntry[] = [];
          try {
            const cached = localStorage.getItem(`myhome_articles_cache_${dataOwnerUid}`);
            if (cached) {
              const articles = (JSON.parse(cached) as HomeArticleRecord[]).filter(
                (article) =>
                  article.id !== 'grocery_seed_v1_done' &&
                  article.id !== VINTED_CSV_SEED_MARKER_ID
              );
              rawFallback = articles.map((a) => ({ id: a.id, data: { ...a } }));
            }
          } catch {
            // ignore
          }
          rawSnapshotsRef.current.homeArticles = rawFallback;
          const mergedDocs = mergeSimulatedOpsIntoRawDocs(articlesPath, rawFallback);
          const mergedList = mapRawHomeArticles(mergedDocs);
          setHomeArticles(mergedList);
          syncVaultE2eeContextFromArticles(dataOwnerUid, mergedList);
          setHomeArticlesLoaded(true);
          return;
        }
        handleFirestoreError(error, OperationType.LIST, articlesPath);
      }
    );

    const vmcPath = `users/${dataOwnerUid}/vmcDays`;
    const vmcQuery = query(collection(db, vmcPath), where('ownerId', '==', dataOwnerUid));
    const unsubVmcDays = onSnapshot(
      vmcQuery,
      (snap) => {
        const rawDocs: RawDocEntry[] = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
        rawSnapshotsRef.current.vmcDays = rawDocs;
        const baseList = mapRawVmcDays(rawDocs, dataOwnerUid);
        const mergedDocs = mergeSimulatedOpsIntoRawDocs(vmcPath, rawDocs);
        setVmcDays(mapRawVmcDays(mergedDocs, dataOwnerUid));
        try {
          localStorage.setItem(`myhome_vmc_cache_${dataOwnerUid}`, JSON.stringify(baseList));
        } catch {
          // ignore
        }
      },
      (error) => {
        if (isResilientFirestoreOutage(error)) {
          let rawFallback: RawDocEntry[] = [];
          try {
            const cached = localStorage.getItem(`myhome_vmc_cache_${dataOwnerUid}`);
            if (cached) {
              const parsed = JSON.parse(cached) as VmcDayRecord[];
              rawFallback = parsed.map((v) => ({ id: v.id, data: { ...v } }));
            }
          } catch {
            // ignore
          }
          rawSnapshotsRef.current.vmcDays = rawFallback;
          const mergedDocs = mergeSimulatedOpsIntoRawDocs(vmcPath, rawFallback);
          setVmcDays(mapRawVmcDays(mergedDocs, dataOwnerUid));
          return;
        }
        handleFirestoreError(error, OperationType.LIST, vmcPath);
      }
    );

    const researchesPath = `users/${dataOwnerUid}/productResearches`;
    const researchesQuery = query(
      collection(db, researchesPath),
      where('ownerId', '==', dataOwnerUid)
    );
    const unsubResearches = onSnapshot(
      researchesQuery,
      (snap) => {
        const rawDocs: RawDocEntry[] = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
        rawSnapshotsRef.current.productResearches = rawDocs;
        const baseList = mapRawProductResearches(rawDocs, dataOwnerUid);
        const mergedDocs = mergeSimulatedOpsIntoRawDocs(researchesPath, rawDocs);
        setProductResearches(mapRawProductResearches(mergedDocs, dataOwnerUid));
        try {
          localStorage.setItem(`myhome_ricerche_cache_${dataOwnerUid}`, JSON.stringify(baseList));
        } catch {
          // ignore
        }
      },
      (error) => {
        if (isResilientFirestoreOutage(error)) {
          let rawFallback: RawDocEntry[] = [];
          try {
            const cached = localStorage.getItem(`myhome_ricerche_cache_${dataOwnerUid}`);
            if (cached) {
              const parsed = JSON.parse(cached) as ProductResearchRecord[];
              rawFallback = parsed.map((r) => ({ id: r.id, data: { ...r } }));
            }
          } catch {
            // ignore
          }
          rawSnapshotsRef.current.productResearches = rawFallback;
          const mergedDocs = mergeSimulatedOpsIntoRawDocs(researchesPath, rawFallback);
          setProductResearches(mapRawProductResearches(mergedDocs, dataOwnerUid));
          return;
        }
        handleFirestoreError(error, OperationType.LIST, researchesPath);
      }
    );

    return () => {
      unsubReadings();
      unsubConfig();
      unsubClimate();
      unsubElecBills();
      unsubWaterBills();
      unsubTariBills();
      unsubGse();
      unsubArticles();
      unsubVmcDays();
      unsubResearches();
    };
  }, [authReady, dataOwnerUid, isHouseOwner, isAppForeground]);

  // Reset cloud user Spesa prefs when signed-out email clears
  useEffect(() => {
    if (!userSpesaPrefsDocId) {
      setUserSpesaPrefs(null);
    }
  }, [userSpesaPrefsDocId]);

  // Mirror grocery items from homeArticles when quota/offline prevented unsubSpesa from populating yet
  useEffect(() => {
    if (spesaServerSynced || homeArticles.length === 0) return;
    const groceryFromArticles = homeArticles.filter(
      (a) =>
        a.room === SYSTEM_ROOM_GROCERY &&
        !isSpesaSystemDocId(a.id) &&
        Boolean(a.name)
    );
    if (groceryFromArticles.length > 0) {
      setSpesaArticles((prev) => {
        if (prev.length >= groceryFromArticles.length) return prev;
        writeCachedSpesaArticles(groceryFromArticles);
        return groceryFromArticles;
      });
      setSpesaArticlesLoaded(true);
    }
    const listArticle = homeArticles.find((a) => a.id === GROCERY_SHOPPING_LIST_DOC_ID);
    if (listArticle) {
      const parsed = parseGroceryShoppingListDoc(listArticle as unknown as DocumentData);
      if (parsed) {
        setCloudShoppingListState((prev) => {
          if (prev && prev.updatedAt >= parsed.updatedAt) return prev;
          writeCachedCloudShoppingListState(parsed);
          return parsed;
        });
      }
    }
    const meatFishArticle = homeArticles.find((a) => a.id === GROCERY_MEAT_FISH_DOC_ID);
    if (meatFishArticle) {
      const parsedMeatFish = parseGroceryMeatFishDoc(
        meatFishArticle as unknown as DocumentData
      );
      if (parsedMeatFish) {
        setMeatFishState((prev) => {
          if (prev && prev.updatedAt >= parsedMeatFish.updatedAt) return prev;
          writeCachedMeatFishState(parsedMeatFish);
          return parsedMeatFish;
        });
      }
    }
    if (userSpesaPrefsDocId) {
      const prefsArticle = homeArticles.find((a) => a.id === userSpesaPrefsDocId);
      if (prefsArticle) {
        const parsedPrefs = parseSpesaUserPrefsDoc(prefsArticle as unknown as Record<string, unknown>);
        if (parsedPrefs) {
          setUserSpesaPrefs((prev) =>
            prev && prev.email === parsedPrefs.email && prev.updatedAt >= parsedPrefs.updatedAt
              ? prev
              : parsedPrefs
          );
        }
      }
    }
  }, [homeArticles, spesaServerSynced, userSpesaPrefsDocId]);

  // Real-time Spesa listener (catalog + shopping list) active for owner, partner, and read-only view
  useEffect(() => {
    if (!authReady || !spesaOwnerUid || !isAppForeground) return;

    const spesaPath = `users/${spesaOwnerUid}/homeArticles`;
    rawSnapshotsRef.current.spesaOwnerUid = spesaOwnerUid;
    const spesaQuery = query(
      collection(db, spesaPath),
      where('room', '==', SYSTEM_ROOM_GROCERY)
    );

    const hydrateSpesaFromLocalCaches = () => {
      const cached = readCachedSpesaArticles();
      const articlesFallback = readSpesaFallbackFromArticlesCache(spesaOwnerUid);
      const baseList = cached.length > 0 ? cached : articlesFallback.articles;
      const mergedCachedList = applySimulatedOpsToSpesaArticles(baseList, spesaOwnerUid);
      if (mergedCachedList.length > 0) {
        setSpesaArticles(mergedCachedList);
        writeCachedSpesaArticles(mergedCachedList);
      } else if (latestSpesaArticlesRef.current.length > 0) {
        const mergedExisting = applySimulatedOpsToSpesaArticles(
          latestSpesaArticlesRef.current,
          spesaOwnerUid
        );
        setSpesaArticles(mergedExisting);
      }
      const cachedListState =
        readCachedCloudShoppingListState() ?? articlesFallback.shoppingList;
      const mergedListState = applySimulatedOpsToSpesaShoppingList(
        cachedListState,
        spesaOwnerUid
      );
      if (mergedListState) {
        setCloudShoppingListState(mergedListState);
        writeCachedCloudShoppingListState(mergedListState);
      }
      const cachedMeatFish =
        readCachedMeatFishState() ?? articlesFallback.meatFishState;
      const mergedMeatFish = applySimulatedOpsToMeatFishState(cachedMeatFish, spesaOwnerUid);
      if (mergedMeatFish) {
        setMeatFishState(mergedMeatFish);
        writeCachedMeatFishState(mergedMeatFish);
      }
      setSpesaArticlesLoaded(true);
      void readSpesaOfflineSnapshotFromIdb().then((idbSnap) => {
        if (idbSnap.articles.length > 0 && latestSpesaArticlesRef.current.length === 0) {
          const mergedIdb = applySimulatedOpsToSpesaArticles(idbSnap.articles, spesaOwnerUid);
          setSpesaArticles(mergedIdb);
          writeCachedSpesaArticles(mergedIdb);
        }
        if (idbSnap.shoppingList) {
          const mergedIdbList = applySimulatedOpsToSpesaShoppingList(
            idbSnap.shoppingList,
            spesaOwnerUid
          );
          if (mergedIdbList) {
            setCloudShoppingListState((prev) =>
              !prev || mergedIdbList.updatedAt > prev.updatedAt ? mergedIdbList : prev
            );
          }
        }
        if (idbSnap.meatFishState) {
          const mergedIdbMeatFish = applySimulatedOpsToMeatFishState(
            idbSnap.meatFishState,
            spesaOwnerUid
          );
          if (mergedIdbMeatFish) {
            setMeatFishState((prev) =>
              !prev || mergedIdbMeatFish.updatedAt > prev.updatedAt
                ? mergedIdbMeatFish
                : prev
            );
          }
        }
      });
    };

    const unsubSpesa = onSnapshot(
      spesaQuery,
      (snap) => {
        const rawDocs: RawDocEntry[] = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
        if (!snap.empty || !snap.metadata.fromCache) {
          rawSnapshotsRef.current.spesaArticles = rawDocs;
        }
        if (!snap.metadata.fromCache) {
          setSpesaServerSynced(true);
          writeCachedPublicOwnerUid(spesaOwnerUid);
        }

        const mergedDocs = mergeSimulatedOpsIntoRawDocs(spesaPath, rawDocs, {
          registerBase: 'partial',
        });
        const listStateDoc = mergedDocs.find((d) => d.id === GROCERY_SHOPPING_LIST_DOC_ID);
        if (listStateDoc) {
          const parsedList = parseGroceryShoppingListDoc(listStateDoc.data);
          setCloudShoppingListState(parsedList);
          writeCachedCloudShoppingListState(parsedList);
        } else if (!snap.metadata.fromCache) {
          setCloudShoppingListState(null);
          writeCachedCloudShoppingListState(null);
        }

        const meatFishDoc = mergedDocs.find((d) => d.id === GROCERY_MEAT_FISH_DOC_ID);
        if (meatFishDoc) {
          const parsedMeatFish = parseGroceryMeatFishDoc(meatFishDoc.data);
          setMeatFishState(parsedMeatFish);
          writeCachedMeatFishState(parsedMeatFish);
        } else if (!snap.metadata.fromCache) {
          setMeatFishState(null);
          writeCachedMeatFishState(null);
        }

        if (userSpesaPrefsDocId) {
          const prefsDoc = mergedDocs.find((d) => d.id === userSpesaPrefsDocId);
          if (prefsDoc) {
            setUserSpesaPrefs(parseSpesaUserPrefsDoc(prefsDoc.data));
          } else if (!snap.metadata.fromCache) {
            setUserSpesaPrefs(null);
          }
        }

        const list: HomeArticleRecord[] = mergedDocs
          .filter(
            (d) =>
              !isSpesaSystemDocId(d.id) &&
              d.data?.room === SYSTEM_ROOM_GROCERY &&
              Boolean(d.data?.name)
          )
          .map((d) => {
            const data = d.data;
            return {
              id: d.id,
              name: String(data.name || ''),
              brand: String(data.brand || ''),
              model: String(data.model || ''),
              category: (data.category as HomeArticleCategory) || 'altro',
              room: SYSTEM_ROOM_GROCERY,
              familyWarranty: Boolean(data.familyWarranty),
              specs: data.specs ? String(data.specs) : undefined,
              notes: data.notes ? String(data.notes) : undefined,
              manualExtractText: data.manualExtractText
                ? String(data.manualExtractText)
                : undefined,
            };
          });
        if (!snap.empty || !snap.metadata.fromCache) {
          setSpesaArticles(list);
          setSpesaArticlesLoaded(true);
          writeCachedSpesaArticles(list);
        } else {
          hydrateSpesaFromLocalCaches();
        }
      },
      (error) => {
        if (isResilientFirestoreOutage(error)) {
          setFirestoreFallbackNotice(
            'Connessione Firestore temporaneamente non disponibile o quota raggiunta: utilizzo della cache locale.'
          );
          hydrateSpesaFromLocalCaches();
          return;
        }
        handleFirestoreError(error, OperationType.LIST, spesaPath);
      }
    );

    return () => unsubSpesa();
  }, [authReady, spesaOwnerUid, isAppForeground, userSpesaPrefsDocId]);

  // Real-time Spesa Web Push device subscriptions listener (authorized owner & partners only)
  useEffect(() => {
    if (!authReady || !user || !canEditSpesa || !spesaOwnerUid) {
      setSpesaPushSubscriptions([]);
      setSpesaPushLoaded(false);
      return;
    }
    if (!isAppForeground) return;
    const pushPath = `users/${spesaOwnerUid}/homeArticles/${SPESA_PUSH_SUBSCRIPTIONS_DOC_ID}`;
    const unsubPush = onSnapshot(
      doc(db, pushPath),
      (snap) => {
        if (!snap.exists()) {
          setSpesaPushSubscriptions([]);
          setSpesaPushLoaded(true);
          return;
        }
        setSpesaPushSubscriptions(parseSpesaPushSubscriptionsDoc(snap.data()));
        setSpesaPushLoaded(true);
      },
      () => {
        setSpesaPushLoaded(true);
      }
    );
    return () => unsubPush();
  }, [authReady, user, canEditSpesa, spesaOwnerUid, isAppForeground]);

  // Silent Web Push subscription repair/sync on Android/iOS when Notification permission is already granted
  useEffect(() => {
    if (!authReady || !user || !canEditSpesa || !spesaOwnerUid || !isAppForeground) return;
    if (activeNav === 'spesa') {
      const now = Date.now();
      if (now - lastBackendWarmupAtRef.current > 60_000) {
        lastBackendWarmupAtRef.current = now;
        void warmPushBackendHealth();
      }
    }
    if (!spesaPushLoaded) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    let cancelled = false;
    void (async () => {
      try {
        const idToken = await user.getIdToken();
        if (cancelled) return;
        const updatedSub = await syncGrantedSpesaPushSubscription({
          idToken,
          deviceId: spesaDeviceId,
          actorName: spesaActorName,
          existingSubscriptions: spesaPushSubscriptionsRef.current,
        });
        if (!updatedSub || cancelled) return;
        await mergeAndSaveSpesaPushSubscriptionToCloud(updatedSub);
      } catch {
        // non-blocking background push sync
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    authReady,
    user,
    canEditSpesa,
    spesaOwnerUid,
    isAppForeground,
    spesaPushLoaded,
    spesaDeviceId,
    spesaActorName,
    activeNav,
    appSettings.backendApiUrl,
    spesaPushSyncTick,
  ]);

  // Recompute all state immediately whenever simulatedOps changes (add, discard, clear, flush)
  useEffect(() => {
    if (!authReady || !dataOwnerUid) return;
    const raw = rawSnapshotsRef.current;
    if (raw.uid !== dataOwnerUid) return;

    if (raw.energyReadings) {
      setFirestoreReadings(
        mapRawReadings(
          mergeSimulatedOpsIntoRawDocs(`users/${dataOwnerUid}/energyReadings`, raw.energyReadings),
          dataOwnerUid
        )
      );
    }
    if (raw.homeConfig) {
      setHomeConfig(
        mapRawHomeConfig(
          mergeSimulatedOpsIntoRawDocs(`users/${dataOwnerUid}/homeConfig`, raw.homeConfig),
          dataOwnerUid
        )
      );
    }
    if (raw.climateLogs) {
      setClimateLogs(
        mapRawClimateLogs(
          mergeSimulatedOpsIntoRawDocs(`users/${dataOwnerUid}/climateLogs`, raw.climateLogs),
          dataOwnerUid
        )
      );
    }
    if (raw.electricityBills) {
      setElectricityBills(
        mapRawElectricityBills(
          mergeSimulatedOpsIntoRawDocs(`users/${dataOwnerUid}/electricityBills`, raw.electricityBills)
        )
      );
    }
    if (raw.waterBills) {
      setWaterBills(
        mapRawWaterBills(
          mergeSimulatedOpsIntoRawDocs(`users/${dataOwnerUid}/waterBills`, raw.waterBills)
        )
      );
    }
    if (raw.tariBills) {
      setTariBills(
        mapRawTariBills(
          mergeSimulatedOpsIntoRawDocs(`users/${dataOwnerUid}/tariBills`, raw.tariBills)
        )
      );
    }
    if (raw.gsePayments) {
      setGsePayments(
        mapRawGsePayments(
          mergeSimulatedOpsIntoRawDocs(`users/${dataOwnerUid}/gsePayments`, raw.gsePayments)
        )
      );
    }
    if (raw.homeArticles) {
      const mergedHomeDocs = mergeSimulatedOpsIntoRawDocs(
        `users/${dataOwnerUid}/homeArticles`,
        raw.homeArticles
      );
      setHomeArticles(mapRawHomeArticles(mergedHomeDocs));
    }
    if (raw.vmcDays) {
      setVmcDays(
        mapRawVmcDays(
          mergeSimulatedOpsIntoRawDocs(`users/${dataOwnerUid}/vmcDays`, raw.vmcDays),
          dataOwnerUid
        )
      );
    }
    if (raw.productResearches) {
      setProductResearches(
        mapRawProductResearches(
          mergeSimulatedOpsIntoRawDocs(
            `users/${dataOwnerUid}/productResearches`,
            raw.productResearches
          ),
          dataOwnerUid
        )
      );
    }
  }, [simulatedOps, authReady, dataOwnerUid]);

  // Keep Spesa catalog & shopping list in sync with pending simulatedOps (including quota-exhausted fallback)
  useEffect(() => {
    if (!authReady) return;
    const ownerUid = rawSnapshotsRef.current.spesaOwnerUid || spesaOwnerUid;
    if (!ownerUid) return;
    const rawSpesaDocs = rawSnapshotsRef.current.spesaArticles;
    if (!rawSpesaDocs) return;
    const spesaPath = `users/${ownerUid}/homeArticles`;
    const mergedDocs = mergeSimulatedOpsIntoRawDocs(spesaPath, rawSpesaDocs, {
      registerBase: 'partial',
    });
    const listStateDoc = mergedDocs.find((d) => d.id === GROCERY_SHOPPING_LIST_DOC_ID);
    const parsedList = listStateDoc ? parseGroceryShoppingListDoc(listStateDoc.data) : null;
    setCloudShoppingListState(parsedList);
    writeCachedCloudShoppingListState(parsedList);
    const meatFishDoc = mergedDocs.find((d) => d.id === GROCERY_MEAT_FISH_DOC_ID);
    const parsedMeatFish = meatFishDoc ? parseGroceryMeatFishDoc(meatFishDoc.data) : null;
    setMeatFishState(parsedMeatFish);
    writeCachedMeatFishState(parsedMeatFish);
    if (userSpesaPrefsDocId) {
      const prefsDoc = mergedDocs.find((d) => d.id === userSpesaPrefsDocId);
      setUserSpesaPrefs(prefsDoc ? parseSpesaUserPrefsDoc(prefsDoc.data) : null);
    }
    const nextList = mapRawHomeArticles(mergedDocs).filter(
      (a) =>
        a.room === SYSTEM_ROOM_GROCERY &&
        !isSpesaSystemDocId(a.id) &&
        Boolean(a.name)
    );
    setSpesaArticles(nextList);
    writeCachedSpesaArticles(nextList);
  }, [simulatedOps, authReady, spesaOwnerUid, userSpesaPrefsDocId]);

  const isPublicNonSpesaTab = activeNav !== 'spesa';

  useEffect(() => {
    if (!authReady || (dataOwnerUid && isHouseOwner) || !publicOwnerUid) return;
    if (!isAppForeground || !isPublicNonSpesaTab) return;

    setReadingsLoading(true);
    const readingsPath = `users/${publicOwnerUid}/energyReadings`;
    const readingsQuery = query(
      collection(db, readingsPath),
      where('ownerId', '==', publicOwnerUid)
    );
    const unsubReadings = onSnapshot(
      readingsQuery,
      (snap) => {
        const currentTodayIso = getLocalTodayIso();
        const list: EnergyReading[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: String(data.ownerId || publicOwnerUid),
              date: String(data.date || ''),
              f1Kwh: Number(data.f1Kwh || 0),
              f2Kwh: Number(data.f2Kwh || 0),
              f3Kwh: Number(data.f3Kwh || 0),
              totalKwh: Number(data.totalKwh || 0),
              peakKw: Number(data.peakKw || 0),
              estimatedCostEur: Number(data.estimatedCostEur || 0),
              source: (data.source as ReadingSource) || 'e-distribuzione-api',
              notes: data.notes ? String(data.notes) : undefined,
            };
          })
          .filter((reading) => reading.date && reading.date <= currentTodayIso);
        setFirestoreReadings(list);
        setReadingsLoading(false);
      },
      (error) => {
        setReadingsLoading(false);
        if (isResilientFirestoreOutage(error)) {
          console.warn('Firestore unavailable/quota for public energyReadings; using local cache.');
          setFirestoreFallbackNotice(
            'Connessione Firestore temporaneamente non disponibile o quota raggiunta: utilizzo della cache locale.'
          );
          const currentTodayIso = getLocalTodayIso();
          try {
            const cached =
              localStorage.getItem(`myhome_readings_cache_${publicOwnerUid}`) ||
              localStorage.getItem('myhome_readings_cache_last');
            if (cached) {
              const parsed = JSON.parse(cached) as EnergyReading[];
              setFirestoreReadings(
                parsed.filter((r) => Boolean(r?.date && r.date <= currentTodayIso))
              );
            }
          } catch {
            // ignore
          }
          return;
        }
        handleFirestoreError(error, OperationType.LIST, readingsPath);
      }
    );

    const climatePath = `users/${publicOwnerUid}/climateLogs`;
    const climateQuery = query(
      collection(db, climatePath),
      where('ownerId', '==', publicOwnerUid)
    );
    const unsubClimate = onSnapshot(
      climateQuery,
      (snap) => {
        const rawDocs: RawDocEntry[] = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
        setClimateLogs(mapRawClimateLogs(rawDocs, publicOwnerUid));
      },
      (error) => {
        if (isResilientFirestoreOutage(error)) {
          console.warn('Firestore unavailable/quota for public climateLogs; using local cache.');
          try {
            const cached = localStorage.getItem(`myhome_climate_cache_${publicOwnerUid}`);
            if (cached) {
              setClimateLogs(JSON.parse(cached) as ClimateSession[]);
            }
          } catch {
            // ignore
          }
          return;
        }
        handleFirestoreError(error, OperationType.LIST, climatePath);
      }
    );

    const publicMappaPath = `users/${publicOwnerUid}/homeArticles/${MAPPA_DOC_ID}`;
    const unsubPublicMappa = onSnapshot(
      doc(db, publicMappaPath),
      (snap) => {
        if (!snap.exists()) {
          setPublicMappaArticle(null);
          if (!snap.metadata.fromCache) {
            setPublicMappaLoaded(true);
          }
          return;
        }
        const parsed = mapRawHomeArticles([{ id: snap.id, data: snap.data() }])[0] || null;
        setPublicMappaArticle(parsed);
        setPublicMappaLoaded(true);
        if (!snap.metadata.fromCache && parsed) {
          const parsedCfg = parseMappaConfigFromArticles([parsed]);
          if (parsedCfg) writeLocalMappaConfig(parsedCfg);
        }
      },
      (error) => {
        if (isResilientFirestoreOutage(error)) {
          console.warn('Firestore unavailable/quota for public mappa state.');
          setPublicMappaLoaded(true);
          return;
        }
        setPublicMappaArticle(null);
        setPublicMappaLoaded(true);
        console.warn('Public mappa state listener warning:', error);
      }
    );

    const publicElectricityBillsPath = `users/${publicOwnerUid}/electricityBills`;
    const publicElectricityBillsQuery = query(
      collection(db, publicElectricityBillsPath),
      where('ownerId', '==', publicOwnerUid)
    );
    const unsubPublicElectricityBills = onSnapshot(
      publicElectricityBillsQuery,
      (snap) => {
        setElectricityBills(
          snap.docs
            .map((d) => {
              const data = d.data();
              return {
                invoiceNumber: String(data.invoiceNumber || ''),
                issueDate: String(data.issueDate || ''),
                sortKey: String(data.sortKey || ''),
                year: Number(data.year || 2025),
                period: String(data.period || ''),
                supplier: String(data.supplier || ''),
                offerName: String(data.offerName || ''),
                kwh: Number(data.kwh || 0),
                punText: String(data.punText || ''),
                variableCostPerKwh: Number(data.variableCostPerKwh || 0),
                canoneTv: Number(data.canoneTv || 0),
                electricityOnly: Number(data.electricityOnly || 0),
                totalPaid: Number(data.totalPaid || 0),
                note: data.note ? String(data.note) : undefined,
                pdfFileKey: data.pdfFileKey ? String(data.pdfFileKey) : '',
              };
            })
            .filter((b) => Boolean(b.pdfFileKey))
        );
      },
      (error) => {
        if (isResilientFirestoreOutage(error)) return;
        console.warn('Public electricityBills listener warning:', error);
      }
    );

    const publicWaterBillsPath = `users/${publicOwnerUid}/waterBills`;
    const publicWaterBillsQuery = query(
      collection(db, publicWaterBillsPath),
      where('ownerId', '==', publicOwnerUid)
    );
    const unsubPublicWaterBills = onSnapshot(
      publicWaterBillsQuery,
      (snap) => {
        setWaterBills(
          snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                invoiceNumber: String(data.invoiceNumber || ''),
                issueDate: String(data.issueDate || ''),
                year: Number(data.year || 2025),
                period: String(data.period || ''),
                cubicMeters: Number(data.cubicMeters || 0),
                fixedCostEur: Number(data.fixedCostEur || 0),
                totalPaid: Number(data.totalPaid || 0),
                note: data.note ? String(data.note) : undefined,
                pdfFileKey: data.pdfFileKey ? String(data.pdfFileKey) : '',
              };
            })
            .filter((b) => Boolean(b.pdfFileKey))
        );
      },
      (error) => {
        if (isResilientFirestoreOutage(error)) return;
        console.warn('Public waterBills listener warning:', error);
      }
    );

    const publicTariBillsPath = `users/${publicOwnerUid}/tariBills`;
    const publicTariBillsQuery = query(
      collection(db, publicTariBillsPath),
      where('ownerId', '==', publicOwnerUid)
    );
    const unsubPublicTariBills = onSnapshot(
      publicTariBillsQuery,
      (snap) => {
        setTariBills(
          snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                noticeNumber: String(data.noticeNumber || ''),
                issueDate: String(data.issueDate || ''),
                dueDate: String(data.dueDate || ''),
                year: Number(data.year || new Date().getFullYear()),
                period: String(data.period || ''),
                supplier: String(data.supplier || 'AcegasApsAmga / TARI'),
                totalPaid: Number(data.totalPaid || 0),
                paid: Boolean(data.paid),
                source: data.source === 'gmail-pdf' ? ('gmail-pdf' as const) : ('manuale' as const),
                note: data.note ? String(data.note) : undefined,
                pdfFileKey: data.pdfFileKey ? String(data.pdfFileKey) : '',
              };
            })
            .filter((b) => Boolean(b.pdfFileKey))
        );
      },
      (error) => {
        if (isResilientFirestoreOutage(error)) return;
        console.warn('Public tariBills listener warning:', error);
      }
    );

    const publicVmcPath = `users/${publicOwnerUid}/vmcDays`;
    const publicVmcQuery = query(
      collection(db, publicVmcPath),
      where('ownerId', '==', publicOwnerUid)
    );
    const unsubPublicVmcDays = onSnapshot(
      publicVmcQuery,
      (snap) => {
        setVmcDays(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: String(data.ownerId || publicOwnerUid),
              date: String(data.date || ''),
              enabled: Boolean(data.enabled),
              note: data.note ? String(data.note) : undefined,
            };
          })
        );
      },
      (error) => {
        if (isResilientFirestoreOutage(error)) return;
        console.warn('Public vmcDays listener warning:', error);
      }
    );

    const publicResearchesPath = `users/${publicOwnerUid}/productResearches`;
    const publicResearchesQuery = query(
      collection(db, publicResearchesPath),
      where('ownerId', '==', publicOwnerUid)
    );
    const unsubPublicResearches = onSnapshot(
      publicResearchesQuery,
      (snap) => {
        setProductResearches(
          snap.docs.map((d) => {
            const data = d.data();
            const createdTs = data.createdAt as { toMillis?: () => number } | undefined;
            const urlStr = String(data.url || '');
            const titleStr = String(data.title || '');
            const normalizedStatus = normalizeResearchStatus(data.status);
            return {
              id: d.id,
              ownerId: String(data.ownerId || publicOwnerUid),
              url: urlStr,
              title: titleStr,
              store: String(data.store || ''),
              category: (data.category as ProductResearchCategory) || 'altro',
              status: normalizedStatus,
              room: resolveResearchRoomWithFallback(
                d.id,
                urlStr,
                data.room ? String(data.room) : undefined,
                titleStr
              ),
              priceEur: typeof data.priceEur === 'number' ? Number(data.priceEur) : undefined,
              paidPriceEur:
                normalizedStatus === 'acquistato' && typeof data.paidPriceEur === 'number'
                  ? Number(data.paidPriceEur)
                  : undefined,
              imageUrl: data.imageUrl ? String(data.imageUrl) : undefined,
              brand: data.brand ? String(data.brand) : undefined,
              color: data.color ? String(data.color) : undefined,
              availableColors: Array.isArray(data.availableColors)
                ? data.availableColors.map((c) => String(c).trim()).filter(Boolean).slice(0, 24)
                : undefined,
              colorImages: sanitizeColorImagesMap(data.colorImages),
              size: data.size ? String(data.size) : undefined,
              availableSizes: Array.isArray(data.availableSizes)
                ? data.availableSizes.map((s) => String(s).trim()).filter(Boolean).slice(0, 24)
                : undefined,
              model: data.model ? String(data.model) : undefined,
              specs: data.specs ? String(data.specs) : undefined,
              notes: data.notes ? String(data.notes) : undefined,
              components: sanitizeProductComponents(data.components),
              desiredComponents: sanitizeProductComponents(data.desiredComponents),
              peripherals: sanitizeProductPeripherals(data.peripherals),
              parentProductId: sanitizeParentProductId(data.parentProductId),
              ...(typeof data.familyWarranty === 'boolean'
                ? { familyWarranty: data.familyWarranty }
                : {}),
              createdAtMs: typeof createdTs?.toMillis === 'function' ? createdTs.toMillis() : 0,
            };
          })
        );
      },
      (error) => {
        if (isResilientFirestoreOutage(error)) return;
        console.warn('Public productResearches listener warning:', error);
      }
    );

    return () => {
      unsubReadings();
      unsubClimate();
      unsubPublicMappa();
      unsubPublicElectricityBills();
      unsubPublicWaterBills();
      unsubPublicTariBills();
      unsubPublicVmcDays();
      unsubPublicResearches();
    };
  }, [authReady, dataOwnerUid, publicOwnerUid, isHouseOwner, isAppForeground, isPublicNonSpesaTab]);

  // Dedicated authoritative DB sync for climate_autopilot_state (active/off) across ALL devices:
  // Maurizio, Roberta, and unauthenticated previews always read the real Firestore document directly,
  // bypassing homeArticles local cache and stale simulated ops, and refresh from server on resume/focus.
  const parseAutopilotDocSnapshot = useCallback(
    (snapId: string, data: DocumentData): ClimateAutopilotConfig | null =>
      articleToClimateAutopilot({
        id: snapId,
        name: String(data.name || ''),
        brand: String(data.brand || ''),
        model: String(data.model || ''),
        category: (data.category as HomeArticleCategory) || 'clima',
        room: String(data.room || SYSTEM_ROOM_CLIMATE_AUTO),
        purchaseDate: data.purchaseDate ? String(data.purchaseDate) : undefined,
        warrantyEnd: data.warrantyEnd ? String(data.warrantyEnd) : undefined,
        familyWarranty: Boolean(data.familyWarranty),
        serialNumber: data.serialNumber ? String(data.serialNumber) : undefined,
        specs: data.specs ? String(data.specs) : undefined,
        notes: data.notes ? String(data.notes) : undefined,
      }),
    []
  );

  const refreshAutopilotFromServer = useCallback(
    async (ownerUid: string, cancelledRef?: { current: boolean }) => {
      if (!ownerUid || isFirestoreQuotaExceededActive()) return;
      const autopilotPath = `users/${ownerUid}/homeArticles/${CLIMATE_AUTOPILOT_DOC_ID}`;
      try {
        const snap = await getDocFromServer(doc(db, autopilotPath));
        if (cancelledRef?.current) return;
        if (!snap.exists()) {
          setLiveCloudAutopilot(null);
        } else {
          setLiveCloudAutopilot(parseAutopilotDocSnapshot(snap.id, snap.data()));
        }
        setLiveCloudAutopilotLoaded(true);
        setLiveCloudAutopilotServerSynced(true);
      } catch (error) {
        if (cancelledRef?.current) return;
        if (isResilientFirestoreOutage(error)) {
          return;
        }
        console.warn('Autopilot server refresh warning:', error);
      }
    },
    [parseAutopilotDocSnapshot]
  );

  useEffect(() => {
    if (!authReady || !autopilotOwnerUid) {
      setLiveCloudAutopilot(null);
      setLiveCloudAutopilotLoaded(false);
      setLiveCloudAutopilotServerSynced(false);
      return;
    }
    if (!isAppForeground) return;

    const cancelledRef = { current: false };
    const autopilotPath = `users/${autopilotOwnerUid}/homeArticles/${CLIMATE_AUTOPILOT_DOC_ID}`;
    const autopilotDocRef = doc(db, autopilotPath);

    const unsubAutopilot = onSnapshot(
      autopilotDocRef,
      (snap) => {
        if (cancelledRef.current) return;
        if (!snap.exists()) {
          if (!snap.metadata.fromCache) {
            setLiveCloudAutopilot(null);
            setLiveCloudAutopilotLoaded(true);
            setLiveCloudAutopilotServerSynced(true);
          }
          return;
        }
        const parsed = parseAutopilotDocSnapshot(snap.id, snap.data());
        setLiveCloudAutopilot(parsed);
        setLiveCloudAutopilotLoaded(true);
        if (!snap.metadata.fromCache) {
          setLiveCloudAutopilotServerSynced(true);
        }
      },
      (error) => {
        if (cancelledRef.current) return;
        if (isResilientFirestoreOutage(error)) {
          console.warn('Firestore unavailable/quota for climate_autopilot_state.');
          return;
        }
        handleFirestoreError(error, OperationType.GET, autopilotPath);
      }
    );

    void refreshAutopilotFromServer(autopilotOwnerUid, cancelledRef);

    const handleResumeRefresh = () => {
      if (document.visibilityState === 'visible') {
        void refreshAutopilotFromServer(autopilotOwnerUid, cancelledRef);
      }
    };
    window.addEventListener('focus', handleResumeRefresh);
    document.addEventListener('visibilitychange', handleResumeRefresh);

    return () => {
      cancelledRef.current = true;
      unsubAutopilot();
      window.removeEventListener('focus', handleResumeRefresh);
      document.removeEventListener('visibilitychange', handleResumeRefresh);
    };
  }, [
    authReady,
    autopilotOwnerUid,
    isAppForeground,
    parseAutopilotDocSnapshot,
    refreshAutopilotFromServer,
  ]);

  useEffect(() => {
    if (!authReady || !autopilotOwnerUid || !isAppForeground) return;
    if (activeNav !== 'consumi' && activeNav !== 'domotica') return;
    const cancelledRef = { current: false };
    void refreshAutopilotFromServer(autopilotOwnerUid, cancelledRef);
    return () => {
      cancelledRef.current = true;
    };
  }, [authReady, autopilotOwnerUid, isAppForeground, activeNav, refreshAutopilotFromServer]);

  useEffect(() => {
    if (!homeArticlesServerSynced) return;
    const syncedMappaCfg = parseMappaConfigFromArticles(homeArticles);
    if (syncedMappaCfg) {
      writeLocalMappaConfig(syncedMappaCfg);
    }
  }, [homeArticles, homeArticlesServerSynced]);

  const readings = useMemo(
    () => firestoreReadings.filter((r) => r.date && r.date <= todayIso),
    [firestoreReadings, todayIso]
  );

  async function handleRunLegacyMigration() {
    if (!user || !dataOwnerUid || migratingDb) return;
    setMigratingDb(true);
    setAuthError(null);
    setMigrationProgress('Avvio migrazione...');
    try {
      const res = await migrateFromLegacyProject(dataOwnerUid, (msg) =>
        setMigrationProgress(msg)
      );
      setGmailNotice({
        tone: 'ok',
        text: `Migrazione completata su gen-lang-client-0721850501: importati ${res.totalDocs} documenti${res.githubExtraReadings > 0 ? ` (+${res.githubExtraReadings} giorni recenti)` : ''}${res.githubExtraBills > 0 ? ` (+${res.githubExtraBills} bollette recenti)` : ''}.`,
      });
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? `Migrazione non completata: ${err.message}`
          : 'Migrazione dal vecchio database non completata.'
      );
    } finally {
      setMigratingDb(false);
      setMigrationProgress(null);
    }
  }

  async function handleImportCsv(items: ParsedReadingInput[]) {
    if (!user || !dataOwnerUid || items.length === 0) return;
    const basePath = `users/${dataOwnerUid}/energyReadings`;
    try {
      // Chunk into batches of 400 to stay safely below Firestore's 500-op limit
      for (let i = 0; i < items.length; i += 400) {
        const chunk = items.slice(i, i + 400);
        const batch = writeBatch(db);
        for (const item of chunk) {
          const docId = `day_${item.date.replace(/-/g, '')}`;
          const estimatedCostEur =
            Math.round(item.totalKwh * effectiveHomeConfig.tariffEurPerKwh * 100) / 100;
          const payload: Record<string, unknown> = {
            ownerId: dataOwnerUid,
            date: item.date,
            f1Kwh: item.f1Kwh,
            f2Kwh: item.f2Kwh,
            f3Kwh: item.f3Kwh,
            totalKwh: item.totalKwh,
            peakKw: item.peakKw,
            estimatedCostEur,
            source: 'e-distribuzione-csv',
            createdAt: serverTimestamp(),
          };
          if (item.notes) {
            payload.notes = item.notes.slice(0, 240);
          }
          batch.set(doc(db, basePath, docId), payload);
        }
        await batch.commit();
      }
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setFirestoreReadings((prev) => {
          const map = new Map(prev.map((r) => [r.date, r]));
          for (const item of items) {
            const docId = `day_${item.date.replace(/-/g, '')}`;
            map.set(item.date, {
              id: docId,
              ownerId: dataOwnerUid,
              date: item.date,
              f1Kwh: item.f1Kwh,
              f2Kwh: item.f2Kwh,
              f3Kwh: item.f3Kwh,
              totalKwh: item.totalKwh,
              peakKw: item.peakKw,
              estimatedCostEur:
                Math.round(item.totalKwh * effectiveHomeConfig.tariffEurPerKwh * 100) / 100,
              source: 'e-distribuzione-csv',
              notes: item.notes ? item.notes.slice(0, 240) : undefined,
            });
          }
          return Array.from(map.values());
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, basePath);
    }
  }

  async function handleClearAllReadings() {
    if (!user || !dataOwnerUid || firestoreReadings.length === 0) return;
    const basePath = `users/${dataOwnerUid}/energyReadings`;
    try {
      for (let i = 0; i < firestoreReadings.length; i += 400) {
        const chunk = firestoreReadings.slice(i, i + 400);
        const batch = writeBatch(db);
        for (const r of chunk) {
          batch.delete(doc(db, basePath, r.id));
        }
        await batch.commit();
      }
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setFirestoreReadings([]);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, basePath);
    }
  }



  function formatFirebaseAuthError(err: unknown, mode: 'primary' | 'gmail'): string {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';
    const message = err instanceof Error ? err.message : String(err ?? '');
    const host =
      typeof window !== 'undefined' && window.location?.hostname
        ? window.location.hostname
        : 'questo dominio';
    const projectId = mode === 'gmail' ? GMAIL_OAUTH_PROJECT_ID : FIREBASE_PROJECT_ID;

    if (code === 'auth/unauthorized-domain' || message.includes('auth/unauthorized-domain')) {
      return `Dominio "${host}" non autorizzato su Firebase Authentication (progetto ${projectId}). Aggiungi "${host}" in Firebase Console -> ${projectId} -> Authentication -> Settings -> Authorized domains.`;
    }
    if (code === 'auth/popup-blocked' || message.includes('auth/popup-blocked')) {
      return `Popup bloccato da Chrome per "${host}". Consenti i popup per questo sito e riprova.`;
    }
    if (
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request' ||
      message.includes('popup-closed-by-user')
    ) {
      return mode === 'gmail'
        ? 'Finestra di autorizzazione Gmail chiusa prima del completamento.'
        : 'Finestra di accesso Google chiusa prima del completamento.';
    }
    if (message) return message;
    return mode === 'gmail'
      ? 'Autorizzazione Gmail non completata.'
      : 'Accesso Google non completato.';
  }

  async function handleSignIn() {
    setAuthError(null);
    try {
      await signInPrimaryOwner();
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err, 'primary'));
    }
  }

  async function handleSignOut() {
    const signingOutUid = user?.uid;
    const houseUidToClear = dataOwnerUid;
    lockVaultCrypto();
    if (signingOutUid) {
      void clearVaultDeviceSession(signingOutUid);
    }
    if (houseUidToClear && houseUidToClear !== signingOutUid) {
      void clearVaultDeviceSession(houseUidToClear);
    }
    clearVaultSessionMetadataCaches();
    syncVaultE2eeContextFromArticles(null, []);
    setVaultHouseOwnerUid(null);
    autoVaultInitAttemptedRef.current = null;
    try {
      const uidsToClean = Array.from(
        new Set([signingOutUid, houseUidToClear].filter((u): u is string => Boolean(u)))
      );
      if (uidsToClean.length > 0) {
        const prefixes = [
          'myhome_articles_cache_',
          'myhome_elec_bills_cache_',
          'myhome_water_bills_cache_',
          'myhome_tari_bills_cache_',
          'myhome_gse_payments_cache_',
          'myhome_ricerche_cache_',
          'myhome_config_cache_',
          'myhome_vmc_cache_',
          'myhome_climate_cache_',
          'myhome_readings_cache_',
        ];
        for (const uidItem of uidsToClean) {
          for (const p of prefixes) {
            localStorage.removeItem(`${p}${uidItem}`);
          }
        }
      }
      localStorage.removeItem('myhome_bill_pod_cache_v1');
    } catch {
      // ignore storage cleanup failure
    }
    await signOut(auth);
  }

  const latestReadingsRef = useRef<EnergyReading[]>(firestoreReadings);
  const latestElecBillsRef = useRef<BillRecord[]>(electricityBills);
  const latestWaterBillsRef = useRef<WaterBillRecord[]>(waterBills);
  const latestTariBillsRef = useRef<TariBillRecord[]>(tariBills);
  const inFlightBillKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    latestReadingsRef.current = firestoreReadings;
  }, [firestoreReadings]);

  useEffect(() => {
    latestElecBillsRef.current = electricityBills;
  }, [electricityBills]);

  useEffect(() => {
    latestWaterBillsRef.current = waterBills;
  }, [waterBills]);

  useEffect(() => {
    latestTariBillsRef.current = tariBills;
  }, [tariBills]);

  const runGmailSyncWithToken = useCallback(
    async (houseOwnerUid: string, token: string) => {
      if (gmailSyncInFlightRef.current) return;
      gmailSyncInFlightRef.current = true;
      setGmailSyncing(true);
      setGmailNotice(null);

      try {
        const existingReadingDates = new Set(
          latestReadingsRef.current
            .map((r) => r.date)
            .filter((d): d is string => Boolean(d))
        );
        const maxExistingDate = latestReadingsRef.current.reduce(
          (max, r) => (r.date && r.date > max ? r.date : max),
          ''
        );
        const elecBasePath = `users/${houseOwnerUid}/electricityBills`;
        const waterBasePath = `users/${houseOwnerUid}/waterBills`;
        const tariBasePath = `users/${houseOwnerUid}/tariBills`;
        const getLiveExistingElecBills = (): BillRecord[] => [
          ...latestElecBillsRef.current,
          ...mapRawElectricityBills(
            mergeSimulatedOpsIntoRawDocs(
              elecBasePath,
              rawSnapshotsRef.current.electricityBills || [],
              { registerBase: false }
            )
          ),
        ];
        const getLiveExistingWaterBills = (): WaterBillRecord[] => [
          ...latestWaterBillsRef.current,
          ...mapRawWaterBills(
            mergeSimulatedOpsIntoRawDocs(
              waterBasePath,
              rawSnapshotsRef.current.waterBills || [],
              { registerBase: false }
            )
          ),
        ];
        const getLiveExistingTariBills = (): TariBillRecord[] => [
          ...latestTariBillsRef.current,
          ...mapRawTariBills(
            mergeSimulatedOpsIntoRawDocs(
              tariBasePath,
              rawSnapshotsRef.current.tariBills || [],
              { registerBase: false }
            )
          ),
        ];

        const existingElectricityBills = getLiveExistingElecBills();
        const existingWaterBills = getLiveExistingWaterBills();
        const existingTariBills = getLiveExistingTariBills();

        const scan = await scanGmailInbox(token, {
          minReadingDateExclusive: maxExistingDate || undefined,
          existingReadingDates,
          existingElectricityBills,
          existingWaterBills,
          existingTariBills,
        });

        // Defensive second-pass deduplication against latest archive state (in case a bill was added during scan)
        const liveElecList = getLiveExistingElecBills();
        const liveWaterList = getLiveExistingWaterBills();
        const liveTariList = getLiveExistingTariBills();
        const liveElecKeys = buildBillIdentityKeySet(
          liveElecList.map((data) => ({ kind: 'luce' as const, data }))
        );
        const liveWaterKeys = buildBillIdentityKeySet(
          liveWaterList.map((data) => ({ kind: 'acqua' as const, data }))
        );
        const liveTariKeys = buildBillIdentityKeySet(
          liveTariList.map((data) => ({ kind: 'tari' as const, data }))
        );
        const liveElecPdfKeys = new Set(
          liveElecList
            .map((b) => (b.pdfFileKey || getElectricityBillFileKey(b.invoiceNumber)).trim())
            .filter(Boolean)
        );
        const liveWaterPdfKeys = new Set(
          liveWaterList
            .map((b) => (b.pdfFileKey || getWaterBillFileKey(b.invoiceNumber)).trim())
            .filter(Boolean)
        );
        const liveTariPdfKeys = new Set(
          liveTariList
            .map((b) => (b.pdfFileKey || getTariBillFileKey(b.noticeNumber)).trim())
            .filter(Boolean)
        );
        let extraIgnoredBills = 0;

        const newElectricityBills = scan.electricityBills.filter((bill) => {
          const pdfKey = getElectricityBillFileKey(bill.invoiceNumber);
          const keys = getBillImportIdentityKeys({ kind: 'luce', data: bill });
          if (liveElecPdfKeys.has(pdfKey) || keys.some((k) => liveElecKeys.has(k))) {
            extraIgnoredBills++;
            return false;
          }
          liveElecPdfKeys.add(pdfKey);
          keys.forEach((k) => liveElecKeys.add(k));
          return true;
        });
        const newWaterBills = scan.waterBills.filter((bill) => {
          const pdfKey = getWaterBillFileKey(bill.invoiceNumber);
          const keys = getBillImportIdentityKeys({ kind: 'acqua', data: bill });
          if (liveWaterPdfKeys.has(pdfKey) || keys.some((k) => liveWaterKeys.has(k))) {
            extraIgnoredBills++;
            return false;
          }
          liveWaterPdfKeys.add(pdfKey);
          keys.forEach((k) => liveWaterKeys.add(k));
          return true;
        });
        const newTariBills = scan.tariBills.filter((bill) => {
          const pdfKey = getTariBillFileKey(bill.noticeNumber);
          const keys = getBillImportIdentityKeys({ kind: 'tari', data: bill });
          if (liveTariPdfKeys.has(pdfKey) || keys.some((k) => liveTariKeys.has(k))) {
            extraIgnoredBills++;
            return false;
          }
          liveTariPdfKeys.add(pdfKey);
          keys.forEach((k) => liveTariKeys.add(k));
          return true;
        });
        const totalIgnoredBills = scan.ignoredBillsCount + extraIgnoredBills;

        const billPdfKeys = [
          ...newElectricityBills.map((bill) => getElectricityBillFileKey(bill.invoiceNumber)),
          ...newWaterBills.map((bill) => getWaterBillFileKey(bill.invoiceNumber)),
          ...newTariBills.map((bill) => getTariBillFileKey(bill.noticeNumber)),
        ];
        const neededPdfKeys = new Set(billPdfKeys);
        const pdfAttachmentsToSave = scan.pdfAttachments.filter((att) => neededPdfKeys.has(att.key));

        if (
          scan.readings.length === 0 &&
          newElectricityBills.length === 0 &&
          newWaterBills.length === 0 &&
          newTariBills.length === 0 &&
          pdfAttachmentsToSave.length === 0
        ) {
          const ignoredParts: string[] = [];
          if (scan.ignoredReadingsCount > 0 && maxExistingDate) {
            ignoredParts.push(`ignorate ${scan.ignoredReadingsCount} giornate già presenti su Firestore`);
          }
          if (totalIgnoredBills > 0) {
            ignoredParts.push(
              totalIgnoredBills === 1
                ? 'ignorata 1 bolletta già presente in archivio'
                : `ignorate ${totalIgnoredBills} bollette già presenti in archivio`
            );
          }
          setGmailNotice({
            tone: 'info',
            text:
              ignoredParts.length > 0
                ? `INBOX Gmail controllata: nessun nuovo dato (${ignoredParts.join(', ')}, 0 scritture DB).`
                : 'INBOX Gmail controllata: nessuna nuova email di consumi o bollette da importare.',
          });
          return;
        }

        const availablePdfKeys = new Set(pdfAttachmentsToSave.map((attachment) => attachment.key));
        if (billPdfKeys.some((key) => !availablePdfKeys.has(key))) {
          throw new Error('Una o più bollette non hanno il PDF originale: non sono state importate.');
        }

        // Archive original PDF binaries on Firestore (chunked, 0 AI credits) + local cache
        if (pdfAttachmentsToSave.length > 0) {
          try {
            for (const pdfAtt of pdfAttachmentsToSave) {
              const pdfBlob = new Blob([new Uint8Array(pdfAtt.bytes)], {
                type: pdfAtt.mimeType || 'application/pdf',
              });
              const saved = await saveVaultFile(
                pdfAtt.key,
                pdfBlob,
                pdfAtt.fileName,
                pdfAtt.mimeType || 'application/pdf',
                houseOwnerUid
              );
              if (!saved.cloudSynced) {
                throw new Error(
                  saved.cloudTooLarge
                    ? `Il PDF "${pdfAtt.fileName}" supera il limite Firebase e la bolletta non è stata importata.`
                    : `Il PDF "${pdfAtt.fileName}" non è stato salvato su Firebase; la bolletta non è stata importata.`
                );
              }
            }
          } catch (error) {
            await deleteVaultFiles(
              pdfAttachmentsToSave.map((attachment) => attachment.key),
              houseOwnerUid
            );
            throw error;
          }
        }

        // 1. Save energy readings to Firestore in <=400-op batches
        if (scan.readings.length > 0) {
          const basePath = `users/${houseOwnerUid}/energyReadings`;
          for (let i = 0; i < scan.readings.length; i += 400) {
            const chunk = scan.readings.slice(i, i + 400);
            const batch = writeBatch(db);
            for (const item of chunk) {
              const docId = `day_${item.date.replace(/-/g, '')}`;
              const estimatedCostEur =
                Math.round(item.totalKwh * effectiveHomeConfig.tariffEurPerKwh * 100) / 100;
              const payload: Record<string, unknown> = {
                ownerId: houseOwnerUid,
                date: item.date.slice(0, 20),
                f1Kwh: item.f1Kwh,
                f2Kwh: item.f2Kwh,
                f3Kwh: item.f3Kwh,
                totalKwh: item.totalKwh,
                peakKw: item.peakKw,
                estimatedCostEur,
                source: 'e-distribuzione-api',
                createdAt: serverTimestamp(),
              };
              if (item.notes) {
                payload.notes = item.notes.slice(0, 240);
              }
              batch.set(doc(db, basePath, docId), payload);
            }
            await batch.commit();
          }
        }

        // 2. Save electricity bills to Firestore
        if (newElectricityBills.length > 0) {
          const elecPath = `users/${houseOwnerUid}/electricityBills`;
          const batch = writeBatch(db);
          for (const b of newElectricityBills) {
            const cleanInv = b.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '');
            const docId = `edison_${cleanInv || Date.now()}`;
            const payload: Record<string, unknown> = {
              ownerId: houseOwnerUid,
              invoiceNumber: b.invoiceNumber.slice(0, 40),
              pdfFileKey: getElectricityBillFileKey(b.invoiceNumber),
              issueDate: b.issueDate.slice(0, 20),
              sortKey: b.sortKey.slice(0, 16),
              year: Number(b.year),
              period: b.period.slice(0, 80),
              supplier: b.supplier.slice(0, 80),
              offerName: b.offerName.slice(0, 100),
              kwh: Number(b.kwh),
              punText: b.punText.slice(0, 60),
              variableCostPerKwh: Number(b.variableCostPerKwh),
              canoneTv: Number(b.canoneTv),
              electricityOnly: Number(b.electricityOnly),
              totalPaid: Number(b.totalPaid),
              createdAt: serverTimestamp(),
            };
            if (b.note) payload.note = b.note.slice(0, 240);
            batch.set(doc(db, elecPath, docId), payload);
          }
          await batch.commit();
        }

        // 3. Save water bills to Firestore
        if (newWaterBills.length > 0) {
          const waterPath = `users/${houseOwnerUid}/waterBills`;
          const batch = writeBatch(db);
          for (const w of newWaterBills) {
            const cleanInv = w.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '');
            const docId = `acegas_${cleanInv || Date.now()}`;
            const payload: Record<string, unknown> = {
              ownerId: houseOwnerUid,
              invoiceNumber: w.invoiceNumber.slice(0, 40),
              pdfFileKey: getWaterBillFileKey(w.invoiceNumber),
              issueDate: w.issueDate.slice(0, 20),
              year: Number(w.year),
              period: w.period.slice(0, 80),
              cubicMeters: Number(w.cubicMeters),
              fixedCostEur: Number(w.fixedCostEur),
              totalPaid: Number(w.totalPaid),
              createdAt: serverTimestamp(),
            };
            if (w.note) payload.note = w.note.slice(0, 240);
            batch.set(doc(db, waterPath, docId), payload);
          }
          await batch.commit();
        }

        // 4. Save TARI bills to Firestore
        if (newTariBills.length > 0) {
          const tariPath = `users/${houseOwnerUid}/tariBills`;
          const batch = writeBatch(db);
          for (const t of newTariBills) {
            const cleanNotice = t.noticeNumber.replace(/[^a-zA-Z0-9_-]/g, '');
            const docId = `tari_${cleanNotice || Date.now()}`;
            const payload: Record<string, unknown> = {
              ownerId: houseOwnerUid,
              noticeNumber: t.noticeNumber.slice(0, 50),
              pdfFileKey: getTariBillFileKey(t.noticeNumber),
              issueDate: (t.issueDate || t.dueDate || '—').slice(0, 20),
              dueDate: (t.dueDate || t.issueDate || '—').slice(0, 20),
              year: Number(t.year),
              period: t.period.slice(0, 80),
              supplier: t.supplier.slice(0, 80),
              totalPaid: Number(t.totalPaid),
              paid: Boolean(t.paid),
              source: 'gmail-pdf',
              createdAt: serverTimestamp(),
            };
            if (t.note) payload.note = t.note.slice(0, 240);
            batch.set(doc(db, tariPath, docId), payload);
          }
          await batch.commit();
        }

        const savedParts: string[] = [];
        if (scan.readings.length > 0) savedParts.push(`${scan.readings.length} giorni consumi`);
        if (newElectricityBills.length > 0) {
          savedParts.push(`${newElectricityBills.length} bollette luce`);
        }
        if (newWaterBills.length > 0) {
          savedParts.push(`${newWaterBills.length} bollette acqua`);
        }
        if (newTariBills.length > 0) savedParts.push(`${newTariBills.length} avvisi TARI`);
        if (pdfAttachmentsToSave.length > 0) {
          savedParts.push(`${pdfAttachmentsToSave.length} PDF archiviati`);
        }

        const skippedParts: string[] = [];
        if (scan.ignoredReadingsCount > 0 && maxExistingDate) {
          skippedParts.push(`ignorati ${scan.ignoredReadingsCount} giorni già salvati fino al ${maxExistingDate}`);
        }
        if (totalIgnoredBills > 0) {
          skippedParts.push(
            totalIgnoredBills === 1
              ? 'ignorata 1 bolletta già presente'
              : `ignorate ${totalIgnoredBills} bollette già presenti`
          );
        }
        const skippedNote = skippedParts.length > 0 ? ` (${skippedParts.join(', ')})` : '';

        if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
          if (scan.readings.length > 0) {
            setFirestoreReadings((prev) => {
              const map = new Map(prev.map((r) => [r.date, r]));
              for (const item of scan.readings) {
                map.set(item.date, {
                  id: `day_${item.date.replace(/-/g, '')}`,
                  ownerId: houseOwnerUid,
                  date: item.date.slice(0, 20),
                  f1Kwh: item.f1Kwh,
                  f2Kwh: item.f2Kwh,
                  f3Kwh: item.f3Kwh,
                  totalKwh: item.totalKwh,
                  peakKw: item.peakKw,
                  estimatedCostEur:
                    Math.round(item.totalKwh * effectiveHomeConfig.tariffEurPerKwh * 100) / 100,
                  source: 'e-distribuzione-api',
                  notes: item.notes ? item.notes.slice(0, 240) : undefined,
                });
              }
              return Array.from(map.values());
            });
          }
          if (newElectricityBills.length > 0) {
            setElectricityBills((prev) => {
              const map = new Map(prev.map((b) => [b.invoiceNumber, b]));
              for (const b of newElectricityBills) {
                map.set(b.invoiceNumber, {
                  ...b,
                  pdfFileKey: getElectricityBillFileKey(b.invoiceNumber),
                });
              }
              return Array.from(map.values());
            });
          }
          if (newWaterBills.length > 0) {
            setWaterBills((prev) => {
              const map = new Map(prev.map((w) => [w.id, w]));
              for (const w of newWaterBills) {
                const wId = `acegas_${w.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '') || Date.now()}`;
                map.set(wId, {
                  ...w,
                  id: wId,
                  pdfFileKey: getWaterBillFileKey(w.invoiceNumber),
                });
              }
              return Array.from(map.values());
            });
          }
          if (newTariBills.length > 0) {
            setTariBills((prev) => {
              const map = new Map(prev.map((t) => [t.id, t]));
              for (const t of newTariBills) {
                const tId = `tari_${t.noticeNumber.replace(/[^a-zA-Z0-9_-]/g, '') || Date.now()}`;
                map.set(tId, {
                  ...t,
                  id: tId,
                  pdfFileKey: getTariBillFileKey(t.noticeNumber),
                });
              }
              return Array.from(map.values());
            });
          }
          setGmailNotice({
            tone: 'info',
            text: `Modalità Test attiva — simulati in locale: ${savedParts.join(', ')}${skippedNote} (0 scritture su Firestore).`,
          });
        } else {
          setGmailNotice({
            tone: 'ok',
            text: `Dati salvati: ${savedParts.join(', ')}${skippedNote}.`,
          });

          const toPrompt = scan.processedMessages.filter(
            (m) => !m.isBill && !skippedTrashIdsRef.current.has(m.id)
          );
          if (toPrompt.length > 0) {
            setPendingTrashMessages(toPrompt);
          }
        }
      } catch (err) {
        if (err instanceof GmailAuthExpiredError) {
          clearGmailAccessToken();
          setGmailToken(null);
          setGmailNotice({
            tone: 'warn',
            text: 'Sessione Gmail scaduta: clicca "Sincronizza Gmail" per ricollegare la casella.',
          });
        } else {
          setGmailNotice({
            tone: 'warn',
            text:
              err instanceof Error
                ? `Errore sincronizzazione Gmail: ${err.message}`
                : 'Errore durante la sincronizzazione Gmail.',
          });
        }
      } finally {
        gmailSyncInFlightRef.current = false;
        setGmailSyncing(false);
      }
    },
    [effectiveHomeConfig.tariffEurPerKwh]
  );

  async function handleManualGmailSync() {
    setAuthError(null);
    let activeUser = user;
    if (!activeUser) {
      try {
        activeUser = await signInPrimaryOwner();
      } catch (err) {
        setAuthError(formatFirebaseAuthError(err, 'primary'));
        return;
      }
    }

    let token = gmailToken || getGmailAccessToken();
    if (!token) {
      try {
        token = await connectGmailAccount();
        if (token) setGmailToken(token);
      } catch (err) {
        setAuthError(formatFirebaseAuthError(err, 'gmail'));
        return;
      }
    }

    const targetOwnerUid =
      dataOwnerUid ||
      (HOUSEHOLD_OWNER_EMAILS.has((activeUser.email || '').trim().toLowerCase())
        ? publicOwnerUid || activeUser.uid
        : activeUser.uid);

    if (!activeUser || !targetOwnerUid || !token) {
      setGmailNotice({
        tone: 'warn',
        text: 'Accesso Gmail non ottenuto: riprova a collegare la casella.',
      });
      return;
    }

    await runGmailSyncWithToken(targetOwnerUid, token);
  }

  async function handleConfirmTrashMessages() {
    const token = gmailToken || getGmailAccessToken();
    if (!token || pendingTrashMessages.length === 0) {
      setPendingTrashMessages([]);
      return;
    }
    setTrashingEmails(true);
    try {
      const count = await trashGmailMessages(
        token,
        pendingTrashMessages.map((m) => m.id)
      );
      setPendingTrashMessages([]);
      setGmailNotice({
        tone: 'ok',
        text: `Spostate ${count} email nel Cestino di Gmail dopo il salvataggio su Firestore.`,
      });
    } catch (err) {
      if (err instanceof GmailAuthExpiredError) {
        clearGmailAccessToken();
        setGmailToken(null);
      }
      setGmailNotice({
        tone: 'warn',
        text:
          err instanceof Error
            ? `Impossibile spostare nel Cestino: ${err.message}`
            : 'Errore spostamento email nel Cestino.',
      });
    } finally {
      setTrashingEmails(false);
    }
  }

  function handleKeepMessagesInInbox() {
    for (const m of pendingTrashMessages) {
      skippedTrashIdsRef.current.add(m.id);
    }
    setPendingTrashMessages([]);
  }

  function buildAutopilotCombinationSignature(cfg: ClimateAutopilotConfig): string {
    const slotsKey = getAutopilotSlots(cfg).map(formatTimeSlotString).join(',');
    const sortedRooms = [...cfg.rooms].sort().join(',');
    const isPA = isPresenceScheduleSession(cfg);
    const paSig = isPA
      ? `|PA:${roomTempMapsSignature(
          cfg.rooms,
          cfg.presenceRoomTemps,
          cfg.absenceRoomTemps,
          cfg.targetTemp
        )}`
      : '';
    const notesKey = (cfg.notes || '').trim();
    return `${cfg.startDate}:${cfg.mode}:${isPA ? 'pa' : 'std'}:${slotsKey}:${
      cfg.vmcMax ? 1 : 0
    }:${cfg.targetTemp}:${sortedRooms}:${notesKey}${paSig}`;
  }

  function buildAutopilotSyncKey(
    uid: string,
    dateIso: string,
    cfg: ClimateAutopilotConfig,
    missingCount: number
  ): string {
    return `${uid}:${dateIso}:${missingCount}:${buildAutopilotCombinationSignature(cfg)}`;
  }

  function buildCoupledAutopilotUpdate(
    uid: string,
    nextTodaySessions: ClimateSession[],
    overrideVmcToday?: boolean
  ) {
    // Never silently re-activate a turned-off autopilot from log edits, pastes, or VMC toggles.
    // Explicit activation must go through handleActivateClimateAutopilot.
    if (!climateAutopilot?.active) {
      return null;
    }

    let nextCfg: ClimateAutopilotConfig | null = null;
    if (nextTodaySessions.length > 0) {
      const primary = nextTodaySessions[0];
      const slots = getDayEffectiveSlots(nextTodaySessions);
      const firstSlot = slots[0] || { startTime: primary.startTime, endTime: primary.endTime };
      const lastSlot = slots[slots.length - 1] || firstSlot;
      const mergedRooms = Array.from(new Set(nextTodaySessions.flatMap((s) => s.rooms)));
      const effectiveRooms =
        mergedRooms.length > 0
          ? mergedRooms
          : climateAutopilot.rooms.length
            ? climateAutopilot.rooms
            : (['salone', 'roberta', 'matrimoniale', 'maurizio'] as RoomId[]);
      const resolvedVmc =
        typeof overrideVmcToday === 'boolean'
          ? overrideVmcToday
          : Boolean(vmcDaysMap.get(todayIso) || nextTodaySessions.some((s) => s.vmcMax));
      const cleanNote = primary.notes?.replace(/^Auto\s*·\s*/i, '').trim();
      const startDate =
        climateAutopilot.startDate <= todayIso ? climateAutopilot.startDate : todayIso;
      const isPA = isPresenceScheduleSession(primary);
      const paMaps = isPA
        ? getSessionRoomTempMaps({ ...primary, rooms: effectiveRooms })
        : null;
      nextCfg = {
        active: true,
        mode: primary.mode,
        scheduleKind: isPA ? 'presenza_assenza' : undefined,
        startTime: firstSlot.startTime,
        endTime: lastSlot.endTime,
        timeSlots: slots,
        vmcMax: resolvedVmc,
        targetTemp: primary.targetTemp,
        presenceRoomTemps: paMaps?.presenceRoomTemps,
        absenceRoomTemps: paMaps?.absenceRoomTemps,
        rooms: effectiveRooms,
        startDate,
        lastAppliedDate: todayIso,
        notes:
          cleanNote && cleanNote !== 'Combinazione automatica giornaliera'
            ? cleanNote
            : climateAutopilot.notes,
      };
    } else {
      nextCfg = {
        ...climateAutopilot,
        active: false,
        lastAppliedDate: addDaysIso(todayIso, -1),
      };
    }

    const artPayload = climateAutopilotToArticlePayload(nextCfg);
    const statePayload: Record<string, unknown> = {
      ownerId: uid,
      name: artPayload.name.slice(0, 80),
      brand: artPayload.brand.slice(0, 60),
      model: artPayload.model.slice(0, 80),
      category: artPayload.category,
      room: artPayload.room.slice(0, 60),
      familyWarranty: Boolean(nextCfg.active),
      createdAt: serverTimestamp(),
    };
    if (artPayload.purchaseDate) statePayload.purchaseDate = artPayload.purchaseDate.slice(0, 20);
    if (artPayload.warrantyEnd) statePayload.warrantyEnd = artPayload.warrantyEnd.slice(0, 20);
    if (artPayload.serialNumber) statePayload.serialNumber = artPayload.serialNumber.slice(0, 80);
    if (artPayload.specs) statePayload.specs = artPayload.specs.slice(0, 240);
    if (artPayload.notes) statePayload.notes = artPayload.notes.slice(0, 240);

    return {
      cfg: nextCfg,
      artPayload,
      statePayload,
      statePath: `users/${uid}/homeArticles/${CLIMATE_AUTOPILOT_DOC_ID}`,
      syncKey: nextCfg.active ? buildAutopilotSyncKey(uid, todayIso, nextCfg, 0) : null,
    };
  }

  async function handleAddClimateLog(
    session: Omit<ClimateSession, 'id' | 'ownerId'>
  ) {
    if (!user || !dataOwnerUid) return;
    const basePath = `users/${dataOwnerUid}/climateLogs`;
    const docId = `log_${session.date.replace(/-/g, '')}_${Date.now()}`;
    const isPA = isPresenceScheduleSession(session);
    const paMaps = isPA ? getSessionRoomTempMaps(session) : null;
    const payload: Record<string, unknown> = {
      ownerId: dataOwnerUid,
      date: session.date,
      mode: session.mode,
      startTime: session.startTime,
      endTime: session.endTime,
      vmcMax: Boolean(session.vmcMax),
      targetTemp: session.targetTemp,
      rooms: session.rooms,
      createdAt: serverTimestamp(),
    };
    if (isPA && paMaps) {
      payload.scheduleKind = 'presenza_assenza';
      payload.presenceRoomTemps = paMaps.presenceRoomTemps;
      payload.absenceRoomTemps = paMaps.absenceRoomTemps;
    }
    if (Array.isArray(session.timeSlots) && session.timeSlots.length > 1) {
      payload.timeSlots = session.timeSlots.slice(0, 6);
    }
    if (session.notes) {
      payload.notes = session.notes.slice(0, 240);
    }
    const vmcDocId = `vmc_${session.date.replace(/-/g, '')}`;
    const vmcDocPath = `users/${dataOwnerUid}/vmcDays/${vmcDocId}`;
    const currentVmcEntry = vmcDays.find((v) => v.date === session.date);
    const currentVmcEnabled = currentVmcEntry ? Boolean(currentVmcEntry.enabled) : false;
    const desiredVmc = Boolean(session.vmcMax);
    const shouldWriteVmc =
      typeof session.vmcMax === 'boolean' && desiredVmc !== currentVmcEnabled;

    const newSessionObj: ClimateSession = {
      id: docId,
      ownerId: dataOwnerUid,
      ...session,
      ...(isPA && paMaps
        ? {
            scheduleKind: 'presenza_assenza' as const,
            presenceRoomTemps: paMaps.presenceRoomTemps,
            absenceRoomTemps: paMaps.absenceRoomTemps,
          }
        : {}),
    };
    const coupled =
      session.date === todayIso
        ? buildCoupledAutopilotUpdate(
            dataOwnerUid,
            [...climateLogs.filter((l) => l.date === todayIso), newSessionObj],
            typeof session.vmcMax === 'boolean' ? desiredVmc : undefined
          )
        : null;

    try {
      setSimulatedOpDetailHint(`${basePath}/${docId}`, {
        title: `${session.mode} · ${session.date}`,
        actionLabel: 'Nuova sessione',
        changedFields: ['__new__'],
        changedDetails: [
          `Modalità: ${session.mode}`,
          `Orario: ${session.startTime}–${session.endTime}`,
          isPA ? 'Profilo: Presenza / Assenza per stanza' : `Target: ${session.targetTemp}°C`,
        ],
      });

      if (shouldWriteVmc || coupled) {
        const batch = writeBatch(db);
        batch.set(doc(db, basePath, docId), payload);
        if (shouldWriteVmc) {
          batch.set(doc(db, vmcDocPath), {
            ownerId: dataOwnerUid,
            date: session.date,
            enabled: desiredVmc,
            createdAt: serverTimestamp(),
          });
        }
        if (coupled) {
          lastAutopilotSyncKeyRef.current = coupled.syncKey;
          batch.set(doc(db, coupled.statePath), coupled.statePayload);
        }
        await batch.commit();
      } else {
        await setDoc(doc(db, basePath, docId), payload);
      }

      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setClimateLogs((prev) =>
          prev.some((l) => l.id === docId) ? prev : [...prev, newSessionObj]
        );
        if (shouldWriteVmc) {
          setVmcDays((prev) => {
            const filtered = prev.filter((v) => v.date !== session.date);
            return [
              ...filtered,
              { id: vmcDocId, ownerId: dataOwnerUid, date: session.date, enabled: desiredVmc },
            ];
          });
        }
        if (coupled) {
          setHomeArticles((prev) => {
            const rest = prev.filter((a) => a.id !== CLIMATE_AUTOPILOT_DOC_ID);
            return [
              ...rest,
              { ...coupled.artPayload, id: CLIMATE_AUTOPILOT_DOC_ID, familyWarranty: coupled.cfg.active },
            ];
          });
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${basePath}/${docId}`);
    }
  }

  async function handleUpdateClimateLog(
    id: string,
    session: Omit<ClimateSession, 'id' | 'ownerId'>
  ) {
    if (!user || !dataOwnerUid) return;
    const path = `users/${dataOwnerUid}/climateLogs/${id}`;
    const prevLog = climateLogs.find((l) => l.id === id);
    const isPA = isPresenceScheduleSession(session);
    const paMaps = isPA ? getSessionRoomTempMaps(session) : null;
    const normalizedSession: Omit<ClimateSession, 'id' | 'ownerId'> = {
      ...session,
      scheduleKind: isPA ? 'presenza_assenza' : undefined,
      presenceRoomTemps: isPA && paMaps ? paMaps.presenceRoomTemps : undefined,
      absenceRoomTemps: isPA && paMaps ? paMaps.absenceRoomTemps : undefined,
    };
    const payload: Record<string, unknown> = prevLog
      ? {
          ownerId: dataOwnerUid,
          date: session.date,
          mode: session.mode,
          scheduleKind: isPA ? 'presenza_assenza' : deleteField(),
          startTime: session.startTime,
          endTime: session.endTime,
          timeSlots:
            Array.isArray(session.timeSlots) && session.timeSlots.length > 1
              ? session.timeSlots.slice(0, 6)
              : deleteField(),
          vmcMax: Boolean(session.vmcMax),
          targetTemp: session.targetTemp,
          presenceRoomTemps: isPA && paMaps ? paMaps.presenceRoomTemps : deleteField(),
          absenceRoomTemps: isPA && paMaps ? paMaps.absenceRoomTemps : deleteField(),
          rooms: session.rooms,
          notes:
            session.notes && session.notes.trim()
              ? session.notes.trim().slice(0, 240)
              : deleteField(),
        }
      : {
          ownerId: dataOwnerUid,
          date: session.date,
          mode: session.mode,
          startTime: session.startTime,
          endTime: session.endTime,
          vmcMax: Boolean(session.vmcMax),
          targetTemp: session.targetTemp,
          rooms: session.rooms,
          createdAt: serverTimestamp(),
          ...(isPA && paMaps
            ? {
                scheduleKind: 'presenza_assenza',
                presenceRoomTemps: paMaps.presenceRoomTemps,
                absenceRoomTemps: paMaps.absenceRoomTemps,
              }
            : {}),
          ...(Array.isArray(session.timeSlots) && session.timeSlots.length > 1
            ? { timeSlots: session.timeSlots.slice(0, 6) }
            : {}),
          ...(session.notes && session.notes.trim()
            ? { notes: session.notes.trim().slice(0, 240) }
            : {}),
        };
    const climateDetails: string[] = [];
    const climateFields: string[] = [];
    if (prevLog) {
      if (prevLog.mode !== session.mode) {
        climateFields.push('mode');
        climateDetails.push(`Modalità: ${prevLog.mode} → ${session.mode}`);
      }
      if (prevLog.startTime !== session.startTime || prevLog.endTime !== session.endTime) {
        climateFields.push('time');
        climateDetails.push(`Orario: ${session.startTime}–${session.endTime}`);
      }
      if (prevLog.targetTemp !== session.targetTemp || isPA !== isPresenceScheduleSession(prevLog)) {
        climateFields.push('targetTemp');
        climateDetails.push(
          isPA
            ? 'Profilo stanze Presenza / Assenza aggiornato'
            : `Target: ${prevLog.targetTemp}°C → ${session.targetTemp}°C`
        );
      }
      if (Boolean(prevLog.vmcMax) !== Boolean(session.vmcMax)) {
        climateFields.push('vmcMax');
        climateDetails.push(`VMC Max: ${session.vmcMax ? 'Attiva' : 'Spenta'}`);
      }
    }
    const vmcDocId = `vmc_${session.date.replace(/-/g, '')}`;
    const vmcDocPath = `users/${dataOwnerUid}/vmcDays/${vmcDocId}`;
    const currentVmcEntry = vmcDays.find((v) => v.date === session.date);
    const currentVmcEnabled = currentVmcEntry ? Boolean(currentVmcEntry.enabled) : false;
    const desiredVmc = Boolean(session.vmcMax);
    const shouldWriteVmc =
      typeof session.vmcMax === 'boolean' && desiredVmc !== currentVmcEnabled;

    const touchesToday = session.date === todayIso || prevLog?.date === todayIso;
    const nextTodaySessions = touchesToday
      ? [
          ...climateLogs.filter((l) => l.id !== id && l.date === todayIso),
          ...(session.date === todayIso
            ? [{ id, ownerId: dataOwnerUid, ...normalizedSession }]
            : []),
        ]
      : [];
    const coupled = touchesToday
      ? buildCoupledAutopilotUpdate(
          dataOwnerUid,
          nextTodaySessions,
          session.date === todayIso && typeof session.vmcMax === 'boolean'
            ? desiredVmc
            : undefined
        )
      : null;

    try {
      setSimulatedOpDetailHint(path, {
        title: `${session.mode} · ${session.date}`,
        actionLabel: 'Modifica',
        changedFields: climateFields.length > 0 ? climateFields : undefined,
        changedDetails: climateDetails.length > 0 ? climateDetails : undefined,
      });

      if (shouldWriteVmc || coupled) {
        const batch = writeBatch(db);
        if (prevLog) {
          batch.set(doc(db, path), payload, { merge: true });
        } else {
          batch.set(doc(db, path), payload);
        }
        if (shouldWriteVmc) {
          batch.set(doc(db, vmcDocPath), {
            ownerId: dataOwnerUid,
            date: session.date,
            enabled: desiredVmc,
            createdAt: serverTimestamp(),
          });
        }
        if (coupled) {
          lastAutopilotSyncKeyRef.current = coupled.syncKey;
          batch.set(doc(db, coupled.statePath), coupled.statePayload);
        }
        await batch.commit();
      } else if (prevLog) {
        await setDoc(doc(db, path), payload, { merge: true });
      } else {
        await setDoc(doc(db, path), payload);
      }

      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setClimateLogs((prev) =>
          prev.some((log) => log.id === id)
            ? prev.map((log) => (log.id === id ? { ...log, ...normalizedSession } : log))
            : [...prev, { id, ownerId: dataOwnerUid, ...normalizedSession }]
        );
        if (shouldWriteVmc) {
          setVmcDays((prev) => {
            const filtered = prev.filter((v) => v.date !== session.date);
            return [
              ...filtered,
              { id: vmcDocId, ownerId: dataOwnerUid, date: session.date, enabled: desiredVmc },
            ];
          });
        }
        if (coupled) {
          setHomeArticles((prev) => {
            const rest = prev.filter((a) => a.id !== CLIMATE_AUTOPILOT_DOC_ID);
            return [
              ...rest,
              { ...coupled.artPayload, id: CLIMATE_AUTOPILOT_DOC_ID, familyWarranty: coupled.cfg.active },
            ];
          });
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async function handleDeleteClimateLog(id: string) {
    if (!user || !dataOwnerUid) return;
    const path = `users/${dataOwnerUid}/climateLogs/${id}`;
    const existingLog = climateLogs.find((l) => l.id === id);
    if (existingLog) {
      setSimulatedOpTitleHint(path, `${existingLog.mode} · ${existingLog.date}`);
    }

    const vmcDocId = existingLog ? `vmc_${existingLog.date.replace(/-/g, '')}` : '';
    const vmcPath = existingLog ? `users/${dataOwnerUid}/vmcDays/${vmcDocId}` : '';
    const otherLogsOnDate = existingLog
      ? climateLogs.filter((l) => l.id !== id && l.date === existingLog.date)
      : [];
    const currentVmcEntry = existingLog
      ? vmcDays.find((v) => v.date === existingLog.date)
      : undefined;
    const baseHadVmc = vmcPath ? hasRegisteredBaseDoc(vmcPath) : false;
    const baseVmcData = baseHadVmc && vmcPath ? getRegisteredBaseDocData(vmcPath) : undefined;
    const baseVmcEnabled = Boolean(baseVmcData?.enabled);

    const otherHasVmc = otherLogsOnDate.some((l) => Boolean(l.vmcMax));
    const localVmcFallback = isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive();
    const shouldDeleteLocalVmc = Boolean(
      localVmcFallback &&
        existingLog &&
        !otherHasVmc &&
        currentVmcEntry &&
        !baseHadVmc &&
        Boolean(existingLog.vmcMax)
    );
    const shouldRestoreBaseVmc = Boolean(
      localVmcFallback &&
        existingLog &&
        !otherHasVmc &&
        currentVmcEntry &&
        baseHadVmc &&
        Boolean(currentVmcEntry.enabled) !== baseVmcEnabled
    );

    const touchesToday = existingLog?.date === todayIso;
    const autopilotPath = `users/${dataOwnerUid}/homeArticles/${CLIMATE_AUTOPILOT_DOC_ID}`;
    const baseHadAutopilot = touchesToday && localVmcFallback ? hasRegisteredBaseDoc(autopilotPath) : false;
    const baseAutopilotData =
      baseHadAutopilot ? getRegisteredBaseDocData(autopilotPath) : undefined;
    const shouldDeleteLocalAutopilot = Boolean(
      touchesToday &&
        localVmcFallback &&
        otherLogsOnDate.length === 0 &&
        !baseHadAutopilot &&
        climateAutopilot
    );
    const shouldRestoreBaseAutopilot = Boolean(
      touchesToday &&
        localVmcFallback &&
        otherLogsOnDate.length === 0 &&
        baseHadAutopilot &&
        baseAutopilotData &&
        !Boolean(baseAutopilotData.familyWarranty) &&
        climateAutopilot?.active
    );
    const coupled =
      touchesToday && !shouldDeleteLocalAutopilot && !shouldRestoreBaseAutopilot
        ? buildCoupledAutopilotUpdate(dataOwnerUid, otherLogsOnDate)
        : null;

    try {
      if (
        shouldDeleteLocalVmc ||
        shouldRestoreBaseVmc ||
        shouldDeleteLocalAutopilot ||
        shouldRestoreBaseAutopilot ||
        coupled
      ) {
        const batch = writeBatch(db);
        batch.delete(doc(db, path));
        if (shouldDeleteLocalVmc) {
          batch.delete(doc(db, vmcPath));
        } else if (shouldRestoreBaseVmc) {
          batch.set(doc(db, vmcPath), {
            ownerId: dataOwnerUid,
            date: existingLog!.date,
            enabled: baseVmcEnabled,
            createdAt: serverTimestamp(),
          });
        }
        if (shouldDeleteLocalAutopilot) {
          batch.delete(doc(db, autopilotPath));
        } else if (shouldRestoreBaseAutopilot && baseAutopilotData) {
          const restorePayload: Record<string, unknown> = { ...baseAutopilotData };
          delete restorePayload.updatedAt;
          restorePayload.createdAt = serverTimestamp();
          batch.set(doc(db, autopilotPath), restorePayload);
        } else if (coupled) {
          lastAutopilotSyncKeyRef.current = coupled.syncKey;
          batch.set(doc(db, coupled.statePath), coupled.statePayload);
        }
        await batch.commit();
      } else {
        await deleteDoc(doc(db, path));
      }

      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setClimateLogs((prev) => prev.filter((l) => l.id !== id));
        if (shouldDeleteLocalVmc && existingLog) {
          setVmcDays((prev) => prev.filter((v) => v.date !== existingLog.date));
        } else if (shouldRestoreBaseVmc && existingLog) {
          setVmcDays((prev) =>
            prev.map((v) =>
              v.date === existingLog.date ? { ...v, enabled: baseVmcEnabled } : v
            )
          );
        }
        if (shouldDeleteLocalAutopilot) {
          setHomeArticles((prev) => prev.filter((a) => a.id !== CLIMATE_AUTOPILOT_DOC_ID));
        } else if (shouldRestoreBaseAutopilot && baseAutopilotData) {
          const restoredArticles = mapRawHomeArticles([
            { id: CLIMATE_AUTOPILOT_DOC_ID, data: baseAutopilotData },
          ]);
          if (restoredArticles[0]) {
            setHomeArticles((prev) => [
              ...prev.filter((a) => a.id !== CLIMATE_AUTOPILOT_DOC_ID),
              restoredArticles[0],
            ]);
          }
        } else if (coupled) {
          setHomeArticles((prev) => {
            const rest = prev.filter((a) => a.id !== CLIMATE_AUTOPILOT_DOC_ID);
            return [
              ...rest,
              { ...coupled.artPayload, id: CLIMATE_AUTOPILOT_DOC_ID, familyWarranty: coupled.cfg.active },
            ];
          });
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  async function handleToggleVmcDays(dates: string[], enabled: boolean) {
    if (!user || !dataOwnerUid || dates.length === 0) return;
    const validDates = Array.from(
      new Set(dates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))
    );
    if (validDates.length === 0) return;
    const vmcPath = `users/${dataOwnerUid}/vmcDays`;
    const todayLogsUpdated = validDates.includes(todayIso)
      ? climateLogs
          .filter((l) => l.date === todayIso)
          .map((l) => ({ ...l, vmcMax: Boolean(enabled) }))
      : [];
    const coupled =
      todayLogsUpdated.length > 0
        ? buildCoupledAutopilotUpdate(dataOwnerUid, todayLogsUpdated, Boolean(enabled))
        : null;

    try {
      const batch = writeBatch(db);
      for (const dateIso of validDates) {
        const docId = `vmc_${dateIso.replace(/-/g, '')}`;
        batch.set(doc(db, vmcPath, docId), {
          ownerId: dataOwnerUid,
          date: dateIso,
          enabled: Boolean(enabled),
          createdAt: serverTimestamp(),
        });
        for (const log of climateLogs.filter((l) => l.date === dateIso)) {
          batch.set(
            doc(db, `users/${dataOwnerUid}/climateLogs`, log.id),
            { vmcMax: Boolean(enabled) },
            { merge: true }
          );
        }
      }
      if (coupled) {
        lastAutopilotSyncKeyRef.current = coupled.syncKey;
        batch.set(doc(db, coupled.statePath), coupled.statePayload);
      }
      await batch.commit();
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        const dateSet = new Set(validDates);
        setVmcDays((prev) => {
          const kept = prev.filter((v) => !dateSet.has(v.date));
          const added = validDates.map((d) => ({
            id: `vmc_${d.replace(/-/g, '')}`,
            ownerId: dataOwnerUid,
            date: d,
            enabled: Boolean(enabled),
          }));
          return [...kept, ...added];
        });
        setClimateLogs((prev) =>
          prev.map((l) => (dateSet.has(l.date) ? { ...l, vmcMax: Boolean(enabled) } : l))
        );
        if (coupled) {
          setHomeArticles((prev) => {
            const rest = prev.filter((a) => a.id !== CLIMATE_AUTOPILOT_DOC_ID);
            return [
              ...rest,
              { ...coupled.artPayload, id: CLIMATE_AUTOPILOT_DOC_ID, familyWarranty: coupled.cfg.active },
            ];
          });
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, vmcPath);
    }
  }

  async function handleAddProductResearch(
    item: Omit<ProductResearchRecord, 'id' | 'ownerId' | 'createdAtMs'>
  ): Promise<string> {
    if (!user || !dataOwnerUid) throw new Error('Accedi con Google per salvare i prodotti.');
    const urlTrim = item.url.trim().slice(0, 1000);
    if (!/^https?:\/\/.+/.test(urlTrim)) {
      throw new Error('Link non valido: deve iniziare con http:// o https://.');
    }
    const basePath = `users/${dataOwnerUid}/productResearches`;
    const docId = `res_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const normalizedRoom = normalizeResearchRoom(item.room);
    const payload: Record<string, unknown> = {
      ownerId: dataOwnerUid,
      url: urlTrim,
      title: item.title.trim().slice(0, 160),
      store: item.store.trim().slice(0, 60),
      category: item.category,
      status: normalizeResearchStatus(item.status),
      createdAt: serverTimestamp(),
    };
    if (normalizedRoom) {
      payload.room = normalizedRoom;
    }
    const cleanColors = Array.isArray(item.availableColors)
      ? Array.from(
          new Set(
            item.availableColors
              .map((c) => String(c).trim().slice(0, 60))
              .filter(Boolean)
          )
        ).slice(0, 24)
      : [];
    const cleanSizes = Array.isArray(item.availableSizes)
      ? Array.from(
          new Set(
            item.availableSizes
              .map((s) => String(s).trim().slice(0, 60))
              .filter(Boolean)
          )
        ).slice(0, 24)
      : [];
    if (typeof item.priceEur === 'number' && Number.isFinite(item.priceEur) && item.priceEur >= 0) {
      payload.priceEur = Math.min(1000000, Math.round(item.priceEur * 100) / 100);
    }
    if (
      payload.status === 'acquistato' &&
      typeof item.paidPriceEur === 'number' &&
      Number.isFinite(item.paidPriceEur) &&
      item.paidPriceEur >= 0
    ) {
      payload.paidPriceEur = Math.min(1000000, Math.round(item.paidPriceEur * 100) / 100);
    }
    if (item.imageUrl && /^https?:\/\/.+/.test(item.imageUrl.trim())) {
      payload.imageUrl = item.imageUrl.trim().slice(0, 1000);
    }
    const cleanColorImages = sanitizeColorImagesMap(item.colorImages);
    if (item.brand && item.brand.trim()) {
      payload.brand = item.brand.trim().slice(0, 60);
    }
    if (item.color && item.color.trim()) {
      payload.color = item.color.trim().slice(0, 60);
    }
    if (cleanColors.length > 0) {
      payload.availableColors = cleanColors;
    }
    if (cleanColorImages) {
      payload.colorImages = cleanColorImages;
    }
    if (item.size && item.size.trim()) {
      payload.size = item.size.trim().slice(0, 60);
    }
    if (cleanSizes.length > 0) {
      payload.availableSizes = cleanSizes;
    }
    if (item.model && item.model.trim()) {
      payload.model = item.model.trim().slice(0, 80);
    }
    if (item.specs && item.specs.trim()) {
      payload.specs = item.specs.trim().slice(0, 2000);
    }
    if (item.notes && item.notes.trim()) {
      payload.notes = item.notes.trim().slice(0, 400);
    }
    const cleanComponents = sanitizeProductComponents(item.components);
    if (cleanComponents) {
      payload.components = cleanComponents;
    }
    const cleanDesiredComponents = sanitizeProductComponents(item.desiredComponents);
    if (cleanDesiredComponents) {
      payload.desiredComponents = cleanDesiredComponents;
    }
    const cleanPeripherals = sanitizeProductPeripherals(item.peripherals);
    if (cleanPeripherals) {
      payload.peripherals = cleanPeripherals;
    }
    const cleanParentProductId = sanitizeParentProductId(item.parentProductId);
    if (cleanParentProductId && cleanParentProductId !== docId) {
      payload.parentProductId = cleanParentProductId;
    }
    const resolvedFamilyWarranty =
      typeof item.familyWarranty === 'boolean'
        ? item.familyWarranty
        : isDefaultExtraFamilyProduct(item);
    if (typeof item.familyWarranty === 'boolean' || resolvedFamilyWarranty) {
      payload.familyWarranty = resolvedFamilyWarranty;
    }
    try {
      const newDiff = diffProductResearchFields(undefined, {
        ...item,
        url: urlTrim,
        title: String(payload.title),
        store: String(payload.store),
        status: payload.status as ProductResearchStatus,
        room: normalizedRoom,
        priceEur: typeof payload.priceEur === 'number' ? payload.priceEur : undefined,
        paidPriceEur:
          typeof payload.paidPriceEur === 'number' ? payload.paidPriceEur : undefined,
        imageUrl: typeof payload.imageUrl === 'string' ? payload.imageUrl : undefined,
        brand: typeof payload.brand === 'string' ? payload.brand : undefined,
        color: typeof payload.color === 'string' ? payload.color : undefined,
        availableColors: cleanColors.length > 0 ? cleanColors : undefined,
        colorImages: cleanColorImages || undefined,
        size: typeof payload.size === 'string' ? payload.size : undefined,
        availableSizes: cleanSizes.length > 0 ? cleanSizes : undefined,
        model: typeof payload.model === 'string' ? payload.model : undefined,
        specs: typeof payload.specs === 'string' ? payload.specs : undefined,
        notes: typeof payload.notes === 'string' ? payload.notes : undefined,
        components: cleanComponents,
        desiredComponents: cleanDesiredComponents,
        peripherals: cleanPeripherals,
        parentProductId: cleanParentProductId && cleanParentProductId !== docId ? cleanParentProductId : undefined,
        familyWarranty:
          typeof payload.familyWarranty === 'boolean' ? payload.familyWarranty : undefined,
      });
      setSimulatedOpDetailHint(`${basePath}/${docId}`, {
        title: String(payload.title),
        actionLabel: 'Nuovo prodotto',
        groupKey: `research:${docId}`,
        groupSection: 'Prodotti',
        groupTitle: String(payload.title),
        changedFields: newDiff.changedFields,
        changedDetails: newDiff.changedDetails,
      });
      await setDoc(doc(db, basePath, docId), payload);
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        const newResearch: ProductResearchRecord = {
          id: docId,
          ownerId: dataOwnerUid,
          url: urlTrim,
          title: String(payload.title),
          store: String(payload.store),
          category: item.category,
          status: payload.status as ProductResearchStatus,
          room: normalizedRoom,
          priceEur: typeof payload.priceEur === 'number' ? payload.priceEur : undefined,
          paidPriceEur:
            typeof payload.paidPriceEur === 'number' ? payload.paidPriceEur : undefined,
          imageUrl: typeof payload.imageUrl === 'string' ? payload.imageUrl : undefined,
          brand: typeof payload.brand === 'string' ? payload.brand : undefined,
          color: typeof payload.color === 'string' ? payload.color : undefined,
          availableColors: cleanColors.length > 0 ? cleanColors : undefined,
          colorImages: cleanColorImages || undefined,
          size: typeof payload.size === 'string' ? payload.size : undefined,
          availableSizes: cleanSizes.length > 0 ? cleanSizes : undefined,
          model: typeof payload.model === 'string' ? payload.model : undefined,
          specs: typeof payload.specs === 'string' ? payload.specs : undefined,
          notes: typeof payload.notes === 'string' ? payload.notes : undefined,
          components: cleanComponents,
          desiredComponents: cleanDesiredComponents,
          peripherals: cleanPeripherals,
          parentProductId: cleanParentProductId && cleanParentProductId !== docId ? cleanParentProductId : undefined,
          ...(typeof payload.familyWarranty === 'boolean'
            ? { familyWarranty: payload.familyWarranty }
            : {}),
          createdAtMs: Date.now(),
        };
        setProductResearches((prev) =>
          prev.some((r) => r.id === docId) ? prev : [newResearch, ...prev]
        );
      } else {
        writeExtendedRoomOverride(docId, urlTrim, 'clear');
      }
      return docId;
    } catch (error) {
      if (
        (normalizedRoom === 'terrazza_ovest' || normalizedRoom === 'terrazza_est') &&
        isFirestorePermissionDenied(error)
      ) {
        const fallbackPayload = { ...payload };
        delete fallbackPayload.room;
        try {
          writeExtendedRoomOverride(docId, urlTrim, normalizedRoom);
          await setDoc(doc(db, basePath, docId), fallbackPayload);
          setProductResearches((prev) =>
            prev.map((r) => (r.id === docId ? { ...r, room: normalizedRoom } : r))
          );
          return docId;
        } catch (fallbackErr) {
          writeExtendedRoomOverride(docId, urlTrim, 'clear');
          handleFirestoreError(fallbackErr, OperationType.CREATE, `${basePath}/${docId}`);
          throw fallbackErr;
        }
      }
      handleFirestoreError(error, OperationType.CREATE, `${basePath}/${docId}`);
      throw error;
    }
  }

  async function handleUpdateProductResearch(
    id: string,
    item: Omit<ProductResearchRecord, 'id' | 'ownerId' | 'createdAtMs'>
  ) {
    if (!user || !dataOwnerUid || !/^[a-zA-Z0-9_-]+$/.test(id)) return;
    const urlTrim = item.url.trim().slice(0, 1000);
    if (!/^https?:\/\/.+/.test(urlTrim)) return;
    const path = `users/${dataOwnerUid}/productResearches/${id}`;
    const normalizedRoom = normalizeResearchRoom(item.room);
    const cleanColors = Array.isArray(item.availableColors)
      ? Array.from(
          new Set(
            item.availableColors
              .map((c) => String(c).trim().slice(0, 60))
              .filter(Boolean)
          )
        ).slice(0, 24)
      : [];
    const cleanSizes = Array.isArray(item.availableSizes)
      ? Array.from(
          new Set(
            item.availableSizes
              .map((s) => String(s).trim().slice(0, 60))
              .filter(Boolean)
          )
        ).slice(0, 24)
      : [];
    const cleanColorImages = sanitizeColorImagesMap(item.colorImages);
    const cleanComponents = sanitizeProductComponents(item.components);
    const cleanDesiredComponents = sanitizeProductComponents(item.desiredComponents);
    const cleanPeripherals = sanitizeProductPeripherals(item.peripherals);
    const rawParentProductId = sanitizeParentProductId(item.parentProductId);
    const cleanParentProductId =
      rawParentProductId && rawParentProductId !== id ? rawParentProductId : undefined;
    const normalizedStatus = normalizeResearchStatus(item.status);
    const payload: Record<string, unknown> = {
      ownerId: dataOwnerUid,
      url: urlTrim,
      title: item.title.trim().slice(0, 160),
      store: item.store.trim().slice(0, 60),
      category: item.category,
      status: normalizedStatus,
      room: normalizedRoom ? normalizedRoom : deleteField(),
      priceEur:
        typeof item.priceEur === 'number' && Number.isFinite(item.priceEur) && item.priceEur >= 0
          ? Math.min(1000000, Math.round(item.priceEur * 100) / 100)
          : deleteField(),
      paidPriceEur:
        normalizedStatus === 'acquistato' &&
        typeof item.paidPriceEur === 'number' &&
        Number.isFinite(item.paidPriceEur) &&
        item.paidPriceEur >= 0
          ? Math.min(1000000, Math.round(item.paidPriceEur * 100) / 100)
          : deleteField(),
      imageUrl:
        item.imageUrl && /^https?:\/\/.+/.test(item.imageUrl.trim())
          ? item.imageUrl.trim().slice(0, 1000)
          : deleteField(),
      brand: item.brand && item.brand.trim() ? item.brand.trim().slice(0, 60) : deleteField(),
      color: item.color && item.color.trim() ? item.color.trim().slice(0, 60) : deleteField(),
      availableColors: cleanColors.length > 0 ? cleanColors : deleteField(),
      colorImages: cleanColorImages ? cleanColorImages : deleteField(),
      size: item.size && item.size.trim() ? item.size.trim().slice(0, 60) : deleteField(),
      availableSizes: cleanSizes.length > 0 ? cleanSizes : deleteField(),
      model: item.model && item.model.trim() ? item.model.trim().slice(0, 80) : deleteField(),
      specs: item.specs && item.specs.trim() ? item.specs.trim().slice(0, 2000) : deleteField(),
      notes: item.notes && item.notes.trim() ? item.notes.trim().slice(0, 400) : deleteField(),
      components: cleanComponents ? cleanComponents : deleteField(),
      desiredComponents: cleanDesiredComponents ? cleanDesiredComponents : deleteField(),
      peripherals: cleanPeripherals ? cleanPeripherals : deleteField(),
      parentProductId: cleanParentProductId ? cleanParentProductId : deleteField(),
      ...(typeof item.familyWarranty === 'boolean'
        ? { familyWarranty: item.familyWarranty }
        : {}),
    };
    const prevResearch = productResearches.find((r) => r.id === id);
    const nextSnapshotForDiff: Omit<ProductResearchRecord, 'id' | 'ownerId' | 'createdAtMs'> = {
      ...item,
      url: urlTrim,
      title: String(payload.title),
      store: String(payload.store),
      status: normalizedStatus,
      room: normalizedRoom,
      priceEur: typeof payload.priceEur === 'number' ? payload.priceEur : undefined,
      paidPriceEur: typeof payload.paidPriceEur === 'number' ? payload.paidPriceEur : undefined,
      imageUrl: typeof payload.imageUrl === 'string' ? payload.imageUrl : undefined,
      brand: typeof payload.brand === 'string' ? payload.brand : undefined,
      color: typeof payload.color === 'string' ? payload.color : undefined,
      availableColors: cleanColors.length > 0 ? cleanColors : undefined,
      colorImages: cleanColorImages || undefined,
      size: typeof payload.size === 'string' ? payload.size : undefined,
      availableSizes: cleanSizes.length > 0 ? cleanSizes : undefined,
      model: typeof payload.model === 'string' ? payload.model : undefined,
      specs: typeof payload.specs === 'string' ? payload.specs : undefined,
      notes: typeof payload.notes === 'string' ? payload.notes : undefined,
      components: cleanComponents,
      desiredComponents: cleanDesiredComponents,
      peripherals: cleanPeripherals,
      parentProductId: cleanParentProductId,
      familyWarranty:
        typeof item.familyWarranty === 'boolean'
          ? item.familyWarranty
          : prevResearch?.familyWarranty,
    };
    const updateDiff = diffProductResearchFields(prevResearch, nextSnapshotForDiff);
    const changedKeys = new Set(updateDiff.changedFields);
    if (prevResearch) {
      if (
        JSON.stringify(prevResearch.availableColors || []) !== JSON.stringify(cleanColors)
      ) {
        changedKeys.add('availableColors');
      }
      if (
        JSON.stringify(prevResearch.availableSizes || []) !== JSON.stringify(cleanSizes)
      ) {
        changedKeys.add('availableSizes');
      }
      if (
        JSON.stringify(prevResearch.colorImages || {}) !==
        JSON.stringify(cleanColorImages || {})
      ) {
        changedKeys.add('colorImages');
      }
      if (!areProductComponentsEqual(prevResearch.components, cleanComponents)) {
        changedKeys.add('components');
      }
      if (!areProductComponentsEqual(prevResearch.desiredComponents, cleanDesiredComponents)) {
        changedKeys.add('desiredComponents');
      }
      if (!areProductPeripheralsEqual(prevResearch.peripherals, cleanPeripherals)) {
        changedKeys.add('peripherals');
      }
      if (sanitizeParentProductId(prevResearch.parentProductId) !== cleanParentProductId) {
        changedKeys.add('parentProductId');
      }
    }
    if (prevResearch && changedKeys.size === 0) {
      return;
    }
    const queueDiff = updateDiff;
    let writePayload: Record<string, unknown> = payload;
    if (prevResearch && changedKeys.size > 0) {
      const partialPayload: Record<string, unknown> = {};
      for (const key of changedKeys) {
        if (key in payload) {
          partialPayload[key] = payload[key];
        }
      }
      if (Object.keys(partialPayload).length > 0) {
        writePayload = partialPayload;
      }
    }
    try {
      setSimulatedOpDetailHint(path, {
        title: String(payload.title),
        actionLabel: 'Modifica scheda',
        groupKey: `research:${id}`,
        groupSection: 'Prodotti',
        groupTitle: String(payload.title),
        changedFields: queueDiff.changedFields,
        changedDetails: queueDiff.changedDetails,
      });
      await setDoc(doc(db, path), writePayload, { merge: true });
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setProductResearches((prev) =>
          prev.map((r) =>
            r.id === id
              ? {
                  ...r,
                  url: urlTrim,
                  title: String(payload.title),
                  store: String(payload.store),
                  category: item.category,
                  status: normalizedStatus,
                  room: normalizedRoom,
                  priceEur: typeof payload.priceEur === 'number' ? payload.priceEur : undefined,
                  paidPriceEur:
                    typeof payload.paidPriceEur === 'number' ? payload.paidPriceEur : undefined,
                  imageUrl: typeof payload.imageUrl === 'string' ? payload.imageUrl : undefined,
                  brand: typeof payload.brand === 'string' ? payload.brand : undefined,
                  color: typeof payload.color === 'string' ? payload.color : undefined,
                  availableColors: cleanColors.length > 0 ? cleanColors : undefined,
                  colorImages: cleanColorImages || undefined,
                  size: typeof payload.size === 'string' ? payload.size : undefined,
                  availableSizes: cleanSizes.length > 0 ? cleanSizes : undefined,
                  model: typeof payload.model === 'string' ? payload.model : undefined,
                  specs: typeof payload.specs === 'string' ? payload.specs : undefined,
                  notes: typeof payload.notes === 'string' ? payload.notes : undefined,
                  components: cleanComponents,
                  desiredComponents: cleanDesiredComponents,
                  peripherals: cleanPeripherals,
                  parentProductId: cleanParentProductId,
                  ...(typeof payload.familyWarranty === 'boolean'
                    ? { familyWarranty: payload.familyWarranty }
                    : {}),
                }
              : r
          )
        );
      } else if (!normalizedRoom && /\bkomodo(?:\s*5)?\b/i.test(`${item.title} ${urlTrim}`)) {
        writeExtendedRoomOverride(id, urlTrim, '__none__');
      } else {
        writeExtendedRoomOverride(id, urlTrim, 'clear');
      }
    } catch (error) {
      if (
        (normalizedRoom === 'terrazza_ovest' || normalizedRoom === 'terrazza_est') &&
        isFirestorePermissionDenied(error)
      ) {
        try {
          writeExtendedRoomOverride(id, urlTrim, normalizedRoom);
          await setDoc(
            doc(db, path),
            { ...writePayload, room: deleteField() },
            { merge: true }
          );
          setProductResearches((prev) =>
            prev.map((r) => (r.id === id ? { ...r, room: normalizedRoom } : r))
          );
          return;
        } catch (fallbackErr) {
          handleFirestoreError(fallbackErr, OperationType.UPDATE, path);
          throw fallbackErr;
        }
      }
      if (isFirestorePermissionDenied(error)) {
        const rawDoc = rawSnapshotsRef.current.productResearches?.find((r) => r.id === id)?.data;
        const ruleIssues = diagnoseProductResearchRuleIssues(
          rawDoc,
          writePayload,
          dataOwnerUid,
          id,
          auth.currentUser?.uid
        );
        const summarizeSubList = (list: unknown) => {
          if (!Array.isArray(list)) return null;
          const describe = (entry: unknown) => {
            if (!entry || typeof entry !== 'object') return typeof entry;
            const o = entry as Record<string, unknown>;
            return {
              keys: Object.keys(o),
              idLen: typeof o.id === 'string' ? o.id.length : typeof o.id,
              role: typeof o.role === 'string' ? o.role : typeof o.role,
              nameLen: typeof o.name === 'string' ? o.name.length : typeof o.name,
              priceType: 'priceEur' in o ? typeof o.priceEur : 'absent',
              urlLen: 'url' in o ? (typeof o.url === 'string' ? o.url.length : typeof o.url) : 'absent',
              imgLen: 'imageUrl' in o ? (typeof o.imageUrl === 'string' ? o.imageUrl.length : typeof o.imageUrl) : 'absent',
              storeLen: 'store' in o ? (typeof o.store === 'string' ? o.store.length : typeof o.store) : 'absent',
              notesLen: 'notes' in o ? (typeof o.notes === 'string' ? o.notes.length : typeof o.notes) : 'absent',
            };
          };
          return {
            len: list.length,
            first: list.length > 0 ? describe(list[0]) : null,
            last: list.length > 1 ? describe(list[list.length - 1]) : null,
          };
        };
        const errPayload = {
          error: error instanceof Error ? error.message : String(error),
          authInfo: {
            userId: auth.currentUser?.uid,
            email: auth.currentUser?.email,
            emailVerified: auth.currentUser?.emailVerified,
          },
          operationType: OperationType.UPDATE,
          path,
          writeKeys: Object.keys(writePayload),
          existingKeys: rawDoc ? Object.keys(rawDoc) : [],
          desiredSummary: summarizeSubList(
            'desiredComponents' in writePayload
              ? writePayload.desiredComponents
              : rawDoc?.desiredComponents
          ),
          componentsSummary: summarizeSubList(rawDoc?.components),
          ruleIssues,
        };
        console.error('Firestore ProductResearch permission-denied diagnostic:', JSON.stringify(errPayload));
        throw new Error(JSON.stringify(errPayload));
      }
      handleFirestoreError(error, OperationType.UPDATE, path);
      throw error;
    }
  }

  async function handleDeleteProductResearch(id: string) {
    if (!user || !dataOwnerUid || !/^[a-zA-Z0-9_-]+$/.test(id)) return;
    const path = `users/${dataOwnerUid}/productResearches/${id}`;
    const targetResearch = productResearches.find((r) => r.id === id);
    const researchTitle = targetResearch?.title || id;
    if (targetResearch) {
      setSimulatedOpDetailHint(path, {
        title: researchTitle,
        actionLabel: 'Eliminazione prodotto',
        groupKey: `research:${id}`,
        groupSection: 'Prodotti',
        groupTitle: researchTitle,
        changedDetails: ['Scheda prodotto rimossa'],
      });
    }
    const linkedDocs = getDocumentsForResearch(homeDocuments, id);
    try {
      await deleteDoc(doc(db, path));
      const keysToDelete: string[] = [];
      const removedFileNames: string[] = [];
      for (const linked of linkedDocs) {
        if (/^[a-zA-Z0-9_-]+$/.test(linked.id)) {
          const linkedPath = `users/${dataOwnerUid}/homeArticles/${linked.id}`;
          const linkedLabel = resolveDocumentDisplayFileName(
            linked.title,
            linked.fileName,
            linked.id
          );
          const readableLinkedFile = linked.fileName
            ? resolveDocumentDisplayFileName(linked.fileName, linked.title)
            : '';
          setSimulatedOpDetailHint(linkedPath, {
            title: linkedLabel,
            actionLabel: 'Allegato rimosso',
            groupKey: `research:${id}`,
            groupSection: 'Prodotti',
            groupTitle: researchTitle,
            changedDetails: readableLinkedFile ? [`File: ${readableLinkedFile}`] : undefined,
          });
          await deleteDoc(doc(db, linkedPath));
        }
        if (linked.attachmentKey) {
          keysToDelete.push(linked.attachmentKey);
          if (linked.fileName || linked.title) {
            removedFileNames.push(
              resolveDocumentDisplayFileName(linked.fileName, linked.title, linked.id)
            );
          }
        }
      }
      if (keysToDelete.length > 0) {
        await deleteVaultFiles(keysToDelete, dataOwnerUid, {
          groupKey: `research:${id}`,
          groupSection: 'Prodotti',
          groupTitle: researchTitle,
          actionLabel: 'File allegati rimossi',
          displayTitle:
            removedFileNames.length === 1
              ? removedFileNames[0]
              : `${removedFileNames.length || keysToDelete.length} file allegati`,
        });
      }
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setProductResearches((prev) => prev.filter((r) => r.id !== id));
        if (linkedDocs.length > 0) {
          const linkedIds = new Set(linkedDocs.map((d) => d.id));
          setHomeArticles((prev) => prev.filter((a) => !linkedIds.has(a.id)));
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
      throw error;
    }
  }

  async function handleUpdateConfig(patch: Partial<HomeSystemConfig>) {
    if (!user || !dataOwnerUid) return;
    const configPath = `users/${dataOwnerUid}/homeConfig/main`;
    const nextConfig: HomeSystemConfig = {
      ...homeConfig,
      ...patch,
      ownerId: dataOwnerUid,
    };
    const cfgFields: string[] = [];
    const cfgDetails: string[] = [];
    if (patch.aristonMode !== undefined && patch.aristonMode !== homeConfig.aristonMode) {
      cfgFields.push('aristonMode');
      cfgDetails.push(`Ariston: ${homeConfig.aristonMode} → ${patch.aristonMode}`);
    }
    if (patch.aristonProfile !== undefined && patch.aristonProfile !== homeConfig.aristonProfile) {
      cfgFields.push('aristonProfile');
      cfgDetails.push(`Profilo: ${homeConfig.aristonProfile} → ${patch.aristonProfile}`);
    }
    if (patch.floorFlowTemp !== undefined && patch.floorFlowTemp !== homeConfig.floorFlowTemp) {
      cfgFields.push('floorFlowTemp');
      cfgDetails.push(`Mandata: ${homeConfig.floorFlowTemp}°C → ${patch.floorFlowTemp}°C`);
    }
    if (patch.dhwTargetTemp !== undefined && patch.dhwTargetTemp !== homeConfig.dhwTargetTemp) {
      cfgFields.push('dhwTargetTemp');
      cfgDetails.push(`ACS: ${homeConfig.dhwTargetTemp}°C → ${patch.dhwTargetTemp}°C`);
    }
    if (patch.zoneLivingTarget !== undefined && patch.zoneLivingTarget !== homeConfig.zoneLivingTarget) {
      cfgFields.push('zoneLivingTarget');
      cfgDetails.push(`Zona giorno: ${homeConfig.zoneLivingTarget}°C → ${patch.zoneLivingTarget}°C`);
    }
    if (patch.zoneBedroomTarget !== undefined && patch.zoneBedroomTarget !== homeConfig.zoneBedroomTarget) {
      cfgFields.push('zoneBedroomTarget');
      cfgDetails.push(`Zona notte: ${homeConfig.zoneBedroomTarget}°C → ${patch.zoneBedroomTarget}°C`);
    }
    if (patch.neasmartPower !== undefined && patch.neasmartPower !== homeConfig.neasmartPower) {
      cfgFields.push('neasmartPower');
      cfgDetails.push(`Nea Smart: ${patch.neasmartPower ? 'Acceso' : 'Spento'}`);
    }
    if (patch.neasmartTargetHumidity !== undefined && patch.neasmartTargetHumidity !== homeConfig.neasmartTargetHumidity) {
      cfgFields.push('neasmartTargetHumidity');
      cfgDetails.push(`Umidità: ${patch.neasmartTargetHumidity}%`);
    }
    if (patch.neasmartFanSpeed !== undefined && patch.neasmartFanSpeed !== homeConfig.neasmartFanSpeed) {
      cfgFields.push('neasmartFanSpeed');
      cfgDetails.push(`Ventole: ${patch.neasmartFanSpeed}`);
    }
    if (patch.tariffEurPerKwh !== undefined && patch.tariffEurPerKwh !== homeConfig.tariffEurPerKwh) {
      cfgFields.push('tariffEurPerKwh');
      cfgDetails.push(`Tariffa: €${patch.tariffEurPerKwh}/kWh`);
    }
    if (patch.podCode !== undefined && patch.podCode !== homeConfig.podCode) {
      cfgFields.push('podCode');
      cfgDetails.push(`POD: ${patch.podCode}`);
    }
    if (!isFirestoreWritesDisabled() || !rawSnapshotsRef.current.homeConfig) {
      setHomeConfig(nextConfig);
    }
    if (!isFirestoreWritesDisabled()) {
      try {
        localStorage.setItem(`myhome_config_cache_${dataOwnerUid}`, JSON.stringify(nextConfig));
      } catch {
        // ignore
      }
    }
    const configExistsInBase = (rawSnapshotsRef.current.homeConfig?.length ?? 0) > 0;
    if (configExistsInBase && cfgFields.length === 0) {
      return;
    }
    const baseConfig =
      (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) &&
      configExistsInBase &&
      rawSnapshotsRef.current.homeConfig
        ? mapRawHomeConfig(rawSnapshotsRef.current.homeConfig, dataOwnerUid)
        : homeConfig;
    const queueCfgFields: string[] = [];
    const queueCfgDetails: string[] = [];
    if (nextConfig.aristonMode !== baseConfig.aristonMode) {
      queueCfgFields.push('aristonMode');
      queueCfgDetails.push(`Ariston: ${baseConfig.aristonMode} → ${nextConfig.aristonMode}`);
    }
    if (nextConfig.aristonProfile !== baseConfig.aristonProfile) {
      queueCfgFields.push('aristonProfile');
      queueCfgDetails.push(`Profilo: ${baseConfig.aristonProfile} → ${nextConfig.aristonProfile}`);
    }
    if (nextConfig.floorFlowTemp !== baseConfig.floorFlowTemp) {
      queueCfgFields.push('floorFlowTemp');
      queueCfgDetails.push(`Mandata: ${baseConfig.floorFlowTemp}°C → ${nextConfig.floorFlowTemp}°C`);
    }
    if (nextConfig.dhwTargetTemp !== baseConfig.dhwTargetTemp) {
      queueCfgFields.push('dhwTargetTemp');
      queueCfgDetails.push(`ACS: ${baseConfig.dhwTargetTemp}°C → ${nextConfig.dhwTargetTemp}°C`);
    }
    if (nextConfig.zoneLivingTarget !== baseConfig.zoneLivingTarget) {
      queueCfgFields.push('zoneLivingTarget');
      queueCfgDetails.push(`Zona giorno: ${baseConfig.zoneLivingTarget}°C → ${nextConfig.zoneLivingTarget}°C`);
    }
    if (nextConfig.zoneBedroomTarget !== baseConfig.zoneBedroomTarget) {
      queueCfgFields.push('zoneBedroomTarget');
      queueCfgDetails.push(`Zona notte: ${baseConfig.zoneBedroomTarget}°C → ${nextConfig.zoneBedroomTarget}°C`);
    }
    if (nextConfig.neasmartPower !== baseConfig.neasmartPower) {
      queueCfgFields.push('neasmartPower');
      queueCfgDetails.push(`Nea Smart: ${nextConfig.neasmartPower ? 'Acceso' : 'Spento'}`);
    }
    if (nextConfig.neasmartTargetHumidity !== baseConfig.neasmartTargetHumidity) {
      queueCfgFields.push('neasmartTargetHumidity');
      queueCfgDetails.push(`Umidità: ${nextConfig.neasmartTargetHumidity}%`);
    }
    if (nextConfig.neasmartFanSpeed !== baseConfig.neasmartFanSpeed) {
      queueCfgFields.push('neasmartFanSpeed');
      queueCfgDetails.push(`Ventole: ${nextConfig.neasmartFanSpeed}`);
    }
    if (nextConfig.tariffEurPerKwh !== baseConfig.tariffEurPerKwh) {
      queueCfgFields.push('tariffEurPerKwh');
      queueCfgDetails.push(`Tariffa: €${nextConfig.tariffEurPerKwh}/kWh`);
    }
    if (nextConfig.podCode !== baseConfig.podCode) {
      queueCfgFields.push('podCode');
      queueCfgDetails.push(`POD: ${nextConfig.podCode}`);
    }
    try {
      setSimulatedOpDetailHint(configPath, {
        title: nextConfig.podCode ? `POD ${nextConfig.podCode}` : 'Configurazione impianto',
        actionLabel: 'Modifica',
        changedFields: queueCfgFields.length > 0 ? queueCfgFields : undefined,
        changedDetails: queueCfgDetails.length > 0 ? queueCfgDetails : undefined,
      });
      if (configExistsInBase) {
        await setDoc(
          doc(db, configPath),
          {
            ...patch,
            ownerId: dataOwnerUid,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } else {
        await setDoc(doc(db, configPath), {
          ...nextConfig,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, configPath);
    }
  }

  async function saveBillPdfFile(fileKey: string, file: File, uid: string) {
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      throw new Error('Puoi archiviare una bolletta soltanto partendo dal suo PDF originale.');
    }
    const pdfHeader = new TextDecoder().decode(await file.slice(0, 1024).arrayBuffer());
    if (!pdfHeader.includes('%PDF-')) {
      throw new Error('Il file selezionato non contiene un’intestazione PDF valida.');
    }

    const saved = await saveVaultFile(
      fileKey,
      file,
      file.name,
      file.type || 'application/pdf',
      uid
    );
    if (!saved.cloudSynced) {
      await deleteVaultFiles([fileKey], uid);
      throw new Error(
        saved.cloudTooLarge
          ? 'Il PDF supera il limite Firebase: la bolletta non è stata registrata.'
          : 'Il PDF non è stato salvato su Firebase: la bolletta non è stata registrata.'
      );
    }
  }

  async function handleAddElectricityBill(bill: BillRecord, pdfFile?: File) {
    if (!user || !dataOwnerUid) throw new Error('È necessario autenticarsi per importare bollette.');
    if (!pdfFile) throw new Error('Per registrare una bolletta è necessario caricare il PDF originale.');
    const basePath = `users/${dataOwnerUid}/electricityBills`;
    const cleanInv = bill.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '');
    const docId = `manual_elec_${cleanInv || Date.now()}`;
    const pdfFileKey = getElectricityBillFileKey(bill.invoiceNumber);
    const sourceFileFingerprint = await fingerprintBillFile(pdfFile);
    const incomingKeys = getBillImportIdentityKeys({
      kind: 'luce',
      data: bill,
      sourceFileFingerprint,
    });
    const mergedRawDocs = mergeSimulatedOpsIntoRawDocs(
      basePath,
      rawSnapshotsRef.current.electricityBills || [],
      { registerBase: false }
    );
    const existingList = [
      ...latestElecBillsRef.current,
      ...mapRawElectricityBills(mergedRawDocs),
    ];
    const existingKeys = buildBillIdentityKeySet(
      existingList.map((data) => ({ kind: 'luce' as const, data }))
    );
    const hasDocCollision =
      mergedRawDocs.some(
        (d) => d.id === docId || (cleanInv && d.id === `edison_${cleanInv}`)
      ) || existingList.some((b) => b.pdfFileKey === pdfFileKey);

    if (
      hasDocCollision ||
      incomingKeys.some((k) => existingKeys.has(k) || inFlightBillKeysRef.current.has(k))
    ) {
      throw new DuplicateBillError('Questa bolletta luce è già presente in archivio: importazione ignorata.');
    }

    incomingKeys.forEach((k) => inFlightBillKeysRef.current.add(k));
    try {
      await saveBillPdfFile(pdfFileKey, pdfFile, dataOwnerUid);
      const payload: Record<string, unknown> = {
        ownerId: dataOwnerUid,
        invoiceNumber: bill.invoiceNumber.slice(0, 40),
        pdfFileKey,
        issueDate: bill.issueDate.slice(0, 20),
        sortKey: bill.sortKey.slice(0, 16),
        year: Number(bill.year),
        period: bill.period.slice(0, 80),
        supplier: bill.supplier.slice(0, 80),
        offerName: bill.offerName.slice(0, 100),
        kwh: Number(bill.kwh),
        punText: bill.punText.slice(0, 60),
        variableCostPerKwh: Number(bill.variableCostPerKwh),
        canoneTv: Number(bill.canoneTv),
        electricityOnly: Number(bill.electricityOnly),
        totalPaid: Number(bill.totalPaid),
        createdAt: serverTimestamp(),
      };
      if (bill.note && bill.note.trim()) {
        payload.note = bill.note.trim().slice(0, 240);
      }
      try {
        await setDoc(doc(db, basePath, docId), payload);
        if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
          setElectricityBills((prev) =>
            prev.some((b) => (b.pdfFileKey || getElectricityBillFileKey(b.invoiceNumber)) === pdfFileKey)
              ? prev
              : [...prev, { ...bill, pdfFileKey }]
          );
        }
      } catch (error) {
        await deleteVaultFiles([pdfFileKey], dataOwnerUid);
        handleFirestoreError(error, OperationType.CREATE, `${basePath}/${docId}`);
        throw error;
      }
    } finally {
      incomingKeys.forEach((k) => inFlightBillKeysRef.current.delete(k));
    }
  }

  async function handleUpdateElectricityBill(
    currentInvoiceNumber: string,
    bill: BillRecord
  ) {
    if (!user || !dataOwnerUid) throw new Error('È necessario autenticarsi per aggiornare la bolletta.');
    const basePath = `users/${dataOwnerUid}/electricityBills`;
    const mergedElecDocs = mergeSimulatedOpsIntoRawDocs(
      basePath,
      rawSnapshotsRef.current.electricityBills || [],
      { registerBase: false }
    );
    const cachedMatches = mergedElecDocs.filter(
      (entry) => String(entry.data.invoiceNumber || '') === currentInvoiceNumber
    );
    let targetDocId = cachedMatches.find((entry) => /^[a-zA-Z0-9_-]+$/.test(entry.id))?.id;
    let existingPdfFileKey =
      cachedMatches[0]?.data?.pdfFileKey
        ? String(cachedMatches[0].data.pdfFileKey)
        : undefined;

    if (!targetDocId && !isFirestoreWritesDisabled() && !isFirestoreQuotaExceededActive()) {
      const snap = await getDocs(
        query(collection(db, basePath), where('ownerId', '==', dataOwnerUid))
      );
      const found = snap.docs.find(
        (d) => String(d.data().invoiceNumber || '') === currentInvoiceNumber
      );
      if (found) {
        targetDocId = found.id;
        existingPdfFileKey = found.data().pdfFileKey
          ? String(found.data().pdfFileKey)
          : undefined;
      }
    }

    if (!targetDocId || !/^[a-zA-Z0-9_-]+$/.test(targetDocId)) {
      const cleanInv = bill.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '');
      targetDocId = `manual_elec_${cleanInv || Date.now()}`;
    }

    const pdfFileKey =
      existingPdfFileKey ||
      bill.pdfFileKey ||
      getElectricityBillFileKey(currentInvoiceNumber || bill.invoiceNumber);

    const payload: Record<string, unknown> = {
      ownerId: dataOwnerUid,
      invoiceNumber: bill.invoiceNumber.slice(0, 40),
      pdfFileKey,
      issueDate: bill.issueDate.slice(0, 20),
      sortKey: bill.sortKey.slice(0, 16),
      year: Number(bill.year),
      period: bill.period.slice(0, 80),
      supplier: bill.supplier.slice(0, 80),
      offerName: bill.offerName.slice(0, 100),
      kwh: Number(bill.kwh),
      punText: bill.punText.slice(0, 60),
      variableCostPerKwh: Number(bill.variableCostPerKwh),
      canoneTv: Number(bill.canoneTv),
      electricityOnly: Number(bill.electricityOnly),
      totalPaid: Number(bill.totalPaid),
      createdAt: serverTimestamp(),
    };
    if (bill.note && bill.note.trim()) {
      payload.note = bill.note.trim().slice(0, 240);
    }

    try {
      await setDoc(doc(db, basePath, targetDocId), payload);
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setElectricityBills((prev) =>
          prev.map((b) =>
            b.invoiceNumber === currentInvoiceNumber ? { ...bill, pdfFileKey } : b
          )
        );
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${basePath}/${targetDocId}`);
      throw error;
    }
  }

  async function handleDeleteElectricityBill(bill: BillRecord) {
    if (!user || !dataOwnerUid) return;
    const fileKey = getElectricityBillFileKey(bill.invoiceNumber);
    const keysToDelete = Array.from(
      new Set([bill.pdfFileKey, fileKey].filter((k): k is string => Boolean(k)))
    );
    if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
      const basePath = `users/${dataOwnerUid}/electricityBills`;
      const mergedDocs = mergeSimulatedOpsIntoRawDocs(
        basePath,
        rawSnapshotsRef.current.electricityBills || [],
        { registerBase: false }
      ).filter((entry) => String(entry.data.invoiceNumber || '') === bill.invoiceNumber);
      for (const entry of mergedDocs) {
        if (typeof entry.data.pdfFileKey === 'string' && entry.data.pdfFileKey) {
          if (!keysToDelete.includes(entry.data.pdfFileKey)) {
            keysToDelete.push(entry.data.pdfFileKey);
          }
        }
        if (/^[a-zA-Z0-9_-]+$/.test(entry.id)) {
          await deleteDoc(doc(db, basePath, entry.id));
        }
      }
      if (keysToDelete.length === 1) {
        await deleteVaultFile(keysToDelete[0], dataOwnerUid);
      } else if (keysToDelete.length > 1) {
        await deleteVaultFiles(keysToDelete, dataOwnerUid);
      }
      setElectricityBills((prev) =>
        prev.filter((b) => b.invoiceNumber !== bill.invoiceNumber)
      );
      return;
    }

    const basePath = `users/${dataOwnerUid}/electricityBills`;
    const billsSnap = await getDocs(
      query(collection(db, basePath), where('ownerId', '==', dataOwnerUid))
    );
    const matchingDocs = billsSnap.docs.filter(
      (billDoc) => String(billDoc.data().invoiceNumber || '') === bill.invoiceNumber
    );
    if (matchingDocs.length === 0) {
      throw new Error('La bolletta non è stata trovata nell’archivio Firebase.');
    }

    const fileMetaRef = doc(db, `users/${dataOwnerUid}/vaultFiles`, fileKey);
    const fileMetaSnap = await getDoc(fileMetaRef);
    const batch = writeBatch(db);
    for (const billDoc of matchingDocs) batch.delete(billDoc.ref);

    if (fileMetaSnap.exists()) {
      const chunkCount = Math.min(16, Math.max(0, Number(fileMetaSnap.data()?.chunkCount || 0)));
      batch.delete(fileMetaRef);
      for (let i = 0; i < chunkCount; i++) {
        batch.delete(doc(db, `users/${dataOwnerUid}/vaultFileChunks`, `${fileKey}_chunk_${i}`));
      }
    }

    try {
      await batch.commit();
      await deleteVaultFile(fileKey, dataOwnerUid);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${basePath}/${fileKey}`);
    }
  }

  async function handleClearAllBills() {
    if (!user || !dataOwnerUid) throw new Error('È necessario autenticarsi per eliminare le bollette.');
    if (clearingBillArchiveRef.current) return;

    clearingBillArchiveRef.current = true;
    try {
      const uid = dataOwnerUid;
      const electricityPath = `users/${uid}/electricityBills`;
      const waterPath = `users/${uid}/waterBills`;
      const tariPath = `users/${uid}/tariBills`;
      const gsePath = `users/${uid}/gsePayments`;

      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        const elecEntries = mergeSimulatedOpsIntoRawDocs(
          electricityPath,
          rawSnapshotsRef.current.electricityBills || [],
          { registerBase: false }
        );
        const waterEntries = mergeSimulatedOpsIntoRawDocs(
          waterPath,
          rawSnapshotsRef.current.waterBills || [],
          { registerBase: false }
        );
        const tariEntries = mergeSimulatedOpsIntoRawDocs(
          tariPath,
          rawSnapshotsRef.current.tariBills || [],
          { registerBase: false }
        );
        const gseEntries = mergeSimulatedOpsIntoRawDocs(
          gsePath,
          rawSnapshotsRef.current.gsePayments || [],
          { registerBase: false }
        );
        const localVaultFiles = await listVaultFileMetadata(uid);

        const contractFileKeys = new Set<string>();
        const nonContractElecEntries = elecEntries.filter((entry) => {
          const data = entry.data;
          const record = {
            supplier: String(data.supplier || ''),
            year: Number(data.year || 0),
            invoiceNumber: String(data.invoiceNumber || ''),
            period: String(data.period || ''),
            note: data.note ? String(data.note) : undefined,
          };
          if (!isOctopusContractRecord(record)) return true;
          contractFileKeys.add(getElectricityBillFileKey(record.invoiceNumber));
          return false;
        });

        const billFileKeys = new Set<string>([
          ...nonContractElecEntries.map((entry) =>
            String(entry.data.pdfFileKey || getElectricityBillFileKey(String(entry.data.invoiceNumber || '')))
          ),
          ...waterEntries.map((entry) =>
            String(entry.data.pdfFileKey || getWaterBillFileKey(String(entry.data.invoiceNumber || '')))
          ),
          ...tariEntries.map((entry) =>
            String(entry.data.pdfFileKey || getTariBillFileKey(String(entry.data.noticeNumber || '')))
          ),
          ...gseEntries
            .map((entry) => (typeof entry.data.attachmentFileKey === 'string' ? entry.data.attachmentFileKey : ''))
            .filter(Boolean),
        ]);
        const billFilePrefixes = ['bill_elec_', 'bill_water_', 'bill_tari_', 'gse_payment_'];
        const isBillFileKey = (key: string) =>
          billFilePrefixes.some((prefix) => key.startsWith(prefix)) && !contractFileKeys.has(key);

        Object.keys(localVaultFiles).forEach((key) => {
          if (isBillFileKey(key)) billFileKeys.add(key);
        });
        getSimulatedFirestoreOps().forEach((op) => {
          const fk = op.kind === 'vault_upload' ? op.vaultUpload?.fileKey : undefined;
          if (fk && isBillFileKey(fk)) billFileKeys.add(fk);
        });

        await deleteVaultFiles(Array.from(billFileKeys), uid);

        const recordRefs = [
          ...nonContractElecEntries.map((entry) => doc(db, electricityPath, entry.id)),
          ...waterEntries.map((entry) => doc(db, waterPath, entry.id)),
          ...tariEntries.map((entry) => doc(db, tariPath, entry.id)),
          ...gseEntries.map((entry) => doc(db, gsePath, entry.id)),
        ];
        for (let start = 0; start < recordRefs.length; start += 400) {
          const batch = writeBatch(db);
          recordRefs.slice(start, start + 400).forEach((billRef) => batch.delete(billRef));
          await batch.commit();
        }

        setElectricityBills((current) => current.filter(isOctopusContractRecord));
        setWaterBills([]);
        setTariBills([]);
        setGsePayments([]);
        return;
      }

      const vaultPath = `users/${uid}/vaultFiles`;
      const vaultChunksPath = `users/${uid}/vaultFileChunks`;
      const [
        electricitySnap,
        waterSnap,
        tariSnap,
        gseSnap,
        vaultSnap,
        vaultChunksSnap,
        localVaultFiles,
      ] = await Promise.all([
        getDocs(query(collection(db, electricityPath), where('ownerId', '==', uid))),
        getDocs(query(collection(db, waterPath), where('ownerId', '==', uid))),
        getDocs(query(collection(db, tariPath), where('ownerId', '==', uid))),
        getDocs(query(collection(db, gsePath), where('ownerId', '==', uid))),
        getDocs(query(collection(db, vaultPath), where('ownerId', '==', uid))),
        getDocs(query(collection(db, vaultChunksPath), where('ownerId', '==', uid))),
        listVaultFileMetadata(uid),
      ]);

      const contractFileKeys = new Set<string>();
      const electricityDocs = electricitySnap.docs.filter((billDoc) => {
        const data = billDoc.data();
        const record = {
          supplier: String(data.supplier || ''),
          year: Number(data.year || 0),
          invoiceNumber: String(data.invoiceNumber || ''),
          period: String(data.period || ''),
          note: data.note ? String(data.note) : undefined,
        };
        if (!isOctopusContractRecord(record)) return true;
        contractFileKeys.add(getElectricityBillFileKey(record.invoiceNumber));
        return false;
      });

      const billFileKeys = new Set<string>([
        ...electricityDocs.map((billDoc) =>
          getElectricityBillFileKey(String(billDoc.data().invoiceNumber || ''))
        ),
        ...waterSnap.docs.map((billDoc) =>
          getWaterBillFileKey(String(billDoc.data().invoiceNumber || ''))
        ),
        ...tariSnap.docs.map((billDoc) =>
          getTariBillFileKey(String(billDoc.data().noticeNumber || ''))
        ),
      ]);
      const billFilePrefixes = ['bill_elec_', 'bill_water_', 'bill_tari_', 'gse_payment_'];
      const isBillFileKey = (key: string) =>
        billFilePrefixes.some((prefix) => key.startsWith(prefix)) &&
        !contractFileKeys.has(key);

      vaultSnap.docs.forEach((fileDoc) => {
        const key = String(fileDoc.data().fileKey || fileDoc.id);
        if (isBillFileKey(key)) billFileKeys.add(key);
      });
      vaultChunksSnap.docs.forEach((chunkDoc) => {
        const key = String(chunkDoc.data().fileKey || '');
        if (isBillFileKey(key)) billFileKeys.add(key);
      });
      Object.keys(localVaultFiles).forEach((key) => {
        if (isBillFileKey(key)) billFileKeys.add(key);
      });

      await deleteVaultFiles(Array.from(billFileKeys), uid);

      const recordRefs = [
        ...electricityDocs.map((billDoc) => billDoc.ref),
        ...waterSnap.docs.map((billDoc) => billDoc.ref),
        ...tariSnap.docs.map((billDoc) => billDoc.ref),
        ...gseSnap.docs.map((paymentDoc) => paymentDoc.ref),
      ];
      for (let start = 0; start < recordRefs.length; start += 400) {
        const batch = writeBatch(db);
        recordRefs.slice(start, start + 400).forEach((billRef) => batch.delete(billRef));
        await batch.commit();
      }

      setElectricityBills((current) => current.filter(isOctopusContractRecord));
      setWaterBills([]);
      setTariBills([]);
      setGsePayments([]);
      if (!isFirestoreWritesDisabled()) {
        try {
          localStorage.setItem(`myhome_elec_bills_cache_${uid}`, '[]');
          localStorage.setItem(`myhome_water_bills_cache_${uid}`, '[]');
          localStorage.setItem(`myhome_tari_bills_cache_${uid}`, '[]');
          localStorage.setItem(`myhome_gse_payments_cache_${uid}`, '[]');
        } catch {
          // Firebase remains the source of truth if the local cache is unavailable.
        }
      }
    } finally {
      clearingBillArchiveRef.current = false;
    }
  }

  async function handleAddWaterBill(bill: Omit<WaterBillRecord, 'id'>, pdfFile?: File) {
    if (!user || !dataOwnerUid) throw new Error('È necessario autenticarsi per importare bollette.');
    if (!pdfFile) throw new Error('Per registrare una bolletta è necessario caricare il PDF originale.');
    const basePath = `users/${dataOwnerUid}/waterBills`;
    const cleanInv = bill.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '');
    const docId = `manual_water_${cleanInv || Date.now()}`;
    const pdfFileKey = getWaterBillFileKey(bill.invoiceNumber);
    const sourceFileFingerprint = await fingerprintBillFile(pdfFile);
    const incomingKeys = getBillImportIdentityKeys({
      kind: 'acqua',
      data: bill,
      sourceFileFingerprint,
    });
    const mergedRawDocs = mergeSimulatedOpsIntoRawDocs(
      basePath,
      rawSnapshotsRef.current.waterBills || [],
      { registerBase: false }
    );
    const existingList = [
      ...latestWaterBillsRef.current,
      ...mapRawWaterBills(mergedRawDocs),
    ];
    const existingKeys = buildBillIdentityKeySet(
      existingList.map((data) => ({ kind: 'acqua' as const, data }))
    );
    const hasDocCollision = existingList.some(
      (w) =>
        w.id === docId ||
        (cleanInv && w.id === `acegas_${cleanInv}`) ||
        w.pdfFileKey === pdfFileKey
    );

    if (
      hasDocCollision ||
      incomingKeys.some((k) => existingKeys.has(k) || inFlightBillKeysRef.current.has(k))
    ) {
      throw new DuplicateBillError('Questa bolletta acqua è già presente in archivio: importazione ignorata.');
    }

    incomingKeys.forEach((k) => inFlightBillKeysRef.current.add(k));
    try {
      await saveBillPdfFile(pdfFileKey, pdfFile, dataOwnerUid);
      const payload: Record<string, unknown> = {
        ownerId: dataOwnerUid,
        invoiceNumber: bill.invoiceNumber.slice(0, 40),
        pdfFileKey,
        issueDate: bill.issueDate.slice(0, 20),
        year: Number(bill.year),
        period: bill.period.slice(0, 80),
        cubicMeters: Number(bill.cubicMeters),
        fixedCostEur: Number(bill.fixedCostEur),
        totalPaid: Number(bill.totalPaid),
        createdAt: serverTimestamp(),
      };
      if (bill.note && bill.note.trim()) {
        payload.note = bill.note.trim().slice(0, 240);
      }
      try {
        await setDoc(doc(db, basePath, docId), payload);
        if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
          setWaterBills((prev) =>
            prev.some((w) => w.id === docId || w.pdfFileKey === pdfFileKey)
              ? prev
              : [...prev, { ...bill, id: docId, pdfFileKey }]
          );
        }
      } catch (error) {
        await deleteVaultFiles([pdfFileKey], dataOwnerUid);
        handleFirestoreError(error, OperationType.CREATE, `${basePath}/${docId}`);
        throw error;
      }
    } finally {
      incomingKeys.forEach((k) => inFlightBillKeysRef.current.delete(k));
    }
  }

  async function handleUpdateWaterBill(
    id: string,
    bill: Omit<WaterBillRecord, 'id'>
  ) {
    if (!user || !dataOwnerUid) throw new Error('È necessario autenticarsi per aggiornare la bolletta acqua.');
    const basePath = `users/${dataOwnerUid}/waterBills`;
    const cachedMatch = (rawSnapshotsRef.current.waterBills || []).find(
      (entry) =>
        entry.id === id ||
        (bill.invoiceNumber && String(entry.data.invoiceNumber || '') === bill.invoiceNumber)
    );
    let targetDocId =
      id && /^[a-zA-Z0-9_-]+$/.test(id)
        ? id
        : cachedMatch?.id && /^[a-zA-Z0-9_-]+$/.test(cachedMatch.id)
          ? cachedMatch.id
          : '';
    let existingPdfFileKey =
      (cachedMatch?.data?.pdfFileKey ? String(cachedMatch.data.pdfFileKey) : '') ||
      waterBills.find((w) => w.id === id)?.pdfFileKey ||
      bill.pdfFileKey ||
      getWaterBillFileKey(bill.invoiceNumber);

    if (!targetDocId && !isFirestoreWritesDisabled() && !isFirestoreQuotaExceededActive()) {
      const snap = await getDocs(
        query(collection(db, basePath), where('ownerId', '==', dataOwnerUid))
      );
      const found = snap.docs.find(
        (d) => d.id === id || String(d.data().invoiceNumber || '') === bill.invoiceNumber
      );
      if (found) {
        targetDocId = found.id;
        if (found.data().pdfFileKey) {
          existingPdfFileKey = String(found.data().pdfFileKey);
        }
      }
    }

    if (!targetDocId || !/^[a-zA-Z0-9_-]+$/.test(targetDocId)) {
      throw new Error('Bolletta acqua non trovata nell’archivio Firebase.');
    }

    // Preserve pdfFileKey exactly as stored (firestore.rules forbids changing pdfFileKey on waterBills update)
    const payload: Record<string, unknown> = {
      ownerId: dataOwnerUid,
      invoiceNumber: bill.invoiceNumber.slice(0, 40),
      pdfFileKey: existingPdfFileKey,
      issueDate: bill.issueDate.slice(0, 20),
      year: Number(bill.year),
      period: bill.period.slice(0, 80),
      cubicMeters: Number(bill.cubicMeters),
      fixedCostEur: Number(bill.fixedCostEur),
      totalPaid: Number(bill.totalPaid),
      createdAt: serverTimestamp(),
    };
    if (bill.note && bill.note.trim()) {
      payload.note = bill.note.trim().slice(0, 240);
    }

    try {
      await setDoc(doc(db, basePath, targetDocId), payload);
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setWaterBills((prev) =>
          prev.map((w) =>
            w.id === targetDocId || w.id === id
              ? { ...bill, id: targetDocId, pdfFileKey: existingPdfFileKey }
              : w
          )
        );
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${basePath}/${targetDocId}`);
      throw error;
    }
  }

  async function handleDeleteWaterBill(bill: WaterBillRecord) {
    if (!user || !dataOwnerUid) return;
    const fileKey = bill.pdfFileKey || getWaterBillFileKey(bill.invoiceNumber);
    if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
      const basePath = `users/${dataOwnerUid}/waterBills`;
      const matchedIds = new Set<string>();
      if (bill.id && /^[a-zA-Z0-9_-]+$/.test(bill.id)) {
        matchedIds.add(bill.id);
      }
      const mergedDocs = mergeSimulatedOpsIntoRawDocs(
        basePath,
        rawSnapshotsRef.current.waterBills || [],
        { registerBase: false }
      );
      for (const entry of mergedDocs) {
        if (
          (entry.id === bill.id ||
            (bill.invoiceNumber && String(entry.data.invoiceNumber || '') === bill.invoiceNumber)) &&
          /^[a-zA-Z0-9_-]+$/.test(entry.id)
        ) {
          matchedIds.add(entry.id);
        }
      }
      for (const docId of matchedIds) {
        await deleteDoc(doc(db, basePath, docId));
      }
      await deleteVaultFile(fileKey, dataOwnerUid);
      setWaterBills((prev) =>
        prev.filter((b) => b.id !== bill.id && b.invoiceNumber !== bill.invoiceNumber)
      );
      return;
    }

    const basePath = `users/${dataOwnerUid}/waterBills`;
    const billsSnap = await getDocs(
      query(collection(db, basePath), where('ownerId', '==', dataOwnerUid))
    );
    const matchingDocs = billsSnap.docs.filter(
      (billDoc) =>
        billDoc.id === bill.id ||
        String(billDoc.data().invoiceNumber || '') === bill.invoiceNumber
    );
    if (matchingDocs.length === 0) {
      throw new Error('La bolletta acqua non è stata trovata nell’archivio Firebase.');
    }

    const fileMetaRef = doc(db, `users/${dataOwnerUid}/vaultFiles`, fileKey);
    const fileMetaSnap = await getDoc(fileMetaRef);
    const batch = writeBatch(db);
    for (const billDoc of matchingDocs) batch.delete(billDoc.ref);

    if (fileMetaSnap.exists()) {
      const chunkCount = Math.min(16, Math.max(0, Number(fileMetaSnap.data()?.chunkCount || 0)));
      batch.delete(fileMetaRef);
      for (let i = 0; i < chunkCount; i++) {
        batch.delete(doc(db, `users/${dataOwnerUid}/vaultFileChunks`, `${fileKey}_chunk_${i}`));
      }
    }

    try {
      await batch.commit();
      await deleteVaultFile(fileKey, dataOwnerUid);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${basePath}/${fileKey}`);
    }
  }

  async function handleAddTariBill(bill: Omit<TariBillRecord, 'id'>, pdfFile?: File) {
    if (!user || !dataOwnerUid) throw new Error('È necessario autenticarsi per importare bollette.');
    if (!pdfFile) throw new Error('Per registrare una bolletta è necessario caricare il PDF originale.');
    const basePath = `users/${dataOwnerUid}/tariBills`;
    const cleanNotice = bill.noticeNumber.replace(/[^a-zA-Z0-9_-]/g, '');
    const docId = `tari_${cleanNotice || Date.now()}`;
    const pdfFileKey = getTariBillFileKey(bill.noticeNumber);
    const sourceFileFingerprint = await fingerprintBillFile(pdfFile);
    const incomingKeys = getBillImportIdentityKeys({
      kind: 'tari',
      data: bill,
      sourceFileFingerprint,
    });
    const mergedRawDocs = mergeSimulatedOpsIntoRawDocs(
      basePath,
      rawSnapshotsRef.current.tariBills || [],
      { registerBase: false }
    );
    const existingList = [
      ...latestTariBillsRef.current,
      ...mapRawTariBills(mergedRawDocs),
    ];
    const existingKeys = buildBillIdentityKeySet(
      existingList.map((data) => ({ kind: 'tari' as const, data }))
    );
    const hasDocCollision = existingList.some(
      (t) => t.id === docId || t.pdfFileKey === pdfFileKey
    );

    if (
      hasDocCollision ||
      incomingKeys.some((k) => existingKeys.has(k) || inFlightBillKeysRef.current.has(k))
    ) {
      throw new DuplicateBillError('Questo avviso TARI è già presente in archivio: importazione ignorata.');
    }

    incomingKeys.forEach((k) => inFlightBillKeysRef.current.add(k));
    try {
      await saveBillPdfFile(pdfFileKey, pdfFile, dataOwnerUid);
      const payload: Record<string, unknown> = {
        ownerId: dataOwnerUid,
        noticeNumber: bill.noticeNumber.slice(0, 50),
        pdfFileKey,
        issueDate: (bill.issueDate || bill.dueDate || '—').slice(0, 20),
        dueDate: (bill.dueDate || bill.issueDate || '—').slice(0, 20),
        year: Number(bill.year),
        period: bill.period.slice(0, 80),
        supplier: bill.supplier.slice(0, 80),
        totalPaid: Number(bill.totalPaid),
        paid: Boolean(bill.paid),
        source: bill.source === 'gmail-pdf' ? 'gmail-pdf' : 'manuale',
        createdAt: serverTimestamp(),
      };
      if (bill.note && bill.note.trim()) {
        payload.note = bill.note.trim().slice(0, 240);
      }
      try {
        await setDoc(doc(db, basePath, docId), payload);
        if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
          setTariBills((prev) =>
            prev.some((t) => t.id === docId || t.pdfFileKey === pdfFileKey)
              ? prev
              : [...prev, { ...bill, id: docId, pdfFileKey }]
          );
        }
      } catch (error) {
        await deleteVaultFiles([pdfFileKey], dataOwnerUid);
        handleFirestoreError(error, OperationType.CREATE, `${basePath}/${docId}`);
        throw error;
      }
    } finally {
      incomingKeys.forEach((k) => inFlightBillKeysRef.current.delete(k));
    }
  }

  async function handleUpdateTariBill(
    id: string,
    bill: Omit<TariBillRecord, 'id'>
  ) {
    if (!user || !dataOwnerUid) throw new Error('È necessario autenticarsi per aggiornare la bolletta TARI.');
    const basePath = `users/${dataOwnerUid}/tariBills`;
    const cleanNotice = bill.noticeNumber.replace(/[^a-zA-Z0-9_-]/g, '');
    const docId =
      id && /^[a-zA-Z0-9_-]+$/.test(id) ? id : `tari_${cleanNotice || Date.now()}`;
    const existingPdfFileKey =
      tariBills.find((t) => t.id === id)?.pdfFileKey ||
      bill.pdfFileKey ||
      getTariBillFileKey(bill.noticeNumber);
    const payload: Record<string, unknown> = {
      ownerId: dataOwnerUid,
      noticeNumber: bill.noticeNumber.slice(0, 50),
      pdfFileKey: existingPdfFileKey,
      issueDate: (bill.issueDate || bill.dueDate || '—').slice(0, 20),
      dueDate: (bill.dueDate || bill.issueDate || '—').slice(0, 20),
      year: Number(bill.year),
      period: bill.period.slice(0, 80),
      supplier: bill.supplier.slice(0, 80),
      totalPaid: Number(bill.totalPaid),
      paid: Boolean(bill.paid),
      source: bill.source === 'gmail-pdf' ? 'gmail-pdf' : 'manuale',
      createdAt: serverTimestamp(),
    };
    if (bill.note && bill.note.trim()) {
      payload.note = bill.note.trim().slice(0, 240);
    }
    try {
      await setDoc(doc(db, basePath, docId), payload);
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setTariBills((prev) =>
          prev.map((t) =>
            t.id === docId || t.id === id
              ? { ...bill, id: docId, pdfFileKey: existingPdfFileKey }
              : t
          )
        );
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${basePath}/${docId}`);
      throw error;
    }
  }

  async function handleToggleTariPaid(bill: TariBillRecord) {
    if (!user || !dataOwnerUid) return;
    const basePath = `users/${dataOwnerUid}/tariBills`;
    const cleanNotice = bill.noticeNumber.replace(/[^a-zA-Z0-9_-]/g, '');
    const docId =
      bill.id && /^[a-zA-Z0-9_-]+$/.test(bill.id)
        ? bill.id
        : `tari_${cleanNotice || Date.now()}`;
    const payload: Record<string, unknown> = {
      ownerId: dataOwnerUid,
      noticeNumber: bill.noticeNumber.slice(0, 50),
      pdfFileKey: bill.pdfFileKey || getTariBillFileKey(bill.noticeNumber),
      issueDate: (bill.issueDate || bill.dueDate || '—').slice(0, 20),
      dueDate: (bill.dueDate || bill.issueDate || '—').slice(0, 20),
      year: Number(bill.year),
      period: bill.period.slice(0, 80),
      supplier: bill.supplier.slice(0, 80),
      totalPaid: Number(bill.totalPaid),
      paid: !bill.paid,
      source: bill.source === 'gmail-pdf' ? 'gmail-pdf' : 'manuale',
      createdAt: serverTimestamp(),
    };
    if (bill.note && bill.note.trim()) {
      payload.note = bill.note.trim().slice(0, 240);
    }
    try {
      setSimulatedOpDetailHint(`${basePath}/${docId}`, {
        title: bill.period || bill.noticeNumber,
        actionLabel: 'Modifica',
        changedFields: ['paid'],
        changedDetails: [`Stato TARI: ${bill.paid ? 'Pagata → Da pagare' : 'Da pagare → Pagata'}`],
      });
      await setDoc(doc(db, basePath, docId), payload);
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setTariBills((prev) =>
          prev.map((t) =>
            t.id === bill.id || t.noticeNumber === bill.noticeNumber ? { ...t, paid: !t.paid } : t
          )
        );
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${basePath}/${docId}`);
    }
  }

  async function handleDeleteTariBill(id: string) {
    if (!user || !dataOwnerUid || !/^[a-zA-Z0-9_-]+$/.test(id)) return;
    const target = tariBills.find((t) => t.id === id);
    const path = `users/${dataOwnerUid}/tariBills/${id}`;
    if (target) {
      setSimulatedOpTitleHint(path, target.period || target.noticeNumber || id);
    }
    try {
      await deleteDoc(doc(db, path));
      if (target) {
        await deleteVaultFile(
          target.pdfFileKey || getTariBillFileKey(target.noticeNumber),
          dataOwnerUid
        );
      }
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setTariBills((prev) => prev.filter((t) => t.id !== id));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  async function handleAddGsePayment(payment: Omit<GsePaymentRecord, 'id'>) {
    if (!user || !dataOwnerUid) return;
    const basePath = `users/${dataOwnerUid}/gsePayments`;
    const dateSlug = payment.paymentDate.replace(/[^0-9]/g, '');
    const docId = `gse_${dateSlug || Date.now()}_${Date.now().toString().slice(-4)}`;
    const payload: Record<string, unknown> = {
      ownerId: dataOwnerUid,
      paymentDate: payment.paymentDate.slice(0, 20),
      year: Number(payment.year),
      paymentType: payment.paymentType,
      period: payment.period.slice(0, 80),
      amountEur: Number(payment.amountEur),
      createdAt: serverTimestamp(),
    };
    if (typeof payment.kwhInjected === 'number' && !Number.isNaN(payment.kwhInjected)) {
      payload.kwhInjected = Number(payment.kwhInjected);
    }
    if (payment.reference && payment.reference.trim()) {
      payload.reference = payment.reference.trim().slice(0, 80);
    }
    if (payment.note && payment.note.trim()) {
      payload.note = payment.note.trim().slice(0, 240);
    }
    if (payment.attachmentFileKey) {
      payload.attachmentFileKey = payment.attachmentFileKey;
    }
    try {
      await setDoc(doc(db, basePath, docId), payload);
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setGsePayments((prev) => [...prev, { ...payment, id: docId }]);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${basePath}/${docId}`);
      throw error;
    }
  }

  async function handleUpdateGsePayment(
    id: string,
    payment: Omit<GsePaymentRecord, 'id'>
  ) {
    if (!user || !dataOwnerUid || !/^[a-zA-Z0-9_-]+$/.test(id)) {
      throw new Error('Non è stato possibile aggiornare il bonifico GSE.');
    }
    const path = `users/${dataOwnerUid}/gsePayments/${id}`;
    const payload: Record<string, unknown> = {
      ownerId: dataOwnerUid,
      paymentDate: payment.paymentDate.slice(0, 20),
      year: Number(payment.year),
      paymentType: payment.paymentType,
      period: payment.period.slice(0, 80),
      amountEur: Number(payment.amountEur),
      createdAt: serverTimestamp(),
    };
    if (typeof payment.kwhInjected === 'number' && !Number.isNaN(payment.kwhInjected)) {
      payload.kwhInjected = Number(payment.kwhInjected);
    }
    if (payment.reference?.trim()) payload.reference = payment.reference.trim().slice(0, 80);
    if (payment.note?.trim()) payload.note = payment.note.trim().slice(0, 240);
    if (payment.attachmentFileKey) {
      payload.attachmentFileKey = payment.attachmentFileKey;
    }
    try {
      await setDoc(doc(db, path), payload);
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setGsePayments((prev) =>
          prev.map((p) => (p.id === id ? { ...payment, id } : p))
        );
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
      throw error;
    }
  }

  async function handleDeleteGsePayment(id: string) {
    if (!user || !dataOwnerUid || !/^[a-zA-Z0-9_-]+$/.test(id)) return;
    const path = `users/${dataOwnerUid}/gsePayments/${id}`;
    const payment = gsePayments.find((entry) => entry.id === id);
    if (payment) {
      setSimulatedOpTitleHint(path, payment.period || payment.paymentDate || id);
    }
    try {
      await deleteDoc(doc(db, path));
      if (payment?.attachmentFileKey) {
        await deleteVaultFiles([payment.attachmentFileKey], dataOwnerUid);
      }
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setGsePayments((prev) => prev.filter((p) => p.id !== id));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
      throw error;
    }
  }

  function resolveArticleQueueLinkMeta(
    article: Omit<HomeArticleRecord, 'id'>,
    docId: string
  ): {
    groupKey?: string;
    groupSection?: string;
    groupTitle?: string;
    actionOverride?: string;
  } {
    const resRef = parseResearchDocumentRef(article.serialNumber);
    if (resRef) {
      const parentRes = productResearches.find((r) => r.id === resRef.researchId);
      return {
        groupKey: `research:${resRef.researchId}`,
        groupSection: 'Prodotti',
        groupTitle: parentRes?.title || 'Prodotto',
        actionOverride: 'Link documento collegato',
      };
    }
    const artRef = parseArticleDocumentRef(article.serialNumber);
    if (artRef) {
      const parentArt = homeArticles.find((a) => a.id === artRef.articleId);
      return {
        groupKey: `article:${artRef.articleId}`,
        groupSection: 'Archivio',
        groupTitle: parentArt?.name || 'Documento collegato',
        actionOverride: 'Link documento collegato',
      };
    }
    const carRef = parseCarDocumentRef(article.serialNumber);
    if (carRef) {
      return {
        groupKey: `car:${carRef.plate}`,
        groupSection: 'Macchina',
        groupTitle: `Auto ${carRef.plate}`,
        actionOverride: 'Documento veicolo',
      };
    }
    if (article.room === SYSTEM_ROOM_RECIPES || docId.startsWith('ricetta_')) {
      return {
        groupKey: `recipe:${docId}`,
        groupSection: 'Ricette',
        groupTitle: article.name.slice(0, 80),
      };
    }
    if (article.room === SYSTEM_ROOM_PASTICCI || docId.startsWith('pasticcio_')) {
      return {
        groupKey: `pasticcio:${docId}`,
        groupSection: 'Pasticci',
        groupTitle: article.name.slice(0, 80),
      };
    }
    if (docId === MAPPA_DOC_ID) {
      return {
        groupKey: 'mappa:model',
        groupSection: 'Mappa',
        groupTitle: 'Configurazione Modello 3D & Misure',
      };
    }
    if (docId === VALIGIA_DOC_ID || article.room === SYSTEM_ROOM_VALIGIA) {
      return {
        groupKey: 'valigia:list',
        groupSection: 'Valigia',
        groupTitle: 'Lista Valigia',
      };
    }
    if (!article.room.startsWith('__') && !docId.startsWith('car_')) {
      return {
        groupKey: `article:${docId}`,
        groupSection: 'Archivio',
        groupTitle: article.name.slice(0, 80),
      };
    }
    return {};
  }

  async function handleAddArticle(
    article: Omit<HomeArticleRecord, 'id'>,
    customPrefix = 'art',
    _manualFile?: File,
    docQueueOptions?: { isOlderVersion?: boolean; forcedId?: string }
  ): Promise<string | undefined> {
    if (!user || !dataOwnerUid) return undefined;
    const basePath = `users/${dataOwnerUid}/homeArticles`;
    const safePrefix = customPrefix.replace(/[^a-zA-Z0-9_-]/g, '') || 'art';
    const cleanForced = docQueueOptions?.forcedId?.replace(/[^a-zA-Z0-9_-]/g, '');
    const docId =
      cleanForced || `${safePrefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const payload: Record<string, unknown> = {
      ownerId: dataOwnerUid,
      name: article.name.slice(0, 80),
      brand: article.brand.slice(0, 60),
      model: article.model.slice(0, 80),
      category: article.category,
      room: article.room.slice(0, 60),
      familyWarranty: Boolean(article.familyWarranty),
      createdAt: serverTimestamp(),
    };
    if (article.purchaseDate && article.purchaseDate.trim()) {
      payload.purchaseDate = article.purchaseDate.trim().slice(0, 20);
    }
    if (
      typeof article.purchasePriceEur === 'number' &&
      Number.isFinite(article.purchasePriceEur) &&
      article.purchasePriceEur >= 0
    ) {
      payload.purchasePriceEur = Math.min(
        1000000,
        Math.round(article.purchasePriceEur * 100) / 100
      );
    }
    if (article.warrantyEnd && article.warrantyEnd.trim()) {
      payload.warrantyEnd = article.warrantyEnd.trim().slice(0, 20);
    }
    if (article.serialNumber && article.serialNumber.trim()) {
      payload.serialNumber = article.serialNumber.trim().slice(0, 80);
    }
    if (article.specs && article.specs.trim()) {
      payload.specs = article.specs.trim().slice(0, 240);
    }
    if (article.notes && article.notes.trim()) {
      payload.notes = article.notes.trim().slice(0, 240);
    }
    if (article.manualFileKey) {
      payload.manualFileKey = article.manualFileKey;
      if (article.manualFileName) payload.manualFileName = article.manualFileName;
    }
    if (article.manualExtractText?.trim()) {
      payload.manualExtractText = article.manualExtractText.trim().slice(0, 12_000);
    }
    try {
      const artDiff = diffHomeArticleFields(undefined, article, docId);
      const linkMeta = resolveArticleQueueLinkMeta(article, docId);
      const isOlderLinkedDoc = Boolean(docQueueOptions?.isOlderVersion && linkMeta.actionOverride);
      const resolvedActionLabel = isOlderLinkedDoc
        ? 'Link allegato (versione vecchia)'
        : linkMeta.actionOverride || 'Nuovo elemento';
      const resolvedChangedDetails = isOlderLinkedDoc
        ? ['Versione vecchia inclusa', ...artDiff.changedDetails]
        : artDiff.changedDetails;
      setSimulatedOpDetailHint(`${basePath}/${docId}`, {
        title: article.name.slice(0, 80),
        actionLabel: resolvedActionLabel,
        groupKey: linkMeta.groupKey,
        groupSection: linkMeta.groupSection,
        groupTitle: linkMeta.groupTitle,
        changedFields: artDiff.changedFields,
        changedDetails: resolvedChangedDetails,
      });
      await setDoc(doc(db, basePath, docId), payload);
      const addedRecord: HomeArticleRecord = {
        ...article,
        id: docId,
        manualFileKey: article.manualFileKey,
        manualFileName: article.manualFileName,
      };
      latestHomeArticlesRef.current = latestHomeArticlesRef.current.some((a) => a.id === docId)
        ? latestHomeArticlesRef.current
        : [...latestHomeArticlesRef.current, addedRecord];
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setHomeArticles((prev) =>
          prev.some((a) => a.id === docId) ? prev : [...prev, addedRecord]
        );
      }
      return docId;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${basePath}/${docId}`);
      throw error;
    }
  }

  function getLatestCarSnapshot() {
    const articles = latestHomeArticlesRef.current;
    const profile = articleToCarProfile(articles.find((a) => a.id === CAR_PROFILE_ID));
    const policy = articleToCarInsurance(
      articles.find((a) => a.id === CAR_POLICY_ID),
      Boolean(canEdit)
    );
    const logs = articles
      .filter(
        (a) =>
          a.room === SYSTEM_ROOM_CAR &&
          a.id !== CAR_PROFILE_ID &&
          a.id !== CAR_POLICY_ID
      )
      .map(articleToCarLog);
    const maxLogKm = logs.reduce(
      (max, entry) => (typeof entry.km === 'number' && entry.km > max ? entry.km : max),
      0
    );
    const effectiveProfile: CarProfile = {
      ...profile,
      currentKm: Math.max(profile.currentKm || 0, maxLogKm),
    };
    const rems = articles
      .filter((a) => a.room === SYSTEM_ROOM_REMINDERS && a.id !== REMINDERS_CONFIG_DOC_ID)
      .map(articleToReminder)
      .filter((r): r is HomeReminderRecord => Boolean(r));
    const docs = articles
      .filter(
        (a) =>
          a.room === SYSTEM_ROOM_DOCUMENTS &&
          a.id !== RECURRING_DOCS_CONFIG_DOC_ID &&
          a.id !== VAULT_E2EE_CONFIG_DOC_ID
      )
      .map(articleToHomeDocument);
    return { profile, effectiveProfile, policy, logs, reminders: rems, documents: docs };
  }

  async function applyReminderUpserts(
    upserts: Array<{ id?: string; forcedId?: string; payload: Omit<HomeReminderRecord, 'id'> }>
  ) {
    for (const item of upserts) {
      if (item.id) {
        await handleUpdateArticle(item.id, reminderToArticlePayload(item.payload));
      } else {
        await handleAddArticle(
          reminderToArticlePayload(item.payload),
          'rem',
          undefined,
          item.forcedId ? { forcedId: item.forcedId } : undefined
        );
      }
    }
  }

  async function handleSaveCarProfile(profile: Omit<CarProfile, 'id'>) {
    if (!user) return;
    const snap = getLatestCarSnapshot();
    await handleUpdateArticle(CAR_PROFILE_ID, carProfileToArticlePayload(profile));
    const upserts = buildRemindersSyncFromCarUpdate({
      prevProfile: snap.profile,
      nextProfile: profile,
      prevPolicy: snap.policy,
      nextPolicy: snap.policy,
      existingReminders: snap.reminders,
      todayIso,
    });
    if (upserts.length > 0) {
      await applyReminderUpserts(upserts);
    }
  }

  async function handleSaveCarPolicy(policy: CarInsurancePolicy) {
    if (!user) return;
    const snap = getLatestCarSnapshot();
    await handleUpdateArticle(CAR_POLICY_ID, carInsuranceToArticlePayload(policy));
    const upserts = buildRemindersSyncFromCarUpdate({
      prevProfile: snap.profile,
      nextProfile: snap.profile,
      prevPolicy: snap.policy,
      nextPolicy: policy,
      existingReminders: snap.reminders,
      todayIso,
    });
    if (upserts.length > 0) {
      await applyReminderUpserts(upserts);
    }
  }

  async function handleAddCarLog(entry: Omit<CarLogEntry, 'id'>) {
    const snap = getLatestCarSnapshot();
    const createdId = await handleAddArticle(carLogToArticlePayload(entry), 'car_log');
    if (!createdId) return;
    const sync = buildSyncFromCarLog({
      logId: createdId,
      entry,
      carProfile: snap.effectiveProfile,
      existingReminders: snap.reminders,
      todayIso,
    });
    if (sync.profilePatch) {
      const { id: _pid, ...pRest } = snap.profile;
      await handleUpdateArticle(
        CAR_PROFILE_ID,
        carProfileToArticlePayload({ ...pRest, ...sync.profilePatch })
      );
    }
    if (sync.reminderUpsert) {
      await applyReminderUpserts([sync.reminderUpsert]);
    }
  }

  async function handleUpdateCarLog(id: string, entry: Omit<CarLogEntry, 'id'>) {
    const snap = getLatestCarSnapshot();
    await handleUpdateArticle(id, carLogToArticlePayload(entry));
    const sync = buildSyncFromCarLog({
      logId: id,
      entry,
      carProfile: snap.effectiveProfile,
      existingReminders: snap.reminders,
      todayIso,
    });
    if (sync.profilePatch) {
      const { id: _pid, ...pRest } = snap.profile;
      await handleUpdateArticle(
        CAR_PROFILE_ID,
        carProfileToArticlePayload({ ...pRest, ...sync.profilePatch })
      );
    }
    if (sync.reminderUpsert) {
      await applyReminderUpserts([sync.reminderUpsert]);
    }
  }

  async function saveSpesaPushSubscriptionsToCloud(
    nextSubs: SpesaPushSubscriptionRecord[]
  ) {
    if (!user || !canEditSpesa || !spesaOwnerUid) return;
    const pushPath = `users/${spesaOwnerUid}/homeArticles/${SPESA_PUSH_SUBSCRIPTIONS_DOC_ID}`;
    const payload = buildSpesaPushSubscriptionsPayload(
      spesaOwnerUid,
      nextSubs,
      serverTimestamp()
    );
    await liveSetDoc(doc(db, pushPath), payload);
    const parsed = parseSpesaPushSubscriptionsDoc(payload);
    spesaPushSubscriptionsRef.current = parsed;
    setSpesaPushSubscriptions(parsed);
  }

  async function readLatestSpesaPushSubscriptionsFromCloud(): Promise<SpesaPushSubscriptionRecord[]> {
    if (!spesaOwnerUid) return spesaPushSubscriptionsRef.current;
    const pushPath = `users/${spesaOwnerUid}/homeArticles/${SPESA_PUSH_SUBSCRIPTIONS_DOC_ID}`;
    try {
      const snap = await getDoc(doc(db, pushPath));
      if (!snap.exists()) return [];
      const parsed = parseSpesaPushSubscriptionsDoc(snap.data());
      spesaPushSubscriptionsRef.current = parsed;
      setSpesaPushSubscriptions(parsed);
      return parsed;
    } catch {
      return spesaPushSubscriptionsRef.current;
    }
  }

  async function mergeAndSaveSpesaPushSubscriptionToCloud(
    sub: SpesaPushSubscriptionRecord
  ) {
    if (!user || !canEditSpesa || !spesaOwnerUid) return;
    const latest = await readLatestSpesaPushSubscriptionsFromCloud();
    const merged = [
      sub,
      ...latest.filter(
        (s) => s.deviceId !== sub.deviceId && s.endpoint !== sub.endpoint
      ),
    ];
    await saveSpesaPushSubscriptionsToCloud(merged);
  }

  const SPESA_PUSH_IDLE_DEBOUNCE_MS = 10_000;
  const SPESA_PUSH_MAX_BATCH_MS = 55_000;
  const SPESA_PUSH_COOLDOWN_MS = 60_000;

  async function flushPendingSpesaPush() {
    if (pendingSpesaPushTimerRef.current !== null) {
      window.clearTimeout(pendingSpesaPushTimerRef.current);
      pendingSpesaPushTimerRef.current = null;
    }
    const batch = pendingSpesaPushRef.current;
    pendingSpesaPushRef.current = null;
    if (!batch || batch.events.length === 0) return;
    if (!user || !canEditSpesa || !spesaOwnerUid) return;
    const consolidated = mergeSpesaCloudEvents(batch.events);
    if (!consolidated) return;
    try {
      let subs = spesaPushSubscriptionsRef.current;
      if (subs.length === 0) {
        subs = await readLatestSpesaPushSubscriptionsFromCloud();
      }
      if (subs.length === 0) return;
      const idToken = await user.getIdToken();
      const summary = formatSpesaEventSummary(consolidated);
      const tag = 'myhome-spesa-sync';
      const { expiredEndpoints, sentCount } = await dispatchSpesaPushToPeers({
        idToken,
        subscriptions: subs,
        senderDeviceId: spesaDeviceId,
        includeSelf: batch.includeSelf,
        title: 'Lista della Spesa',
        body: summary,
        tag,
        event: consolidated,
      });
      if (sentCount > 0) {
        const sentAt = Date.now();
        lastSpesaPushTagRef.current = { tag, sentAt };
        writeLastSpesaPushSentAt(sentAt);
      }
      if (expiredEndpoints.length > 0 && spesaOwnerUid) {
        const latest = await readLatestSpesaPushSubscriptionsFromCloud();
        const expiredSet = new Set(expiredEndpoints);
        const pruned = latest.filter((s) => !expiredSet.has(s.endpoint));
        await saveSpesaPushSubscriptionsToCloud(pruned).catch(() => {});
      }
    } catch {
      // non-blocking push dispatch
    }
  }

  flushPendingSpesaPushRef.current = flushPendingSpesaPush;

  function schedulePendingSpesaPushFlush() {
    if (pendingSpesaPushTimerRef.current !== null) {
      window.clearTimeout(pendingSpesaPushTimerRef.current);
      pendingSpesaPushTimerRef.current = null;
    }
    const batch = pendingSpesaPushRef.current;
    if (!batch) return;
    const now = Date.now();
    const elapsed = now - batch.startedAt;
    const idleDelay = Math.max(
      0,
      Math.min(SPESA_PUSH_IDLE_DEBOUNCE_MS, SPESA_PUSH_MAX_BATCH_MS - elapsed)
    );
    const lastSentAt = Math.max(
      lastSpesaPushTagRef.current?.sentAt ?? 0,
      readLastSpesaPushSentAt()
    );
    const cooldownRemaining =
      lastSentAt > 0 ? Math.max(0, SPESA_PUSH_COOLDOWN_MS - (now - lastSentAt)) : 0;
    const delayMs = Math.max(idleDelay, cooldownRemaining);
    pendingSpesaPushTimerRef.current = window.setTimeout(() => {
      pendingSpesaPushTimerRef.current = null;
      void flushPendingSpesaPushRef.current();
    }, delayMs);
  }

  function handleSpesaLocalActivity() {
    if (!pendingSpesaPushRef.current) return;
    schedulePendingSpesaPushFlush();
  }

  useEffect(() => {
    const flushNow = () => {
      if (pendingSpesaPushRef.current) {
        void flushPendingSpesaPushRef.current();
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushNow();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', flushNow);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', flushNow);
      flushNow();
    };
  }, []);

  async function notifySpesaPeers(event: SpesaCloudEvent, includeSelf = false) {
    if (!user || !canEditSpesa || !spesaOwnerUid) return;
    const now = Date.now();
    const prev = pendingSpesaPushRef.current;
    pendingSpesaPushRef.current = {
      events: [...(prev?.events ?? []), event],
      includeSelf: Boolean(prev?.includeSelf || includeSelf),
      startedAt: prev?.startedAt ?? now,
    };
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      void flushPendingSpesaPushRef.current();
      return;
    }
    schedulePendingSpesaPushFlush();
  }

  function handleChangeSpesaActorName(nextName: string) {
    const clean = saveSpesaActorName(nextName);
    setSpesaActorName(clean);
    if (user && canEditSpesa && spesaOwnerUid) {
      const hasCurrentDevice = spesaPushSubscriptionsRef.current.some(
        (s) => s.deviceId === spesaDeviceId
      );
      if (hasCurrentDevice) {
        const updatedSubs = spesaPushSubscriptionsRef.current.map((s) =>
          s.deviceId === spesaDeviceId
            ? { ...s, actorName: clean, updatedAt: Date.now() }
            : s
        );
        void saveSpesaPushSubscriptionsToCloud(updatedSubs).catch(() => {});
      }
    }
  }

  async function handleEnableSpesaPush(
    preRequestedPermission?: NotificationPermission | 'unsupported'
  ): Promise<EnableSpesaPushResult> {
    if (typeof window === 'undefined') {
      return { ok: false, reason: 'unsupported', message: 'Ambiente non supportato.' };
    }
    const env = inspectSpesaPushEnvironment();
    let resolvedPermission = preRequestedPermission;
    if (
      (!resolvedPermission || resolvedPermission === 'default') &&
      env.isSecureContext &&
      !env.isInIframe &&
      !env.isInAppBrowser &&
      !(env.isIOS && !env.isInstalledPwa) &&
      env.supportsNotification &&
      env.permission === 'default'
    ) {
      resolvedPermission = await requestNotificationPermissionCompat();
    }

    const idToken = user ? await user.getIdToken().catch(() => null) : null;
    const result = await enableSpesaPushForCurrentDevice({
      idToken,
      deviceId: spesaDeviceId,
      actorName: spesaActorName,
      isIOS: env.isIOS,
      isInstalledPwa: env.isInstalledPwa,
      preRequestedPermission: resolvedPermission,
    });
    if (result.ok && result.subscription && user && canEditSpesa && spesaOwnerUid) {
      try {
        await mergeAndSaveSpesaPushSubscriptionToCloud(result.subscription);
      } catch (err) {
        return {
          ok: false,
          reason: 'error',
          message:
            err instanceof Error
              ? `Permesso notifiche concesso, ma il salvataggio sul cloud non è riuscito: ${err.message}`
              : 'Permesso notifiche concesso, ma impossibile registrare questo telefono sul cloud.',
        };
      }
    }
    return result;
  }

  async function handleSendTestSpesaPush(): Promise<{
    ok: boolean;
    sentCount: number;
    message: string;
  }> {
    if (!user || !canEditSpesa) {
      return {
        ok: false,
        sentCount: 0,
        message: 'Accedi prima con un account autorizzato per la Spesa.',
      };
    }
    const testEvent: SpesaCloudEvent = {
      id: `evt_${Date.now()}_test`,
      deviceId: spesaDeviceId,
      actorName: spesaActorName,
      action: 'added',
      items: ['Notifica di test'],
      at: Date.now(),
    };
    const testBody = `Test da ${spesaActorName}: sincronizzazione e notifiche Spesa attive!`;
    await showLocalSpesaNotification('Lista della Spesa', testBody, 'myhome-spesa-test');
    const idToken = await user.getIdToken().catch(() => null);
    if (!idToken || spesaPushSubscriptions.length === 0) {
      return {
        ok: true,
        sentCount: 0,
        message:
          'Notifica locale inviata. Attiva le notifiche anche sull’altro telefono per il push in background.',
      };
    }
    const res = await dispatchSpesaPushToPeers({
      idToken,
      subscriptions: spesaPushSubscriptions,
      senderDeviceId: spesaDeviceId,
      includeSelf: true,
      title: 'Lista della Spesa',
      body: testBody,
      tag: 'myhome-spesa-test',
      immediate: true,
    });
    void testEvent;
    return {
      ok: true,
      sentCount: res.sentCount,
      message:
        res.sentCount > 0
          ? `Notifica push inviata a ${res.sentCount} ${res.sentCount === 1 ? 'dispositivo' : 'dispositivi'}!`
          : 'Anteprima locale mostrata. Verifica l’URL backend Render e i permessi push sugli altri telefoni.',
    };
  }

  async function handleSaveSpesaPartnerEmails(emails: string[]) {
    if (!user || !isPrimaryOwner) return;
    const clean = Array.from(
      new Set(
        emails
          .map((e) => e.trim().toLowerCase())
          .filter((e) => e.includes('@') && e.length <= 120)
      )
    ).slice(0, 12);
    await liveSetDoc(
      doc(db, 'appMeta/spesaAccess'),
      {
        ownerUid: user.uid,
        partnerEmails: clean,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    setSpesaPartnerEmails(clean);
  }

  function buildGroceryFirestorePayload(
    ownerUid: string,
    article: Omit<HomeArticleRecord, 'id'>
  ): Record<string, unknown> {
    const payload: Record<string, unknown> = {
      ownerId: ownerUid,
      name: article.name.slice(0, 80),
      brand: article.brand.slice(0, 60),
      model: article.model.slice(0, 80),
      category: article.category,
      room: SYSTEM_ROOM_GROCERY,
      familyWarranty: Boolean(article.familyWarranty),
      createdAt: serverTimestamp(),
    };
    if (article.specs && article.specs.trim()) {
      payload.specs = article.specs.trim().slice(0, 240);
    }
    if (article.notes && article.notes.trim()) {
      payload.notes = article.notes.trim().slice(0, 240);
    }
    if (article.manualExtractText?.trim()) {
      payload.manualExtractText = article.manualExtractText.trim().slice(0, 12_000);
    }
    return payload;
  }

  async function handleAddGroceryProduct(
    product: Omit<GroceryProduct, 'id'>
  ): Promise<string | undefined> {
    if (!user || !canEditSpesa || !spesaOwnerUid) return undefined;
    const basePath = `users/${spesaOwnerUid}/homeArticles`;
    const docId = `spesa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const article = groceryProductToArticlePayload(product);
    const payload = buildGroceryFirestorePayload(spesaOwnerUid, article);
    try {
      setSimulatedOpDetailHint(`${basePath}/${docId}`, {
        title: article.name.slice(0, 80),
        actionLabel: 'Nuovo articolo spesa',
      });
      await liveSetDoc(doc(db, basePath, docId), payload);
      setSpesaArticles((prev) => {
        const next = prev.some((a) => a.id === docId)
          ? prev
          : [...prev, { ...article, id: docId }];
        writeCachedSpesaArticles(next);
        return next;
      });
      void notifySpesaPeers({
        id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        deviceId: spesaDeviceId,
        actorName: spesaActorName,
        action: 'created',
        items: [product.name],
        at: Date.now(),
      });
      return docId;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${basePath}/${docId}`);
      throw error;
    }
  }

  async function handleUpdateGroceryProduct(id: string, product: Omit<GroceryProduct, 'id'>) {
    if (!user || !canEditSpesa || !spesaOwnerUid || !/^[a-zA-Z0-9_-]+$/.test(id)) return;
    const path = `users/${spesaOwnerUid}/homeArticles/${id}`;
    const article = groceryProductToArticlePayload(product);
    const payload = buildGroceryFirestorePayload(spesaOwnerUid, article);
    if (!payload.specs) payload.specs = deleteField();
    if (!payload.notes) payload.notes = deleteField();
    if (!payload.manualExtractText) payload.manualExtractText = deleteField();
    try {
      setSimulatedOpDetailHint(path, {
        title: article.name.slice(0, 80),
        actionLabel: 'Modifica articolo spesa',
      });
      await liveSetDoc(doc(db, path), payload, { merge: true });
      setSpesaArticles((prev) => {
        const next = prev.some((a) => a.id === id)
          ? prev.map((a) => (a.id === id ? { ...article, id } : a))
          : [...prev, { ...article, id }];
        writeCachedSpesaArticles(next);
        return next;
      });
      void notifySpesaPeers({
        id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        deviceId: spesaDeviceId,
        actorName: spesaActorName,
        action: 'edited',
        items: [product.name],
        at: Date.now(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
      throw error;
    }
  }

  async function handleSyncGroceryShoppingList(
    state: GroceryShoppingListCloudState,
    baseState?: GroceryShoppingListCloudState | null
  ): Promise<GroceryShoppingListCloudState | undefined> {
    if (!user || !canEditSpesa || !spesaOwnerUid) return undefined;
    const path = `users/${spesaOwnerUid}/homeArticles/${GROCERY_SHOPPING_LIST_DOC_ID}`;
    const docRef = doc(db, path);

    const writeHint = (merged: GroceryShoppingListCloudState) => {
      const totalCount = merged.ids.length + merged.quickItems.length;
      setSimulatedOpDetailHint(path, {
        title:
          totalCount === 0
            ? 'Lista spesa (vuota)'
            : `Lista spesa (${totalCount} ${totalCount === 1 ? 'articolo' : 'articoli'})`,
        actionLabel: 'Lista spesa aggiornata',
      });
    };

    if (isFirestoreQuotaExceededActive()) {
      const fallbackMerged = mergeGroceryShoppingListStates(
        baseState ?? null,
        state,
        cloudShoppingListState
      );
      writeHint(fallbackMerged);
      const payload = buildGroceryShoppingListFirestorePayload(
        spesaOwnerUid,
        fallbackMerged,
        serverTimestamp()
      );
      await liveSetDoc(docRef, payload);
      setCloudShoppingListState(fallbackMerged);
      writeCachedCloudShoppingListState(fallbackMerged);
      return fallbackMerged;
    }

    try {
      const mergedState = await raceWithFirestoreQuotaAbort(
        runTransaction(db, async (tx) => {
          const snap = await tx.get(docRef);
          const remoteState = snap.exists()
            ? parseGroceryShoppingListDoc(snap.data() as Record<string, unknown>)
            : null;
          const merged = mergeGroceryShoppingListStates(baseState ?? null, state, remoteState);
          const payload = buildGroceryShoppingListFirestorePayload(
            spesaOwnerUid,
            merged,
            serverTimestamp()
          );
          tx.set(docRef, payload);
          return merged;
        })
      );
      recordFirestoreReadsExecuted(1, 1);
      recordFirestoreWritesExecuted(1, 'Sync live Spesa (transazione)');
      writeHint(mergedState);
      setCloudShoppingListState(mergedState);
      writeCachedCloudShoppingListState(mergedState);
      if (mergedState.lastEvent && mergedState.lastEvent.deviceId === spesaDeviceId) {
        void notifySpesaPeers(mergedState.lastEvent);
      }
      return mergedState;
    } catch (error) {
      if (isFirestoreQuotaError(error) || isFirestoreQuotaExceededActive()) {
        notifyFirestoreQuotaExceeded();
        const fallbackMerged = mergeGroceryShoppingListStates(
          baseState ?? null,
          state,
          cloudShoppingListState
        );
        writeHint(fallbackMerged);
        const payload = buildGroceryShoppingListFirestorePayload(
          spesaOwnerUid,
          fallbackMerged,
          serverTimestamp()
        );
        await liveSetDoc(docRef, payload);
        setCloudShoppingListState(fallbackMerged);
        writeCachedCloudShoppingListState(fallbackMerged);
        return fallbackMerged;
      }
      handleFirestoreError(error, OperationType.UPDATE, path);
      throw error;
    }
  }

  async function syncButcherOrderReminder(state: GroceryMeatFishState) {
    if (!user || !canEdit || !dataOwnerUid || isFirestoreWritesDisabled()) return;
    if (!state.lastButcherOrderDate || !/^\d{4}-\d{2}-\d{2}$/.test(state.lastButcherOrderDate)) {
      return;
    }
    if (butcherSyncInFlightRef.current) return;
    butcherSyncInFlightRef.current = true;
    try {
      const { durationMonths, durationDays } = parseButcherCadenceDuration(state.butcherCadence);
      const butcherTitle = `Riordino ${state.butcherName || 'macelleria'}`;
      const cadenceLabel = state.butcherCadence || '1 mese e mezzo';
      const notesText = `Scorta di ${cadenceLabel} terminata (${state.butcherName}${
        state.butcherPhone ? ` · ${state.butcherPhone}` : ''
      }): probabilmente hai consumato tutto in freezer, verifica i tagli e rifai l'ordine.`;

      const dedupedAll = dedupeButcherReminders(
        getLatestCarSnapshot().reminders,
        GROCERY_MEAT_FISH_DOC_ID
      );
      const existing = dedupedAll.find((r) => r.sourceDocId === GROCERY_MEAT_FISH_DOC_ID);

      const alreadyAligned =
        existing &&
        !existing.completed &&
        existing.startDate === state.lastButcherOrderDate &&
        (existing.durationYears || 0) === 0 &&
        (existing.durationMonths || 0) === durationMonths &&
        (existing.durationDays || 0) === durationDays &&
        existing.title === butcherTitle &&
        existing.notifyEnabled;

      if (alreadyAligned) return;

      const payload: Omit<HomeReminderRecord, 'id'> = {
        title: butcherTitle,
        category: 'altro',
        startDate: state.lastButcherOrderDate,
        durationYears: 0,
        durationMonths,
        durationDays,
        notifyEnabled: true,
        leadMonths: 0,
        leadDays: 0,
        notifyEmail: true,
        notifyWhatsapp: true,
        renewable: true,
        completed: false,
        completedDate: undefined,
        lastNotifiedDate:
          existing && existing.startDate === state.lastButcherOrderDate
            ? existing.lastNotifiedDate
            : undefined,
        lastRenewalDate: state.lastButcherOrderDate,
        renewalCount:
          existing && existing.startDate !== state.lastButcherOrderDate
            ? (existing.renewalCount || 0) + 1
            : existing?.renewalCount || 0,
        notes: notesText,
        sourceDocId: GROCERY_MEAT_FISH_DOC_ID,
      };

      lastSyncedButcherReminderKeyRef.current = `${state.lastButcherOrderDate}|${state.butcherCadence}|${state.butcherName}`;
      await applyReminderUpserts([
        {
          id: existing?.id,
          forcedId: existing ? undefined : BUTCHER_ORDER_REMINDER_ID,
          payload,
        },
      ]);
    } finally {
      butcherSyncInFlightRef.current = false;
    }
  }

  async function handleSyncGroceryMeatFish(nextState: GroceryMeatFishState) {
    if (!user || !canEditSpesa || !spesaOwnerUid) return;
    const path = `users/${spesaOwnerUid}/homeArticles/${GROCERY_MEAT_FISH_DOC_ID}`;
    const stampedState: GroceryMeatFishState = {
      ...nextState,
      updatedAt: Date.now(),
    };
    const payload = buildGroceryMeatFishFirestorePayload(
      spesaOwnerUid,
      stampedState,
      serverTimestamp()
    );
    try {
      const fishToBuyCount = stampedState.fishItems.length;
      const meatSelectedCount = stampedState.butcherItems.filter((item) => item.checked).length;
      setSimulatedOpDetailHint(path, {
        title: `Carne & Pesce (${meatSelectedCount} tagli · ${fishToBuyCount} pesce)`,
        actionLabel: 'Ordine carne e pesce aggiornato',
      });
      if (stampedState.lastButcherOrderDate) {
        lastSyncedButcherReminderKeyRef.current = `${stampedState.lastButcherOrderDate}|${stampedState.butcherCadence}|${stampedState.butcherName}`;
      }
      setMeatFishState(stampedState);
      writeCachedMeatFishState(stampedState);
      await liveSetDoc(doc(db, path), payload);
      await syncButcherOrderReminder(stampedState);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
      throw error;
    }
  }

  async function handleSaveUserSpesaPrefs(
    mode: GroceryVariantDisplayMode,
    updatedAt: number
  ) {
    if (!user?.email || !canEditSpesa || !spesaOwnerUid) return;
    const cleanEmail = user.email.trim().toLowerCase();
    const docId = getSpesaUserPrefsDocId(cleanEmail);
    const path = `users/${spesaOwnerUid}/homeArticles/${docId}`;
    const prefs: SpesaUserPrefsRecord = {
      email: cleanEmail,
      variantDisplayMode: mode,
      updatedAt,
    };
    const payload = buildSpesaUserPrefsPayload(spesaOwnerUid, prefs, serverTimestamp());
    try {
      setSimulatedOpDetailHint(path, {
        title: `Preferenza vista Spesa (${mode === 'separate' ? 'Separati' : 'Raggruppati'})`,
        actionLabel: 'Preferenze Spesa salvate',
      });
      await setDoc(doc(db, path), payload);
      setUserSpesaPrefs(prefs);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
      throw error;
    }
  }

  async function syncDocumentSideEffects(
    syncPlan: ReturnType<typeof buildSyncPlanFromDocument>,
    snap: ReturnType<typeof getLatestCarSnapshot>,
    preAllocatedRemId?: string
  ) {
    if (syncPlan.profilePatch) {
      const { id: _pid, ...pRest } = snap.profile;
      await handleUpdateArticle(
        CAR_PROFILE_ID,
        carProfileToArticlePayload({ ...pRest, ...syncPlan.profilePatch })
      );
    }
    if (syncPlan.policyPatch) {
      await handleUpdateArticle(
        CAR_POLICY_ID,
        carInsuranceToArticlePayload({
          ...snap.policy,
          ...syncPlan.policyPatch,
          lastDocUpdatedAt: new Date().toLocaleDateString('it-IT'),
        })
      );
    }
    if (syncPlan.reminderUpsert) {
      if (syncPlan.reminderUpsert.id) {
        await handleUpdateArticle(
          syncPlan.reminderUpsert.id,
          reminderToArticlePayload(syncPlan.reminderUpsert.payload)
        );
      } else {
        await handleAddArticle(
          reminderToArticlePayload(syncPlan.reminderUpsert.payload),
          'rem',
          undefined,
          preAllocatedRemId ? { forcedId: preAllocatedRemId } : undefined
        );
      }
    }
    if (syncPlan.extraReminderUpserts && syncPlan.extraReminderUpserts.length > 0) {
      await applyReminderUpserts(syncPlan.extraReminderUpserts);
    }
    if (syncPlan.carLogUpsert) {
      await handleUpdateArticle(
        syncPlan.carLogUpsert.id,
        carLogToArticlePayload(syncPlan.carLogUpsert.payload)
      );
    }
  }

  async function syncReminderSideEffects(
    reminderId: string,
    reminder: Omit<HomeReminderRecord, 'id'>,
    prevReminder: HomeReminderRecord | undefined,
    snap: ReturnType<typeof getLatestCarSnapshot>,
    options?: { skipAutoDocCreation?: boolean }
  ) {
    const carSync = buildCarSyncFromReminder({
      reminderId,
      reminder,
      prevReminder,
      carProfile: snap.effectiveProfile,
      carPolicy: snap.policy,
      carLogs: snap.logs,
      existingDocuments: snap.documents,
      skipAutoDocCreation: options?.skipAutoDocCreation,
      todayIso,
    });
    if (carSync.profilePatch) {
      const { id: _pid, ...pRest } = snap.profile;
      await handleUpdateArticle(
        CAR_PROFILE_ID,
        carProfileToArticlePayload({ ...pRest, ...carSync.profilePatch })
      );
    }
    if (carSync.policyPatch) {
      await handleUpdateArticle(
        CAR_POLICY_ID,
        carInsuranceToArticlePayload({
          ...snap.policy,
          ...carSync.policyPatch,
          lastDocUpdatedAt: new Date().toLocaleDateString('it-IT'),
        })
      );
    }
    if (carSync.carLogUpsert) {
      await handleUpdateArticle(
        carSync.carLogUpsert.id,
        carLogToArticlePayload(carSync.carLogUpsert.payload)
      );
    }
    if (carSync.documentUpsert) {
      if (carSync.documentUpsert.isNew) {
        await handleAddArticle(
          homeDocumentToArticlePayload(carSync.documentUpsert.payload),
          'doc',
          undefined,
          { forcedId: carSync.documentUpsert.id }
        );
      } else {
        await handleUpdateArticle(
          carSync.documentUpsert.id,
          homeDocumentToArticlePayload(carSync.documentUpsert.payload)
        );
      }
    }
    if (carSync.reminderPatch) {
      await handleUpdateArticle(
        reminderId,
        reminderToArticlePayload({ ...reminder, ...carSync.reminderPatch })
      );
    }
    if (reminder.quietanzaDocId) {
      const qArt = latestHomeArticlesRef.current.find((a) => a.id === reminder.quietanzaDocId);
      if (qArt && qArt.room === SYSTEM_ROOM_DOCUMENTS) {
        const qDoc = articleToHomeDocument(qArt);
        if (qDoc.linkedReminderId !== reminderId) {
          const { id: _qid, ...qRest } = qDoc;
          await handleUpdateArticle(
            reminder.quietanzaDocId,
            homeDocumentToArticlePayload({ ...qRest, linkedReminderId: reminderId })
          );
        }
      }
    }
  }

  async function buildDeepPayslipFromSource(
    docRecord: HomeDocumentRecord,
    source?: { file?: File; extractedText?: string; denseText?: string }
  ): Promise<{ entry: Omit<WorkPayslipEntry, 'id'>; id: string } | null> {
    let rawText = source?.extractedText || '';
    let denseText = source?.denseText || '';

    if (!rawText && source?.file) {
      const isPdf =
        source.file.type === 'application/pdf' || /\.pdf$/i.test(source.file.name || '');
      if (isPdf) {
        try {
          const bytes = new Uint8Array(await source.file.arrayBuffer());
          const inspected = await extractPdfTextAndMetadataFromBytes(bytes, 6);
          rawText = inspected.text;
          denseText = inspected.denseText;
        } catch {
          rawText = '';
        }
      }
    }

    if (!rawText && docRecord.attachmentKey && dataOwnerUid) {
      await waitForPendingAccountAutoUnlock(dataOwnerUid);
      const currentCryptoSnap = getVaultCryptoState();
      if (!currentCryptoSnap.configured || currentCryptoSnap.unlocked) {
        try {
          const stored = await getVaultFile(docRecord.attachmentKey, dataOwnerUid);
          if (stored) {
            const bytes = new Uint8Array(await stored.blob.arrayBuffer());
            const inspected = await extractPdfTextAndMetadataFromBytes(bytes, 6);
            rawText = inspected.text;
            denseText = inspected.denseText;
          }
        } catch {
          rawText = '';
        }
      }
    }

    if (!rawText.trim() && !denseText.trim()) return null;

    const fin = parsePayslipFinancialsFromText(rawText, docRecord.fileName || docRecord.title, {
      title: docRecord.title,
      provider: docRecord.provider,
      notes: docRecord.notes,
      denseText,
    });
    if (typeof fin.netPayEur !== 'number' || fin.netPayEur <= 0) return null;

    const fallbackYM = extractMonthAndYearFromDoc(docRecord);
    const resolvedYear = fin.year || fallbackYM.year || new Date().getFullYear();
    const resolvedMonth = fin.month || fallbackYM.month || 1;
    const resolvedSpecialTag = fin.specialTag || fallbackYM.specialTag || undefined;
    const holder: WorkHolderId = fin.holder || getCedolinoHolder(docRecord) || 'maurizio';

    const existingPayslips = latestHomeArticlesRef.current
      .filter((a) => isWorkPayslipArticle(a))
      .map(articleToWorkPayslip)
      .filter((x): x is WorkPayslipEntry => Boolean(x));

    const existingMatch = existingPayslips.find(
      (p) =>
        p.sourceDocId === docRecord.id ||
        p.id ===
          buildWorkPayslipDocId({
            holder,
            year: resolvedYear,
            month: resolvedMonth,
            specialTag: resolvedSpecialTag,
          })
    );

    const holderConfiguredCompany =
      resolveCedolinoHolderConfigs(articleToRecurringConfig(latestHomeArticlesRef.current))[holder]
        ?.provider;
    const rawProfileArt = latestHomeArticlesRef.current.find(
      (a) => isWorkProfileArticle(a) && a.id === getWorkProfileDocId(holder)
    );
    const rawProfileCompany = rawProfileArt
      ? articleToWorkProfile(rawProfileArt, holder).companyName
      : undefined;
    const holderProfileCompany =
      rawProfileCompany &&
      rawProfileCompany !== 'Datore di Lavoro' &&
      !isCorruptedPayslipCompanyLabel(rawProfileCompany)
        ? rawProfileCompany
        : undefined;
    const siblingHolderCompany = existingPayslips.find(
      (p) =>
        p.holder === holder &&
        p.company &&
        p.company !== 'Datore di Lavoro' &&
        !isCorruptedPayslipCompanyLabel(p.company)
    )?.company;
    const cleanFinCompany =
      fin.company &&
      fin.company !== 'Datore di Lavoro' &&
      !isCorruptedPayslipCompanyLabel(fin.company)
        ? fin.company
        : undefined;
    const cleanDocProvider =
      docRecord.provider &&
      docRecord.provider !== 'Datore di Lavoro' &&
      !isCorruptedPayslipCompanyLabel(docRecord.provider)
        ? docRecord.provider
        : undefined;
    const cleanConfiguredCompany =
      holderConfiguredCompany &&
      holderConfiguredCompany !== 'Datore di Lavoro' &&
      !isCorruptedPayslipCompanyLabel(holderConfiguredCompany)
        ? holderConfiguredCompany
        : undefined;
    const cleanExistingCompany =
      existingMatch?.company &&
      existingMatch.company !== 'Datore di Lavoro' &&
      !isCorruptedPayslipCompanyLabel(existingMatch.company)
        ? existingMatch.company
        : undefined;
    const preferConfiguredOverParsed = Boolean(
      cleanConfiguredCompany &&
        (!cleanFinCompany ||
          cleanFinCompany.toLowerCase().includes(cleanConfiguredCompany.toLowerCase()))
    );
    const resolvedCompany = preferConfiguredOverParsed
      ? cleanConfiguredCompany
      : cleanFinCompany ||
        cleanDocProvider ||
        cleanConfiguredCompany ||
        holderProfileCompany ||
        siblingHolderCompany ||
        cleanExistingCompany;

    const entry: Omit<WorkPayslipEntry, 'id'> = {
      holder,
      year: resolvedYear,
      month: resolvedMonth,
      specialTag: resolvedSpecialTag,
      sourceDocId: docRecord.id,
      deepVersion: CURRENT_PAYSLIP_DEEP_VERSION,
      netPayEur: fin.netPayEur,
      grossPayEur: fin.grossPayEur,
      totalDeductionsEur: fin.totalDeductionsEur,
      taxableInpsEur: fin.taxableInpsEur,
      taxableIrpefEur: fin.taxableIrpefEur,
      irpefPaidEur: fin.irpefPaidEur,
      irpefGrossEur: fin.irpefGrossEur,
      irpefDeductionsEur: fin.irpefDeductionsEur,
      regionalSurtaxEur: fin.regionalSurtaxEur,
      municipalSurtaxEur: fin.municipalSurtaxEur,
      inpsWorkerEur: fin.inpsWorkerEur,
      tfrMonthEur: fin.tfrMonthEur,
      tfrFundTotalEur: fin.tfrFundTotalEur,
      overtimeEur: fin.overtimeEur,
      mealVouchersCount: fin.mealVouchersCount,
      mealVoucherUnitEur: fin.mealVoucherUnitEur,
      mealVouchersTotalEur: fin.mealVouchersTotalEur,
      trattamentoIntegrativoOrUltDetrEur: fin.trattamentoIntegrativoOrUltDetrEur,
      empHealthFundName: fin.empHealthFundName,
      empHealthFundEur: fin.empHealthFundEur,
      ytdGrossEur: fin.ytdGrossEur,
      ytdInpsEur: fin.ytdInpsEur,
      ytdIrpefEur: fin.ytdIrpefEur,
      company: resolvedCompany,
      contractType: fin.contractType,
      ccnlName: fin.ccnlName,
      level: fin.level,
      hireDate: fin.hireDate,
      hireYear: fin.hireYear,
      partTimePct: fin.partTimePct,
      workedDays: fin.workedDays,
      workedHours: fin.workedHours,
      tfrDestinationDetected: fin.tfrDestinationDetected,
      fondoPensioneName: fin.fondoPensioneName,
      mensilitaDetected: fin.mensilitaDetected,
      birthYear: fin.birthYear,
      gender: fin.gender,
      paymentDate: fin.paymentDate,
      ibanMasked: fin.ibanMasked,
      fixedElements: fin.fixedElements.length > 0 ? fin.fixedElements : undefined,
      lineItems: fin.lineItems.length > 0 ? fin.lineItems : undefined,
      leaveBalances: fin.leaveBalances,
      notes: existingMatch?.notes,
      parsedFromPdf: true,
      updatedAtMs: Date.now(),
    };

    const targetId =
      existingMatch?.id ||
      buildWorkPayslipDocId({
        holder,
        year: resolvedYear,
        month: resolvedMonth,
        specialTag: fin.specialTag,
      });

    return { entry, id: targetId };
  }

  async function syncUploadedCedolinoToWork(
    docRecord: HomeDocumentRecord,
    source?: { file?: File; extractedText?: string; denseText?: string }
  ): Promise<{ synced: boolean; entry?: WorkPayslipEntry }> {
    if (!user || !dataOwnerUid || !isCedolinoDocument(docRecord)) return { synced: false };
    const built = await buildDeepPayslipFromSource(docRecord, source);
    if (!built) return { synced: false };
    await handleUpsertWorkPayslip(built.entry, built.id, { fromPdfParser: true });
    return { synced: true, entry: { ...built.entry, id: built.id } };
  }

  async function syncUploadedOfficialCareerDocToWork(
    docRecord: HomeDocumentRecord,
    source?: {
      file?: File;
      extractedText?: string;
      denseText?: string;
      preferredHolder?: WorkHolderId;
    }
  ) {
    if (!user || !dataOwnerUid || !isOfficialCareerDocument(docRecord)) return null;

    let rawText = source?.extractedText || '';
    let denseText = source?.denseText || '';

    if (!rawText && source?.file) {
      const isPdf =
        source.file.type === 'application/pdf' || /\.pdf$/i.test(source.file.name || '');
      if (isPdf) {
        try {
          const bytes = new Uint8Array(await source.file.arrayBuffer());
          const inspected = await extractPdfTextAndMetadataFromBytes(bytes, 12);
          rawText = inspected.text;
          denseText = inspected.denseText;
        } catch {
          rawText = '';
        }
      }
    }

    if (!rawText && docRecord.attachmentKey && dataOwnerUid) {
      await waitForPendingAccountAutoUnlock(dataOwnerUid);
      const currentCryptoSnap = getVaultCryptoState();
      if (!currentCryptoSnap.configured || currentCryptoSnap.unlocked) {
        try {
          const stored = await getVaultFile(docRecord.attachmentKey, dataOwnerUid);
          if (stored) {
            const bytes = new Uint8Array(await stored.blob.arrayBuffer());
            const inspected = await extractPdfTextAndMetadataFromBytes(bytes, 12);
            rawText = inspected.text;
            denseText = inspected.denseText;
          }
        } catch {
          rawText = '';
        }
      }
    }

    if (!rawText.trim() && !denseText.trim()) return null;

    const parsed = parseOfficialCareerDocumentText(
      rawText,
      docRecord.fileName || docRecord.title,
      {
        denseText,
        title: docRecord.title,
        provider: docRecord.provider,
        notes: docRecord.notes,
        referenceCode: docRecord.referenceCode,
        preferredHolder: source?.preferredHolder,
      }
    );
    if (!parsed.kind) return null;

    const targetHolder: WorkHolderId = parsed.holder || source?.preferredHolder || 'maurizio';
    const rawArt = latestHomeArticlesRef.current.find(
      (a) => isWorkProfileArticle(a) && a.id === getWorkProfileDocId(targetHolder)
    );
    const currentProfile = articleToWorkProfile(rawArt, targetHolder);
    const { nextProfile, changed } = applyParsedOfficialCareerDocToProfile(currentProfile, parsed, {
      docId: docRecord.id,
      docLabel: docRecord.title || docRecord.fileName || 'Documento ufficiale',
    });
    if (changed) {
      await handleSaveWorkProfile(nextProfile);
    }
    return { holder: targetHolder, parsed };
  }

  async function handleAddDocument(
    docItem: Omit<HomeDocumentRecord, 'id'>,
    options?: {
      isOlderVersion?: boolean;
      extractedText?: string;
      denseText?: string;
      carData?: ParsedCarStructuredData;
    }
  ) {
    const docId = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const snap = getLatestCarSnapshot();
    const syncPlan = buildSyncPlanFromDocument({
      docId,
      doc: docItem,
      existingReminders: snap.reminders,
      existingCarLogs: snap.logs,
      carProfile: snap.effectiveProfile,
      carPolicy: snap.policy,
      todayIso,
      extractedText: options?.extractedText,
      carData: options?.carData,
    });
    let preAllocatedRemId: string | undefined;
    if (syncPlan.reminderUpsert && !syncPlan.reminderUpsert.id) {
      preAllocatedRemId = `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      syncPlan.enrichedDoc.linkedReminderId = preAllocatedRemId;
    }
    const createdDocId = await handleAddArticle(
      homeDocumentToArticlePayload(syncPlan.enrichedDoc),
      'doc',
      undefined,
      { isOlderVersion: options?.isOlderVersion, forcedId: docId }
    );
    await syncDocumentSideEffects(syncPlan, snap, preAllocatedRemId);
    const finalDocRecord: HomeDocumentRecord = {
      ...syncPlan.enrichedDoc,
      id: createdDocId || docId,
    };
    if (isCedolinoDocument(finalDocRecord)) {
      await syncUploadedCedolinoToWork(finalDocRecord, {
        extractedText: options?.extractedText,
        denseText: options?.denseText,
      }).catch((err) => {
        console.warn('Auto-sync cedolino verso Lavoro non riuscito:', err);
      });
    } else if (isOfficialCareerDocument(finalDocRecord)) {
      await syncUploadedOfficialCareerDocToWork(finalDocRecord, {
        extractedText: options?.extractedText,
        denseText: options?.denseText,
      }).catch((err) => {
        console.warn('Auto-sync documento ufficiale verso Lavoro non riuscito:', err);
      });
    }
    return createdDocId;
  }

  async function handleUpdateDocument(
    id: string,
    docItem: Omit<HomeDocumentRecord, 'id'>,
    options?: {
      extractedText?: string;
      denseText?: string;
      carData?: ParsedCarStructuredData;
      explicitReminderLinkChange?: boolean;
    }
  ) {
    const prevArt = latestHomeArticlesRef.current.find((a) => a.id === id);
    const prevDoc = prevArt ? articleToHomeDocument(prevArt) : undefined;
    const snap = getLatestCarSnapshot();
    const syncPlan = buildSyncPlanFromDocument({
      docId: id,
      doc: docItem,
      prevDoc,
      existingReminders: snap.reminders,
      existingCarLogs: snap.logs,
      carProfile: snap.effectiveProfile,
      carPolicy: snap.policy,
      todayIso,
      extractedText: options?.extractedText,
      carData: options?.carData,
      explicitReminderLinkChange: options?.explicitReminderLinkChange,
    });
    let preAllocatedRemId: string | undefined;
    if (syncPlan.reminderUpsert && !syncPlan.reminderUpsert.id) {
      preAllocatedRemId = `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      syncPlan.enrichedDoc.linkedReminderId = preAllocatedRemId;
    }
    await handleUpdateArticle(id, homeDocumentToArticlePayload(syncPlan.enrichedDoc));
    await syncDocumentSideEffects(syncPlan, snap, preAllocatedRemId);

    const updatedDocRecord: HomeDocumentRecord = { ...syncPlan.enrichedDoc, id };
    const linkedPayArt = latestHomeArticlesRef.current.find((a) => {
      if (!isWorkPayslipArticle(a)) return false;
      const p = articleToWorkPayslip(a);
      return p?.sourceDocId === id;
    });
    const linkedPay = linkedPayArt ? articleToWorkPayslip(linkedPayArt) : null;

    if (isCedolinoDocument(updatedDocRecord)) {
      if (options?.extractedText || options?.denseText) {
        try {
          const built = await buildDeepPayslipFromSource(updatedDocRecord, {
            extractedText: options.extractedText,
            denseText: options.denseText,
          });
          if (built) {
            const desiredId = buildWorkPayslipDocId(built.entry);
            if (linkedPay && linkedPay.id !== desiredId) {
              await handleDeleteArticle(linkedPay.id);
            }
            await handleUpsertWorkPayslip(built.entry, desiredId, { fromPdfParser: true });
          }
        } catch (err) {
          console.warn('Auto-sync aggiornamento cedolino verso Lavoro non riuscito:', err);
        }
      } else if (!linkedPay && updatedDocRecord.attachmentKey) {
        await syncUploadedCedolinoToWork(updatedDocRecord).catch((err) => {
          console.warn('Auto-sync cedolino convertito verso Lavoro non riuscito:', err);
        });
      } else if (linkedPay) {
        const newHolder = getCedolinoHolder(updatedDocRecord);
        const newProvider =
          updatedDocRecord.provider && updatedDocRecord.provider !== 'Datore di Lavoro'
            ? updatedDocRecord.provider
            : linkedPay.company;
        const resolvedHolder = newHolder || linkedPay.holder;
        const nextTargetId = buildWorkPayslipDocId({
          holder: resolvedHolder,
          year: linkedPay.year,
          month: linkedPay.month,
          specialTag: linkedPay.specialTag,
        });
        if (
          resolvedHolder !== linkedPay.holder ||
          (newProvider && newProvider !== linkedPay.company) ||
          linkedPay.id !== nextTargetId
        ) {
          const { id: existingId, ...rest } = linkedPay;
          if (existingId !== nextTargetId) {
            await handleDeleteArticle(existingId);
          }
          await handleUpsertWorkPayslip(
            {
              ...rest,
              holder: resolvedHolder,
              company: newProvider,
            },
            nextTargetId,
            { fromPdfParser: true }
          );
        }
      }
    } else {
      if (linkedPay) {
        await handleDeleteArticle(linkedPay.id);
      }
      if (isOfficialCareerDocument(updatedDocRecord)) {
        await syncUploadedOfficialCareerDocToWork(updatedDocRecord, {
          extractedText: options?.extractedText,
          denseText: options?.denseText,
        }).catch((err) => {
          console.warn('Auto-sync aggiornamento documento ufficiale verso Lavoro non riuscito:', err);
        });
      }
    }
  }

  async function handleSaveRecurringDocsConfig(cfg: RecurringDocumentsConfig) {
    await handleUpdateArticle(RECURRING_DOCS_CONFIG_DOC_ID, recurringConfigToArticlePayload(cfg));
  }

  async function handleSaveVaultE2eeConfig(cfg: VaultE2eeConfig) {
    await handleUpdateArticle(VAULT_E2EE_CONFIG_DOC_ID, vaultE2eeConfigToArticlePayload(cfg));
  }

  async function handleAddReminder(
    reminder: Omit<HomeReminderRecord, 'id'>,
    options?: { skipAutoDocCreation?: boolean }
  ): Promise<string | undefined> {
    const snap = getLatestCarSnapshot();
    const createdId = await handleAddArticle(reminderToArticlePayload(reminder), 'rem');
    if (createdId) {
      await syncReminderSideEffects(createdId, reminder, undefined, snap, options);
    }
    return createdId;
  }

  async function handleUpdateReminder(id: string, reminder: Omit<HomeReminderRecord, 'id'>) {
    const prevArt = latestHomeArticlesRef.current.find((a) => a.id === id);
    const prevReminder = prevArt ? articleToReminder(prevArt) ?? undefined : undefined;
    const snap = getLatestCarSnapshot();
    await handleUpdateArticle(id, reminderToArticlePayload(reminder));
    await syncReminderSideEffects(id, reminder, prevReminder, snap);
  }

  async function handleSaveReminderNotifyConfig(cfg: ReminderNotificationConfig) {
    await handleUpdateArticle(REMINDERS_CONFIG_DOC_ID, reminderConfigToArticlePayload(cfg));
  }

  async function handleAddVintedSale(sale: Omit<VintedSaleRecord, 'id'>) {
    await handleAddArticle(vintedSaleToArticlePayload(sale), 'vinted');
  }

  async function handleBatchAddVintedSales(
    salesToImport: Omit<VintedSaleRecord, 'id'>[],
    options?: { writeSeedMarker?: boolean; idPrefix?: string }
  ): Promise<number> {
    if (!user || !dataOwnerUid) return 0;
    const basePath = `users/${dataOwnerUid}/homeArticles`;
    const existingKeys = new Set(
      latestHomeArticlesRef.current
        .filter((a) => a.room === SYSTEM_ROOM_VINTED)
        .map((a) => vintedSaleDedupeKey(articleToVintedSale(a)))
    );

    const uniqueToInsert: Omit<VintedSaleRecord, 'id'>[] = [];
    for (const sale of salesToImport) {
      const key = vintedSaleDedupeKey(sale);
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);
      uniqueToInsert.push(sale);
    }

    const shouldWriteMarker = Boolean(options?.writeSeedMarker);
    if (uniqueToInsert.length === 0 && !shouldWriteMarker) return 0;

    const prefix = (options?.idPrefix || 'vinted_imp').replace(/[^a-zA-Z0-9_-]/g, '');
    const addedRecords: HomeArticleRecord[] = [];
    const ops: { docId: string; payload: Record<string, unknown>; record?: HomeArticleRecord }[] = [];

    uniqueToInsert.forEach((sale, idx) => {
      const article = vintedSaleToArticlePayload(sale);
      const docId = `${prefix}_${Date.now()}_${String(idx + 1).padStart(3, '0')}_${Math.random()
        .toString(36)
        .slice(2, 6)}`;
      const payload: Record<string, unknown> = {
        ownerId: dataOwnerUid,
        name: article.name.slice(0, 80),
        brand: article.brand.slice(0, 60),
        model: article.model.slice(0, 80),
        category: article.category,
        room: article.room.slice(0, 60),
        familyWarranty: Boolean(article.familyWarranty),
        createdAt: serverTimestamp(),
      };
      if (article.purchaseDate?.trim()) {
        payload.purchaseDate = article.purchaseDate.trim().slice(0, 20);
      }
      if (
        typeof article.purchasePriceEur === 'number' &&
        Number.isFinite(article.purchasePriceEur) &&
        article.purchasePriceEur >= 0
      ) {
        payload.purchasePriceEur = Math.min(
          1000000,
          Math.round(article.purchasePriceEur * 100) / 100
        );
      }
      if (article.serialNumber?.trim()) {
        payload.serialNumber = article.serialNumber.trim().slice(0, 80);
      }
      if (article.specs?.trim()) {
        payload.specs = article.specs.trim().slice(0, 240);
      }
      if (article.notes?.trim()) {
        payload.notes = article.notes.trim().slice(0, 240);
      }
      if (article.manualExtractText?.trim()) {
        payload.manualExtractText = article.manualExtractText.trim().slice(0, 12_000);
      }
      const record: HomeArticleRecord = { ...article, id: docId };
      addedRecords.push(record);
      ops.push({ docId, payload, record });
    });

    if (shouldWriteMarker) {
      ops.push({
        docId: VINTED_CSV_SEED_MARKER_ID,
        payload: {
          ownerId: dataOwnerUid,
          name: 'Vinted CSV Seed 2026-07',
          brand: 'Vinted',
          model: 'seed-v1',
          category: 'altro',
          room: SYSTEM_ROOM_VINTED,
          familyWarranty: true,
          createdAt: serverTimestamp(),
        },
      });
    }

    for (let i = 0; i < ops.length; i += 400) {
      const chunk = ops.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const op of chunk) {
        if (op.record) {
          const artDiff = diffHomeArticleFields(undefined, op.record, op.docId);
          setSimulatedOpDetailHint(`${basePath}/${op.docId}`, {
            title: op.record.name.slice(0, 80),
            actionLabel: 'Importazione Vinted CSV',
            groupKey: 'vinted_csv_import',
            groupSection: 'Vinted',
            groupTitle: 'Importazione vendite Vinted',
            changedFields: artDiff.changedFields,
            changedDetails: artDiff.changedDetails,
          });
        }
        batch.set(doc(db, basePath, op.docId), op.payload);
      }
      await batch.commit();
    }

    if (addedRecords.length > 0) {
      latestHomeArticlesRef.current = [...latestHomeArticlesRef.current, ...addedRecords];
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setHomeArticles((prev) => [...prev, ...addedRecords]);
      }
    }
    return addedRecords.length;
  }

  async function handleUpdateVintedSale(id: string, sale: Omit<VintedSaleRecord, 'id'>) {
    await handleUpdateArticle(id, vintedSaleToArticlePayload(sale));
  }

  async function handleAddRecipe(recipe: Omit<RecipeRecord, 'id'>): Promise<string | undefined> {
    return await handleAddArticle(recipeToArticlePayload(recipe), 'ricetta');
  }

  async function handleUpdateRecipe(id: string, recipe: Omit<RecipeRecord, 'id'>) {
    await handleUpdateArticle(id, recipeToArticlePayload(recipe));
  }

  async function handleBatchSeedPasticci(items: PasticcioRecord[]): Promise<number> {
    if (!user || !dataOwnerUid) return 0;
    const basePath = `users/${dataOwnerUid}/homeArticles`;
    const addedRecords: HomeArticleRecord[] = [];
    const ops: { docId: string; payload: Record<string, unknown>; record?: HomeArticleRecord }[] = [];

    for (const item of items) {
      const { id: seedId, ...entryRest } = item;
      const article = pasticcioToArticlePayload(entryRest);
      const docId = seedId;
      const payload: Record<string, unknown> = {
        ownerId: dataOwnerUid,
        name: article.name.slice(0, 80),
        brand: article.brand.slice(0, 60),
        model: article.model.slice(0, 80),
        category: article.category,
        room: article.room.slice(0, 60),
        familyWarranty: Boolean(article.familyWarranty),
        createdAt: serverTimestamp(),
      };
      if (article.purchaseDate?.trim()) {
        payload.purchaseDate = article.purchaseDate.trim().slice(0, 20);
      }
      if (article.specs?.trim()) {
        payload.specs = article.specs.trim().slice(0, 240);
      }
      if (article.notes?.trim()) {
        payload.notes = article.notes.trim().slice(0, 240);
      }
      if (article.manualExtractText?.trim()) {
        payload.manualExtractText = article.manualExtractText.trim().slice(0, 12_000);
      }
      const record: HomeArticleRecord = { ...article, id: docId };
      addedRecords.push(record);
      ops.push({ docId, payload, record });
    }

    ops.push({
      docId: PASTICCI_SEED_MARKER_ID,
      payload: {
        ownerId: dataOwnerUid,
        name: 'Pasticci di Roberta Seed v1',
        brand: 'Pasticci',
        model: 'seed-v1',
        category: 'altro',
        room: SYSTEM_ROOM_PASTICCI,
        familyWarranty: true,
        createdAt: serverTimestamp(),
      },
    });

    for (let i = 0; i < ops.length; i += 400) {
      const chunk = ops.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const op of chunk) {
        if (op.record) {
          const artDiff = diffHomeArticleFields(undefined, op.record, op.docId);
          setSimulatedOpDetailHint(`${basePath}/${op.docId}`, {
            title: op.record.name.slice(0, 80),
            actionLabel: 'Inizializzazione Pasticci',
            groupKey: 'pasticci_seed_v1',
            groupSection: 'Pasticci',
            groupTitle: 'I Pasticci di Roberta (primi 18)',
            changedFields: artDiff.changedFields,
            changedDetails: artDiff.changedDetails,
          });
        }
        batch.set(doc(db, basePath, op.docId), op.payload);
      }
      await batch.commit();
    }

    if (addedRecords.length > 0) {
      latestHomeArticlesRef.current = [...latestHomeArticlesRef.current, ...addedRecords];
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setHomeArticles((prev) => [...prev, ...addedRecords]);
      }
    }
    return addedRecords.length;
  }

  async function handleAddPasticcio(
    entry: Omit<PasticcioRecord, 'id'>
  ): Promise<string | undefined> {
    return await handleAddArticle(pasticcioToArticlePayload(entry), 'pasticcio');
  }

  async function handleUpdatePasticcio(id: string, entry: Omit<PasticcioRecord, 'id'>) {
    await handleUpdateArticle(id, pasticcioToArticlePayload(entry));
  }

  async function handleDeletePasticcio(id: string) {
    if (INITIAL_PASTICCI_ID_SET.has(id)) {
      markLocalDeletedPasticcioSeedId(id);
      setLocalDeletedPasticciSeeds((prev) => {
        if (prev.has(id)) return prev;
        const next = new Set(prev);
        next.add(id);
        return next;
      });
    }
    const existsInCloudOrLocalStore = latestHomeArticlesRef.current.some((a) => a.id === id);
    if (existsInCloudOrLocalStore) {
      await handleDeleteArticle(id);
    }
  }

  async function handleSaveWorkProfile(profile: WorkCareerProfile) {
    const docId = getWorkProfileDocId(profile.holder);
    const holderPayslips = latestHomeArticlesRef.current
      .filter((a) => isWorkPayslipArticle(a))
      .map(articleToWorkPayslip)
      .filter((x): x is WorkPayslipEntry => Boolean(x));
    const { effectiveProfile } = computeLockedProfileFromPayslips(profile, holderPayslips);
    await handleUpdateArticle(docId, workProfileToArticlePayload(effectiveProfile));
  }

  async function handleSaveWorkHealthPolicy(policy: WorkHealthPolicyInfo) {
    const docId = getWorkHealthPolicyDocId(policy.holder);
    await handleUpdateArticle(docId, workHealthPolicyToArticlePayload(policy));
  }

  async function handleUpsertWorkHealthClaim(
    claim: Omit<WorkHealthClaimRecord, 'id'>,
    existingId?: string
  ) {
    const targetId =
      existingId && /^[a-zA-Z0-9_-]+$/.test(existingId)
        ? existingId
        : buildWorkHealthClaimDocId(claim.holder);
    await handleUpdateArticle(targetId, workHealthClaimToArticlePayload(claim));
  }

  async function handleSaveWorkWelfareConfig(cfg: WorkWelfareConfig) {
    const docId = getWorkWelfareConfigDocId(cfg.holder);
    await handleUpdateArticle(docId, workWelfareConfigToArticlePayload(cfg));
  }

  async function handleUpsertWorkWelfareEntry(
    entry: Omit<WorkWelfareEntry, 'id'>,
    existingId?: string
  ) {
    const targetId =
      existingId && /^[a-zA-Z0-9_-]+$/.test(existingId)
        ? existingId
        : buildWorkWelfareEntryDocId(entry.holder);
    await handleUpdateArticle(targetId, workWelfareEntryToArticlePayload(entry));
  }

  async function handleDeleteWorkWelfareEntry(id: string) {
    if (INITIAL_WORK_WELFARE_ID_SET.has(id)) {
      markLocalDeletedWorkWelfareSeedId(id);
      setLocalDeletedWelfareSeeds((prev) => {
        if (prev.has(id)) return prev;
        const next = new Set(prev);
        next.add(id);
        return next;
      });
    }
    const existsInCloudOrLocalStore = latestHomeArticlesRef.current.some((a) => a.id === id);
    if (existsInCloudOrLocalStore) {
      await handleDeleteArticle(id);
    }
  }

  async function handleBatchSeedWorkWelfare(
    entries: ReadonlyArray<WorkWelfareEntry>
  ): Promise<number> {
    if (!user || !dataOwnerUid) return 0;
    const basePath = `users/${dataOwnerUid}/homeArticles`;
    const addedRecords: HomeArticleRecord[] = [];
    const ops: { docId: string; payload: Record<string, unknown>; record?: HomeArticleRecord }[] = [];

    for (const item of entries) {
      const { id: seedId, ...entryRest } = item;
      const article = workWelfareEntryToArticlePayload(entryRest);
      const docId = seedId;
      const payload: Record<string, unknown> = {
        ownerId: dataOwnerUid,
        name: article.name.slice(0, 80),
        brand: article.brand.slice(0, 60),
        model: article.model.slice(0, 80),
        category: article.category,
        room: article.room.slice(0, 60),
        familyWarranty: Boolean(article.familyWarranty),
        createdAt: serverTimestamp(),
      };
      if (article.purchaseDate?.trim()) {
        payload.purchaseDate = article.purchaseDate.trim().slice(0, 20);
      }
      if (typeof article.purchasePriceEur === 'number' && Number.isFinite(article.purchasePriceEur)) {
        payload.purchasePriceEur = article.purchasePriceEur;
      }
      if (article.specs?.trim()) {
        payload.specs = article.specs.trim().slice(0, 240);
      }
      if (article.notes?.trim()) {
        payload.notes = article.notes.trim().slice(0, 240);
      }
      if (article.manualExtractText?.trim()) {
        payload.manualExtractText = article.manualExtractText.trim().slice(0, 12_000);
      }
      const record: HomeArticleRecord = { ...article, id: docId };
      addedRecords.push(record);
      ops.push({ docId, payload, record });
    }

    ops.push({
      docId: WORK_WELFARE_SEED_MARKER_ID,
      payload: {
        ownerId: dataOwnerUid,
        name: 'Welfare Epassi Italia Seed v1',
        brand: 'Epassi Italia',
        model: 'seed-v1',
        category: 'altro',
        room: SYSTEM_ROOM_LAVORO,
        familyWarranty: false,
        createdAt: serverTimestamp(),
      },
    });

    for (let i = 0; i < ops.length; i += 400) {
      const chunk = ops.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const op of chunk) {
        if (op.record) {
          const artDiff = diffHomeArticleFields(undefined, op.record, op.docId);
          setSimulatedOpDetailHint(`${basePath}/${op.docId}`, {
            title: op.record.name.slice(0, 80),
            actionLabel: 'Inizializzazione Welfare',
            groupKey: 'lavoro_welfare_seed_v1',
            groupSection: 'Lavoro',
            groupTitle: 'Accrediti Welfare Epassi Italia (2022–2026)',
            changedFields: artDiff.changedFields,
            changedDetails: artDiff.changedDetails,
          });
        }
        batch.set(doc(db, basePath, op.docId), op.payload);
      }
      await batch.commit();
    }

    if (addedRecords.length > 0) {
      latestHomeArticlesRef.current = [...latestHomeArticlesRef.current, ...addedRecords];
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setHomeArticles((prev) => [...prev, ...addedRecords]);
      }
    }
    return addedRecords.length;
  }

  async function handleUpsertWorkPayslip(
    entry: Omit<WorkPayslipEntry, 'id'>,
    existingId?: string,
    options?: { fromPdfParser?: boolean }
  ) {
    const targetId =
      existingId && /^[a-zA-Z0-9_-]+$/.test(existingId)
        ? existingId
        : buildWorkPayslipDocId(entry);
    const prevArt = latestHomeArticlesRef.current.find((a) => a.id === targetId);
    const prevPay = prevArt ? articleToWorkPayslip(prevArt) : null;

    // Enforce PDF-certified immutability: manual UI edits on a PDF payslip can only modify personal notes
    const payloadEntry: Omit<WorkPayslipEntry, 'id'> =
      prevPay?.parsedFromPdf && !options?.fromPdfParser
        ? (() => {
            const { id: _ignoreId, ...certifiedRest } = prevPay;
            return {
              ...certifiedRest,
              notes: entry.notes,
              updatedAtMs: Date.now(),
            };
          })()
        : entry;

    await handleUpdateArticle(targetId, workPayslipToArticlePayload(payloadEntry));
  }

  async function handleBatchUpsertWorkPayslips(
    items: { entry: Omit<WorkPayslipEntry, 'id'>; id?: string }[]
  ): Promise<number> {
    if (!user || !dataOwnerUid || items.length === 0) return 0;
    const basePath = `users/${dataOwnerUid}/homeArticles`;
    const addedOrUpdated: HomeArticleRecord[] = [];
    const ops: { docId: string; payload: Record<string, unknown>; record: HomeArticleRecord }[] = [];

    for (const item of items) {
      const docId =
        item.id && /^[a-zA-Z0-9_-]+$/.test(item.id)
          ? item.id
          : buildWorkPayslipDocId(item.entry);
      const article = workPayslipToArticlePayload(item.entry);
      const payload: Record<string, unknown> = {
        ownerId: dataOwnerUid,
        name: article.name.slice(0, 80),
        brand: article.brand.slice(0, 60),
        model: article.model.slice(0, 80),
        category: article.category,
        room: article.room.slice(0, 60),
        familyWarranty: Boolean(article.familyWarranty),
        createdAt: serverTimestamp(),
      };
      if (article.purchaseDate?.trim()) {
        payload.purchaseDate = article.purchaseDate.trim().slice(0, 20);
      }
      if (
        typeof article.purchasePriceEur === 'number' &&
        Number.isFinite(article.purchasePriceEur) &&
        article.purchasePriceEur >= 0
      ) {
        payload.purchasePriceEur = Math.min(
          1000000,
          Math.round(article.purchasePriceEur * 100) / 100
        );
      }
      if (article.serialNumber?.trim()) {
        payload.serialNumber = article.serialNumber.trim().slice(0, 80);
      }
      if (article.specs?.trim()) {
        payload.specs = article.specs.trim().slice(0, 240);
      }
      if (article.notes?.trim()) {
        payload.notes = article.notes.trim().slice(0, 240);
      }
      if (article.manualExtractText?.trim()) {
        payload.manualExtractText = article.manualExtractText.trim().slice(0, 12_000);
      }
      const record: HomeArticleRecord = { ...article, id: docId };
      addedOrUpdated.push(record);
      ops.push({ docId, payload, record });
    }

    for (let i = 0; i < ops.length; i += 400) {
      const chunk = ops.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const op of chunk) {
        const prev = latestHomeArticlesRef.current.find((a) => a.id === op.docId);
        const artDiff = diffHomeArticleFields(prev, op.record, op.docId);
        setSimulatedOpDetailHint(`${basePath}/${op.docId}`, {
          title: op.record.name.slice(0, 80),
          actionLabel: prev ? 'Aggiornamento cedolino' : 'Analisi cedolino PDF',
          groupKey: 'lavoro_cedolini_batch',
          groupSection: 'Lavoro',
          groupTitle: 'Analisi cedolini PDF',
          changedFields: artDiff.changedFields,
          changedDetails: artDiff.changedDetails,
        });
        batch.set(doc(db, basePath, op.docId), op.payload);
      }
      await batch.commit();
    }

    const updatedMap = new Map(addedOrUpdated.map((r) => [r.id, r]));
    latestHomeArticlesRef.current = [
      ...latestHomeArticlesRef.current.filter((a) => !updatedMap.has(a.id)),
      ...addedOrUpdated,
    ];
    setHomeArticles((prev) => [
      ...prev.filter((a) => !updatedMap.has(a.id)),
      ...addedOrUpdated,
    ]);
    return addedOrUpdated.length;
  }

  async function handleUploadLinkedDocument(
    docItem: Omit<HomeDocumentRecord, 'id'>,
    file: File,
    options?: {
      isOlderVersion?: boolean;
      replacesDocId?: string;
      extractedText?: string;
      denseText?: string;
      carData?: ParsedCarStructuredData;
      preferredHolder?: WorkHolderId;
    }
  ): Promise<HomeDocumentRecord> {
    if (!user || !dataOwnerUid) throw new Error('Accedi per archiviare il documento su Firebase.');
    const isOlderVersion = Boolean(options?.isOlderVersion);
    const basePath = `users/${dataOwnerUid}/homeArticles`;
    const docId = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const attachmentKey = docItem.attachmentKey
      ? sanitizeVaultFileKey(docItem.attachmentKey)
      : sanitizeVaultFileKey(`att_${docId}`);

    const snap = getLatestCarSnapshot();
    const syncPlan = buildSyncPlanFromDocument({
      docId,
      doc: docItem,
      existingReminders: snap.reminders,
      existingCarLogs: snap.logs,
      carProfile: snap.effectiveProfile,
      carPolicy: snap.policy,
      todayIso,
      extractedText: options?.extractedText,
      carData: options?.carData,
    });
    let preAllocatedRemId: string | undefined;
    if (syncPlan.reminderUpsert && !syncPlan.reminderUpsert.id) {
      preAllocatedRemId = `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      syncPlan.enrichedDoc.linkedReminderId = preAllocatedRemId;
    }
    const effectiveDocItem = syncPlan.enrichedDoc;

    const resRef = parseResearchDocumentRef(effectiveDocItem.referenceCode);
    const artRef = parseArticleDocumentRef(effectiveDocItem.referenceCode);
    const carRef = parseCarDocumentRef(effectiveDocItem.referenceCode);
    const parentRes = resRef
      ? productResearches.find((r) => r.id === resRef.researchId)
      : undefined;
    const parentArt = artRef
      ? homeArticles.find((a) => a.id === artRef.articleId)
      : undefined;
    const linkedGroupHint = resRef
      ? {
          groupKey: `research:${resRef.researchId}`,
          groupSection: 'Prodotti',
          groupTitle: parentRes?.title || 'Prodotto',
        }
      : artRef
        ? {
            groupKey: `article:${artRef.articleId}`,
            groupSection: 'Archivio',
            groupTitle: parentArt?.name || 'Documento collegato',
          }
        : carRef
          ? {
              groupKey: `car:${carRef.plate}`,
              groupSection: 'Macchina',
              groupTitle: `Auto ${carRef.plate}`,
            }
          : undefined;

    const shouldEncrypt = Boolean(
      effectiveDocItem.encrypted ||
        isSensitiveDocumentCandidate({
          ...effectiveDocItem,
          fileName: file.name,
          textContent: options?.extractedText,
        })
    );

    const stored = await saveVaultFile(
      attachmentKey,
      file,
      file.name,
      file.type || 'application/octet-stream',
      dataOwnerUid,
      {
        ...linkedGroupHint,
        encrypt: shouldEncrypt,
        actionLabel: isOlderVersion ? 'File allegato (versione vecchia)' : 'File allegato (PDF)',
        displayTitle: effectiveDocItem.title.slice(0, 80),
        changedDetails: [isOlderVersion ? 'Versione vecchia inclusa' : '', file.name].filter(Boolean),
      }
    );
    if (!stored.cloudSynced) {
      await deleteVaultFiles([attachmentKey], dataOwnerUid);
      throw new Error(
        stored.cloudTooLarge
          ? `Il file supera il limite di ${Math.floor(MAX_CLOUD_FILE_BYTES / 1_000_000)} MB su Firebase.`
          : 'Il file non è stato salvato su Firebase. Verifica connessione e permessi.'
      );
    }

    const readableStoredFileName = resolveDocumentDisplayFileName(
      stored.fileName,
      effectiveDocItem.title,
      file.name
    );
    const uploadedRecord: HomeDocumentRecord = {
      ...effectiveDocItem,
      id: docId,
      attachmentKey,
      fileName: readableStoredFileName,
      fileMime: stored.mimeType,
      fileSize: stored.size,
      encrypted: shouldEncrypt || stored.encrypted || undefined,
    };
    if (syncPlan.reminderUpsert && syncPlan.reminderUpsert.payload.quietanzaDocId === docId) {
      syncPlan.reminderUpsert.payload.quietanzaFileName = readableStoredFileName;
      syncPlan.reminderUpsert.payload.quietanzaFileMime = stored.mimeType;
      syncPlan.reminderUpsert.payload.quietanzaFileSize = stored.size;
      syncPlan.reminderUpsert.payload.quietanzaFileKey = attachmentKey;
    }

    const articlePayload = homeDocumentToArticlePayload(uploadedRecord);

    const payload: Record<string, unknown> = {
      ownerId: dataOwnerUid,
      name: articlePayload.name.slice(0, 80),
      brand: articlePayload.brand.slice(0, 60),
      model: articlePayload.model.slice(0, 80),
      category: articlePayload.category,
      room: articlePayload.room.slice(0, 60),
      familyWarranty: Boolean(articlePayload.familyWarranty),
      createdAt: serverTimestamp(),
    };
    if (articlePayload.purchaseDate) payload.purchaseDate = articlePayload.purchaseDate.slice(0, 20);
    if (articlePayload.warrantyEnd) payload.warrantyEnd = articlePayload.warrantyEnd.slice(0, 20);
    if (articlePayload.serialNumber) payload.serialNumber = articlePayload.serialNumber.slice(0, 80);
    if (articlePayload.specs) payload.specs = articlePayload.specs.slice(0, 240);
    if (articlePayload.notes) payload.notes = articlePayload.notes.slice(0, 240);
    if (articlePayload.manualExtractText?.trim()) {
      payload.manualExtractText = articlePayload.manualExtractText.trim().slice(0, 12_000);
    }

    try {
      setSimulatedOpDetailHint(`${basePath}/${docId}`, {
        title: articlePayload.name.slice(0, 80),
        actionLabel: isOlderVersion ? 'Allegato PDF (versione vecchia)' : 'Allegato PDF caricato',
        ...linkedGroupHint,
        changedFields: ['__new__'],
        changedDetails: [
          isOlderVersion ? 'Versione vecchia inclusa' : '',
          resRef?.docType
            ? `Tipo: ${resRef.docType}`
            : artRef?.docType
              ? `Tipo: ${artRef.docType}`
              : carRef?.slotType
                ? `Tipo: ${carRef.slotType}`
                : '',
          `File: ${stored.fileName}`,
        ].filter(Boolean),
        ...(effectiveDocItem.cloudUrl?.trim()
          ? { sourceCloudUrl: effectiveDocItem.cloudUrl.trim() }
          : {}),
        ...(options?.replacesDocId ? { replacesDocPath: `${basePath}/${options.replacesDocId}` } : {}),
      });
      await setDoc(doc(db, basePath, docId), payload);
      const addedArticle: HomeArticleRecord = { ...articlePayload, id: docId };
      latestHomeArticlesRef.current = latestHomeArticlesRef.current.some((a) => a.id === docId)
        ? latestHomeArticlesRef.current
        : [...latestHomeArticlesRef.current, addedArticle];
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setHomeArticles((prev) =>
          prev.some((a) => a.id === docId) ? prev : [...prev, addedArticle]
        );
      }
      await syncDocumentSideEffects(syncPlan, snap, preAllocatedRemId);
      if (isCedolinoDocument(uploadedRecord)) {
        await syncUploadedCedolinoToWork(uploadedRecord, {
          file,
          extractedText: options?.extractedText,
          denseText: options?.denseText,
        }).catch((err) => {
          console.warn('Auto-sync cedolino PDF verso Lavoro non riuscito:', err);
        });
      } else if (isOfficialCareerDocument(uploadedRecord)) {
        await syncUploadedOfficialCareerDocToWork(uploadedRecord, {
          file,
          extractedText: options?.extractedText,
          denseText: options?.denseText,
          preferredHolder: options?.preferredHolder,
        }).catch((err) => {
          console.warn('Auto-sync documento ufficiale PDF verso Lavoro non riuscito:', err);
        });
      }
      return uploadedRecord;
    } catch (error) {
      await deleteVaultFiles([attachmentKey], dataOwnerUid);
      handleFirestoreError(error, OperationType.CREATE, `${basePath}/${docId}`);
      throw error;
    }
  }

  async function handleUploadOfficialCareerDocFromWork(
    file: File,
    preferredHolder: WorkHolderId
  ): Promise<{
    kindLabel: string;
    holder: WorkHolderId;
    highlights: string[];
    docTitle: string;
    syncedToWork?: boolean;
    docKind?: OfficialCareerDocKind | 'cedolino';
    docId?: string;
  }> {
    if (!user || !dataOwnerUid) throw new Error('Accedi per archiviare il documento.');
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
    if (!isPdf) {
      throw new Error('Carica il file PDF ufficiale originale (es. Estratto Conto INPS, CU o Fondo Pensione).');
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const inspected = await extractPdfTextAndMetadataFromBytes(bytes, 12);
    const extractedText = inspected.text.trim();
    const denseText = inspected.denseText.trim();
    const fallbackDate = file.lastModified ? new Date(file.lastModified) : null;

    if (!extractedText && !denseText) {
      throw new Error(
        `Il PDF "${file.name}" non contiene testo leggibile (potrebbe essere una scansione immagine).`
      );
    }

    await waitForPendingAccountAutoUnlock(dataOwnerUid);
    if (!getVaultCryptoState().configured) {
      const { config } = await createGoogleAccountVaultSetup({ uid: dataOwnerUid });
      await handleSaveVaultE2eeConfig(config);
    }

    const payslipMeta = parsePayslipDocumentText(extractedText, file.name, {
      denseText,
      metadataText: inspected.metadataText,
      pdfDate: inspected.pdfDate,
      fallbackDate,
    });
    if (payslipMeta.isPayslip) {
      const targetHolder: WorkHolderId = payslipMeta.holder || preferredHolder;
      const docTitle = payslipMeta.title || `Cedolino · ${formatCedolinoHolderLabel(targetHolder)}`;
      const holderConfiguredProvider = resolveCedolinoHolderConfigs(recurringDocsConfig)[targetHolder]?.provider;
      const cleanParsedProvider =
        payslipMeta.provider &&
        payslipMeta.provider !== 'Datore di Lavoro' &&
        !isCorruptedPayslipCompanyLabel(payslipMeta.provider)
          ? payslipMeta.provider
          : undefined;
      const cleanConfiguredProvider =
        holderConfiguredProvider &&
        holderConfiguredProvider !== 'Datore di Lavoro' &&
        !isCorruptedPayslipCompanyLabel(holderConfiguredProvider)
          ? holderConfiguredProvider
          : undefined;
      const cleanProfileCompany =
        workProfiles[targetHolder]?.companyName &&
        !isCorruptedPayslipCompanyLabel(workProfiles[targetHolder]?.companyName)
          ? workProfiles[targetHolder]?.companyName
          : undefined;
      const effectiveProvider =
        (cleanConfiguredProvider &&
        (!cleanParsedProvider ||
          cleanParsedProvider.toLowerCase().includes(cleanConfiguredProvider.toLowerCase()))
          ? cleanConfiguredProvider
          : cleanParsedProvider || cleanConfiguredProvider || cleanProfileCompany) ||
        'Datore di Lavoro';
      const uploadedDoc = await handleUploadLinkedDocument(
        {
          title: docTitle.slice(0, 80),
          category: 'Identità & Fisco',
          provider: effectiveProvider.slice(0, 80),
          referenceCode: buildRecurringDocumentRef('cedolino', targetHolder),
          issueDate: payslipMeta.issueDate || undefined,
          encrypted: true,
          pinned: false,
        },
        file,
        { extractedText, denseText, preferredHolder: targetHolder }
      );
      const syncedArt = latestHomeArticlesRef.current.find((a) => {
        if (!isWorkPayslipArticle(a)) return false;
        const p = articleToWorkPayslip(a);
        return p?.sourceDocId === uploadedDoc.id;
      });
      const syncedPay = syncedArt ? articleToWorkPayslip(syncedArt) : null;
      return {
        kindLabel: 'Cedolino PDF',
        holder: syncedPay?.holder || targetHolder,
        highlights: syncedPay
          ? [
              `Netto ${syncedPay.netPayEur.toFixed(2).replace('.', ',')} €`,
              ...(syncedPay.grossPayEur
                ? [`Lordo ${syncedPay.grossPayEur.toFixed(2).replace('.', ',')} €`]
                : []),
              'Grafici e Documenti aggiornati',
            ]
          : ['Archiviato in Documenti (netto non estratto automaticamente per i grafici)'],
        docTitle,
        syncedToWork: Boolean(syncedPay),
        docKind: 'cedolino',
        docId: uploadedDoc.id,
      };
    }

    const localCls = classifySensitiveDocumentLocally({
      fileName: file.name,
      textContent: extractedText,
      denseText,
      metadataText: inspected.metadataText,
      pdfDate: inspected.pdfDate,
      fallbackDate,
    });

    const parsedOfficial = parseOfficialCareerDocumentText(extractedText, file.name, {
      denseText,
      title: localCls?.title,
      provider: localCls?.provider,
      referenceCode: localCls?.referenceCode,
      preferredHolder,
    });

    const docKind =
      parsedOfficial.kind ||
      getOfficialCareerDocKind({
        referenceCode: localCls?.referenceCode,
        title: localCls?.title,
        fileName: file.name,
        provider: localCls?.provider,
      });

    if (!docKind) {
      throw new Error(
        `Non riesco a riconoscere "${file.name}" come Estratto Conto INPS, Certificazione Unica (CU/CUD), Prospetto Fondo Pensione o Cedolino.`
      );
    }

    const targetHolder: WorkHolderId = parsedOfficial.holder || preferredHolder;
    const refCode = buildRecurringDocumentRef(docKind);
    const kindLabel =
      docKind === 'inps_estratto'
        ? 'Estratto Conto / Pensione INPS'
        : docKind === 'cu_cud'
          ? 'Certificazione Unica (CU)'
          : 'Prospetto Fondo Pensione';
    const docTitle = (
      localCls?.title ||
      `${kindLabel} · ${formatCedolinoHolderLabel(targetHolder)}`
    ).slice(0, 80);
    const provider =
      localCls?.provider ||
      (docKind === 'inps_estratto'
        ? 'INPS'
        : docKind === 'fondo_pensione'
          ? parsedOfficial.fondoName || 'Fondo Pensione'
          : 'Datore di Lavoro / Agenzia Entrate');

    const uploadedOfficialDoc = await handleUploadLinkedDocument(
      {
        title: docTitle,
        category: 'Identità & Fisco',
        provider: provider.slice(0, 80),
        referenceCode: refCode,
        issueDate: localCls?.issueDate || parsedOfficial.refDate || undefined,
        encrypted: true,
        pinned: false,
        notes:
          parsedOfficial.summaryHighlights.length > 0
            ? parsedOfficial.summaryHighlights.join(' · ').slice(0, 180)
            : undefined,
      },
      file,
      { extractedText, denseText, preferredHolder: targetHolder }
    );

    return {
      kindLabel,
      holder: targetHolder,
      highlights: parsedOfficial.summaryHighlights,
      docTitle,
      syncedToWork: true,
      docKind,
      docId: uploadedOfficialDoc.id,
    };
  }


  async function handleUploadResearchDocument(
    researchId: string,
    docType: ArticleAttachmentType,
    title: string,
    provider: string,
    file: File,
    cloudUrl?: string,
    options?: { isOlderVersion?: boolean; replacesDocId?: string }
  ) {
    let effectiveFile = file;
    let extraNote = '';
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
    const looksLikeManual =
      docType === 'manuale' ||
      docType === 'altro' ||
      /(?:manual|istruzion|guida|libretto|uso\s+e\s+manutenzione|montagg|user\s*guide)/i.test(
        `${title} ${file.name}`
      );
    if (isPdf && looksLikeManual) {
      const trimmed = await autoTrimMultilingualManualPdf(file);
      if (trimmed.trimmed && trimmed.extract) {
        effectiveFile = trimmed.file;
        extraNote = ` · Solo IT (pag. ${trimmed.extract.rangeText}, ${formatFileSize(
          trimmed.extract.originalSize
        )} → ${formatFileSize(trimmed.extract.newSize)})`;
      }
    }
    const todayIt = new Date().toLocaleDateString('it-IT');
    await handleUploadLinkedDocument(
      {
        title: title.slice(0, 80),
        category: resolveDefaultCategoryForResearchDoc(
          docType,
          `${title} ${cloudUrl || effectiveFile.name}`
        ),
        provider: (provider || 'Prodotti').slice(0, 80),
        referenceCode: buildResearchDocumentRef(researchId, docType),
        issueDate: todayIt,
        pinned: isProductUserManualAttachment(docType, title, cloudUrl || effectiveFile.name),
        cloudUrl: cloudUrl?.trim() || undefined,
        notes: `File allegato a prodotto (${docType})${extraNote}`.slice(0, 180),
      },
      effectiveFile,
      options
    );
  }

  async function handleAddResearchDocumentLink(
    researchId: string,
    docType: ArticleAttachmentType,
    title: string,
    provider: string,
    cloudUrl: string,
    noteText?: string,
    options?: { isOlderVersion?: boolean }
  ) {
    const todayIt = new Date().toLocaleDateString('it-IT');
    await handleAddDocument(
      {
        title: title.slice(0, 80),
        category: resolveDefaultCategoryForResearchDoc(
          docType,
          `${title} ${cloudUrl} ${noteText || ''}`
        ),
        provider: (provider || 'Prodotti').slice(0, 80),
        referenceCode: buildResearchDocumentRef(researchId, docType),
        issueDate: todayIt,
        pinned: isProductUserManualAttachment(docType, title, cloudUrl || noteText),
        cloudUrl: cloudUrl.trim(),
        notes: noteText || `Documento ufficiale collegato (${docType})`,
      },
      options
    );
  }

  async function handleUpdateResearchDocumentType(
    docId: string,
    researchId: string,
    docType: ArticleAttachmentType
  ) {
    if (!user || !dataOwnerUid || !/^[a-zA-Z0-9_-]+$/.test(docId)) return;
    const existingDoc = homeDocuments.find((d) => d.id === docId);
    if (!existingDoc) return;
    const { id: _ignoredId, ...rest } = existingDoc;
    const isLinkOnlyDoc = !existingDoc.fileSize && Boolean(existingDoc.cloudUrl);
    await handleUpdateDocument(docId, {
      ...rest,
      attachmentKey: isLinkOnlyDoc ? undefined : existingDoc.attachmentKey,
      category: resolveDefaultCategoryForResearchDoc(
        docType,
        `${existingDoc.title} ${existingDoc.cloudUrl || existingDoc.fileName || existingDoc.notes || ''}`
      ),
      referenceCode: buildResearchDocumentRef(researchId, docType),
      pinned: isProductUserManualAttachment(
        docType,
        existingDoc.title,
        existingDoc.cloudUrl || existingDoc.fileName || existingDoc.notes
      ),
    });
  }

  async function handleToggleLinkedDocumentPinned(doc: HomeDocumentRecord) {
    if (!canEdit || !user || !dataOwnerUid || !/^[a-zA-Z0-9_-]+$/.test(doc.id)) return;
    const { id: _ignoredId, ...rest } = doc;
    await handleUpdateArticle(
      doc.id,
      homeDocumentToArticlePayload({
        ...rest,
        pinned: !doc.pinned,
      })
    );
  }

  async function handleRenameLinkedDocumentTitle(doc: HomeDocumentRecord, nextTitle: string) {
    if (!canEdit || !user || !dataOwnerUid || !/^[a-zA-Z0-9_-]+$/.test(doc.id)) return;
    const cleanTitle = nextTitle.trim().slice(0, 120);
    if (!cleanTitle || cleanTitle === (doc.title || '').trim()) return;
    const { id: _ignoredId, ...rest } = doc;
    await handleUpdateArticle(
      doc.id,
      homeDocumentToArticlePayload({
        ...rest,
        title: cleanTitle,
      })
    );
  }

  const migrationCompleted = useMemo(() => {
    if (homeArticles.some((a) => a.id === MIGRATION_DONE_DOC_ID)) return true;
    if (dataOwnerUid && typeof window !== 'undefined') {
      try {
        if (window.localStorage.getItem(`myhome_migration_done_${dataOwnerUid}`) === '1') {
          return true;
        }
      } catch {
        // ignore
      }
    }
    return false;
  }, [homeArticles, dataOwnerUid]);

  const telemetryArticles = useMemo(
    () => homeArticles.filter((a) => a.room === SYSTEM_ROOM_TELEMETRY),
    [homeArticles]
  );

  const carProfile = useMemo(
    () => articleToCarProfile(homeArticles.find((a) => a.id === CAR_PROFILE_ID)),
    [homeArticles]
  );

  const carPolicy = useMemo(
    () =>
      articleToCarInsurance(
        homeArticles.find((a) => a.id === CAR_POLICY_ID),
        Boolean(canEdit)
      ),
    [homeArticles, canEdit]
  );

  const carLogs = useMemo(
    () =>
      homeArticles
        .filter(
          (a) =>
            a.room === SYSTEM_ROOM_CAR &&
            a.id !== CAR_PROFILE_ID &&
            a.id !== CAR_POLICY_ID
        )
        .map(articleToCarLog),
    [homeArticles]
  );

  const effectiveCarProfileForReminders = useMemo<CarProfile>(() => {
    const maxLogKm = carLogs.reduce(
      (max, entry) => (typeof entry.km === 'number' && entry.km > max ? entry.km : max),
      0
    );
    return {
      ...carProfile,
      currentKm: Math.max(carProfile.currentKm || 0, maxLogKm),
    };
  }, [carProfile, carLogs]);

  const reminderNotifyConfig = useMemo<ReminderNotificationConfig>(
    () =>
      articleToReminderConfig(
        homeArticles.find((a) => a.id === REMINDERS_CONFIG_DOC_ID),
        user?.email
      ),
    [homeArticles, user?.email]
  );

  const hasWhatsappBotAlert =
    reminderNotifyConfig.whatsappBotStatus === 'paused' ||
    reminderNotifyConfig.whatsappBotStatus === 'error';

  const rawReminders = useMemo<HomeReminderRecord[]>(
    () =>
      homeArticles
        .filter((a) => a.room === SYSTEM_ROOM_REMINDERS && a.id !== REMINDERS_CONFIG_DOC_ID)
        .map(articleToReminder)
        .filter((r): r is HomeReminderRecord => Boolean(r)),
    [homeArticles]
  );

  const staleNonExpiringDocReminders = useMemo(() => {
    const docsList = homeArticles
      .filter(
        (a) =>
          a.room === SYSTEM_ROOM_DOCUMENTS &&
          a.id !== RECURRING_DOCS_CONFIG_DOC_ID &&
          a.id !== VAULT_E2EE_CONFIG_DOC_ID
      )
      .map(articleToHomeDocument);
    return rawReminders.filter((r) => isAutoCreatedNonExpiringDocReminder(r, docsList));
  }, [rawReminders, homeArticles]);

  const staleNonExpiringReminderIds = useMemo(
    () => new Set(staleNonExpiringDocReminders.map((r) => r.id)),
    [staleNonExpiringDocReminders]
  );

  const cleanedNonExpiringRemIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!canEdit || !dataOwnerUid || isFirestoreWritesDisabled()) return;
    const toRemove = staleNonExpiringDocReminders.filter(
      (r) => !cleanedNonExpiringRemIdsRef.current.has(r.id)
    );
    if (toRemove.length === 0) return;
    toRemove.forEach((r) => cleanedNonExpiringRemIdsRef.current.add(r.id));
    void (async () => {
      for (const rem of toRemove) {
        try {
          await handleDeleteArticle(rem.id);
        } catch {
          // leave filtered out locally even if remote delete fails
        }
      }
    })();
  }, [canEdit, dataOwnerUid, staleNonExpiringDocReminders]);

  const reminders = useMemo<HomeReminderRecord[]>(
    () =>
      dedupeButcherReminders(
        rawReminders.filter((r) => !staleNonExpiringReminderIds.has(r.id)),
        GROCERY_MEAT_FISH_DOC_ID
      ),
    [rawReminders, staleNonExpiringReminderIds]
  );

  const batteryReminderCapacity = useMemo(() => {
    const match = reminders.find(
      (r) => /\bbatteria\b/i.test(r.title) && typeof r.capacityPct === 'number'
    );
    if (!match || typeof match.capacityPct !== 'number') return undefined;
    return {
      pct: match.capacityPct,
      date: match.capacityCheckedDate ? formatIsoToItDate(match.capacityCheckedDate) : undefined,
    };
  }, [reminders]);

  const dueRemindersToday = useMemo(
    () =>
      reminders
        .map((reminder) => ({
          reminder,
          lifecycle: computeReminderLifecycle(
            reminder,
            todayIso,
            effectiveCarProfileForReminders.currentKm
          ),
        }))
        .filter((item) => item.lifecycle.needsNotificationToday),
    [reminders, todayIso, effectiveCarProfileForReminders.currentKm]
  );

  const vintedSales = useMemo<VintedSaleRecord[]>(
    () =>
      homeArticles
        .filter((a) => a.room === SYSTEM_ROOM_VINTED)
        .map(articleToVintedSale),
    [homeArticles]
  );

  const recipes = useMemo<RecipeRecord[]>(
    () =>
      homeArticles
        .filter((a) => a.room === SYSTEM_ROOM_RECIPES)
        .map(articleToRecipe),
    [homeArticles]
  );

  const pasticci = useMemo<PasticcioRecord[]>(
    () => resolveEffectivePasticci(homeArticles, localDeletedPasticciSeeds),
    [homeArticles, localDeletedPasticciSeeds]
  );

  const valigiaItems = useMemo<ValigiaItem[]>(() => {
    const docEntry = homeArticles.find(
      (a) => a.id === VALIGIA_DOC_ID || a.room === SYSTEM_ROOM_VALIGIA
    );
    return articleToValigiaItems(docEntry);
  }, [homeArticles]);

  const currentUserInitials = useMemo(() => {
    const source = (user?.displayName || user?.email || 'P').trim();
    if (!source) return 'P';
    const parts = source
      .replace(/@.*$/, '')
      .split(/[\s._-]+/)
      .filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return source.slice(0, 2).toUpperCase();
  }, [user?.displayName, user?.email]);

  const currentUserAvatarUrl = useMemo(() => {
    const email = user?.email?.trim().toLowerCase() || null;
    if (!email) return null;
    if (localAvatarOverride && localAvatarOverride.email === email) {
      return localAvatarOverride.url;
    }
    const fromCloud = parseUserAvatarFromArticles(homeArticles, email);
    if (fromCloud) return fromCloud;
    return readCachedUserAvatar(email);
  }, [user?.email, homeArticles, localAvatarOverride]);

  async function handleSaveUserAvatar(dataUrl: string) {
    const email = user?.email?.trim().toLowerCase();
    if (!email || !canEdit) return;
    const docId = getUserAvatarDocId(email);
    writeCachedUserAvatar(email, dataUrl);
    setLocalAvatarOverride({ email, url: dataUrl });
    await handleUpdateArticle(docId, userAvatarToArticlePayload(email, dataUrl));
  }

  async function handleSaveMappaConfig(cfg: MappaDimensionsConfig) {
    if (!canEdit || !user || !dataOwnerUid) {
      throw new Error('Accesso in scrittura non disponibile. Accedi con l’account proprietario.');
    }
    await handleUpdateArticle(
      MAPPA_DOC_ID,
      mappaConfigToArticlePayload(sanitizeMappaConfig(cfg))
    );
  }

  async function handleSaveValigiaItems(nextItems: ValigiaItem[]) {
    if (!canEdit || !user || !dataOwnerUid) {
      throw new Error('Accesso in scrittura non disponibile. Accedi con l’account proprietario.');
    }
    await handleUpdateArticle(
      VALIGIA_DOC_ID,
      valigiaItemsToArticlePayload(nextItems)
    );
  }

  async function handleRemoveUserAvatar() {
    const email = user?.email?.trim().toLowerCase();
    if (!email || !canEdit) return;
    const docId = getUserAvatarDocId(email);
    writeCachedUserAvatar(email, null);
    setLocalAvatarOverride({ email, url: null });
    const existsInCloud = latestHomeArticlesRef.current.some((a) => a.id === docId);
    if (existsInCloud) {
      await handleDeleteArticle(docId);
    }
  }

  const handleMarkRemindersNotifiedToday = useCallback(
    async (reminderIds: string[]) => {
      if (!user || reminderIds.length === 0) return;
      for (const id of reminderIds) {
        const existing = reminders.find((r) => r.id === id);
        if (!existing || existing.lastNotifiedDate === todayIso) continue;
        const { id: _ignored, ...rest } = existing;
        await handleUpdateArticle(id, reminderToArticlePayload({ ...rest, lastNotifiedDate: todayIso }));
      }
    },
    [user, reminders, todayIso]
  );

  const handleSendReminderDigestEmail = useCallback(
    async (
      dueItems: { reminder: HomeReminderRecord; lifecycle: ReminderLifecycleInfo }[],
      silent = false
    ) => {
      if (dueItems.length === 0) return;
      const to = (
        dueItems.find((item) => item.reminder.customEmail?.trim())?.reminder.customEmail ||
        reminderNotifyConfig.defaultEmail ||
        user?.email ||
        ''
      ).trim();
      if (!to) {
        if (!silent) {
          setGmailNotice({
            tone: 'warn',
            text: 'Inserisci un indirizzo email destinatario nelle impostazioni Promemoria.',
          });
        }
        return;
      }

      let activeUser = user;
      if (!activeUser && !silent) {
        try {
          activeUser = await signInPrimaryOwner();
        } catch (err) {
          setAuthError(formatFirebaseAuthError(err, 'primary'));
          return;
        }
      }
      if (!activeUser) return;

      let token = gmailToken || getGmailAccessToken();
      if (!token) {
        if (silent) return;
        try {
          token = await connectGmailAccount();
          if (token) setGmailToken(token);
        } catch (err) {
          setAuthError(formatFirebaseAuthError(err, 'gmail'));
          return;
        }
      }
      if (!token) return;

      setSendingReminderEmail(true);
      try {
        const { subject, body } = buildDailyReminderDigestText(
          dueItems,
          effectiveCarProfileForReminders
        );
        try {
          await sendGmailMessage(token, { to, subject, body });
        } catch (err) {
          if (err instanceof GmailAuthExpiredError) {
            clearGmailAccessToken();
            setGmailToken(null);
            if (silent) return;
            const refreshed = await connectGmailAccount();
            if (!refreshed) return;
            setGmailToken(refreshed);
            await sendGmailMessage(refreshed, { to, subject, body });
          } else {
            throw err;
          }
        }
        await handleMarkRemindersNotifiedToday(dueItems.map((item) => item.reminder.id));
        setGmailNotice({
          tone: 'ok',
          text: `Email promemoria inviata a ${to} (${dueItems.length} avvisi).`,
        });
      } catch (err) {
        if (!silent) {
          setGmailNotice({
            tone: 'warn',
            text:
              err instanceof Error
                ? `Invio email promemoria non riuscito: ${err.message}`
                : 'Errore invio email promemoria.',
          });
        }
      } finally {
        setSendingReminderEmail(false);
      }
    },
    [
      reminderNotifyConfig.defaultEmail,
      user,
      gmailToken,
      effectiveCarProfileForReminders,
      handleMarkRemindersNotifiedToday,
    ]
  );

  useEffect(() => {
    if (!user || !canEdit || !homeArticlesLoaded) return;
    if (isFirestoreWritesDisabled()) return;
    if (!reminderNotifyConfig.autoEmailOnOpen) return;
    if (!reminderNotifyConfig.defaultEmail.trim()) return;
    const emailDueItems = dueRemindersToday.filter((item) => item.reminder.notifyEmail);
    if (emailDueItems.length === 0) return;
    if (!(gmailToken || getGmailAccessToken())) return;
    if (autoReminderEmailAttemptedDateRef.current === todayIso) return;
    autoReminderEmailAttemptedDateRef.current = todayIso;
    void handleSendReminderDigestEmail(emailDueItems, true);
  }, [
    user,
    canEdit,
    homeArticlesLoaded,
    reminderNotifyConfig.autoEmailOnOpen,
    reminderNotifyConfig.defaultEmail,
    dueRemindersToday,
    gmailToken,
    todayIso,
    handleSendReminderDigestEmail,
  ]);

  useEffect(() => {
    if (!user || !canEdit || !dataOwnerUid || !homeArticlesLoaded) return;
    if (isFirestoreWritesDisabled()) return;
    if (!meatFishState?.lastButcherOrderDate) return;
    const syncKey = `${meatFishState.lastButcherOrderDate}|${meatFishState.butcherCadence}|${meatFishState.butcherName}`;
    if (lastSyncedButcherReminderKeyRef.current === syncKey) return;
    lastSyncedButcherReminderKeyRef.current = syncKey;
    void syncButcherOrderReminder(meatFishState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    user,
    canEdit,
    dataOwnerUid,
    homeArticlesLoaded,
    meatFishState?.lastButcherOrderDate,
    meatFishState?.butcherCadence,
    meatFishState?.butcherName,
  ]);

  useEffect(() => {
    if (!spesaArticlesLoaded || !meatFishState?.lastButcherOrderDate) return;
    const cycle = computeButcherCycleStatus(meatFishState, todayIso);
    if (!cycle?.isDue) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const storageKey = 'myhome_butcher_due_notified_v1';
    const stamp = `${todayIso}:${cycle.lastOrderDateIso}`;
    try {
      if (window.localStorage.getItem(storageKey) === stamp) return;
      window.localStorage.setItem(storageKey, stamp);
    } catch {
      return;
    }
    void showLocalSpesaNotification(
      `Riordino ${meatFishState.butcherName || 'macelleria'}`,
      `È passato ${meatFishState.butcherCadence || '1 mese e mezzo'} dall'ultimo ordine (${cycle.lastOrderIt}): probabilmente hai consumato tutto, è ora di rifare l'ordine!`,
      'myhome-butcher-reorder'
    );
  }, [spesaArticlesLoaded, meatFishState, todayIso]);

  const groceryProducts = useMemo(
    () =>
      spesaArticles
        .filter((a) => a.room === SYSTEM_ROOM_GROCERY && !isSpesaSystemDocId(a.id))
        .map(articleToGroceryProduct),
    [spesaArticles]
  );

  const homeDocuments = useMemo(
    () =>
      homeArticles
        .filter(
          (a) =>
            a.room === SYSTEM_ROOM_DOCUMENTS &&
            a.id !== RECURRING_DOCS_CONFIG_DOC_ID &&
            a.id !== VAULT_E2EE_CONFIG_DOC_ID
        )
        .map(articleToHomeDocument),
    [homeArticles]
  );

  const cedolinoDocuments = useMemo(
    () => homeDocuments.filter((d) => isCedolinoDocument(d)),
    [homeDocuments]
  );

  const officialCareerDocuments = useMemo(
    () => homeDocuments.filter((d) => isOfficialCareerDocument(d)),
    [homeDocuments]
  );

  const workPayslips = useMemo<WorkPayslipEntry[]>(
    () =>
      homeArticles
        .filter((a) => isWorkPayslipArticle(a))
        .map(articleToWorkPayslip)
        .filter((x): x is WorkPayslipEntry => Boolean(x)),
    [homeArticles]
  );

  const workProfileResolution = useMemo<{
    profiles: Record<WorkHolderId, WorkCareerProfile>;
    locks: Record<WorkHolderId, Partial<Record<WorkLockableProfileField, WorkProfileFieldLock>>>;
  }>(() => {
    const rawMaurizio = articleToWorkProfile(
      homeArticles.find(
        (a) => a.room === SYSTEM_ROOM_LAVORO && a.id === getWorkProfileDocId('maurizio')
      ),
      'maurizio'
    );
    const rawRoberta = articleToWorkProfile(
      homeArticles.find(
        (a) => a.room === SYSTEM_ROOM_LAVORO && a.id === getWorkProfileDocId('roberta')
      ),
      'roberta'
    );
    const resM = computeLockedProfileFromPayslips(rawMaurizio, workPayslips);
    const resR = computeLockedProfileFromPayslips(rawRoberta, workPayslips);
    return {
      profiles: {
        maurizio: resM.effectiveProfile,
        roberta: resR.effectiveProfile,
      },
      locks: {
        maurizio: resM.lockedFields,
        roberta: resR.lockedFields,
      },
    };
  }, [homeArticles, workPayslips]);

  const workProfiles = workProfileResolution.profiles;
  const workProfileLocks = workProfileResolution.locks;
  const workHealthPolicies = useMemo<Record<WorkHolderId, WorkHealthPolicyInfo>>(
    () => ({
      maurizio: articleToWorkHealthPolicy(
        homeArticles.find(
          (a) => a.room === SYSTEM_ROOM_LAVORO && a.id === getWorkHealthPolicyDocId('maurizio')
        ),
        'maurizio',
        workProfiles.maurizio.companyName
      ),
      roberta: articleToWorkHealthPolicy(
        homeArticles.find(
          (a) => a.room === SYSTEM_ROOM_LAVORO && a.id === getWorkHealthPolicyDocId('roberta')
        ),
        'roberta',
        workProfiles.roberta.companyName
      ),
    }),
    [homeArticles, workProfiles.maurizio.companyName, workProfiles.roberta.companyName]
  );
  const workHealthClaims = useMemo<WorkHealthClaimRecord[]>(
    () =>
      homeArticles
        .filter((a) => isWorkHealthClaimArticle(a))
        .map(articleToWorkHealthClaim)
        .filter((x): x is WorkHealthClaimRecord => Boolean(x)),
    [homeArticles]
  );
  const workWelfareConfigs = useMemo<Record<WorkHolderId, WorkWelfareConfig>>(
    () => ({
      maurizio: articleToWorkWelfareConfig(
        homeArticles.find(
          (a) => a.room === SYSTEM_ROOM_LAVORO && a.id === getWorkWelfareConfigDocId('maurizio')
        ),
        'maurizio',
        workProfiles.maurizio.companyName
      ),
      roberta: articleToWorkWelfareConfig(
        homeArticles.find(
          (a) => a.room === SYSTEM_ROOM_LAVORO && a.id === getWorkWelfareConfigDocId('roberta')
        ),
        'roberta',
        workProfiles.roberta.companyName
      ),
    }),
    [homeArticles, workProfiles.maurizio.companyName, workProfiles.roberta.companyName]
  );
  const workWelfareEntries = useMemo<WorkWelfareEntry[]>(
    () => resolveEffectiveWorkWelfareEntries(homeArticles, localDeletedWelfareSeeds),
    [homeArticles, localDeletedWelfareSeeds]
  );
  const latestMealVoucherInfo = useMemo(
    () => resolveLatestMealVoucherUnitEur(workPayslips, workProfiles),
    [workPayslips, workProfiles]
  );

  // Auto-initialize Google-account bound AES-256 Vault if user has never configured one yet
  useEffect(() => {
    if (
      !authReady ||
      !user ||
      !dataOwnerUid ||
      !canEdit ||
      !homeArticlesLoaded ||
      !homeArticlesServerSynced ||
      isFirestoreQuotaExceededActive()
    ) {
      return;
    }
    const existingCfg = articleToVaultE2eeConfig(homeArticles);
    if (existingCfg) {
      autoVaultInitAttemptedRef.current = dataOwnerUid;
      return;
    }
    if (autoVaultInitAttemptedRef.current === dataOwnerUid) return;
    autoVaultInitAttemptedRef.current = dataOwnerUid;

    void createGoogleAccountVaultSetup({ uid: dataOwnerUid })
      .then(({ config }) => handleSaveVaultE2eeConfig(config))
      .catch((err) => {
        console.warn('Inizializzazione cifratura automatica account Google:', err);
        autoVaultInitAttemptedRef.current = null;
      });
  }, [
    authReady,
    user,
    dataOwnerUid,
    canEdit,
    homeArticlesLoaded,
    homeArticlesServerSynced,
    homeArticles,
  ]);

  const recurringDocsConfig = useMemo(
    () => articleToRecurringConfig(homeArticles),
    [homeArticles]
  );

  const carDocuments = useMemo(
    () => homeDocuments.filter((d) => isCarLinkedDocument(d, carProfile.plate)),
    [homeDocuments, carProfile.plate]
  );

  const carReminders = useMemo(
    () => reminders.filter((r) => isCarRelatedReminder(r, carProfile.plate)),
    [reminders, carProfile.plate]
  );

  const researchDocuments = useMemo(
    () => homeDocuments.filter((d) => Boolean(parseResearchDocumentRef(d.referenceCode))),
    [homeDocuments]
  );

  const simulatedQueueContext = useMemo<SimulatedQueueContext>(() => {
    const productTitlesById: Record<string, string> = {};
    for (const r of productResearches) {
      if (r.id && r.title) productTitlesById[r.id] = r.title;
    }
    const articleTitlesById: Record<string, string> = {};
    for (const a of homeArticles) {
      if (a.id && a.name) articleTitlesById[a.id] = a.name;
    }
    const docLinksById: NonNullable<SimulatedQueueContext['docLinksById']> = {};
    for (const d of homeDocuments) {
      const resRef = parseResearchDocumentRef(d.referenceCode);
      if (resRef) {
        docLinksById[d.id] = {
          parentType: 'research',
          parentId: resRef.researchId,
          parentTitle: productTitlesById[resRef.researchId],
          title: d.title,
          fileName: d.fileName,
        };
        continue;
      }
      const artRef = parseArticleDocumentRef(d.referenceCode);
      if (artRef) {
        docLinksById[d.id] = {
          parentType: 'article',
          parentId: artRef.articleId,
          parentTitle: articleTitlesById[artRef.articleId],
          title: d.title,
          fileName: d.fileName,
        };
      }
    }
    return { productTitlesById, articleTitlesById, docLinksById };
  }, [productResearches, homeArticles, homeDocuments]);

  // Auto-seed ConTe.it car policy once for owner if not yet persisted
  useEffect(() => {
    if (!user || !dataOwnerUid || !canEdit || !homeArticlesLoaded || carPolicySeededRef.current) {
      return;
    }
    if (isFirestoreWritesDisabled()) return;
    if (homeArticles.some((a) => a.id === CAR_POLICY_ID)) {
      carPolicySeededRef.current = true;
      return;
    }
    carPolicySeededRef.current = true;
    const artPayload = carInsuranceToArticlePayload(DEFAULT_CONTE_POLICY_OWNER);
    const payload: Record<string, unknown> = {
      ownerId: dataOwnerUid,
      name: artPayload.name.slice(0, 80),
      brand: artPayload.brand.slice(0, 60),
      model: artPayload.model.slice(0, 80),
      category: artPayload.category,
      room: artPayload.room.slice(0, 60),
      familyWarranty: false,
      createdAt: serverTimestamp(),
    };
    if (artPayload.purchaseDate) payload.purchaseDate = artPayload.purchaseDate.slice(0, 20);
    if (artPayload.warrantyEnd) payload.warrantyEnd = artPayload.warrantyEnd.slice(0, 20);
    if (artPayload.serialNumber) payload.serialNumber = artPayload.serialNumber.slice(0, 80);
    if (artPayload.specs) payload.specs = artPayload.specs.slice(0, 240);
    if (artPayload.notes) payload.notes = artPayload.notes.slice(0, 240);
    if (artPayload.manualExtractText) {
      payload.manualExtractText = artPayload.manualExtractText.slice(0, 12_000);
    }
    void setDoc(doc(db, `users/${dataOwnerUid}/homeArticles/${CAR_POLICY_ID}`), payload).catch(
      (err) => {
        console.warn('Auto-seed polizza ConTe.it saltato:', err);
      }
    );
  }, [user, dataOwnerUid, canEdit, homeArticlesLoaded, homeArticles]);

  // Auto-seed Vinted CSV sold items once for owner if not yet persisted
  useEffect(() => {
    if (
      !user ||
      !canEdit ||
      !homeArticlesLoaded ||
      !homeArticlesServerSynced ||
      vintedCsvSeededRef.current
    ) {
      return;
    }
    if (isFirestoreWritesDisabled()) return;
    const rawDocs = rawSnapshotsRef.current.homeArticles || [];
    if (rawDocs.some((d) => d.id === VINTED_CSV_SEED_MARKER_ID)) {
      vintedCsvSeededRef.current = true;
      return;
    }
    vintedCsvSeededRef.current = true;
    const existingSales = latestHomeArticlesRef.current
      .filter((a) => a.room === SYSTEM_ROOM_VINTED)
      .map(articleToVintedSale);
    const missing = getMissingVintedSeedSales(existingSales);
    void handleBatchAddVintedSales(missing, {
      writeSeedMarker: true,
      idPrefix: 'vinted_csv',
    }).catch((err) => {
      vintedCsvSeededRef.current = false;
      console.warn('Auto-seed vendite Vinted CSV saltato:', err);
    });
  }, [user, canEdit, homeArticlesLoaded, homeArticlesServerSynced]);

  // Auto-seed initial 18 "Pasticci di Roberta" episodes once when Firestore sync is active
  useEffect(() => {
    if (
      !user ||
      !canEdit ||
      !homeArticlesLoaded ||
      !homeArticlesServerSynced ||
      pasticciSeededRef.current
    ) {
      return;
    }
    if (isFirestoreWritesDisabled()) return;
    const rawDocs = rawSnapshotsRef.current.homeArticles || [];
    if (rawDocs.some((d) => d.id === PASTICCI_SEED_MARKER_ID)) {
      pasticciSeededRef.current = true;
      return;
    }
    pasticciSeededRef.current = true;
    const missing = getMissingPasticciSeedItems(latestHomeArticlesRef.current);
    void handleBatchSeedPasticci(missing).catch((err) => {
      pasticciSeededRef.current = false;
      console.warn('Auto-seed pasticci saltato:', err);
    });
  }, [user, canEdit, homeArticlesLoaded, homeArticlesServerSynced]);

  // Auto-seed initial 5 Epassi Italia welfare credits once when Firestore sync is active
  useEffect(() => {
    if (
      !user ||
      !canEdit ||
      !homeArticlesLoaded ||
      !homeArticlesServerSynced ||
      workWelfareSeededRef.current
    ) {
      return;
    }
    if (isFirestoreWritesDisabled()) return;
    const rawDocs = rawSnapshotsRef.current.homeArticles || [];
    if (rawDocs.some((d) => d.id === WORK_WELFARE_SEED_MARKER_ID)) {
      workWelfareSeededRef.current = true;
      return;
    }
    workWelfareSeededRef.current = true;
    const missing = getMissingWorkWelfareSeedEntries(latestHomeArticlesRef.current);
    void handleBatchSeedWorkWelfare(missing).catch((err) => {
      workWelfareSeededRef.current = false;
      console.warn('Auto-seed welfare saltato:', err);
    });
  }, [user, canEdit, homeArticlesLoaded, homeArticlesServerSynced]);

  const vmcDaysMap = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const v of vmcDays) {
      if (v.date) map.set(v.date, Boolean(v.enabled));
    }
    return map;
  }, [vmcDays]);

  const climateAutopilot = useMemo<ClimateAutopilotConfig | null>(() => {
    const isLocalOverrideMode =
      appSettings.firestoreWritesDisabled || firestoreQuotaExceeded;
    const fromArticles = articleToClimateAutopilot(
      homeArticles.find((a) => a.id === CLIMATE_AUTOPILOT_DOC_ID)
    );
    if (isLocalOverrideMode) {
      return fromArticles ?? liveCloudAutopilot;
    }
    if (liveCloudAutopilotLoaded) {
      return liveCloudAutopilot;
    }
    return fromArticles ?? liveCloudAutopilot;
  }, [
    homeArticles,
    liveCloudAutopilot,
    liveCloudAutopilotLoaded,
    appSettings.firestoreWritesDisabled,
    firestoreQuotaExceeded,
  ]);

  const effectiveClimateLogs = useMemo(() => {
    const logsOwnerUid = dataOwnerUid ?? publicOwnerUid;
    if (!climateAutopilot?.active || !logsOwnerUid) return climateLogs;
    const existingDates = new Set(climateLogs.map((l) => l.date));
    const dates = enumerateIsoDatesInclusive(climateAutopilot.startDate, todayIso);
    if (dates.length === 0) return climateLogs;
    const missing = dates
      .filter((d) => !existingDates.has(d))
      .map((d) => buildAutopilotSessionForDate(d, climateAutopilot, logsOwnerUid));
    if (missing.length === 0) return climateLogs;
    return [...climateLogs, ...missing];
  }, [climateLogs, climateAutopilot, todayIso, dataOwnerUid, publicOwnerUid]);

  async function handleActivateClimateAutopilot(input: ClimateAutopilotInput) {
    if (!user || !dataOwnerUid) return;
    const datesToApply =
      input.startDate <= todayIso ? enumerateIsoDatesInclusive(input.startDate, todayIso) : [];
    const lastAppliedDate =
      datesToApply.length > 0 ? datesToApply[datesToApply.length - 1] : addDaysIso(input.startDate, -1);

    const isPA = isPresenceScheduleSession(input);
    const paMaps = isPA
      ? getSessionRoomTempMaps({
          mode: input.mode,
          rooms: input.rooms,
          targetTemp: input.targetTemp,
          presenceRoomTemps: input.presenceRoomTemps,
          absenceRoomTemps: input.absenceRoomTemps,
        })
      : null;

    const nextCfg: ClimateAutopilotConfig = {
      active: true,
      mode: input.mode,
      scheduleKind: isPA ? 'presenza_assenza' : undefined,
      startTime: input.startTime,
      endTime: input.endTime,
      timeSlots: input.timeSlots,
      vmcMax: input.vmcMax,
      targetTemp: input.targetTemp,
      presenceRoomTemps: paMaps?.presenceRoomTemps,
      absenceRoomTemps: paMaps?.absenceRoomTemps,
      rooms: input.rooms,
      startDate: input.startDate,
      lastAppliedDate,
      notes: input.notes,
    };

    const batch = writeBatch(db);
    const logsPath = `users/${dataOwnerUid}/climateLogs`;
    const applyDateSet = new Set(datesToApply);
    for (const dateIso of datesToApply) {
      const session = buildAutopilotSessionForDate(dateIso, nextCfg, dataOwnerUid);
      const sessionIsPA = isPresenceScheduleSession(session);
      const logPayload: Record<string, unknown> = {
        ownerId: dataOwnerUid,
        date: session.date,
        mode: session.mode,
        startTime: session.startTime,
        endTime: session.endTime,
        vmcMax: Boolean(session.vmcMax),
        targetTemp: session.targetTemp,
        rooms: session.rooms,
        createdAt: serverTimestamp(),
      };
      if (sessionIsPA && session.presenceRoomTemps && session.absenceRoomTemps) {
        logPayload.scheduleKind = 'presenza_assenza';
        logPayload.presenceRoomTemps = session.presenceRoomTemps;
        logPayload.absenceRoomTemps = session.absenceRoomTemps;
      }
      if (Array.isArray(session.timeSlots) && session.timeSlots.length > 1) {
        logPayload.timeSlots = session.timeSlots.slice(0, 6);
      }
      if (session.notes) {
        logPayload.notes = session.notes.slice(0, 240);
      }
      batch.set(doc(db, logsPath, session.id), logPayload);

      if (vmcDaysMap.has(dateIso) || nextCfg.vmcMax) {
        batch.set(doc(db, `users/${dataOwnerUid}/vmcDays`, `vmc_${dateIso.replace(/-/g, '')}`), {
          ownerId: dataOwnerUid,
          date: dateIso,
          enabled: Boolean(nextCfg.vmcMax),
          createdAt: serverTimestamp(),
        });
      }
    }

    // Remove older manual/duplicate logs on explicitly applied autopilot dates so the banner and table stay 1:1
    for (const existing of climateLogs) {
      if (applyDateSet.has(existing.date) && existing.id !== getAutoClimateDocId(existing.date)) {
        batch.delete(doc(db, logsPath, existing.id));
      }
    }

    const artPayload = climateAutopilotToArticlePayload(nextCfg);
    const statePayload: Record<string, unknown> = {
      ownerId: dataOwnerUid,
      name: artPayload.name.slice(0, 80),
      brand: artPayload.brand.slice(0, 60),
      model: artPayload.model.slice(0, 80),
      category: artPayload.category,
      room: artPayload.room.slice(0, 60),
      familyWarranty: Boolean(artPayload.familyWarranty),
      createdAt: serverTimestamp(),
    };
    if (artPayload.purchaseDate) statePayload.purchaseDate = artPayload.purchaseDate.slice(0, 20);
    if (artPayload.warrantyEnd) statePayload.warrantyEnd = artPayload.warrantyEnd.slice(0, 20);
    if (artPayload.serialNumber) statePayload.serialNumber = artPayload.serialNumber.slice(0, 80);
    if (artPayload.specs) statePayload.specs = artPayload.specs.slice(0, 240);
    if (artPayload.notes) statePayload.notes = artPayload.notes.slice(0, 240);

    const statePath = `users/${dataOwnerUid}/homeArticles/${CLIMATE_AUTOPILOT_DOC_ID}`;
    batch.set(doc(db, statePath), statePayload);

    const nextSyncKey = buildAutopilotSyncKey(dataOwnerUid, todayIso, nextCfg, 0);
    try {
      lastAutopilotSyncKeyRef.current = nextSyncKey;
      await batch.commit();
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setHomeArticles((prev) => {
          const rest = prev.filter((a) => a.id !== CLIMATE_AUTOPILOT_DOC_ID);
          return [...rest, { ...artPayload, id: CLIMATE_AUTOPILOT_DOC_ID }];
        });
        setClimateLogs((prev) => {
          const filtered = prev.filter(
            (l) => !(applyDateSet.has(l.date) && l.id !== getAutoClimateDocId(l.date))
          );
          const existingAutoIds = new Set(filtered.map((l) => l.id));
          const additions = datesToApply
            .map((d) => buildAutopilotSessionForDate(d, nextCfg, dataOwnerUid))
            .filter((s) => !existingAutoIds.has(s.id));
          return [...filtered, ...additions];
        });
      } else {
        setLiveCloudAutopilot(nextCfg);
        setLiveCloudAutopilotLoaded(true);
        setLiveCloudAutopilotServerSynced(true);
      }
    } catch (error) {
      lastAutopilotSyncKeyRef.current = null;
      if (!isResilientFirestoreOutage(error)) {
        handleFirestoreError(error, OperationType.WRITE, statePath);
      }
      throw error;
    }
  }

  async function handleTurnOffClimateAutopilot(removeTodayAutoSession: boolean) {
    if (!user || !dataOwnerUid) return;
    const baseCfg: ClimateAutopilotConfig = climateAutopilot ?? {
      active: false,
      mode: 'riscaldamento',
      startTime: '09:00',
      endTime: '20:00',
      timeSlots: [{ startTime: '09:00', endTime: '20:00' }],
      vmcMax: false,
      targetTemp: 20,
      rooms: [...DEFAULT_PRESENCE_ROOMS],
      startDate: todayIso,
      lastAppliedDate: addDaysIso(todayIso, -1),
    };
    const nextCfg: ClimateAutopilotConfig = {
      ...baseCfg,
      active: false,
      lastAppliedDate: removeTodayAutoSession
        ? addDaysIso(todayIso, -1)
        : baseCfg.lastAppliedDate,
    };
    const batch = writeBatch(db);
    const artPayload = climateAutopilotToArticlePayload(nextCfg);
    const statePayload: Record<string, unknown> = {
      ownerId: dataOwnerUid,
      name: artPayload.name.slice(0, 80),
      brand: artPayload.brand.slice(0, 60),
      model: artPayload.model.slice(0, 80),
      category: artPayload.category,
      room: artPayload.room.slice(0, 60),
      familyWarranty: false,
      createdAt: serverTimestamp(),
    };
    if (artPayload.purchaseDate) statePayload.purchaseDate = artPayload.purchaseDate.slice(0, 20);
    if (artPayload.warrantyEnd) statePayload.warrantyEnd = artPayload.warrantyEnd.slice(0, 20);
    if (artPayload.serialNumber) statePayload.serialNumber = artPayload.serialNumber.slice(0, 80);
    if (artPayload.specs) statePayload.specs = artPayload.specs.slice(0, 240);
    if (artPayload.notes) statePayload.notes = artPayload.notes.slice(0, 240);

    const statePath = `users/${dataOwnerUid}/homeArticles/${CLIMATE_AUTOPILOT_DOC_ID}`;
    batch.set(doc(db, statePath), statePayload);

    if (removeTodayAutoSession) {
      const romeTodayIso = getRomeDateAndTime().isoDate;
      const datesToClear = new Set([todayIso, romeTodayIso]);
      for (const log of climateLogs.filter((l) => datesToClear.has(l.date))) {
        batch.delete(doc(db, `users/${dataOwnerUid}/climateLogs/${log.id}`));
      }
      for (const dateKey of datesToClear) {
        const autoDocId = getAutoClimateDocId(dateKey);
        batch.delete(doc(db, `users/${dataOwnerUid}/climateLogs/${autoDocId}`));
      }
    }

    try {
      lastAutopilotSyncKeyRef.current = null;
      await batch.commit();
      lastAutopilotSyncKeyRef.current = null;
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setHomeArticles((prev) => {
          const rest = prev.filter((a) => a.id !== CLIMATE_AUTOPILOT_DOC_ID);
          return [...rest, { ...artPayload, id: CLIMATE_AUTOPILOT_DOC_ID, familyWarranty: false }];
        });
        if (removeTodayAutoSession) {
          const datesToClear = new Set([todayIso, getRomeDateAndTime().isoDate]);
          setClimateLogs((prev) => prev.filter((l) => !datesToClear.has(l.date)));
        }
      } else {
        setLiveCloudAutopilot(nextCfg);
        setLiveCloudAutopilotLoaded(true);
        setLiveCloudAutopilotServerSynced(true);
      }
    } catch (error) {
      if (!isResilientFirestoreOutage(error)) {
        handleFirestoreError(error, OperationType.WRITE, statePath);
      }
      throw error;
    }
  }

  // Automatic daily propagation of the active climate combination across subsequent days
  useEffect(() => {
    if (
      !user ||
      !dataOwnerUid ||
      !homeArticlesLoaded ||
      !homeArticlesServerSynced ||
      !liveCloudAutopilotServerSynced ||
      !climateLogsServerSynced ||
      !climateAutopilot ||
      !climateAutopilot.active
    ) {
      return;
    }
    if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) return;
    if (climateAutopilot.startDate > todayIso) return;
    if (autopilotSyncInFlightRef.current) return;

    const existingDates = new Set(climateLogs.map((l) => l.date));
    const dates = enumerateIsoDatesInclusive(climateAutopilot.startDate, todayIso);
    const missingDates = dates.filter((d) => !existingDates.has(d));
    const needsStateAdvance = climateAutopilot.lastAppliedDate < todayIso;

    if (missingDates.length === 0 && !needsStateAdvance) return;

    const expectedSignature = buildAutopilotCombinationSignature(climateAutopilot);
    const syncKey = buildAutopilotSyncKey(dataOwnerUid, todayIso, climateAutopilot, missingDates.length);
    if (lastAutopilotSyncKeyRef.current === syncKey) return;
    lastAutopilotSyncKeyRef.current = syncKey;
    autopilotSyncInFlightRef.current = true;

    const stateRef = doc(db, `users/${dataOwnerUid}/homeArticles/${CLIMATE_AUTOPILOT_DOC_ID}`);
    const logsPath = `users/${dataOwnerUid}/climateLogs`;

    runTransaction(db, async (transaction) => {
      const serverSnap = await transaction.get(stateRef);
      if (!serverSnap.exists()) return;
      const serverArticle = mapRawHomeArticles([
        { id: serverSnap.id, data: serverSnap.data() },
      ])[0];
      const serverCfg = articleToClimateAutopilot(serverArticle);
      // Never resurrect a turned-off system or overwrite a combination changed on another device
      if (!serverCfg || !serverCfg.active) return;
      if (buildAutopilotCombinationSignature(serverCfg) !== expectedSignature) return;

      for (const dateIso of missingDates) {
        const session = buildAutopilotSessionForDate(dateIso, serverCfg, dataOwnerUid);
        const sessionIsPA = isPresenceScheduleSession(session);
        const logPayload: Record<string, unknown> = {
          ownerId: dataOwnerUid,
          date: session.date,
          mode: session.mode,
          startTime: session.startTime,
          endTime: session.endTime,
          vmcMax: Boolean(session.vmcMax),
          targetTemp: session.targetTemp,
          rooms: session.rooms,
          createdAt: serverTimestamp(),
        };
        if (sessionIsPA && session.presenceRoomTemps && session.absenceRoomTemps) {
          logPayload.scheduleKind = 'presenza_assenza';
          logPayload.presenceRoomTemps = session.presenceRoomTemps;
          logPayload.absenceRoomTemps = session.absenceRoomTemps;
        }
        if (Array.isArray(session.timeSlots) && session.timeSlots.length > 1) {
          logPayload.timeSlots = session.timeSlots.slice(0, 6);
        }
        if (session.notes) {
          logPayload.notes = session.notes.slice(0, 240);
        }
        transaction.set(doc(db, logsPath, session.id), logPayload);
      }

      if (serverCfg.lastAppliedDate < todayIso) {
        // Update only lastAppliedDate so we can never flip familyWarranty or combination fields
        transaction.update(stateRef, { warrantyEnd: todayIso });
      }
    })
      .catch((err) => {
        if (lastAutopilotSyncKeyRef.current === syncKey) {
          lastAutopilotSyncKeyRef.current = null;
        }
        console.warn('Autopilot daily propagation warning:', err);
      })
      .finally(() => {
        autopilotSyncInFlightRef.current = false;
      });
  }, [
    user,
    dataOwnerUid,
    homeArticlesLoaded,
    homeArticlesServerSynced,
    liveCloudAutopilotServerSynced,
    climateLogsServerSynced,
    climateAutopilot,
    climateLogs,
    todayIso,
  ]);

  async function handleUpdateArticle(
    id: string,
    article: Omit<HomeArticleRecord, 'id'>
  ) {
    if (!user || !dataOwnerUid || !/^[a-zA-Z0-9_-]+$/.test(id)) return;
    const path = `users/${dataOwnerUid}/homeArticles/${id}`;
    const existingArticle = homeArticles.find((entry) => entry.id === id);
    const existingManualKey = existingArticle?.manualFileKey;
    const payload: Record<string, unknown> = {
      ownerId: dataOwnerUid,
      name: article.name.slice(0, 80),
      brand: article.brand.slice(0, 60),
      model: article.model.slice(0, 80),
      category: article.category,
      room: article.room.slice(0, 60),
      familyWarranty: Boolean(article.familyWarranty),
      createdAt: serverTimestamp(),
    };
    if (article.purchaseDate && article.purchaseDate.trim()) {
      payload.purchaseDate = article.purchaseDate.trim().slice(0, 20);
    }
    if (
      typeof article.purchasePriceEur === 'number' &&
      Number.isFinite(article.purchasePriceEur) &&
      article.purchasePriceEur >= 0
    ) {
      payload.purchasePriceEur = Math.min(
        1000000,
        Math.round(article.purchasePriceEur * 100) / 100
      );
    }
    if (article.warrantyEnd && article.warrantyEnd.trim()) {
      payload.warrantyEnd = article.warrantyEnd.trim().slice(0, 20);
    }
    if (article.serialNumber && article.serialNumber.trim()) {
      payload.serialNumber = article.serialNumber.trim().slice(0, 80);
    }
    if (article.specs && article.specs.trim()) {
      payload.specs = article.specs.trim().slice(0, 240);
    }
    if (article.notes && article.notes.trim()) {
      payload.notes = article.notes.trim().slice(0, 240);
    }
    if (article.manualFileKey) {
      payload.manualFileKey = article.manualFileKey;
      if (article.manualFileName) payload.manualFileName = article.manualFileName;
    }
    if (article.manualExtractText?.trim()) {
      payload.manualExtractText = article.manualExtractText.trim().slice(0, 12_000);
    }
    const prevArticle = latestHomeArticlesRef.current.find((entry) => entry.id === id);
    const artUpdateDiff = diffHomeArticleFields(prevArticle, article, id);
    const changedArticleKeys = new Set(artUpdateDiff.changedFields);
    if (prevArticle) {
      if ((prevArticle.manualFileName || '') !== (article.manualFileName || '')) {
        changedArticleKeys.add('manualFileKey');
        changedArticleKeys.add('manualFileName');
      }
      if ((prevArticle.manualExtractText || '').trim() !== (article.manualExtractText || '').trim()) {
        changedArticleKeys.add('manualExtractText');
      }
    }
    const optionalArticleFields = [
      'purchaseDate',
      'purchasePriceEur',
      'warrantyEnd',
      'serialNumber',
      'specs',
      'notes',
      'manualFileKey',
      'manualFileName',
      'manualExtractText',
    ];
    if (prevArticle && changedArticleKeys.size === 0) {
      return;
    }
    const queueArtDiff = artUpdateDiff;
    const docExistsInRawSnapshot = Boolean(
      rawSnapshotsRef.current.homeArticles?.some((entry) => entry.id === id)
    );
    const canMergeExisting =
      Boolean(prevArticle) &&
      (docExistsInRawSnapshot ||
        isFirestoreWritesDisabled() ||
        isFirestoreQuotaExceededActive());
    let useArticleMerge = false;
    let articleWritePayload: Record<string, unknown> = payload;
    if (canMergeExisting && changedArticleKeys.size > 0) {
      useArticleMerge = true;
      const partialArticlePayload: Record<string, unknown> = {
        ownerId: dataOwnerUid,
      };
      if (changedArticleKeys.has('manualFileKey')) {
        changedArticleKeys.add('manualFileName');
      }
      for (const key of changedArticleKeys) {
        if (key in payload) {
          partialArticlePayload[key] = payload[key];
        } else if (optionalArticleFields.includes(key)) {
          partialArticlePayload[key] = deleteField();
        }
      }
      articleWritePayload = partialArticlePayload;
    }
    try {
      const linkMeta = resolveArticleQueueLinkMeta(article, id);
      setSimulatedOpDetailHint(path, {
        title: article.name.slice(0, 80),
        actionLabel:
          linkMeta.groupSection === 'Prodotti' && queueArtDiff.changedFields.includes('serialNumber')
            ? 'Tipo allegato aggiornato'
            : 'Modifica',
        groupKey: linkMeta.groupKey,
        groupSection: linkMeta.groupSection,
        groupTitle: linkMeta.groupTitle,
        changedFields: queueArtDiff.changedFields,
        changedDetails: queueArtDiff.changedDetails,
      });
      if (useArticleMerge) {
        await setDoc(doc(db, path), articleWritePayload, { merge: true });
      } else {
        await setDoc(doc(db, path), articleWritePayload);
      }
      const updatedRecord: HomeArticleRecord = {
        ...article,
        id,
        manualFileKey: article.manualFileKey,
        manualFileName: article.manualFileName,
      };
      latestHomeArticlesRef.current = latestHomeArticlesRef.current.some((entry) => entry.id === id)
        ? latestHomeArticlesRef.current.map((entry) => (entry.id === id ? updatedRecord : entry))
        : [...latestHomeArticlesRef.current, updatedRecord];
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setHomeArticles((prev) => {
          const exists = prev.some((entry) => entry.id === id);
          return exists
            ? prev.map((entry) => (entry.id === id ? updatedRecord : entry))
            : [...prev, updatedRecord];
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
      throw error;
    }
    const newManualKey = article.manualFileKey;
    if (existingManualKey && existingManualKey !== newManualKey) {
      await deleteVaultFiles([existingManualKey], dataOwnerUid, {
        groupKey: `article:${id}`,
        groupSection: 'Archivio',
        groupTitle: article.name.slice(0, 80),
        actionLabel: 'Vecchio manuale rimosso',
        displayTitle: existingArticle?.manualFileName || 'Manuale precedente',
      });
    }
  }

  async function handleDeleteLinkedDocument(docId: string) {
    if (!user || !dataOwnerUid) {
      throw new Error('Autenticazione richiesta per eliminare l’allegato.');
    }
    if (!docId || docId.includes('/')) {
      throw new Error('Identificativo allegato non valido.');
    }
    const targetDoc =
      homeDocuments.find((d) => d.id === docId) ||
      (() => {
        const rawArt = latestHomeArticlesRef.current.find(
          (a) => a.id === docId && a.room === SYSTEM_ROOM_DOCUMENTS
        );
        return rawArt ? articleToHomeDocument(rawArt) : undefined;
      })();
    const path = `users/${dataOwnerUid}/homeArticles/${docId}`;
    const resRef = targetDoc ? parseResearchDocumentRef(targetDoc.referenceCode) : null;
    const artRef = targetDoc ? parseArticleDocumentRef(targetDoc.referenceCode) : null;
    const parentRes = resRef
      ? productResearches.find((r) => r.id === resRef.researchId)
      : undefined;
    const parentArt = artRef
      ? homeArticles.find((a) => a.id === artRef.articleId)
      : undefined;
    const linkedGroupHint = resRef
      ? {
          groupKey: `research:${resRef.researchId}`,
          groupSection: 'Prodotti',
          groupTitle: parentRes?.title || 'Prodotto',
        }
      : artRef
        ? {
            groupKey: `article:${artRef.articleId}`,
            groupSection: 'Archivio',
            groupTitle: parentArt?.name || 'Documento collegato',
          }
        : undefined;
    const readableTargetTitle = targetDoc
      ? resolveDocumentDisplayFileName(targetDoc.title, targetDoc.fileName, docId)
      : docId;
    const isPayslipDoc = targetDoc
      ? isCedolinoDocument({
          title: targetDoc.title,
          provider: targetDoc.provider,
          referenceCode: targetDoc.referenceCode,
          fileName: targetDoc.fileName,
          notes: targetDoc.notes,
        })
      : false;
    const effectiveGroupHint = linkedGroupHint || {
      groupKey: `doc:${docId}`,
      groupSection: isPayslipDoc ? 'Lavoro & Documenti' : 'Documenti',
      groupTitle: readableTargetTitle,
    };
    if (targetDoc) {
      const readableTargetFile = targetDoc.fileName
        ? resolveDocumentDisplayFileName(targetDoc.fileName, targetDoc.title)
        : '';
      setSimulatedOpDetailHint(path, {
        title: readableTargetTitle,
        actionLabel: linkedGroupHint ? 'Allegato rimosso' : 'Eliminazione',
        ...effectiveGroupHint,
        changedDetails: readableTargetFile ? [`File: ${readableTargetFile}`] : undefined,
        ...(targetDoc.cloudUrl?.trim() ? { sourceCloudUrl: targetDoc.cloudUrl.trim() } : {}),
      });
    }
    try {
      await deleteDoc(doc(db, path));
      latestHomeArticlesRef.current = latestHomeArticlesRef.current.filter((a) => a.id !== docId);
      setHomeArticles((prev) => prev.filter((a) => a.id !== docId));
      if (!isFirestoreWritesDisabled() && !isFirestoreQuotaExceededActive()) {
        if (rawSnapshotsRef.current.homeArticles) {
          rawSnapshotsRef.current.homeArticles = rawSnapshotsRef.current.homeArticles.filter(
            (d) => d.id !== docId
          );
        }
        try {
          localStorage.setItem(
            `myhome_articles_cache_${dataOwnerUid}`,
            JSON.stringify(latestHomeArticlesRef.current)
          );
        } catch {
          // ignore localStorage write errors
        }
      }
      if (targetDoc?.attachmentKey) {
        try {
          await deleteVaultFiles([targetDoc.attachmentKey], dataOwnerUid, {
            ...effectiveGroupHint,
            actionLabel: 'File allegato rimosso',
            displayTitle: resolveDocumentDisplayFileName(
              targetDoc.fileName,
              targetDoc.title,
              'Allegato'
            ),
          });
        } catch (vaultErr) {
          console.warn('Pulizia file allegato dal vault non riuscita:', vaultErr);
        }
      }
      // Clean up dangling references on any reminder that pointed to this deleted document
      const linkedRems = latestHomeArticlesRef.current
        .filter((a) => a.room === SYSTEM_ROOM_REMINDERS && a.id !== REMINDERS_CONFIG_DOC_ID)
        .map(articleToReminder)
        .filter((r): r is HomeReminderRecord =>
          Boolean(r && (r.sourceDocId === docId || r.quietanzaDocId === docId))
        );
      for (const rem of linkedRems) {
        const { id: remId, ...remRest } = rem;
        await handleUpdateArticle(
          remId,
          reminderToArticlePayload({
            ...remRest,
            sourceDocId: rem.sourceDocId === docId ? undefined : rem.sourceDocId,
            ...(rem.quietanzaDocId === docId
              ? {
                  quietanzaDocId: undefined,
                  quietanzaFileKey: undefined,
                  quietanzaFileName: undefined,
                  quietanzaFileMime: undefined,
                  quietanzaFileSize: undefined,
                }
              : {}),
          })
        );
      }
      // Clean up linked payslips & career document references in Lavoro
      const linkedPayslips = latestHomeArticlesRef.current
        .filter((a) => isWorkPayslipArticle(a))
        .map(articleToWorkPayslip)
        .filter((p): p is WorkPayslipEntry => Boolean(p && p.sourceDocId === docId));
      for (const pay of linkedPayslips) {
        setSimulatedOpDetailHint(`users/${dataOwnerUid}/homeArticles/${pay.id}`, {
          title: readableTargetTitle,
          actionLabel: 'Voce cedolino rimossa da Lavoro',
          ...effectiveGroupHint,
        });
        await handleDeleteArticle(pay.id);
      }
      for (const h of ['maurizio', 'roberta'] as const) {
        const profArt = latestHomeArticlesRef.current.find(
          (a) => isWorkProfileArticle(a) && a.id === getWorkProfileDocId(h)
        );
        if (!profArt) continue;
        const prof = articleToWorkProfile(profArt, h);
        const hadSynced = (prof.syncedCareerDocIds || []).includes(docId);
        const hadInps = prof.inpsSourceDocId === docId;
        const hadFondo = prof.fondoSourceDocId === docId;
        const hadCuTfr = prof.cuTfrSourceDocId === docId;
        const hadRalFromDoc = prof.ralHistory.some((r) => r.sourceDocId === docId);
        if (hadSynced || hadInps || hadFondo || hadCuTfr || hadRalFromDoc) {
          await handleSaveWorkProfile({
            ...prof,
            syncedCareerDocIds: (prof.syncedCareerDocIds || []).filter((sid) => sid !== docId),
            ...(hadRalFromDoc
              ? { ralHistory: prof.ralHistory.filter((r) => r.sourceDocId !== docId) }
              : {}),
            ...(hadInps ? { inpsSourceDocId: undefined, inpsSourceDocLabel: undefined } : {}),
            ...(hadFondo ? { fondoSourceDocId: undefined, fondoSourceDocLabel: undefined } : {}),
            ...(hadCuTfr
              ? {
                  cuTfrAziendaEur: undefined,
                  cuTfrRefYear: undefined,
                  cuTfrSourceDocId: undefined,
                  cuTfrSourceDocLabel: undefined,
                }
              : {}),
          });
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
      throw error;
    }
  }

  async function handleUnlinkLinkedDocument(reminderId: string, docId: string) {
    if (!user || !canEdit || !/^[a-zA-Z0-9_-]+$/.test(reminderId)) return;
    const remArt = latestHomeArticlesRef.current.find(
      (a) => a.id === reminderId && a.room === SYSTEM_ROOM_REMINDERS
    );
    const rem = remArt ? articleToReminder(remArt) : undefined;
    const docArt = /^[a-zA-Z0-9_-]+$/.test(docId)
      ? latestHomeArticlesRef.current.find(
          (a) => a.id === docId && a.room === SYSTEM_ROOM_DOCUMENTS
        )
      : undefined;
    const targetDoc = docArt ? articleToHomeDocument(docArt) : undefined;

    if (rem) {
      const { id: _remId, ...remRest } = rem;
      const matchesSource = rem.sourceDocId === docId;
      const matchesQuietanza =
        rem.quietanzaDocId === docId ||
        Boolean(targetDoc?.attachmentKey && rem.quietanzaFileKey === targetDoc.attachmentKey);
      if (matchesSource || matchesQuietanza) {
        await handleUpdateArticle(
          reminderId,
          reminderToArticlePayload({
            ...remRest,
            sourceDocId: matchesSource ? undefined : rem.sourceDocId,
            ...(matchesQuietanza
              ? {
                  quietanzaDocId: undefined,
                  quietanzaFileKey: undefined,
                  quietanzaFileName: undefined,
                  quietanzaFileMime: undefined,
                  quietanzaFileSize: undefined,
                }
              : {}),
          })
        );
      }
    }

    if (targetDoc) {
      const { id: _docId, ...docRest } = targetDoc;
      const artRef = parseArticleDocumentRef(targetDoc.referenceCode);
      const shouldClearLinked = targetDoc.linkedReminderId === reminderId;
      const shouldClearRef = artRef?.articleId === reminderId;
      if (shouldClearLinked || shouldClearRef) {
        await handleUpdateArticle(
          docId,
          homeDocumentToArticlePayload({
            ...docRest,
            linkedReminderId: shouldClearLinked ? undefined : targetDoc.linkedReminderId,
            referenceCode: shouldClearRef ? undefined : targetDoc.referenceCode,
          })
        );
      }
    }
  }

  async function handleDeleteArticle(id: string) {
    if (!user || !/^[a-zA-Z0-9_-]+$/.test(id)) return;
    const spesaArticle = spesaArticles.find((entry) => entry.id === id);
    if (spesaArticle || id.startsWith('spesa_')) {
      if (!canEditSpesa || !spesaOwnerUid) return;
      const spesaPath = `users/${spesaOwnerUid}/homeArticles/${id}`;
      const deletedName = spesaArticle?.name || 'Prodotto';
      try {
        setSimulatedOpDetailHint(spesaPath, {
          title: deletedName,
          actionLabel: 'Eliminazione articolo spesa',
        });
        await liveDeleteDoc(doc(db, spesaPath));
        setSpesaArticles((prev) => {
          const next = prev.filter((a) => a.id !== id);
          writeCachedSpesaArticles(next);
          return next;
        });
        void notifySpesaPeers({
          id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          deviceId: spesaDeviceId,
          actorName: spesaActorName,
          action: 'deleted',
          items: [deletedName],
          at: Date.now(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, spesaPath);
        throw error;
      }
      return;
    }
    if (!dataOwnerUid) return;
    const path = `users/${dataOwnerUid}/homeArticles/${id}`;
    const article = homeArticles.find((entry) => entry.id === id);
    const articleTitle = article?.name || id;
    const isRegularArt = Boolean(article && !article.room.startsWith('__') && !id.startsWith('car_'));
    if (article) {
      const payslipEntry = isWorkPayslipArticle(article) ? articleToWorkPayslip(article) : null;
      const payslipSourceDoc = payslipEntry?.sourceDocId
        ? homeDocuments.find((d) => d.id === payslipEntry.sourceDocId)
        : undefined;
      setSimulatedOpDetailHint(path, {
        title: articleTitle,
        actionLabel: 'Eliminazione',
        ...(isRegularArt
          ? {
              groupKey: `article:${id}`,
              groupSection: 'Archivio',
              groupTitle: articleTitle,
            }
          : payslipSourceDoc
            ? {
                groupKey: `doc:${payslipSourceDoc.id}`,
                groupSection: 'Lavoro & Documenti',
                groupTitle: resolveDocumentDisplayFileName(
                  payslipSourceDoc.title,
                  payslipSourceDoc.fileName,
                  payslipSourceDoc.id
                ),
              }
            : {}),
      });
    }
    const linkedDocs = homeDocuments.filter(
      (d) => parseArticleDocumentRef(d.referenceCode)?.articleId === id
    );
    try {
      await deleteDoc(doc(db, path));
      const keysToDelete: string[] = [];
      const fileNamesToDelete: string[] = [];
      if (article?.manualFileKey) {
        keysToDelete.push(article.manualFileKey);
        if (article.manualFileName) fileNamesToDelete.push(article.manualFileName);
      }
      for (const linked of linkedDocs) {
        if (/^[a-zA-Z0-9_-]+$/.test(linked.id)) {
          const linkedPath = `users/${dataOwnerUid}/homeArticles/${linked.id}`;
          setSimulatedOpDetailHint(linkedPath, {
            title: resolveDocumentDisplayFileName(linked.title, linked.fileName, linked.id),
            actionLabel: 'Allegato rimosso',
            groupKey: `article:${id}`,
            groupSection: 'Archivio',
            groupTitle: articleTitle,
          });
          await deleteDoc(doc(db, linkedPath));
        }
        if (linked.attachmentKey) {
          keysToDelete.push(linked.attachmentKey);
          if (linked.fileName || linked.title) {
            fileNamesToDelete.push(
              resolveDocumentDisplayFileName(linked.fileName, linked.title, linked.id)
            );
          }
        }
      }
      if (keysToDelete.length > 0) {
        await deleteVaultFiles(keysToDelete, dataOwnerUid, {
          ...(isRegularArt
            ? {
                groupKey: `article:${id}`,
                groupSection: 'Archivio',
                groupTitle: articleTitle,
              }
            : {}),
          actionLabel: 'File allegati rimossi',
          displayTitle:
            fileNamesToDelete.length === 1
              ? fileNamesToDelete[0]
              : `${fileNamesToDelete.length || keysToDelete.length} file allegati`,
        });
      }
      const deletedIds = new Set([id, ...linkedDocs.map((d) => d.id)]);
      latestHomeArticlesRef.current = latestHomeArticlesRef.current.filter(
        (a) => !deletedIds.has(a.id)
      );
      if (isFirestoreWritesDisabled() || isFirestoreQuotaExceededActive()) {
        setHomeArticles((prev) => prev.filter((a) => !deletedIds.has(a.id)));
      }

      // Cross-module cleanup when deleting a reminder or a car log
      if (article?.room === SYSTEM_ROOM_REMINDERS) {
        const remDocs = homeDocuments.filter(
          (d) => d.linkedReminderId === id && !linkedDocs.some((ld) => ld.id === d.id)
        );
        for (const rDoc of remDocs) {
          const isPlaceholderScheduleDoc =
            rDoc.id.startsWith('doc_rem_') &&
            !rDoc.fileName &&
            !rDoc.fileSize &&
            !rDoc.cloudUrl &&
            !rDoc.notes?.includes('Caricato');
          if (isPlaceholderScheduleDoc) {
            await handleDeleteLinkedDocument(rDoc.id);
          } else {
            const { id: rDocId, ...rDocRest } = rDoc;
            await handleUpdateArticle(
              rDocId,
              homeDocumentToArticlePayload({ ...rDocRest, linkedReminderId: undefined })
            );
          }
        }
      } else if (
        article?.room === SYSTEM_ROOM_CAR &&
        id !== CAR_PROFILE_ID &&
        id !== CAR_POLICY_ID
      ) {
        const logLinkedRems = latestHomeArticlesRef.current
          .filter((a) => a.room === SYSTEM_ROOM_REMINDERS && a.id !== REMINDERS_CONFIG_DOC_ID)
          .map(articleToReminder)
          .filter((r): r is HomeReminderRecord => Boolean(r && r.sourceCarLogId === id));
        for (const rem of logLinkedRems) {
          const { id: remId, ...remRest } = rem;
          await handleUpdateArticle(
            remId,
            reminderToArticlePayload({ ...remRest, sourceCarLogId: undefined })
          );
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
      throw error;
    }
  }

  function handleExportFullBackup() {
    const payload = {
      exportedAt: new Date().toISOString(),
      projectId: FIREBASE_PROJECT_ID,
      homeConfig: effectiveHomeConfig,
      settings: appSettings,
      readings,
      climateLogs,
      vmcDays,
      electricityBills,
      waterBills,
      tariBills,
      gsePayments,
      researches: productResearches,
      documents: homeDocuments,
      carProfile,
      carPolicy,
      carLogs,
      reminders,
      vintedSales,
      pasticci,
      recipes,
      workProfiles,
      workPayslips,
      groceries: groceryProducts,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    triggerBlobDownload(blob, `my-home-backup-${getLocalTodayIso()}.json`);
  }

  const canRenderInstantSpesaShell =
    !authReady && activeNav === 'spesa' && spesaArticles.length > 0;
  const canRenderInstantHomeShell = !authReady && activeNav === 'home';

  useEffect(() => {
    applyThemeToDocument(
      appSettings.theme,
      appSettings.accentPalette,
      appSettings.darkBgColor,
      appSettings.lightBgColor
    );
  }, [
    appSettings.theme,
    appSettings.accentPalette,
    appSettings.darkBgColor,
    appSettings.lightBgColor,
  ]);

  useEffect(() => {
    return installGlobalMobileKeyboardScroll();
  }, []);

  if (!authReady && !canRenderInstantSpesaShell && !canRenderInstantHomeShell) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--surface-canvas)]">
        <div className="text-xs text-stone-600 dark:text-stone-400">
          Caricamento sistema domotico...
        </div>
      </div>
    );
  }

  const sidebarPinned = appSettings.sidebarAlwaysExpanded;

  return (
    <div
      data-mobile-locked-shell={
        activeNav === 'home' ||
        activeNav === 'spesa' ||
        activeNav === 'ricette' ||
        activeNav === 'promemoria' ||
        activeNav === 'panoramica' ||
        activeNav === 'consumi' ||
        activeNav === 'domotica' ||
        activeNav === 'mappa' ||
        activeNav === 'bollette' ||
        activeNav === 'documenti' ||
        activeNav === 'lavoro' ||
        activeNav === 'macchina' ||
        activeNav === 'ricerche' ||
        activeNav === 'vinted' ||
        activeNav === 'pasticci' ||
        activeNav === 'valigia' ||
        activeNav === 'info' ||
        activeNav === 'impostazioni'
          ? 'true'
          : undefined
      }
      className={`min-h-screen flex bg-[var(--surface-canvas)] text-slate-900 dark:text-slate-100 transition-colors duration-150 ${
        activeNav === 'home' ||
        activeNav === 'spesa' ||
        activeNav === 'ricette' ||
        activeNav === 'promemoria' ||
        activeNav === 'panoramica' ||
        activeNav === 'consumi' ||
        activeNav === 'domotica' ||
        activeNav === 'mappa' ||
        activeNav === 'bollette' ||
        activeNav === 'documenti' ||
        activeNav === 'lavoro' ||
        activeNav === 'macchina' ||
        activeNav === 'ricerche' ||
        activeNav === 'vinted' ||
        activeNav === 'pasticci' ||
        activeNav === 'valigia' ||
        activeNav === 'info' ||
        activeNav === 'impostazioni'
          ? 'max-md:fixed max-md:inset-0 max-md:min-h-0 max-md:overflow-hidden'
          : ''
      }`}
    >
      {/* Desktop Sidebar */}
      <aside
        className={`group hidden md:flex md:flex-col md:fixed md:inset-y-0 left-0 z-[60] backdrop-blur-sm border-r transition-all duration-200 overflow-hidden bg-[color-mix(in_srgb,var(--surface-canvas)_92%,#ffffff_8%)] dark:bg-[color-mix(in_srgb,var(--surface-canvas)_94%,#ffffff_6%)] border-slate-200/80 dark:border-white/[0.08] ${
          sidebarPinned
            ? 'md:w-60'
            : 'md:w-14 hover:md:w-60 hover:shadow-2xl hover:shadow-slate-900/15 dark:hover:shadow-black/60'
        }`}
      >
        <div className="h-14 px-3.5 flex items-center border-b border-stone-200/85 dark:border-white/[0.08]">
          <button
            type="button"
            onClick={() => navigateToSection('home')}
            className="inline-flex items-center gap-3 text-slate-900 dark:text-slate-100 font-bold tracking-tight text-base whitespace-nowrap"
          >
            <Home className="w-5 h-5 text-brand-600 dark:text-brand-400 shrink-0" />
            <span
              className={`transition-opacity duration-150 ${
                sidebarPinned ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
              }`}
            >
              my-home
            </span>
          </button>
        </div>

        <nav className="flex-1 p-2 space-y-0.5 overflow-y-auto overflow-x-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {[SIDEBAR_DAILY_ITEMS, SIDEBAR_HOME_ITEMS].map((group, groupIdx) => (
            <div
              key={`desktop-nav-grp-${groupIdx}`}
              className={
                groupIdx > 0
                  ? 'pt-1.5 mt-1.5 border-t border-stone-200/80 dark:border-white/[0.08] space-y-0.5'
                  : 'space-y-0.5'
              }
            >
              {group.map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.id;
                const badgeCount = item.id === 'promemoria' ? dueRemindersToday.length : 0;
                const showWaAlert = item.id === 'promemoria' && hasWhatsappBotAlert;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.label}
                    onClick={() => navigateToSection(item.id)}
                    className={`w-full flex items-center gap-3 px-2.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap overflow-hidden ${
                      active
                        ? 'bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                    }`}
                  >
                    <span className="relative shrink-0">
                      <Icon className="w-4 h-4" />
                      {(badgeCount > 0 || showWaAlert) && !sidebarPinned && (
                        <span
                          className={`absolute -top-1 -right-1 w-2 h-2 rounded-full ring-2 ring-[var(--surface-canvas)] group-hover:hidden ${
                            showWaAlert ? 'bg-rose-500' : 'bg-amber-500'
                          }`}
                        />
                      )}
                    </span>
                    <span
                      className={`min-w-0 flex-1 flex items-center justify-between gap-2 truncate transition-opacity duration-150 ${
                        sidebarPinned ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      <span className="truncate">{item.label}</span>
                      {(badgeCount > 0 || showWaAlert) && (
                        <span
                          className={`text-[10px] font-mono font-semibold tabular-nums ${
                            active
                              ? 'text-white/90 dark:text-slate-950/90'
                              : showWaAlert
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {showWaAlert && badgeCount === 0 ? 'WA!' : badgeCount}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}

          <div className="pt-1.5 mt-1.5 border-t border-stone-200/80 dark:border-white/[0.08] space-y-0.5">
            <button
              type="button"
              title="Altre sezioni"
              aria-expanded={sidebarMoreOpen}
              onClick={() => setSidebarMoreOpen((prev) => !prev)}
              className={`w-full flex items-center gap-3 px-2.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap overflow-hidden ${
                SIDEBAR_MORE_IDS.has(activeNav) && !sidebarMoreOpen
                  ? 'bg-brand-500/12 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`}
            >
              <LayoutGrid className="w-4 h-4 shrink-0" />
              <span
                className={`min-w-0 flex-1 flex items-center justify-between gap-2 truncate transition-opacity duration-150 ${
                  sidebarPinned ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                }`}
              >
                <span className="truncate">Altre sezioni ({SIDEBAR_MORE_ITEMS.length})</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                    sidebarMoreOpen ? 'rotate-180' : ''
                  }`}
                />
              </span>
            </button>

            {sidebarMoreOpen && (
              <div className="space-y-0.5 pt-0.5">
                {SIDEBAR_MORE_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeNav === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={item.label}
                      onClick={() => navigateToSection(item.id)}
                      className={`w-full flex items-center gap-3 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap overflow-hidden ${
                        active
                          ? 'bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950 shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span
                        className={`min-w-0 flex-1 text-left truncate transition-opacity duration-150 ${
                          sidebarPinned ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                        }`}
                      >
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        <div className="px-2 py-2 border-t border-stone-200/80 dark:border-white/[0.08]">
          <div
            className={`grid gap-1.5 ${
              sidebarPinned ? 'grid-cols-2' : 'grid-cols-1 group-hover:grid-cols-2'
            }`}
          >
            <button
              type="button"
              title="Info Utili"
              onClick={() => navigateToSection('info')}
              className={`${
                sidebarPinned ? 'flex' : 'hidden group-hover:flex'
              } items-center justify-center gap-1.5 px-2 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                activeNav === 'info'
                  ? 'bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>Info</span>
            </button>
            <button
              type="button"
              title="Impostazioni"
              onClick={() => navigateToSection('impostazioni')}
              className={`flex items-center justify-center gap-1.5 px-2 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                activeNav === 'impostazioni'
                  ? 'bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`}
            >
              <Settings className="w-4 h-4 shrink-0" />
              <span className={sidebarPinned ? 'inline' : 'hidden group-hover:inline'}>
                Impostazioni
              </span>
            </button>
          </div>
        </div>

        <div className="p-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          {user ? (
            <>
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setAvatarModalOpen(true)}
                  aria-label="Imposta foto profilo"
                  title="Imposta foto profilo"
                  className="group/avatar relative w-8 h-8 rounded-full overflow-hidden inline-flex items-center justify-center shrink-0 text-[11px] font-bold tracking-tight bg-brand-600/14 text-brand-700 dark:bg-brand-400/20 dark:text-brand-200 ring-1 ring-brand-500/20 dark:ring-brand-400/30 hover:ring-brand-500/60 transition-all"
                >
                  {currentUserAvatarUrl ? (
                    <img
                      src={currentUserAvatarUrl}
                      alt={user.displayName || 'Profilo'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{currentUserInitials}</span>
                  )}
                  <span className="absolute inset-0 bg-slate-950/45 text-white flex items-center justify-center opacity-0 group-hover/avatar:opacity-100 transition-opacity">
                    <Camera className="w-3 h-3" />
                  </span>
                </button>
                <div
                  className={`min-w-0 transition-opacity duration-150 ${
                    sidebarPinned ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                    {user.displayName || 'Proprietario'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {user.email}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                aria-label="Esci"
                title="Esci"
                className={`p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-lg transition-all shrink-0 ${
                  sidebarPinned ? 'opacity-100' : 'hidden group-hover:inline-flex'
                }`}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              title="Accedi con Google per modificare"
              className="w-full flex items-center justify-center gap-2 py-2 px-2 text-xs font-medium text-white bg-brand-600 hover:bg-brand-700 dark:text-slate-950 dark:bg-brand-400 dark:hover:bg-brand-300 rounded-lg transition-colors whitespace-nowrap overflow-hidden"
            >
              <span className={`${sidebarPinned ? 'hidden' : 'group-hover:hidden'} font-bold`}>
                G
              </span>
              <span className={sidebarPinned ? 'inline' : 'hidden group-hover:inline'}>
                Accedi con Google
              </span>
            </button>
          )}
        </div>
      </aside>

      <MobileSidebarDrawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        activeNav={activeNav}
        onSelectNav={navigateToSection}
        dailyItems={SIDEBAR_DAILY_ITEMS}
        homeItems={SIDEBAR_HOME_ITEMS}
        moreItems={SIDEBAR_MORE_ITEMS}
        dueRemindersCount={dueRemindersToday.length}
        hasWhatsappBotAlert={hasWhatsappBotAlert}
        user={user}
        avatarUrl={currentUserAvatarUrl}
        onEditAvatar={() => setAvatarModalOpen(true)}
        onSignIn={handleSignIn}
        onSignOut={() => {
          void handleSignOut();
        }}
      />

      {/* Main Content */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-200 ${
          sidebarPinned ? 'md:pl-60' : 'md:pl-14'
        } ${
          activeNav === 'home' ||
          activeNav === 'spesa' ||
          activeNav === 'ricette' ||
          activeNav === 'promemoria' ||
          activeNav === 'panoramica' ||
          activeNav === 'mappa' ||
          activeNav === 'documenti' ||
          activeNav === 'lavoro' ||
          activeNav === 'macchina' ||
          activeNav === 'ricerche' ||
          activeNav === 'vinted' ||
          activeNav === 'pasticci' ||
          activeNav === 'valigia' ||
          activeNav === 'info' ||
          activeNav === 'impostazioni'
            ? 'max-md:min-h-0 max-md:h-full max-md:overflow-hidden'
            : ''
        }`}
      >
        <header className="shrink-0 min-h-[calc(4.25rem+env(safe-area-inset-top))] md:min-h-[calc(3.5rem+env(safe-area-inset-top))] pt-[calc(env(safe-area-inset-top)+0.95rem)] pb-2 md:pt-[env(safe-area-inset-top)] md:pb-0 px-3.5 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-30 backdrop-blur-xl transition-colors bg-[color-mix(in_srgb,var(--surface-canvas)_86%,white_14%)] dark:bg-[color-mix(in_srgb,var(--surface-canvas)_86%,transparent)]">
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Apri menu"
              className="md:hidden relative w-11 h-11 -ml-2 inline-flex items-center justify-center rounded-full text-slate-800 dark:text-stone-100 hover:bg-stone-900/[0.06] dark:hover:bg-white/[0.08] active:scale-95 transition-all shrink-0"
            >
              <svg className="w-[21px] h-[21px]" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M3.5 6H16.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                <path d="M3.5 10H13" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                <path d="M3.5 14H15" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
              </svg>
              {(dueRemindersToday.length > 0 || hasWhatsappBotAlert) && (
                <span
                  className={`absolute top-2.5 right-2.5 w-2 h-2 rounded-full ring-2 ring-[var(--surface-canvas)] ${
                    hasWhatsappBotAlert ? 'bg-rose-500' : 'bg-amber-500'
                  }`}
                />
              )}
            </button>

            {activeNav === 'home' && (
              <>
                <span className="md:hidden text-[17px] font-bold tracking-tight text-slate-900 dark:text-stone-50 truncate">
                  my-home
                </span>

                <div className="hidden md:flex items-center gap-2 text-xs min-w-0">
                  <span className="font-medium text-slate-400 dark:text-stone-400 shrink-0">my-home</span>
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <div className="hidden md:block text-xs font-mono tabular-nums text-slate-500 dark:text-stone-400 whitespace-nowrap">
              POD <span className="text-brand-600 dark:text-brand-400">{effectiveHomeConfig.podCode}</span> · 6 kW
            </div>

            <PWAInstallButton variant="compact" />

            {!user && (
              <button
                type="button"
                onClick={handleSignIn}
                className="min-h-[38px] sm:min-h-0 inline-flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 text-xs font-semibold text-slate-900 bg-white hover:bg-slate-100 dark:bg-stone-100 dark:hover:bg-white border border-slate-200 dark:border-transparent rounded-full sm:rounded-lg shadow-xs transition-colors whitespace-nowrap"
              >
                <svg
                  className="w-3.5 h-3.5 shrink-0"
                  viewBox="0 0 48 48"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
                <span className="sm:hidden">Accedi</span>
                <span className="hidden sm:inline">Accedi con Google</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => navigateToSection('home')}
              aria-label="Pagina Base"
              title="Pagina Base"
              className={`md:hidden w-11 h-11 -mr-2 inline-flex items-center justify-center rounded-full active:scale-95 transition-all shrink-0 ${
                activeNav === 'home'
                  ? 'bg-brand-500/12 dark:bg-brand-400/15 text-brand-600 dark:text-brand-400'
                  : 'text-slate-700 dark:text-stone-200 hover:bg-stone-900/[0.06] dark:hover:bg-white/[0.08]'
              }`}
            >
              <Home className="w-[20px] h-[20px]" strokeWidth={activeNav === 'home' ? 2.25 : 1.95} />
            </button>
          </div>
        </header>

        {(appSettings.firestoreWritesDisabled ||
          simulatedOps.length > 0 ||
          flushState.flushing ||
          flushState.lastResult ||
          showQuotaBanner ||
          (hasWhatsappBotAlert && activeNav !== 'promemoria')) && (
          <div className="sticky top-[calc(4.25rem+env(safe-area-inset-top))] md:top-[calc(3.5rem+env(safe-area-inset-top))] z-30 shrink-0 shadow-xs">
            {hasWhatsappBotAlert && activeNav !== 'promemoria' && (
              <div className="px-4 sm:px-6 py-1.5 sm:py-2 bg-rose-100/95 border-b border-rose-300 dark:border-rose-500/45 text-xs text-rose-950 dark:bg-rose-950/95 backdrop-blur-md dark:text-rose-100 flex items-center justify-between gap-2 sm:gap-3 flex-nowrap transition-colors">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-300 shrink-0" />
                  <span className="truncate">
                    <strong>
                      {reminderNotifyConfig.whatsappBotStatus === 'paused'
                        ? `Bot WhatsApp CallMeBot in pausa (HTTP ${reminderNotifyConfig.whatsappBotLastErrorHttp || 208}):`
                        : 'Avvisi WhatsApp (CallMeBot) in errore:'}
                    </strong>{' '}
                    <span className="hidden md:inline">
                      {reminderNotifyConfig.whatsappBotStatus === 'paused'
                        ? 'invia "resume" al bot e poi verifica in Promemoria.'
                        : reminderNotifyConfig.whatsappBotStatusMessage ||
                          'controlla Canali Avviso in Promemoria.'}
                    </span>
                  </span>
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 whitespace-nowrap">
                  {reminderNotifyConfig.whatsappBotStatus === 'paused' && (
                    <a
                      href={
                        reminderNotifyConfig.whatsappBotResumeUrl ||
                        'https://wa.me/34644992698?text=Resume'
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[36px] md:min-h-0 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md bg-emerald-600 hover:bg-emerald-700 text-white transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-3 h-3" />
                      <span>Invia resume</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => navigateToSection('promemoria')}
                    className="min-h-[36px] md:min-h-0 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md bg-rose-600 hover:bg-rose-700 text-white dark:bg-rose-400 dark:hover:bg-rose-300 dark:text-slate-950 transition-colors whitespace-nowrap"
                  >
                    <span>Apri Promemoria</span>
                  </button>
                </div>
              </div>
            )}

            {appSettings.firestoreWritesDisabled && (
              <div className="px-4 sm:px-6 py-1.5 sm:py-2 bg-amber-100/95 border-b border-amber-300 dark:border-amber-500/45 text-xs text-amber-950 dark:bg-amber-950/95 backdrop-blur-md dark:text-amber-100 flex items-center justify-between gap-2 sm:gap-3 flex-nowrap transition-colors">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <FlaskConical className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300 shrink-0" />
                  <span className="truncate">
                    <strong>Modalità Test Browser attiva:</strong>{' '}
                    <span className="hidden xl:inline">
                      le modifiche restano in coda locale senza consumare quota Firestore.
                    </span>
                    <span className="xl:hidden">
                      le modifiche restano in coda locale (0 quota).
                    </span>
                  </span>
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 whitespace-nowrap">
                  <button
                    type="button"
                    disabled={flushState.flushing}
                    onClick={() => setPendingDbActionModal('reenable')}
                    className="min-h-[36px] md:min-h-0 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-400 dark:hover:bg-emerald-300 dark:text-slate-950 transition-colors whitespace-nowrap disabled:opacity-60"
                  >
                    <Database className="w-3 h-3" />
                    <span>Attiva DB Diretto</span>
                  </button>
                </div>
              </div>
            )}

            {simulatedOps.length > 0 && (
              <div
                onClick={() => setShowSimulatedQueuePanel((prev) => !prev)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    setShowSimulatedQueuePanel((prev) => !prev);
                  }
                }}
                aria-expanded={showSimulatedQueuePanel}
                title={
                  showSimulatedQueuePanel
                    ? 'Clicca per nascondere le operazioni in coda'
                    : 'Clicca per vedere le operazioni in coda'
                }
                className={`px-4 sm:px-6 py-1.5 sm:py-2 bg-sky-100/95 border-b text-xs text-sky-900 dark:bg-sky-950/95 backdrop-blur-md dark:text-sky-100 flex items-center justify-between gap-2 sm:gap-3 flex-nowrap cursor-pointer hover:bg-sky-200/70 dark:hover:bg-sky-900/90 transition-colors ${
                  showSimulatedQueuePanel
                    ? 'border-dashed border-sky-400/90 dark:border-sky-500/55'
                    : 'border-sky-200 dark:border-sky-500/35'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <Clock className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300 shrink-0" />
                  <span className="truncate">
                    {quotaPendingOpsCount > 0 ? (
                      <>
                        <strong>Salvataggi in attesa (quota esaurita):</strong>{' '}
                        {simulatedOps.length}{' '}
                        {simulatedOps.length === 1
                          ? 'operazione salvata in locale — invio automatico su Firestore al ripristino quota (09:00 IT).'
                          : 'operazioni salvate in locale — invio automatico su Firestore al ripristino quota (09:00 IT).'}
                      </>
                    ) : appSettings.firestoreWritesDisabled ? (
                      <>
                        <strong>Operazioni simulate in coda:</strong>{' '}
                        {simulatedOps.length}{' '}
                        {simulatedOps.length === 1
                          ? 'operazione salvata in locale (0 quota consumata'
                          : 'operazioni salvate in locale (0 quota consumata'}
                        {writeStats.writesSavedCount > 0
                          ? ` · ${writeStats.writesSavedCount} scritture risparmiate`
                          : ''}
                        ).
                      </>
                    ) : (
                      <>
                        <strong>Operazioni simulate in attesa:</strong>{' '}
                        {simulatedOps.length}{' '}
                        {simulatedOps.length === 1
                          ? 'operazione salvata in locale non è ancora su Firestore.'
                          : 'operazioni salvate in locale non sono ancora su Firestore.'}
                      </>
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowSimulatedQueuePanel((prev) => !prev);
                    }}
                    className="min-h-[36px] md:min-h-0 inline-flex items-center px-2.5 py-1 text-[11px] font-semibold rounded-md border border-sky-300 dark:border-sky-400/50 bg-white/85 hover:bg-white text-sky-800 dark:bg-sky-900/60 dark:hover:bg-sky-900 dark:text-sky-100 transition-colors whitespace-nowrap"
                  >
                    {showSimulatedQueuePanel ? (
                      <>
                        <span className="sm:hidden">Nascondi</span>
                        <span className="hidden sm:inline">Nascondi coda</span>
                      </>
                    ) : (
                      <>
                        <span className="sm:hidden">Vedi ({simulatedOps.length})</span>
                        <span className="hidden sm:inline">Vedi operazioni ({simulatedOps.length})</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={flushState.flushing || !canFlushSimulatedOps}
                    onClick={(e) => {
                      e.stopPropagation();
                      void flushSimulatedFirestoreOps();
                    }}
                    className="min-h-[36px] md:min-h-0 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-400 dark:hover:bg-emerald-300 dark:text-slate-950 transition-colors whitespace-nowrap disabled:opacity-50"
                  >
                    <CloudUpload className="w-3 h-3" />
                    <span>
                      {quotaPendingOpsCount > 0
                        ? 'Riprova invio ora'
                        : appSettings.firestoreWritesDisabled
                          ? `Salva (${simulatedOps.length})`
                          : 'Invia ora su Firestore'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {showSimulatedQueuePanel && simulatedOps.length > 0 && (
              <div className="px-4 sm:px-6 py-3.5 backdrop-blur-md border-b-2 space-y-2.5 shadow-[0_14px_30px_-8px_rgba(15,23,42,0.28)] dark:shadow-[0_18px_36px_-8px_rgba(0,0,0,0.8)] bg-sky-50/98 dark:bg-[#081a2b]/95 border-b-sky-400 dark:border-b-sky-500/70">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold flex items-center gap-2 text-sky-950 dark:text-sky-100">
                    <Database className="w-3.5 h-3.5 shrink-0 text-sky-600 dark:text-sky-300" />
                    <span>
                      Operazioni simulate salvate in locale ({simulatedOps.length})
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={flushState.flushing}
                      onClick={() => clearSimulatedFirestoreOps()}
                      className="min-h-[38px] md:min-h-0 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors disabled:opacity-50 bg-white/90 hover:bg-white border-sky-300 text-sky-950 dark:bg-sky-950/70 dark:hover:bg-sky-900/80 dark:border-sky-500/40 dark:text-sky-100"
                    >
                      <Trash2 className="w-3 h-3 text-rose-500" />
                      <span>Svuota coda</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSimulatedQueuePanel(false)}
                      className="min-h-[38px] md:min-h-0 px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors text-sky-800 hover:bg-sky-200/70 hover:text-sky-950 dark:text-sky-200 dark:hover:bg-sky-900/60 dark:hover:text-sky-50"
                    >
                      Chiudi
                    </button>
                  </div>
                </div>
                <div className="rounded-xl border p-1 shadow-inner bg-white/95 dark:bg-slate-950/90 border-sky-300/90 dark:border-sky-500/35">
                  <SimulatedOpsQueueList
                    ops={simulatedOps}
                    context={simulatedQueueContext}
                    flushing={flushState.flushing}
                    maxHeightClass="max-h-[45vh] sm:max-h-64"
                  />
                </div>
              </div>
            )}

            {(flushState.flushing || flushState.lastResult) && (
              <div
                className={`px-4 sm:px-6 py-2 border-b text-xs backdrop-blur-md flex flex-wrap items-center justify-between gap-2 ${
                  flushState.flushing
                    ? 'bg-sky-50/95 border-sky-200 text-sky-900 dark:bg-sky-950/90 dark:border-sky-500/35 dark:text-sky-100'
                    : flushState.lastResult?.failed
                      ? 'bg-amber-50/95 border-amber-200 text-amber-950 dark:bg-amber-950/90 dark:border-amber-500/35 dark:text-amber-100'
                      : 'bg-emerald-50/95 border-emerald-200 text-emerald-950 dark:bg-emerald-950/90 dark:border-emerald-500/35 dark:text-emerald-100'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {flushState.flushing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>
                    {flushState.flushing
                      ? 'Sincronizzazione in blocco su Firestore delle operazioni simulate in locale in corso...'
                      : flushState.lastResult?.failed
                        ? `Sincronizzate ${flushState.lastResult.flushed} su ${flushState.lastResult.total} operazioni su Firestore. ${flushState.lastResult.errorMessage || ''}`
                        : `Sincronizzazione completata: ${flushState.lastResult?.flushed || 0} ${(flushState.lastResult?.flushed || 0) === 1 ? 'operazione salvata' : 'operazioni salvate'} su Firestore${
                            flushState.lastResult?.batchCommits
                              ? ` (${flushState.lastResult.docWrites || 0} scritture in ${flushState.lastResult.batchCommits} ${flushState.lastResult.batchCommits === 1 ? 'unico blocco batch' : 'blocchi batch'})`
                              : ''
                          }.`}
                  </span>
                </div>
                {!flushState.flushing && flushState.lastResult && (
                  <button
                    type="button"
                    onClick={() => dismissSimulatedFlushResult()}
                    className="min-h-[36px] sm:min-h-0 px-2 text-xs font-semibold opacity-75 hover:opacity-100"
                  >
                    Chiudi
                  </button>
                )}
              </div>
            )}

            {showQuotaBanner && (
              <div
                role="alert"
                className="px-4 sm:px-6 py-2.5 bg-amber-50/95 border-b border-amber-300 text-amber-950 dark:bg-amber-950/95 backdrop-blur-sm dark:border-amber-500/50 text-xs dark:text-amber-100 flex flex-wrap items-center justify-between gap-2.5 shadow-md"
              >
                <div className="flex items-start sm:items-center gap-2 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
                  <span className="leading-relaxed">
                    <strong className="font-semibold text-amber-900 dark:text-amber-200">
                      Quota gratuita giornaliera Firestore esaurita:
                    </strong>{' '}
                    le nuove modifiche e i nuovi file vengono salvati automaticamente in locale e inviati su Firestore al reset (ore 09:00 ora italiana / 00:00 Pacifico). I documenti già in cache restano sempre visibili e scaricabili.{' '}
                    <a
                      href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/firestore/databases/${FIRESTORE_DATABASE_ID}/data?openUpgradeDialog=true`}
                      target="_blank"
                      rel="noreferrer"
                      className="underline text-amber-700 hover:text-amber-900 dark:text-amber-300 dark:hover:text-amber-100 font-medium"
                    >
                      Apri Quota Reale su Firebase Console
                    </a>
                    {' · '}
                    <a
                      href="https://firebase.google.com/pricing#cloud-firestore"
                      target="_blank"
                      rel="noreferrer"
                      className="underline text-amber-700 hover:text-amber-900 dark:text-amber-300 dark:hover:text-amber-100 font-medium"
                    >
                      Limiti Enterprise Spark
                    </a>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setQuotaBannerDismissed(true);
                    persistDismissedBannerFlag(QUOTA_BANNER_DISMISSED_KEY);
                  }}
                  className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center text-amber-700 hover:text-amber-950 dark:text-amber-200/80 dark:hover:text-amber-100 p-1 rounded shrink-0"
                  aria-label="Chiudi avviso quota Firestore"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {authError && (
          <div className="px-4 sm:px-5 py-2 bg-rose-50 border-b border-rose-200 text-rose-800 dark:bg-rose-500/10 dark:border-rose-500/30 text-xs dark:text-rose-200 flex items-center justify-between gap-2">
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError(null)}
              className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center text-rose-600 hover:text-rose-900 dark:text-rose-300/80 dark:hover:text-rose-100 p-0.5 shrink-0"
              aria-label="Chiudi errore autenticazione"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {gmailNotice && (
          <div
            className={`px-4 sm:px-5 py-2 border-b text-xs flex items-center justify-between gap-2 ${
              gmailNotice.tone === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-500/10 dark:border-emerald-500/30 dark:text-emerald-200'
                : gmailNotice.tone === 'warn'
                  ? 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-500/10 dark:border-amber-500/30 dark:text-amber-200'
                  : 'bg-sky-50 border-sky-200 text-sky-900 dark:bg-sky-500/10 dark:border-sky-500/30 dark:text-sky-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{gmailNotice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setGmailNotice(null)}
              className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 p-0.5 shrink-0"
              aria-label="Chiudi avviso"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {showFallbackBanner && (
          <div className="px-4 sm:px-5 py-2 bg-amber-50 border-b border-amber-200 text-amber-900 dark:bg-amber-500/10 dark:border-amber-500/30 text-xs dark:text-amber-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <WifiOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />
              <span>{firestoreFallbackNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setFallbackBannerDismissed(true);
                persistDismissedBannerFlag(FALLBACK_BANNER_DISMISSED_KEY);
                setFirestoreFallbackNotice(null);
              }}
              className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center text-amber-700 hover:text-amber-950 dark:text-amber-200/80 dark:hover:text-amber-100 p-1 rounded shrink-0"
              aria-label="Chiudi avviso connessione Firestore"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {user && canEdit && !readingsLoading && homeArticlesLoaded && !migrationCompleted && !migrationDismissed && (
          <div className="px-5 py-2.5 bg-sky-50 border-b border-sky-200 text-sky-900 dark:bg-sky-500/10 dark:border-sky-500/30 text-xs dark:text-sky-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2 min-w-0">
              <Database className="w-4 h-4 text-sky-600 dark:text-sky-300 shrink-0 mt-0.5 sm:mt-0" />
              <div>
                <span className="font-semibold text-sky-800 dark:text-sky-200">
                  Nuovo DB unificato attivo (gen-lang-client-0721850501):
                </span>{' '}
                <span>
                  {migrationProgress
                    ? migrationProgress
                    : 'importa con 1 click tutti i dati storici, bollette, spesa, auto, clima e PDF dal vecchio database (spiritual-bearing-sq7xb).'}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleRunLegacyMigration()}
                disabled={migratingDb}
                className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold bg-sky-600 hover:bg-sky-700 text-white dark:bg-sky-500 dark:hover:bg-sky-400 dark:text-slate-950 rounded-md transition-colors disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${migratingDb ? 'animate-spin' : ''}`} />
                <span>
                  {migratingDb ? 'Migrazione in corso...' : 'Migra dati e PDF dal vecchio DB'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMigrationDismissed(true)}
                disabled={migratingDb}
                className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center p-1 text-sky-700/70 hover:text-sky-900 dark:text-sky-200/70 dark:hover:text-sky-100"
                aria-label="Nascondi banner migrazione"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {pendingTrashMessages.length > 0 && (
          <div className="fixed inset-0 z-[85] bg-slate-950/60 dark:bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 safe-sheet-backdrop">
            <div className="bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-700 rounded-t-3xl sm:rounded-2xl max-w-lg w-full max-h-[min(92dvh,100%)] flex flex-col p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-4 shadow-2xl overflow-hidden">
              <div className="sm:hidden w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto -mt-1 shrink-0" />
              <div className="flex items-start justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-rose-100 border border-rose-200 text-rose-700 dark:bg-rose-500/15 dark:border-rose-500/30 flex items-center justify-center dark:text-rose-300 shrink-0">
                    <Trash2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Spostare {pendingTrashMessages.length}{' '}
                      {pendingTrashMessages.length === 1 ? 'email' : 'email'} nel Cestino di Gmail?
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      I dati estratti sono già stati salvati su Firebase Firestore.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleKeepMessagesInInbox}
                  disabled={trashingEmails}
                  className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 -mr-2 sm:mr-0 inline-flex items-center justify-center p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-xl sm:rounded shrink-0"
                  aria-label="Annulla"
                >
                  <X className="w-5 h-5 sm:w-4 sm:h-4" />
                </button>
              </div>

              <div className="flex-1 min-h-0 max-h-52 overflow-y-auto space-y-2 pr-1">
                {pendingTrashMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className="bg-slate-50 border border-slate-200 dark:bg-slate-950/70 dark:border-slate-800 rounded-lg p-2.5 text-xs space-y-0.5"
                  >
                    <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                      {msg.subject}
                    </div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-300">
                      {msg.summary}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">{msg.from}</div>
                  </div>
                ))}
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-1 shrink-0">
                <button
                  type="button"
                  onClick={handleKeepMessagesInInbox}
                  disabled={trashingEmails}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 dark:text-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl sm:rounded-lg transition-colors"
                >
                  Mantieni in INBOX
                </button>
                <button
                  type="button"
                  onClick={handleConfirmTrashMessages}
                  disabled={trashingEmails}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 sm:py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-xl sm:rounded-lg transition-colors disabled:opacity-60"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    {trashingEmails
                      ? 'Spostamento...'
                      : `Sposta nel Cestino (${pendingTrashMessages.length})`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        <main
          className={`flex-1 min-w-0 overflow-x-hidden max-w-[1800px] w-full mx-auto ${
            activeNav === 'home' ||
            activeNav === 'spesa' ||
            activeNav === 'ricette' ||
            activeNav === 'promemoria' ||
            activeNav === 'panoramica' ||
            activeNav === 'consumi' ||
            activeNav === 'domotica' ||
            activeNav === 'mappa' ||
            activeNav === 'bollette' ||
            activeNav === 'documenti' ||
            activeNav === 'lavoro' ||
            activeNav === 'macchina' ||
            activeNav === 'ricerche' ||
            activeNav === 'vinted' ||
            activeNav === 'pasticci' ||
            activeNav === 'valigia' ||
            activeNav === 'info' ||
            activeNav === 'impostazioni'
              ? 'max-md:min-h-0 max-md:overflow-y-auto max-md:overscroll-contain'
              : ''
          } ${
            appSettings.compactDensity ? 'px-2.5 sm:px-4 py-3' : 'px-3 sm:px-5 py-4 sm:py-5'
          } pb-[calc(1rem+var(--mobile-kb-clearance,0px))]`}
        >
          {activeNav === 'home' && (
            <HomeBaseView
              onNavigate={navigateToSection}
              onOpenStartPageSettings={() => {
                setSettingsFocusRequest({ section: 'start_page', nonce: Date.now() });
                navigateToSection('impostazioni');
              }}
              groceryToBuyCount={
                (cloudShoppingListState?.ids?.length || 0) +
                (cloudShoppingListState?.quickItems?.length || 0)
              }
              dueRemindersCount={dueRemindersToday.length}
              startSection={appSettings.defaultStartSection}
            />
          )}

          {activeNav === 'panoramica' && (
            <OverviewView
              config={effectiveHomeConfig}
              readings={readings}
              selectedYear={selectedYear}
              onSelectYear={setSelectedYear}
              availableYears={AVAILABLE_YEARS}
              loading={readingsLoading}
              onNavigate={navigateToSection}
            />
          )}

          {activeNav === 'consumi' && (
            <EnergyDatabaseView
              readings={readings}
              climateLogs={effectiveClimateLogs}
              vmcDaysMap={vmcDaysMap}
              climateAutopilot={climateAutopilot}
              homeConfig={effectiveHomeConfig}
              selectedYear={selectedYear}
              onSelectYear={setSelectedYear}
              availableYears={AVAILABLE_YEARS}
              loading={readingsLoading}
              readOnly={!canEdit}
              isGmailConnected={Boolean(gmailToken)}
              onSignIn={handleSignIn}
              onConnectGmail={handleManualGmailSync}
              onActivateAutopilot={handleActivateClimateAutopilot}
              onTurnOffAutopilot={handleTurnOffClimateAutopilot}
              onAddClimateLog={handleAddClimateLog}
              onUpdateClimateLog={handleUpdateClimateLog}
              onDeleteClimateLog={handleDeleteClimateLog}
              onToggleVmcDays={handleToggleVmcDays}
              onNavigate={navigateToSection}
            />
          )}

          {activeNav === 'domotica' && (
            <DomoticsView
              config={effectiveHomeConfig}
              readings={readings}
              climateLogs={effectiveClimateLogs}
              vmcDaysMap={vmcDaysMap}
              climateAutopilot={climateAutopilot}
              readOnly={!canEdit}
              onSignIn={handleSignIn}
              onUpdateConfig={handleUpdateConfig}
              onActivateAutopilot={handleActivateClimateAutopilot}
              onTurnOffAutopilot={handleTurnOffClimateAutopilot}
              onAddClimateLog={handleAddClimateLog}
              onUpdateClimateLog={handleUpdateClimateLog}
              onDeleteClimateLog={handleDeleteClimateLog}
            />
          )}

          {mappaMounted && (
            <div
              className={activeNav === 'mappa' ? 'contents' : 'hidden'}
              aria-hidden={activeNav !== 'mappa'}
            >
              <MappaView
                isActive={activeNav === 'mappa'}
                articles={effectiveMappaArticles}
                articlesLoaded={effectiveMappaArticlesLoaded}
                researches={productResearches}
                readOnly={!canEdit}
                onSaveConfig={handleSaveMappaConfig}
                focusFurnitureRequest={mapFocusFurnitureRequest}
                onConsumeFocusFurniture={() => setMapFocusFurnitureRequest(null)}
                onOpenProductResearch={(researchId) => {
                  setResearchesFocusRequest({ researchId, nonce: Date.now() });
                  navigateToSection('ricerche', { skipScrollTop: true });
                }}
              />
            </div>
          )}

          {activeNav === 'bollette' && (
            <BillsView
              readings={readings}
              electricityBills={electricityBills}
              waterBills={waterBills}
              tariBills={tariBills}
              gsePayments={gsePayments}
              ownerUid={dataOwnerUid}
              readOnly={!canEdit}
              isGmailConnected={Boolean(gmailToken)}
              onSignIn={handleSignIn}
              onConnectGmail={handleManualGmailSync}
              onAddElectricityBill={handleAddElectricityBill}
              onDeleteElectricityBill={handleDeleteElectricityBill}
              onClearAllBills={handleClearAllBills}
              onAddWaterBill={handleAddWaterBill}
              onUpdateWaterBill={handleUpdateWaterBill}
              onDeleteWaterBill={handleDeleteWaterBill}
              onAddTariBill={handleAddTariBill}
              onUpdateTariBill={handleUpdateTariBill}
              onToggleTariPaid={handleToggleTariPaid}
              onDeleteTariBill={handleDeleteTariBill}
              onAddGsePayment={handleAddGsePayment}
              onDeleteGsePayment={handleDeleteGsePayment}
              onUpdateGsePayment={handleUpdateGsePayment}
            />
          )}

          {activeNav === 'ricerche' && (
            <ResearchesView
              researches={productResearches}
              researchDocuments={researchDocuments}
              readOnly={!canEdit}
              onSignIn={handleSignIn}
              linkedFurnitureByResearchId={linkedFurnitureByResearchId}
              onOpenFurnitureOnMap={(furnitureId) => {
                setMapFocusFurnitureRequest({ furnitureId, nonce: Date.now() });
                navigateToSection('mappa');
              }}
              focusResearchRequest={researchesFocusRequest}
              onConsumeFocusResearch={() => setResearchesFocusRequest(null)}
              onAddResearch={handleAddProductResearch}
              onUpdateResearch={handleUpdateProductResearch}
              onDeleteResearch={handleDeleteProductResearch}
              onUploadResearchDocument={handleUploadResearchDocument}
              onAddResearchDocumentLink={handleAddResearchDocumentLink}
              onUpdateResearchDocumentType={handleUpdateResearchDocumentType}
              onUpdateResearchDocument={handleUpdateDocument}
              onRenameResearchDocument={handleRenameLinkedDocumentTitle}
              onDeleteResearchDocument={handleDeleteLinkedDocument}
            />
          )}

          {activeNav === 'documenti' && (
            <DocumentsView
              documents={homeDocuments}
              reminders={reminders}
              carProfile={carProfile}
              recurringConfig={recurringDocsConfig}
              electricityBills={electricityBills}
              waterBills={waterBills}
              tariBills={tariBills}
              gsePayments={gsePayments}
              researches={productResearches}
              carPlate={carProfile.plate}
              ownerUid={dataOwnerUid}
              ownerEmail={user?.email || null}
              readOnly={!canEdit}
              isGmailConnected={Boolean(gmailToken)}
              onSignIn={handleSignIn}
              onConnectGmail={handleManualGmailSync}
              onOpenCar={() => navigateToSection('macchina')}
              onOpenResearches={() => navigateToSection('ricerche')}
              onOpenBills={() => navigateToSection('bollette')}
              onOpenReminders={(reminderId) => {
                if (reminderId) {
                  setRemindersFocusRequest({ reminderId, nonce: Date.now() });
                  navigateToSection('promemoria', { skipScrollTop: true });
                } else {
                  setRemindersFocusRequest(null);
                  navigateToSection('promemoria');
                }
              }}
              onAddDocument={handleAddDocument}
              onUpdateDocument={handleUpdateDocument}
              onDeleteDocument={handleDeleteLinkedDocument}
              onSaveRecurringConfig={handleSaveRecurringDocsConfig}
              onSaveVaultE2eeConfig={handleSaveVaultE2eeConfig}
              onUploadLinkedDocument={async (docItem, file, options) => {
                await handleUploadLinkedDocument(docItem, file, options);
              }}
              onAddElectricityBill={handleAddElectricityBill}
              onAddWaterBill={handleAddWaterBill}
              onUpdateWaterBill={handleUpdateWaterBill}
              onAddTariBill={handleAddTariBill}
              onDeleteElectricityBill={handleDeleteElectricityBill}
              onDeleteWaterBill={handleDeleteWaterBill}
              onDeleteTariBill={handleDeleteTariBill}
              onDeleteGsePayment={handleDeleteGsePayment}
            />
          )}

          {activeNav === 'macchina' && (
            <CarView
              profile={carProfile}
              insurancePolicy={carPolicy}
              logs={carLogs}
              carDocuments={carDocuments}
              carReminders={carReminders}
              batteryReminderCapacity={batteryReminderCapacity}
              readOnly={!canEdit}
              onSignIn={handleSignIn}
              onSaveProfile={handleSaveCarProfile}
              onSaveInsurancePolicy={handleSaveCarPolicy}
              onUploadCarDocument={async (docItem, file, options) => {
                await handleUploadLinkedDocument(docItem, file, options);
              }}
              onDeleteCarDocument={handleDeleteLinkedDocument}
              onAddLog={handleAddCarLog}
              onUpdateLog={handleUpdateCarLog}
              onDeleteLog={handleDeleteArticle}
              onOpenReminders={() => navigateToSection('promemoria')}
              onOpenDocuments={() => navigateToSection('documenti')}
            />
          )}

          {activeNav === 'promemoria' && (
            <RemindersView
              reminders={reminders}
              notifyConfig={reminderNotifyConfig}
              carProfile={effectiveCarProfileForReminders}
              carDocuments={carDocuments}
              allDocuments={homeDocuments}
              todayIso={todayIso}
              ownerUid={dataOwnerUid}
              focusRequest={remindersFocusRequest}
              onConsumeFocusRequest={() => setRemindersFocusRequest(null)}
              readOnly={!canEdit}
              isGmailConnected={Boolean(gmailToken)}
              sendingEmail={sendingReminderEmail}
              onSignIn={handleSignIn}
              onOpenCar={() => navigateToSection('macchina')}
              onOpenDocuments={() => navigateToSection('documenti')}
              onAddReminder={handleAddReminder}
              onUpdateReminder={handleUpdateReminder}
              onDeleteReminder={handleDeleteArticle}
              onUploadLinkedDocument={handleUploadLinkedDocument}
              onUnlinkLinkedDocument={handleUnlinkLinkedDocument}
              onDeleteLinkedDocument={handleDeleteLinkedDocument}
              onToggleLinkedDocumentPinned={handleToggleLinkedDocumentPinned}
              onRenameLinkedDocument={handleRenameLinkedDocumentTitle}
              onSaveNotifyConfig={handleSaveReminderNotifyConfig}
              onSendDailyDigestEmail={(items) => handleSendReminderDigestEmail(items, false)}
              onMarkNotifiedToday={handleMarkRemindersNotifiedToday}
            />
          )}

          {activeNav === 'vinted' && (
            <VintedView
              sales={vintedSales}
              readOnly={!canEdit}
              onSignIn={handleSignIn}
              onAddSale={handleAddVintedSale}
              onBatchAddSales={(items) => handleBatchAddVintedSales(items)}
              onUpdateSale={handleUpdateVintedSale}
              onDeleteSale={handleDeleteArticle}
            />
          )}

          {activeNav === 'pasticci' && (
            <PasticciView
              entries={pasticci}
              ownerUid={dataOwnerUid}
              readOnly={!canEdit}
              onSignIn={handleSignIn}
              onAddEntry={handleAddPasticcio}
              onUpdateEntry={handleUpdatePasticcio}
              onDeleteEntry={handleDeletePasticcio}
            />
          )}

          {activeNav === 'valigia' && (
            <ValigiaView
              items={valigiaItems}
              readOnly={!canEdit}
              onSignIn={handleSignIn}
              onSaveItems={handleSaveValigiaItems}
            />
          )}

          {activeNav === 'lavoro' && (
            <WorkCareerView
              profiles={workProfiles}
              profileLocks={workProfileLocks}
              payslips={workPayslips}
              cedolinoDocuments={cedolinoDocuments}
              officialCareerDocuments={officialCareerDocuments}
              ownerUid={dataOwnerUid}
              userEmail={user?.email || null}
              readOnly={!canEdit}
              onSignIn={handleSignIn}
              onSaveProfile={handleSaveWorkProfile}
              onUpsertPayslip={handleUpsertWorkPayslip}
              healthPolicies={workHealthPolicies}
              healthClaims={workHealthClaims}
              onSaveHealthPolicy={handleSaveWorkHealthPolicy}
              onUpsertHealthClaim={handleUpsertWorkHealthClaim}
              welfareConfigs={workWelfareConfigs}
              welfareEntries={workWelfareEntries}
              onSaveWelfareConfig={handleSaveWorkWelfareConfig}
              onUpsertWelfareEntry={handleUpsertWorkWelfareEntry}
              onDeleteWelfareEntry={handleDeleteWorkWelfareEntry}
              onDeleteEntry={handleDeleteArticle}
              onDeleteSourceDocument={handleDeleteLinkedDocument}
              onSaveVaultE2eeConfig={handleSaveVaultE2eeConfig}
              onUploadOfficialCareerDocument={handleUploadOfficialCareerDocFromWork}
              onOpenDocuments={() => navigateToSection('documenti')}
            />
          )}

          {activeNav === 'spesa' && (
            <GroceryView
              products={groceryProducts}
              catalogLoaded={spesaArticlesLoaded}
              serverSynced={spesaServerSynced}
              cloudShoppingListState={cloudShoppingListState}
              readOnly={!authReady ? !cachedSpesaEditorHint : !canEditSpesa}
              isHouseOwner={isPrimaryOwner}
              userEmail={user?.email || null}
              spesaDeviceId={spesaDeviceId}
              spesaActorName={spesaActorName}
              onChangeActorName={handleChangeSpesaActorName}
              pushSubscriptions={spesaPushSubscriptions}
              partnerEmails={spesaPartnerEmails}
              onEnablePush={handleEnableSpesaPush}
              onSendTestPush={handleSendTestSpesaPush}
              onSavePartnerEmails={handleSaveSpesaPartnerEmails}
              onSignIn={handleSignIn}
              onAddProduct={handleAddGroceryProduct}
              onUpdateProduct={handleUpdateGroceryProduct}
              onDeleteProduct={handleDeleteArticle}
              onSyncShoppingList={
                authReady && canEditSpesa ? handleSyncGroceryShoppingList : undefined
              }
              onShoppingListActivity={handleSpesaLocalActivity}
              userSpesaPrefs={userSpesaPrefs}
              onSaveUserSpesaPrefs={
                authReady && canEditSpesa && user?.email ? handleSaveUserSpesaPrefs : undefined
              }
              mealVoucherValueEur={latestMealVoucherInfo.unitEur}
              mealVoucherSourceLabel={latestMealVoucherInfo.sourceLabel}
              meatFishState={meatFishState}
              onSyncMeatFish={
                authReady && canEditSpesa ? handleSyncGroceryMeatFish : undefined
              }
            />
          )}

          {activeNav === 'ricette' && (
            <RecipesView
              recipes={recipes}
              ownerUid={dataOwnerUid}
              userEmail={user?.email || null}
              readOnly={!canEdit}
              onSignIn={handleSignIn}
              onAddRecipe={handleAddRecipe}
              onUpdateRecipe={handleUpdateRecipe}
              onDeleteRecipe={handleDeleteArticle}
            />
          )}

          {activeNav === 'info' && <InfoGuideView />}

          {activeNav === 'impostazioni' && (
            <SettingsView
              homeConfig={effectiveHomeConfig}
              autoPlantMeta={{
                latestBill: autoPlantParams.latestBill,
                podFromPdf: Boolean(
                  detectedBillPod &&
                    autoPlantParams.latestBill &&
                    detectedBillPod.invoiceNumber === autoPlantParams.latestBill.invoiceNumber
                ),
                tariffFromBill: autoPlantParams.tariffEurPerKwh !== null,
                variableRateEurPerKwh: autoPlantParams.variableRateEurPerKwh,
              }}
              readOnly={!canEdit}
              userEmail={user?.email || null}
              isGmailConnected={Boolean(gmailToken)}
              gmailSyncing={gmailSyncing}
              onConnectOrSyncGmail={handleManualGmailSync}
              onExportBackup={handleExportFullBackup}
              onRequestEnableFirestoreWrites={() => setPendingDbActionModal('reenable')}
              onRequestFlushFirestoreOps={() => void flushSimulatedFirestoreOps()}
              queueContext={simulatedQueueContext}
              telemetryArticles={telemetryArticles}
              countsSummary={{
                readings: readings.length,
                climateLogs: climateLogs.length,
                electricityBills: electricityBills.length,
                waterBills: waterBills.length,
                tariBills: tariBills.length,
                gsePayments: gsePayments.length,
                researches: productResearches.length,
                documents: homeDocuments.length,
                carLogs: carLogs.length,
                groceries: groceryProducts.length,
                reminders: reminders.length,
                vintedSales: vintedSales.length,
                workPayslips: workPayslips.length,
              }}
              focusRequest={settingsFocusRequest}
            />
          )}
        </main>
      </div>

      {pendingDbActionModal && (
        <div
          className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center p-0 sm:p-4 safe-sheet-backdrop bg-slate-950/60 backdrop-blur-xs"
          onClick={() => {
            if (!flushState.flushing) setPendingDbActionModal(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="db-confirm-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[min(92dvh,100%)] flex flex-col rounded-t-3xl sm:rounded-2xl border-t sm:border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
          >
            <div className="sm:hidden pt-2.5 pb-0.5 flex justify-center shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>
            <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <CloudUpload className="w-4 h-4" />
                </div>
                <h3
                  id="db-confirm-modal-title"
                  className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate"
                >
                  Conferma riattivazione scritture DB
                </h3>
              </div>
              <button
                type="button"
                disabled={flushState.flushing}
                onClick={() => setPendingDbActionModal(null)}
                aria-label="Chiudi finestra"
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 -mr-2 sm:mr-0 inline-flex items-center justify-center p-1 rounded-xl sm:rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <X className="w-5 h-5 sm:w-4 sm:h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4 space-y-3 text-xs text-slate-700 dark:text-slate-300">
              {simulatedOps.length > 0 ? (
                <>
                  <p className="leading-relaxed">
                    Riattivando le scritture su Firestore, tutte le operazioni simulate in coda verranno salvate automaticamente in{' '}
                    <strong className="text-slate-900 dark:text-slate-100">
                      {simulatedBatchPlan.batchCommitsCount <= 1
                        ? 'un unico blocco batch'
                        : `${simulatedBatchPlan.batchCommitsCount} blocchi batch`}
                    </strong>
                    {simulatedBatchPlan.docWritesCount > 0 && (
                      <>
                        {' '}
                        ({simulatedBatchPlan.docWritesCount}{' '}
                        {simulatedBatchPlan.docWritesCount === 1
                          ? 'scrittura documento ottimizzata'
                          : 'scritture documento ottimizzate'}
                        {simulatedBatchPlan.vaultUploadOps.length +
                          simulatedBatchPlan.vaultDeleteOps.length >
                        0
                          ? ` + ${
                              simulatedBatchPlan.vaultUploadOps.length +
                              simulatedBatchPlan.vaultDeleteOps.length
                            } allegati Vault`
                          : ''}
                        ).
                      </>
                    )}
                  </p>

                  {!canFlushSimulatedOps && (
                    <div className="px-3 py-2 rounded-lg border border-amber-200 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-[11px] font-medium">
                      Devi accedere con il tuo account Google autorizzato per poter scrivere le operazioni in coda su Firestore.
                    </div>
                  )}

                  <SimulatedOpsQueueList
                    ops={simulatedOps}
                    context={simulatedQueueContext}
                    flushing={flushState.flushing}
                    readOnlyActions
                    maxHeightClass="max-h-56"
                  />
                </>
              ) : (
                <p className="leading-relaxed">
                  Nessuna operazione simulata in coda. Confermi di voler riattivare le scritture dirette su Firestore? D’ora in poi ogni modifica verrà salvata subito sul database cloud.
                </p>
              )}
            </div>

            <div className="px-4 sm:px-5 py-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-3.5 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 shrink-0">
              <button
                type="button"
                disabled={flushState.flushing}
                onClick={() => setPendingDbActionModal(null)}
                className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-3.5 py-2 sm:py-1.5 text-xs font-medium rounded-xl sm:rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={
                  flushState.flushing ||
                  (simulatedOps.length > 0 && !canFlushSimulatedOps)
                }
                onClick={() => {
                  setPendingDbActionModal(null);
                  updateAppSettings({ firestoreWritesDisabled: false });
                }}
                className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 sm:py-1.5 text-xs font-semibold rounded-xl sm:rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-400 dark:hover:bg-emerald-300 dark:text-slate-950 transition-colors disabled:opacity-50"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                <span>
                  {simulatedOps.length > 0
                    ? `Conferma e salva tutto (${simulatedOps.length})`
                    : 'Conferma e riattiva DB'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
      {pendingIosDownload && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Salva file su iPhone"
          className="fixed inset-x-0 bottom-0 z-[110] p-3 pb-[max(1rem,env(safe-area-inset-bottom))] flex justify-center pointer-events-none"
        >
          <div className="pointer-events-auto w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  File pronto per il salvataggio
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {pendingIosDownload.fileName}
                </p>
              </div>
              <button
                type="button"
                aria-label="Chiudi"
                onClick={() => setPendingIosDownload(null)}
                className="w-10 h-10 -mr-2 -mt-2 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-full shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                const target = pendingIosDownload;
                setPendingIosDownload(null);
                if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
                  void navigator
                    .share({
                      files: [target.file],
                      title: target.fileName,
                    })
                    .catch(() => {});
                }
              }}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 text-sm font-bold text-white bg-brand-600 hover:bg-brand-700 dark:text-slate-950 dark:bg-brand-400 rounded-xl active:scale-[0.99] transition-transform"
            >
              <Download className="w-4 h-4" />
              <span>Salva su File / Condividi</span>
            </button>
          </div>
        </div>
      )}
      <UserAvatarModal
        open={avatarModalOpen}
        onClose={() => setAvatarModalOpen(false)}
        userName={user?.displayName || 'Proprietario'}
        userEmail={user?.email || null}
        userInitials={currentUserInitials}
        currentAvatarUrl={currentUserAvatarUrl}
        readOnly={!canEdit}
        onSaveAvatar={handleSaveUserAvatar}
        onRemoveAvatar={handleRemoveUserAvatar}
      />
      <OfflineIndicator />
    </div>
  );
}
