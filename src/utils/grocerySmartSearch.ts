import { GroceryProduct } from '../types/home';
import {
  QuickGroceryItem,
  SeparateProductOrigin,
  VirtualBrandGroup,
  findClassicVariantForProduct,
} from './carGroceryStore';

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
  calzettone: 'calzettoni',
  mutanda: 'mutande',
  reggiseno: 'reggiseni',
  canottiera: 'canottiere',
  canotta: 'canotte',
  pigiama: 'pigiami',
  maglietta: 'magliette',
  maglione: 'maglioni',
  maglia: 'maglie',
  camicia: 'camicie',
  camicetta: 'camicette',
  felpa: 'felpe',
  pantaloncino: 'pantaloncini',
  gonna: 'gonne',
  vestito: 'vestiti',
  abito: 'abiti',
  giacca: 'giacche',
  giubbotto: 'giubbotti',
  cappotto: 'cappotti',
  cappello: 'cappelli',
  cappellino: 'cappellini',
  berretto: 'berretti',
  sciarpa: 'sciarpe',
  guanto: 'guanti',
  cintura: 'cinture',
  costume: 'costumi',
  scarpa: 'scarpe',
  stivale: 'stivali',
  sandalo: 'sandali',
  ciabatta: 'ciabatte',
  pantofola: 'pantofole',
  spazzolino: 'spazzolini',
  rasoio: 'rasoi',
  cerotto: 'cerotti',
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
  barbabietola: 'barbabietole',
  finferlo: 'finferli',
  porcino: 'porcini',
  tartufo: 'tartufi',
  anacardo: 'anacardi',
  pinolo: 'pinoli',
  savoiardo: 'savoiardi',
  pavesino: 'pavesini',
  crostatina: 'crostatine',
  cannellone: 'cannelloni',
  spiedino: 'spiedini',
  cotoletta: 'cotolette',
  mazzancolla: 'mazzancolle',
  scampo: 'scampi',
  triglia: 'triglie',
  tellina: 'telline',
  ostrica: 'ostriche',
  calamaro: 'calamari',
  seppia: 'seppie',
  cicerchia: 'cicerchie',
  lupino: 'lupini',
  cardoncello: 'cardoncelli',
  cardo: 'cardi',
  bergamotto: 'bergamotti',
  litchi: 'litchi',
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
  if (word === 'pigiama' || word === 'pigiami') {
    forms.add('pigiama');
    forms.add('pigiami');
    return Array.from(forms);
  }
  if (
    word === 'classico' ||
    word === 'classica' ||
    word === 'classici' ||
    word === 'classiche'
  ) {
    forms.add('adj:classico');
    return Array.from(forms);
  }

  if (word.length < 4) return [word];

  // Feminine -ca/-che (prefix fk:), -ga/-ghe (prefix fg:), -cia/-ce (prefix fc:), -gia/-gie (prefix fgi:)
  // Separate prefixes prevent masculine -ce/-ci (e.g. pesce/pesci) from matching feminine -ca/-che (pesca/pesche).
  if (word.endsWith('che') && word.length >= 5) {
    forms.add(`fk:${word.slice(0, -3)}c`);
  } else if (word.endsWith('ca') && word.length >= 4) {
    forms.add(`fk:${word.slice(0, -2)}c`);
  } else if (word.endsWith('ghe') && word.length >= 5) {
    forms.add(`fg:${word.slice(0, -3)}g`);
  } else if (word.endsWith('ga') && word.length >= 4) {
    forms.add(`fg:${word.slice(0, -2)}g`);
  } else if (word.endsWith('cia') && word.length >= 5) {
    forms.add(`fc:${word.slice(0, -3)}c`);
  } else if (word.endsWith('cie') && word.length >= 5) {
    forms.add(`fc:${word.slice(0, -3)}c`);
  } else if (word.endsWith('gia') && word.length >= 5) {
    forms.add(`fgi:${word.slice(0, -3)}g`);
  } else if (word.endsWith('gie') && word.length >= 5) {
    forms.add(`fgi:${word.slice(0, -3)}g`);
  } else if (word.endsWith('ce') && word.length >= 5) {
    forms.add(`fc:${word.slice(0, -2)}c`);
  } else if (word.endsWith('ge') && word.length >= 5) {
    forms.add(`fgi:${word.slice(0, -2)}g`);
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

const NON_EQUIVALENT_ITALIAN_PAIRS = new Set<string>(
  [
    'sedani|sedano',
    'penna|penne',
    'latta|latte',
    'pasta|pasti',
    'pasta|pasto',
    'paste|pasti',
    'sala|sale',
    'colla|colle',
    'colla|cola',
    'peste|pesto',
    'mela|melo',
    'mele|melo',
    'pera|pero',
    'pere|pero',
    'torta|torto',
    'torte|torti',
    'pesca|pesce',
    'pesce|pesche',
    'pesca|pesci',
    'pesche|pesci',
    'pesca|pescheria',
    'pesche|pescheria',
    'panna|pane',
    'panna|pani',
    'pane|panne',
    'canna|cane',
    'cane|canne',
    'cane|carne',
    'cani|carni',
    'rosa|roso',
    'rose|rosi',
    'fava|favo',
    'ceca|ceci',
    'ceca|cece',
    'noce|noca',
    'fica|fichi',
    'fica|fico',
    'porta|porto',
    'calamari|calamarata',
    'calamaro|calamarata',
    'macine|macinato',
    'macina|macinato',
    'polo|pollo',
    'cappello|capello',
    'cappelli|capelli',
    'cappello|capelli',
    'cappelli|capello',
    'tuta|tutto',
    'tuta|tutti',
    'tuta|tutte',
    'tute|tutte',
    'tute|tutti',
    'gonna|gomma',
    'calza|calce',
    'abito|abitare',
    'felpa|fesa',
  ].map((entry) => {
    const [x, y] = entry.split('|');
    return x < y ? `${x}|${y}` : `${y}|${x}`;
  })
);

function areNonEquivalentItalianPair(a: string, b: string): boolean {
  if (!a || !b || a === b) return false;
  const pairKey = a < b ? `${a}|${b}` : `${b}|${a}`;
  return NON_EQUIVALENT_ITALIAN_PAIRS.has(pairKey);
}

export function areItalianWordsEquivalent(a: string, b: string): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  if (areNonEquivalentItalianPair(a, b)) return false;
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
  if (
    word === 'classico' ||
    word === 'classica' ||
    word === 'classici' ||
    word === 'classiche'
  ) {
    return 'classic';
  }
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
    triggers: ['biscott', 'biscotti', 'biscotto', 'fette biscottate', 'togo', 'mikado'],
    members: [
      'biscotti',
      'fette biscottate',
      'gocciole',
      'macine',
      'pan di stelle',
      'oro saiwa',
      'oro ciok',
      'abbracci',
      'digestive',
      'togo',
      'mikado',
      'pavesini',
      'savoiardi',
      'wafer',
      'loacker',
      'novellini',
      'tarallucci',
      'galletti',
      'campagnole',
      'molinetti',
      'ritornelli',
      'nascondini',
      'baiocchi',
      'cuor di mela',
      'settembrini',
      'scacchieri',
      'batticuori',
      'spicchi di sole',
      'rigoli',
      'cioccograno',
      'ringo',
      'oreo',
      'grisbi',
      'gallette',
    ],
  },
  {
    triggers: ['colazione', 'dolc', 'merend', 'kinder'],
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
      'crostatine',
      'flauti',
      'saccottini',
      'buondi',
      'fiesta',
      'kinder brioss',
      'kinder delice',
      'kinder fetta al latte',
      'kinder pingui',
      'kinder bueno',
      'duplo',
      'togo',
      'mikado',
      'merendine',
    ],
  },
  {
    triggers: ['pasta', 'pastasciutta', 'pastina'],
    members: [
      'pasta',
      'pasta mista',
      'spaghetti',
      'spaghettini',
      'penne',
      'penne rigate',
      'fusilli',
      'rigatoni',
      'farfalle',
      'maccheroni',
      'mezze maniche',
      'sedani',
      'sedani rigati',
      'sedanini',
      'paccheri',
      'calamarata',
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
      'cavatelli',
      'strozzapreti',
      'orecchiette',
      'tortellini',
      'tortelloni',
      'ravioli',
      'agnolotti',
      'gnocchi',
      'lasagne',
      'cannelloni',
      'pizzoccheri',
    ],
  },
  {
    triggers: ['formagg', 'lattic'],
    members: [
      'parmigiano',
      'grana',
      'pecorino',
      'mozzarella',
      'burrata',
      'stracciatella',
      'ricotta',
      'mascarpone',
      'philadelphia',
      'spalmabile',
      'stracchino',
      'crescenza',
      'robiola',
      'squacquerone',
      'provola',
      'provolone',
      'scamorza',
      'caciocavallo',
      'sottilette',
      'brie',
      'camembert',
      'taleggio',
      'toma',
      'montasio',
      'primo sale',
      'feta',
      'gorgonzola',
      'roquefort',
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
    triggers: ['salum', 'affettat', 'prosciutt', 'salam'],
    members: [
      'prosciutto cotto',
      'prosciutto crudo',
      'salame',
      'soppressata',
      'speck',
      'bresaola',
      'mortadella',
      'pancetta',
      'bacon',
      'guanciale',
      'fesa di tacchino',
      'coppa',
      'culatello',
      'nduja',
      'porchetta',
      'lardo',
      'cotechino',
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
      'costata',
      'filetto',
      'tagliata',
      'arista',
      'spezzatino',
      'costine',
      'cotoletta',
      'fettine',
      'arrosticini',
      'spiedini',
      'polpette',
      'trippa',
    ],
  },
  {
    triggers: ['pesce', 'pesci', 'pescheria'],
    members: [
      'tonno',
      'salmone',
      'pesce spada',
      'merluzzo',
      'platessa',
      'sogliola',
      'orata',
      'branzino',
      'gamberi',
      'calamari',
      'polpo',
      'vongole',
      'cozze',
      'acciughe',
      'alici',
      'sgombro',
      'trota',
      'baccala',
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
      'carta da forno',
      'carta per stampante',
      'fogli a4',
      'pellicola',
      'alluminio',
      'sacchetti',
    ],
  },
  {
    triggers: [
      'cancelleria',
      'scrivere',
      'penna',
      'penne',
      'biro',
      'scuola',
      'ufficio',
      'matit',
      'evidenziator',
      'quadern',
      'pennarell',
    ],
    members: [
      'penne biro',
      'penne a sfera',
      'penne gel',
      'penne cancellabili',
      'pennarelli',
      'evidenziatori',
      'matite',
      'quaderni',
      'fogli a4',
      'carta per stampante',
      'post it',
      'gomma da cancellare',
      'temperamatite',
      'correttore',
      'righello',
      'raccoglitori',
      'buste trasparenti',
      'penna usb',
      'colla stick',
      'scotch trasparente',
      'forbici',
    ],
  },
  {
    triggers: ['gomm', 'gomma', 'gomme', 'chewing'],
    members: ['gomma da cancellare', 'gomme da masticare'],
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
    triggers: ['biancher', 'intim', 'mutand', 'slip', 'boxer', 'reggisen', 'canottier', 'pigiam', 'calz', 'collant'],
    members: [
      'mutande',
      'boxer',
      'slip',
      'reggiseno',
      'canottiere',
      'intimo',
      'calzini',
      'calze',
      'calzini sportivi',
      'collant',
      'pigiama',
    ],
  },
  {
    triggers: ['magl', 'tshirt', 't shirt', 'polo', 'felp', 'camic', 'cardigan', 'pullover'],
    members: [
      'magliette',
      't-shirt',
      'maglioni',
      'maglie',
      'maglie termiche',
      'polo',
      'felpe',
      'cardigan',
      'camicie',
      'camicette',
      'canottiere',
    ],
  },
  {
    triggers: ['jeans', 'pantalon', 'pantalonc', 'shorts', 'legging', 'gonn', 'tuta', 'tute'],
    members: ['jeans', 'pantaloni', 'pantaloncini', 'leggings', 'tuta', 'gonne'],
  },
  {
    triggers: ['giacc', 'giubbott', 'cappott', 'piumin', 'cappello', 'cappelli', 'cappellino', 'berrett', 'sciarp', 'guant', 'cintur', 'costum'],
    members: [
      'giacca',
      'giubbotto',
      'cappotto',
      'cappello',
      'berretto',
      'sciarpa',
      'guanti invernali',
      'cintura',
      'costume da bagno',
    ],
  },
  {
    triggers: ['scarp', 'sneaker', 'stival', 'sandal', 'ciabatt', 'pantofol', 'calzatur'],
    members: ['scarpe', 'sneakers', 'stivali', 'sandali', 'ciabatte', 'pantofole'],
  },
  {
    triggers: ['abbigliam', 'vestit', 'abito', 'abiti', 'indoss', 'guardarob', 'armadi'],
    members: [
      'magliette',
      't-shirt',
      'maglioni',
      'polo',
      'felpe',
      'camicie',
      'jeans',
      'pantaloni',
      'giacca',
      'cappotto',
      'vestiti',
      'gonne',
      'mutande',
      'calzini',
      'scarpe',
    ],
  },
  {
    triggers: ['spray', 'bombolett', 'svitol', 'wd40'],
    members: ['spray lubrificante', 'spray sbloccante wd 40', 'spray igienizzante', 'spray multiuso'],
  },
  {
    triggers: ['fung', 'porcin', 'finferl'],
    members: ['funghi champignon', 'funghi porcini', 'funghi finferli', 'funghi pleurotus', 'tartufo'],
  },
  {
    triggers: ['spezi', 'arom', 'erbe'],
    members: ['pepe nero', 'paprika', 'curry', 'curcuma', 'cannella', 'noce moscata', 'zafferano', 'origano', 'basilico', 'rosmarino', 'salvia', 'timo', 'prezzemolo', 'menta'],
  },
  {
    triggers: ['esotic', 'tropical'],
    members: ['avocado', 'mango', 'papaya', 'ananas', 'cocco', 'kiwi', 'lime', 'zenzero'],
  },
  {
    triggers: ['etnic', 'oriental', 'sushi', 'poke', 'vegan', 'proteine vegetali'],
    members: ['tofu', 'tempeh', 'seitan', 'edamame', 'salsa di soia', 'hummus', 'tahina', 'riso basmati', 'avocado', 'salmone', 'zenzero', 'cous cous', 'quinoa', 'bulgur'],
  },
  {
    triggers: ['mollusch', 'crostac', 'frutti di mare', 'scoglio'],
    members: ['cozze', 'vongole', 'ostriche', 'gamberi', 'mazzancolle', 'scampi', 'calamari', 'seppie', 'polpo', 'misto scoglio'],
  },
  {
    triggers: ['pet', 'cane', 'gatto', 'animal'],
    members: ['croccantini gatto', 'croccantini cane', 'lettiera gatto'],
  },
  {
    triggers: ['music', 'suon', 'strument', 'metr', 'tempo'],
    members: ['metronomo', 'accordatore', 'leggio', 'spartiti', 'metro a nastro'],
  },
  {
    triggers: ['cucin', 'pentol', 'padell', 'piatt', 'stovigli', 'tavol', 'utensil', 'posat'],
    members: [
      'padella',
      'pentola',
      'moka',
      'tostapane',
      'bollitore',
      'mestolo',
      'cucchiarella',
      'forchetta',
      'coltello da cucina',
      'cucchiaio',
      'posate',
      'tagliere',
      'grattugia',
      'colapasta',
      'piatti',
      'bicchieri',
      'tazze',
      'tovaglia',
    ],
  },
];

