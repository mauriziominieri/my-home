import { HomeArticleRecord, HomeDocumentCategory, HomeDocumentRecord } from '../types/home';
import { SYSTEM_ROOM_DOCUMENTS } from './documentVault';
import { parseItalianDateMs, parseItalianDateParts } from './billNaming';

export const RECURRING_DOCS_CONFIG_DOC_ID = 'doc_recurring_config_state';
export const RECURRING_REF_PREFIX = 'REC:';

export type RecurringCadence = 'annuale' | 'mensile' | 'richiesta';

export type BuiltinRecurringTemplateId =
  | 'giacenza_poste'
  | 'isee_inps'
  | 'giacenza_banca'
  | 'cedolino'
  | 'cu_cud'
  | 'modello_730'
  | 'anpr_certificati';

export interface RecurringDocOverride {
  provider?: string;
  portalLabel?: string;
  portalUrl?: string;
  secondaryPortalLabel?: string;
  secondaryPortalUrl?: string;
  stepsText?: string;
  hidden?: boolean;
}

export interface CustomRecurringDocDefinition {
  id: string;
  title: string;
  subtitle?: string;
  cadence: RecurringCadence;
  provider: string;
  category: HomeDocumentCategory;
  portalLabel?: string;
  portalUrl?: string;
  stepsText?: string;
}

export interface RecurringDocumentsConfig {
  overrides: Record<string, RecurringDocOverride>;
  customTypes: CustomRecurringDocDefinition[];
}

export const DEFAULT_RECURRING_DOCS_CONFIG: RecurringDocumentsConfig = {
  overrides: {},
  customTypes: [],
};

export interface RecurringDocumentTemplate {
  id: string;
  title: string;
  shortLabel: string;
  subtitle: string;
  cadence: RecurringCadence;
  recommendedWhen: string;
  defaultProvider: string;
  defaultCategory: HomeDocumentCategory;
  defaultPortalLabel: string;
  defaultPortalUrl: string;
  secondaryPortalLabel?: string;
  secondaryPortalUrl?: string;
  defaultSteps: string[];
  defaultExpiryPolicy?: 'end_of_year' | 'six_months' | 'none';
  isBuiltIn: boolean;
}

export interface ResolvedRecurringTemplate {
  id: string;
  title: string;
  shortLabel: string;
  subtitle: string;
  cadence: RecurringCadence;
  cadenceLabel: string;
  recommendedWhen: string;
  provider: string;
  category: HomeDocumentCategory;
  portalLabel: string;
  portalUrl: string;
  secondaryPortalLabel?: string;
  secondaryPortalUrl?: string;
  steps: string[];
  defaultExpiryPolicy?: 'end_of_year' | 'six_months' | 'none';
  isBuiltIn: boolean;
  isCustomized: boolean;
  hidden: boolean;
}

export interface RecurringTemplateStatusSummary {
  template: ResolvedRecurringTemplate;
  matchedDocs: HomeDocumentRecord[];
  latestDoc: HomeDocumentRecord | null;
  latestYear: number | null;
  latestMonth: number | null;
  state: 'aggiornato' | 'da_produrre' | 'mancante' | 'opzionale';
  statusLabel: string;
}

const ITALIAN_MONTHS = [
  'Gennaio',
  'Febbraio',
  'Marzo',
  'Aprile',
  'Maggio',
  'Giugno',
  'Luglio',
  'Agosto',
  'Settembre',
  'Ottobre',
  'Novembre',
  'Dicembre',
];

const ITALIAN_MONTHS_SHORT = [
  'Gen',
  'Feb',
  'Mar',
  'Apr',
  'Mag',
  'Giu',
  'Lug',
  'Ago',
  'Set',
  'Ott',
  'Nov',
  'Dic',
];

