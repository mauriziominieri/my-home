import {
  HomeArticleRecord,
  PasticcioAuthor,
  PasticcioCategory,
  PasticcioRecord,
} from '../types/home';

export const SYSTEM_ROOM_PASTICCI = '__pasticci__';
export const PASTICCI_SEED_MARKER_ID = 'pasticci_seed_v1_done';

const LOCAL_DELETED_SEED_STORAGE_KEY = 'myhome_pasticci_deleted_seeds_v1';

export const PASTICCI_CATEGORIES: readonly PasticcioCategory[] = [
  'Cucina & Spesa',
  'Oggetti persi',
  'Viaggi & Trasporti',
  'Scuola & Lavoro',
  'Salute & Impegni',
  'Altro',
] as const;

export const PASTICCI_AUTHORS: readonly PasticcioAuthor[] = [
  'Roberta',
  'Maurizio',
] as const;

export const INITIAL_PASTICCI_SEEDS: readonly PasticcioRecord[] = [
  {
    id: 'pasticcio_seed_01',
    orderIndex: 1,
    title: 'Tagliata con il sale',
    category: 'Cucina & Spesa',
    author: 'Roberta',
  },
  {
    id: 'pasticcio_seed_02',
    orderIndex: 2,
    title: 'Accecata da una mollica di pane',
    category: 'Cucina & Spesa',
    author: 'Roberta',
  },
  {
    id: 'pasticcio_seed_03',
    orderIndex: 3,
    title: 'Dimenticato cellulare',
    notes: 'Recuperato con Claudia utilizzando Maps dalla sala computer.',
    category: 'Oggetti persi',
    author: 'Roberta',
  },
  {
    id: 'pasticcio_seed_04',
    orderIndex: 4,
    title: 'Dimenticato cellulare (chiamata da Daniela mentre uscivo da palestra)',
    category: 'Oggetti persi',
    author: 'Roberta',
  },
  {
    id: 'pasticcio_seed_05',
    orderIndex: 5,
    title: 'Dimenticate cuffie in palestra (ha fatto il giro in bici di notte senza successo)',
    notes: 'P.s. contrattura bonus.',
    category: 'Oggetti persi',
    author: 'Roberta',
    iconic: true,
  },
  {
    id: 'pasticcio_seed_06',
    orderIndex: 6,
    title: 'Dimenticate analisi della tiroide (deve verificare le conseguenze)',
    category: 'Salute & Impegni',
    author: 'Roberta',
  },
  {
    id: 'pasticcio_seed_07',
    orderIndex: 7,
    title: 'Dimenticata di fare lezione (è tornata un’ora prima a casa)',
    category: 'Scuola & Lavoro',
    author: 'Roberta',
  },
  {
    id: 'pasticcio_seed_08',
    orderIndex: 8,
    title: 'Dimenticata di andare a scuola (chiamata alle 8 mentre stava ancora nel letto)',
    category: 'Scuola & Lavoro',
    author: 'Roberta',
    iconic: true,
  },
  {
    id: 'pasticcio_seed_09',
    orderIndex: 9,
    title: 'Andata al supermercato legando la bici con lucchetto… senza chiave',
    category: 'Oggetti persi',
    author: 'Roberta',
    iconic: true,
  },
  {
    id: 'pasticcio_seed_10',
    orderIndex: 10,
    title: 'A Santorini dovevamo tornare con pullman alle 8 e per lei doveva passare alle 8:30 (abbiamo dovuto prendere taxi)',
    category: 'Viaggi & Trasporti',
    author: 'Roberta',
  },
  {
    id: 'pasticcio_seed_11',
    orderIndex: 11,
    title: 'Ha preso il treno che andava a Milano (doveva salire su quello Napoli-Padova di 3 minuti dopo)',
    category: 'Viaggi & Trasporti',
    author: 'Roberta',
    iconic: true,
  },
  {
    id: 'pasticcio_seed_12',
    orderIndex: 12,
    title: 'Ha rotto un piatto mentre lo puliva',
    category: 'Cucina & Spesa',
    author: 'Roberta',
  },
  {
    id: 'pasticcio_seed_13',
    orderIndex: 13,
    title: 'Ha dimenticato la fascia in classe, gliel’hanno rubata',
    category: 'Oggetti persi',
    author: 'Roberta',
  },
  {
    id: 'pasticcio_seed_14',
    orderIndex: 14,
    title: 'Perde il telefono in casa',
    category: 'Oggetti persi',
    author: 'Roberta',
  },
  {
    id: 'pasticcio_seed_15',
    orderIndex: 15,
    title: 'Mi ha fatto caricare i buoni Indra sulla carta ("mi raccomando mettimene tanti che li uso"), 2 minuti dopo ha usato i digitali…',
    notes: 'Quando l’ho informata a casa se ne esce con "uuuuuh".',
    category: 'Cucina & Spesa',
    author: 'Roberta',
    iconic: true,
  },
  {
    id: 'pasticcio_seed_16',
    orderIndex: 16,
    title: 'Ha rotto un uovo mentre lo prendeva dal frigo',
    category: 'Cucina & Spesa',
    author: 'Roberta',
  },
  {
    id: 'pasticcio_seed_17',
    orderIndex: 17,
    title: 'Da IKEA abbiamo messo le polpette nel carrello e le ho chiesto di posare il carrello',
    notes: 'A mia madre e mia nonna avevo già detto come sarebbe andata: "ora posa il carrello e dimentica le polpette dentro" e infatti…',
    category: 'Cucina & Spesa',
    author: 'Roberta',
    iconic: true,
  },
  {
    id: 'pasticcio_seed_18',
    orderIndex: 18,
    title: 'Va al supermercato e prende 3 prezzemolo al posto di 3 basilico',
    notes: 'Solo perché le confezioni sono più o meno lì… attenzione ZERO.',
    category: 'Cucina & Spesa',
    author: 'Roberta',
  },
];

