import {
  HomeArticleRecord,
  RecipeAuthor,
  RecipeCategory,
  RecipeRecord,
} from '../types/home';

export const SYSTEM_ROOM_RECIPES = '__ricette__';

export const RECIPE_CATEGORIES: readonly RecipeCategory[] = [
  'Primi',
  'Secondi',
  'Contorni',
  'Antipasti & Salse',
  'Pane & Lievitati',
  'Dolci',
  'Altro',
] as const;

export const RECIPE_AUTHORS: readonly RecipeAuthor[] = [
  'Maurizio',
  'Roberta',
  'Entrambi',
] as const;

const ROBERTA_EMAIL = 'dellangeloroberta@gmail.com';
const MAURIZIO_EMAIL = 'mauminieri@gmail.com';

export function resolveDefaultRecipeAuthor(email?: string | null): RecipeAuthor {
  const norm = (email || '').trim().toLowerCase();
  if (norm === ROBERTA_EMAIL) return 'Roberta';
  if (norm === MAURIZIO_EMAIL) return 'Maurizio';
  return 'Entrambi';
}

export function normalizeRecipeCategory(raw?: string | null): RecipeCategory {
  const val = (raw || '').trim();
  if ((RECIPE_CATEGORIES as readonly string[]).includes(val)) {
    return val as RecipeCategory;
  }
  return 'Altro';
}

export function normalizeRecipeAuthor(raw?: string | null): RecipeAuthor {
  const val = (raw || '').trim();
  if ((RECIPE_AUTHORS as readonly string[]).includes(val)) {
    return val as RecipeAuthor;
  }
  return 'Entrambi';
}

function normalizeRecipeMatchText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const RECIPE_TITLE_CATEGORY_RULES: ReadonlyArray<{
  pattern: RegExp;
  category: RecipeCategory;
}> = [
  // Dolci disambiguation first (before soup/salami/bread/pasta rules)
  {
    pattern:
      /\b(tiramis[u]?|zuppa\s+inglese|salame\s+(?:di|al)\s+cioccolato|pan\s+di\s+spagna|torta\s+caprese|torta(?!\s+(?:salata|rustica))|tortino(?!\s+(?:salat[oa]|di\s+(?:patate|verdur\w*)))|crostata(?!\s+salata)|strudel(?!\s+salato)|plumcake(?!\s+salato)|muffin(?!\s+salat\w*)|ciambell\w*(?!\s+(?:rustic\w*|salat\w*))|brioche(?!\s+salat\w*)|cornett\w*(?!\s+salat\w*)|crepes?(?!\s+salat\w*)|crespell\w*\s+dolc\w*)\b/,
    category: 'Dolci',
  },
  {
    pattern:
      /\b(cheesecake|panna\s+cotta|budin[oi]|mousse(?!\s+(?:salat\w*|di\s+(?:prosciutto|tonno|salmone|mortadella)))|semifredd[oi]|gelat[oi]|sorbett[oi]|granita|cannol[oi](?!\s+salat\w*)|baba|sfogliatell\w*|pastiera|cassata|profiterole?s?|bigne|eclair|millefoglie|cupcake|brownie|cookie|biscott\w*|frollin\w*|cantucci|amaretti|mering\w*|macaron|krapfen|bombolon\w*|frittell\w*(?!\s+di\s+(?:zucchin\w*|fiori|ceci|patate|baccala|verdur\w*))|chiacchiere|castagnole|panettone|pandoro|colomba|maritozz\w*|croissant|pancake|waffle|crumble|clafoutis|sbrisolona|tenerina|crema\s+pasticcera|crema\s+al\s+mascarpone|zabaione|torrone|marron\s+glace|nutella|marmellata|confettura|dolc[ei])\b/,
    category: 'Dolci',
  },
  // Pane & Lievitati (including savory tarts / quiches / pizza / focaccia / bread)
  {
    pattern:
      /\b(torta\s+(?:salata|rustica)|quiche|erbazzone|pizz[ae]|pinsa|calzon[ei]|focacci[ae]|schiacciat[ae]|pane(?!\s+(?:grattugiato|grattato))|panin[oi]|pagnott[ae]|filone|baguette|ciabatt[ae]|piadin[ae]|tigell\w*|crescentin[ae]|gnocco\s+fritto|tarall\w*|grissin\w*|cracker|pan\s+brioche|impasto\b|lievitat\w*|lievito\s+madre|biga|poolish|tortilla|naan|pita|rustic[oi])\b/,
    category: 'Pane & Lievitati',
  },
  // Primi (matched before sauces so "Pasta al pesto" / "Spaghetti al ragu" stay Primi)
  {
    pattern:
      /\b(carbonara|amatriciana|cacio\s+e\s+pepe|gricia|zozzona|nerano|checca|bolognese|pasta\b|spaghett\w*|penne|rigatoni|fusilli|farfalle|orecchiette|trofie|tagliatell\w*|tagliolin\w*|fettuccin\w*|pappardell\w*|bucatini|linguin\w*|mezze\s+maniche|paccheri|tonnarelli|pizzoccheri|canederli|gnocch\w*|lasagn\w*|cannellon\w*|raviol\w*|tortellin\w*|tortellon\w*|agnolott\w*|cappellett\w*|passatelli|risott\w*|risi\s+e\s+bisi|riso(?!\s+(?:al\s+latte|dolce))|paella|cous\s*cous|couscous|farro|orzo|quinoa|polenta|minestra|minestrone|vellutata|passato\s+di\s+verdur\w*|zuppa|ribollita|pappa\s+al\s+pomodoro|brodo|ramen|noodles|spatzle|insalata\s+di\s+(?:pasta|riso|farro|orzo))\b/,
    category: 'Primi',
  },
  // Antipasti & Salse
  {
    pattern:
      /\b(antipast\w*|bruschett\w*|crostin\w*|croston\w*|tartin\w*|finger\s+food|aperitiv\w*|tagliere|caprese|vitello\s+tonnato|carpaccio|tartare|sformatin\w*|arancin\w*|suppli|olive\s+ascolane|panelle|frittell\w*\s+di\s+\w+|pate|hummus|guacamole|babaganoush|tzatziki|salsa\b|sugo\b|ragu|pesto|maionese|besciamella|citronette|vinaigrette|tapenade|giardiniera|involtini\s+primavera)\b/,
    category: 'Antipasti & Salse',
  },
  // Secondi (checked before Contorni so "Pollo con patate al forno" or "Salsiccia e friarielli" stays Secondi)
  {
    pattern:
      /\b(pollo|cacciatora|tacchino|petto\s+di|cosce\s+di|fesa|anatra|coniglio|manzo|vitello|maiale|arista|lonza|agnello|abbacchio|bistecca|tagliata|costata|fiorentina|filetto|arrosto|spezzatino|brasato|stracotto|ossobuco|scaloppine|cotolett\w*|involtini|polpett\w*|polpettone|hamburger|burger|salsicc\w*|costine|spiedini|braciole|saltimbocca|parmigiana|zucchine\s+ripiene|peperoni\s+ripieni|frittata|omelette|uova\b|shakshuka|pesce|salmone|merluzzo|baccala|branzino|spigola|orata|tonno|pesce\s+spada|calamari|seppie|polpo|gamber\w*|scampi|cozze|vongole|fritto\s+misto|impepata|tofu|seitan|tempeh|falafel|secondo)\b/,
    category: 'Secondi',
  },
  // Contorni
  {
    pattern:
      /\b(contorn\w*|insalat\w*(?!\s+di\s+(?:pollo|tonno|salmone|mare))|patate\s+(?:al\s+forno|arrosto|fritte|sabbiose|lesse)|pure\b|verdur\w*\s+(?:grigliat\w*|al\s+forno|saltat\w*|in\s+padella)|ratatouille|caponata|peperonata|cianfotta|melanzane\s+(?:a\s+funghetto|grigliat\w*)|zucchine\s+(?:trifolate|grigliat\w*)|funghi\s+trifolati|spinaci|friarielli|cicoria|bietole|asparagi|carciofi|cavolfiore|broccoli|finocchi\s+gratinati|fagiolini|piselli|cipolle\s+caramellate|pomodorini\s+confit|coleslaw)\b/,
    category: 'Contorni',
  },
];

