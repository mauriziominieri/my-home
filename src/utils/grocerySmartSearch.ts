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

const NON_EQUIVALENT_ITALIAN_PAIRS = new Set<string>([
  'sedani|sedano',
  'penna|penne',
  'latta|latte',
  'pasta|pasti',
  'sala|sale',
  'colla|colle',
  'peste|pesto',
  'mela|melo',
  'mele|melo',
  'pera|pero',
  'pere|pero',
  'torta|torto',
  'torte|torti',
]);

export function areItalianWordsEquivalent(a: string, b: string): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  const pairKey = a < b ? `${a}|${b}` : `${b}|${a}`;
  if (NON_EQUIVALENT_ITALIAN_PAIRS.has(pairKey)) return false;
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
      'campagnole',
      'molinetti',
      'ritornelli',
      'baiocchi',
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
    triggers: ['pesce', 'pesci', 'pesc', 'pescheria'],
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
  { name: 'Assorbenti', category: 'Casa & Altro', keywords: 'igiene persona' },
  { name: 'Dischetti struccanti', category: 'Casa & Altro', keywords: 'cotone viso' },
  { name: 'Cerotti', category: 'Casa & Altro', keywords: 'farmacia medicazione ferite', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Croccantini gatto', category: 'Casa & Altro', keywords: 'cibo gatti animali pet', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Croccantini cane', category: 'Casa & Altro', keywords: 'cibo cani animali pet', nonFood: true, buyPlace: 'Dove capita' },
  { name: 'Lettiera gatto', category: 'Casa & Altro', keywords: 'sabbia gatti animali pet', nonFood: true, buyPlace: 'Dove capita' },

  // Dispensa, Pasta (tutti i formati), Riso, Panetteria, Condimenti, Scatolame & Snack salati
  { name: 'Pane', category: 'Dispensa', keywords: 'fresco pagnotta rosetta ciabatta' },
  { name: 'Pan grattato', category: 'Dispensa', keywords: 'pangrattato pane grattugiato impanatura' },
  { name: 'Pancarrè', category: 'Dispensa', keywords: 'pane cassetta tramezzini bauletto' },
  { name: 'Piadina', category: 'Dispensa', keywords: 'sfogliata romagnola pane wrap' },
  { name: 'Focaccia', category: 'Dispensa', keywords: 'pane forno' },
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
  { name: 'Calamarata', category: 'Dispensa', keywords: 'pasta anelli pesce' },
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
  { name: 'Farina 00', category: 'Dispensa', keywords: 'cucina dolci pizza' },
  { name: 'Farina manitoba', category: 'Dispensa', keywords: 'lievitati pizza pane' },
  { name: 'Farina integrale', category: 'Dispensa', keywords: 'cucina pane' },
  { name: 'Farina di ceci', category: 'Dispensa', keywords: 'farinata legumi' },
  { name: 'Amido di mais', category: 'Dispensa', keywords: 'maizena frumina dolci' },
  { name: 'Tonno in scatola', category: 'Dispensa', keywords: 'rio mare pesce' },
  { name: 'Sgombro', category: 'Dispensa', keywords: 'filetti pesce scatola' },
  { name: 'Acciughe', category: 'Dispensa', keywords: 'alici sottolio pesce' },
  { name: 'Fagioli borlotti', category: 'Dispensa', keywords: 'legumi scatola' },
  { name: 'Fagioli cannellini', category: 'Dispensa', keywords: 'legumi scatola' },
  { name: 'Ceci', category: 'Dispensa', keywords: 'legumi scatola' },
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

  // Frigo & Surgelati (Latticini, Formaggi, Pasta fresca, Carne, Salumi, Pesce, Surgelati)
  { name: 'Latte', category: 'Frigo & Surgelati', keywords: 'fresco parzialmente scremato intero' },
  { name: 'Latte senza lattosio', category: 'Frigo & Surgelati', keywords: 'zymil alta digeribilita' },
  { name: 'Uova', category: 'Frigo & Surgelati', keywords: 'fresche gallina' },
  { name: 'Burro', category: 'Frigo & Surgelati', keywords: 'latticini cucina' },
  { name: 'Ricotta', category: 'Frigo & Surgelati', keywords: 'fresca formaggio latticini' },
  { name: 'Fiocchi di latte', category: 'Frigo & Surgelati', keywords: 'jocca formaggio proteico' },
  { name: 'Mozzarella', category: 'Frigo & Surgelati', keywords: 'fior di latte formaggio' },
  { name: 'Mozzarella di bufala', category: 'Frigo & Surgelati', keywords: 'campana dop formaggio' },
  { name: 'Burrata', category: 'Frigo & Surgelati', keywords: 'pugliese fresca formaggio' },
  { name: 'Stracciatella', category: 'Frigo & Surgelati', keywords: 'pugliese fresca formaggio' },
  { name: 'Parmigiano Reggiano', category: 'Frigo & Surgelati', keywords: 'grana formaggio' },
  { name: 'Grana Padano', category: 'Frigo & Surgelati', keywords: 'parmigiano formaggio' },
  { name: 'Pecorino Romano', category: 'Frigo & Surgelati', keywords: 'carbonara formaggio' },
  { name: 'Gorgonzola', category: 'Frigo & Surgelati', keywords: 'dolce piccante formaggio' },
  { name: 'Taleggio', category: 'Frigo & Surgelati', keywords: 'formaggio molle dop' },
  { name: 'Asiago', category: 'Frigo & Surgelati', keywords: 'formaggio fresco stagionato' },
  { name: 'Robiola', category: 'Frigo & Surgelati', keywords: 'osella formaggio spalmabile' },
  { name: 'Stracchino', category: 'Frigo & Surgelati', keywords: 'crescenza formaggio fresco' },
  { name: 'Philadelphia', category: 'Frigo & Surgelati', keywords: 'formaggio spalmabile' },
  { name: 'Mascarpone', category: 'Frigo & Surgelati', keywords: 'tiramisu formaggio crema' },
  { name: 'Scamorza', category: 'Frigo & Surgelati', keywords: 'affumicata dolce formaggio' },
  { name: 'Provolone', category: 'Frigo & Surgelati', keywords: 'provola formaggio' },
  { name: 'Brie', category: 'Frigo & Surgelati', keywords: 'formaggio francese' },
  { name: 'Feta', category: 'Frigo & Surgelati', keywords: 'formaggio greco insalata' },
  { name: 'Sottilette', category: 'Frigo & Surgelati', keywords: 'formaggio toast' },
  { name: 'Panna da cucina', category: 'Frigo & Surgelati', keywords: 'chef condimento' },
  { name: 'Panna fresca', category: 'Frigo & Surgelati', keywords: 'dolci montare' },
  { name: 'Besciamella', category: 'Frigo & Surgelati', keywords: 'lasagne condimento' },
  { name: 'Yogurt greco', category: 'Frigo & Surgelati', keywords: 'colazione bianco fage' },
  { name: 'Yogurt', category: 'Frigo & Surgelati', keywords: 'frutta bianco' },
  { name: 'Kefir', category: 'Frigo & Surgelati', keywords: 'yogurt probiotico' },
  { name: 'Tofu', category: 'Frigo & Surgelati', keywords: 'soia vegano proteine vegetali bio' },
  { name: 'Tempeh', category: 'Frigo & Surgelati', keywords: 'soia vegano proteine vegetali' },
  { name: 'Seitan', category: 'Frigo & Surgelati', keywords: 'vegano proteine vegetali' },
  { name: 'Hummus', category: 'Frigo & Surgelati', keywords: 'ceci crema tahina etnico' },
  { name: 'Pasta sfoglia', category: 'Frigo & Surgelati', keywords: 'rotonda rettangolare torte' },
  { name: 'Tortellini', category: 'Frigo & Surgelati', keywords: 'pasta fresca ripiena' },
  { name: 'Ravioli', category: 'Frigo & Surgelati', keywords: 'pasta fresca ricotta spinaci' },
  { name: 'Gnocchi', category: 'Frigo & Surgelati', keywords: 'patate pasta fresca' },
  { name: 'Prosciutto cotto', category: 'Frigo & Surgelati', keywords: 'affettato salumi' },
  { name: 'Prosciutto crudo', category: 'Frigo & Surgelati', keywords: 'parma san daniele affettato salumi' },
  { name: 'Salame', category: 'Frigo & Surgelati', keywords: 'milano ungherese affettato salumi' },
  { name: 'Speck', category: 'Frigo & Surgelati', keywords: 'affettato salumi' },
  { name: 'Bresaola', category: 'Frigo & Surgelati', keywords: 'valtellina affettato salumi' },
  { name: 'Mortadella', category: 'Frigo & Surgelati', keywords: 'bologna pistacchio affettato salumi' },
  { name: 'Pancetta a cubetti', category: 'Frigo & Surgelati', keywords: 'affumicata dolce carbonara affettati' },
  { name: 'Guanciale', category: 'Frigo & Surgelati', keywords: 'carbonara amatriciana salumi' },
  { name: 'Petto di pollo', category: 'Frigo & Surgelati', keywords: 'carne macelleria' },
  { name: 'Fesa di tacchino', category: 'Frigo & Surgelati', keywords: 'affettato pollo carne' },
  { name: 'Carne macinata', category: 'Frigo & Surgelati', keywords: 'ragu manzo polpette' },
  { name: 'Bistecca di manzo', category: 'Frigo & Surgelati', keywords: 'costata filetto carne' },
  { name: 'Arista di maiale', category: 'Frigo & Surgelati', keywords: 'lonza arrosto carne' },
  { name: 'Hamburger', category: 'Frigo & Surgelati', keywords: 'carne svizzera burger' },
  { name: 'Salsiccia', category: 'Frigo & Surgelati', keywords: 'carne maiale luganega' },
  { name: 'Wurstel', category: 'Frigo & Surgelati', keywords: 'carne' },
  { name: 'Arrosticini', category: 'Frigo & Surgelati', keywords: 'carne spiedini griglia' },
  { name: 'Salmone affumicato', category: 'Frigo & Surgelati', keywords: 'pesce norvegese' },
  { name: 'Salmone fresco', category: 'Frigo & Surgelati', keywords: 'filetto trancio pesce' },
  { name: 'Orata', category: 'Frigo & Surgelati', keywords: 'pesce fresco' },
  { name: 'Branzino', category: 'Frigo & Surgelati', keywords: 'spigola pesce fresco' },
  { name: 'Merluzzo', category: 'Frigo & Surgelati', keywords: 'filetti pesce surgelato' },
  { name: 'Gamberi', category: 'Frigo & Surgelati', keywords: 'code mazzancolle scampi crostacei pesce' },
  { name: 'Calamari', category: 'Frigo & Surgelati', keywords: 'seppie polpo pesce' },
  { name: 'Cozze', category: 'Frigo & Surgelati', keywords: 'vongole molluschi frutti di mare' },
  { name: 'Misto scoglio', category: 'Frigo & Surgelati', keywords: 'frutti di mare surgelato spaghetti' },
  { name: 'Edamame', category: 'Frigo & Surgelati', keywords: 'soia fagioli surgelati poke' },
  { name: 'Piselli surgelati', category: 'Frigo & Surgelati', keywords: 'freezer verdure' },
  { name: 'Spinaci surgelati', category: 'Frigo & Surgelati', keywords: 'freezer verdure' },
  { name: 'Minestrone surgelato', category: 'Frigo & Surgelati', keywords: 'zuppa verdure freezer' },
  { name: 'Patatine surgelate', category: 'Frigo & Surgelati', keywords: 'forno fritte freezer' },
  { name: 'Pizza surgelata', category: 'Frigo & Surgelati', keywords: 'margherita diavola freezer' },
  { name: 'Bastoncini di pesce', category: 'Frigo & Surgelati', keywords: 'findus surgelati' },
  { name: 'Sofficini', category: 'Frigo & Surgelati', keywords: 'findus surgelati' },
  { name: 'Gelato', category: 'Frigo & Surgelati', keywords: 'vaschetta coni algida magnum surgelati' },
  { name: 'Ghiaccioli', category: 'Frigo & Surgelati', keywords: 'estivi surgelati' },

  // Colazione, Biscotti, Merendine & Dolci
  { name: 'Caffè macinato', category: 'Colazione & Dolci', keywords: 'moka lavazza illy' },
  { name: 'Capsule caffè', category: 'Colazione & Dolci', keywords: 'nespresso cialde' },
  { name: 'Tè verde', category: 'Colazione & Dolci', keywords: 'matcha infuso' },
  { name: 'Matcha', category: 'Colazione & Dolci', keywords: 'te verde polvere giapponese' },
  { name: 'Camomilla', category: 'Colazione & Dolci', keywords: 'tisana infuso' },
  { name: 'Biscotti', category: 'Colazione & Dolci', keywords: 'frollini colazione' },
  { name: 'Gocciole', category: 'Colazione & Dolci', keywords: 'biscotti pavesi cioccolato' },
  { name: 'Abbracci', category: 'Colazione & Dolci', keywords: 'biscotti mulino bianco' },
  { name: 'Pan di Stelle', category: 'Colazione & Dolci', keywords: 'biscotti cacao stelle' },
  { name: 'Macine', category: 'Colazione & Dolci', keywords: 'biscotti mulino bianco panna' },
  { name: 'Ritornelli', category: 'Colazione & Dolci', keywords: 'biscotti mulino bianco' },
  { name: 'Tarallucci', category: 'Colazione & Dolci', keywords: 'biscotti mulino bianco' },
  { name: 'Galletti', category: 'Colazione & Dolci', keywords: 'biscotti mulino bianco' },
  { name: 'Baiocchi', category: 'Colazione & Dolci', keywords: 'biscotti nocciola mulino bianco' },
  { name: 'Oro Saiwa', category: 'Colazione & Dolci', keywords: 'biscotti secchi petit colazione' },
  { name: 'Oro Ciok', category: 'Colazione & Dolci', keywords: 'biscotti cioccolato saiwa' },
  { name: 'Togo', category: 'Colazione & Dolci', keywords: 'biscotti bastoncini cioccolato pavesi' },
  { name: 'Mikado', category: 'Colazione & Dolci', keywords: 'biscotti bastoncini cioccolato' },
  { name: 'Pavesini', category: 'Colazione & Dolci', keywords: 'biscotti secchi tiramisu pavesi' },
  { name: 'Savoiardi', category: 'Colazione & Dolci', keywords: 'biscotti tiramisu' },
  { name: 'Ringo', category: 'Colazione & Dolci', keywords: 'biscotti sandwich pavesi' },
  { name: 'Oreo', category: 'Colazione & Dolci', keywords: 'biscotti cacao crema' },
  { name: 'Grisbì', category: 'Colazione & Dolci', keywords: 'biscotti ripieni cioccolato' },
  { name: 'Wafer', category: 'Colazione & Dolci', keywords: 'loacker nocciola vaniglia biscotti' },
  { name: 'Fette biscottate', category: 'Colazione & Dolci', keywords: 'colazione classiche integrali' },
  { name: 'Cornetti', category: 'Colazione & Dolci', keywords: 'brioche colazione mulino bianco' },
  { name: 'Plumcake', category: 'Colazione & Dolci', keywords: 'yogurt merendine mulino bianco colazione' },
  { name: 'Crostatine', category: 'Colazione & Dolci', keywords: 'albicocca cioccolato merendine' },
  { name: 'Flauti', category: 'Colazione & Dolci', keywords: 'merendine latte cioccolato mulino bianco' },
  { name: 'Buondì', category: 'Colazione & Dolci', keywords: 'brioche motta colazione' },
  { name: 'Fiesta', category: 'Colazione & Dolci', keywords: 'merendina ferrero arancia cacao' },
  { name: 'Kinder Brioss', category: 'Colazione & Dolci', keywords: 'merendina colazione ferrero' },
  { name: 'Kinder Delice', category: 'Colazione & Dolci', keywords: 'merendina cacao ferrero' },
  { name: 'Kinder Fetta al Latte', category: 'Colazione & Dolci', keywords: 'merendina fresca frigo' },
  { name: 'Kinder Pinguì', category: 'Colazione & Dolci', keywords: 'merendina fresca frigo cioccolato' },
  { name: 'Kinder Bueno', category: 'Colazione & Dolci', keywords: 'snack wafer nocciola cioccolato' },
  { name: 'Duplo', category: 'Colazione & Dolci', keywords: 'snack cioccolato ferrero' },
  { name: 'Pocket Coffee', category: 'Colazione & Dolci', keywords: 'cioccolatini caffe ferrero' },
  { name: 'Cereali', category: 'Colazione & Dolci', keywords: 'corn flakes muesli granola colazione' },
  { name: 'Muesli', category: 'Colazione & Dolci', keywords: 'avena cereali colazione' },
  { name: 'Fiocchi d\'avena', category: 'Colazione & Dolci', keywords: 'porridge colazione' },
  { name: 'Marmellata', category: 'Colazione & Dolci', keywords: 'confettura fragole albicocche' },
  { name: 'Miele', category: 'Colazione & Dolci', keywords: 'millefiori acacia' },
  { name: 'Nutella', category: 'Colazione & Dolci', keywords: 'crema nocciole spalmabile' },
  { name: 'Crema di pistacchio', category: 'Colazione & Dolci', keywords: 'spalmabile dolce' },
  { name: 'Burro d\'arachidi', category: 'Colazione & Dolci', keywords: 'crema spalmabile proteico' },
  { name: 'Cioccolato fondente', category: 'Colazione & Dolci', keywords: 'tavoletta dolci lindt' },
  { name: 'Cioccolato al latte', category: 'Colazione & Dolci', keywords: 'tavoletta dolci' },
  { name: 'Cacao amaro', category: 'Colazione & Dolci', keywords: 'polvere dolci tiramisu' },
  { name: 'Zucchero', category: 'Colazione & Dolci', keywords: 'bianco canna velo' },
  { name: 'Zucchero di canna', category: 'Colazione & Dolci', keywords: 'colazione dolci' },
  { name: 'Lievito per dolci', category: 'Colazione & Dolci', keywords: 'paneangeli torte' },
  { name: 'Caramelle', category: 'Colazione & Dolci', keywords: 'gommose mentine liquirizia' },
  { name: 'Barrette ai cereali', category: 'Colazione & Dolci', keywords: 'snack proteiche colazione' },
  { name: 'Mandorle', category: 'Colazione & Dolci', keywords: 'frutta secca' },
  { name: 'Noci', category: 'Colazione & Dolci', keywords: 'frutta secca' },
  { name: 'Nocciole', category: 'Colazione & Dolci', keywords: 'frutta secca' },
  { name: 'Pistacchi', category: 'Colazione & Dolci', keywords: 'frutta secca aperitivo' },
  { name: 'Anacardi', category: 'Colazione & Dolci', keywords: 'frutta secca' },
  { name: 'Pinoli', category: 'Colazione & Dolci', keywords: 'pesto frutta secca' },
  { name: 'Bacche di goji', category: 'Colazione & Dolci', keywords: 'superfood bio frutta secca' },
  { name: 'Semi di chia', category: 'Colazione & Dolci', keywords: 'superfood bio' },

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
  { name: 'Pesche', category: 'Frutta & Verdura', keywords: 'frutta nettarine' },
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
  { name: 'Spinaci', category: 'Frutta & Verdura', keywords: 'foglia verdura' },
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
  { name: 'Fagiolini', category: 'Frutta & Verdura', keywords: 'cornetti verdura' },
  { name: 'Basilico', category: 'Frutta & Verdura', keywords: 'fresco erbe aromatiche' },
  { name: 'Prezzemolo', category: 'Frutta & Verdura', keywords: 'fresco erbe aromatiche' },
  { name: 'Rosmarino', category: 'Frutta & Verdura', keywords: 'fresco erbe aromatiche' },
  { name: 'Salvia', category: 'Frutta & Verdura', keywords: 'fresco erbe aromatiche' },
  { name: 'Timo', category: 'Frutta & Verdura', keywords: 'fresco erbe aromatiche' },
  { name: 'Menta', category: 'Frutta & Verdura', keywords: 'fresco erbe aromatiche' },

  // Bevande (Acque, Vegetali, Succhi, Bibite, Birre, Vini & Liquori)
  { name: 'Acqua naturale', category: 'Bevande', keywords: 'bottiglie cassa' },
  { name: 'Acqua frizzante', category: 'Bevande', keywords: 'bottiglie gassata cassa' },
  { name: 'Latte di soia', category: 'Bevande', keywords: 'bevanda vegetale alpro' },
  { name: 'Latte d\'avena', category: 'Bevande', keywords: 'bevanda vegetale oatly alpro' },
  { name: 'Latte di mandorla', category: 'Bevande', keywords: 'bevanda vegetale' },
  { name: 'Latte di riso', category: 'Bevande', keywords: 'bevanda vegetale' },
  { name: 'Latte di cocco', category: 'Bevande', keywords: 'bevanda vegetale' },
  { name: 'Succo di frutta', category: 'Bevande', keywords: 'arancia pera pesca ace' },
  { name: 'Succo di mela', category: 'Bevande', keywords: 'succo frutta mele' },
  { name: 'Succo d\'arancia', category: 'Bevande', keywords: 'spremuta colazione' },
  { name: 'Coca-Cola', category: 'Bevande', keywords: 'bibita cola' },
  { name: 'Aranciata', category: 'Bevande', keywords: 'fanta bibita' },
  { name: 'Limonata', category: 'Bevande', keywords: 'bibita limonsoda' },
  { name: 'Chinotto', category: 'Bevande', keywords: 'bibita lurisia' },
  { name: 'Acqua tonica', category: 'Bevande', keywords: 'schweppes gin cocktail' },
  { name: 'Energy drink', category: 'Bevande', keywords: 'red bull monster gatorade' },
  { name: 'Birra', category: 'Bevande', keywords: 'bottiglia lattina ichnusa peroni' },
  { name: 'Birra artigianale', category: 'Bevande', keywords: 'ipa lager birra' },
  { name: 'Vino rosso', category: 'Bevande', keywords: 'bottiglia chianti barolo' },
  { name: 'Vino bianco', category: 'Bevande', keywords: 'bottiglia chardonnay pinot' },
  { name: 'Prosecco', category: 'Bevande', keywords: 'spumante valdobbiadene' },
  { name: 'Aperitivo', category: 'Bevande', keywords: 'spritz aperol campari crodino' },
  { name: 'Limoncello', category: 'Bevande', keywords: 'liquore digestivo' },
  { name: 'Amaro', category: 'Bevande', keywords: 'digestivo liquore montenegro averna' },
  { name: 'Tè freddo', category: 'Bevande', keywords: 'pesca limone estathe' },

  // Salumi, Formaggi, Carni, Pesce & Specialità Rare
  { name: 'Coppa', category: 'Frigo & Surgelati', keywords: 'piacentina affettati salumi' },
  { name: 'Culatello', category: 'Frigo & Surgelati', keywords: 'zibello prosciutto affettati salumi' },
  { name: 'Nduja', category: 'Frigo & Surgelati', keywords: 'calabrese piccante spalmabile salumi' },
  { name: 'Soppressata', category: 'Frigo & Surgelati', keywords: 'salame calabrese salumi' },
  { name: 'Cotechino', category: 'Frigo & Surgelati', keywords: 'lenticchie salumi natale' },
  { name: 'Porchetta', category: 'Frigo & Surgelati', keywords: 'affettati arrosto salumi' },
  { name: 'Lardo', category: 'Frigo & Surgelati', keywords: 'colonnata salumi' },
  { name: 'Caciocavallo', category: 'Frigo & Surgelati', keywords: 'silano formaggio scamorza' },
  { name: 'Squacquerone', category: 'Frigo & Surgelati', keywords: 'piadina romagna formaggio spalmabile' },
  { name: 'Toma', category: 'Frigo & Surgelati', keywords: 'piemontese formaggio' },
  { name: 'Montasio', category: 'Frigo & Surgelati', keywords: 'dop formaggio' },
  { name: 'Primo sale', category: 'Frigo & Surgelati', keywords: 'formaggio fresco leggero' },
  { name: 'Camembert', category: 'Frigo & Surgelati', keywords: 'brie formaggio francese' },
  { name: 'Roquefort', category: 'Frigo & Surgelati', keywords: 'erborinato formaggio francese' },
  { name: 'Spiedini', category: 'Frigo & Surgelati', keywords: 'carne griglia arrosticini' },
  { name: 'Spezzatino', category: 'Frigo & Surgelati', keywords: 'manzo vitello carne' },
  { name: 'Costine', category: 'Frigo & Surgelati', keywords: 'maiale griglia carne' },
  { name: 'Trippa', category: 'Frigo & Surgelati', keywords: 'carne bovina' },
  { name: 'Fegato', category: 'Frigo & Surgelati', keywords: 'carne' },
  { name: 'Sogliola', category: 'Frigo & Surgelati', keywords: 'filetti pesce fresco' },
  { name: 'Platessa', category: 'Frigo & Surgelati', keywords: 'filetti pesce surgelato' },
  { name: 'Pesce spada', category: 'Frigo & Surgelati', keywords: 'trancio pesce' },
  { name: 'Polpo', category: 'Frigo & Surgelati', keywords: 'insalata pesce molluschi' },
  { name: 'Vongole', category: 'Frigo & Surgelati', keywords: 'spaghetti molluschi frutti di mare' },
  { name: 'Cicerchie', category: 'Dispensa', keywords: 'legumi zuppa' },
  { name: 'Fave', category: 'Frutta & Verdura', keywords: 'legumi fresche' },
  { name: 'Lupini', category: 'Dispensa', keywords: 'legumi snack' },
  { name: 'Bergamotto', category: 'Frutta & Verdura', keywords: 'agrumi frutta calabria' },
  { name: 'Lime', category: 'Frutta & Verdura', keywords: 'agrumi cocktail frutta' },
  { name: 'Mela cotogna', category: 'Frutta & Verdura', keywords: 'frutta confettura' },
  { name: 'Maracuja', category: 'Frutta & Verdura', keywords: 'frutto della passione esotica' },
  { name: 'Litchi', category: 'Frutta & Verdura', keywords: 'frutta esotica' },
  { name: 'Funghi cardoncelli', category: 'Frutta & Verdura', keywords: 'funghi pugliesi' },
  { name: 'Cardi', category: 'Frutta & Verdura', keywords: 'verdura invernale' },
  { name: 'Borragine', category: 'Frutta & Verdura', keywords: 'erbette ripieno verdura' },
  { name: 'Crescione', category: 'Frutta & Verdura', keywords: 'insalata verdura' },
  { name: 'Anice stellato', category: 'Dispensa', keywords: 'spezie dolci vin brule' },
  { name: 'Cardamomo', category: 'Dispensa', keywords: 'spezie orientali' },
  { name: 'Bacche di ginepro', category: 'Dispensa', keywords: 'spezie arrosto' },
  { name: 'Vaniglia', category: 'Colazione & Dolci', keywords: 'bacca estratto dolci' },
  { name: 'Muffin', category: 'Colazione & Dolci', keywords: 'dolci colazione cioccolato' },
  { name: 'Panettone', category: 'Colazione & Dolci', keywords: 'pandoro colomba natale dolci' },
  { name: 'Pandoro', category: 'Colazione & Dolci', keywords: 'panettone natale dolci' },
  { name: 'Baguette', category: 'Dispensa', keywords: 'pane francese forno' },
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
    const closeness = Math.max(0, 30 - Math.max(0, normName.length - normQuery.length));
    return { score: 900 + closeness, matchKind: 'prefix' };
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
    suggestions: suggestions.slice(0, 12),
    exactCatalogMatch,
    exactQuickMatch,
  };
}
