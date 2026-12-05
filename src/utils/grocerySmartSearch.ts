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

const PRESERVED_UPPER_ACRONYMS = new Set([
  'usb',
  'led',
  'aa',
  'aaa',
  'wd40',
  'wd-40',
  'tv',
  'pc',
  'xl',
  'xxl',
  'doc',
  'igp',
  'dop',
  'bio',
]);

const MULTI_BUY_SINGULAR_TO_PLURAL: Readonly<Record<string, string>> = {
  // Frutta
  mela: 'mele',
  pera: 'pere',
  banana: 'banane',
  arancia: 'arance',
  mandarino: 'mandarini',
  mandarancio: 'mandaranci',
  clementina: 'clementine',
  limone: 'limoni',
  pesca: 'pesche',
  nettarina: 'nettarine',
  albicocca: 'albicocche',
  susina: 'susine',
  prugna: 'prugne',
  ciliegia: 'ciliegie',
  amarena: 'amarene',
  fragola: 'fragole',
  lampone: 'lamponi',
  mirtillo: 'mirtilli',
  mora: 'more',
  fico: 'fichi',
  caco: 'cachi',
  nespola: 'nespole',
  mandorla: 'mandorle',
  noce: 'noci',
  nocciola: 'nocciole',
  arachide: 'arachidi',
  castagna: 'castagne',
  pistacchio: 'pistacchi',
  dattero: 'datteri',
  oliva: 'olive',
  // Verdura, ortaggi & legumi
  zucchina: 'zucchine',
  zucchino: 'zucchine',
  melanzana: 'melanzane',
  peperone: 'peperoni',
  pomodoro: 'pomodori',
  pomodorino: 'pomodorini',
  ciliegino: 'ciliegini',
  datterino: 'datterini',
  carota: 'carote',
  patata: 'patate',
  patatina: 'patatine',
  cipolla: 'cipolle',
  cipollotto: 'cipollotti',
  cipollina: 'cipolline',
  porro: 'porri',
  cetriolo: 'cetrioli',
  ravanello: 'ravanelli',
  finocchio: 'finocchi',
  carciofo: 'carciofi',
  asparago: 'asparagi',
  broccolo: 'broccoli',
  broccoletto: 'broccoletti',
  cavolino: 'cavolini',
  fungo: 'funghi',
  fagiolino: 'fagiolini',
  fagiolo: 'fagioli',
  pisello: 'piselli',
  cece: 'ceci',
  lenticchia: 'lenticchie',
  fava: 'fave',
  spinacio: 'spinaci',
  erbetta: 'erbette',
  cappero: 'capperi',
  peperoncino: 'peperoncini',
  // Dispensa, frigo, colazione & casa (articoli comprati multipli / in confezione)
  uovo: 'uova',
  biscotto: 'biscotti',
  cornetto: 'cornetti',
  merendina: 'merendine',
  galletta: 'gallette',
  grissino: 'grissini',
  tarallo: 'taralli',
  crostino: 'crostini',
  tortellino: 'tortellini',
  tortellone: 'tortelloni',
  raviolo: 'ravioli',
  cappelletto: 'cappelletti',
  agnolotto: 'agnolotti',
  gnocco: 'gnocchi',
  spaghetto: 'spaghetti',
  spaghettino: 'spaghettini',
  spaghettone: 'spaghettoni',
  fusillo: 'fusilli',
  rigatone: 'rigatoni',
  maccherone: 'maccheroni',
  bucatino: 'bucatini',
  tortiglione: 'tortiglioni',
  ditalino: 'ditalini',
  sedanino: 'sedanini',
  pacchero: 'paccheri',
  cavatappo: 'cavatappi',
  capellino: 'capellini',
  vermicello: 'vermicelli',
  tubetto: 'tubetti',
  corallino: 'corallini',
  chiffero: 'chifferi',
  lumacone: 'lumaconi',
  maltagliato: 'maltagliati',
  pizzocchero: 'pizzoccheri',
  sottiletta: 'sottilette',
  arrosticino: 'arrosticini',
  polpetta: 'polpette',
  gambero: 'gamberi',
  gamberetto: 'gamberetti',
  cozza: 'cozze',
  vongola: 'vongole',
  acciuga: 'acciughe',
  alice: 'alici',
  sofficino: 'sofficini',
  bastoncino: 'bastoncini',
  calzino: 'calzini',
  calza: 'calze',
  batteria: 'batterie',
  pila: 'pile',
  lampadina: 'lampadine',
  tovagliolo: 'tovaglioli',
  fazzoletto: 'fazzoletti',
  sacchetto: 'sacchetti',
  pastiglia: 'pastiglie',
  capsula: 'capsule',
  cialda: 'cialde',
  vite: 'viti',
  chiodo: 'chiodi',
  tassello: 'tasselli',
  fascetta: 'fascette',
};

const MULTI_BUY_MODIFIER_PLURAL: Readonly<Record<string, string>> = {
  rosso: 'rossi',
  rossa: 'rosse',
  giallo: 'gialli',
  gialla: 'gialle',
  verde: 'verdi',
  bianco: 'bianchi',
  bianca: 'bianche',
  nero: 'neri',
  nera: 'nere',
  dorato: 'dorati',
  dorata: 'dorate',
  dolce: 'dolci',
  novello: 'novelli',
  novella: 'novelle',
  fresco: 'freschi',
  fresca: 'fresche',
  secco: 'secchi',
  secca: 'secche',
  pelato: 'pelati',
  pelata: 'pelate',
  ciliegino: 'ciliegini',
  datterino: 'datterini',
  surgelato: 'surgelati',
  surgelata: 'surgelate',
  integrale: 'integrali',
  sportivo: 'sportivi',
  renetta: 'renette',
  porcino: 'porcini',
};