export function inferRecipeCategory(
  title: string,
  ingredients: string[] = []
): RecipeCategory | null {
  const normTitle = normalizeRecipeMatchText(title);
  if (normTitle) {
    for (const rule of RECIPE_TITLE_CATEGORY_RULES) {
      if (rule.pattern.test(normTitle)) {
        return rule.category;
      }
    }
  }

  const normIng = normalizeRecipeMatchText(
    ingredients.filter((line) => !isRecipeIngredientHeader(line)).join(' ')
  );
  if (!normIng) return null;

  if (/\b(savoiardi|pavesini)\b/.test(normIng) && /\bmascarpone\b/.test(normIng)) {
    return 'Dolci';
  }
  if (
    /\b(pasta|spaghett\w*|penne|rigatoni|tagliatell\w*|gnocch\w*|risott\w*|carnaroli|arborio)\b/.test(
      normIng
    )
  ) {
    return 'Primi';
  }
  const hasSweetSignal =
    /\b(zucchero|cioccolato|cacao|vanillina|vaniglia|lievito\s+per\s+dolci|nutella|miele)\b/.test(
      normIng
    );
  const hasSavoryProtein =
    /\b(pollo|manzo|vitello|maiale|salmone|tonno|merluzzo|salsiccia|carne|pesce|aglio|cipolla)\b/.test(
      normIng
    );
  if (hasSweetSignal && !hasSavoryProtein) {
    return 'Dolci';
  }
  if (
    /\b(farina|manitoba)\b/.test(normIng) &&
    /\b(lievito\s+di\s+birra|lievito\s+madre)\b/.test(normIng) &&
    !hasSweetSignal
  ) {
    return 'Pane & Lievitati';
  }
  if (/\b(pollo|manzo|vitello|maiale|salmone|merluzzo|branzino|orata|carne|pesce)\b/.test(normIng)) {
    return 'Secondi';
  }

  return null;
}

export interface RecipeNameSuggestion {
  title: string;
  category: RecipeCategory;
}

const ITALIAN_RECIPE_SUGGESTIONS: ReadonlyArray<RecipeNameSuggestion> = [
  // Dolci
  { title: 'Tiramisù', category: 'Dolci' },
  { title: 'Tiramisù alle fragole', category: 'Dolci' },
  { title: 'Tiramisù al pistacchio', category: 'Dolci' },
  { title: 'Torta tenerina al cioccolato', category: 'Dolci' },
  { title: 'Torta di mele', category: 'Dolci' },
  { title: 'Torta caprese', category: 'Dolci' },
  { title: 'Torta della nonna', category: 'Dolci' },
  { title: 'Torta margherita', category: 'Dolci' },
  { title: 'Torta allo yogurt', category: 'Dolci' },
  { title: 'Crostata alla marmellata', category: 'Dolci' },
  { title: 'Crostata alla Nutella', category: 'Dolci' },
  { title: 'Crostata ricotta e cioccolato', category: 'Dolci' },
  { title: 'Cheesecake alle fragole', category: 'Dolci' },
  { title: 'Cheesecake al pistacchio', category: 'Dolci' },
  { title: 'Panna cotta ai frutti di bosco', category: 'Dolci' },
  { title: 'Salame di cioccolato', category: 'Dolci' },
  { title: 'Zuppa inglese', category: 'Dolci' },
  { title: 'Biscotti frollini', category: 'Dolci' },
  { title: 'Biscotti con gocce di cioccolato', category: 'Dolci' },
  { title: 'Cantucci alle mandorle', category: 'Dolci' },
  { title: 'Brownies al cioccolato', category: 'Dolci' },
  { title: 'Muffin al cioccolato', category: 'Dolci' },
  { title: 'Plumcake allo yogurt', category: 'Dolci' },
  { title: 'Ciambellone soffice', category: 'Dolci' },
  { title: 'Pancake', category: 'Dolci' },
  { title: 'Crêpes dolci', category: 'Dolci' },
  { title: 'Strudel di mele', category: 'Dolci' },
  { title: 'Sbriciolata ricotta e cioccolato', category: 'Dolci' },
  { title: 'Mousse al cioccolato', category: 'Dolci' },
  { title: 'Profiteroles', category: 'Dolci' },
  { title: 'Cannoli siciliani', category: 'Dolci' },
  { title: 'Pastiera napoletana', category: 'Dolci' },
  { title: 'Babà al rum', category: 'Dolci' },
  { title: 'Sfogliatelle napoletane', category: 'Dolci' },
  { title: 'Torta mimosa', category: 'Dolci' },
  { title: 'Crema catalana', category: 'Dolci' },
  { title: 'Crema pasticcera', category: 'Dolci' },
  { title: 'Pan di Spagna', category: 'Dolci' },

  // Primi
  { title: 'Pasta alla carbonara', category: 'Primi' },
  { title: 'Cacio e pepe', category: 'Primi' },
  { title: 'Amatriciana', category: 'Primi' },
  { title: 'Pasta alla gricia', category: 'Primi' },
  { title: 'Pasta alla zozzona', category: 'Primi' },
  { title: 'Pasta al pesto', category: 'Primi' },
  { title: 'Trofie al pesto', category: 'Primi' },
  { title: 'Pasta al pomodoro e basilico', category: 'Primi' },
  { title: 'Pasta all’arrabbiata', category: 'Primi' },
  { title: 'Pasta alla norma', category: 'Primi' },
  { title: 'Pasta alla checca', category: 'Primi' },
  { title: 'Spaghetti alla nerano', category: 'Primi' },
  { title: 'Pasta alla puttanesca', category: 'Primi' },
  { title: 'Pasta tonno e limone', category: 'Primi' },
  { title: 'Pasta zucchine e gamberetti', category: 'Primi' },
  { title: 'Pasta e ceci', category: 'Primi' },
  { title: 'Pasta e fagioli', category: 'Primi' },
  { title: 'Pasta e piselli', category: 'Primi' },
  { title: 'Pasta e lenticchie', category: 'Primi' },
  { title: 'Pasta e patate', category: 'Primi' },
  { title: 'Pasta e zucchine', category: 'Primi' },
  { title: 'Risi e bisi', category: 'Primi' },
  { title: 'Spaghetti aglio, olio e peperoncino', category: 'Primi' },
  { title: 'Spaghetti alle vongole', category: 'Primi' },
  { title: 'Tagliatelle al ragù alla bolognese', category: 'Primi' },
  { title: 'Tagliatelle ai funghi porcini', category: 'Primi' },
  { title: 'Lasagne alla bolognese', category: 'Primi' },
  { title: 'Cannelloni ricotta e spinaci', category: 'Primi' },
  { title: 'Pasta al forno', category: 'Primi' },
  { title: 'Gnocchi alla sorrentina', category: 'Primi' },
  { title: 'Gnocchi al ragù', category: 'Primi' },
  { title: 'Ravioli burro e salvia', category: 'Primi' },
  { title: 'Tortellini in brodo', category: 'Primi' },
  { title: 'Tortellini panna e prosciutto', category: 'Primi' },
  { title: 'Risotto ai funghi porcini', category: 'Primi' },
  { title: 'Risotto allo zafferano', category: 'Primi' },
  { title: 'Risotto alla zucca', category: 'Primi' },
  { title: 'Risotto ai frutti di mare', category: 'Primi' },
  { title: 'Insalata di riso', category: 'Primi' },
  { title: 'Insalata di pasta', category: 'Primi' },
  { title: 'Minestrone di verdure', category: 'Primi' },
  { title: 'Vellutata di zucca', category: 'Primi' },
  { title: 'Zuppa di lenticchie', category: 'Primi' },
  { title: 'Ribollita toscana', category: 'Primi' },
  { title: 'Polenta concia', category: 'Primi' },
  { title: 'Cous cous con verdure', category: 'Primi' },

  // Secondi
  { title: 'Pollo al limone', category: 'Secondi' },
  { title: 'Pollo con patate al forno', category: 'Secondi' },
  { title: 'Pollo alla cacciatora', category: 'Secondi' },
  { title: 'Pollo al curry', category: 'Secondi' },
  { title: 'Petto di pollo alla piastra', category: 'Secondi' },
  { title: 'Scaloppine al limone', category: 'Secondi' },
  { title: 'Cotoletta alla milanese', category: 'Secondi' },
  { title: 'Saltimbocca alla romana', category: 'Secondi' },
  { title: 'Tagliata di manzo con rucola e grana', category: 'Secondi' },
  { title: 'Bistecca alla fiorentina', category: 'Secondi' },
  { title: 'Arrosto di vitello', category: 'Secondi' },
  { title: 'Spezzatino di manzo con patate', category: 'Secondi' },
  { title: 'Ossobuco alla milanese', category: 'Secondi' },
  { title: 'Polpette al sugo', category: 'Secondi' },
  { title: 'Polpettone ripieno', category: 'Secondi' },
  { title: 'Parmigiana di melanzane', category: 'Secondi' },
  { title: 'Zucchine ripiene', category: 'Secondi' },
  { title: 'Peperoni ripieni', category: 'Secondi' },
  { title: 'Salmone al forno con limone e rosmarino', category: 'Secondi' },
  { title: 'Orata al cartoccio', category: 'Secondi' },
  { title: 'Branzino al forno con patate', category: 'Secondi' },
  { title: 'Calamari alla griglia', category: 'Secondi' },
  { title: 'Impepata di cozze', category: 'Secondi' },
  { title: 'Frittata con zucchine', category: 'Secondi' },
  { title: 'Frittata con cipolle', category: 'Secondi' },
  { title: 'Uova in purgatorio', category: 'Secondi' },

  // Contorni
  { title: 'Patate al forno croccanti', category: 'Contorni' },
  { title: 'Patate sabbiose', category: 'Contorni' },
  { title: 'Purè di patate', category: 'Contorni' },
  { title: 'Verdure grigliate', category: 'Contorni' },
  { title: 'Verdure al forno', category: 'Contorni' },
  { title: 'Caponata di melanzane', category: 'Contorni' },
  { title: 'Peperonata', category: 'Contorni' },
  { title: 'Melanzane a funghetto', category: 'Contorni' },
  { title: 'Zucchine trifolate', category: 'Contorni' },
  { title: 'Funghi trifolati', category: 'Contorni' },
  { title: 'Spinaci al burro', category: 'Contorni' },
  { title: 'Friarielli in padella', category: 'Contorni' },
  { title: 'Finocchi gratinati', category: 'Contorni' },
  { title: 'Insalata greca', category: 'Contorni' },

  // Antipasti & Salse
  { title: 'Bruschette al pomodoro', category: 'Antipasti & Salse' },
  { title: 'Caprese con mozzarella e pomodoro', category: 'Antipasti & Salse' },
  { title: 'Vitello tonnato', category: 'Antipasti & Salse' },
  { title: 'Arancini siciliani', category: 'Antipasti & Salse' },
  { title: 'Supplì al telefono', category: 'Antipasti & Salse' },
  { title: 'Pesto alla genovese', category: 'Antipasti & Salse' },
  { title: 'Ragù alla bolognese', category: 'Antipasti & Salse' },
  { title: 'Hummus di ceci', category: 'Antipasti & Salse' },
  { title: 'Guacamole', category: 'Antipasti & Salse' },
  { title: 'Besciamella', category: 'Antipasti & Salse' },

  // Pane & Lievitati
  { title: 'Pizza margherita fatta in casa', category: 'Pane & Lievitati' },
  { title: 'Focaccia al rosmarino', category: 'Pane & Lievitati' },
  { title: 'Pane fatto in casa', category: 'Pane & Lievitati' },
  { title: 'Piadina romagnola', category: 'Pane & Lievitati' },
  { title: 'Torta salata con zucchine e ricotta', category: 'Pane & Lievitati' },
  { title: 'Quiche lorraine', category: 'Pane & Lievitati' },
  { title: 'Panzerotti fritti', category: 'Pane & Lievitati' },
  { title: 'Taralli pugliesi', category: 'Pane & Lievitati' },
];

