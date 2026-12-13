import React, { useMemo } from 'react';
import { UtensilsCrossed } from 'lucide-react';
import { RecipeCategory } from '../types/home';
import { extractIngredientArtName } from '../utils/recipesStore';
import { GroceryProductArt, resolveGroceryArtKey } from './GroceryProductArt';

interface RecipeDishCoverArtProps {
  title: string;
  category: RecipeCategory;
  ingredients?: string[];
  compact?: boolean;
}

const CATEGORY_BACKDROP: Record<RecipeCategory, string> = {
  Primi:
    'bg-gradient-to-br from-amber-50 via-orange-50/80 to-amber-100/80 dark:from-amber-950/55 dark:via-orange-950/35 dark:to-stone-900',
  Secondi:
    'bg-gradient-to-br from-rose-50/90 via-amber-50/70 to-orange-100/75 dark:from-rose-950/45 dark:via-stone-900 dark:to-amber-950/45',
  Contorni:
    'bg-gradient-to-br from-emerald-50 via-lime-50/75 to-teal-100/70 dark:from-emerald-950/50 dark:via-stone-900 dark:to-teal-950/45',
  'Antipasti & Salse':
    'bg-gradient-to-br from-orange-50 via-amber-50/70 to-red-100/65 dark:from-orange-950/50 dark:via-stone-900 dark:to-rose-950/40',
  'Pane & Lievitati':
    'bg-gradient-to-br from-yellow-50/90 via-amber-50 to-orange-100/75 dark:from-amber-950/55 dark:via-stone-900 dark:to-yellow-950/40',
  Dolci:
    'bg-gradient-to-br from-pink-50/85 via-rose-50/70 to-amber-100/75 dark:from-rose-950/45 dark:via-stone-900 dark:to-amber-950/40',
  Altro:
    'bg-gradient-to-br from-stone-100 via-amber-50/50 to-stone-200/70 dark:from-slate-800/80 dark:via-stone-900 dark:to-slate-900',
};

const TITLE_CULINARY_TOKENS: ReadonlyArray<{
  pattern: RegExp;
  tokens: string[];
}> = [
  { pattern: /\bpasta\s+(?:e|con)\s+lenticchi\w*\b/i, tokens: ['pasta', 'lenticchie', 'pomodoro'] },
  { pattern: /\bpasta\s+(?:e|con)\s+patat\w*\b/i, tokens: ['pasta', 'patate', 'provola'] },
  { pattern: /\bnerano|pasta\s+(?:e|con)\s+zucchin\w*\b/i, tokens: ['spaghetti', 'zucchine', 'parmigiano'] },
  { pattern: /\bgricia\b/i, tokens: ['spaghetti', 'pecorino', 'guanciale'] },
  { pattern: /\bzozzona\b/i, tokens: ['rigatoni', 'salsiccia', 'uova'] },
  { pattern: /\bchecca\b/i, tokens: ['spaghetti', 'pomodorini', 'mozzarella'] },
  { pattern: /\bnorma\b/i, tokens: ['pasta', 'melanzane', 'pomodoro'] },
  { pattern: /\barrabbiata\b/i, tokens: ['penne', 'pomodoro', 'peperoncino'] },
  { pattern: /\bputtanesca\b/i, tokens: ['spaghetti', 'pomodoro', 'olive'] },
  { pattern: /\bpasta.*tonno|tonno.*pasta\b/i, tokens: ['pasta', 'tonno', 'limone'] },
  { pattern: /\bbolognese|rag[uù]\b/i, tokens: ['tagliatelle', 'polpa di pomodoro', 'macinato'] },
  { pattern: /\baglio\s+e?\s*olio\b/i, tokens: ['spaghetti', 'aglio', 'olio'] },
  { pattern: /\bvongole\b/i, tokens: ['spaghetti', 'vongole', 'aglio'] },
  { pattern: /\bcozze\b/i, tokens: ['cozze', 'pomodoro', 'limone'] },
  { pattern: /\bcartoccio\b/i, tokens: ['pesce', 'pomodorini', 'limone'] },
  { pattern: /\bpizz[ae]|pinsa|calzon[ei]\b/i, tokens: ['pizza', 'mozzarella', 'basilico'] },
  { pattern: /\bpiadin[ae]\b/i, tokens: ['piadina', 'prosciutto crudo', 'rucola'] },
  { pattern: /\bparmigiana\b/i, tokens: ['melanzane', 'passata di pomodoro', 'mozzarella'] },
  { pattern: /\bpolpett\w*\b/i, tokens: ['polpette', 'passata di pomodoro'] },
  { pattern: /\bpollo\s+al\s+curry\b/i, tokens: ['pollo', 'curry', 'riso'] },
  { pattern: /\bpollo\s+(?:al|con)\s+limon\w*\b/i, tokens: ['pollo', 'limone', 'rosmarino'] },
  { pattern: /\bpollo\b/i, tokens: ['pollo', 'patate', 'rosmarino'] },
  { pattern: /\bcotolett\w*\b/i, tokens: ['cotoletta', 'limone'] },
  { pattern: /\bsalmon\w*\b/i, tokens: ['salmone', 'limone', 'rosmarino'] },
  { pattern: /\bfrittata|omelette\b/i, tokens: ['uova', 'parmigiano'] },
  { pattern: /\bcaprese\b/i, tokens: ['mozzarella', 'pomodoro', 'basilico'] },
  { pattern: /\bzupp[ae]|minestron\w*|vellutat\w*|minestra|ribollita\b/i, tokens: ['zuppa', 'carote', 'pane'] },
  { pattern: /\bcheesecake\b/i, tokens: ['mascarpone', 'fragole', 'biscotti'] },
  { pattern: /\bpanna\s+cotta\b/i, tokens: ['panna', 'frutti di bosco'] },
  { pattern: /\bcrostat[ae]\b/i, tokens: ['crostata', 'marmellata'] },
  { pattern: /\btorta\s+(?:di|alle)\s+mel[ae]\b/i, tokens: ['torta', 'mele', 'cannella'] },
  { pattern: /\btorta\s+(?:della\s+nonna|margherita|allo\s+yogurt|mimosa)\b/i, tokens: ['torta', 'limone', 'uova'] },
  { pattern: /\bciambell\w*|plumcake\b/i, tokens: ['plumcake', 'zucchero', 'limone'] },
  { pattern: /\bmuffin\w*\b/i, tokens: ['muffin', 'cioccolato'] },
  { pattern: /\bbiscott\w*|cantucci\b/i, tokens: ['biscotti', 'mandorle'] },
  { pattern: /\bpancake|waffle|cr[eê]pes?\b/i, tokens: ['muffin', 'miele', 'mirtilli'] },
  { pattern: /\bpastiera|zuppa\s+inglese|profiteroles|bab[aà]|sfogliatell\w*\b/i, tokens: ['torta', 'crema', 'cioccolato'] },
  { pattern: /\bgelat[oi]|sorbett\w*\b/i, tokens: ['gelato', 'fragole'] },
  { pattern: /\bgnocch\w*\b/i, tokens: ['gnocchi', 'pomodoro', 'basilico'] },
  { pattern: /\braviol\w*|tortellon\w*\b/i, tokens: ['tortelloni', 'burro', 'salvia'] },
  { pattern: /\btortellin\w*|cappellett\w*\b/i, tokens: ['tortellini', 'brodo'] },
  { pattern: /\binsalat[ae]\b/i, tokens: ['insalata', 'pomodorini', 'olio'] },
  { pattern: /\bpatat[ae]\b/i, tokens: ['patate', 'rosmarino', 'olio'] },
];