const FOOD_EXCEPTION_RE =
  /\b(panna\s+spray|colla\s+di\s+pesce|al\s+profumo\s+di|pane\s+ciabatta|ciabatta\s+(?:di\s+pane|artigianale|rustica|integrale)|senatore\s+cappelli|capelli\s+d\s*angelo|gomm[ae]\s+da\s+masticare|fiori\s+di\s+zucca|fior\s+di\s+latte|fiordilatte|pasta\s+(?:sfoglia|frolla|brise\w*)|in\s+padella|in\s+teglia|caffe(?:\s+\w+)*\s+moka|moka\s+caffe)\b/;

const SUPERMARKET_HOUSEHOLD_RE =
  /\b(detersiv\w*|candeggina|varechina|amuchina|ammorbidente|sgrassatore|lavastoviglie|lavapiatti|pastigli\w*\s+(?:lavastoviglie|lavatrice)|capsul\w*\s+(?:lavatrice|lavastoviglie)|brillantante|anticalcare|viakal|lysoform|svelto|pril|dixan|dash|finish|fairy|sapon\w*|shampoo|balsamo|bagnoschiuma|bagnodoccia|docciaschiuma|dentifricio|spazzolin\w*|collutorio|filo\s+interdentale|deodorante(?!(?:\s+ambiente|\s+auto))|rasoi[io]?|lamett\w*|strisc\w*\s+(?:depilator\w*|cerett\w*)|cerett\w*|cera\s+depilator\w*|assorbent\w*|salviette|dischetti|cotone|cotton\s+fioc|crema\s+(?:corpo|viso|mani|solare|idratante|depilatoria)|olio\s+(?:corpo|viso|capelli|solare|abbronzante|massaggio)|latte\s+(?:detergente|corpo|solare)|acqua\s+(?:micellare|di\s+rose)|carta\s+(?:igienica|da\s+forno|forno|assorbente|casa)|scottex|rotolon[ie]?|tovagliol[io]?|fazzolett[io]?|tovagliett\w*|pellicol[ae]?|alluminio|stagnola|piatti\s+di\s+carta|bicchieri\s+di\s+carta|spugn[ae]?|pagliett[ae]?|panno\s+microfibra|sacch[io]|sacchett[io]|spazzatur[ae]|immondizi[ae]|pattum\w*|profumator[ei]|profumabiancheria|profuma\s*(?:biancheria|armadi|cassetti|vestiti|bucato))\b/;

const EXPLICIT_NON_FOOD_RE =
  /\b(metronom\w*|accordator\w*|leggio|chitarr\w*|pianofort\w*|piano\s+elettrico|tastiera\s+musicale|violin\w*|violoncell\w*|flaut\w*\s+(?:dolce|traverso)|armonica|ukulele|spartit\w*|plettro|plettri|corde\s+(?:chitarra|violino|basso)|bacchette\s+batteria|batteria\s+musicale|piatti\s+batteria|diapason|microfono|cassa\s+(?:bluetooth|audio)|speaker|orologi\w*|svegli[ae]|cronometro|timer(?:\s+cucina)?|smartwatch|macchina\s+(?:del|da|per)\s+caffe|tostapane|frullatore|minipimer|mixer|friggitrice(?:\s+ad\s+aria)?|bollitore|ferro\s+da\s+stiro|aspirapolvere|phon|asciugacapelli|piastra\s+capelli|bilancia(?:\s+(?:cucina|pesapersone))?|ventilatore|stufetta|umidificatore|microonde|spremiagrumi|impastatrice|padell\w*|pentol\w*|casseruol\w*|coperch[io]+|bollilatte|tegli\w*|tortier\w*|stampo\s+(?:torte|dolci|muffin|plumcake)|wok|bistecchiera|crepier\w*|colapasta|scolapasta|colin[io]|setacci[io]?|imbut[io]|grattugi[ae]|pelapatate|taglier[ei]|mestol\w*|schiumarol\w*|cucchiarell\w*|cucchiaio\s+di\s+legno|mescol\w*|spatol\w*(?:\s+(?:da\s+|per\s+)?(?:cucina|legno|silicone|dolci|torte|pasticceria))?|palett[ae](?!\s+di\s+(?:maiale|suino))|palettin\w*|mattarell\w*|spianatoi[ae]|silpat|frust[ae]\s+(?:da\s+)?cucina|frustin[io]|sbattitore\s+manuale|pinz[ae]\s+(?:da\s+)?(?:cucina|griglia|ghiaccio)|apriscatol\w*|apribottigli\w*|levatapp[io]|schiaccianoc\w*|batticarne|spremiaglio|piatt[io](?!\s+di\s+carta)|piattin[io]|bicchier[ei](?!\s+di\s+carta)|calic[ei]|tazz[ae]|tazzin[ae]|mug|posat\w*|servizio\s+posate|forchett\w*|cucchia[io]+|cucchiain\w*|coltell[io]|mannai[ae]|trinciante|insalatier[ae]|zuppier[ae]|vasso[io]+|caraff[ae]|brocc[ae]|borracci[ae]|thermos|schiscett\w*|portapranzo|tupperware|contenitor[ei]\s+(?:aliment\w*|vetro|plastica|cucina)|barattol[io]\s+(?:vetro|ermetic\w*|vuot\w*|cucina)|caffettier\w*|candel\w*|lumin[io]|incenso|diffusore(?:\s+(?:ambiente|oli|bastoncini))?|profumator[ei]|profumabiancheria|profuma\s*(?:biancheria|armadi|cassetti|vestiti|bucato)|profum[io](?!(?:\s+di)?\s+(?:tartufo|bosco|agrumi|funghi))|eau\s+de\s+(?:parfum|toilette)|acqua\s+di\s+colonia|deodorante\s+ambiente|assorbiodori|asciugaman\w*|telo\s+(?:mare|bagno|doccia)|accappatoio|lenzuol[ao]|federa|federe|copert[ae]|plaid|piumino|cuscin[io]|tovagli[ae]|strofinacc\w*|canovacc\w*|tappet[io]|tappetin[io]|tend[ae](?:\s+(?:casa|doccia|sole))?|presine|guant[io]|piant[ae]|vas[oi]\s+(?:per\s+)?(?:piante|fiori|terracotta|ceramica)|fiorier\w*|portavaso|sottovaso|fior[ei](?!\s+di\s+(?:zucca|latte))|orchide\w*|geran\w*|cactus|bonsai|terriccio|concime(?:\s+(?:per\s+)?piante)?|innaffiatoio|annaffiatoio|zain[io]|zainett[io]|bors[ae](?:\s+(?:frigo|spesa|mare|pelle|sport))?|borson[ei]|valigi[ae]|trolley|marsupio|portafogli[io]?|astucci[io]|libr[io]|romanz[io]|fumett[io]|manga|rivist[ae]|settimana\s+enigmistica|cruciverba|puzzle|gioco\s+da\s+tavolo|carte\s+da\s+gioco|mazzo\s+di\s+carte|scotch(?:\s+\w+)*|nastro(?:\s+(?:adesivo|carta|isolante|americano|pacchi|biadesivo))?|biadesivo|mascheratura|carta\s+gommata|carta\s+(?:per\s+)?stampant\w*|carta\s+a[345]|fogli(?:\s+a[345])?|risma|colla(?!\s+di\s+pesce)(?:\s+(?:stick|vinilica|rapida))?|supercolla|attack|vinavil|silicone|stucco|penn[ae]\s+(?:biro|bic|a\s+sfera|gel|stilograf\w*|cancellabil\w*|colorat\w*|touch|da\s+scrivere|nere?|blu|ross[ae]|verd[ei]|ufficio|scuola)|penn[ae]\s+d[ai]\s+scrivere|penna(?!\s+(?:rigate|all\s*arrabbiata|pesto|sugo))|biro|pennarell\w*|evidenziator\w*|matit[ae]|pastell\w*|gessett\w*|bianchett\w*|correttor\w*|temperamatit\w*|gomm[ae]\s+(?:da|per)\s+cancellare|quadern[io]|bloc\s*notes|block\s*notes|agenda|diario|post\s*it|righell[io]|buste\s+(?:trasparenti|forate|portadocumenti)|cartellin[ae]|raccoglitor\w*|cancelleria|calzin[io]?|calz[ae]|collant|fantasmin[io]|calzetton[ei]|intimo|biancheria(?:\s+intima)?|mutand\w*|slip|boxer|perizoma|culotte|reggisen[io]|brassiere|bralette|canottier\w*|canott[ae]|pigiam[ai]|camicia\s+da\s+notte|costum[ei](?:\s+da\s+bagno)?|bikini|polo|camici[ae]|camicie|camicett[ae]|blus[ae]|maglion[ei]|pullover|cardigan|dolcevita|felp[ae]|magliett\w*|t\s*shirt|magli[ae](?:\s+\w+)*|lupett[io]|crop\s+top|top\s+(?:donna|sportiv\w*|cotone|intimo)|jeans|denim|pantaloncin[io]|pantalon[ei]|shorts|leggings|pantacollant|tut[ae]|calzamagli[ae]|gonn[ae]|minigonn[ae]|vestit[io]|abit[io]|prendisole|tubin[io]|giacc[ae]|giubbott[io]|giubott[io]|cappott[io]|impermeabil[ei]|trench|k\s*way|smanicat[io]|gilet|cappello|cappelli(?!\s*(?:senatore|d\s*angelo))|cappellin[io]|berrett[io]|basco|cuffia(?:\s+(?:da\s+)?(?:lana|invernale|piscina))?|sciarp[ae]|scaldacollo|foulard|bandan[ae]|cintur[ae]|scarp[ae]|sneakers|stival\w*|sandal\w*|infradito|mocassin\w*|anfibi|scarpon\w*|scarpin\w*|pantofol[ae]|ciabatt[ae]|ciabatta\s+elettrica|spray|bombolett\w*|wd\s*40|svitol|lubrificant\w*|sbloccant\w*|insetticida|olio\s+(?:motore|lubrificante|freni|catena)|pasta\s+(?:lavamani|abrasiva|termica|sigillante)|acqua\s+(?:distillata|demineralizzata|ossigenata)|cerott\w*|tachipirina|ibuprofene|aspirina|paracetamolo|termometro|benda|garza|saturimetro|sfigmomanometro|croccantin\w*|lettiera|cibo\s+(?:per\s+)?(?:can[ei]|gatt[io])|pil[ae]|batteri[ae]|lampadin\w*|farett[io]|tubo\s+led|torci[ae]|vit[ei]|chiod[io]|tassell[io]|cacciavit\w*|martell\w*|pinz[ae]|chiave\s+inglese|trapano|livella|metro(?:\s+(?:a\s+nastro|pieghevole))?|forbic[ei]|taglierin\w*|fascett[ae]|accendin\w*|fiammifer\w*|ombrell\w*|cav[oi]\s+usb|chiavetta\s+usb|caricabatter\w*|adattator\w*|prolung\w*|multipres\w*|cuffi[ae]|auricolar\w*|mouse|tastiera|power\s*bank|hard\s+disk|sd\s*card|lucchett\w*|tergicristall\w*|spazzole\s+auto|antigelo|adblue|casco|camera\s+d\s*aria|catena\s+bici)\b/;

