import { HomeArticleRecord } from '../types/home';

export const SYSTEM_ROOM_VALIGIA = '__valigia__';
export const VALIGIA_DOC_ID = 'valigia_checklist_state';

export type ValigiaCategory =
  | 'documenti'
  | 'abbigliamento'
  | 'mare'
  | 'bagno'
  | 'tech'
  | 'casa'
  | 'tempo_libero'
  | 'altro';

export type ValigiaSeason = 'base' | 'estiva' | 'invernale';
export type ValigiaSuitcaseFilter = 'estiva' | 'invernale' | 'tutte';
export type ValigiaSortKey = 'categoria' | 'titolo' | 'stagione' | 'ordine';

export interface ValigiaItem {
  id: string;
  title: string;
  packed: boolean;
  category: ValigiaCategory;
  season: ValigiaSeason;
  notes?: string;
}

export interface ValigiaCategoryMeta {
  id: ValigiaCategory;
  label: string;
  shortLabel: string;
  badgeClass: string;
}

export const VALIGIA_CATEGORIES: readonly ValigiaCategory[] = [
  'documenti',
  'abbigliamento',
  'mare',
  'bagno',
  'tech',
  'casa',
  'tempo_libero',
  'altro',
] as const;

export const VALIGIA_CATEGORY_META: Record<ValigiaCategory, ValigiaCategoryMeta> = {
  documenti: {
    id: 'documenti',
    label: 'Documenti & Essenziali',
    shortLabel: 'Documenti',
    badgeClass:
      'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-500/30',
  },
  abbigliamento: {
    id: 'abbigliamento',
    label: 'Abbigliamento',
    shortLabel: 'Vestiti',
    badgeClass:
      'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30',
  },
  mare: {
    id: 'mare',
    label: 'Mare & Piscina',
    shortLabel: 'Mare',
    badgeClass:
      'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-500/30',
  },
  bagno: {
    id: 'bagno',
    label: 'Bagno & Salute',
    shortLabel: 'Bagno',
    badgeClass:
      'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30',
  },
  tech: {
    id: 'tech',
    label: 'Tech & Caricatori',
    shortLabel: 'Tech',
    badgeClass:
      'bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-500/30',
  },
  casa: {
    id: 'casa',
    label: 'Casa & Utilità',
    shortLabel: 'Utilità',
    badgeClass:
      'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30',
  },
  tempo_libero: {
    id: 'tempo_libero',
    label: 'Tempo libero',
    shortLabel: 'Svago',
    badgeClass:
      'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30',
  },
  altro: {
    id: 'altro',
    label: 'Altro',
    shortLabel: 'Altro',
    badgeClass:
      'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700',
  },
};

const CATEGORY_ORDER_INDEX: Record<ValigiaCategory, number> = {
  documenti: 0,
  abbigliamento: 1,
  mare: 2,
  bagno: 3,
  tech: 4,
  casa: 5,
  tempo_libero: 6,
  altro: 7,
};

export function compareValigiaCategories(a: ValigiaCategory, b: ValigiaCategory): number {
  return (CATEGORY_ORDER_INDEX[a] ?? 99) - (CATEGORY_ORDER_INDEX[b] ?? 99);
}

