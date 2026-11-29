import { GroceryProduct } from '../types/home';
import { QuickGroceryItem } from './carGroceryStore';

export function normalizeGroceryText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`\-_./,;:()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(norm: string): string[] {
  return norm ? norm.split(' ').filter(Boolean) : [];
}

/**
 * Light Italian morphological stemmer tailored for grocery nouns/adjectives:
 * handles common singular/plural & masculine/feminine variations
 * (e.g. uovo/uova, biscotto/biscotti/biscottate, mela/mele, pomodoro/pomodori).
 */
function stemItalianGroceryWord(word: string): string {
  if (word.length <= 3) return word;
  // Irregular plurals
  if (word === 'uova' || word === 'uovo') return 'uov';
  if (word === 'pane' || word === 'pani' || word === 'panini' || word === 'panino') return 'pan';
  if (word.endsWith('chi') && word.length > 5) return `${word.slice(0, -3)}c`;
  if (word.endsWith('che') && word.length > 5) return `${word.slice(0, -3)}c`;
  if (word.endsWith('ghi') && word.length > 5) return `${word.slice(0, -3)}g`;
  if (word.endsWith('ghe') && word.length > 5) return `${word.slice(0, -3)}g`;
  if (word.endsWith('ate') && word.length > 6) return word.slice(0, -3);
  if (word.endsWith('ato') && word.length > 6) return word.slice(0, -3);
  if (word.endsWith('ati') && word.length > 6) return word.slice(0, -3);
  if (/[aeio]$/.test(word) && word.length > 4) return word.slice(0, -1);
  return word;
}

/**
 * Semantic grocery clusters: typing a cluster root/keyword expands to related items
 * (e.g. typing "biscott" finds biscotti, fette biscottate, gocciole, macine, pan di stelle, wafer...).
 */
const SEMANTIC_CLUSTERS: { triggers: string[]; members: string[] }[] = [
  {
    triggers: ['biscott', 'biscotti', 'biscotto', 'fette biscottate'],
    members: [
      'biscotti',
      'fette biscottate',
      'gocciole',
      'macine',
      'pan di stelle',
      'oro saiwa',
      'abbracci',
      'digestive',
      'togo',
      'pavesini',
      'savoiardi',
      'wafer',
      'novellini',
      'tarallucci',
      'campagnole',
      'ritornelli',
      'baiocchi',
      'grisbi',
      'gallette',
    ],
  },
  {
    triggers: ['colazione', 'dolc', 'merend'],
    members: [
      'latte',
      'caffe',
      'biscotti',
      'fette biscottate',
      'brioche',
      'cornetti',
      'croissant',
      'cereali',
      'muesli',
      'fiocchi d avena',
      'marmellata',
      'confettura',
      'miele',
      'nutella',
      'crema spalmabile',
      'yogurt',
      'succo',
      'plumcake',
      'merendine',
    ],
  },
  {
    triggers: ['pasta', 'pastasciutta'],
    members: [
      'spaghetti',
      'penne',
      'fusilli',
      'rigatoni',
      'farfalle',
      'maccheroni',
      'mezze maniche',
      'bucatini',
      'linguine',
      'tagliatelle',
      'tortellini',
      'ravioli',
      'gnocchi',
      'lasagne',
      'trofie',
      'orecchiette',
      'pasta',
    ],
  },
  {
    triggers: ['formagg', 'lattic'],
    members: [
      'parmigiano',
      'grana',
      'pecorino',
      'mozzarella',
      'ricotta',
      'mascarpone',
      'philadelphia',
      'spalmabile',
      'stracchino',
      'crescenza',
      'provola',
      'provolone',
      'scamorza',
      'sottilette',
      'brie',
      'feta',
      'gorgonzola',
      'asiago',
      'emmental',
      'fontina',
      'burro',
      'latte',
      'yogurt',
      'kefir',
    ],
  },
  {
    triggers: ['salum', 'affettat'],
    members: [
      'prosciutto',
      'salame',
      'speck',
      'bresaola',
      'mortadella',
      'pancetta',
      'bacon',
      'guanciale',
      'fesa di tacchino',
      'coppa',
    ],
  },
  {
    triggers: ['carn', 'macell'],
    members: [
      'pollo',
      'petto di pollo',
      'tacchino',
      'manzo',
      'vitello',
      'maiale',
      'suino',
      'macinato',
      'hamburger',
      'svizzera',
      'salsiccia',
      'wurstel',
      'saltimbocca',
      'bistecca',
      'fettine',
      'arrosticini',
      'polpette',
    ],
  },
  {
    triggers: ['pesc', 'mar'],
    members: [
      'tonno',
      'salmone',
      'merluzzo',
      'orata',
      'branzino',
      'gamberi',
      'calamari',
      'acciughe',
      'alici',
      'sgombro',
      'trota',
      'bastoncini',
      'surimi',
    ],
  },
  {
    triggers: ['sugo', 'pomodor', 'condiment'],
    members: [
      'passata',
      'pelati',
      'polpa',
      'pomodorini',
      'sugo',
      'ragu',
      'pesto',
      'olio',
      'aceto',
      'sale',
      'pepe',
      'dado',
    ],
  },
  {
    triggers: ['puliz', 'detersiv', 'bagno', 'bucato', 'lav'],
    members: [
      'detersivo',
      'candeggina',
      'ammorbidente',
      'sgrassatore',
      'lavastoviglie',
      'brillantante',
      'spugne',
      'sapone',
      'shampoo',
      'bagnoschiuma',
      'dentifricio',
      'carta igienica',
    ],
  },
  {
    triggers: ['carta', 'cucina', 'casa'],
    members: [
      'carta igienica',
      'scottex',
      'rotoloni',
      'tovaglioli',
      'fazzoletti',
      'carta forno',
      'pellicola',
      'alluminio',
      'sacchetti',
    ],
  },
  {
    triggers: ['bibit', 'bevand', 'bere'],
    members: [
      'acqua',
      'succo',
      'spremuta',
      'te freddo',
      'cola',
      'aranciata',
      'gassosa',
      'birra',
      'vino',
      'prosecco',
    ],
  },
  {
    triggers: ['frutt'],
    members: [
      'mele',
      'banane',
      'arance',
      'mandarini',
      'limoni',
      'pere',
      'pesche',
      'albicocche',
      'ciliegie',
      'fragole',
      'uva',
      'kiwi',
      'ananas',
      'avocado',
      'melone',
      'anguria',
    ],
  },
  {
    triggers: ['verdur', 'ortagg', 'insalat'],
    members: [
      'insalata',
      'lattuga',
      'rucola',
      'spinaci',
      'zucchine',
      'melanzane',
      'peperoni',
      'pomodori',
      'carote',
      'patate',
      'cipolle',
      'aglio',
      'broccoli',
      'cavolfiore',
      'finocchi',
      'sedano',
      'funghi',
      'fagiolini',
    ],
  },
];

function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 99;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + cost);
      }
    }
  }
  return dp[m][n];
}

function getSemanticExpansions(normQuery: string, queryTokens: string[]): string[] {
  const expanded = new Set<string>();
  for (const cluster of SEMANTIC_CLUSTERS) {
    const matchesTrigger = cluster.triggers.some((t) => {
      if (normQuery.includes(t) || t.startsWith(normQuery)) return true;
      return queryTokens.some(
        (qt) =>
          qt.length >= 3 &&
          (t.startsWith(qt) || qt.startsWith(t) || damerauLevenshtein(qt, t) <= 1)
      );
    });
    if (matchesTrigger) {
      for (const m of cluster.members) expanded.add(m);
    }
  }
  return Array.from(expanded);
}

export interface SmartSearchMatchMeta {
  score: number;
  matchKind: 'exact' | 'prefix' | 'contains' | 'smart';
}

export function scoreGrocerySearchCandidate(
  name: string,
  category: string,
  notes: string | undefined,
  rawQuery: string,
  semanticMembers: string[]
): SmartSearchMatchMeta | null {
  const normQuery = normalizeGroceryText(rawQuery);
  if (!normQuery) return { score: 1, matchKind: 'contains' };

  const normName = normalizeGroceryText(name);
  const normCategory = normalizeGroceryText(category);
  const normNotes = normalizeGroceryText(notes || '');
  const haystack = `${normName} ${normCategory} ${normNotes}`.trim();

  if (normName === normQuery) {
    return { score: 1000, matchKind: 'exact' };
  }
  if (normName.startsWith(normQuery)) {
    return { score: 900, matchKind: 'prefix' };
  }

  const nameTokens = tokenize(normName);
  const queryTokens = tokenize(normQuery);

  // Word prefix in name (e.g. "biscott" matches "fette biscottate" cleanly!)
  if (nameTokens.some((wt) => wt.startsWith(normQuery))) {
    return { score: 840, matchKind: 'prefix' };
  }

  if (normName.includes(normQuery)) {
    return { score: 780, matchKind: 'contains' };
  }

  // Stemmed & multi-token match
  if (queryTokens.length > 0) {
    const allTokensHit = queryTokens.every((qt) => {
      const qStem = stemItalianGroceryWord(qt);
      if (haystack.includes(qt) || (qStem.length >= 3 && haystack.includes(qStem))) {
        return true;
      }
      // Fuzzy typo tolerance on name words
      if (qt.length >= 4) {
        const maxDist = qt.length >= 7 ? 2 : 1;
        return nameTokens.some((wt) => {
          if (damerauLevenshtein(qt, wt) <= maxDist) return true;
          if (wt.length > qt.length + 1) {
            return damerauLevenshtein(qt, wt.slice(0, qt.length)) <= 1;
          }
          return false;
        });
      }
      return false;
    });

    if (allTokensHit) {
      const allInName = queryTokens.every((qt) => {
        const qStem = stemItalianGroceryWord(qt);
        return (
          normName.includes(qt) ||
          (qStem.length >= 3 && normName.includes(qStem)) ||
          nameTokens.some((wt) => qt.length >= 4 && damerauLevenshtein(qt, wt) <= 1)
        );
      });
      return {
        score: allInName ? 680 : 520,
        matchKind: 'smart',
      };
    }
  }

  // Category/Notes substring
  if (normCategory.includes(normQuery) || normNotes.includes(normQuery)) {
    return { score: 450, matchKind: 'smart' };
  }

  // Semantic culinary cluster expansion (e.g. "biscott" -> "Gocciole", "Pan di Stelle", "Wafer", "Fette biscottate")
  if (semanticMembers.length > 0) {
    const matchesSemantic = semanticMembers.some(
      (member) => normName.includes(member) || member === normName
    );
    if (matchesSemantic) {
      return { score: 380, matchKind: 'smart' };
    }
  }

  return null;
}

export interface SmartSearchResults {
  catalogMatches: Array<{ product: GroceryProduct; meta: SmartSearchMatchMeta }>;
  quickMatches: Array<{ item: QuickGroceryItem; meta: SmartSearchMatchMeta }>;
  exactCatalogMatch: GroceryProduct | null;
  exactQuickMatch: QuickGroceryItem | null;
}

export function runSmartGrocerySearch(
  products: GroceryProduct[],
  quickItems: QuickGroceryItem[],
  rawQuery: string
): SmartSearchResults {
  const normQuery = normalizeGroceryText(rawQuery);
  if (!normQuery) {
    return {
      catalogMatches: [],
      quickMatches: [],
      exactCatalogMatch: null,
      exactQuickMatch: null,
    };
  }

  const queryTokens = tokenize(normQuery);
  const semanticMembers = getSemanticExpansions(normQuery, queryTokens);

  let exactCatalogMatch: GroceryProduct | null = null;
  const catalogMatches: Array<{ product: GroceryProduct; meta: SmartSearchMatchMeta }> = [];

  for (const product of products) {
    if (normalizeGroceryText(product.name) === normQuery) {
      exactCatalogMatch = product;
    }
    const meta = scoreGrocerySearchCandidate(
      product.name,
      product.category,
      product.notes,
      rawQuery,
      semanticMembers
    );
    if (meta) {
      catalogMatches.push({ product, meta });
    }
  }

  catalogMatches.sort((a, b) => {
    if (b.meta.score !== a.meta.score) return b.meta.score - a.meta.score;
    return a.product.name.localeCompare(b.product.name, 'it', { sensitivity: 'base' });
  });

  let exactQuickMatch: QuickGroceryItem | null = null;
  const quickMatches: Array<{ item: QuickGroceryItem; meta: SmartSearchMatchMeta }> = [];

  for (const item of quickItems) {
    if (normalizeGroceryText(item.name) === normQuery) {
      exactQuickMatch = item;
    }
    const meta = scoreGrocerySearchCandidate(
      item.name,
      item.category,
      undefined,
      rawQuery,
      semanticMembers
    );
    if (meta) {
      quickMatches.push({ item, meta });
    }
  }

  quickMatches.sort((a, b) => {
    if (b.meta.score !== a.meta.score) return b.meta.score - a.meta.score;
    return a.item.name.localeCompare(b.item.name, 'it', { sensitivity: 'base' });
  });

  return {
    catalogMatches,
    quickMatches,
    exactCatalogMatch,
    exactQuickMatch,
  };
}