export const BUILTIN_RECURRING_DOC_TEMPLATES: RecurringDocumentTemplate[] = [
  {
    id: 'giacenza_poste',
    title: 'Giacenza Media & Saldo ISEE · Poste',
    shortLabel: 'Giacenza Poste',
    subtitle: 'BancoPosta, Libretti postali e PostePay / Evolution ai fini ISEE',
    cadence: 'annuale',
    recommendedWhen: 'Gennaio – Febbraio',
    defaultProvider: 'Poste Italiane',
    defaultCategory: 'Identità & Fisco',
    defaultPortalLabel: 'Richiedi ISEE su Poste.it',
    defaultPortalUrl:
      'https://www.poste.it/prodotti/rilascio-certificazione-ai-fini-isee.html',
    secondaryPortalLabel: 'Area Personale MyPoste',
    secondaryPortalUrl: 'https://federazione.poste.it/',
    defaultSteps: [
      'Accedi con utente/password o QR code dall’App Poste Italiane',
      'Apri "Richiesta ISEE" → "Richiedi online" (oppure Bacheca / BancoPosta → Documenti)',
      'Scegli l’anno, scarica il PDF e salvalo qui con "Carica PDF"',
    ],
    defaultExpiryPolicy: 'none',
    isBuiltIn: true,
  },
  {
    id: 'isee_inps',
    title: 'Attestazione ISEE (DSU Precompilata)',
    shortLabel: 'ISEE',
    subtitle: 'Dichiarazione Sostitutiva Unica e attestazione valida fino al 31/12',
    cadence: 'annuale',
    recommendedWhen: 'Gennaio – Febbraio',
    defaultProvider: 'INPS',
    defaultCategory: 'Identità & Fisco',
    defaultPortalLabel: 'Apri Servizi INPS (Portale ISEE)',
    defaultPortalUrl: 'https://servizi.inps.it/',
    secondaryPortalLabel: 'Sito INPS',
    secondaryPortalUrl: 'https://www.inps.it/',
    defaultSteps: [
      'Scarica prima le giacenze medie (Poste + banche) per avere i dati pronti',
      'Accedi con SPID o CIE su servizi.inps.it e cerca "Portale unico ISEE"',
      'Apri "Acquisizione DSU precompilata" o "Consultazione attestazione" e salva il PDF',
    ],
    defaultExpiryPolicy: 'end_of_year',
    isBuiltIn: true,
  },
  {
    id: 'giacenza_banca',
    title: 'Giacenza Media Banca / Conti',
    shortLabel: 'Giacenza Banca',
    subtitle: 'Saldo al 31/12 e giacenza media annua di conti correnti e carte',
    cadence: 'annuale',
    recommendedWhen: 'Gennaio – Febbraio',
    defaultProvider: 'Banca / Home Banking',
    defaultCategory: 'Identità & Fisco',
    defaultPortalLabel: 'Apri Home Banking',
    defaultPortalUrl: '',
    defaultSteps: [
      'Imposta da "Personalizza" il link diretto alla tua banca',
      'Entra su Documenti / Estratti conto → Certificazione ISEE / Giacenza media',
      'Scarica il PDF annuale di ogni conto o carta con IBAN e caricalo qui',
    ],
    defaultExpiryPolicy: 'none',
    isBuiltIn: true,
  },
  {
    id: 'cedolino',
    title: 'Cedolini / Buste Paga',
    shortLabel: 'Cedolini',
    subtitle: 'Archivio mensile buste paga dal portale aziendale o NoiPA',
    cadence: 'mensile',
    recommendedWhen: 'Ogni mese',
    defaultProvider: 'Datore di Lavoro',
    defaultCategory: 'Identità & Fisco',
    defaultPortalLabel: 'Apri Portale Cedolini',
    defaultPortalUrl: '',
    secondaryPortalLabel: 'NoiPA (PA)',
    secondaryPortalUrl: 'https://noipa.mef.gov.it/',
    defaultSteps: [
      'Imposta da "Personalizza" il link del tuo portale HR (Zucchetti, TeamSystem, ADP, ecc.)',
      'Vai su Documenti personali → Cedolini / Buste paga e scarica il PDF del mese',
      'Usa "Carica PDF" qui sotto per conservare tutte le mensilità',
    ],
    defaultExpiryPolicy: 'none',
    isBuiltIn: true,
  },
  {
    id: 'cu_cud',
    title: 'Certificazione Unica (CU / ex CUD)',
    shortLabel: 'CU / CUD',
    subtitle: 'Riepilogo annuale redditi e ritenute (lavoro, pensione o INPS)',
    cadence: 'annuale',
    recommendedWhen: 'Entro Marzo',
    defaultProvider: 'Datore di Lavoro / AdE',
    defaultCategory: 'Identità & Fisco',
    defaultPortalLabel: 'Apri Area Riservata AdE',
    defaultPortalUrl: 'https://www.agenziaentrate.gov.it/',
    secondaryPortalLabel: 'Servizi INPS',
    secondaryPortalUrl: 'https://servizi.inps.it/',
    defaultSteps: [
      'Accedi all’Area Riservata Agenzia Entrate con SPID/CIE (o al portale HR / NoiPA)',
      'Apri Cassetto Fiscale → Dichiarazioni fiscali → Certificazione Unica',
      'Scarica il PDF della CU annuale e archivialo qui',
    ],
    defaultExpiryPolicy: 'none',
    isBuiltIn: true,
  },
  {
    id: 'modello_730',
    title: 'Modello 730 / Dichiarazione Redditi',
    shortLabel: 'Modello 730',
    subtitle: 'Dichiarazione inviata e ricevuta telematica Agenzia delle Entrate',
    cadence: 'annuale',
    recommendedWhen: 'Aprile – Settembre',
    defaultProvider: 'Agenzia delle Entrate',
    defaultCategory: 'Identità & Fisco',
    defaultPortalLabel: 'Apri 730 Precompilato',
    defaultPortalUrl: 'https://infoprecompilata.agenziaentrate.gov.it/',
    secondaryPortalLabel: 'Area Riservata AdE',
    secondaryPortalUrl: 'https://www.agenziaentrate.gov.it/',
    defaultSteps: [
      'Accedi con SPID o CIE su infoprecompilata.agenziaentrate.gov.it',
      'Apri la dichiarazione inviata → Stampa modello 730 e Ricevuta PDF',
      'Carica qui sia il modello sia la ricevuta di presentazione',
    ],
    defaultExpiryPolicy: 'none',
    isBuiltIn: true,
  },
  {
    id: 'anpr_certificati',
    title: 'Certificati Anagrafici (ANPR)',
    shortLabel: 'Certificati ANPR',
    subtitle: 'Residenza, stato di famiglia, contestuale (scaricabili gratis online)',
    cadence: 'richiesta',
    recommendedWhen: 'Validità 6 mesi',
    defaultProvider: 'ANPR · Ministero Interno',
    defaultCategory: 'Identità & Fisco',
    defaultPortalLabel: 'Apri Portale ANPR',
    defaultPortalUrl: 'https://www.anpr.interno.it/',
    defaultSteps: [
      'Vai su anpr.interno.it → "Accedi ai servizi" con SPID o CIE',
      'Seleziona "Certificati" (Residenza, Stato di famiglia, Contestuale)',
      'Scarica il PDF esente bollo e salvalo qui',
    ],
    defaultExpiryPolicy: 'six_months',
    isBuiltIn: true,
  },
];