export function guessValigiaCategory(title: string): ValigiaCategory {
  const s = (title || '').toLowerCase();
  if (/\b(passaport|portafogli|chiav|carta|soldi|contanti|bigliett|patente|document|regalo|siler|comodino)\b/.test(s)) {
    return 'documenti';
  }
  if (/\b(apple watch|airpods|power bank|caricabatter|computer|laptop|pc|cavo|supporto telefono|telefono|kindle|ipad|tablet|cuffie bluetooth|adattatore)\b/.test(s)) {
    return 'tech';
  }
  if (/\b(costum|mare|spiaggia|piscina|materassin|scogli|maschera mare|crema protett|doposole|ventaglio|ciabatte)\b/.test(s)) {
    return 'mare';
  }
  if (/\b(spazzolin|dentifric|lentin|deodorant|medicin|mascherin|asciugamano|shampoo|sapone|phon|crema|profumo|rasoi|cerott)\b/.test(s)) {
    return 'bagno';
  }
  if (/\b(gioco|mind|carte|enigmistic|libro|rivista|quadern|penn|pallone)\b/.test(s)) {
    return 'tempo_libero';
  }
  if (/\b(bust|ombrell|posat|argentat|umido|tovagli|rotolon|borracc|zainett|borsa|sacchett|forbic|fazzolett|scotch)\b/.test(s)) {
    return 'casa';
  }
  if (/\b(polo|pigiam|pantalon|cannott|canott|camic|giubbin|calzett|tuta|felp|scaldacoll|scarp|magli|mutand|calzin|cintur|occhial|guant|cappell|sciarp|cappott|maglion|vestit|gonna|giacc|boxer)\b/.test(s)) {
    return 'abbigliamento';
  }
  return 'altro';
}

export const VALIGIA_SEASONS: readonly ValigiaSeason[] = ['base', 'estiva', 'invernale'] as const;

export interface ValigiaSeasonMeta {
  id: ValigiaSeason;
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
}

export const VALIGIA_SEASON_META: Record<ValigiaSeason, ValigiaSeasonMeta> = {
  base: {
    id: 'base',
    label: 'Base (sempre)',
    shortLabel: 'Base',
    description: 'Incluso sia in valigia estiva che invernale',
    badgeClass:
      'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200 border-slate-200/90 dark:border-spesa-border-strong',
  },
  estiva: {
    id: 'estiva',
    label: 'Estiva',
    shortLabel: 'Estiva',
    description: 'Mare, piscina e capi leggeri',
    badgeClass:
      'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/35',
  },
  invernale: {
    id: 'invernale',
    label: 'Invernale',
    shortLabel: 'Invernale',
    description: 'Freddo, maglioni e accessori invernali',
    badgeClass:
      'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/35',
  },
};

const SEASON_ORDER_INDEX: Record<ValigiaSeason, number> = {
  base: 0,
  estiva: 1,
  invernale: 2,
};

export function compareValigiaSeasons(a: ValigiaSeason, b: ValigiaSeason): number {
  return (SEASON_ORDER_INDEX[a] ?? 9) - (SEASON_ORDER_INDEX[b] ?? 9);
}

/**
 * Restituisce la stagione predefinita della valigia in base alla data corrente:
 * - Aprile–Settembre (mesi 3..8): 'estiva'
 * - Ottobre–Marzo: 'invernale'
 */
export function getDefaultValigiaSeasonByDate(date: Date = new Date()): 'estiva' | 'invernale' {
  const month = date.getMonth();
  return month >= 3 && month <= 8 ? 'estiva' : 'invernale';
}

export function doesItemBelongToSuitcase(
  item: Pick<ValigiaItem, 'season'>,
  suitcase: ValigiaSuitcaseFilter
): boolean {
  if (suitcase === 'tutte') return true;
  return item.season === 'base' || item.season === suitcase;
}

export function guessValigiaSeason(title: string, category?: ValigiaCategory): ValigiaSeason {
  const s = (title || '').toLowerCase();
  if (
    /\b(occhial|portafogli|chiav|passaport|document|caricabatter|computer|airpods|apple watch|power bank|supporto telefono|spazzolin|dentifric|lentin|deodorant|medicin|asciugamano|pigiama|mutand|calzin|scarpe|pantaloni lunghi|cintur|zainett|borracc|mascherina|ombrell)\b/.test(
      s
    ) &&
    !/\b(mare|scogli|spiaggia|piscina)\b/.test(s)
  ) {
    return 'base';
  }
  if (
    /\b(guant|cappell|sciarp|cappott|maglion|calzetton|felp|scaldacoll|natale|termic|pile|piumin|giaccone|colbacc|berrett|stival|neve|sci)\b/.test(
      s
    )
  ) {
    return 'invernale';
  }
  if (
    category === 'mare' ||
    /\b(costum|mare|spiaggia|piscina|materassin|scogli|maschera mare|crema protett|doposole|ventaglio|ciabatt|pantaloncin|cannott|canott|camicie mzz|mezza manica|polo|infradito|pareo|sandal|bermuda|t-shirt estiv)\b/.test(
      s
    )
  ) {
    return 'estiva';
  }
  return 'base';
}