export const INITIAL_PASTICCI_ID_SET = new Set(INITIAL_PASTICCI_SEEDS.map((p) => p.id));

export function normalizePasticcioCategory(raw?: string | null): PasticcioCategory {
  const val = (raw || '').trim();
  if ((PASTICCI_CATEGORIES as readonly string[]).includes(val)) {
    return val as PasticcioCategory;
  }
  return 'Altro';
}

export function normalizePasticcioAuthor(raw?: string | null): PasticcioAuthor {
  return (raw || '').trim() === 'Maurizio' ? 'Maurizio' : 'Roberta';
}

export function capitalizePasticcioTitle(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export function buildPasticcioPhotoFileKey(seed?: string): string {
  const safeSeed = (seed || '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 26);
  const rand = Math.random().toString(36).slice(2, 7);
  const ts = Date.now().toString(36);
  return `pasticcio_photo_${safeSeed || 'item'}_${ts}_${rand}`.slice(0, 76);
}

export function isPasticcioArticle(article: HomeArticleRecord): boolean {
  return (
    article.room === SYSTEM_ROOM_PASTICCI &&
    article.id !== PASTICCI_SEED_MARKER_ID
  );
}

export function articleToPasticcio(article: HomeArticleRecord): PasticcioRecord {
  if (article.manualExtractText) {
    try {
      const parsed = JSON.parse(article.manualExtractText) as Partial<PasticcioRecord>;
      const title =
        capitalizePasticcioTitle(parsed.title || article.name || 'Pasticcio') || 'Pasticcio';
      return {
        id: article.id,
        orderIndex:
          typeof parsed.orderIndex === 'number' && Number.isFinite(parsed.orderIndex)
            ? parsed.orderIndex
            : undefined,
        title,
        category: normalizePasticcioCategory(parsed.category || article.model),
        author: normalizePasticcioAuthor(parsed.author || article.brand),
        dateIso:
          typeof parsed.dateIso === 'string' && parsed.dateIso.trim()
            ? parsed.dateIso.trim().slice(0, 20)
            : article.purchaseDate?.trim() || undefined,
        notes:
          typeof parsed.notes === 'string' && parsed.notes.trim()
            ? parsed.notes.trim().slice(0, 800)
            : article.notes?.trim() || undefined,
        iconic:
          typeof parsed.iconic === 'boolean' ? parsed.iconic : Boolean(article.familyWarranty),
        photoFileKey:
          typeof parsed.photoFileKey === 'string' && /^[a-zA-Z0-9_-]+$/.test(parsed.photoFileKey)
            ? parsed.photoFileKey
            : undefined,
        photoFileName:
          typeof parsed.photoFileName === 'string' && parsed.photoFileName.trim()
            ? parsed.photoFileName.trim().slice(0, 120)
            : undefined,
        photoFileMime:
          typeof parsed.photoFileMime === 'string' && parsed.photoFileMime.trim()
            ? parsed.photoFileMime.trim().slice(0, 60)
            : undefined,
      };
    } catch {
      // fall through
    }
  }

  return {
    id: article.id,
    title: capitalizePasticcioTitle(article.name || 'Pasticcio') || 'Pasticcio',
    category: normalizePasticcioCategory(article.model),
    author: normalizePasticcioAuthor(article.brand),
    dateIso: article.purchaseDate?.trim() || undefined,
    notes: article.notes?.trim() || undefined,
    iconic: Boolean(article.familyWarranty),
  };
}

export function pasticcioToArticlePayload(
  entry: Omit<PasticcioRecord, 'id'>
): Omit<HomeArticleRecord, 'id'> {
  const cleanTitle = capitalizePasticcioTitle(entry.title || 'Pasticcio').slice(0, 320) || 'Pasticcio';
  const cleanCategory = normalizePasticcioCategory(entry.category);
  const cleanAuthor = normalizePasticcioAuthor(entry.author);
  const dateIso = entry.dateIso?.trim().slice(0, 20) || undefined;
  let cleanNotes = entry.notes?.trim().slice(0, 800) || undefined;
  const orderIndex =
    typeof entry.orderIndex === 'number' && Number.isFinite(entry.orderIndex)
      ? Math.max(1, Math.round(entry.orderIndex))
      : undefined;
  const photoFileKey =
    entry.photoFileKey && /^[a-zA-Z0-9_-]+$/.test(entry.photoFileKey)
      ? entry.photoFileKey.slice(0, 80)
      : undefined;
  const photoFileName = photoFileKey
    ? entry.photoFileName?.trim().slice(0, 120) || undefined
    : undefined;
  const photoFileMime = photoFileKey
    ? entry.photoFileMime?.trim().slice(0, 60) || undefined
    : undefined;

  const buildEnvelope = (notesText?: string) => ({
    ...(orderIndex ? { orderIndex } : {}),
    title: cleanTitle,
    category: cleanCategory,
    author: cleanAuthor,
    ...(dateIso ? { dateIso } : {}),
    ...(notesText ? { notes: notesText } : {}),
    iconic: Boolean(entry.iconic),
    ...(photoFileKey ? { photoFileKey } : {}),
    ...(photoFileName ? { photoFileName } : {}),
    ...(photoFileMime ? { photoFileMime } : {}),
  });

  let serialized = JSON.stringify(buildEnvelope(cleanNotes));
  if (serialized.length > 11_800 && cleanNotes) {
    cleanNotes = cleanNotes.slice(0, 400);
    serialized = JSON.stringify(buildEnvelope(cleanNotes));
  }

  return {
    name: cleanTitle.slice(0, 80) || 'Pasticcio',
    brand: cleanAuthor.slice(0, 60),
    model: cleanCategory.slice(0, 80),
    category: 'altro',
    room: SYSTEM_ROOM_PASTICCI,
    familyWarranty: Boolean(entry.iconic),
    purchaseDate: dateIso,
    specs: [
      orderIndex ? `ORD:${orderIndex}` : '',
      photoFileKey ? 'IMG:1' : '',
    ]
      .filter(Boolean)
      .join('|')
      .slice(0, 240) || undefined,
    notes: cleanNotes?.slice(0, 240) || undefined,
    manualExtractText: serialized.slice(0, 12_000),
  };
}

export function readLocalDeletedPasticciSeedIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(LOCAL_DELETED_SEED_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((x): x is string => typeof x === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

export function markLocalDeletedPasticcioSeedId(id: string): void {
  if (typeof window === 'undefined' || !INITIAL_PASTICCI_ID_SET.has(id)) return;
  try {
    const current = readLocalDeletedPasticciSeedIds();
    current.add(id);
    window.localStorage.setItem(
      LOCAL_DELETED_SEED_STORAGE_KEY,
      JSON.stringify(Array.from(current))
    );
  } catch {
    // ignore storage errors
  }
}

export function resolveEffectivePasticci(
  articles: HomeArticleRecord[],
  deletedLocalSeedIds?: Set<string>
): PasticcioRecord[] {
  const hasCloudSeedMarker = articles.some((a) => a.id === PASTICCI_SEED_MARKER_ID);
  const stored = articles.filter(isPasticcioArticle).map(articleToPasticcio);
  if (hasCloudSeedMarker) {
    return stored;
  }

  const deletedSet = deletedLocalSeedIds || readLocalDeletedPasticciSeedIds();
  const byId = new Map<string, PasticcioRecord>();
  for (const seed of INITIAL_PASTICCI_SEEDS) {
    if (!deletedSet.has(seed.id)) {
      byId.set(seed.id, { ...seed });
    }
  }
  for (const item of stored) {
    byId.set(item.id, item);
  }
  return Array.from(byId.values());
}

export function getMissingPasticciSeedItems(
  articles: HomeArticleRecord[]
): PasticcioRecord[] {
  const existingIds = new Set(articles.map((a) => a.id));
  const deletedLocal = readLocalDeletedPasticciSeedIds();
  return INITIAL_PASTICCI_SEEDS.filter(
    (seed) => !existingIds.has(seed.id) && !deletedLocal.has(seed.id)
  );
}