export function inferGroceryCategory(rawName: string): string | null {
  const t = normalizeGroceryText(rawName);
  if (t.length < 2) return null;

  // Non-food & stationery homonyms, houseware, instruments & personal/hardware overrides win first
  if (
    (!FOOD_EXCEPTION_RE.test(t) && EXPLICIT_NON_FOOD_RE.test(t)) ||
    (t === 'moka') ||
    (/\bmoka\b/.test(t) && !/\bcaffe\b/.test(t)) ||
    /\b(spazzola\s+(?:per\s+)?capelli|pettin[ei])\b/.test(t)
  ) {
    return 'Casa & Altro';
  }

  // 1. Surgelati (spinaci, fagiolini, frozen foods, ice cream)
  if (
    /\b(surgelat\w*|congelat\w*|freezer|spinac\w*|fagiolin\w*|edamame|ghiacciol\w*|bastoncini|sofficin\w*|minestrone|patatine\s+surgelate|pizza\s+surgelata|piselli\s+surgelati|platessa|merluzzo|misto\s+scoglio|ghiaccio|sorbett\w*)\b/.test(
      t
    ) ||
    /\b(gelato|gelati)\b/.test(t)
  ) {
    return 'Surgelati';
  }

  // 2. Refrigerated specific exceptions & fresh pasta before Dispensa/Dolci
  if (/\b(pasta\s+(?:sfoglia|frolla|brise\w*)|kinder\s+(?:fetta\s+al\s+latte|pingui))\b/.test(t)) {
    return 'Frigo';
  }

  // 3. Dolci (lievito, zucchero a velo, cacao, amido di mais, pasticceria, cioccolato)
  if (
    /\b(lievit\w*|zucchero\s+a\s+velo|cacao\w*|amido(?:\s+di\s+mais)?|maizena|fecola|frumina|cremor\s+tartaro|vaniglia|vanillina|gocce\s+di\s+cioccolato|farina\s+di\s+cocco|pan\s+di\s+spagna|colla\s+di\s+pesce|agar|cioccolat\w*|torta|torte|dolce|dolci|muffin|cupcake|krapfen|bombolon\w*|panettone|pandoro|colomba|torron\w*|panfort\w*|chiacchier\w*|sfogliatell\w*|cannol\w*|baba|bigne|profiterol|eclair|mering\w*|pastier\w*|maritozz\w*|strudel|tiramisu|panna\s+cotta|budin\w*|mousse|caramell\w*|gomm[ae]\s+da\s+masticare|chewing\s*gum|pavesin\w*|savoiard\w*|duplo|kinder\s+(?:bueno|delice)|pocket\s+coffee)\b/.test(
      t
    ) &&
    !/\b(biscott\w*|gocciole|abbracci|pan\s+di\s+stelle|oro\s+ciok|fette\s+biscottate|cornett\w*|croissant|brioche|merendin\w*|flaut\w*|crostatin\w*|plumcake|togo|mikado|ringo|oreo|grisb\w*|baiocch\w*|nascondin\w*|tarallucc\w*|galletti|cuor\s+di\s+mel[ae]|settembrin\w*|scacchier\w*|batticuor\w*|spicchi\s+di\s+sole|rigol\w*|cioccograno|campagnol\w*|molinett\w*)\b/.test(
      t
    )
  ) {
    return 'Dolci';
  }

  // 4. Colazione (fette biscottate, biscotti, latte, marmellate, cereali, caffè, tè, succhi)
  if (
    /\b(fette\s+biscottate|biscott\w*|gocciole|abbracci|oro\s+saiwa|oro\s+ciok|petit|digestive|togo|mikado|baiocch\w*|ringo|oreo|grisb\w*|ritornell\w*|nascondin\w*|tarallucc\w*|galletti|gallett[io]\s+(?:mulino|biscott)|molinett\w*|campagnol\w*|cuor\s+di\s+mel[ae]|settembrin\w*|scacchier\w*|batticuor\w*|spicchi\s+di\s+sole|rigol\w*|cioccograno|tenerezze|misura|macine|pan\s+di\s+stelle|brioche|cornett\w*|croissant|merendin\w*|flaut\w*|saccottin\w*|buondi|fiesta|kinder\s+brioss|crostatin\w*|plumcake|cereali|muesli|granola|porridge|pancake|waffle|fiocchi\s+d\s*avena|marmellat\w*|confettur\w*|miele|nutella|crema\s+spalmabile|crema\s+di\s+pistacchio|burro\s+d[i\s]+arachid[ie]|wafer|loacker|caffe|orzo\s+solubile|camomilla|tisana|matcha|te\s+verde|the\s+freddo|te\s+freddo|estathe|succo|succhi|spremut\w*|nettare|barrett\w*|zucchero(?:\s+di\s+canna)?)\b/.test(
      t
    ) ||
    (/\blatte\b/.test(t) &&
      !/\b(fiordilatte|fior\s+di\s+latte|fiocchi\s+di\s+latte|cioccolato\s+al\s+latte|crema\s+al\s+latte|latte\s+detergente)\b/.test(
        t
      ))
  ) {
    return 'Colazione';
  }

  // 5. Dispensa explicit exceptions (uova, tonno in scatola, pangrattato, orzo perlato, bevande da tavola)
  if (
    /\b(uov[oa]|tuorl[oi]|pan\s*grattato|pangrattato|pane\s+grattugiato|orzo\s+perlato|tonno(?:\s+(?:in\s+scatola|sott\s*olio|all\s*olio|al\s+naturale|rio\s+mare|nostromo))?|(?:sgombro|salmone|acciughe|sardine)\s+(?:in\s+scatola|sott\s*olio|all\s*olio|al\s+naturale|rio\s+mare|nostromo)|acqua(?:\s+(?:naturale|frizzante|tonica))?|birr\w*|vin[io]|prosecco|spumante|franciacorta|lambrusco|barolo|chianti|champagne|cola|coca|aranciata|gassosa|tonica|limonata|chinotto|cedrata|ginger|bibit\w*|aperitiv\w*|spritz|analcolico|energy\s*drink|kombucha|sidro|sake|limoncello|grappa|amaro|liquor\w*|cognac|brandy|vermouth|gin|rum|vodka|whisky|integrator\w*)\b/.test(
      t
    ) &&
    !/\b(tonno\s+fresco|trancio\s+di\s+tonno)\b/.test(t)
  ) {
    return 'Dispensa';
  }

  // 6. Frigo (salumi, latticini, yogurt, formaggi, carne, pesce fresco, pasta fresca)
  if (
    /(yogurt|yougurt|yoghurt|yogurth|skyr|kefir|burro|ghee|margarina|strutto|formagg|parmigian|grana|pecorin|mozzarell|fiordilatte|fior\s+di\s+latte|burrata|stracciatell|ricotta|mascarpone|philadelphia|spalmabile|crescenza|stracchino|robiola|squacquerone|taleggio|caciotta|caciocavallo|toma|montasio|primo\s+sale|brie|camembert|roquefort|scamorza|provola|provolone|sottilett|cheddar|panna|besciamella|gorgonzola|feta|asiago|emmental|fontina|tofu|tempeh|seitan|hummus|tortell|raviol|gnocch)/.test(
      t
    )
  ) {
    return 'Frigo';
  }
  if (
    /(carne|pollo|petto|coscia|fesa|tacchino|manzo|vitello|maiale|suino|agnello|abbacchio|coniglio|anatra|oca\b|quaglia|faraona|cervo|cinghiale|ossobuco|arista|lonza|braciol|costat|costin|filetto|spezzatino|trippa|fegato|bistecca|macinato|hamburger|burger|svizzera|salsicc|wurstel|arrosticin|spiedin|polpett|cotolett|salum|affettat|prosciutto|salame|soppressata|speck|bresaola|pancetta|mortadella|bacon|guanciale|coppa|culatello|nduja|porchetta|lardo|cotechino|zampone|pesce|tonno\s+fresco|trancio\s+di\s+tonno|salmone|pesce\s+spada|pescespada|nasello|sogliola|rombo|cernia|dentice|triglia|triglie|orata|branzino|spigola|gamber|scampi|mazzancoll|calamar|seppi|polpo|cozz|vongol|ostric|capesant|aragost|astic|granch|scoglio|acciug|alici|sgombro|surimi|trota|baccala|bottarga|caviale|panzerott|suppli|arancin|tramezzin|toast\b)/.test(
      t
    )
  ) {
    return 'Frigo';
  }

  // 6b. Frutta secca (mandorle, noci, nocciole, pistacchi, anacardi, pinoli, arachidi, datteri, uvetta, frutta secca)
  if (
    /\b(frutta\s+secca|mandorl[ae]|noc[ei]|nocciol[ae]|pistacch\w*|anacard[io]|pinol[io]|arachid[ie]|nocciolin[ae]|pecan|macadamia|uvetta|uva\s+passa|prugne\s+secche|albicocche\s+secche|fichi\s+secchi|datter[io]|bacche\s+di\s+goji|goji|semi\s+di\s+(?:zucca|girasole|chia|lino|sesamo))\b/.test(
      t
    ) &&
    !/\b(noce\s+moscata|pesc\w*\s+noc\w*|olio\s+di|farina\s+di)\b/.test(t)
  ) {
    return 'Frutta secca';
  }

  // 7. Frutta & Verdura (mele, pere, banane, basilico, rosmarino, frutta, verdura, erbe, funghi)
  if (/\b(fiori\s+di\s+zucca)\b/.test(t)) {
    return 'Frutta & Verdura';
  }
  if (
    /(\bmela\b|\bmele\b|mela\s+cotogna|banan|aranc|mandarin|limon|\blime\b|pompelm|bergamott|kumquat|\bpera\b|\bpere\b|pesca|pesche|nettarin|albicocc|cilieg|fragol|lampon|mirtill|more|ribes|uva|kiwi|ananas|anguria|melone|avocado|mango|papaya|maracuja|passion\s+fruit|litchi|cocco|melagran|fich|cachi|nespol|marroni\b|castagn|frutta|verdur|insalat|misticanza|lattuga|rucola|valeriana|radicchio|indivia|scarola|cicoria|catalogna|borragine|crescione|cardi\b|biet|cime\s+di\s+rapa|friarielli|agretti|zucchin|melanzan|peperon|pomodor|carot|patat|cipoll|aglio|scalogn|porr|cavol|broccol|verza|pak\s+choi|finocchi|\bsedano\b|zucca|asparag|fungh|porcin|finferl|cardoncell|tartuf|carciof|basilico|salvia|rosmarino|prezzemolo|menta|timo|coriandolo|cetriol|ravanell|daikon|barbabietol|zenzero|topinambur|fave\b)/.test(
      t
    )
  ) {
    return 'Frutta & Verdura';
  }

  // 8. Dispensa (pasta, sughi, legumi, tonno, uova, pane, riso, condimenti, snack salati)
  if (
    /(pasta|pastina|spaghett|penne|pennett|fusill|rigaton|farfall|maccheron|lasagn|cannellon|tagliatell|tagliolin|fettuccin|pappardell|tonnarell|bucatini|linguin|trofie|orecchiett|mezze\s+maniche|mezzemaniche|sedani|sedanin|paccher|calamarat|casarecc|strozzapret|cavatell|malloreddus|ditalin|conchigl|pipe\s+rigate|pipett|gomit|eliche|tortiglion|cavatapp|tubett|lumach|lumacon|chiocciol|stellin|risoni|tempestin|quadrucc|corallin|chiffer|capellin|vermicell|ziti|gramign|maltagliat|pizzoccher|bigoli|\bpici\b|bavett|trenett|mafaldin|scialatiell|riso|risotto|carnaroli|arborio|basmati|jasmin|venere|farro|quinoa|bulgur|miglio|grano\s+saraceno|polenta|cous\s*cous|tapioca|semolino|pane|panin|baguette|ciabatta|bauletto|pancarr|focaccia|schiacciat|pizza|pinsa|piadina|grissini|cracker|ritz|tuc|crostini|taralli|friselle|saltimbocca|fette|gallette|patatine|chips|popcorn|doritos|salatini|olio|aceto|glassa|sale|pepe|spezie|paprika|curry|curcuma|cannella|noce\s+moscata|zafferano|anice|cardamomo|ginepro|origano|farina|bicarbonato|passata|pelati|polpa|sugo|sughi|pesto|ragu|ceci|cicerchie|lupini|fagioli|lenticchie|piselli|legumi|mais|semi|chia|lino|sesamo|maionese|ketchup|senape|salsa|tahina|dado|brodo|insalatissime|olive|capperi|sottaceti|senza\s+glutine)/.test(
      t
    )
  ) {
    return 'Dispensa';
  }
  if (SUPERMARKET_HOUSEHOLD_RE.test(t)) {
    return 'Casa & Altro';
  }

  // Unrecognized items (3+ chars) that do not match any food, beverage, produce, or pantry term
  // are almost always non-food/household items -> 'Casa & Altro' instead of food 'Dispensa'.
  return t.length >= 3 ? 'Casa & Altro' : null;
}

export function isExplicitNonFoodName(rawName: string): boolean {
  const t = normalizeGroceryText(rawName);
  if (!t || t.length < 2) return false;
  if (FOOD_EXCEPTION_RE.test(t)) return false;
  if (t === 'moka' || (/\bmoka\b/.test(t) && !/\bcaffe\b/.test(t))) return true;
  if (/\b(spazzola\s+(?:per\s+)?capelli|pettin[ei])\b/.test(t)) return true;
  return EXPLICIT_NON_FOOD_RE.test(t) || SUPERMARKET_HOUSEHOLD_RE.test(t);
}

