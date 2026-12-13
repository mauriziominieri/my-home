import {
  HomeArticleRecord,
  RecipeAuthor,
  RecipeCategory,
  RecipePhotoFraming,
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

  const normIng = normalizeRecipeMatchText(ingredients.join(' '));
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
  /^(?:kg|hg|gr|g|mg|ml|cl|dl|lt|l|pz|pezzi|pezzo|cucchiai[o]?|cucchiain[oi]|tazz[ae]|tazzin[ae]|bicchier[ei]|pizzic[oi]|spicchi[o]?|fett[ae]|mazz[oi]|mazzett[oi]|ramett[oi]|bustin[ae]|fogl[iaie]|vasett[oi]|lattin[ae]|confezion[ei]|scatolett[ae]|scatol[ae]|panett[io]|rotol[oi]|quadrett[io]|filett[io])\b\.?\s*/i;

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

function sanitizeRecipePhotoFraming(raw: unknown): RecipePhotoFraming | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<RecipePhotoFraming>;
  const rawX = typeof obj.x === 'number' && Number.isFinite(obj.x) ? obj.x : 50;
  const rawY = typeof obj.y === 'number' && Number.isFinite(obj.y) ? obj.y : 50;
  const rawZoom = typeof obj.zoom === 'number' && Number.isFinite(obj.zoom) ? obj.zoom : 1;
  const x = Math.round(Math.max(0, Math.min(100, rawX)) * 10) / 10;
  const y = Math.round(Math.max(0, Math.min(100, rawY)) * 10) / 10;
  const zoom = Math.round(Math.max(1, Math.min(2.6, rawZoom)) * 100) / 100;
  if (Math.abs(x - 50) < 0.2 && Math.abs(y - 50) < 0.2 && Math.abs(zoom - 1) < 0.01) {
    return undefined;
  }
  return { x, y, zoom };
}

function sanitizeRecipeDefaultPhotoUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('https://') || trimmed.length > 500) return undefined;
  try {
    const host = new URL(trimmed).hostname.toLowerCase();
    if (
      host === 'api.openverse.org' ||
      host === 'live.staticflickr.com' ||
      host === 'www.themealdb.com' ||
      host === 'upload.wikimedia.org' ||
      host === 'thumb.wikimedia.org' ||
      host.endsWith('.wikimedia.org')
    ) {
      return trimmed;
    }
  } catch {
    return undefined;
  }
  return undefined;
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
        defaultPhotoUrl: sanitizeRecipeDefaultPhotoUrl(parsed.defaultPhotoUrl),
        photoFraming: sanitizeRecipePhotoFraming(parsed.photoFraming),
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
  const defaultPhotoUrl = !photoFileKey
    ? sanitizeRecipeDefaultPhotoUrl(recipe.defaultPhotoUrl)
    : undefined;
  const photoFraming = sanitizeRecipePhotoFraming(recipe.photoFraming);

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
    ...(defaultPhotoUrl ? { defaultPhotoUrl } : {}),
    ...(photoFraming ? { photoFraming } : {}),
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
    `ING:${ingredients.length}`,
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