/**
 * Elenco iniziale precaricato esattamente dal file Valigia fornito dall'utente
 * (42 articoli da mettere + 26 già in valigia = 68 articoli totali),
 * con classificazione automatica Base / Estiva / Invernale.
 */
export const INITIAL_VALIGIA_ITEMS: ValigiaItem[] = [
  // Da mettere [ ]
  { id: 'v01', title: 'Passaporto', packed: false, category: 'documenti', season: 'base' },
  { id: 'v02', title: 'Spazzolino', packed: false, category: 'bagno', season: 'base' },
  { id: 'v03', title: 'Apple Watch', packed: false, category: 'tech', season: 'base' },
  { id: 'v04', title: 'Asciugamano', packed: false, category: 'bagno', season: 'base' },
  { id: 'v05', title: '1 Buste', packed: false, category: 'casa', season: 'base' },
  { id: 'v06', title: '1 polo', packed: false, category: 'abbigliamento', season: 'estiva' },
  { id: 'v07', title: 'Comfort Green lentine', packed: false, category: 'bagno', season: 'base' },
  { id: 'v08', title: 'Liquido lentine', packed: false, category: 'bagno', season: 'base' },
  { id: 'v09', title: 'Asciugamano mare', packed: false, category: 'mare', season: 'estiva' },
  { id: 'v10', title: 'Pigiama', packed: false, category: 'abbigliamento', season: 'base' },
  { id: 'v11', title: '4 Costumi', packed: false, category: 'mare', season: 'estiva' },
  { id: 'v12', title: '1 Busta costumi', packed: false, category: 'mare', season: 'estiva' },
  { id: 'v13', title: '3 pantaloncini', packed: false, category: 'abbigliamento', season: 'estiva' },
  { id: 'v14', title: '1 cannottiere', packed: false, category: 'abbigliamento', season: 'estiva' },
  { id: 'v15', title: '4 camicie lung.', packed: false, category: 'abbigliamento', season: 'base' },
  { id: 'v16', title: '1 Crema protettiva e doposole', packed: false, category: 'mare', season: 'estiva' },
  { id: 'v17', title: 'Ciabatte', packed: false, category: 'mare', season: 'estiva' },
  { id: 'v18', title: 'Materassino', packed: false, category: 'mare', season: 'estiva' },
  { id: 'v19', title: 'Giubbino leggero', packed: false, category: 'abbigliamento', season: 'base' },
  { id: 'v20', title: 'Ombrello', packed: false, category: 'casa', season: 'base' },
  { id: 'v21', title: '1 Calzettoni', packed: false, category: 'abbigliamento', season: 'invernale' },
  { id: 'v22', title: '1 tuta (sopra + sotto)', packed: false, category: 'abbigliamento', season: 'base' },
  { id: 'v23', title: '1 Felpa', packed: false, category: 'abbigliamento', season: 'invernale' },
  { id: 'v24', title: 'Scaldacollo', packed: false, category: 'abbigliamento', season: 'invernale' },
  { id: 'v25', title: 'Scarpe scogli', packed: false, category: 'mare', season: 'estiva' },
  { id: 'v26', title: 'Power bank', packed: false, category: 'tech', season: 'base' },
  { id: 'v27', title: 'Gioco the mind', packed: false, category: 'tempo_libero', season: 'base' },
  { id: 'v28', title: '5 camicie mzz.', packed: false, category: 'abbigliamento', season: 'estiva' },
  { id: 'v29', title: 'Maschera mare', packed: false, category: 'mare', season: 'estiva' },
  { id: 'v30', title: 'Posate', packed: false, category: 'casa', season: 'base' },
  { id: 'v31', title: 'Carta argentata', packed: false, category: 'casa', season: 'base' },
  { id: 'v32', title: 'Cuffie piscina', packed: false, category: 'mare', season: 'estiva' },
  { id: 'v33', title: 'Medicine', packed: false, category: 'bagno', season: 'base' },
  { id: 'v34', title: 'Butta umido', packed: false, category: 'casa', season: 'base' },
  { id: 'v35', title: 'Tovaglia', packed: false, category: 'casa', season: 'base' },
  { id: 'v36', title: 'Ventaglio', packed: false, category: 'mare', season: 'estiva' },
  { id: 'v37', title: 'Rotolone', packed: false, category: 'casa', season: 'base' },
  { id: 'v38', title: 'Carte spiaggia', packed: false, category: 'tempo_libero', season: 'estiva' },
  { id: 'v39', title: 'Settimana enigmistica', packed: false, category: 'tempo_libero', season: 'base' },
  { id: 'v40', title: 'Materassini', packed: false, category: 'mare', season: 'estiva' },
  { id: 'v41', title: 'Pigiama Parigi', packed: false, category: 'abbigliamento', season: 'base' },
  { id: 'v42', title: 'Cappello Natale', packed: false, category: 'abbigliamento', season: 'invernale' },

  // Già in valigia [x]
  { id: 'v43', title: 'Portafoglio (315 contanti + spicci)', packed: true, category: 'documenti', season: 'base' },
  { id: 'v44', title: 'Chiavi', packed: true, category: 'documenti', season: 'base' },
  { id: 'v45', title: 'AirPods', packed: true, category: 'tech', season: 'base' },
  { id: 'v46', title: 'Lentine (x8)', packed: true, category: 'bagno', season: 'base' },
  { id: 'v47', title: 'Deodorante', packed: true, category: 'bagno', season: 'base' },
  { id: 'v48', title: '2 Scarpe', packed: true, category: 'abbigliamento', season: 'base' },
  { id: 'v49', title: '2 maglie', packed: true, category: 'abbigliamento', season: 'base' },
  { id: 'v50', title: '7 Mutande', packed: true, category: 'abbigliamento', season: 'base' },
  { id: 'v51', title: '1 Zainetto', packed: true, category: 'casa', season: 'base' },
  { id: 'v52', title: '8 Calzini', packed: true, category: 'abbigliamento', season: 'base' },
  { id: 'v53', title: '4 pantaloni lunghi', packed: true, category: 'abbigliamento', season: 'base' },
  { id: 'v54', title: '2 Caricabatterie', packed: true, category: 'tech', season: 'base' },
  { id: 'v55', title: '3 cinture', packed: true, category: 'abbigliamento', season: 'base' },
  { id: 'v56', title: '1 Occhiali da sole', packed: true, category: 'abbigliamento', season: 'base' },
  { id: 'v57', title: 'Occhiali da vista', packed: true, category: 'bagno', season: 'base' },
  { id: 'v58', title: '2 Computer e caricabatterie', packed: true, category: 'tech', season: 'base' },
  { id: 'v59', title: 'Borraccia', packed: true, category: 'casa', season: 'base' },
  { id: 'v60', title: 'Mascherina', packed: true, category: 'bagno', season: 'base' },
  { id: 'v61', title: 'Guanti', packed: true, category: 'abbigliamento', season: 'invernale' },
  { id: 'v62', title: '1 Cappello', packed: true, category: 'abbigliamento', season: 'invernale' },
  { id: 'v63', title: 'Sciarpa', packed: true, category: 'abbigliamento', season: 'invernale' },
  { id: 'v64', title: 'Cappotto', packed: true, category: 'abbigliamento', season: 'invernale' },
  { id: 'v65', title: '6 maglioni', packed: true, category: 'abbigliamento', season: 'invernale' },
  { id: 'v66', title: 'Supporto telefono', packed: true, category: 'tech', season: 'base' },
  { id: 'v67', title: 'Siler nel comodino', packed: true, category: 'documenti', season: 'base' },
  { id: 'v68', title: 'Regalo Roberta', packed: true, category: 'documenti', season: 'base' },
];