export function formatRecurringCadenceLabel(cadence: RecurringCadence): string {
  if (cadence === 'mensile') return 'Mensile';
  if (cadence === 'annuale') return 'Annuale';
  return 'Su richiesta';
}

export function sanitizePortalHttpUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.toString().slice(0, 500);
  } catch {
    return '';
  }
}

export function buildRecurringDocumentRef(templateId: string): string {
  const cleanId = templateId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return `${RECURRING_REF_PREFIX}${cleanId}`;
}

export function parseRecurringDocumentRef(raw?: string): string | null {
  const s = (raw || '').trim();
  if (!s.toUpperCase().startsWith(RECURRING_REF_PREFIX)) return null;
  const id = s.slice(RECURRING_REF_PREFIX.length).trim();
  return id || null;
}

export function articleToRecurringConfig(
  articles: HomeArticleRecord[]
): RecurringDocumentsConfig {
  const rawDoc = articles.find(
    (a) => a.id === RECURRING_DOCS_CONFIG_DOC_ID && a.room === SYSTEM_ROOM_DOCUMENTS
  );
  const rawJson = rawDoc?.manualExtractText || rawDoc?.specs || '';
  if (!rawJson.trim()) {
    return { overrides: {}, customTypes: [] };
  }
  try {
    const parsed = JSON.parse(rawJson) as Partial<RecurringDocumentsConfig>;
    const overrides: Record<string, RecurringDocOverride> = {};
    if (parsed.overrides && typeof parsed.overrides === 'object') {
      for (const [k, v] of Object.entries(parsed.overrides)) {
        if (!v || typeof v !== 'object') continue;
        const ov = v as RecurringDocOverride;
        overrides[k] = {
          ...(typeof ov.provider === 'string' && ov.provider.trim()
            ? { provider: ov.provider.trim().slice(0, 80) }
            : {}),
          ...(typeof ov.portalLabel === 'string' && ov.portalLabel.trim()
            ? { portalLabel: ov.portalLabel.trim().slice(0, 60) }
            : {}),
          ...(typeof ov.portalUrl === 'string'
            ? { portalUrl: sanitizePortalHttpUrl(ov.portalUrl) }
            : {}),
          ...(typeof ov.secondaryPortalLabel === 'string' && ov.secondaryPortalLabel.trim()
            ? { secondaryPortalLabel: ov.secondaryPortalLabel.trim().slice(0, 60) }
            : {}),
          ...(typeof ov.secondaryPortalUrl === 'string'
            ? { secondaryPortalUrl: sanitizePortalHttpUrl(ov.secondaryPortalUrl) }
            : {}),
          ...(typeof ov.stepsText === 'string'
            ? { stepsText: ov.stepsText.trim().slice(0, 600) }
            : {}),
          ...(typeof ov.hidden === 'boolean' ? { hidden: ov.hidden } : {}),
        };
      }
    }

    const customTypes: CustomRecurringDocDefinition[] = Array.isArray(parsed.customTypes)
      ? parsed.customTypes
          .filter(
            (c): c is CustomRecurringDocDefinition =>
              Boolean(c && typeof c === 'object' && typeof c.id === 'string' && typeof c.title === 'string')
          )
          .slice(0, 24)
          .map((c) => ({
            id: c.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || `custom_${Date.now()}`,
            title: c.title.trim().slice(0, 80),
            subtitle: typeof c.subtitle === 'string' ? c.subtitle.trim().slice(0, 120) : undefined,
            cadence:
              c.cadence === 'mensile' || c.cadence === 'annuale' || c.cadence === 'richiesta'
                ? c.cadence
                : 'annuale',
            provider: (typeof c.provider === 'string' && c.provider.trim()
              ? c.provider.trim()
              : 'Portale Esterno'
            ).slice(0, 80),
            category: c.category || 'Identità & Fisco',
            portalLabel:
              typeof c.portalLabel === 'string' && c.portalLabel.trim()
                ? c.portalLabel.trim().slice(0, 60)
                : undefined,
            portalUrl: sanitizePortalHttpUrl(c.portalUrl),
            stepsText:
              typeof c.stepsText === 'string' ? c.stepsText.trim().slice(0, 600) : undefined,
          }))
      : [];

    return { overrides, customTypes };
  } catch {
    return { overrides: {}, customTypes: [] };
  }
}