function pluralizeCountableItalianGroceryPhrase(phrase: string): string {
  const words = phrase.split(' ').filter(Boolean);
  if (words.length === 0) return phrase;

  const firstLower = words[0].toLowerCase();
  const fullLower = words.map((w) => w.toLowerCase()).join(' ');

  // Never pluralize idiomatic singular phrases like "noce moscata"
  if (fullLower === 'noce moscata' || fullLower.startsWith('noce moscata ')) {
    return phrase;
  }

  // Handle "fetta biscottata" -> "fette biscottate"
  if (fullLower === 'fetta biscottata') {
    return 'Fette biscottate';
  }

  const pluralFirst = MULTI_BUY_SINGULAR_TO_PLURAL[firstLower];
  if (!pluralFirst) return phrase;

  // Only apply modifier agreement when followed by simple adjective/variety words (not "di ...", "con ...", "per ...")
  const result = words.map((word, idx) => {
    const lower = word.toLowerCase();
    if (idx === 0) {
      return pluralFirst.charAt(0).toUpperCase() + pluralFirst.slice(1);
    }
    if (idx === 1 && MULTI_BUY_MODIFIER_PLURAL[lower]) {
      return MULTI_BUY_MODIFIER_PLURAL[lower];
    }
    if (PRESERVED_UPPER_ACRONYMS.has(lower)) {
      return lower === 'wd40' ? 'WD-40' : lower.toUpperCase();
    }
    return word;
  });

  return result.join(' ').slice(0, 80);
}

/**
 * Normalizes product name capitalization cleanly and pluralizes countable items
 * typically bought in multiples (e.g. "mela" -> "Mele", "pera" -> "Pere", "zucchina" -> "Zucchine").
 */
export function formatGroceryProductName(raw: string): string {
  const collapsed = raw.trim().replace(/\s+/g, ' ').slice(0, 80);
  if (!collapsed) return '';

  const startsLower = /^[a-zàèéìòù]/.test(collapsed);
  const allUpper = collapsed.length > 1 && collapsed === collapsed.toUpperCase() && /[A-ZÀ-ÖØ-Þ]/.test(collapsed);
  const hasWeirdInnerCaps = /[a-zà-öø-ÿ][A-ZÀ-ÖØ-Þ]/.test(collapsed);

  const normalizedCase =
    !startsLower && !allUpper && !hasWeirdInnerCaps
      ? collapsed
      : collapsed
          .split(' ')
          .map((word, idx) => {
            const lower = word.toLowerCase();
            if (PRESERVED_UPPER_ACRONYMS.has(lower)) {
              return lower === 'wd40' ? 'WD-40' : lower.toUpperCase();
            }
            if (idx === 0) {
              return lower.charAt(0).toUpperCase() + lower.slice(1);
            }
            return lower;
          })
          .join(' ')
          .slice(0, 80);

  return pluralizeCountableItalianGroceryPhrase(normalizedCase);
}

function getItalianWordEquivalenceForms(word: string): string[] {
  const forms = new Set<string>([word]);
  if (word.length < 3) return [word];

  if (word === 'uovo' || word === 'uova') {
    forms.add('uovo');
    forms.add('uova');
    return Array.from(forms);
  }
  if (word === 'riso' || word === 'risi') {
    forms.add('riso');
    forms.add('risi');
    return Array.from(forms);
  }

  if (word.length < 4) return [word];

  // Feminine -ca/-che, -ga/-ghe
  if (word.endsWith('che') && word.length >= 5) {
    forms.add(`fem:${word.slice(0, -3)}c`);
  } else if (word.endsWith('ca') && word.length >= 4) {
    forms.add(`fem:${word.slice(0, -2)}c`);
  } else if (word.endsWith('ghe') && word.length >= 5) {
    forms.add(`fem:${word.slice(0, -3)}g`);
  } else if (word.endsWith('ga') && word.length >= 4) {
    forms.add(`fem:${word.slice(0, -2)}g`);
  } else if (word.endsWith('cia') && word.length >= 5) {
    forms.add(`fem:${word.slice(0, -3)}c`);
    forms.add(`fem:${word.slice(0, -1)}`);
  } else if (word.endsWith('gia') && word.length >= 5) {
    forms.add(`fem:${word.slice(0, -3)}g`);
    forms.add(`fem:${word.slice(0, -1)}`);
  } else if (word.endsWith('ce') && word.length >= 5) {
    forms.add(`fem:${word.slice(0, -2)}c`);
  } else if (word.endsWith('ge') && word.length >= 5) {
    forms.add(`fem:${word.slice(0, -2)}g`);
  }

  // Feminine -a / -e (e.g. mela/mele, pera/pere, patata/patate, pila/pile, lampadina/lampadine)
  if ((word.endsWith('a') || word.endsWith('e')) && !word.endsWith('ca') && !word.endsWith('ga') && !word.endsWith('che') && !word.endsWith('ghe')) {
    forms.add(`ae:${word.slice(0, -1)}`);
  }

  // Masculine -co/-chi, -go/-ghi, -io/-i, -o/-i, -e/-i
  if (word.endsWith('chi') && word.length >= 5) {
    forms.add(`oi:${word.slice(0, -3)}c`);
  } else if (word.endsWith('co') && word.length >= 4) {
    forms.add(`oi:${word.slice(0, -2)}c`);
  } else if (word.endsWith('ghi') && word.length >= 5) {
    forms.add(`oi:${word.slice(0, -3)}g`);
  } else if (word.endsWith('go') && word.length >= 4) {
    forms.add(`oi:${word.slice(0, -2)}g`);
  } else if (word.endsWith('io') && word.length >= 5) {
    forms.add(`oi:${word.slice(0, -2)}`);
  } else if ((word.endsWith('o') || word.endsWith('e') || word.endsWith('i')) && !word.endsWith('co') && !word.endsWith('go') && !word.endsWith('chi') && !word.endsWith('ghi')) {
    if (word.endsWith('i')) {
      forms.add(`oi:${word.slice(0, -1)}`);
    } else {
      forms.add(`oi:${word.slice(0, -1)}`);
    }
  }

  return Array.from(forms);
}