type CompactSeasonCode = 'b' | 'e' | 'i';

interface CompactValigiaItem {
  i: string;
  t: string;
  p: 0 | 1;
  c: ValigiaCategory;
  s?: CompactSeasonCode;
  n?: string;
}

const VALID_CATEGORIES = new Set<ValigiaCategory>(VALIGIA_CATEGORIES);

function sanitizeCategory(raw: unknown, titleFallback: string): ValigiaCategory {
  if (typeof raw === 'string' && VALID_CATEGORIES.has(raw as ValigiaCategory)) {
    return raw as ValigiaCategory;
  }
  return guessValigiaCategory(titleFallback);
}

function sanitizeSeason(
  raw: unknown,
  titleFallback: string,
  categoryFallback: ValigiaCategory
): ValigiaSeason {
  if (raw === 'b' || raw === 'base') return 'base';
  if (raw === 'e' || raw === 'estiva') return 'estiva';
  if (raw === 'i' || raw === 'invernale') return 'invernale';
  // Check exact match in INITIAL_VALIGIA_ITEMS for seamless upgrade of older saved docs
  const norm = titleFallback.trim().toLowerCase();
  const initialMatch = INITIAL_VALIGIA_ITEMS.find((init) => init.title.trim().toLowerCase() === norm);
  if (initialMatch) return initialMatch.season;
  return guessValigiaSeason(titleFallback, categoryFallback);
}