export function recurringConfigToArticlePayload(
  config: RecurringDocumentsConfig
): Omit<HomeArticleRecord, 'id'> {
  return {
    name: 'Configurazione Documenti Periodici',
    brand: 'my-home',
    model: 'recurring_docs_v1',
    category: 'altro',
    room: SYSTEM_ROOM_DOCUMENTS,
    familyWarranty: false,
    notes: 'Link rapidi e guide documenti periodici',
    manualExtractText: JSON.stringify({
      overrides: config.overrides || {},
      customTypes: config.customTypes || [],
    }).slice(0, 11_800),
  };
}

function splitStepsText(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(/\r?\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 8);
}

export function resolveRecurringTemplates(
  config: RecurringDocumentsConfig,
  includeHidden = false
): ResolvedRecurringTemplate[] {
  const builtIns: ResolvedRecurringTemplate[] = BUILTIN_RECURRING_DOC_TEMPLATES.map((tpl) => {
    const ov = config.overrides?.[tpl.id];
    const hasCustomSteps = typeof ov?.stepsText === 'string' && ov.stepsText.trim().length > 0;
    const hasCustomUrl = typeof ov?.portalUrl === 'string';
    const portalUrl = hasCustomUrl ? ov!.portalUrl! : tpl.defaultPortalUrl;
    const secondaryPortalUrl =
      typeof ov?.secondaryPortalUrl === 'string'
        ? ov.secondaryPortalUrl
        : tpl.secondaryPortalUrl;
    const isCustomized = Boolean(
      ov &&
        (ov.provider ||
          ov.portalLabel ||
          hasCustomUrl ||
          ov.secondaryPortalLabel ||
          typeof ov.secondaryPortalUrl === 'string' ||
          hasCustomSteps ||
          ov.hidden)
    );

    return {
      id: tpl.id,
      title: tpl.title,
      shortLabel: tpl.shortLabel,
      subtitle: tpl.subtitle,
      cadence: tpl.cadence,
      cadenceLabel: formatRecurringCadenceLabel(tpl.cadence),
      recommendedWhen: tpl.recommendedWhen,
      provider: ov?.provider?.trim() || tpl.defaultProvider,
      category: tpl.defaultCategory,
      portalLabel: ov?.portalLabel?.trim() || tpl.defaultPortalLabel,
      portalUrl,
      secondaryPortalLabel: ov?.secondaryPortalLabel?.trim() || tpl.secondaryPortalLabel,
      secondaryPortalUrl: secondaryPortalUrl || undefined,
      steps: hasCustomSteps ? splitStepsText(ov!.stepsText) : tpl.defaultSteps,
      defaultExpiryPolicy: tpl.defaultExpiryPolicy,
      isBuiltIn: true,
      isCustomized,
      hidden: Boolean(ov?.hidden),
    };
  });

  const customs: ResolvedRecurringTemplate[] = (config.customTypes || []).map((custom) => {
    const ov = config.overrides?.[custom.id];
    const stepsRaw =
      typeof ov?.stepsText === 'string' ? ov.stepsText : custom.stepsText || '';
    const steps = splitStepsText(stepsRaw);
    return {
      id: custom.id,
      title: custom.title,
      shortLabel: custom.title.slice(0, 26),
      subtitle: custom.subtitle || `${custom.provider} · ${formatRecurringCadenceLabel(custom.cadence)}`,
      cadence: custom.cadence,
      cadenceLabel: formatRecurringCadenceLabel(custom.cadence),
      recommendedWhen: formatRecurringCadenceLabel(custom.cadence),
      provider: ov?.provider?.trim() || custom.provider,
      category: custom.category || 'Identità & Fisco',
      portalLabel: ov?.portalLabel?.trim() || custom.portalLabel?.trim() || 'Apri portale',
      portalUrl:
        typeof ov?.portalUrl === 'string' ? ov.portalUrl : custom.portalUrl || '',
      secondaryPortalLabel: ov?.secondaryPortalLabel?.trim() || undefined,
      secondaryPortalUrl: ov?.secondaryPortalUrl || undefined,
      steps:
        steps.length > 0
          ? steps
          : ['Apri il portale collegato, scarica il PDF e salvalo qui con "Carica PDF"'],
      defaultExpiryPolicy: 'none',
      isBuiltIn: false,
      isCustomized: Boolean(ov),
      hidden: Boolean(ov?.hidden),
    };
  });

  const all = [...builtIns, ...customs];
  return includeHidden ? all : all.filter((item) => !item.hidden);
}