export function areItalianWordsEquivalent(a: string, b: string): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  const formsA = getItalianWordEquivalenceForms(a);
  const formsB = getItalianWordEquivalenceForms(b);
  return formsA.some((fa) => formsB.includes(fa));
}

export function areGroceryNamesEquivalent(a: string, b: string): boolean {
  const normA = normalizeGroceryText(a);
  const normB = normalizeGroceryText(b);
  if (!normA || !normB) return false;
  if (normA === normB) return true;
  const tokensA = tokenize(normA);
  const tokensB = tokenize(normB);
  if (tokensA.length !== tokensB.length) return false;
  return tokensA.every((ta, idx) => areItalianWordsEquivalent(ta, tokensB[idx]));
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
    triggers: ['pasta', 'pastasciutta', 'pastina'],
    members: [
      'pasta',
      'pasta mista',
      'spaghetti',
      'penne',
      'penne rigate',
      'fusilli',
      'rigatoni',
      'farfalle',
      'maccheroni',
      'mezze maniche',
      'sedani rigati',
      'sedani',
      'sedanini',
      'paccheri',
      'conchiglie',
      'ditalini',
      'tortiglioni',
      'cavatappi',
      'bucatini',
      'linguine',
      'tagliatelle',
      'fettuccine',
      'pappardelle',
      'casarecce',
      'trofie',
      'orecchiette',
      'tortellini',
      'ravioli',
      'gnocchi',
      'lasagne',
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
    triggers: ['pesce', 'pesci', 'pesc', 'pescheria'],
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
    triggers: ['puliz', 'detersiv', 'bagno', 'bucato', 'lavaggio', 'lavatrice'],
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
      'cipollotti',
      'aglio',
      'broccoli',
      'cavolfiore',
      'finocchi',
      'sedano',
      'funghi',
      'fagiolini',
    ],
  },
  {
    triggers: ['cipo', 'cipoll', 'scalogn', 'porr'],
    members: [
      'cipolle',
      'cipolle dorate',
      'cipolle rosse',
      'cipolline',
      'cipollotti',
      'erba cipollina',
      'scalogno',
      'porri',
    ],
  },
  {
    triggers: ['scotch', 'nastro', 'adesiv', 'mascheratura', 'carta gommata'],
    members: [
      'scotch carta',
      'scotch trasparente',
      'scotch pacchi',
      'scotch biadesivo',
      'nastro isolante',
      'nastro americano',
      'nastro adesivo',
    ],
  },
  {
    triggers: ['coll', 'incoll', 'attack', 'vinavil'],
    members: ['colla stick', 'supercolla attack', 'colla vinilica', 'silicone trasparente'],
  },
  {
    triggers: ['pile', 'pila', 'batter'],
    members: ['batterie aa', 'batterie aaa', 'pile stilo', 'pile ministilo'],
  },
  {
    triggers: ['lampad', 'luce'],
    members: ['lampadine led', 'lampadina'],
  },
  {
    triggers: ['pane', 'panini', 'panetteria'],
    members: [
      'pane',
      'pan grattato',
      'pangrattato',
      'pancarre',
      'piadina',
      'focaccia',
      'grissini',
    ],
  },
  {
    triggers: ['calz', 'intim', 'mutand'],
    members: ['calzini', 'calze', 'calzini sportivi', 'intimo'],
  },
  {
    triggers: ['spray', 'bombolett', 'svitol', 'wd40'],
    members: ['spray lubrificante', 'spray sbloccante wd 40', 'spray igienizzante', 'spray multiuso'],
  },
];

export function inferNonFoodDefaults(rawName: string): {
  nonFood: boolean;
  defaultPlace: string;
} {
  const t = normalizeGroceryText(rawName);
  if (!t || t.length < 2) return { nonFood: false, defaultPlace: 'Dove capita' };
  // Panna spray is food
  if (/\bpanna\s+spray\b/.test(t)) return { nonFood: false, defaultPlace: 'Dove capita' };

  const matchesNonFood =
    /\b(scotch(?:\s+\w+)*|nastro(?:\s+(?:adesivo|carta|isolante|americano|pacchi|biadesivo))?|biadesivo|mascheratura|carta\s+gommata|colla(?:\s+(?:stick|vinilica|rapida))?|supercolla|attack|vinavil|silicone|calzin[io]?|calz[ae]|collant|fantasmin[io]|intimo|mutand\w*|boxer|canottier\w*|magliett\w*|t\s*shirt|scarpe|ciabatt\w*|spray|bombolett\w*|wd\s*40|svitol|lubrificant\w*|sbloccant\w*|insetticida|pil[ae]|batteri[ae]|lampadin\w*|vit[ei]|chiod[io]|tassell[io]|forbic[ei]|taglierin\w*|fascett[ae]|accendin\w*|ombrell\w*|cav[oi]\s+usb|caricabatter\w*|adattator\w*|prolung\w*|multipres\w*|lucchett\w*|tergicristall\w*)\b/.test(
      t
    );

  return {
    nonFood: matchesNonFood,
    defaultPlace: 'Dove capita',
  };
}