export function getSmartRecipeNameSuggestions(
  query: string,
  limit = 6
): RecipeNameSuggestion[] {
  const trimmed = query.trim();
  const normQuery = normalizeRecipeMatchText(trimmed);
  if (normQuery.length < 2) return [];

  const scored: Array<{ item: RecipeNameSuggestion; score: number }> = [];

  for (const item of ITALIAN_RECIPE_SUGGESTIONS) {
    if (item.title.toLowerCase() === trimmed.toLowerCase()) continue;
    const normTitle = normalizeRecipeMatchText(item.title);
    if (!normTitle) continue;

    let score = 0;
    if (normTitle === normQuery) {
      // Exact match ignoring accents (e.g. "tiramisu" -> "Tiramisù")
      score = 100;
    } else if (normTitle.startsWith(normQuery)) {
      score = 90 - Math.min(20, normTitle.length - normQuery.length);
    } else {
      const words = normTitle.split(' ');
      if (words.some((w) => w.startsWith(normQuery))) {
        score = 60 - Math.min(15, words.length);
      } else if (normTitle.includes(normQuery)) {
        score = 35;
      }
    }

    if (score > 0) {
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.item.title.length - b.item.title.length;
  });

  return scored.slice(0, limit).map((entry) => entry.item);
}

export function capitalizeRecipeTitle(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export function sanitizeRecipeLinkUrl(raw?: string | null): string | undefined {
  const trimmed = (raw || '').trim();
  if (!trimmed) return undefined;
  const candidate =
    /^https?:\/\//i.test(trimmed)
      ? trimmed
      : /^[a-z0-9.-]+\.[a-z]{2,}(?:\/.*)?$/i.test(trimmed)
        ? `https://${trimmed}`
        : '';
  if (!candidate) return undefined;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return undefined;
    }
    return parsed.toString().slice(0, 600);
  } catch {
    return undefined;
  }
}

export function formatRecipeLinkHost(rawUrl?: string): string {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return rawUrl;
  }
}

export function normalizeIngredientsList(input: string[] | string): string[] {
  const lines = Array.isArray(input) ? input : input.split(/\r?\n/);
  const cleaned: string[] = [];
  for (const line of lines) {
    const item = line.replace(/^[\s\-•*·]+/, '').trim();
    if (!item) continue;
    cleaned.push(item.slice(0, 140));
    if (cleaned.length >= 80) break;
  }
  return cleaned;
}

const INGREDIENT_LEADING_QTY_RE =
  /^(?:circa\s+|ca\.?\s+)?\d+(?:[.,/]\d+)?(?:\s*[-–a]\s*\d+(?:[.,/]\d+)?)?\s*(?:x\s*)?/i;

const INGREDIENT_LEADING_UNIT_RE =
  /^(?:chilogrammi|chilogrammo|chili|chilo|kg|etti|etto|hg|grammi|grammo|gr|g|mg|millilitri|millilitro|ml|cl|dl|litri|litro|lt|l|pz|pezzi|pezzo|cucchiai[o]?|cucchiain[oi]|tazz[ae]|tazzin[ae]|bicchier[ei]|pizzic[oi]|spicchi[o]?|fett[ae]|mazz[oi]|mazzett[oi]|ramett[oi]|bustin[ae]|fogl[iaie]|vasett[oi]|lattin[ae]|confezion[ei]|scatolett[ae]|scatol[ae]|panett[io]|rotol[oi]|quadrett[io]|filett[io])\b\.?\s*/i;

const INGREDIENT_LEADING_CONTAINER_DI_RE =
  /^(?:noce|cubett[io]|stecc[ae]|baccell[oi]|ciuff[oi]|pugno|pugni|manciata|scorza|succo\s+fresco\s+di|filo)\s+(?:di|d['’]|dell['’]|del|della)\s*/i;

const INGREDIENT_LEADING_PREP_RE =
  /^(?:di|d['’]|dell['’]|del|della|dei|degli|delle|al|alla)\s+/i;