export function createValigiaItemId(): string {
  return `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function articleToValigiaItems(article?: HomeArticleRecord): ValigiaItem[] {
  if (!article?.manualExtractText) {
    return INITIAL_VALIGIA_ITEMS.map((item) => ({ ...item }));
  }
  try {
    const parsed = JSON.parse(article.manualExtractText) as unknown;
    const rawList = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as { items?: unknown }).items)
        ? (parsed as { items: unknown[] }).items
        : null;
    if (!rawList) {
      return INITIAL_VALIGIA_ITEMS.map((item) => ({ ...item }));
    }
    const items: ValigiaItem[] = [];
    const seen = new Set<string>();
    for (const raw of rawList) {
      if (!raw || typeof raw !== 'object') continue;
      const obj = raw as Partial<CompactValigiaItem & ValigiaItem>;
      const titleRaw = typeof obj.t === 'string' ? obj.t : typeof obj.title === 'string' ? obj.title : '';
      const title = titleRaw.trim().slice(0, 120);
      if (!title) continue;
      let id =
        typeof obj.i === 'string' && obj.i.trim()
          ? obj.i.trim().slice(0, 40)
          : typeof obj.id === 'string' && obj.id.trim()
            ? obj.id.trim().slice(0, 40)
            : createValigiaItemId();
      if (seen.has(id)) {
        id = createValigiaItemId();
      }
      seen.add(id);
      const packed =
        typeof obj.p === 'number'
          ? obj.p === 1
          : typeof obj.packed === 'boolean'
            ? obj.packed
            : false;
      const category = sanitizeCategory(obj.c ?? obj.category, title);
      const season = sanitizeSeason(obj.s ?? obj.season, title, category);
      const notesRaw = typeof obj.n === 'string' ? obj.n : typeof obj.notes === 'string' ? obj.notes : '';
      const notes = notesRaw.trim().slice(0, 200) || undefined;
      items.push(
        notes ? { id, title, packed, category, season, notes } : { id, title, packed, category, season }
      );
    }
    return items;
  } catch {
    return INITIAL_VALIGIA_ITEMS.map((item) => ({ ...item }));
  }
}

export function valigiaItemsToArticlePayload(items: ValigiaItem[]): Omit<HomeArticleRecord, 'id'> {
  const cleanCompact: CompactValigiaItem[] = items
    .map((item) => {
      const title = item.title.trim().slice(0, 120);
      if (!title) return null;
      const category = sanitizeCategory(item.category, title);
      const season = sanitizeSeason(item.season, title, category);
      const notes = item.notes?.trim().slice(0, 200);
      const row: CompactValigiaItem = {
        i: (item.id || createValigiaItemId()).slice(0, 40),
        t: title,
        p: item.packed ? 1 : 0,
        c: category,
      };
      // Omit 'b' (default base) to keep Firestore payload compact and well under 12 KB
      if (season === 'estiva') row.s = 'e';
      else if (season === 'invernale') row.s = 'i';
      if (notes) row.n = notes;
      return row;
    })
    .filter((row): row is CompactValigiaItem => row !== null);

  let serialized = JSON.stringify(cleanCompact);
  while (serialized.length > 12_000 && cleanCompact.length > 0) {
    cleanCompact.pop();
    serialized = JSON.stringify(cleanCompact);
  }

  const total = cleanCompact.length;
  const packedCount = cleanCompact.filter((i) => i.p === 1).length;

  return {
    name: 'Lista Valigia',
    brand: 'Viaggio',
    model: `${packedCount}/${total} pronti`,
    category: 'altro',
    room: SYSTEM_ROOM_VALIGIA,
    familyWarranty: false,
    specs: `PRESI:${packedCount}/${total}|TOT:${total}`.slice(0, 240),
    notes: `${total - packedCount} da mettere in valigia`.slice(0, 240),
    manualExtractText: serialized,
  };
}

export function parseValigiaBulkText(
  raw: string,
  defaultSeason?: ValigiaSeason
): Omit<ValigiaItem, 'id'>[] {
  const lines = (raw || '').split(/\r?\n/);
  const result: Omit<ValigiaItem, 'id'>[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^valigia(\s+(estiva|invernale))?$/i.test(trimmed)) continue;
    const checkboxMatch = trimmed.match(/^[-*]?\s*\[(x|X| )\]\s*(.+)$/);
    if (checkboxMatch) {
      const title = checkboxMatch[2].trim().slice(0, 120);
      if (!title) continue;
      const category = guessValigiaCategory(title);
      const guessedSeason = guessValigiaSeason(title, category);
      result.push({
        title,
        packed: checkboxMatch[1].toLowerCase() === 'x',
        category,
        season: guessedSeason !== 'base' ? guessedSeason : defaultSeason ?? 'base',
      });
      continue;
    }
    const bulletStripped = trimmed.replace(/^[-*•]\s*/, '').trim().slice(0, 120);
    if (!bulletStripped) continue;
    const category = guessValigiaCategory(bulletStripped);
    const guessedSeason = guessValigiaSeason(bulletStripped, category);
    result.push({
      title: bulletStripped,
      packed: false,
      category,
      season: guessedSeason !== 'base' ? guessedSeason : defaultSeason ?? 'base',
    });
  }
  return result;
}

export function formatValigiaChecklistText(
  items: ValigiaItem[],
  suitcase: ValigiaSuitcaseFilter = 'tutte'
): string {
  const scoped = items.filter((item) => doesItemBelongToSuitcase(item, suitcase));
  const pending = scoped.filter((i) => !i.packed);
  const packed = scoped.filter((i) => i.packed);
  const heading =
    suitcase === 'estiva'
      ? 'Valigia Estiva'
      : suitcase === 'invernale'
        ? 'Valigia Invernale'
        : 'Valigia';
  const lines = [heading, ''];
  for (const item of pending) {
    lines.push(`[ ] ${item.title}${item.notes ? ` — ${item.notes}` : ''}`);
  }
  for (const item of packed) {
    lines.push(`[x] ${item.title}${item.notes ? ` — ${item.notes}` : ''}`);
  }
  return lines.join('\n');
}