export function matchRecurringTemplateIdForDocument(
  doc: HomeDocumentRecord,
  templates: ResolvedRecurringTemplate[]
): string | null {
  const refTemplateId = parseRecurringDocumentRef(doc.referenceCode);
  if (refTemplateId && templates.some((t) => t.id === refTemplateId)) {
    return refTemplateId;
  }

  // Never hijack docs explicitly linked to products or cars
  if (/^(RES|AUTO|ART):/i.test((doc.referenceCode || '').trim())) {
    return null;
  }

  const hay = [doc.title, doc.provider, doc.fileName, doc.notes, doc.cloudUrl]
    .filter(Boolean)
    .join(' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (!hay.trim()) return null;

  const hasTemplate = (id: string) => templates.some((t) => t.id === id);

  // 1. Giacenza media (Poste vs Banca)
  const isGiacenza =
    /giacenza\s*media|saldo\s*al\s*31|patrimonio\s*mobiliare|certificazione\s*(?:ai\s*fini\s*)?isee/.test(
      hay
    );
  const isPoste = /poste\s*italiane|bancoposta|postepay|libretto\s*postale|\bposte\b/.test(hay);
  if (isGiacenza && isPoste && hasTemplate('giacenza_poste')) {
    return 'giacenza_poste';
  }
  if (isGiacenza && hasTemplate('giacenza_banca')) {
    return 'giacenza_banca';
  }

  // 2. ISEE / DSU (not Poste giacenza)
  if ((/\bisee\b/.test(hay) || /\bdsu\b/.test(hay)) && !isGiacenza) {
    if (isPoste && hasTemplate('giacenza_poste')) {
      return 'giacenza_poste';
    }
    if (hasTemplate('isee_inps')) {
      return 'isee_inps';
    }
  }

  // 3. Cedolini / Buste Paga
  if (/cedolin|busta\s*paga|buste\s*paga|noipa|foglio\s*paga/.test(hay) && hasTemplate('cedolino')) {
    return 'cedolino';
  }

  // 4. CU / CUD
  if (
    (/\bcud\b/.test(hay) ||
      /certificazione\s*unica/.test(hay) ||
      /\bcu\s*20\d{2}\b/.test(hay) ||
      /\bmodello\s*cu\b/.test(hay)) &&
    hasTemplate('cu_cud')
  ) {
    return 'cu_cud';
  }

  // 5. Modello 730 / Redditi
  if (
    /\b730\b/.test(hay) ||
    /modello\s*redditi|dichiarazione\s*(?:dei\s*)?redditi|730\s*precompilat/.test(hay)
  ) {
    if (hasTemplate('modello_730')) return 'modello_730';
  }

  // 6. Certificati ANPR
  if (
    (/\banpr\b/.test(hay) ||
      /stato\s*di\s*famiglia|certificato\s*(?:di\s*)?residenza|certificato\s*anagrafic|certificato\s*contestuale/.test(
        hay
      )) &&
    hasTemplate('anpr_certificati')
  ) {
    return 'anpr_certificati';
  }

  // 7. Match custom recurring types by title tokens if unambiguous
  for (const custom of templates) {
    if (custom.isBuiltIn) continue;
    const tokens = custom.title
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((tok) => tok.length >= 4);
    if (tokens.length > 0 && tokens.every((tok) => hay.includes(tok))) {
      return custom.id;
    }
  }

  return null;
}

function extractMonthAndYearFromDoc(doc: HomeDocumentRecord): {
  year: number | null;
  month: number | null;
  sortMs: number;
} {
  const dateParts = parseItalianDateParts(doc.issueDate);
  const issueMs = parseItalianDateMs(doc.issueDate);
  let year: number | null = dateParts?.year ?? null;
  let month: number | null = dateParts?.month ?? null;

  const text = `${doc.title} ${doc.fileName || ''} ${doc.notes || ''}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (!year) {
    const ym = text.match(/\b(20[1-9]\d)\b/);
    if (ym) year = Number(ym[1]);
  }

  if (!month) {
    for (let i = 0; i < ITALIAN_MONTHS.length; i++) {
      const full = ITALIAN_MONTHS[i].toLowerCase();
      const short = ITALIAN_MONTHS_SHORT[i].toLowerCase();
      if (new RegExp(`\\b${full}\\b`).test(text) || new RegExp(`\\b${short}\\b`).test(text)) {
        month = i + 1;
        break;
      }
    }
  }

  const fallbackMs =
    issueMs ?? (year ? new Date(year, month ? month - 1 : 0, 1).getTime() : 0);

  return { year, month, sortMs: fallbackMs };
}

export function buildRecurringStatusSummaries(
  templates: ResolvedRecurringTemplate[],
  documents: HomeDocumentRecord[],
  now = new Date()
): RecurringTemplateStatusSummary[] {
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const currentYmIndex = currentYear * 12 + currentMonth;

  const docsByTemplate = new Map<string, HomeDocumentRecord[]>();
  for (const tpl of templates) {
    docsByTemplate.set(tpl.id, []);
  }

  for (const doc of documents) {
    const matchedId = matchRecurringTemplateIdForDocument(doc, templates);
    if (matchedId) {
      docsByTemplate.get(matchedId)?.push(doc);
    }
  }

  return templates.map((template) => {
    const list = [...(docsByTemplate.get(template.id) || [])].sort((a, b) => {
      const ma = extractMonthAndYearFromDoc(a).sortMs;
      const mb = extractMonthAndYearFromDoc(b).sortMs;
      if (ma !== mb) return mb - ma;
      return a.title.localeCompare(b.title, 'it');
    });

    const latestDoc = list[0] || null;
    if (!latestDoc) {
      return {
        template,
        matchedDocs: [],
        latestDoc: null,
        latestYear: null,
        latestMonth: null,
        state: template.cadence === 'richiesta' ? 'opzionale' : 'mancante',
        statusLabel: template.cadence === 'richiesta' ? 'Su richiesta' : 'Nessun file salvato',
      };
    }

    const { year: latestYear, month: latestMonth } = extractMonthAndYearFromDoc(latestDoc);

    if (template.cadence === 'mensile') {
      const docYmIndex =
        latestYear && latestMonth ? latestYear * 12 + latestMonth : null;
      const monthTag =
        latestYear && latestMonth
          ? `${ITALIAN_MONTHS_SHORT[latestMonth - 1]} ${latestYear}`
          : latestDoc.issueDate || (latestYear ? String(latestYear) : 'salvato');
      if (docYmIndex !== null && currentYmIndex - docYmIndex <= 1) {
        return {
          template,
          matchedDocs: list,
          latestDoc,
          latestYear,
          latestMonth,
          state: 'aggiornato',
          statusLabel: `Aggiornato · ${monthTag}`,
        };
      }
      return {
        template,
        matchedDocs: list,
        latestDoc,
        latestYear,
        latestMonth,
        state: 'da_produrre',
        statusLabel: `Ultimo: ${monthTag} · Da aggiornare`,
      };
    }

    if (template.cadence === 'annuale') {
      if (latestYear && latestYear >= currentYear) {
        return {
          template,
          matchedDocs: list,
          latestDoc,
          latestYear,
          latestMonth,
          state: 'aggiornato',
          statusLabel: `Aggiornato · ${latestYear}`,
        };
      }
      return {
        template,
        matchedDocs: list,
        latestDoc,
        latestYear,
        latestMonth,
        state: 'da_produrre',
        statusLabel: latestYear
          ? `Ultimo ${latestYear} · Manca ${currentYear}`
          : `Da rinnovare ${currentYear}`,
      };
    }

    // Su richiesta
    return {
      template,
      matchedDocs: list,
      latestDoc,
      latestYear,
      latestMonth,
      state: 'opzionale',
      statusLabel: `Ultimo · ${latestDoc.issueDate || latestYear || 'salvato'}`,
    };
  });
}

function formatItalianDateSlash(dt: Date): string {
  const d = String(dt.getDate()).padStart(2, '0');
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}/${dt.getFullYear()}`;
}

export function buildUploadPrefillForRecurringTemplate(
  template: ResolvedRecurringTemplate,
  now = new Date()
): {
  title: string;
  category: HomeDocumentCategory;
  provider: string;
  issueDate: string;
  expiryDate: string;
  referenceCode: string;
  notes: string;
  pinned: boolean;
} {
  const year = now.getFullYear();
  const monthName = ITALIAN_MONTHS[now.getMonth()];
  const todayIt = formatItalianDateSlash(now);

  let title = `${template.shortLabel} ${year}`;
  if (template.id === 'giacenza_poste') {
    title = `Giacenza Media Poste ${year}`;
  } else if (template.id === 'isee_inps') {
    title = `Attestazione ISEE ${year}`;
  } else if (template.id === 'giacenza_banca') {
    title = `Giacenza Media ${template.provider !== 'Banca / Home Banking' ? template.provider : 'Banca'} ${year}`;
  } else if (template.id === 'cedolino') {
    title = `Cedolino ${monthName} ${year}`;
  } else if (template.id === 'cu_cud') {
    title = `Certificazione Unica (CU) ${year}`;
  } else if (template.id === 'modello_730') {
    title = `Modello 730 / Redditi ${year}`;
  } else if (template.id === 'anpr_certificati') {
    title = `Certificato Anagrafico ANPR ${year}`;
  } else if (template.cadence === 'mensile') {
    title = `${template.title} · ${monthName} ${year}`;
  } else if (template.cadence === 'annuale') {
    title = `${template.title} ${year}`;
  }

  let expiryDate = '';
  if (template.defaultExpiryPolicy === 'end_of_year') {
    expiryDate = `31/12/${year}`;
  } else if (template.defaultExpiryPolicy === 'six_months') {
    const plus6 = new Date(now.getTime());
    plus6.setMonth(plus6.getMonth() + 6);
    expiryDate = formatItalianDateSlash(plus6);
  }

  return {
    title: title.slice(0, 80),
    category: template.category || 'Identità & Fisco',
    provider: template.provider,
    issueDate: todayIt,
    expiryDate,
    referenceCode: buildRecurringDocumentRef(template.id),
    notes: '',
    pinned: template.id === 'isee_inps',
  };
}