export function extractIngredientArtName(rawIngredient: string): string {
  const cleaned = rawIngredient
    .replace(/^[\s\-•*·]+/, '')
    .replace(/\b(?:q\.?\s*b\.?|quanto basta|a piacere)\b\.?/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';

  let working = cleaned;
  for (let i = 0; i < 4; i++) {
    const prev = working;
    working = working.replace(INGREDIENT_LEADING_QTY_RE, '').trim();
    working = working.replace(INGREDIENT_LEADING_UNIT_RE, '').trim();
    working = working.replace(INGREDIENT_LEADING_CONTAINER_DI_RE, '').trim();
    working = working.replace(INGREDIENT_LEADING_PREP_RE, '').trim();
    if (working === prev || !working) break;
  }

  return working || cleaned;
}

export interface ParsedRecipeIngredient {
  title: string;
  quantity: string | null;
  artName: string;
}

const INGREDIENT_STANDARD_UNITS =
  'chilogrammi|chilogrammo|chili|chilo|kg|etti|etto|hg|grammi|grammo|gr|g|mg|millilitri|millilitro|ml|cl|dl|litri|litro|lt|l|pz|pezzi|pezzo|cucchiaio|cucchiai|cucchiaino|cucchiaini|tazza|tazze|tazzina|tazzine|bicchiere|bicchieri|pizzico|pizzichi|spicchio|spicchi|fetta|fette|mazzo|mazzi|mazzetto|mazzetti|rametto|rametti|bustina|bustine|foglio|fogli|foglia|foglie|vasetto|vasetti|lattina|lattine|confezione|confezioni|scatoletta|scatolette|scatola|scatole|panetto|panetti|rotolo|rotoli|quadretto|quadretti|filetto|filetti';

const INGREDIENT_CONTAINER_UNITS =
  'noce|noci|cubetto|cubetti|stecca|stecche|baccello|baccelli|ciuffo|ciuffi|pugno|pugni|manciata|manciate|filo|goccia|gocce';

const INGREDIENT_ALL_UNITS = `${INGREDIENT_STANDARD_UNITS}|${INGREDIENT_CONTAINER_UNITS}`;

const INGREDIENT_QTY_NUM_SRC =
  '(?:\\d+(?:[.,/]\\d+)?(?:\\s*[x×]\\s*\\d+(?:[.,/]\\d+)?)?(?:\\s*[-–a]\\s*\\d+(?:[.,/]\\d+)?)?)';

const LEADING_QTY_WITH_UNIT_RE = new RegExp(
  `^(circa\\s+|ca\\.?\\s+|~\\s*)?(${INGREDIENT_QTY_NUM_SRC})\\s*(${INGREDIENT_ALL_UNITS})\\b\\.?\\s*(?:(?:di|d['’]|dell['’]|del|della|dei|degli|delle)\\s+)?(.+)$`,
  'i'
);

const LEADING_QTY_COUNT_RE = new RegExp(
  `^(circa\\s+|ca\\.?\\s+|~\\s*)?(${INGREDIENT_QTY_NUM_SRC})(?!\\s*[%°])(?:\\s+(?:(?:di|d['’]|dell['’]|del|della|dei|degli|delle)\\s+)?)(.+)$`,
  'i'
);

const LEADING_WORD_UNIT_RE =
  /^(un|uno|una|qualche|mezzo|mezza)\s+(pizzico|filo|noce|manciata|pugno|ciuffo|spicchio|spicchi|bustina|rametto|rametti|foglio|fogli|foglia|foglie|goccia|gocce|stecca|baccello|cucchiaio|cucchiaino|bicchiere|tazzina|tazza|vasetto|lattina|panetto|rotolo|fetta|fette|cubetto|cubetti|scatola|scatoletta|confezione)\b\.?\s*(?:(?:di|d['’]|dell['’]|del|della|dei|degli|delle)\s+)?(.+)$/i;

const LEADING_HALF_RE = /^(mezzo|mezza)\s+(?:(?:di|d['’]|dell['’]|del|della)\s+)?(.+)$/i;

const LEADING_QB_RE =
  /^(q\.?\s*b\.?|quanto\s+basta|a\s+piacere)\b\.?(?:\s*[-–,:]\s*|\s+)(?:(?:di|d['’]|dell['’]|del|della|dei|degli|delle)\s+)?(.+)$/i;

const TRAILING_QB_RE =
  /^(.*?)(?:\s*[-–,:]\s*|\s+)(?:\(?\s*(q\.?\s*b\.?|quanto\s+basta|a\s+piacere)\s*\)?\.?)$/i;

const TRAILING_QTY_WITH_UNIT_RE = new RegExp(
  `^(.*?)(?:\\s*[-–:,]\\s*|\\s+)\\(?((?:circa\\s+|ca\\.?\\s+|~\\s*)?${INGREDIENT_QTY_NUM_SRC})\\s*(${INGREDIENT_STANDARD_UNITS})\\.?\\)?$`,
  'i'
);

const TRAILING_QTY_COUNT_RE = /^(.*?)(?:\s*[-–:,]\s*|\s+)(?:[x×]\s*(\d+)|\((\d+)\))$/i;

function normalizeIngredientUnitToken(unitRaw: string): string {
  const lower = unitRaw.toLowerCase().trim();
  if (lower === 'l' || lower === 'lt' || lower === 'litro' || lower === 'litri') return 'L';
  if (lower === 'ml' || lower === 'millilitro' || lower === 'millilitri') return 'ml';
  if (lower === 'g' || lower === 'gr' || lower === 'grammo' || lower === 'grammi') return 'g';
  if (
    lower === 'kg' ||
    lower === 'chilogrammo' ||
    lower === 'chilogrammi' ||
    lower === 'chilo' ||
    lower === 'chili'
  ) {
    return 'kg';
  }
  if (lower === 'hg' || lower === 'etto' || lower === 'etti') return 'hg';
  return lower;
}

function formatIngredientTitleDisplay(raw: string): string {
  const trimmed = raw
    .replace(/^[\s\-–:,·•*]+/, '')
    .replace(/[\s\-–:,]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function formatIngredientApproxPrefix(raw?: string): string {
  if (!raw) return '';
  return '~';
}

function formatIngredientCountBadge(numRaw: string, approx?: string): string {
  const cleanNum = numRaw.replace(/\s+/g, '').replace(/[x]/gi, '×');
  const prefix = formatIngredientApproxPrefix(approx);
  if (/^\d+$/.test(cleanNum)) {
    return `${prefix}×${cleanNum}`;
  }
  return `${prefix}${cleanNum}`;
}

export function parseRecipeIngredientParts(rawIngredient: string): ParsedRecipeIngredient {
  const cleaned = rawIngredient
    .replace(/^[\s\-•*·]+/, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return { title: '', quantity: null, artName: '' };
  }

  // 0. Leading "q.b." / "qb" / "a piacere" (e.g. "qb noce moscata", "q.b. di sale")
  const leadQbMatch = cleaned.match(LEADING_QB_RE);
  if (leadQbMatch) {
    const [, qbRaw, rest] = leadQbMatch;
    const title = formatIngredientTitleDisplay(rest);
    if (title) {
      const normalizedQb = /piacere/i.test(qbRaw) ? 'a piacere' : 'q.b.';
      return {
        title,
        quantity: normalizedQb,
        artName: extractIngredientArtName(title) || title,
      };
    }
  }

  // 1. Leading quantity + unit (e.g. "500 g di mascarpone", "300g savoiardi", "2 cucchiai d'olio")
  const leadUnitMatch = cleaned.match(LEADING_QTY_WITH_UNIT_RE);
  if (leadUnitMatch) {
    const [, approx, numRaw, unitRaw, rest] = leadUnitMatch;
    const title = formatIngredientTitleDisplay(rest);
    if (title) {
      const cleanNum = numRaw.replace(/\s*[x×]\s*/gi, '×').trim();
      const unit = normalizeIngredientUnitToken(unitRaw);
      const quantity = `${formatIngredientApproxPrefix(approx)}${cleanNum} ${unit}`.trim();
      return {
        title,
        quantity,
        artName: extractIngredientArtName(title) || title,
      };
    }
  }

  // 2. Leading numeric count without unit (e.g. "4 uova", "1/2 limone", "2 tuorli")
  const leadCountMatch = cleaned.match(LEADING_QTY_COUNT_RE);
  if (leadCountMatch) {
    const [, approx, numRaw, rest] = leadCountMatch;
    if (!/^0\d+$/.test(numRaw.trim())) {
      const title = formatIngredientTitleDisplay(rest);
      if (title) {
        return {
          title,
          quantity: formatIngredientCountBadge(numRaw, approx),
          artName: extractIngredientArtName(title) || title,
        };
      }
    }
  }

  // 3. Leading word quantifier + unit (e.g. "Un pizzico di sale", "Un filo d'olio", "Mezzo bicchiere di latte")
  const leadWordUnitMatch = cleaned.match(LEADING_WORD_UNIT_RE);
  if (leadWordUnitMatch) {
    const [, quantWord, unitWord, rest] = leadWordUnitMatch;
    const title = formatIngredientTitleDisplay(rest);
    if (title) {
      const qLower = quantWord.toLowerCase();
      const uLower = unitWord.toLowerCase();
      const quantity =
        qLower === 'mezzo' || qLower === 'mezza'
          ? `1/2 ${uLower}`
          : qLower === 'qualche'
            ? `qualche ${uLower}`
            : `${qLower} ${uLower}`;
      return {
        title,
        quantity,
        artName: extractIngredientArtName(title) || title,
      };
    }
  }

  // 4. Leading "mezzo/mezza" (e.g. "Mezzo limone", "Mezza cipolla")
  const leadHalfMatch = cleaned.match(LEADING_HALF_RE);
  if (leadHalfMatch) {
    const [, , rest] = leadHalfMatch;
    const title = formatIngredientTitleDisplay(rest);
    if (title) {
      return {
        title,
        quantity: '1/2',
        artName: extractIngredientArtName(title) || title,
      };
    }
  }

  // 5. Trailing "q.b." / "quanto basta" / "a piacere" (e.g. "Sale q.b.", "Pepe (a piacere)")
  const trailQbMatch = cleaned.match(TRAILING_QB_RE);
  if (trailQbMatch) {
    const [, namePart, qbRaw] = trailQbMatch;
    const title = formatIngredientTitleDisplay(namePart);
    if (title) {
      const normalizedQb = /piacere/i.test(qbRaw) ? 'a piacere' : 'q.b.';
      return {
        title,
        quantity: normalizedQb,
        artName: extractIngredientArtName(title) || title,
      };
    }
  }

  // 6. Trailing quantity + unit (e.g. "Mascarpone 500 g", "Farina 00 (250 g)")
  const trailUnitMatch = cleaned.match(TRAILING_QTY_WITH_UNIT_RE);
  if (trailUnitMatch) {
    const [, namePart, qtyPart, unitRaw] = trailUnitMatch;
    const title = formatIngredientTitleDisplay(namePart);
    if (title) {
      const cleanQty = qtyPart
        .replace(/^(circa\s+|ca\.?\s+|~\s*)/i, '~')
        .replace(/\s*[x×]\s*/gi, '×')
        .trim();
      const unit = normalizeIngredientUnitToken(unitRaw);
      return {
        title,
        quantity: `${cleanQty} ${unit}`.trim(),
        artName: extractIngredientArtName(title) || title,
      };
    }
  }

  // 7. Trailing count with ×/x or parentheses (e.g. "Uova x4", "Uova (4)")
  const trailCountMatch = cleaned.match(TRAILING_QTY_COUNT_RE);
  if (trailCountMatch) {
    const [, namePart, xNum, parenNum] = trailCountMatch;
    const countStr = xNum || parenNum;
    if (countStr && !/^0\d+$/.test(countStr)) {
      const numVal = Number(countStr);
      const title = formatIngredientTitleDisplay(namePart);
      if (title && numVal >= 1 && numVal <= 99) {
        return {
          title,
          quantity: `×${countStr}`,
          artName: extractIngredientArtName(title) || title,
        };
      }
    }
  }

  const fallbackTitle = formatIngredientTitleDisplay(cleaned) || cleaned;
  return {
    title: fallbackTitle,
    quantity: null,
    artName: extractIngredientArtName(cleaned) || fallbackTitle,
  };
}

export type IngredientMeasurementKind =
  | 'liquid'
  | 'spice_small'
  | 'countable_only'
  | 'countable_dual'
  | 'weight_bulk';

export interface SmartQuantityResolution {
  quantity: string;
  friendlyLabel: string;
  inferred: boolean;
  activeUnit: string | null;
  suggestedUnits: string[];
}

export function classifyIngredientMeasurementKind(
  ingredientTitle: string
): IngredientMeasurementKind {
  const norm = normalizeRecipeMatchText(ingredientTitle);
  if (!norm) return 'weight_bulk';

  if (
    /\b(uov[oa]|tuorl[oi]|album[ei]|spicchi[o]?|fogl[iaie]|bustin[ae]|rotol[oi]|panett[io]|vasett[oi]|scatol(?:a|e|ett[ae])|lattin[ae]|fett[ae]|ramett[oi]|baccell[oi]|stecc[ae]|sfogli[ae])\b/.test(
      norm
    )
  ) {
    return 'countable_only';
  }

  const hasNonLiquidDairyOrBakeryNoun =
    /\b(cioccolat\w*|pane|panin[oi]|biscott\w*|torta|polvere|condensat\w*|caramell\w*|crema)\b/.test(
      norm
    );
  if (
    !hasNonLiquidDairyOrBakeryNoun &&
    /\b(latte|acqua|brodo|panna(?!\s+acida)|vino|birra|olio|aceto|succo|spremuta|passata|caffe|espresso|tisana|te|rum|marsala|brandy|liquore|limoncello|alchermes|sciroppo|besciamella|bevanda)\b/.test(
      norm
    )
  ) {
    return 'liquid';
  }

  if (
    /\b(sale|pepe|peperoncino|noce\s+moscata|cannella|vanillina|vaniglia|curcuma|paprika|curry|origano|rosmarino|timo|salvia|basilico|prezzemolo|erba\s+cipollina|zafferano|bicarbonato|lievito)\b/.test(
      norm
    )
  ) {
    return 'spice_small';
  }

  if (
    /\b(limon[ei]|aranc(?:ia|e)|mel[ae]|per[ae]|banan[ae]|pesc(?:a|he)|albicocc(?:a|he)|kiwi|fic(?:o|hi)|cipoll[ae]|scalogn[oi]|carot[ae]|patat[ae]|pomodor[oi]|pomodorin[oi]|zucchin[ae]|melanzan[ae]|peperon[ei]|cetriol[oi]|avocado|finocchi[o]?|carciof[oi]|mozzarell[ae]|burrat[ae]|salsicc(?:ia|e)|hamburger|wurstel|savoiard[oi]|pavesin[oi]|amarett[oi]|biscott[oi]|fragol[ae]|ciliegi[ae])\b/.test(
      norm
    )
  ) {
    return 'countable_dual';
  }

  return 'weight_bulk';
}

export function getSuggestedUnitsForIngredient(ingredientTitle: string): string[] {
  const kind = classifyIngredientMeasurementKind(ingredientTitle);
  const norm = normalizeRecipeMatchText(ingredientTitle);
  if (kind === 'liquid') {
    if (/\b(olio|aceto)\b/.test(norm)) {
      return ['ml', 'cucchiai', 'L', 'q.b.'];
    }
    return ['L', 'ml', 'cucchiai', 'q.b.'];
  }
  if (kind === 'spice_small') {
    return ['g', 'cucchiaini', 'cucchiai', 'q.b.'];
  }
  if (kind === 'countable_only' || kind === 'countable_dual') {
    return ['pz', 'g', 'kg', 'q.b.'];
  }
  return ['g', 'kg', 'hg', 'q.b.'];
}

function parseQuantityNumericValue(numStr: string): number | null {
  const cleaned = numStr.trim().replace(',', '.');
  if (!cleaned) return null;
  if (/^\d+\/\d+$/.test(cleaned)) {
    const [a, b] = cleaned.split('/').map(Number);
    if (Number.isFinite(a) && Number.isFinite(b) && b > 0) return a / b;
    return null;
  }
  const val = Number(cleaned);
  return Number.isFinite(val) && val > 0 ? val : null;
}

function formatFriendlyUnitNumberLabel(numStr: string, unit: string): string {
  const val = parseQuantityNumericValue(numStr);
  if (unit === 'L') {
    return val === 1 ? `${numStr} litro` : `${numStr} litri`;
  }
  if (unit === 'g') {
    return val === 1 ? `${numStr} grammo` : `${numStr} grammi`;
  }
  if (unit === 'pz') {
    return `${numStr} pz`;
  }
  return `${numStr} ${unit}`.trim();
}

const EXPLICIT_QTY_WITH_UNIT_RE = new RegExp(
  `^(circa\\s+|ca\\.?\\s+|~\\s*)?(${INGREDIENT_QTY_NUM_SRC})\\s*(${INGREDIENT_ALL_UNITS})\\.?$`,
  'i'
);

const BARE_QTY_NUMBER_RE = /^(circa\s+|ca\.?\s+|~\s*)?(\d+(?:[.,/]\d+)?)$/i;

export function resolveSmartIngredientQuantity(
  rawQuantity: string,
  ingredientTitle: string
): SmartQuantityResolution {
  const suggestedUnits = getSuggestedUnitsForIngredient(ingredientTitle);
  const trimmed = rawQuantity.replace(/\s+/g, ' ').trim();

  if (!trimmed) {
    return {
      quantity: '',
      friendlyLabel: '',
      inferred: false,
      activeUnit: null,
      suggestedUnits,
    };
  }

  if (/^(?:q\.?\s*b\.?|quanto\s+basta)\.?$/i.test(trimmed)) {
    return {
      quantity: 'q.b.',
      friendlyLabel: 'quanto basta',
      inferred: false,
      activeUnit: 'q.b.',
      suggestedUnits,
    };
  }

  if (/^a\s+piacere$/i.test(trimmed)) {
    return {
      quantity: 'a piacere',
      friendlyLabel: 'a piacere',
      inferred: false,
      activeUnit: 'a piacere',
      suggestedUnits,
    };
  }

  // Explicit count prefix like "×4" or "x4"
  const countPrefixMatch = trimmed.match(/^(~)?[×x]\s*(\d+(?:[.,/]\d+)?)$/i);
  if (countPrefixMatch) {
    const [, approx, numRaw] = countPrefixMatch;
    const prefix = approx ? '~' : '';
    return {
      quantity: `${prefix}×${numRaw}`,
      friendlyLabel: `${prefix}${numRaw} pz`,
      inferred: false,
      activeUnit: 'pz',
      suggestedUnits,
    };
  }

  // Explicit number + unit (e.g. "500 ml", "1 litro", "600 grammi", "1 kg", "2 cucchiaini")
  const explicitMatch = trimmed.match(EXPLICIT_QTY_WITH_UNIT_RE);
  if (explicitMatch) {
    const [, approx, numRaw, unitRaw] = explicitMatch;
    const cleanNum = numRaw.replace(/\s*[x×]\s*/gi, '×').trim();
    const normUnit = normalizeIngredientUnitToken(unitRaw);
    const prefix = approx ? '~' : '';
    if (normUnit === 'pz' || normUnit === 'pezzo' || normUnit === 'pezzi') {
      return {
        quantity: `${prefix}×${cleanNum}`,
        friendlyLabel: `${prefix}${cleanNum} pz`,
        inferred: false,
        activeUnit: 'pz',
        suggestedUnits,
      };
    }
    return {
      quantity: `${prefix}${cleanNum} ${normUnit}`.trim(),
      friendlyLabel: `${prefix}${formatFriendlyUnitNumberLabel(cleanNum, normUnit)}`,
      inferred: false,
      activeUnit: normUnit,
      suggestedUnits,
    };
  }

  // Bare number without unit -> smart inference based on ingredient type + value
  const bareMatch = trimmed.match(BARE_QTY_NUMBER_RE);
  if (bareMatch) {
    const [, approx, numRaw] = bareMatch;
    const numericVal = parseQuantityNumericValue(numRaw);
    if (numericVal !== null && !/^0\d+$/.test(numRaw)) {
      const prefix = approx ? '~' : '';
      const kind = classifyIngredientMeasurementKind(ingredientTitle);
      const normTitle = normalizeRecipeMatchText(ingredientTitle);

      if (kind === 'countable_only') {
        if (numericVal >= 30 && /\b(album[ei]|tuorl[oi]|uov[oa])\b/.test(normTitle)) {
          return {
            quantity: `${prefix}${numRaw} g`,
            friendlyLabel: `${prefix}${formatFriendlyUnitNumberLabel(numRaw, 'g')}`,
            inferred: true,
            activeUnit: 'g',
            suggestedUnits,
          };
        }
        return {
          quantity: `${prefix}×${numRaw}`,
          friendlyLabel: `${prefix}${numRaw} pz`,
          inferred: true,
          activeUnit: 'pz',
          suggestedUnits,
        };
      }

      if (kind === 'countable_dual') {
        if (numericVal >= 20) {
          return {
            quantity: `${prefix}${numRaw} g`,
            friendlyLabel: `${prefix}${formatFriendlyUnitNumberLabel(numRaw, 'g')}`,
            inferred: true,
            activeUnit: 'g',
            suggestedUnits,
          };
        }
        return {
          quantity: `${prefix}×${numRaw}`,
          friendlyLabel: `${prefix}${numRaw} pz`,
          inferred: true,
          activeUnit: 'pz',
          suggestedUnits,
        };
      }

      if (kind === 'liquid') {
        if (numericVal <= 5) {
          return {
            quantity: `${prefix}${numRaw} L`,
            friendlyLabel: `${prefix}${formatFriendlyUnitNumberLabel(numRaw, 'L')}`,
            inferred: true,
            activeUnit: 'L',
            suggestedUnits,
          };
        }
        return {
          quantity: `${prefix}${numRaw} ml`,
          friendlyLabel: `${prefix}${formatFriendlyUnitNumberLabel(numRaw, 'ml')}`,
          inferred: true,
          activeUnit: 'ml',
          suggestedUnits,
        };
      }

      if (kind === 'spice_small') {
        return {
          quantity: `${prefix}${numRaw} g`,
          friendlyLabel: `${prefix}${formatFriendlyUnitNumberLabel(numRaw, 'g')}`,
          inferred: true,
          activeUnit: 'g',
          suggestedUnits,
        };
      }

      // 'weight_bulk' (pasta, farina, burro, zucchero, carne, riso, formaggi, ecc.)
      if (numericVal <= 5) {
        return {
          quantity: `${prefix}${numRaw} kg`,
          friendlyLabel: `${prefix}${formatFriendlyUnitNumberLabel(numRaw, 'kg')}`,
          inferred: true,
          activeUnit: 'kg',
          suggestedUnits,
        };
      }
      return {
        quantity: `${prefix}${numRaw} g`,
        friendlyLabel: `${prefix}${formatFriendlyUnitNumberLabel(numRaw, 'g')}`,
        inferred: true,
        activeUnit: 'g',
        suggestedUnits,
      };
    }
  }

  return {
    quantity: trimmed,
    friendlyLabel: trimmed,
    inferred: false,
    activeUnit: null,
    suggestedUnits,
  };
}

export function applyUnitToQuantityDraft(
  currentQtyDraft: string,
  targetUnit: string
): string {
  const unit = targetUnit.trim();
  if (!unit) return '';
  if (unit === 'q.b.' || unit === 'a piacere') {
    return unit;
  }

  const trimmed = currentQtyDraft.trim();
  const numMatch = trimmed.match(/^(~)?(?:[×x]\s*)?(\d+(?:[.,/]\d+)?)/i);
  const approx = numMatch?.[1] ? '~' : '';
  const numStr = numMatch?.[2];

  if (unit === 'pz') {
    const countVal = numStr || '1';
    return `${approx}×${countVal}`;
  }

  const fallbackNum =
    unit === 'g' || unit === 'ml' ? '100' : '1';
  const finalNum = numStr || fallbackNum;
  const numericVal = parseQuantityNumericValue(finalNum);

  let finalUnit = unit;
  if (unit === 'cucchiai' && numericVal === 1) finalUnit = 'cucchiaio';
  if (unit === 'cucchiaini' && numericVal === 1) finalUnit = 'cucchiaino';

  return `${approx}${finalNum} ${finalUnit}`;
}

function lowercaseIngredientHead(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) return '';
  if (trimmed.length >= 2 && trimmed[1] === trimmed[1].toUpperCase() && trimmed[0] === trimmed[0].toUpperCase()) {
    return trimmed;
  }
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
}

const UNITS_NEEDING_DI_RE = new RegExp(`(?:^|\\s)(?:${INGREDIENT_ALL_UNITS})$`, 'i');

export function composeRecipeIngredientString(
  rawTitle: string,
  resolvedQuantity: string
): string {
  const cleanTitle = capitalizeRecipeTitle(
    rawTitle.replace(/^[\s\-•*·]+/, '').replace(/\s+/g, ' ').trim()
  );
  if (!cleanTitle) return '';

  const qty = resolvedQuantity.replace(/\s+/g, ' ').trim();
  if (!qty) return cleanTitle.slice(0, 140);

  if (/^(?:q\.?\s*b\.?|a\s+piacere)$/i.test(qty)) {
    return `${cleanTitle} ${qty}`.slice(0, 140);
  }

  const countMatch = qty.match(/^(~)?×(\d+(?:[.,/]\d+)?)$/);
  if (countMatch) {
    const [, approx, countStr] = countMatch;
    const prefix = approx ? 'circa ' : '';
    return `${prefix}${countStr} ${lowercaseIngredientHead(cleanTitle)}`.slice(0, 140);
  }

  const lowerTitle = lowercaseIngredientHead(cleanTitle);
  const alreadyHasPrep = /^(?:di|d['’]|dell['’]|del|della|dei|degli|delle)\s+/i.test(lowerTitle);
  const needsDi = !alreadyHasPrep && UNITS_NEEDING_DI_RE.test(qty);
  const normalizedQty = qty.replace(/^~/, 'circa ');

  return `${normalizedQty} ${needsDi ? 'di ' : ''}${lowerTitle}`.slice(0, 140);
}

export function normalizeSmartIngredientDraft(rawDraft: string): {
  raw: string;
  smartApplied: boolean;
} {
  const cleaned = rawDraft.replace(/^[\s\-•*·]+/, '').replace(/\s+/g, ' ').trim();
  if (!cleaned || isRecipeIngredientHeader(cleaned)) {
    return { raw: cleaned, smartApplied: false };
  }

  // Only auto-infer when user typed "<number> <ingredient name>" without explicit unit
  const leadBareMatch = cleaned.match(LEADING_QTY_COUNT_RE);
  if (!leadBareMatch) {
    return { raw: cleaned, smartApplied: false };
  }

  const [, approx, numRaw, rest] = leadBareMatch;
  if (/^0\d+$/.test(numRaw.trim()) || LEADING_QTY_WITH_UNIT_RE.test(cleaned)) {
    return { raw: cleaned, smartApplied: false };
  }

  const title = formatIngredientTitleDisplay(rest);
  if (!title) return { raw: cleaned, smartApplied: false };

  const qtyInput = `${approx ? '~' : ''}${numRaw.trim()}`;
  const resolution = resolveSmartIngredientQuantity(qtyInput, title);
  if (!resolution.inferred || resolution.activeUnit === 'pz') {
    return { raw: cleaned, smartApplied: false };
  }

  return {
    raw: composeRecipeIngredientString(title, resolution.quantity),
    smartApplied: true,
  };
}

const GENERAL_GROUP_ALIASES = new Set([
  'resto',
  'resto della ricetta',
  'per il resto',
  'generale',
  'principali',
  'ingredienti principali',
  'base ricetta',
]);

export function parseRecipeIngredientHeader(rawLine: string): {
  isHeader: boolean;
  groupName: string | null;
} {
  const trimmed = rawLine.trim();
  if (!trimmed) return { isHeader: false, groupName: null };

  let candidate: string | null = null;
  const bracketMatch = trimmed.match(/^\[([^\[\]]{1,60})\]$/);
  if (bracketMatch) {
    candidate = bracketMatch[1].trim();
  } else {
    const hashMatch = trimmed.match(/^#{1,3}\s+(.{1,60})$/);
    if (hashMatch) {
      candidate = hashMatch[1].trim();
    } else if (/^[^:\d]{2,48}:$/.test(trimmed) && !/\bq\.?\s*b\.?\b/i.test(trimmed)) {
      candidate = trimmed.slice(0, -1).trim();
    }
  }

  if (!candidate) {
    return { isHeader: false, groupName: null };
  }

  const normalized = candidate.toLowerCase().replace(/\s+/g, ' ').trim();
  if (GENERAL_GROUP_ALIASES.has(normalized)) {
    return { isHeader: true, groupName: null };
  }
  return {
    isHeader: true,
    groupName: capitalizeRecipeTitle(candidate.slice(0, 50)),
  };
}

export function isRecipeIngredientHeader(rawLine: string): boolean {
  return parseRecipeIngredientHeader(rawLine).isHeader;
}

export function countRecipeIngredients(ingredients: string[]): number {
  let count = 0;
  for (const line of ingredients) {
    if (!isRecipeIngredientHeader(line)) count += 1;
  }
  return count;
}

export function formatRecipeIngredientGroupHeader(groupName: string | null): string {
  if (!groupName || !groupName.trim()) {
    return '[Resto della ricetta]';
  }
  const clean = capitalizeRecipeTitle(groupName.replace(/[\[\]]/g, '').trim()).slice(0, 50);
  return `[${clean || 'Gruppo'}]`;
}

export interface RecipeIngredientGroupItem {
  raw: string;
  index: number;
}

export interface RecipeIngredientSection {
  groupName: string | null;
  items: RecipeIngredientGroupItem[];
}

export function groupRecipeIngredients(
  ingredients: string[],
  options?: { includeEmpty?: boolean }
): RecipeIngredientSection[] {
  const sections: RecipeIngredientSection[] = [];
  let activeGroup: string | null = null;

  const findOrCreateSection = (groupName: string | null): RecipeIngredientSection => {
    const normTarget = groupName ? groupName.toLowerCase() : null;
    const existing = sections.find((s) =>
      normTarget === null ? s.groupName === null : s.groupName?.toLowerCase() === normTarget
    );
    if (existing) return existing;
    const created: RecipeIngredientSection = { groupName, items: [] };
    sections.push(created);
    return created;
  };

  ingredients.forEach((raw, index) => {
    const parsed = parseRecipeIngredientHeader(raw);
    if (parsed.isHeader) {
      activeGroup = parsed.groupName;
      if (options?.includeEmpty && parsed.groupName !== null) {
        findOrCreateSection(parsed.groupName);
      }
      return;
    }
    const section = findOrCreateSection(activeGroup);
    section.items.push({ raw, index });
  });

  if (options?.includeEmpty) {
    return sections;
  }
  return sections.filter((s) => s.items.length > 0);
}

export function listRecipeIngredientGroups(ingredients: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of ingredients) {
    const parsed = parseRecipeIngredientHeader(raw);
    if (parsed.isHeader && parsed.groupName) {
      const key = parsed.groupName.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        result.push(parsed.groupName);
      }
    }
  }
  return result;
}

export function getIngredientGroupAt(
  ingredients: string[],
  targetIndex: number
): string | null {
  let activeGroup: string | null = null;
  for (let i = 0; i < ingredients.length; i++) {
    const parsed = parseRecipeIngredientHeader(ingredients[i]);
    if (parsed.isHeader) {
      activeGroup = parsed.groupName;
      continue;
    }
    if (i === targetIndex) {
      return activeGroup;
    }
  }
  return null;
}

export function insertIngredientIntoGroup(
  ingredients: string[],
  newIngredient: string,
  targetGroup: string | null
): string[] {
  const cleanIng = newIngredient.replace(/^[\s\-•*·]+/, '').trim();
  if (!cleanIng) return [...ingredients];

  const cleanTarget = targetGroup
    ? capitalizeRecipeTitle(targetGroup.replace(/[\[\]]/g, '').trim()).slice(0, 50) || null
    : null;
  const targetNorm = cleanTarget ? cleanTarget.toLowerCase() : null;

  const hasAnyNamedGroup = listRecipeIngredientGroups(ingredients).length > 0;
  if (targetNorm === null && !hasAnyNamedGroup) {
    return [...ingredients, cleanIng];
  }

  let currentGroup: string | null = null;
  let lastMatchIdx = -1;
  let headerOnlyIdx = -1;

  for (let i = 0; i < ingredients.length; i++) {
    const parsed = parseRecipeIngredientHeader(ingredients[i]);
    if (parsed.isHeader) {
      currentGroup = parsed.groupName;
      const curNorm = currentGroup ? currentGroup.toLowerCase() : null;
      if (curNorm === targetNorm) {
        headerOnlyIdx = i;
      }
      continue;
    }
    const curNorm = currentGroup ? currentGroup.toLowerCase() : null;
    if (curNorm === targetNorm) {
      lastMatchIdx = i;
    }
  }

  const insertAfterIdx = lastMatchIdx !== -1 ? lastMatchIdx : headerOnlyIdx;
  if (insertAfterIdx !== -1) {
    const next = [...ingredients];
    next.splice(insertAfterIdx + 1, 0, cleanIng);
    return next;
  }

  return [...ingredients, formatRecipeIngredientGroupHeader(cleanTarget), cleanIng];
}

export function moveIngredientToGroup(
  ingredients: string[],
  index: number,
  updatedValue: string,
  targetGroup: string | null
): string[] {
  const cleanVal = updatedValue.replace(/^[\s\-•*·]+/, '').trim();
  if (!cleanVal || index < 0 || index >= ingredients.length) return [...ingredients];

  const currentGroup = getIngredientGroupAt(ingredients, index);
  const currentNorm = currentGroup ? currentGroup.toLowerCase() : null;
  const targetNorm = targetGroup ? targetGroup.trim().toLowerCase() : null;

  if (currentNorm === targetNorm) {
    const next = [...ingredients];
    next[index] = cleanVal;
    return next;
  }

  const withoutItem = ingredients.filter((_, i) => i !== index);
  const cleaned = removeOrphanGeneralHeaders(withoutItem);
  return insertIngredientIntoGroup(cleaned, cleanVal, targetGroup);
}

function removeOrphanGeneralHeaders(ingredients: string[]): string[] {
  const result: string[] = [];
  for (let i = 0; i < ingredients.length; i++) {
    const parsed = parseRecipeIngredientHeader(ingredients[i]);
    if (parsed.isHeader && parsed.groupName === null) {
      // Only keep [Resto della ricetta] if followed immediately by an ingredient item
      const next = ingredients[i + 1];
      if (!next || isRecipeIngredientHeader(next)) {
        continue;
      }
    }
    result.push(ingredients[i]);
  }
  return result;
}

export function removeIngredientGroupHeader(
  ingredients: string[],
  groupName: string
): string[] {
  const targetNorm = groupName.toLowerCase();
  const filtered = ingredients.filter((line) => {
    const parsed = parseRecipeIngredientHeader(line);
    return !(parsed.isHeader && parsed.groupName?.toLowerCase() === targetNorm);
  });
  return removeOrphanGeneralHeaders(filtered);
}

export function pruneEmptyIngredientHeaders(ingredients: string[]): string[] {
  const result: string[] = [];
  for (let i = 0; i < ingredients.length; i++) {
    const line = ingredients[i];
    if (isRecipeIngredientHeader(line)) {
      const next = ingredients[i + 1];
      if (!next || isRecipeIngredientHeader(next)) {
        continue;
      }
      result.push(formatRecipeIngredientGroupHeader(parseRecipeIngredientHeader(line).groupName));
      continue;
    }
    result.push(line);
  }
  return result;
}

export function removeRecipeIngredientAt(
  ingredients: string[],
  indexToRemove: number
): string[] {
  const filtered = ingredients.filter((_, idx) => idx !== indexToRemove);
  return removeOrphanGeneralHeaders(filtered);
}

function sanitizeOptionalMinutes(raw: unknown): number | undefined {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return undefined;
  const rounded = Math.round(raw);
  if (rounded <= 0) return undefined;
  return Math.min(2880, rounded);
}

export function getRecipeTotalMinutes(
  recipe: Pick<RecipeRecord, 'prepMinutes' | 'cookMinutes'>
): number | undefined {
  const prep = recipe.prepMinutes || 0;
  const cook = recipe.cookMinutes || 0;
  const total = prep + cook;
  return total > 0 ? total : undefined;
}

export function formatMinutesLabel(minutes?: number): string {
  if (!minutes || minutes <= 0) return '';
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h} h ${m} min` : `${h} h`;
}

export function buildRecipePhotoFileKey(recipeIdOrSeed?: string): string {
  const safeSeed = (recipeIdOrSeed || '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 28);
  const rand = Math.random().toString(36).slice(2, 7);
  const ts = Date.now().toString(36);
  return `recipe_photo_${safeSeed || 'item'}_${ts}_${rand}`.slice(0, 76);
}

export function articleToRecipe(article: HomeArticleRecord): RecipeRecord {
  if (article.manualExtractText) {
    try {
      const parsed = JSON.parse(article.manualExtractText) as Partial<RecipeRecord>;
      const title =
        capitalizeRecipeTitle(parsed.title || article.name || 'Ricetta') || 'Ricetta';
      const ingredients = Array.isArray(parsed.ingredients)
        ? normalizeIngredientsList(parsed.ingredients.map((v) => String(v ?? '')))
        : [];
      const preparation = typeof parsed.preparation === 'string' ? parsed.preparation.trim() : '';
      return {
        id: article.id,
        title,
        category: normalizeRecipeCategory(parsed.category || article.model),
        author: normalizeRecipeAuthor(parsed.author || article.brand),
        servings:
          typeof parsed.servings === 'string' && parsed.servings.trim()
            ? parsed.servings.trim().slice(0, 40)
            : undefined,
        prepMinutes: sanitizeOptionalMinutes(parsed.prepMinutes),
        cookMinutes: sanitizeOptionalMinutes(parsed.cookMinutes),
        ingredients,
        preparation,
        linkUrl: sanitizeRecipeLinkUrl(parsed.linkUrl),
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
        favorite: typeof parsed.favorite === 'boolean' ? parsed.favorite : Boolean(article.familyWarranty),
        notes:
          typeof parsed.notes === 'string' && parsed.notes.trim()
            ? parsed.notes.trim().slice(0, 400)
            : article.notes?.trim() || undefined,
        updatedAt:
          typeof parsed.updatedAt === 'string' && parsed.updatedAt.trim()
            ? parsed.updatedAt.trim().slice(0, 20)
            : article.purchaseDate?.trim() || undefined,
      };
    } catch {
      // fall through to article metadata fallback
    }
  }

  return {
    id: article.id,
    title: capitalizeRecipeTitle(article.name || 'Ricetta') || 'Ricetta',
    category: normalizeRecipeCategory(article.model),
    author: normalizeRecipeAuthor(article.brand),
    ingredients: [],
    preparation: '',
    favorite: Boolean(article.familyWarranty),
    notes: article.notes?.trim() || undefined,
    updatedAt: article.purchaseDate?.trim() || undefined,
  };
}

export function recipeToArticlePayload(
  recipe: Omit<RecipeRecord, 'id'>
): Omit<HomeArticleRecord, 'id'> {
  const cleanTitle = capitalizeRecipeTitle(recipe.title || 'Ricetta').slice(0, 140) || 'Ricetta';
  const cleanCategory = normalizeRecipeCategory(recipe.category);
  const cleanAuthor = normalizeRecipeAuthor(recipe.author);
  const cleanServings = recipe.servings?.trim().slice(0, 40) || undefined;
  const prepMinutes = sanitizeOptionalMinutes(recipe.prepMinutes);
  const cookMinutes = sanitizeOptionalMinutes(recipe.cookMinutes);
  const ingredients = normalizeIngredientsList(recipe.ingredients);
  let preparation = (recipe.preparation || '').trim().slice(0, 9_500);
  const linkUrl = sanitizeRecipeLinkUrl(recipe.linkUrl);
  const cleanNotes = recipe.notes?.trim().slice(0, 400) || undefined;
  const updatedAt =
    recipe.updatedAt?.trim().slice(0, 20) || new Date().toISOString().slice(0, 10);
  const photoFileKey =
    recipe.photoFileKey && /^[a-zA-Z0-9_-]+$/.test(recipe.photoFileKey)
      ? recipe.photoFileKey.slice(0, 80)
      : undefined;
  const photoFileName = photoFileKey
    ? recipe.photoFileName?.trim().slice(0, 120) || undefined
    : undefined;
  const photoFileMime = photoFileKey
    ? recipe.photoFileMime?.trim().slice(0, 60) || undefined
    : undefined;

  const buildEnvelope = (prepText: string, ingList: string[], notesText?: string) => ({
    title: cleanTitle,
    category: cleanCategory,
    author: cleanAuthor,
    ...(cleanServings ? { servings: cleanServings } : {}),
    ...(prepMinutes ? { prepMinutes } : {}),
    ...(cookMinutes ? { cookMinutes } : {}),
    ingredients: ingList,
    preparation: prepText,
    ...(linkUrl ? { linkUrl } : {}),
    ...(photoFileKey ? { photoFileKey } : {}),
    ...(photoFileName ? { photoFileName } : {}),
    ...(photoFileMime ? { photoFileMime } : {}),
    favorite: Boolean(recipe.favorite),
    ...(notesText ? { notes: notesText } : {}),
    updatedAt,
  });

  let serialized = JSON.stringify(buildEnvelope(preparation, ingredients, cleanNotes));
  if (serialized.length > 11_800) {
    const excess = serialized.length - 11_600;
    preparation = preparation.slice(0, Math.max(0, preparation.length - excess)).trim();
    serialized = JSON.stringify(buildEnvelope(preparation, ingredients, cleanNotes));
  }
  if (serialized.length > 11_950) {
    const trimmedIng = ingredients.slice(0, 40).map((s) => s.slice(0, 80));
    preparation = preparation.slice(0, 4_000).trim();
    serialized = JSON.stringify(buildEnvelope(preparation, trimmedIng, cleanNotes?.slice(0, 180)));
  }

  const totalMinutes = (prepMinutes || 0) + (cookMinutes || 0);
  const specsParts = [
    `ING:${countRecipeIngredients(ingredients)}`,
    totalMinutes > 0 ? `MIN:${totalMinutes}` : '',
    cleanServings ? `POR:${cleanServings}` : '',
    photoFileKey ? 'IMG:1' : '',
    linkUrl ? 'LNK:1' : '',
  ].filter(Boolean);

  return {
    name: cleanTitle.slice(0, 80) || 'Ricetta',
    brand: cleanAuthor.slice(0, 60),
    model: cleanCategory.slice(0, 80),
    category: 'altro',
    room: SYSTEM_ROOM_RECIPES,
    familyWarranty: Boolean(recipe.favorite),
    purchaseDate: updatedAt,
    serialNumber: cleanServings?.slice(0, 80) || undefined,
    specs: specsParts.join('|').slice(0, 240) || undefined,
    notes: cleanNotes?.slice(0, 240) || undefined,
    manualExtractText: serialized,
  };
}