function resolveDishArtTokens(title: string, ingredients: string[] = []): string[] {
  const seenKeys = new Set<string>();
  const picked: string[] = [];

  const tryPushToken = (rawToken: string) => {
    const clean = extractIngredientArtName(rawToken) || rawToken.trim();
    if (!clean) return;
    const key = resolveGroceryArtKey(clean);
    if (key === 'pantry' || seenKeys.has(key)) return;
    seenKeys.add(key);
    picked.push(clean);
  };

  for (const rule of TITLE_CULINARY_TOKENS) {
    if (rule.pattern.test(title)) {
      for (const t of rule.tokens) {
        tryPushToken(t);
      }
    }
  }

  // Also scan individual meaningful words in the title (e.g. "Salmone al limone", "Pollo con patate")
  const normWords = title
    .replace(/['’]/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-Z0-9À-ÖØ-öø-ÿ]/g, '').trim())
    .filter((w) => w.length >= 3);

  tryPushToken(title);
  for (const w of normWords) {
    tryPushToken(w);
    if (picked.length >= 3) break;
  }

  for (const ing of ingredients) {
    if (picked.length >= 3) break;
    tryPushToken(ing);
  }

  return picked.slice(0, 3);
}

export const RecipeDishCoverArt = React.memo(function RecipeDishCoverArt({
  title,
  category,
  ingredients = [],
  compact = false,
}: RecipeDishCoverArtProps) {
  const tokens = useMemo(
    () => resolveDishArtTokens(title, ingredients),
    [title, ingredients]
  );

  const backdrop = CATEGORY_BACKDROP[category] || CATEGORY_BACKDROP.Altro;

  if (compact) {
    return (
      <div className={`w-full h-full flex items-center justify-center ${backdrop}`}>
        {tokens.length > 0 ? (
          <GroceryProductArt name={tokens[0]} className="w-7 h-7 drop-shadow-xs" />
        ) : (
          <UtensilsCrossed className="w-5 h-5 text-amber-700/70 dark:text-amber-300/80" />
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative w-full h-full overflow-hidden flex flex-col items-center justify-center p-3 ${backdrop}`}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(255,255,255,0.65),transparent_68%)] dark:bg-[radial-gradient(circle_at_50%_45%,rgba(255,255,255,0.06),transparent_68%)] pointer-events-none"
      />
      {tokens.length > 0 ? (
        <div className="relative z-10 flex items-center justify-center gap-2">
          {tokens.map((token, idx) => (
            <div
              key={`${token}-${idx}`}
              className={`rounded-2xl bg-white/92 dark:bg-slate-900/85 border border-stone-200/80 dark:border-white/[0.1] shadow-sm flex items-center justify-center ${
                tokens.length === 1
                  ? 'w-16 h-16'
                  : idx === 0
                    ? 'w-14 h-14'
                    : 'w-11 h-11 opacity-95'
              }`}
            >
              <GroceryProductArt
                name={token}
                className={tokens.length === 1 ? 'w-11 h-11' : idx === 0 ? 'w-10 h-10' : 'w-8 h-8'}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="relative z-10 w-14 h-14 rounded-2xl bg-white/85 dark:bg-slate-900/75 border border-stone-200/70 dark:border-white/[0.1] shadow-sm flex items-center justify-center text-amber-700/80 dark:text-amber-300/85">
          <UtensilsCrossed className="w-7 h-7" strokeWidth={1.7} />
        </div>
      )}
    </div>
  );
});