export function inferNonFoodDefaults(rawName: string): {
  nonFood: boolean;
  defaultPlace: string;
} {
  const t = normalizeGroceryText(rawName);
  if (!t || t.length < 2) return { nonFood: false, defaultPlace: 'Dove capita' };

  if (FOOD_EXCEPTION_RE.test(t)) {
    return { nonFood: false, defaultPlace: 'Dove capita' };
  }

  // Everyday supermarket cleaning, paper & personal-care products stay in supermarket price comparison
  if (SUPERMARKET_HOUSEHOLD_RE.test(t) && !/\b(asciugaman\w*|telo|accappatoio)\b/.test(t)) {
    return { nonFood: false, defaultPlace: 'Dove capita' };
  }

  const matchesExplicitNonFood =
    EXPLICIT_NON_FOOD_RE.test(t) ||
    t === 'moka' ||
    (/\bmoka\b/.test(t) && !/\bcaffe\b/.test(t));

  if (matchesExplicitNonFood) {
    return {
      nonFood: true,
      defaultPlace: 'Dove capita',
    };
  }

  // Unrecognized non-food/household object falling into 'Casa & Altro' defaults to non-food
  const guessedCat = t.length >= 3 ? inferGroceryCategory(t) : null;
  const isUnrecognizedCasaObject =
    guessedCat === 'Casa & Altro' && !SUPERMARKET_HOUSEHOLD_RE.test(t);

  return {
    nonFood: isUnrecognizedCasaObject,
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
  // Cancelleria, Scuola, Ufficio & Elettronica (Casa & Altro)
  { name: 'Penne biro', category: 'Casa & Altro', keywords: 'penna bic scrivere blu nera rossa cancelleria ufficio scuola', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Penne a sfera', category: 'Casa & Altro', keywords: 'penna biro bic scrivere cancelleria ufficio scuola', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Penne gel', category: 'Casa & Altro', keywords: 'penna scrivere colorate cancelleria scuola ufficio', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Penne cancellabili', category: 'Casa & Altro', keywords: 'penna frixion scrivere cancellabile cancelleria scuola', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Pennarelli', category: 'Casa & Altro', keywords: 'colori giotto stabilo cancelleria scuola', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Evidenziatori', category: 'Casa & Altro', keywords: 'stabilo giallo fluo scuola ufficio cancelleria', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Matite', category: 'Casa & Altro', keywords: 'matita grafite hb colorate scuola cancelleria', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Quaderni', category: 'Casa & Altro', keywords: 'quaderno righe quadretti a4 scuola ufficio cancelleria', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Fogli A4', category: 'Casa & Altro', keywords: 'carta stampante risma ufficio scuola cancelleria', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Carta per stampante', category: 'Casa & Altro', keywords: 'fogli a4 risma ufficio cancelleria', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Post-it', category: 'Casa & Altro', keywords: 'foglietti adesivi note ufficio cancelleria', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Gomma da cancellare', category: 'Casa & Altro', keywords: 'gomme matita cancelleria scuola ufficio', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Temperamatite', category: 'Casa & Altro', keywords: 'temperino matita scuola cancelleria', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Correttore', category: 'Casa & Altro', keywords: 'bianchetto nastro scuola ufficio cancelleria', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Righello', category: 'Casa & Altro', keywords: 'geometria scuola ufficio cancelleria', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Raccoglitori', category: 'Casa & Altro', keywords: 'anelli cartellina ufficio scuola cancelleria', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Buste trasparenti', category: 'Casa & Altro', keywords: 'forate documenti ufficio scuola cancelleria', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Penna USB', category: 'Casa & Altro', keywords: 'chiavetta memoria informatica computer', nonFood: true, buyPlace: 'Amazon' },
  { name: 'Chiavetta USB', category: 'Casa & Altro', keywords: 'penna memoria informatica computer', nonFood: true, buyPlace: 'Amazon' },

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
  { name: 'Forbici', category: 'Casa & Altro', keywords: 'cucina casa taglio cancelleria', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Viti e tasselli', category: 'Casa & Altro', keywords: 'ferramenta muro fissaggio', nonFood: true, buyPlace: 'Ferramenta' },
  { name: 'Fascette', category: 'Casa & Altro', keywords: 'stringicavo plastica elettricista', nonFood: true, buyPlace: 'Ferramenta' },
  { name: 'Accendino', category: 'Casa & Altro', keywords: 'fiamma cucina gas', nonFood: true, buyPlace: 'Dove capita' },
  // Biancheria intima, Abbigliamento & Calzature (Casa & Altro, non-food)
  { name: 'Intimo', category: 'Casa & Altro', keywords: 'biancheria intima mutande boxer slip reggiseno canottiere calzini abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Mutande', category: 'Casa & Altro', keywords: 'intimo slip boxer mutanda biancheria abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Slip', category: 'Casa & Altro', keywords: 'mutande intimo biancheria abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Boxer', category: 'Casa & Altro', keywords: 'mutande intimo uomo biancheria abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Reggiseno', category: 'Casa & Altro', keywords: 'reggiseni intimo donna lingerie biancheria abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Canottiere', category: 'Casa & Altro', keywords: 'canottiera canotta intimo maglia biancheria abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Calzini', category: 'Casa & Altro', keywords: 'calze calzino piedi abbigliamento intimo biancheria', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Calzini sportivi', category: 'Casa & Altro', keywords: 'calze sport palestra corsa abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Collant', category: 'Casa & Altro', keywords: 'calze calzini intimo donna abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Pigiama', category: 'Casa & Altro', keywords: 'pigiami notte casa biancheria intimo abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Magliette', category: 'Casa & Altro', keywords: 'maglietta t-shirt t shirt maglia cotone abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'T-shirt', category: 'Casa & Altro', keywords: 'maglietta magliette maglia mezza manica cotone abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Maglie', category: 'Casa & Altro', keywords: 'maglia magliette maglioni abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Maglie termiche', category: 'Casa & Altro', keywords: 'maglia termica intimo freddo inverno sport abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Maglioni', category: 'Casa & Altro', keywords: 'maglione pullover maglia lana inverno abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Felpe', category: 'Casa & Altro', keywords: 'felpa cappuccio maglia pesante sport abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Cardigan', category: 'Casa & Altro', keywords: 'maglione aperto bottoni maglia lana abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Polo', category: 'Casa & Altro', keywords: 'maglietta colletto mezza manica abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Camicie', category: 'Casa & Altro', keywords: 'camicia elegante lavoro ufficio cotone abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Camicette', category: 'Casa & Altro', keywords: 'camicetta blusa camicia elegante donna abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Jeans', category: 'Casa & Altro', keywords: 'pantaloni denim abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Pantaloni', category: 'Casa & Altro', keywords: 'pantalone jeans lungo abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Pantaloncini', category: 'Casa & Altro', keywords: 'shorts pantaloni corti estate sport corsa abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Leggings', category: 'Casa & Altro', keywords: 'pantaloni palestra sport yoga pantacollant abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Tuta', category: 'Casa & Altro', keywords: 'tuta sportiva felpa pantaloni palestra casa abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Gonne', category: 'Casa & Altro', keywords: 'gonna minigonna donna abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Vestiti', category: 'Casa & Altro', keywords: 'vestito abito elegante estivo abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Giacca', category: 'Casa & Altro', keywords: 'giacche giubbotto cappotto capospalla abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Giubbotto', category: 'Casa & Altro', keywords: 'giacca piumino giubotto inverno abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Cappotto', category: 'Casa & Altro', keywords: 'giacca inverno lungo elegante abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Cappello', category: 'Casa & Altro', keywords: 'cappellino berretto testa sole inverno abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Berretto', category: 'Casa & Altro', keywords: 'cappello lana cuffia inverno freddo abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Sciarpa', category: 'Casa & Altro', keywords: 'sciarpe collo inverno lana freddo abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Guanti invernali', category: 'Casa & Altro', keywords: 'guanti lana pelle freddo inverno abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Cintura', category: 'Casa & Altro', keywords: 'cinture pantaloni pelle cuoio abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Costume da bagno', category: 'Casa & Altro', keywords: 'costumi mare piscina bikini boxer mare abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Scarpe', category: 'Casa & Altro', keywords: 'calzature sneakers ginnastica passeggio abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Sneakers', category: 'Casa & Altro', keywords: 'scarpe ginnastica sportive passeggio abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Stivali', category: 'Casa & Altro', keywords: 'scarpe inverno pioggia stivaletti abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Sandali', category: 'Casa & Altro', keywords: 'scarpe estate mare infradito abbigliamento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Ciabatte', category: 'Casa & Altro', keywords: 'casa mare piscina pantofole calzature', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Pantofole', category: 'Casa & Altro', keywords: 'ciabatte casa caldo piedi inverno', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Spray sbloccante WD-40', category: 'Casa & Altro', keywords: 'svitol lubrificante ferramenta spray', nonFood: true, buyPlace: 'Ferramenta' },
  { name: 'Spray igienizzante', category: 'Casa & Altro', keywords: 'disinfettante superfici casa spray', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Spray multiuso', category: 'Casa & Altro', keywords: 'pulizia bomboletta spray', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Ombrello', category: 'Casa & Altro', keywords: 'pioggia pieghevole', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Cavo USB', category: 'Casa & Altro', keywords: 'caricabatterie telefono usb-c', nonFood: true, buyPlace: 'Amazon' },
  { name: 'Multipresa', category: 'Casa & Altro', keywords: 'ciabatta elettrica spine corrente', nonFood: true, buyPlace: 'Dove capita' },

  // Casa, Musica, Cucina, Giardino & Oggetti (Casa & Altro, non-food)
  { name: 'Metronomo', category: 'Casa & Altro', keywords: 'musica ritmo tempo strumento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Accordatore', category: 'Casa & Altro', keywords: 'musica chitarra strumento', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Leggio', category: 'Casa & Altro', keywords: 'musica spartiti supporto', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Metro a nastro', category: 'Casa & Altro', keywords: 'misurare bricolage ferramenta', nonFood: true, buyPlace: 'Ferramenta' },
  { name: 'Padella', category: 'Casa & Altro', keywords: 'antiaderente cucina pentola', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Pentola', category: 'Casa & Altro', keywords: 'cucina acciaio coperchio', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Coperchio', category: 'Casa & Altro', keywords: 'pentola padella cucina vetro', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Moka', category: 'Casa & Altro', keywords: 'caffettiera bialetti cucina', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Mestolo', category: 'Casa & Altro', keywords: 'cucina zuppa brodo utensili', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Schiumarola', category: 'Casa & Altro', keywords: 'mestolo forato cucina utensili', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Cucchiarella', category: 'Casa & Altro', keywords: 'cucchiaio di legno cucina utensili', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Forchetta', category: 'Casa & Altro', keywords: 'posate cucina tavola', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Cucchiaio', category: 'Casa & Altro', keywords: 'posate cucina tavola', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Cucchiaini', category: 'Casa & Altro', keywords: 'posate caffe dolce cucina', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Coltello da cucina', category: 'Casa & Altro', keywords: 'lama cucina utensili posate', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Posate', category: 'Casa & Altro', keywords: 'forchette coltelli cucchiai cucina tavola', nonFood: true, buyPlace: 'Ikea' },
  { name: 'Tagliere', category: 'Casa & Altro', keywords: 'legno cucina taglio utensili', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Grattugia', category: 'Casa & Altro', keywords: 'formaggio parmigiano cucina utensili', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Pelapatate', category: 'Casa & Altro', keywords: 'sbucciapatate cucina utensili', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Colapasta', category: 'Casa & Altro', keywords: 'scolapasta cucina utensili', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Imbuto', category: 'Casa & Altro', keywords: 'cucina travaso utensili', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Mattarello', category: 'Casa & Altro', keywords: 'legno impasto pizza dolci cucina', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Tappetino per fare i bigné', category: 'Casa & Altro', keywords: 'tappetino forno silicone microforato silpat dolci pasticceria bigne', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Paletta', category: 'Casa & Altro', keywords: 'spazzatura scopa polvere raccogli casa pulizie', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Paletta cucina', category: 'Casa & Altro', keywords: 'spatola dolci fritto lasagne utensili', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Frusta da cucina', category: 'Casa & Altro', keywords: 'sbattitore dolci uova utensili', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Pinza da cucina', category: 'Casa & Altro', keywords: 'griglia acciaio utensili', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Apriscatole', category: 'Casa & Altro', keywords: 'apribottiglie cucina utensili', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Levatappi', category: 'Casa & Altro', keywords: 'apribottiglie vino cucina utensili', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Piatti', category: 'Casa & Altro', keywords: 'ceramica tavola cucina servizio', nonFood: true, buyPlace: 'Ikea' },
  { name: 'Bicchieri', category: 'Casa & Altro', keywords: 'vetro acqua tavola cucina', nonFood: true, buyPlace: 'Ikea' },
  { name: 'Tazze', category: 'Casa & Altro', keywords: 'mug colazione cucina ceramica', nonFood: true, buyPlace: 'Ikea' },
  { name: 'Tazzine', category: 'Casa & Altro', keywords: 'caffe colazione cucina', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Borraccia', category: 'Casa & Altro', keywords: 'thermos acqua sport scuola', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Schiscetta', category: 'Casa & Altro', keywords: 'portapranzo contenitore tupperware cucina', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Tostapane', category: 'Casa & Altro', keywords: 'elettrodomestico cucina colazione', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Bollitore', category: 'Casa & Altro', keywords: 'elettrico acqua te cucina', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Macchina del caffè', category: 'Casa & Altro', keywords: 'espresso elettrodomestico cucina', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Sveglia', category: 'Casa & Altro', keywords: 'orologio comodino camera', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Candela', category: 'Casa & Altro', keywords: 'profumata casa atmosfera', nonFood: true, buyPlace: 'Ikea' },
  { name: 'Profumatore vestiti', category: 'Casa & Altro', keywords: 'profumo bucato armadi cassetti lavanda vestiti biancheria' },
  { name: 'Profumatore ambiente', category: 'Casa & Altro', keywords: 'profumo casa diffusore lavanda' },
  { name: 'Profumo', category: 'Casa & Altro', keywords: 'eau de parfum toilette colonia persona', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Asciugamani', category: 'Casa & Altro', keywords: 'bagno cotone telo spugna', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Lenzuola', category: 'Casa & Altro', keywords: 'letto matrimoniale federe casa', nonFood: true, buyPlace: 'Ikea' },
  { name: 'Pianta', category: 'Casa & Altro', keywords: 'vaso fiori casa balcone', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Terriccio', category: 'Casa & Altro', keywords: 'piante giardino vasi fiori', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Zaino', category: 'Casa & Altro', keywords: 'borsa scuola viaggio', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Libro', category: 'Casa & Altro', keywords: 'romanzo lettura', nonFood: true, buyPlace: 'Amazon' },
  { name: 'Tergicristalli', category: 'Casa & Altro', keywords: 'auto spazzole macchina', nonFood: true, buyPlace: 'Dove capita' },

  // Casa, Cura Persona, Pet & Non-Food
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
  { name: 'Anticalcare', category: 'Casa & Altro', keywords: 'viakal bagno rubinetti' },
  { name: 'Pastiglie lavastoviglie', category: 'Casa & Altro', keywords: 'finish fairy capsule' },
  { name: 'Brillantante', category: 'Casa & Altro', keywords: 'lavastoviglie stoviglie' },
  { name: 'Sapone mani', category: 'Casa & Altro', keywords: 'bagno detergente' },
  { name: 'Shampoo', category: 'Casa & Altro', keywords: 'capelli bagno' },
  { name: 'Balsamo capelli', category: 'Casa & Altro', keywords: 'capelli bagno' },
  { name: 'Bagnoschiuma', category: 'Casa & Altro', keywords: 'doccia bagno' },
  { name: 'Dentifricio', category: 'Casa & Altro', keywords: 'denti bagno' },
  { name: 'Spazzolino', category: 'Casa & Altro', keywords: 'denti bagno' },
  { name: 'Collutorio', category: 'Casa & Altro', keywords: 'bocca denti igiene' },
  { name: 'Deodorante', category: 'Casa & Altro', keywords: 'persona bagno' },
  { name: 'Rasoi', category: 'Casa & Altro', keywords: 'lamette barba bagno' },
  { name: 'Strisce depilatorie', category: 'Casa & Altro', keywords: 'ceretta depilazione corpo viso bagno' },
  { name: 'Assorbenti', category: 'Casa & Altro', keywords: 'igiene persona' },
  { name: 'Dischetti struccanti', category: 'Casa & Altro', keywords: 'cotone viso' },
  { name: 'Cotton fioc', category: 'Casa & Altro', keywords: 'bastoncini cotone igiene bagno' },
  { name: 'Crema viso', category: 'Casa & Altro', keywords: 'creme idratante pelle cosmetici' },
  { name: 'Crema mani', category: 'Casa & Altro', keywords: 'creme idratante pelle' },
  { name: 'Crema solare', category: 'Casa & Altro', keywords: 'protezione mare estate' },
  { name: 'Acqua micellare', category: 'Casa & Altro', keywords: 'struccante viso bagno' },
  { name: 'Acqua ossigenata', category: 'Casa & Altro', keywords: 'disinfettante farmacia ferite', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Latte detergente', category: 'Casa & Altro', keywords: 'struccante viso bagno' },
  { name: 'Piatti di carta', category: 'Casa & Altro', keywords: 'feste monouso cucina' },
  { name: 'Bicchieri di carta', category: 'Casa & Altro', keywords: 'feste monouso cucina' },
  { name: 'Cerotti', category: 'Casa & Altro', keywords: 'farmacia medicazione ferite', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Croccantini gatto', category: 'Casa & Altro', keywords: 'cibo gatti animali pet', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Croccantini cane', category: 'Casa & Altro', keywords: 'cibo cani animali pet', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Lettiera gatto', category: 'Casa & Altro', keywords: 'sabbia gatti animali pet', nonFood: true, buyPlace: 'Dove capita' },

  // Frutta & Verdura (comune, esotica, erbe & funghi)
  { name: 'Mele', category: 'Frutta & Verdura', keywords: 'frutta mela' },
  { name: 'Mele Golden', category: 'Frutta & Verdura', keywords: 'frutta mela gialle' },
  { name: 'Mele Fuji', category: 'Frutta & Verdura', keywords: 'frutta mela rosse' },
  { name: 'Pere', category: 'Frutta & Verdura', keywords: 'frutta pera abate williams' },
  { name: 'Banane', category: 'Frutta & Verdura', keywords: 'frutta banana' },
  { name: 'Arance', category: 'Frutta & Verdura', keywords: 'frutta agrumi tarocco' },
  { name: 'Mandarini', category: 'Frutta & Verdura', keywords: 'frutta clementine agrumi' },
  { name: 'Limoni', category: 'Frutta & Verdura', keywords: 'frutta agrumi lime' },
  { name: 'Pompelmi', category: 'Frutta & Verdura', keywords: 'frutta agrumi rosa' },
  { name: 'Pesche', category: 'Frutta & Verdura', keywords: 'frutta pesca nettarine' },
  { name: 'Pesche noci', category: 'Frutta & Verdura', keywords: 'frutta nettarine pesca' },
  { name: 'Albicocche', category: 'Frutta & Verdura', keywords: 'frutta estiva' },
  { name: 'Prugne', category: 'Frutta & Verdura', keywords: 'susine frutta' },
  { name: 'Ciliegie', category: 'Frutta & Verdura', keywords: 'frutta amarene' },
  { name: 'Fragole', category: 'Frutta & Verdura', keywords: 'frutta' },
  { name: 'Mirtilli', category: 'Frutta & Verdura', keywords: 'frutti di bosco frutta' },
  { name: 'Lamponi', category: 'Frutta & Verdura', keywords: 'frutti di bosco frutta' },
  { name: 'Uva', category: 'Frutta & Verdura', keywords: 'bianca nera frutta' },
  { name: 'Kiwi', category: 'Frutta & Verdura', keywords: 'frutta' },
  { name: 'Ananas', category: 'Frutta & Verdura', keywords: 'frutta esotica' },
  { name: 'Avocado', category: 'Frutta & Verdura', keywords: 'frutta esotica guacamole' },
  { name: 'Mango', category: 'Frutta & Verdura', keywords: 'frutta esotica tropicale' },
  { name: 'Papaya', category: 'Frutta & Verdura', keywords: 'frutta esotica tropicale' },
  { name: 'Cocco', category: 'Frutta & Verdura', keywords: 'frutta esotica' },
  { name: 'Melagrana', category: 'Frutta & Verdura', keywords: 'melograno frutta' },
  { name: 'Fichi', category: 'Frutta & Verdura', keywords: 'frutta fico' },
  { name: 'Cachi', category: 'Frutta & Verdura', keywords: 'kaki frutta' },
  { name: 'Melone', category: 'Frutta & Verdura', keywords: 'cantalupo retato frutta' },
  { name: 'Anguria', category: 'Frutta & Verdura', keywords: 'cocomero frutta estiva' },
  { name: 'Insalata', category: 'Frutta & Verdura', keywords: 'lattuga rucola' },
  { name: 'Rucola', category: 'Frutta & Verdura', keywords: 'insalata verdura' },
  { name: 'Valeriana', category: 'Frutta & Verdura', keywords: 'songino insalata verdura' },
  { name: 'Radicchio', category: 'Frutta & Verdura', keywords: 'treviso insalata verdura' },
  { name: 'Bietole', category: 'Frutta & Verdura', keywords: 'erbette verdura' },
  { name: 'Cime di rapa', category: 'Frutta & Verdura', keywords: 'orecchiette verdura' },
  { name: 'Pomodori', category: 'Frutta & Verdura', keywords: 'insalata cuore di bue san marzano' },
  { name: 'Pomodorini', category: 'Frutta & Verdura', keywords: 'ciliegino datterino pachino' },
  { name: 'Zucchine', category: 'Frutta & Verdura', keywords: 'verdura' },
  { name: 'Cetrioli', category: 'Frutta & Verdura', keywords: 'verdura insalata' },
  { name: 'Melanzane', category: 'Frutta & Verdura', keywords: 'verdura parmigiana' },
  { name: 'Peperoni', category: 'Frutta & Verdura', keywords: 'rossi gialli verdura' },
  { name: 'Peperoncini', category: 'Frutta & Verdura', keywords: 'piccante spezia verdura' },
  { name: 'Patate', category: 'Frutta & Verdura', keywords: 'verdura' },
  { name: 'Patate dolci', category: 'Frutta & Verdura', keywords: 'americana batata verdura' },
  { name: 'Carote', category: 'Frutta & Verdura', keywords: 'verdura' },
  { name: 'Sedano', category: 'Frutta & Verdura', keywords: 'coste gambo soffritto verdura' },
  { name: 'Sedano rapa', category: 'Frutta & Verdura', keywords: 'radice sedano verdura' },
  { name: 'Finocchi', category: 'Frutta & Verdura', keywords: 'finocchio verdura' },
  { name: 'Carciofi', category: 'Frutta & Verdura', keywords: 'carciofo romanesco verdura' },
  { name: 'Asparagi', category: 'Frutta & Verdura', keywords: 'asparago verdura' },
  { name: 'Broccoli', category: 'Frutta & Verdura', keywords: 'verdura' },
  { name: 'Cavolfiore', category: 'Frutta & Verdura', keywords: 'cavolo verdura' },
  { name: 'Verza', category: 'Frutta & Verdura', keywords: 'cavolo cappuccio nero verdura' },
  { name: 'Cavolo nero', category: 'Frutta & Verdura', keywords: 'ribollita verdura' },
  { name: 'Zucca', category: 'Frutta & Verdura', keywords: 'delica mantovana verdura' },
  { name: 'Ravanelli', category: 'Frutta & Verdura', keywords: 'insalata verdura' },
  { name: 'Barbabietole', category: 'Frutta & Verdura', keywords: 'rapa rossa verdura' },
  { name: 'Cipolle', category: 'Frutta & Verdura', keywords: 'dorate rosse bianche verdura soffritto' },
  { name: 'Cipolle dorate', category: 'Frutta & Verdura', keywords: 'cipolla gialla soffritto verdura' },
  { name: 'Cipolle rosse', category: 'Frutta & Verdura', keywords: 'cipolla tropea insalata verdura' },
  { name: 'Cipolline', category: 'Frutta & Verdura', keywords: 'borettane cipolla agrodolce verdura' },
  { name: 'Cipollotti', category: 'Frutta & Verdura', keywords: 'cipollotto freschi verdura' },
  { name: 'Erba cipollina', category: 'Frutta & Verdura', keywords: 'erbe aromatiche fresco' },
  { name: 'Scalogno', category: 'Frutta & Verdura', keywords: 'cipolla soffritto verdura' },
  { name: 'Porri', category: 'Frutta & Verdura', keywords: 'porro cipolla zuppa verdura' },
  { name: 'Aglio', category: 'Frutta & Verdura', keywords: 'verdura' },
  { name: 'Zenzero', category: 'Frutta & Verdura', keywords: 'radice fresco bio spezia' },
  { name: 'Funghi champignon', category: 'Frutta & Verdura', keywords: 'funghi prataioli verdura' },
  { name: 'Funghi porcini', category: 'Frutta & Verdura', keywords: 'funghi secchi freschi risotto' },
  { name: 'Funghi finferli', category: 'Frutta & Verdura', keywords: 'gallinacci funghi' },
  { name: 'Basilico', category: 'Frutta & Verdura', keywords: 'fresco erbe aromatiche' },
  { name: 'Prezzemolo', category: 'Frutta & Verdura', keywords: 'fresco erbe aromatiche' },
  { name: 'Rosmarino', category: 'Frutta & Verdura', keywords: 'fresco erbe aromatiche' },
  { name: 'Salvia', category: 'Frutta & Verdura', keywords: 'fresco erbe aromatiche' },
  { name: 'Timo', category: 'Frutta & Verdura', keywords: 'fresco erbe aromatiche' },
  { name: 'Menta', category: 'Frutta & Verdura', keywords: 'fresco erbe aromatiche' },
  { name: 'Fave', category: 'Frutta & Verdura', keywords: 'legumi fresche' },
  { name: 'Bergamotto', category: 'Frutta & Verdura', keywords: 'agrumi frutta calabria' },
  { name: 'Lime', category: 'Frutta & Verdura', keywords: 'agrumi cocktail frutta' },
  { name: 'Mela cotogna', category: 'Frutta & Verdura', keywords: 'frutta confettura' },
  { name: 'Maracuja', category: 'Frutta & Verdura', keywords: 'frutto della passione esotica' },
  { name: 'Litchi', category: 'Frutta & Verdura', keywords: 'frutta esotica' },
  { name: 'Funghi cardoncelli', category: 'Frutta & Verdura', keywords: 'funghi pugliesi' },
  { name: 'Fiori di zucca', category: 'Frutta & Verdura', keywords: 'fiori zucchine verdura' },
  { name: 'Cardi', category: 'Frutta & Verdura', keywords: 'verdura invernale' },
  { name: 'Borragine', category: 'Frutta & Verdura', keywords: 'erbette ripieno verdura' },
  { name: 'Crescione', category: 'Frutta & Verdura', keywords: 'insalata verdura' },

  // Frigo (Salumi, Latticini, Formaggi, Yogurt, Pasta fresca, Carne, Pesce fresco)
  { name: 'Burro', category: 'Frigo', keywords: 'latticini cucina' },
  { name: 'Ricotta', category: 'Frigo', keywords: 'fresca formaggio latticini' },
  { name: 'Fiocchi di latte', category: 'Frigo', keywords: 'jocca formaggio proteico' },
  { name: 'Mozzarella', category: 'Frigo', keywords: 'fior di latte formaggio' },
  { name: 'Mozzarella di bufala', category: 'Frigo', keywords: 'campana dop formaggio' },
  { name: 'Burrata', category: 'Frigo', keywords: 'pugliese fresca formaggio' },
  { name: 'Stracciatella', category: 'Frigo', keywords: 'pugliese fresca formaggio' },
  { name: 'Parmigiano Reggiano', category: 'Frigo', keywords: 'grana formaggio' },
  { name: 'Grana Padano', category: 'Frigo', keywords: 'parmigiano formaggio' },
  { name: 'Pecorino Romano', category: 'Frigo', keywords: 'carbonara formaggio' },
  { name: 'Gorgonzola', category: 'Frigo', keywords: 'dolce piccante formaggio' },
  { name: 'Taleggio', category: 'Frigo', keywords: 'formaggio molle dop' },
  { name: 'Asiago', category: 'Frigo', keywords: 'formaggio fresco stagionato' },
  { name: 'Robiola', category: 'Frigo', keywords: 'osella formaggio spalmabile' },
  { name: 'Stracchino', category: 'Frigo', keywords: 'crescenza formaggio fresco' },
  { name: 'Philadelphia', category: 'Frigo', keywords: 'formaggio spalmabile' },
  { name: 'Mascarpone', category: 'Frigo', keywords: 'tiramisu formaggio crema' },
  { name: 'Scamorza', category: 'Frigo', keywords: 'affumicata dolce formaggio' },
  { name: 'Provolone', category: 'Frigo', keywords: 'provola formaggio' },
  { name: 'Brie', category: 'Frigo', keywords: 'formaggio francese' },
  { name: 'Feta', category: 'Frigo', keywords: 'formaggio greco insalata' },
  { name: 'Sottilette', category: 'Frigo', keywords: 'formaggio toast' },
  { name: 'Panna da cucina', category: 'Frigo', keywords: 'chef condimento' },
  { name: 'Panna fresca', category: 'Frigo', keywords: 'dolci montare' },
  { name: 'Besciamella', category: 'Frigo', keywords: 'lasagne condimento' },
  { name: 'Yogurt greco', category: 'Frigo', keywords: 'colazione bianco fage latticini' },
  { name: 'Yogurt', category: 'Frigo', keywords: 'frutta bianco latticini' },
  { name: 'Kefir', category: 'Frigo', keywords: 'yogurt probiotico latticini' },
  { name: 'Tofu', category: 'Frigo', keywords: 'soia vegano proteine vegetali bio' },
  { name: 'Tempeh', category: 'Frigo', keywords: 'soia vegano proteine vegetali' },
  { name: 'Seitan', category: 'Frigo', keywords: 'vegano proteine vegetali' },
  { name: 'Hummus', category: 'Frigo', keywords: 'ceci crema tahina etnico' },
  { name: 'Pasta sfoglia', category: 'Frigo', keywords: 'rotonda rettangolare torte' },
  { name: 'Tortellini', category: 'Frigo', keywords: 'pasta fresca ripiena' },
  { name: 'Ravioli', category: 'Frigo', keywords: 'pasta fresca ricotta spinaci' },
  { name: 'Gnocchi', category: 'Frigo', keywords: 'patate pasta fresca' },
  { name: 'Kinder Fetta al Latte', category: 'Frigo', keywords: 'merendina fresca frigo' },
  { name: 'Kinder Pinguì', category: 'Frigo', keywords: 'merendina fresca frigo cioccolato' },
  { name: 'Prosciutto cotto', category: 'Frigo', keywords: 'affettato salumi' },
  { name: 'Prosciutto crudo', category: 'Frigo', keywords: 'parma san daniele affettato salumi' },
  { name: 'Salame', category: 'Frigo', keywords: 'milano ungherese affettato salumi' },
  { name: 'Speck', category: 'Frigo', keywords: 'affettato salumi' },
  { name: 'Bresaola', category: 'Frigo', keywords: 'valtellina affettato salumi' },
  { name: 'Mortadella', category: 'Frigo', keywords: 'bologna pistacchio affettato salumi' },
  { name: 'Pancetta a cubetti', category: 'Frigo', keywords: 'affumicata dolce carbonara affettati salumi' },
  { name: 'Guanciale', category: 'Frigo', keywords: 'carbonara amatriciana salumi' },
  { name: 'Petto di pollo', category: 'Frigo', keywords: 'carne macelleria' },
  { name: 'Fesa di tacchino', category: 'Frigo', keywords: 'affettato pollo carne salumi' },
  { name: 'Carne macinata', category: 'Frigo', keywords: 'ragu manzo polpette' },
  { name: 'Bistecca di manzo', category: 'Frigo', keywords: 'costata filetto carne' },
  { name: 'Arista di maiale', category: 'Frigo', keywords: 'lonza arrosto carne' },
  { name: 'Hamburger', category: 'Frigo', keywords: 'carne svizzera burger' },
  { name: 'Salsiccia', category: 'Frigo', keywords: 'carne maiale luganega' },
  { name: 'Wurstel', category: 'Frigo', keywords: 'carne' },
  { name: 'Arrosticini', category: 'Frigo', keywords: 'carne spiedini griglia' },
  { name: 'Salmone affumicato', category: 'Frigo', keywords: 'pesce norvegese' },
  { name: 'Salmone fresco', category: 'Frigo', keywords: 'filetto trancio pesce' },
  { name: 'Orata', category: 'Frigo', keywords: 'pesce fresco' },
  { name: 'Branzino', category: 'Frigo', keywords: 'spigola pesce fresco' },
  { name: 'Gamberi', category: 'Frigo', keywords: 'code mazzancolle scampi crostacei pesce' },
  { name: 'Calamari', category: 'Frigo', keywords: 'seppie polpo pesce' },
  { name: 'Cozze', category: 'Frigo', keywords: 'vongole molluschi frutti di mare' },
  { name: 'Coppa', category: 'Frigo', keywords: 'piacentina affettati salumi' },
  { name: 'Culatello', category: 'Frigo', keywords: 'zibello prosciutto affettati salumi' },
  { name: 'Nduja', category: 'Frigo', keywords: 'calabrese piccante spalmabile salumi' },
  { name: 'Soppressata', category: 'Frigo', keywords: 'salame calabrese salumi' },
  { name: 'Cotechino', category: 'Frigo', keywords: 'lenticchie salumi natale' },
  { name: 'Porchetta', category: 'Frigo', keywords: 'affettati arrosto salumi' },
  { name: 'Lardo', category: 'Frigo', keywords: 'colonnata salumi' },
  { name: 'Caciocavallo', category: 'Frigo', keywords: 'silano formaggio scamorza' },
  { name: 'Squacquerone', category: 'Frigo', keywords: 'piadina romagna formaggio spalmabile' },
  { name: 'Toma', category: 'Frigo', keywords: 'piemontese formaggio' },
  { name: 'Montasio', category: 'Frigo', keywords: 'dop formaggio' },
  { name: 'Primo sale', category: 'Frigo', keywords: 'formaggio fresco leggero' },
  { name: 'Camembert', category: 'Frigo', keywords: 'brie formaggio francese' },
  { name: 'Roquefort', category: 'Frigo', keywords: 'erborinato formaggio francese' },
  { name: 'Spiedini', category: 'Frigo', keywords: 'carne griglia arrosticini' },
  { name: 'Spezzatino', category: 'Frigo', keywords: 'manzo vitello carne' },
  { name: 'Costine', category: 'Frigo', keywords: 'maiale griglia carne' },
  { name: 'Trippa', category: 'Frigo', keywords: 'carne bovina' },
  { name: 'Fegato', category: 'Frigo', keywords: 'carne' },
  { name: 'Sogliola', category: 'Frigo', keywords: 'filetti pesce fresco' },
  { name: 'Pesce spada', category: 'Frigo', keywords: 'trancio tranci pesce fresco' },
  { name: 'Trota', category: 'Frigo', keywords: 'salmonata filetti pesce fresco' },
  { name: 'Baccalà', category: 'Frigo', keywords: 'stoccafisso merluzzo pesce' },
  { name: 'Polpo', category: 'Frigo', keywords: 'insalata pesce molluschi' },
  { name: 'Vongole', category: 'Frigo', keywords: 'spaghetti molluschi frutti di mare' },

  // Colazione (Fette biscottate, Biscotti, Latte, Marmellate, Caffè, Tè, Cereali, Merendine, Succhi)
  { name: 'Latte', category: 'Colazione', keywords: 'fresco parzialmente scremato intero colazione' },
  { name: 'Latte senza lattosio', category: 'Colazione', keywords: 'zymil alta digeribilita' },
  { name: 'Latte di soia', category: 'Colazione', keywords: 'bevanda vegetale alpro' },
  { name: "Latte d'avena", category: 'Colazione', keywords: 'bevanda vegetale oatly alpro' },
  { name: 'Latte di mandorla', category: 'Colazione', keywords: 'bevanda vegetale' },
  { name: 'Latte di riso', category: 'Colazione', keywords: 'bevanda vegetale' },
  { name: 'Latte di cocco', category: 'Colazione', keywords: 'bevanda vegetale' },
  { name: 'Succo di frutta', category: 'Colazione', keywords: 'arancia pera pesca ace' },
  { name: 'Succo alla pesca', category: 'Colazione', keywords: 'succo frutta pesca' },
  { name: 'Succo di mela', category: 'Colazione', keywords: 'succo frutta mele' },
  { name: "Succo d'arancia", category: 'Colazione', keywords: 'spremuta colazione' },
  { name: 'Tè freddo', category: 'Colazione', keywords: 'pesca limone estathe' },
  { name: 'Caffè macinato', category: 'Colazione', keywords: 'moka lavazza illy' },
  { name: 'Capsule caffè', category: 'Colazione', keywords: 'nespresso cialde' },
  { name: 'Tè verde', category: 'Colazione', keywords: 'matcha infuso' },
  { name: 'Matcha', category: 'Colazione', keywords: 'te verde polvere giapponese' },
  { name: 'Camomilla', category: 'Colazione', keywords: 'tisana infuso' },
  { name: 'Biscotti', category: 'Colazione', keywords: 'frollini colazione' },
  { name: 'Gocciole', category: 'Colazione', keywords: 'biscotti pavesi cioccolato' },
  { name: 'Abbracci', category: 'Colazione', keywords: 'biscotti mulino bianco' },
  { name: 'Pan di Stelle', category: 'Colazione', keywords: 'biscotti cacao stelle' },
  { name: 'Macine', category: 'Colazione', keywords: 'biscotti mulino bianco panna' },
  { name: 'Ritornelli', category: 'Colazione', keywords: 'biscotti mulino bianco' },
  { name: 'Tarallucci', category: 'Colazione', keywords: 'biscotti mulino bianco' },
  { name: 'Galletti', category: 'Colazione', keywords: 'biscotti mulino bianco' },
  { name: 'Baiocchi', category: 'Colazione', keywords: 'biscotti nocciola mulino bianco' },
  { name: 'Oro Saiwa', category: 'Colazione', keywords: 'biscotti secchi petit colazione' },
  { name: 'Oro Ciok', category: 'Colazione', keywords: 'biscotti cioccolato saiwa' },
  { name: 'Togo', category: 'Colazione', keywords: 'biscotti bastoncini cioccolato pavesi' },
  { name: 'Mikado', category: 'Colazione', keywords: 'biscotti bastoncini cioccolato' },
  { name: 'Ringo', category: 'Colazione', keywords: 'biscotti sandwich pavesi' },
  { name: 'Oreo', category: 'Colazione', keywords: 'biscotti cacao crema' },
  { name: 'Grisbì', category: 'Colazione', keywords: 'biscotti ripieni cioccolato' },
  { name: 'Filipinos', category: 'Colazione', keywords: 'biscotti ciambelline cioccolato bianco cacao' },
  { name: 'Wafer', category: 'Colazione', keywords: 'loacker nocciola vaniglia biscotti' },
  { name: 'Biscotti al cocco', category: 'Colazione', keywords: 'happy bianco flis coconut wafers biscottini crema cocco' },
  { name: 'Fette biscottate', category: 'Colazione', keywords: 'colazione classiche integrali' },
  { name: 'Cornetti', category: 'Colazione', keywords: 'brioche colazione mulino bianco' },
  { name: 'Plumcake', category: 'Colazione', keywords: 'yogurt merendine mulino bianco colazione' },
  { name: 'Crostatine', category: 'Colazione', keywords: 'albicocca cioccolato merendine' },
  { name: 'Flauti', category: 'Colazione', keywords: 'merendine latte cioccolato mulino bianco' },
  { name: 'Buondì', category: 'Colazione', keywords: 'brioche motta colazione' },
  { name: 'Fiesta', category: 'Colazione', keywords: 'merendina ferrero arancia cacao' },
  { name: 'Kinder Brioss', category: 'Colazione', keywords: 'merendina colazione ferrero' },
  { name: 'Cereali', category: 'Colazione', keywords: 'corn flakes muesli granola colazione' },
  { name: 'Muesli', category: 'Colazione', keywords: 'avena cereali colazione' },
  { name: "Fiocchi d'avena", category: 'Colazione', keywords: 'porridge colazione' },
  { name: 'Marmellata', category: 'Colazione', keywords: 'confettura fragole albicocche' },
  { name: 'Miele', category: 'Colazione', keywords: 'millefiori acacia' },
  { name: 'Nutella', category: 'Colazione', keywords: 'crema nocciole spalmabile' },
  { name: 'Crema di pistacchio', category: 'Colazione', keywords: 'spalmabile dolce' },
  { name: "Burro d'arachidi", category: 'Colazione', keywords: 'crema spalmabile proteico' },
  { name: 'Zucchero', category: 'Colazione', keywords: 'bianco semolato colazione' },
  { name: 'Zucchero di canna', category: 'Colazione', keywords: 'colazione' },
  { name: 'Barrette ai cereali', category: 'Colazione', keywords: 'snack proteiche colazione' },

  // Dispensa (Pasta, Sughi, Legumi, Tonno, Uova, Riso, Pane, Condimenti, Snack salati, Bibite da tavola)
  { name: 'Uova', category: 'Dispensa', keywords: 'fresche gallina dispensa' },
  { name: 'Pane', category: 'Dispensa', keywords: 'fresco pagnotta rosetta ciabatta' },
  { name: 'Pan grattato', category: 'Dispensa', keywords: 'pangrattato pane grattugiato impanatura' },
  { name: 'Pancarrè', category: 'Dispensa', keywords: 'pane cassetta tramezzini bauletto' },
  { name: 'Piadina', category: 'Dispensa', keywords: 'sfogliata romagnola pane wrap' },
  { name: 'Focaccia', category: 'Dispensa', keywords: 'pane forno' },
  { name: 'Baguette', category: 'Dispensa', keywords: 'pane francese forno' },
  { name: 'Friselle', category: 'Dispensa', keywords: 'pugliesi pane biscottato' },
  { name: 'Grissini', category: 'Dispensa', keywords: 'pane snack torinesi' },
  { name: 'Taralli', category: 'Dispensa', keywords: 'pugliesi snack forno' },
  { name: 'Cracker', category: 'Dispensa', keywords: 'salati snack pavesi saiwa' },
  { name: 'Tuc', category: 'Dispensa', keywords: 'cracker snack salati sfogliati' },
  { name: 'Ritz', category: 'Dispensa', keywords: 'cracker tondi snack salati' },
  { name: 'Gallette di riso', category: 'Dispensa', keywords: 'gallette mais snack leggeri' },
  { name: 'Gallette di mais', category: 'Dispensa', keywords: 'gallette snack leggeri' },
  { name: 'Spaghetti', category: 'Dispensa', keywords: 'pasta barilla garofalo rummo' },
  { name: 'Spaghettini', category: 'Dispensa', keywords: 'pasta lunga sottile' },
  { name: 'Penne rigate', category: 'Dispensa', keywords: 'pasta corta' },
  { name: 'Mezze penne', category: 'Dispensa', keywords: 'pasta corta' },
  { name: 'Fusilli', category: 'Dispensa', keywords: 'pasta spirale' },
  { name: 'Rigatoni', category: 'Dispensa', keywords: 'pasta corta rigata' },
  { name: 'Pasta mista', category: 'Dispensa', keywords: 'pasta zuppa minestra legumi' },
  { name: 'Sedani', category: 'Dispensa', keywords: 'pasta corta tubolare' },
  { name: 'Sedani rigati', category: 'Dispensa', keywords: 'pasta sedani corta' },
  { name: 'Sedanini', category: 'Dispensa', keywords: 'pasta corta pastina sedani' },
  { name: 'Mezze maniche', category: 'Dispensa', keywords: 'pasta corta' },
  { name: 'Maccheroni', category: 'Dispensa', keywords: 'pasta corta' },
  { name: 'Farfalle', category: 'Dispensa', keywords: 'pasta corta' },
  { name: 'Paccheri', category: 'Dispensa', keywords: 'pasta campana grande' },
  { name: 'Calamarata', category: 'Dispensa', keywords: 'pasta anelli sugo di mare' },
  { name: 'Orecchiette', category: 'Dispensa', keywords: 'pasta pugliese' },
  { name: 'Trofie', category: 'Dispensa', keywords: 'pasta ligure pesto' },
  { name: 'Cavatelli', category: 'Dispensa', keywords: 'pasta fresca regionale' },
  { name: 'Strozzapreti', category: 'Dispensa', keywords: 'pasta regionale' },
  { name: 'Casarecce', category: 'Dispensa', keywords: 'pasta corta siciliana' },
  { name: 'Conchiglie', category: 'Dispensa', keywords: 'pasta corta' },
  { name: 'Ditalini', category: 'Dispensa', keywords: 'pasta minestra pastina' },
  { name: 'Tubetti', category: 'Dispensa', keywords: 'pasta minestra pastina' },
  { name: 'Stelline', category: 'Dispensa', keywords: 'pastina brodo' },
  { name: 'Tortiglioni', category: 'Dispensa', keywords: 'pasta corta rigata' },
  { name: 'Bucatini', category: 'Dispensa', keywords: 'pasta amatriciana' },
  { name: 'Linguine', category: 'Dispensa', keywords: 'pasta piatta pesto' },
  { name: 'Trenette', category: 'Dispensa', keywords: 'pasta ligure pesto' },
  { name: 'Tagliatelle', category: 'Dispensa', keywords: 'pasta uovo ragu' },
  { name: 'Fettuccine', category: 'Dispensa', keywords: 'pasta uovo' },
  { name: 'Pappardelle', category: 'Dispensa', keywords: 'pasta larga' },
  { name: 'Mafaldine', category: 'Dispensa', keywords: 'pasta reginette ondulata' },
  { name: 'Bigoli', category: 'Dispensa', keywords: 'pasta veneta' },
  { name: 'Pici', category: 'Dispensa', keywords: 'pasta toscana' },
  { name: 'Pizzoccheri', category: 'Dispensa', keywords: 'pasta grano saraceno valtellina' },
  { name: 'Cavatappi', category: 'Dispensa', keywords: 'pasta spirale' },
  { name: 'Lasagne', category: 'Dispensa', keywords: 'pasta sfoglie forno' },
  { name: 'Cannelloni', category: 'Dispensa', keywords: 'pasta forno ripiena' },
  { name: 'Pasta integrale', category: 'Dispensa', keywords: 'pasta fibre' },
  { name: 'Riso Carnaroli', category: 'Dispensa', keywords: 'riso risotto' },
  { name: 'Riso Arborio', category: 'Dispensa', keywords: 'riso risotto' },
  { name: 'Riso Basmati', category: 'Dispensa', keywords: 'riso orientale' },
  { name: 'Riso Venere', category: 'Dispensa', keywords: 'riso nero integrale' },
  { name: 'Farro', category: 'Dispensa', keywords: 'cereali zuppe insalate' },
  { name: 'Orzo perlato', category: 'Dispensa', keywords: 'cereali zuppe' },
  { name: 'Cous cous', category: 'Dispensa', keywords: 'couscous semola etnico' },
  { name: 'Quinoa', category: 'Dispensa', keywords: 'cereali bio bowl' },
  { name: 'Bulgur', category: 'Dispensa', keywords: 'cereali grano etnico' },
  { name: 'Grano saraceno', category: 'Dispensa', keywords: 'cereali senza glutine' },
  { name: 'Polenta', category: 'Dispensa', keywords: 'farina mais bramata' },
  { name: 'Passata di pomodoro', category: 'Dispensa', keywords: 'sugo salsa mutti' },
  { name: 'Pomodori pelati', category: 'Dispensa', keywords: 'sugo salsa' },
  { name: 'Polpa di pomodoro', category: 'Dispensa', keywords: 'sugo salsa' },
  { name: 'Pesto alla genovese', category: 'Dispensa', keywords: 'sugo basilico' },
  { name: 'Pesto rosso', category: 'Dispensa', keywords: 'sugo pomodori secchi' },
  { name: 'Ragù', category: 'Dispensa', keywords: 'sugo carne bolognese' },
  { name: "Olio extravergine d'oliva", category: 'Dispensa', keywords: 'olio evo condimento' },
  { name: 'Olio di semi', category: 'Dispensa', keywords: 'girasole mais frittura cucinare' },
  { name: 'Olio di cocco', category: 'Dispensa', keywords: 'bio cucina dolci' },
  { name: 'Aceto balsamico', category: 'Dispensa', keywords: 'condimento modena insalata' },
  { name: 'Glassa balsamica', category: 'Dispensa', keywords: 'aceto condimento' },
  { name: 'Aceto di mele', category: 'Dispensa', keywords: 'condimento' },
  { name: 'Salsa di soia', category: 'Dispensa', keywords: 'tamari shoyu sushi etnico' },
  { name: 'Tahina', category: 'Dispensa', keywords: 'crema sesamo hummus etnico' },
  { name: 'Sale fino', category: 'Dispensa', keywords: 'cucina iodato' },
  { name: 'Sale grosso', category: 'Dispensa', keywords: 'cucina pasta' },
  { name: 'Sale rosa', category: 'Dispensa', keywords: 'himalaya cucina' },
  { name: 'Pepe nero', category: 'Dispensa', keywords: 'spezie' },
  { name: 'Paprika', category: 'Dispensa', keywords: 'spezie dolce affumicata' },
  { name: 'Curry', category: 'Dispensa', keywords: 'spezie indiano' },
  { name: 'Curcuma', category: 'Dispensa', keywords: 'spezie' },
  { name: 'Cannella', category: 'Dispensa', keywords: 'spezie dolci' },
  { name: 'Noce moscata', category: 'Dispensa', keywords: 'spezie besciamella' },
  { name: 'Zafferano', category: 'Dispensa', keywords: 'spezie risotto bustine' },
  { name: 'Origano', category: 'Dispensa', keywords: 'erbe aromatiche pizza' },
  { name: 'Anice stellato', category: 'Dispensa', keywords: 'spezie dolci vin brule' },
  { name: 'Cardamomo', category: 'Dispensa', keywords: 'spezie orientali' },
  { name: 'Bacche di ginepro', category: 'Dispensa', keywords: 'spezie arrosto' },
  { name: 'Farina 00', category: 'Dispensa', keywords: 'cucina dolci pizza' },
  { name: 'Farina manitoba', category: 'Dispensa', keywords: 'lievitati pizza pane' },
  { name: 'Farina integrale', category: 'Dispensa', keywords: 'cucina pane' },
  { name: 'Farina di ceci', category: 'Dispensa', keywords: 'farinata legumi' },
  { name: 'Tonno in scatola', category: 'Dispensa', keywords: 'rio mare pesce' },
  { name: 'Sgombro', category: 'Dispensa', keywords: 'filetti pesce scatola' },
  { name: 'Acciughe', category: 'Dispensa', keywords: 'alici sottolio pesce' },
  { name: 'Fagioli borlotti', category: 'Dispensa', keywords: 'legumi scatola' },
  { name: 'Fagioli cannellini', category: 'Dispensa', keywords: 'legumi scatola' },
  { name: 'Ceci', category: 'Dispensa', keywords: 'legumi scatola' },
  { name: 'Cicerchie', category: 'Dispensa', keywords: 'legumi zuppa' },
  { name: 'Lupini', category: 'Dispensa', keywords: 'legumi snack' },
  { name: 'Lenticchie', category: 'Dispensa', keywords: 'legumi zuppa' },
  { name: 'Mais dolce', category: 'Dispensa', keywords: 'insalata scatola' },
  { name: 'Patatine', category: 'Dispensa', keywords: 'chips san carlo lays snack aperitivo' },
  { name: 'Popcorn', category: 'Dispensa', keywords: 'mais scoppiato snack cinema' },
  { name: 'Salatini', category: 'Dispensa', keywords: 'pretzel aperitivo snack' },
  { name: 'Olive verdi', category: 'Dispensa', keywords: 'aperitivo snocciolate' },
  { name: 'Olive nere', category: 'Dispensa', keywords: 'aperitivo taggiasche' },
  { name: 'Capperi', category: 'Dispensa', keywords: 'sottaceti condimento' },
  { name: 'Sottaceti', category: 'Dispensa', keywords: 'giardiniera cipolline aperitivo' },
  { name: 'Pomodori secchi', category: 'Dispensa', keywords: 'sottolio antipasto' },
  { name: 'Maionese', category: 'Dispensa', keywords: 'salsa calve heinz' },
  { name: 'Ketchup', category: 'Dispensa', keywords: 'salsa heinz' },
  { name: 'Senape', category: 'Dispensa', keywords: 'salsa digione' },
  { name: 'Salsa barbecue', category: 'Dispensa', keywords: 'bbq grigliata' },
  { name: 'Dado da brodo', category: 'Dispensa', keywords: 'cucina knorr brodo' },
  { name: 'Mandorle', category: 'Frutta secca', keywords: 'frutta secca' },
  { name: 'Noci', category: 'Frutta secca', keywords: 'frutta secca' },
  { name: 'Nocciole', category: 'Frutta secca', keywords: 'frutta secca' },
  { name: 'Pistacchi', category: 'Frutta secca', keywords: 'frutta secca aperitivo' },
  { name: 'Anacardi', category: 'Frutta secca', keywords: 'frutta secca' },
  { name: 'Pinoli', category: 'Frutta secca', keywords: 'pesto frutta secca' },
  { name: 'Arachidi', category: 'Frutta secca', keywords: 'noccioline frutta secca aperitivo' },
  { name: 'Uvetta', category: 'Frutta secca', keywords: 'uva passa frutta secca dolci' },
  { name: 'Datteri', category: 'Frutta secca', keywords: 'frutta secca' },
  { name: 'Fichi secchi', category: 'Frutta secca', keywords: 'frutta secca' },
  { name: 'Prugne secche', category: 'Frutta secca', keywords: 'frutta secca' },
  { name: 'Bacche di goji', category: 'Frutta secca', keywords: 'superfood bio frutta secca' },
  { name: 'Semi di chia', category: 'Frutta secca', keywords: 'superfood bio frutta secca' },
  { name: 'Semi di zucca', category: 'Frutta secca', keywords: 'semi frutta secca' },
  { name: 'Semi di girasole', category: 'Frutta secca', keywords: 'semi frutta secca' },
  { name: 'Acqua naturale', category: 'Dispensa', keywords: 'bottiglie cassa bevande' },
  { name: 'Acqua frizzante', category: 'Dispensa', keywords: 'bottiglie gassata cassa bevande' },
  { name: 'Coca-Cola', category: 'Dispensa', keywords: 'bibita cola bevande' },
  { name: 'Aranciata', category: 'Dispensa', keywords: 'fanta bibita bevande' },
  { name: 'Limonata', category: 'Dispensa', keywords: 'bibita limonsoda bevande' },
  { name: 'Chinotto', category: 'Dispensa', keywords: 'bibita lurisia bevande' },
  { name: 'Acqua tonica', category: 'Dispensa', keywords: 'schweppes gin cocktail bevande' },
  { name: 'Energy drink', category: 'Dispensa', keywords: 'red bull monster gatorade bevande' },
  { name: 'Birra', category: 'Dispensa', keywords: 'bottiglia lattina ichnusa peroni bevande' },
  { name: 'Birra artigianale', category: 'Dispensa', keywords: 'ipa lager birra bevande' },
  { name: 'Vino rosso', category: 'Dispensa', keywords: 'bottiglia chianti barolo bevande' },
  { name: 'Vino bianco', category: 'Dispensa', keywords: 'bottiglia chardonnay pinot bevande' },
  { name: 'Prosecco', category: 'Dispensa', keywords: 'spumante valdobbiadene bevande' },
  { name: 'Aperitivo', category: 'Dispensa', keywords: 'spritz aperol campari crodino bevande' },
  { name: 'Limoncello', category: 'Dispensa', keywords: 'liquore digestivo bevande' },
  { name: 'Amaro', category: 'Dispensa', keywords: 'digestivo liquore montenegro averna bevande' },

  // Dolci (Lievito, Zucchero a velo, Cacao, Amido di mais, Pasticceria, Cioccolato, Caramelle)
  { name: 'Lievito per dolci', category: 'Dolci', keywords: 'paneangeli torte dolci' },
  { name: 'Zucchero a velo', category: 'Dolci', keywords: 'torte pasticceria dolci' },
  { name: 'Cacao amaro', category: 'Dolci', keywords: 'polvere dolci tiramisu' },
  { name: 'Amido di mais', category: 'Dolci', keywords: 'maizena frumina dolci torte' },
  { name: 'Fecola di patate', category: 'Dolci', keywords: 'amido torte dolci pasticceria' },
  { name: 'Vanillina', category: 'Dolci', keywords: 'aroma torte dolci paneangeli' },
  { name: 'Vaniglia', category: 'Dolci', keywords: 'bacca estratto dolci' },
  { name: 'Gocce di cioccolato', category: 'Dolci', keywords: 'biscotti torte dolci pasticceria' },
  { name: 'Colla di pesce', category: 'Dolci', keywords: 'gelatina fogli dolci panna cotta torte' },
  { name: 'Pan di Spagna', category: 'Dolci', keywords: 'torta base dolci' },
  { name: 'Pavesini', category: 'Dolci', keywords: 'biscotti tiramisu pavesi dolci' },
  { name: 'Savoiardi', category: 'Dolci', keywords: 'biscotti tiramisu dolci' },
  { name: 'Cioccolato fondente', category: 'Dolci', keywords: 'tavoletta dolci lindt' },
  { name: 'Cioccolato al latte', category: 'Dolci', keywords: 'tavoletta dolci' },
  { name: 'Kinder Delice', category: 'Dolci', keywords: 'merendina cacao ferrero dolci' },
  { name: 'Kinder Bueno', category: 'Dolci', keywords: 'snack wafer nocciola cioccolato' },
  { name: 'Duplo', category: 'Dolci', keywords: 'snack cioccolato ferrero' },
  { name: 'Pocket Coffee', category: 'Dolci', keywords: 'cioccolatini caffe ferrero' },
  { name: 'Muffin', category: 'Dolci', keywords: 'dolci colazione cioccolato' },
  { name: 'Panettone', category: 'Dolci', keywords: 'pandoro colomba natale dolci' },
  { name: 'Pandoro', category: 'Dolci', keywords: 'panettone natale dolci' },
  { name: 'Gomme da masticare', category: 'Dolci', keywords: 'chewing gum vigorsol brooklyn menta caramelle' },
  { name: 'Caramelle', category: 'Dolci', keywords: 'gommose mentine liquirizia' },

  // Surgelati (Spinaci, Fagiolini, Verdure/Piatti surgelati, Gelati)
  { name: 'Spinaci', category: 'Surgelati', keywords: 'foglia cubetti freezer surgelati verdura' },
  { name: 'Spinaci surgelati', category: 'Surgelati', keywords: 'freezer verdure' },
  { name: 'Fagiolini', category: 'Surgelati', keywords: 'cornetti fini freezer surgelati verdura' },
  { name: 'Piselli surgelati', category: 'Surgelati', keywords: 'freezer verdure' },
  { name: 'Minestrone surgelato', category: 'Surgelati', keywords: 'zuppa verdure freezer' },
  { name: 'Edamame', category: 'Surgelati', keywords: 'soia fagioli surgelati poke' },
  { name: 'Patatine surgelate', category: 'Surgelati', keywords: 'forno fritte freezer' },
  { name: 'Pizza surgelata', category: 'Surgelati', keywords: 'margherita diavola freezer' },
  { name: 'Merluzzo', category: 'Surgelati', keywords: 'filetti pesce surgelato' },
  { name: 'Platessa', category: 'Surgelati', keywords: 'filetti pesce surgelato' },
  { name: 'Misto scoglio', category: 'Surgelati', keywords: 'frutti di mare surgelato spaghetti' },
  { name: 'Bastoncini di pesce', category: 'Surgelati', keywords: 'findus surgelati' },
  { name: 'Sofficini', category: 'Surgelati', keywords: 'findus surgelati' },
  { name: 'Gelato', category: 'Surgelati', keywords: 'vaschetta coni algida magnum surgelati' },
  { name: 'Ghiaccioli', category: 'Surgelati', keywords: 'estivi surgelati' },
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

const ITALIAN_SEARCH_CONNECTOR_WORDS = new Set<string>([
  'di',
  'd',
  'del',
  'della',
  'dello',
  'dei',
  'degli',
  'delle',
  'al',
  'alla',
  'allo',
  'ai',
  'agli',
  'alle',
  'con',
  'per',
  'in',
  'da',
  'su',
  'e',
  'ed',
  'il',
  'lo',
  'la',
  'i',
  'gli',
  'le',
  'un',
  'una',
  'uno',
]);

function getMeaningfulQueryTokens(tokens: string[]): string[] {
  const meaningful = tokens.filter((t) => !ITALIAN_SEARCH_CONNECTOR_WORDS.has(t));
  return meaningful.length > 0 ? meaningful : tokens;
}

function getSemanticExpansions(normQuery: string, queryTokens: string[]): string[] {
  const expanded = new Set<string>();
  const meaningfulTokens = getMeaningfulQueryTokens(queryTokens);
  for (const cluster of SEMANTIC_CLUSTERS) {
    const matchesTrigger = cluster.triggers.some((t) => {
      if (areNonEquivalentItalianPair(normQuery, t)) return false;
      if (normQuery.length >= 3 && t.startsWith(normQuery)) return true;
      return meaningfulTokens.some((qt) => {
        if (areNonEquivalentItalianPair(qt, t)) return false;
        if (qt.length >= 3 && t.startsWith(qt)) return true;
        if (t.length >= 4 && qt.startsWith(t)) return true;
        return (
          qt.length >= 5 &&
          t.length >= 5 &&
          qt[0] === t[0] &&
          damerauLevenshtein(qt, t) <= 1
        );
      });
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
  matchedVariantId?: string;
  matchedVariantLabel?: string;
}

function isSafeFuzzyTokenMatch(
  qt: string,
  candidateToken: string,
  isMultiTokenQuery: boolean
): boolean {
  if (!qt || !candidateToken || areNonEquivalentItalianPair(qt, candidateToken)) {
    return false;
  }
  const minLen = isMultiTokenQuery ? 4 : 5;
  if (qt.length < minLen || candidateToken.length < 4) return false;

  const maxDist = qt.length >= 8 ? 2 : 1;
  if (Math.abs(qt.length - candidateToken.length) <= maxDist) {
    // Avoid noisy 5<->4 or first-letter-mismatch collisions on single-word queries (e.g. carne->cane, panna->canna)
    const enforceSameInitialAndMinLen = !isMultiTokenQuery && qt.length === 5;
    if (
      enforceSameInitialAndMinLen &&
      (qt[0] !== candidateToken[0] || candidateToken.length < 5)
    ) {
      return false;
    }
    if (qt.length === 4 && (qt[0] !== candidateToken[0] || Math.abs(qt.length - candidateToken.length) > 1)) {
      return false;
    }
    if (damerauLevenshtein(qt, candidateToken) <= maxDist) {
      return true;
    }
  }

  // Long partial prefix typo (only 7+ chars so 5-6 char words never falsely match unrelated prefixes)
  if (
    qt.length >= 7 &&
    candidateToken.length > qt.length + 1 &&
    qt[0] === candidateToken[0]
  ) {
    return damerauLevenshtein(qt, candidateToken.slice(0, qt.length)) <= 1;
  }

  return false;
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

  if (normName === normQuery) {
    return { score: 1000, matchKind: 'exact' };
  }
  if (areGroceryNamesEquivalent(normName, normQuery)) {
    return { score: 960, matchKind: 'exact' };
  }

  const compactQuery = normQuery.replace(/\s+/g, '');
  const compactName = normName.replace(/\s+/g, '');
  if (compactQuery.length >= 4) {
    if (compactName === compactQuery) {
      return { score: 950, matchKind: 'exact' };
    }
    if (compactName.startsWith(compactQuery)) {
      const closeness = Math.max(0, 25 - Math.max(0, compactName.length - compactQuery.length));
      return { score: 890 + closeness, matchKind: 'prefix' };
    }
  }

  if (normName.startsWith(normQuery)) {
    const closeness = Math.max(0, 30 - Math.max(0, normName.length - normQuery.length));
    return { score: 900 + closeness, matchKind: 'prefix' };
  }

  const compactNotes = normNotes.replace(/\s+/g, '');
  const nameTokens = tokenize(normName);
  const queryTokens = tokenize(normQuery);
  const meaningfulQueryTokens = getMeaningfulQueryTokens(queryTokens);
  const notesTokens = tokenize(normNotes);
  const nameAndNotesTokens = [...nameTokens, ...notesTokens];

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
  if ((compactQuery.length >= 6 || (compactQuery.length >= 4 && /[0-9]/.test(compactQuery))) && compactName.includes(compactQuery)) {
    return { score: 770, matchKind: 'contains' };
  }

  // Stemmed, multi-token, and controlled typo match (keep category separated so "Frutta & Verdura" never pollutes)
  if (meaningfulQueryTokens.length > 0) {
    const tokenHitsDirect = (qt: string, targetTokens: string[]): boolean => {
      const qStem = stemItalianGroceryWord(qt);
      return targetTokens.some((ht) => {
        if (areNonEquivalentItalianPair(qt, ht)) return false;
        if (ht.startsWith(qt) || areItalianWordsEquivalent(qt, ht)) return true;
        return qStem.length >= 4 && stemItalianGroceryWord(ht) === qStem;
      });
    };

    const tokenHitsFuzzy = (qt: string, targetTokens: string[]): boolean =>
      targetTokens.some((wt) => isSafeFuzzyTokenMatch(qt, wt, meaningfulQueryTokens.length >= 2));

    const allInNameDirect = meaningfulQueryTokens.every((qt) => tokenHitsDirect(qt, nameTokens));
    if (allInNameDirect) {
      return { score: 690, matchKind: 'smart' };
    }

    const allInNameWithFuzzy = meaningfulQueryTokens.every(
      (qt) => tokenHitsDirect(qt, nameTokens) || tokenHitsFuzzy(qt, nameTokens)
    );
    if (allInNameWithFuzzy) {
      const directCount = meaningfulQueryTokens.filter((qt) => tokenHitsDirect(qt, nameTokens)).length;
      if (meaningfulQueryTokens.length >= 2 && directCount >= 1) {
        return { score: 580, matchKind: 'smart' };
      }
      // Single-token fuzzy typo ranks below real keyword & semantic cluster matches
      return { score: 310, matchKind: 'smart' };
    }

    const allInNameOrNotes = meaningfulQueryTokens.every((qt) =>
      tokenHitsDirect(qt, nameAndNotesTokens)
    );
    if (allInNameOrNotes) {
      return { score: 540, matchKind: 'smart' };
    }

    // Multi-word partial overlap in product name (e.g. "trancio pesce spada fresco" -> "Pesce spada")
    if (meaningfulQueryTokens.length >= 2) {
      const matchedDirectNameCount = meaningfulQueryTokens.filter((qt) =>
        tokenHitsDirect(qt, nameTokens)
      ).length;
      const matchedNameCount =
        matchedDirectNameCount >= 1
          ? meaningfulQueryTokens.filter(
              (qt) => tokenHitsDirect(qt, nameTokens) || tokenHitsFuzzy(qt, nameTokens)
            ).length
          : 0;
      if (
        matchedNameCount >= 2 ||
        (matchedDirectNameCount >= 1 && matchedNameCount / meaningfulQueryTokens.length >= 0.5)
      ) {
        const matchedCombinedCount = meaningfulQueryTokens.filter(
          (qt) =>
            tokenHitsDirect(qt, nameAndNotesTokens) || tokenHitsFuzzy(qt, nameAndNotesTokens)
        ).length;
        return {
          score: 455 + matchedNameCount * 45 + Math.max(0, matchedCombinedCount - matchedNameCount) * 15,
          matchKind: 'smart',
        };
      }
    }
  }

  // Notes/Keywords token match (or 5+ char substring / compact keyword like "fiordilatte")
  if (
    notesTokens.some((mt) => mt.startsWith(normQuery) || areItalianWordsEquivalent(normQuery, mt)) ||
    (normQuery.length >= 5 && normNotes.includes(normQuery)) ||
    (compactQuery.length >= 6 && compactNotes.includes(compactQuery))
  ) {
    return { score: 490, matchKind: 'smart' };
  }

  // Semantic culinary cluster expansion (e.g. "biscott" -> "Gocciole", "carne" -> "Petto di pollo", "pesce" -> "Orata")
  if (semanticMembers.length > 0) {
    const matchesSemantic = semanticMembers.some(
      (member) => normName === member || nameTokens.includes(member) || normName.startsWith(`${member} `)
    );
    if (matchesSemantic) {
      return { score: 430, matchKind: 'smart' };
    }
  }

  // Category-only fallback ranks below real keywords and semantic clusters
  const categoryTokens = tokenize(normCategory);
  if (
    categoryTokens.some(
      (ct) => ct.startsWith(normQuery) || areItalianWordsEquivalent(normQuery, ct)
    ) ||
    (normQuery.length >= 5 && normCategory.includes(normQuery))
  ) {
    return { score: 240, matchKind: 'smart' };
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

function resolveMatchedVariantForQuery(
  product: GroceryProduct,
  rawQuery: string
): { id: string; label: string } | undefined {
  const variants = product.variants;
  if (!variants || variants.length === 0) return undefined;
  const normQuery = normalizeGroceryText(rawQuery);
  if (!normQuery) return undefined;

  const queryTokens = tokenize(normQuery);
  const meaningfulQueryTokens = getMeaningfulQueryTokens(queryTokens);
  if (meaningfulQueryTokens.length === 0) return undefined;

  const normName = normalizeGroceryText(product.name);
  const nameTokens = tokenize(normName);

  const residualTokens = meaningfulQueryTokens.filter(
    (qt) =>
      !nameTokens.some((nt) => {
        if (areNonEquivalentItalianPair(qt, nt)) return false;
        if (nt === qt || nt.startsWith(qt) || areItalianWordsEquivalent(qt, nt)) return true;
        return qt.length >= 4 && stemItalianGroceryWord(nt) === stemItalianGroceryWord(qt);
      })
  );
  if (residualTokens.length === 0) return undefined;

  const residualPhrase = residualTokens.join(' ');
  const residualCompact = residualTokens.join('');

  let bestVar: { id: string; label: string } | undefined;
  let bestScore = 0;

  for (const variant of variants) {
    const normV = normalizeGroceryText(variant.label);
    if (!normV) continue;
    const compactV = normV.replace(/\s+/g, '');
    const vTokens = tokenize(normV);

    let score = 0;
    let hits = 0;

    if (normV === residualPhrase || (residualCompact.length >= 2 && compactV === residualCompact)) {
      score += 500;
    } else if (
      normV.startsWith(residualPhrase) ||
      (residualCompact.length >= 2 && compactV.startsWith(residualCompact))
    ) {
      score += 400;
    }

    for (const rt of residualTokens) {
      let tokBest = 0;
      for (const vt of vTokens) {
        if (areNonEquivalentItalianPair(rt, vt)) continue;
        if (vt === rt) {
          tokBest = Math.max(tokBest, 160);
        } else if (areItalianWordsEquivalent(rt, vt)) {
          tokBest = Math.max(tokBest, 145);
        } else if (rt.length >= 2 && vt.startsWith(rt)) {
          tokBest = Math.max(tokBest, 120 + Math.min(20, rt.length * 3));
        } else if (rt.length >= 4 && stemItalianGroceryWord(vt) === stemItalianGroceryWord(rt)) {
          tokBest = Math.max(tokBest, 95);
        } else if (isSafeFuzzyTokenMatch(rt, vt, meaningfulQueryTokens.length >= 2)) {
          tokBest = Math.max(tokBest, 50);
        }
      }
      if (tokBest === 0 && rt.length >= 4 && normV.includes(rt)) {
        tokBest = 60;
      }
      if (tokBest > 0) {
        hits += 1;
        score += tokBest;
      }
    }

    if (hits === 0) continue;
    if (hits === residualTokens.length) {
      score += 80;
    }

    if (score > bestScore) {
      bestScore = score;
      bestVar = { id: variant.id, label: variant.label };
    }
  }

  return bestVar;
}

export interface ExactCatalogOptionMatch {
  product: GroceryProduct;
  variantId?: string;
  variantLabel?: string;
  formatId?: string;
  formatLabel?: string;
}

function isOptionQueryExactMatch(
  productName: string,
  optionLabel: string,
  rawQuery: string,
  normQuery: string,
  qMeaningful: string[],
  pMeaningful: string[]
): boolean {
  const normOpt = normalizeGroceryText(optionLabel);
  if (!normOpt) return false;
  const combinedForward = `${productName} ${optionLabel}`;
  const combinedReverse = `${optionLabel} ${productName}`;
  if (
    areGroceryNamesEquivalent(combinedForward, rawQuery) ||
    areGroceryNamesEquivalent(combinedReverse, rawQuery)
  ) {
    return true;
  }
  const compactQuery = normQuery.replace(/\s+/g, '');
  if (compactQuery.length >= 4) {
    const compactForward = normalizeGroceryText(combinedForward).replace(/\s+/g, '');
    const compactReverse = normalizeGroceryText(combinedReverse).replace(/\s+/g, '');
    if (compactQuery === compactForward || compactQuery === compactReverse) {
      return true;
    }
  }
  if (
    normalizeGroceryText(optionLabel).includes(normalizeGroceryText(productName)) &&
    areGroceryNamesEquivalent(optionLabel, rawQuery)
  ) {
    return true;
  }

  const oMeaningful = getMeaningfulQueryTokens(tokenize(normOpt));
  if (qMeaningful.length < 2 || oMeaningful.length === 0 || pMeaningful.length === 0) {
    return false;
  }
  const tokEq = (a: string, b: string) => a === b || areItalianWordsEquivalent(a, b);
  const allOptionTokensCovered = oMeaningful.every((ot) =>
    qMeaningful.some((qt) => tokEq(qt, ot))
  );
  if (!allOptionTokensCovered) return false;
  const allQueryTokensCovered = qMeaningful.every(
    (qt) => pMeaningful.some((pt) => tokEq(qt, pt)) || oMeaningful.some((ot) => tokEq(qt, ot))
  );
  if (!allQueryTokensCovered) return false;
  const hitsProduct = qMeaningful.some((qt) => pMeaningful.some((pt) => tokEq(qt, pt)));
  const hitsOption = qMeaningful.some((qt) => oMeaningful.some((ot) => tokEq(qt, ot)));
  return hitsProduct && hitsOption;
}

export function findExactCatalogProductOptionMatch(
  products: GroceryProduct[],
  rawQuery: string
): ExactCatalogOptionMatch | null {
  const normQuery = normalizeGroceryText(rawQuery);
  if (!normQuery) return null;

  for (const product of products) {
    const normProductName = normalizeGroceryText(product.name);
    if (normProductName === normQuery || areGroceryNamesEquivalent(product.name, rawQuery)) {
      return { product };
    }
  }

  const qMeaningful = getMeaningfulQueryTokens(tokenize(normQuery));
  for (const product of products) {
    const normProductName = normalizeGroceryText(product.name);
    const pMeaningful = getMeaningfulQueryTokens(tokenize(normProductName));
    const variants = product.variants ?? [];
    for (const variant of variants) {
      const varFormats = Array.isArray(variant.formats)
        ? variant.formats
        : (product.formats ?? []);
      if (
        isOptionQueryExactMatch(
          product.name,
          variant.label,
          rawQuery,
          normQuery,
          qMeaningful,
          pMeaningful
        )
      ) {
        return {
          product,
          variantId: variant.id,
          variantLabel: variant.label,
        };
      }
      for (const fmt of varFormats) {
        if (
          isOptionQueryExactMatch(
            product.name,
            `${variant.label} ${fmt.label}`,
            rawQuery,
            normQuery,
            qMeaningful,
            pMeaningful
          )
        ) {
          return {
            product,
            variantId: variant.id,
            variantLabel: variant.label,
            formatId: fmt.id,
            formatLabel: fmt.label,
          };
        }
      }
    }
    if (variants.length === 0 && product.formats && product.formats.length > 0) {
      for (const fmt of product.formats) {
        if (
          isOptionQueryExactMatch(
            product.name,
            fmt.label,
            rawQuery,
            normQuery,
            qMeaningful,
            pMeaningful
          )
        ) {
          return {
            product,
            formatId: fmt.id,
            formatLabel: fmt.label,
          };
        }
      }
    }
  }

  return null;
}

export function runSmartGrocerySearch(
  products: GroceryProduct[],
  quickItems: QuickGroceryItem[],
  rawQuery: string,
  separateOriginById?: Map<string, SeparateProductOrigin>,
  brandGroupById?: Map<string, VirtualBrandGroup>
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
  const qMeaningfulTokens = getMeaningfulQueryTokens(queryTokens);
  const semanticMembers = getSemanticExpansions(normQuery, queryTokens);
  const existingNormNames = new Set<string>();

  const exactOptionMatch = findExactCatalogProductOptionMatch(products, rawQuery);
  let exactCatalogMatch: GroceryProduct | null = exactOptionMatch?.product ?? null;
  const catalogMatches: Array<{ product: GroceryProduct; meta: SmartSearchMatchMeta }> = [];

  for (const product of products) {
    const sepOrigin = separateOriginById?.get(product.id);
    const normProductName = normalizeGroceryText(product.name);
    existingNormNames.add(normProductName);

    let isSepClassicMatchOnBase = false;
    let isSepClassicBasePrefix = false;
    let isSepExactOptionMatch = false;

    if (sepOrigin) {
      const baseProduct = sepOrigin.baseProduct;
      const normBaseName = normalizeGroceryText(baseProduct.name);
      const optLabel = sepOrigin.entry.variantLabel || sepOrigin.entry.optionLabel;
      if (normBaseName) {
        existingNormNames.add(normBaseName);
        const combinedSep = normalizeGroceryText(`${baseProduct.name} ${optLabel}`);
        if (combinedSep) existingNormNames.add(combinedSep);

        const isBareBaseExact =
          normBaseName === normQuery || areGroceryNamesEquivalent(baseProduct.name, rawQuery);
        const classicVar = findClassicVariantForProduct(baseProduct);
        const matchesClassicVar = Boolean(
          classicVar && sepOrigin.entry.variantId === classicVar.id
        );

        isSepClassicMatchOnBase = isBareBaseExact && matchesClassicVar;
        isSepClassicBasePrefix = Boolean(
          !isBareBaseExact &&
          normQuery.length >= 2 &&
          normBaseName.startsWith(normQuery) &&
          matchesClassicVar
        );
        if (isSepClassicMatchOnBase) {
          exactCatalogMatch = product;
        }
      }
      if (optLabel && normBaseName) {
        const bMeaningful = getMeaningfulQueryTokens(tokenize(normBaseName));
        if (
          isOptionQueryExactMatch(
            baseProduct.name,
            optLabel,
            rawQuery,
            normQuery,
            qMeaningfulTokens,
            bMeaningful
          )
        ) {
          isSepExactOptionMatch = true;
          exactCatalogMatch = product;
        }
      }
    }

    for (const variant of product.variants ?? []) {
      const combinedVar = normalizeGroceryText(`${product.name} ${variant.label}`);
      if (combinedVar) existingNormNames.add(combinedVar);
      const normVar = normalizeGroceryText(variant.label);
      if (normVar && normProductName && normVar.includes(normProductName)) {
        existingNormNames.add(normVar);
      }
      for (const fmt of variant.formats ?? []) {
        const combinedVarFmt = normalizeGroceryText(
          `${product.name} ${variant.label} ${fmt.label}`
        );
        if (combinedVarFmt) existingNormNames.add(combinedVarFmt);
      }
    }
    for (const fmt of product.formats ?? []) {
      const combinedFmt = normalizeGroceryText(`${product.name} ${fmt.label}`);
      if (combinedFmt) existingNormNames.add(combinedFmt);
    }
    if (normProductName === normQuery) {
      exactCatalogMatch = product;
    } else if (!exactCatalogMatch && areGroceryNamesEquivalent(product.name, rawQuery)) {
      exactCatalogMatch = product;
    }
    const brandGroup = brandGroupById?.get(product.id);
    if (brandGroup) {
      for (const m of brandGroup.members) {
        const normMemberName = normalizeGroceryText(m.product.name);
        if (normMemberName) existingNormNames.add(normMemberName);
        if (normMemberName === normQuery || areGroceryNamesEquivalent(m.product.name, rawQuery)) {
          exactCatalogMatch = product;
        }
        const combinedFamilyBrand = normalizeGroceryText(`${brandGroup.familyName} ${m.brandLabel}`);
        if (combinedFamilyBrand) existingNormNames.add(combinedFamilyBrand);
        for (const v of m.product.variants ?? []) {
          const combinedVar = normalizeGroceryText(`${m.product.name} ${v.label}`);
          if (combinedVar) existingNormNames.add(combinedVar);
        }
      }
    }
    const placeSearchTokens = [
      product.notes,
      product.buyPlace,
      ...(product.placePrices?.map((p) => p.place) ?? []),
      ...(product.variants?.map((v) => v.label) ?? []),
      ...(product.variants?.map((v) => v.notes) ?? []),
      ...(product.variants?.flatMap((v) => v.formats?.map((f) => f.label) ?? []) ?? []),
      ...(product.formats?.map((f) => f.label) ?? []),
      ...(brandGroup
        ? brandGroup.members.flatMap((m) => [
            m.product.name,
            m.brandLabel,
            m.product.notes,
            m.product.buyPlace,
            ...(m.product.placePrices?.map((p) => p.place) ?? []),
            ...(m.product.variants?.map((v) => v.label) ?? []),
            ...(m.product.variants?.map((v) => v.notes) ?? []),
          ])
        : []),
    ]
      .filter(Boolean)
      .join(' ');
    const baseMeta = scoreGrocerySearchCandidate(
      product.name,
      product.category,
      placeSearchTokens || undefined,
      rawQuery,
      semanticMembers
    );
    const isExactOptionProduct = exactOptionMatch?.product.id === product.id;
    if (baseMeta || isExactOptionProduct || isSepClassicMatchOnBase || isSepExactOptionMatch) {
      const matchedVariant =
        (isExactOptionProduct && exactOptionMatch.variantId && exactOptionMatch.variantLabel
          ? { id: exactOptionMatch.variantId, label: exactOptionMatch.variantLabel }
          : undefined) ?? resolveMatchedVariantForQuery(product, rawQuery);
      const effectiveBase: SmartSearchMatchMeta = isSepClassicMatchOnBase
        ? {
            score: 1000,
            matchKind: 'exact',
          }
        : isSepExactOptionMatch
          ? {
              score: Math.max(baseMeta?.score ?? 0, 965),
              matchKind: 'exact',
            }
          : isExactOptionProduct
            ? {
                score: Math.max(baseMeta?.score ?? 0, 945),
                matchKind: 'exact',
              }
            : isSepClassicBasePrefix && baseMeta
              ? {
                  ...baseMeta,
                  score: baseMeta.score + 35,
                }
              : baseMeta!;
      const meta: SmartSearchMatchMeta = matchedVariant
        ? {
            ...effectiveBase,
            matchedVariantId: matchedVariant.id,
            matchedVariantLabel: matchedVariant.label,
          }
        : effectiveBase;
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
    suggestions: suggestions.slice(0, 18),
    exactCatalogMatch,
    exactQuickMatch,
  };
}