interface GrocerySuggestionSeed {
  name: string;
  category: string;
  keywords?: string;
  nonFood?: boolean;
  buyPlace?: string;
}

const COMMON_GROCERY_SUGGESTIONS: ReadonlyArray<GrocerySuggestionSeed> = [
  // Scotch, Nastri & Bricolage (Casa & Altro)
  { name: 'Scotch carta', category: 'Casa & Altro', keywords: 'nastro mascheratura imbianchino carta gommata adesivo' },
  { name: 'Scotch trasparente', category: 'Casa & Altro', keywords: 'nastro adesivo ufficio trasparente' },
  { name: 'Scotch pacchi', category: 'Casa & Altro', keywords: 'nastro imballaggio pacchi marrone adesivo' },
  { name: 'Scotch biadesivo', category: 'Casa & Altro', keywords: 'nastro biadesivo fissaggio adesivo' },
  { name: 'Nastro isolante', category: 'Casa & Altro', keywords: 'scotch elettricista nero nastro adesivo' },
  { name: 'Nastro americano', category: 'Casa & Altro', keywords: 'scotch telato grigio resistente nastro' },
  { name: 'Colla stick', category: 'Casa & Altro', keywords: 'scuola carta ufficio pritt' },
  { name: 'Supercolla Attack', category: 'Casa & Altro', keywords: 'colla istantanea cianoacrilato attak' },
  { name: 'Colla vinilica', category: 'Casa & Altro', keywords: 'vinavil legno carta' },
  { name: 'Silicone trasparente', category: 'Casa & Altro', keywords: 'sigillante bagno cucina' },
  { name: 'Batterie AA', category: 'Casa & Altro', keywords: 'pile stilo duracell telecomando' },
  { name: 'Batterie AAA', category: 'Casa & Altro', keywords: 'pile ministilo duracell telecomando' },
  { name: 'Lampadine LED', category: 'Casa & Altro', keywords: 'luce lampadina e27 e14' },
  { name: 'Forbici', category: 'Casa & Altro', keywords: 'cucina casa taglio', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Viti e tasselli', category: 'Casa & Altro', keywords: 'ferramenta muro fissaggio', nonFood: true, buyPlace: 'Ferramenta' },
  { name: 'Fascette', category: 'Casa & Altro', keywords: 'stringicavo plastica elettricista', nonFood: true, buyPlace: 'Ferramenta' },
  { name: 'Accendino', category: 'Casa & Altro', keywords: 'fiamma cucina gas', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Calzini', category: 'Casa & Altro', keywords: 'calze piedi abbigliamento md intimo', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Calzini sportivi', category: 'Casa & Altro', keywords: 'calze sport palestra', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Spray sbloccante WD-40', category: 'Casa & Altro', keywords: 'svitol lubrificante ferramenta spray', nonFood: true, buyPlace: 'Ferramenta' },
  { name: 'Spray igienizzante', category: 'Casa & Altro', keywords: 'disinfettante superfici casa spray', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Spray multiuso', category: 'Casa & Altro', keywords: 'pulizia bomboletta spray', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Ombrello', category: 'Casa & Altro', keywords: 'pioggia pieghevole', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Cavo USB', category: 'Casa & Altro', keywords: 'caricabatterie telefono usb-c', nonFood: true, buyPlace: 'Amazon' },
  { name: 'Multipresa', category: 'Casa & Altro', keywords: 'ciabatta elettrica spine corrente', nonFood: true, buyPlace: 'Dove capita' },

  // Casa, Pulizia & Igiene (Casa & Altro)
  { name: 'Scottex', category: 'Casa & Altro', keywords: 'carta cucina rotoloni assorbente' },
  { name: 'Carta igienica', category: 'Casa & Altro', keywords: 'bagno rotoli' },
  { name: 'Carta da forno', category: 'Casa & Altro', keywords: 'teglia cucina' },
  { name: 'Pellicola trasparente', category: 'Casa & Altro', keywords: 'cucina alimenti' },
  { name: 'Alluminio', category: 'Casa & Altro', keywords: 'stagnola cucina' },
  { name: 'Sacchetti spazzatura', category: 'Casa & Altro', keywords: 'immondizia pattumiera buste' },
  { name: 'Sacchetti gelo', category: 'Casa & Altro', keywords: 'freezer congelatore buste' },
  { name: 'Tovaglioli', category: 'Casa & Altro', keywords: 'carta tavola' },
  { name: 'Fazzoletti', category: 'Casa & Altro', keywords: 'naso carta tempo' },
  { name: 'Spugne piatti', category: 'Casa & Altro', keywords: 'cucina lavello' },
  { name: 'Detersivo piatti', category: 'Casa & Altro', keywords: 'svelto lavello cucina' },
  { name: 'Detersivo lavatrice', category: 'Casa & Altro', keywords: 'bucato dash dixan capsule' },
  { name: 'Ammorbidente', category: 'Casa & Altro', keywords: 'bucato profumo coccolino' },
  { name: 'Sgrassatore', category: 'Casa & Altro', keywords: 'chanteclair cucina pulizie' },
  { name: 'Candeggina', category: 'Casa & Altro', keywords: 'bagno pavimenti igiene' },
  { name: 'Pastiglie lavastoviglie', category: 'Casa & Altro', keywords: 'finish fairy capsule' },
  { name: 'Sapone mani', category: 'Casa & Altro', keywords: 'bagno detergente' },
  { name: 'Shampoo', category: 'Casa & Altro', keywords: 'capelli bagno' },
  { name: 'Bagnoschiuma', category: 'Casa & Altro', keywords: 'doccia bagno' },
  { name: 'Dentifricio', category: 'Casa & Altro', keywords: 'denti bagno' },
  { name: 'Spazzolino', category: 'Casa & Altro', keywords: 'denti bagno' },
  { name: 'Deodorante', category: 'Casa & Altro', keywords: 'persona bagno' },

  // Dispensa & Panetteria
  { name: 'Pane', category: 'Dispensa', keywords: 'fresco pagnotta rosetta' },
  { name: 'Pan grattato', category: 'Dispensa', keywords: 'pangrattato pane grattugiato impanatura' },
  { name: 'Pancarrè', category: 'Dispensa', keywords: 'pane cassetta tramezzini bauletto' },
  { name: 'Piadina', category: 'Dispensa', keywords: 'sfogliata romagnola pane' },
  { name: 'Focaccia', category: 'Dispensa', keywords: 'pane forno' },
  { name: 'Grissini', category: 'Dispensa', keywords: 'pane snack' },
  { name: 'Cracker', category: 'Dispensa', keywords: 'salati snack' },
  { name: 'Spaghetti', category: 'Dispensa', keywords: 'pasta barilla garofalo' },
  { name: 'Penne rigate', category: 'Dispensa', keywords: 'pasta' },
  { name: 'Fusilli', category: 'Dispensa', keywords: 'pasta' },
  { name: 'Rigatoni', category: 'Dispensa', keywords: 'pasta' },
  { name: 'Pasta mista', category: 'Dispensa', keywords: 'pasta zuppa minestra' },
  { name: 'Sedani rigati', category: 'Dispensa', keywords: 'pasta sedani' },
  { name: 'Mezze maniche', category: 'Dispensa', keywords: 'pasta' },
  { name: 'Farfalle', category: 'Dispensa', keywords: 'pasta' },
  { name: 'Paccheri', category: 'Dispensa', keywords: 'pasta' },
  { name: 'Orecchiette', category: 'Dispensa', keywords: 'pasta' },
  { name: 'Trofie', category: 'Dispensa', keywords: 'pasta pesto' },
  { name: 'Conchiglie', category: 'Dispensa', keywords: 'pasta' },
  { name: 'Ditalini', category: 'Dispensa', keywords: 'pasta minestra pastina' },
  { name: 'Tortiglioni', category: 'Dispensa', keywords: 'pasta' },
  { name: 'Bucatini', category: 'Dispensa', keywords: 'pasta amatriciana' },
  { name: 'Linguine', category: 'Dispensa', keywords: 'pasta' },
  { name: 'Tagliatelle', category: 'Dispensa', keywords: 'pasta uovo' },
  { name: 'Cavatappi', category: 'Dispensa', keywords: 'pasta' },
  { name: 'Riso Carnaroli', category: 'Dispensa', keywords: 'risotto' },
  { name: 'Riso Basmati', category: 'Dispensa', keywords: 'riso' },
  { name: 'Passata di pomodoro', category: 'Dispensa', keywords: 'sugo salsa mutti' },
  { name: 'Pomodori pelati', category: 'Dispensa', keywords: 'sugo salsa' },
  { name: 'Pesto alla genovese', category: 'Dispensa', keywords: 'sugo basilico' },
  { name: "Olio extravergine d'oliva", category: 'Dispensa', keywords: 'olio evo condimento' },
  { name: 'Olio di semi', category: 'Dispensa', keywords: 'frittura cucinare' },
  { name: 'Aceto balsamico', category: 'Dispensa', keywords: 'condimento insalata' },
  { name: 'Aceto di mele', category: 'Dispensa', keywords: 'condimento' },
  { name: 'Sale fino', category: 'Dispensa', keywords: 'cucina' },
  { name: 'Sale grosso', category: 'Dispensa', keywords: 'cucina pasta' },
  { name: 'Pepe nero', category: 'Dispensa', keywords: 'spezie' },
  { name: 'Farina 00', category: 'Dispensa', keywords: 'cucina dolci pizza' },
  { name: 'Tonno in scatola', category: 'Dispensa', keywords: 'rio mare pesce' },
  { name: 'Fagioli', category: 'Dispensa', keywords: 'borlotti cannellini legumi' },
  { name: 'Ceci', category: 'Dispensa', keywords: 'legumi' },
  { name: 'Lenticchie', category: 'Dispensa', keywords: 'legumi' },
  { name: 'Mais dolce', category: 'Dispensa', keywords: 'insalata scatola' },
  { name: 'Patatine', category: 'Dispensa', keywords: 'chips snack aperitivo' },
  { name: 'Olive', category: 'Dispensa', keywords: 'verdi nere aperitivo' },
  { name: 'Maionese', category: 'Dispensa', keywords: 'salsa' },
  { name: 'Ketchup', category: 'Dispensa', keywords: 'salsa' },
  { name: 'Dado da brodo', category: 'Dispensa', keywords: 'cucina knorr' },

  // Frigo & Surgelati
  { name: 'Latte', category: 'Frigo & Surgelati', keywords: 'fresco parzialmente scremato intero' },
  { name: 'Uova', category: 'Frigo & Surgelati', keywords: 'fresche gallina' },
  { name: 'Burro', category: 'Frigo & Surgelati', keywords: 'latticini cucina' },
  { name: 'Ricotta', category: 'Frigo & Surgelati', keywords: 'fresca formaggio latticini' },
  { name: 'Mozzarella', category: 'Frigo & Surgelati', keywords: 'fior di latte bufala formaggio' },
  { name: 'Parmigiano Reggiano', category: 'Frigo & Surgelati', keywords: 'grana formaggio' },
  { name: 'Stracchino', category: 'Frigo & Surgelati', keywords: 'formaggio fresco' },
  { name: 'Philadelphia', category: 'Frigo & Surgelati', keywords: 'formaggio spalmabile' },
  { name: 'Sottilette', category: 'Frigo & Surgelati', keywords: 'formaggio toast' },
  { name: 'Panna da cucina', category: 'Frigo & Surgelati', keywords: 'chef condimento' },
  { name: 'Panna fresca', category: 'Frigo & Surgelati', keywords: 'dolci montare' },
  { name: 'Yogurt greco', category: 'Frigo & Surgelati', keywords: 'colazione bianco' },
  { name: 'Yogurt', category: 'Frigo & Surgelati', keywords: 'frutta bianco' },
  { name: 'Pasta sfoglia', category: 'Frigo & Surgelati', keywords: 'rotonda rettangolare torte' },
  { name: 'Prosciutto cotto', category: 'Frigo & Surgelati', keywords: 'affettato salumi' },
  { name: 'Prosciutto crudo', category: 'Frigo & Surgelati', keywords: 'affettato salumi' },
  { name: 'Salame', category: 'Frigo & Surgelati', keywords: 'affettato salumi' },
  { name: 'Speck', category: 'Frigo & Surgelati', keywords: 'affettato salumi' },
  { name: 'Bresaola', category: 'Frigo & Surgelati', keywords: 'affettato salumi' },
  { name: 'Mortadella', category: 'Frigo & Surgelati', keywords: 'affettato salumi' },
  { name: 'Pancetta a cubetti', category: 'Frigo & Surgelati', keywords: 'carbonara affettati' },
  { name: 'Petto di pollo', category: 'Frigo & Surgelati', keywords: 'carne macelleria' },
  { name: 'Carne macinata', category: 'Frigo & Surgelati', keywords: 'ragu manzo polpette' },
  { name: 'Hamburger', category: 'Frigo & Surgelati', keywords: 'carne svizzera' },
  { name: 'Salsiccia', category: 'Frigo & Surgelati', keywords: 'carne maiale' },
  { name: 'Wurstel', category: 'Frigo & Surgelati', keywords: 'carne' },
  { name: 'Salmone affumicato', category: 'Frigo & Surgelati', keywords: 'pesce' },
  { name: 'Piselli surgelati', category: 'Frigo & Surgelati', keywords: 'freezer verdure' },
  { name: 'Spinaci surgelati', category: 'Frigo & Surgelati', keywords: 'freezer verdure' },
  { name: 'Bastoncini di pesce', category: 'Frigo & Surgelati', keywords: 'findus surgelati' },
  { name: 'Gelato', category: 'Frigo & Surgelati', keywords: 'vaschetta coni surgelati' },

  // Colazione & Dolci
  { name: 'Caffè macinato', category: 'Colazione & Dolci', keywords: 'moka lavazza illy' },
  { name: 'Capsule caffè', category: 'Colazione & Dolci', keywords: 'nespresso cialde' },
  { name: 'Biscotti', category: 'Colazione & Dolci', keywords: 'frollini colazione' },
  { name: 'Fette biscottate', category: 'Colazione & Dolci', keywords: 'colazione' },
  { name: 'Cornetti', category: 'Colazione & Dolci', keywords: 'brioche colazione' },
  { name: 'Cereali', category: 'Colazione & Dolci', keywords: 'corn flakes colazione' },
  { name: 'Marmellata', category: 'Colazione & Dolci', keywords: 'confettura fragole albicocche' },
  { name: 'Miele', category: 'Colazione & Dolci', keywords: 'millefiori acacia' },
  { name: 'Nutella', category: 'Colazione & Dolci', keywords: 'crema nocciole spalmabile' },
  { name: 'Cioccolato fondente', category: 'Colazione & Dolci', keywords: 'tavoletta dolci' },
  { name: 'Zucchero', category: 'Colazione & Dolci', keywords: 'bianco canna' },
  { name: 'Lievito per dolci', category: 'Colazione & Dolci', keywords: 'paneangeli torte' },
  { name: 'Camomilla', category: 'Colazione & Dolci', keywords: 'tisana infuso' },
  { name: 'Mandorle', category: 'Colazione & Dolci', keywords: 'frutta secca' },
  { name: 'Noci', category: 'Colazione & Dolci', keywords: 'frutta secca' },

  // Frutta & Verdura
  { name: 'Mele', category: 'Frutta & Verdura', keywords: 'frutta mela' },
  { name: 'Mele Golden', category: 'Frutta & Verdura', keywords: 'frutta mela gialle' },
  { name: 'Mele Fuji', category: 'Frutta & Verdura', keywords: 'frutta mela rosse' },
  { name: 'Pere', category: 'Frutta & Verdura', keywords: 'frutta pera abate' },
  { name: 'Banane', category: 'Frutta & Verdura', keywords: 'frutta banana' },
  { name: 'Arance', category: 'Frutta & Verdura', keywords: 'frutta' },
  { name: 'Limoni', category: 'Frutta & Verdura', keywords: 'frutta' },
  { name: 'Fragole', category: 'Frutta & Verdura', keywords: 'frutta' },
  { name: 'Insalata', category: 'Frutta & Verdura', keywords: 'lattuga rucola' },
  { name: 'Pomodori', category: 'Frutta & Verdura', keywords: 'ciliegino datterino insalata' },
  { name: 'Zucchine', category: 'Frutta & Verdura', keywords: 'verdura' },
  { name: 'Patate', category: 'Frutta & Verdura', keywords: 'verdura' },
  { name: 'Carote', category: 'Frutta & Verdura', keywords: 'verdura' },
  { name: 'Cipolle', category: 'Frutta & Verdura', keywords: 'dorate rosse bianche verdura soffritto' },
  { name: 'Cipolle dorate', category: 'Frutta & Verdura', keywords: 'cipolla gialla soffritto verdura' },
  { name: 'Cipolle rosse', category: 'Frutta & Verdura', keywords: 'cipolla tropea insalata verdura' },
  { name: 'Cipolline', category: 'Frutta & Verdura', keywords: 'borettane cipolla agrodolce verdura' },
  { name: 'Cipollotti', category: 'Frutta & Verdura', keywords: 'cipollotto freschi verdura' },
  { name: 'Erba cipollina', category: 'Frutta & Verdura', keywords: 'erbe aromatiche fresco' },
  { name: 'Scalogno', category: 'Frutta & Verdura', keywords: 'cipolla soffritto verdura' },
  { name: 'Porri', category: 'Frutta & Verdura', keywords: 'porro cipolla zuppa verdura' },
  { name: 'Aglio', category: 'Frutta & Verdura', keywords: 'verdura' },
  { name: 'Peperoni', category: 'Frutta & Verdura', keywords: 'verdura' },
  { name: 'Melanzane', category: 'Frutta & Verdura', keywords: 'verdura' },
  { name: 'Funghi', category: 'Frutta & Verdura', keywords: 'champignon verdura' },
  { name: 'Basilico', category: 'Frutta & Verdura', keywords: 'fresco erbe' },
  { name: 'Prezzemolo', category: 'Frutta & Verdura', keywords: 'fresco erbe' },

  // Bevande
  { name: 'Acqua naturale', category: 'Bevande', keywords: 'bottiglie cassa' },
  { name: 'Acqua frizzante', category: 'Bevande', keywords: 'bottiglie cassa' },
  { name: 'Succo di frutta', category: 'Bevande', keywords: 'arancia pera pesca ace' },
  { name: 'Succo di mela', category: 'Bevande', keywords: 'succo frutta mele' },
  { name: 'Coca-Cola', category: 'Bevande', keywords: 'bibita cola' },
  { name: 'Birra', category: 'Bevande', keywords: 'bottiglia lattina' },
  { name: 'Vino rosso', category: 'Bevande', keywords: 'bottiglia' },
  { name: 'Vino bianco', category: 'Bevande', keywords: 'bottiglia' },
  { name: 'Prosecco', category: 'Bevande', keywords: 'spumante' },
  { name: 'Tè freddo', category: 'Bevande', keywords: 'pesca limone estathe' },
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
      if (normQuery.length >= 3 && t.startsWith(normQuery)) return true;
      return queryTokens.some(
        (qt) =>
          (qt.length >= 3 && t.startsWith(qt)) ||
          (t.length >= 4 && qt.startsWith(t)) ||
          (qt.length >= 5 && t.length >= 4 && damerauLevenshtein(qt, t) <= 1)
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
  if (areGroceryNamesEquivalent(normName, normQuery)) {
    return { score: 960, matchKind: 'exact' };
  }
  if (normName.startsWith(normQuery)) {
    return { score: 900, matchKind: 'prefix' };
  }

  const nameTokens = tokenize(normName);
  const queryTokens = tokenize(normQuery);
  const haystackTokens = tokenize(haystack);

  // Word prefix in name (e.g. "biscott" matches "fette biscottate", "cipo" matches "erba cipollina")
  if (nameTokens.some((wt) => wt.startsWith(normQuery))) {
    return { score: 840, matchKind: 'prefix' };
  }

  // Exact word equivalence inside multi-word names (e.g. "mela" matches "Succo di mela" / "Aceto di mele")
  if (queryTokens.length === 1 && nameTokens.some((wt) => areItalianWordsEquivalent(normQuery, wt))) {
    return { score: 820, matchKind: 'prefix' };
  }

  if (normQuery.length >= 5 && normName.includes(normQuery)) {
    return { score: 780, matchKind: 'contains' };
  }

  // Stemmed & multi-token match (token-prefix and safe typo tolerance on 5+ char tokens)
  if (queryTokens.length > 0) {
    const allTokensHit = queryTokens.every((qt) => {
      const qStem = stemItalianGroceryWord(qt);
      if (
        haystackTokens.some(
          (ht) =>
            ht.startsWith(qt) ||
            areItalianWordsEquivalent(qt, ht) ||
            (qStem.length >= 4 && ht.startsWith(qStem))
        )
      ) {
        return true;
      }
      // Fuzzy typo tolerance only on 5+ char words to avoid false positives like "mela" -> "gela(to)" / "pela(ti)"
      if (qt.length >= 5) {
        const maxDist = qt.length >= 8 ? 2 : 1;
        return nameTokens.some((wt) => {
          if (Math.abs(qt.length - wt.length) <= maxDist && damerauLevenshtein(qt, wt) <= maxDist) {
            return true;
          }
          if (wt.length > qt.length + 1 && qt[0] === wt[0]) {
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
          nameTokens.some(
            (wt) =>
              wt.startsWith(qt) ||
              areItalianWordsEquivalent(qt, wt) ||
              (qStem.length >= 4 && wt.startsWith(qStem))
          ) ||
          (qt.length >= 5 &&
            nameTokens.some(
              (wt) =>
                (Math.abs(qt.length - wt.length) <= 1 && damerauLevenshtein(qt, wt) <= 1) ||
                (wt.length > qt.length + 1 &&
                  qt[0] === wt[0] &&
                  damerauLevenshtein(qt, wt.slice(0, qt.length)) <= 1)
            ))
        );
      });
      return {
        score: allInName ? 680 : 520,
        matchKind: 'smart',
      };
    }
  }

  // Category/Notes token match (or 5+ char substring)
  const metaTokens = tokenize(`${normCategory} ${normNotes}`);
  if (
    metaTokens.some((mt) => mt.startsWith(normQuery) || areItalianWordsEquivalent(normQuery, mt)) ||
    (normQuery.length >= 5 && (normCategory.includes(normQuery) || normNotes.includes(normQuery)))
  ) {
    return { score: 450, matchKind: 'smart' };
  }

  // Semantic culinary cluster expansion (e.g. "biscott" -> "Gocciole", "Pan di Stelle", "Wafer", "Fette biscottate")
  if (semanticMembers.length > 0) {
    const matchesSemantic = semanticMembers.some(
      (member) => normName === member || nameTokens.includes(member) || normName.startsWith(`${member} `)
    );
    if (matchesSemantic) {
      return { score: 380, matchKind: 'smart' };
    }
  }

  return null;
}

export interface SmartSuggestionItem {
  name: string;
  category: string;
  score: number;
  nonFood?: boolean;
  buyPlace?: string;
}

export interface SmartSearchResults {
  catalogMatches: Array<{ product: GroceryProduct; meta: SmartSearchMatchMeta }>;
  quickMatches: Array<{ item: QuickGroceryItem; meta: SmartSearchMatchMeta }>;
  suggestions: SmartSuggestionItem[];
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
      suggestions: [],
      exactCatalogMatch: null,
      exactQuickMatch: null,
    };
  }

  const queryTokens = tokenize(normQuery);
  const semanticMembers = getSemanticExpansions(normQuery, queryTokens);
  const existingNormNames = new Set<string>();

  let exactCatalogMatch: GroceryProduct | null = null;
  const catalogMatches: Array<{ product: GroceryProduct; meta: SmartSearchMatchMeta }> = [];

  for (const product of products) {
    const normProductName = normalizeGroceryText(product.name);
    existingNormNames.add(normProductName);
    if (normProductName === normQuery) {
      exactCatalogMatch = product;
    } else if (!exactCatalogMatch && areGroceryNamesEquivalent(product.name, rawQuery)) {
      exactCatalogMatch = product;
    }
    const placeSearchTokens = [
      product.notes,
      product.buyPlace,
      ...(product.placePrices?.map((p) => p.place) ?? []),
    ]
      .filter(Boolean)
      .join(' ');
    const meta = scoreGrocerySearchCandidate(
      product.name,
      product.category,
      placeSearchTokens || undefined,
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
    const normQuickName = normalizeGroceryText(item.name);
    existingNormNames.add(normQuickName);
    if (normQuickName === normQuery) {
      exactQuickMatch = item;
    } else if (!exactQuickMatch && areGroceryNamesEquivalent(item.name, rawQuery)) {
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

  const suggestions: SmartSuggestionItem[] = [];
  if (normQuery.length >= 2) {
    const existingList = Array.from(existingNormNames);
    for (const seed of COMMON_GROCERY_SUGGESTIONS) {
      const normSeedName = normalizeGroceryText(seed.name);
      if (
        existingNormNames.has(normSeedName) ||
        existingList.some((existing) => areGroceryNamesEquivalent(existing, normSeedName))
      ) {
        continue;
      }
      const meta = scoreGrocerySearchCandidate(
        seed.name,
        seed.category,
        seed.keywords,
        rawQuery,
        semanticMembers
      );
      if (meta) {
        const nf = seed.nonFood ? { nonFood: true, defaultPlace: seed.buyPlace || 'Dove capita' } : inferNonFoodDefaults(seed.name);
        suggestions.push({
          name: seed.name,
          category: seed.category,
          score: meta.score,
          ...(nf.nonFood ? { nonFood: true, buyPlace: seed.buyPlace || nf.defaultPlace } : {}),
        });
      }
    }

    suggestions.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.name.localeCompare(b.name, 'it', { sensitivity: 'base' });
    });
  }

  return {
    catalogMatches,
    quickMatches,
    suggestions: suggestions.slice(0, 9),
    exactCatalogMatch,
    exactQuickMatch,
  };
}
