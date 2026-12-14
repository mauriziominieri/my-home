import React, { useId, useMemo } from 'react';
import { UtensilsCrossed } from 'lucide-react';
import { RecipeCategory } from '../types/home';
import { extractIngredientArtName, isRecipeIngredientHeader } from '../utils/recipesStore';
import { GroceryProductArt, resolveGroceryArtKey } from './GroceryProductArt';

interface RecipeDishCoverArtProps {
  title: string;
  category: RecipeCategory;
  ingredients?: string[];
  compact?: boolean;
}

type DishArtKind =
  | 'tiramisu'
  | 'carbonara'
  | 'pasta_tomato'
  | 'pasta_pesto'
  | 'lasagna'
  | 'risotto'
  | 'soup_legumes'
  | 'pizza'
  | 'focaccia'
  | 'cheesecake'
  | 'cannoli'
  | 'chocolate_cake'
  | 'apple_tart'
  | 'panna_cotta'
  | 'pancake'
  | 'bruschetta'
  | 'meat_dish'
  | 'fish_dish'
  | 'grilled_veg';

type DishFlavorVariant =
  | 'classic'
  | 'strawberry'
  | 'pistachio'
  | 'chocolate'
  | 'saffron'
  | 'mushroom'
  | 'pumpkin'
  | 'seafood';

interface DishMatchResult {
  kind: DishArtKind;
  variant: DishFlavorVariant;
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

function normalizeDishText(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function detectFlavorVariant(norm: string): DishFlavorVariant {
  if (/\b(?:fragol\w*|frutti\s+di\s+bosco|lampon\w*|mirtill\w*)\b/.test(norm)) {
    return 'strawberry';
  }
  if (/\bpistacchi\w*\b/.test(norm)) {
    return 'pistachio';
  }
  if (/\b(?:cioccolat\w*|cacao|nutella|sacher|tenerina|caprese|brownie)\b/.test(norm)) {
    return 'chocolate';
  }
  if (/\b(?:zafferan\w*|milanese)\b/.test(norm)) {
    return 'saffron';
  }
  if (/\b(?:porcin\w*|fungh\w*|tartuf\w*)\b/.test(norm)) {
    return 'mushroom';
  }
  if (/\bzucc\w*\b/.test(norm)) {
    return 'pumpkin';
  }
  if (/\b(?:mar[ei]|pesc\w*|vongol\w*|cozz\w*|gamber\w*|salmon\w*|tonno)\b/.test(norm)) {
    return 'seafood';
  }
  return 'classic';
}

function resolveDishIllustration(
  title: string,
  category: RecipeCategory,
  ingredients: string[] = []
): DishMatchResult | null {
  const normTitle = normalizeDishText(title);
  const normAll = normalizeDishText(`${title} ${ingredients.slice(0, 4).join(' ')}`);
  const variant = detectFlavorVariant(normAll);

  // Order matters: most iconic specific dishes first
  if (/\btiramis[u]?\b/.test(normTitle)) {
    return { kind: 'tiramisu', variant };
  }
  if (/\bcheesecake\b/.test(normTitle)) {
    return { kind: 'cheesecake', variant };
  }
  if (/\bpanna\s+cotta\b/.test(normTitle)) {
    return { kind: 'panna_cotta', variant: variant === 'classic' ? 'strawberry' : variant };
  }
  if (/\b(?:cannol\w*|sfogliatell\w*|bab[a]|pastiera)\b/.test(normTitle)) {
    return { kind: 'cannoli', variant };
  }
  if (
    /\b(?:pancak\w*|waffl\w*|crepes?|crespell\w*\s+dolc\w*)\b/.test(normTitle)
  ) {
    return { kind: 'pancake', variant };
  }
  if (
    /\b(?:tenerina|brownie\w*|sacher\w*|salame\s+(?:di|al)\s+cioccolato|mousse\s+al\s+cioccolato|profiteroles|torta\s+(?:caprese|(?:al\s+)?cioccolat\w*)|muffin\s+al\s+cioccolato|biscotti\s+con\s+gocce|sbriciolata\s+ricotta\s+e\s+cioccolato|crostata\s+alla\s+nutella|crostata\s+ricotta\s+e\s+cioccolato)\b/.test(
      normTitle
    )
  ) {
    return { kind: 'chocolate_cake', variant: 'chocolate' };
  }
  if (
    /\b(?:torta|crostata|strudel|ciambellon\w*|plumcake|pan\s+di\s+spagna|zuppa\s+inglese|crema\s+(?:catalana|pasticcera))\b/.test(
      normTitle
    ) &&
    !/\b(?:salat\w*|rustic\w*)\b/.test(normTitle)
  ) {
    return { kind: 'apple_tart', variant };
  }
  if (/\b(?:carbonara|gricia|cacio\s+e\s+pepe|zozzona)\b/.test(normTitle)) {
    return { kind: 'carbonara', variant };
  }
  if (
    /\b(?:lasagn\w*|cannellon\w*|pasta\s+al\s+forno|timballo|parmigiana)\b/.test(
      normTitle
    )
  ) {
    return { kind: 'lasagna', variant };
  }
  if (
    /\b(?:pesto|trofie\s+al\s+pesto)\b/.test(normTitle) &&
    !/\bpollo\b/.test(normTitle)
  ) {
    return { kind: 'pasta_pesto', variant };
  }
  if (
    /\b(?:amatriciana|arrabbiat\w*|bolognese|rag[u]|puttanesca|norma|sorrentina|checca|pomodoro\s+e\s+basilico)\b/.test(
      normTitle
    )
  ) {
    return { kind: 'pasta_tomato', variant };
  }
  if (/\b(?:risott\w*|arancin\w*|suppl[i]|paella|risi\s+e\s+bisi)\b/.test(normTitle)) {
    return { kind: 'risotto', variant };
  }
  if (
    /\b(?:pasta\s+(?:e|con(?:\s+i)?)\s+(?:ceci|fagioli|piselli|lenticchie|patate)|minestron\w*|vellutat\w*|zuppa|ribollita)\b/.test(
      normTitle
    )
  ) {
    return { kind: 'soup_legumes', variant };
  }
  if (/\b(?:pizz[ae]|pinsa|calzon\w*|panzerott\w*)\b/.test(normTitle)) {
    return { kind: 'pizza', variant };
  }
  if (
    /\b(?:focacci\w*|pane\s+fatto|schiacciat\w*|piadin\w*|tarall\w*|torta\s+salata|quiche)\b/.test(
      normTitle
    )
  ) {
    return { kind: 'focaccia', variant };
  }
  if (
    /\b(?:bruschett\w*|crostin\w*|caprese|hummus|guacamole|vitello\s+tonnato)\b/.test(
      normTitle
    )
  ) {
    return { kind: 'bruschetta', variant };
  }
  if (
    /\b(?:salmone|orata|branzino|vongole|cozze|calamari|gamberett\w*|cartoccio|tonno)\b/.test(
      normTitle
    )
  ) {
    return { kind: 'fish_dish', variant };
  }
  if (
    /\b(?:tagliata|bistecca|fiorentina|arrosto|spezzatino|ossobuco|pollo|scaloppine|cotoletta|saltimbocca|polpett\w*|polpettone)\b/.test(
      normTitle
    )
  ) {
    return { kind: 'meat_dish', variant };
  }
  if (
    /\b(?:patat\w*|verdur\w*|caponata|peperonata|melanzane|zucchine|funghi|spinaci|friarielli|finocchi|insalata)\b/.test(
      normTitle
    )
  ) {
    return { kind: 'grilled_veg', variant };
  }

  // Category-level fallbacks when title includes broad food words
  if (category === 'Dolci' && /\b(?:dolc\w*|biscott\w*|cantucc\w*|muffin\w*)\b/.test(normTitle)) {
    return { kind: 'apple_tart', variant };
  }
  return null;
}

const DishIllustrationSvg: React.FC<{
  match: DishMatchResult;
  className?: string;
}> = ({ match, className = 'w-full h-full' }) => {
  const uid = useId().replace(/:/g, '');
  const id = (suffix: string) => `${uid}_${suffix}`;

  switch (match.kind) {
    case 'tiramisu': {
      const isBerry = match.variant === 'strawberry';
      const isPistachio = match.variant === 'pistachio';
      const topMain = isBerry ? '#e11d48' : isPistachio ? '#65a30d' : '#6b3e26';
      const topHighlight = isBerry ? '#fb7185' : isPistachio ? '#a3e635' : '#8c5538';
      return (
        <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={id('plate')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#e7e5e4" />
            </linearGradient>
            <linearGradient id={id('cream')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fffdf7" />
              <stop offset="100%" stopColor="#f5e9d3" />
            </linearGradient>
            <linearGradient id={id('sponge')} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#7c4a2d" />
              <stop offset="50%" stopColor="#b07248" />
              <stop offset="100%" stopColor="#6c3e24" />
            </linearGradient>
          </defs>
          {/* Shadow & porcelain saucer */}
          <ellipse cx="60" cy="80" rx="46" ry="9" fill="#000000" opacity="0.1" />
          <ellipse cx="60" cy="77" rx="44" ry="8.5" fill={`url(#${id('plate')})`} stroke="#d6d3d1" strokeWidth="1.2" />
          {/* Tiramisu layered portion */}
          <rect x="26" y="59" width="68" height="11" rx="3.5" fill={`url(#${id('sponge')})`} />
          <rect x="25" y="48" width="70" height="12" rx="4" fill={`url(#${id('cream')})`} stroke="#ede0c8" strokeWidth="0.8" />
          <rect x="26" y="38" width="68" height="10.5" rx="3.5" fill={`url(#${id('sponge')})`} />
          <rect x="24" y="27" width="72" height="12.5" rx="5" fill={`url(#${id('cream')})`} stroke="#ede0c8" strokeWidth="0.8" />
          {/* Top cocoa / pistachio / strawberry glaze */}
          <path
            d="M25 29 C32 23, 88 23, 95 29 L95 33 C86 35, 34 35, 25 33 Z"
            fill={topMain}
          />
          <ellipse cx="60" cy="27.5" rx="33" ry="4" fill={topHighlight} opacity="0.45" />
          {/* Side drip cream accents */}
          <path
            d="M36 33 Q38 41 40 33 M58 33 Q61 42 64 33 M79 33 Q82 40 84 33"
            fill={topMain}
            opacity="0.85"
          />
          {/* Classic / variant garnish on top */}
          {isBerry ? (
            <g>
              <path d="M52 25 C50 16, 62 14, 62 24 Z" fill="#e11d48" />
              <path d="M62 24 C63 14, 74 17, 70 25 Z" fill="#be123c" />
              <path d="M56 17 L60 13 L64 17 L60 19 Z" fill="#16a34a" />
              <circle cx="42" cy="26" r="3" fill="#f43f5e" />
              <circle cx="77" cy="26.5" r="2.7" fill="#e11d48" />
            </g>
          ) : isPistachio ? (
            <g>
              <ellipse cx="47" cy="25" rx="4.5" ry="2.6" fill="#4d7c0f" />
              <ellipse cx="60" cy="23.5" rx="5.2" ry="3" fill="#84cc16" stroke="#4d7c0f" strokeWidth="0.7" />
              <ellipse cx="73" cy="25.5" rx="4.2" ry="2.4" fill="#65a30d" />
              <circle cx="53" cy="27" r="1.4" fill="#ecfccb" />
              <circle cx="67" cy="26.5" r="1.4" fill="#ecfccb" />
            </g>
          ) : (
            <g>
              {/* Coffee bean + cocoa dust */}
              <ellipse cx="60" cy="23" rx="6.2" ry="4.2" transform="rotate(-12 60 23)" fill="#3f2113" />
              <path d="M55 24 Q60 21 65 22.5" stroke="#8c5538" strokeWidth="1.2" fill="none" strokeLinecap="round" />
              <circle cx="38" cy="27" r="1.1" fill="#4a2818" opacity="0.7" />
              <circle cx="44" cy="25.5" r="0.9" fill="#4a2818" opacity="0.7" />
              <circle cx="76" cy="26" r="1.1" fill="#4a2818" opacity="0.7" />
              <circle cx="82" cy="27.5" r="0.9" fill="#4a2818" opacity="0.7" />
            </g>
          )}
        </svg>
      );
    }

    case 'carbonara':
      return (
        <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={id('bowl')} cx="45%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#e5e5e5" />
            </radialGradient>
            <linearGradient id={id('sauce')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#eab308" />
            </linearGradient>
          </defs>
          <ellipse cx="60" cy="79" rx="42" ry="9" fill="#000" opacity="0.1" />
          <path d="M16 48 C16 74, 104 74, 104 48 Z" fill={`url(#${id('bowl')})`} stroke="#d4d4d8" strokeWidth="1.2" />
          <ellipse cx="60" cy="48" rx="44" ry="16" fill="#fafafa" stroke="#d4d4d8" strokeWidth="1.2" />
          <ellipse cx="60" cy="48" rx="35" ry="12" fill="#fef08a" />
          {/* Spaghetti nest */}
          <path d="M32 48 C36 33, 84 33, 88 48 C82 58, 38 58, 32 48 Z" fill={`url(#${id('sauce')})`} />
          <path d="M36 47 Q60 34 84 47 M39 50 Q60 40 81 50 M42 44 Q60 36 78 44 M45 53 Q60 46 75 53" stroke="#ca8a04" strokeWidth="2.1" fill="none" strokeLinecap="round" />
          {/* Crispy guanciale */}
          <rect x="44" y="38" width="7" height="5" rx="1.5" transform="rotate(-12 47 40)" fill="#991b1b" />
          <rect x="67" y="40" width="7" height="5" rx="1.5" transform="rotate(14 70 42)" fill="#b91c1c" />
          <rect x="55" y="45" width="7" height="4.5" rx="1.5" transform="rotate(8 58 47)" fill="#991b1b" />
          {/* Black pepper specks */}
          <circle cx="51" cy="43" r="1.2" fill="#292524" />
          <circle cx="62" cy="39" r="1.1" fill="#292524" />
          <circle cx="64" cy="49" r="1.2" fill="#292524" />
          <circle cx="48" cy="50" r="1" fill="#292524" />
          <circle cx="72" cy="47" r="1.1" fill="#292524" />
        </svg>
      );

    case 'pasta_tomato':
      return (
        <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
          <ellipse cx="60" cy="79" rx="42" ry="9" fill="#000" opacity="0.1" />
          <path d="M16 48 C16 74, 104 74, 104 48 Z" fill="#f4f4f5" stroke="#d4d4d8" strokeWidth="1.2" />
          <ellipse cx="60" cy="48" rx="44" ry="16" fill="#ffffff" stroke="#d4d4d8" strokeWidth="1.2" />
          <ellipse cx="60" cy="48" rx="35" ry="12" fill="#ef4444" />
          {/* Pasta swirls in rich tomato sauce */}
          <path d="M35 48 C40 33, 80 33, 85 48 C79 58, 41 58, 35 48 Z" fill="#fb923c" />
          <path d="M37 46 Q60 35 83 46 M40 50 Q60 40 80 50 M45 42 Q60 35 75 42" stroke="#dc2626" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          {/* Cherry tomatoes & basil */}
          <circle cx="46" cy="44" r="4" fill="#dc2626" />
          <circle cx="73" cy="45" r="4" fill="#b91c1c" />
          <path d="M56 38 C53 31, 61 29, 62 36 C65 30, 72 34, 65 39 Z" fill="#16a34a" />
          <circle cx="60" cy="47" r="1.3" fill="#fef3c7" />
          <circle cx="53" cy="49" r="1.2" fill="#fef3c7" />
        </svg>
      );

    case 'pasta_pesto':
      return (
        <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
          <ellipse cx="60" cy="79" rx="42" ry="9" fill="#000" opacity="0.1" />
          <path d="M16 48 C16 74, 104 74, 104 48 Z" fill="#f4f4f5" stroke="#d4d4d8" strokeWidth="1.2" />
          <ellipse cx="60" cy="48" rx="44" ry="16" fill="#ffffff" stroke="#d4d4d8" strokeWidth="1.2" />
          <ellipse cx="60" cy="48" rx="35" ry="12" fill="#16a34a" />
          <path d="M35 48 C40 34, 80 34, 85 48 C79 58, 41 58, 35 48 Z" fill="#4ade80" />
          <path d="M38 46 Q60 35 82 46 M41 50 Q60 41 79 50" stroke="#15803d" strokeWidth="2.3" fill="none" strokeLinecap="round" />
          {/* Pine nuts & fresh basil */}
          <path d="M54 38 C50 30, 59 27, 61 35 C65 29, 72 33, 64 39 Z" fill="#15803d" />
          <ellipse cx="47" cy="44" rx="2.5" ry="1.3" transform="rotate(20 47 44)" fill="#fef3c7" />
          <ellipse cx="70" cy="46" rx="2.5" ry="1.3" transform="rotate(-15 70 46)" fill="#fef3c7" />
          <ellipse cx="60" cy="49" rx="2.2" ry="1.2" fill="#fef3c7" />
        </svg>
      );

    case 'lasagna':
      return (
        <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
          <ellipse cx="60" cy="79" rx="44" ry="9" fill="#000" opacity="0.1" />
          {/* Baking dish */}
          <rect x="20" y="34" width="80" height="40" rx="8" fill="#ea580c" stroke="#9a3412" strokeWidth="1.5" />
          <rect x="25" y="38" width="70" height="30" rx="5" fill="#fed7aa" />
          {/* Layers */}
          <rect x="28" y="45" width="64" height="5" rx="2" fill="#dc2626" />
          <rect x="28" y="51" width="64" height="4" rx="2" fill="#fef08a" />
          <rect x="28" y="56" width="64" height="5" rx="2" fill="#dc2626" />
          {/* Golden melted gratin crust on top */}
          <path d="M25 38 C35 32, 85 32, 95 38 L95 45 C80 47, 40 47, 25 45 Z" fill="#f59e0b" />
          <ellipse cx="44" cy="39" rx="7" ry="2.5" fill="#b45309" opacity="0.55" />
          <ellipse cx="74" cy="40" rx="8" ry="2.5" fill="#92400e" opacity="0.5" />
          <path d="M56 35 C53 28, 62 27, 61 34 C65 29, 71 32, 64 37 Z" fill="#16a34a" />
        </svg>
      );

    case 'risotto': {
      const riceColor =
        match.variant === 'saffron'
          ? '#facc15'
          : match.variant === 'pumpkin'
            ? '#fb923c'
            : match.variant === 'mushroom'
              ? '#e7e5e4'
              : '#fef3c7';
      return (
        <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
          <ellipse cx="60" cy="79" rx="43" ry="9" fill="#000" opacity="0.1" />
          <path d="M15 49 C15 74, 105 74, 105 49 Z" fill="#e4e4e7" stroke="#d4d4d8" strokeWidth="1.2" />
          <ellipse cx="60" cy="49" rx="45" ry="16" fill="#ffffff" stroke="#d4d4d8" strokeWidth="1.2" />
          <ellipse cx="60" cy="49" rx="34" ry="11.5" fill={riceColor} />
          {/* Rice grains / garnish */}
          <ellipse cx="48" cy="47" rx="3.2" ry="1.8" fill="#fffbeb" opacity="0.8" />
          <ellipse cx="69" cy="51" rx="3.2" ry="1.8" fill="#fffbeb" opacity="0.8" />
          {match.variant === 'mushroom' ? (
            <g>
              <path d="M48 45 C48 39, 58 39, 58 45 Z" fill="#78350f" />
              <rect x="51.5" y="45" width="3" height="4" fill="#d6d3d1" />
              <path d="M64 47 C64 41, 74 41, 74 47 Z" fill="#92400e" />
              <rect x="67.5" y="47" width="3" height="4" fill="#d6d3d1" />
            </g>
          ) : match.variant === 'seafood' ? (
            <g>
              <path d="M46 46 C46 40, 56 40, 56 46" stroke="#f97316" strokeWidth="3.5" fill="none" strokeLinecap="round" />
              <ellipse cx="70" cy="47" rx="5" ry="3" fill="#1e293b" />
            </g>
          ) : (
            <path d="M55 44 C52 38, 60 36, 61 42 C64 37, 70 40, 63 45 Z" fill="#16a34a" />
          )}
        </svg>
      );
    }

    case 'soup_legumes':
      return (
        <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
          <ellipse cx="60" cy="79" rx="40" ry="8.5" fill="#000" opacity="0.1" />
          <path d="M18 46 C18 74, 102 74, 102 46 Z" fill="#9a3412" />
          <ellipse cx="60" cy="46" rx="42" ry="14" fill="#c2410c" stroke="#7c2d12" strokeWidth="1.2" />
          <ellipse cx="60" cy="47" rx="35" ry="10.5" fill="#ea580c" />
          {/* Legumes / pasta pieces floating */}
          <circle cx="44" cy="46" r="3.4" fill="#fde68a" />
          <circle cx="55" cy="49" r="3.2" fill="#f59e0b" />
          <circle cx="67" cy="45" r="3.4" fill="#fde68a" />
          <circle cx="76" cy="48" r="3" fill="#d97706" />
          <circle cx="51" cy="42" r="2.6" fill="#fef3c7" />
          <path d="M58 41 L66 35" stroke="#16a34a" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="60" cy="46" rx="10" ry="3" fill="#fbbf24" opacity="0.4" />
        </svg>
      );

    case 'pizza':
      return (
        <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
          <ellipse cx="60" cy="80" rx="43" ry="8" fill="#000" opacity="0.1" />
          {/* Wooden peel / round pizza */}
          <circle cx="60" cy="48" r="34" fill="#d97706" stroke="#b45309" strokeWidth="2" />
          <circle cx="60" cy="48" r="28" fill="#ef4444" />
          {/* Melted mozzarella pools */}
          <ellipse cx="48" cy="40" rx="7" ry="5.5" fill="#fffbeb" />
          <ellipse cx="70" cy="42" rx="6.5" ry="5" fill="#fffbeb" />
          <ellipse cx="55" cy="57" rx="7.5" ry="5.5" fill="#fffbeb" />
          <ellipse cx="71" cy="57" rx="5.5" ry="4.5" fill="#fffbeb" />
          {/* Basil leaves */}
          <ellipse cx="60" cy="47" rx="4.2" ry="2.4" transform="rotate(-25 60 47)" fill="#16a34a" />
          <ellipse cx="46" cy="54" rx="3.8" ry="2.2" transform="rotate(20 46 54)" fill="#15803d" />
          <ellipse cx="64" cy="36" rx="3.4" ry="2" transform="rotate(10 64 36)" fill="#16a34a" />
        </svg>
      );

    case 'focaccia':
      return (
        <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
          <ellipse cx="60" cy="79" rx="44" ry="8" fill="#000" opacity="0.1" />
          <rect x="20" y="34" width="80" height="38" rx="11" fill="#d97706" />
          <rect x="20" y="30" width="80" height="34" rx="11" fill="#fbbf24" stroke="#d97706" strokeWidth="1.2" />
          {/* Dimples */}
          <ellipse cx="38" cy="42" rx="4" ry="2.5" fill="#b45309" opacity="0.45" />
          <ellipse cx="58" cy="39" rx="4" ry="2.5" fill="#b45309" opacity="0.45" />
          <ellipse cx="78" cy="43" rx="4" ry="2.5" fill="#b45309" opacity="0.45" />
          <ellipse cx="47" cy="53" rx="4" ry="2.5" fill="#b45309" opacity="0.45" />
          <ellipse cx="69" cy="52" rx="4" ry="2.5" fill="#b45309" opacity="0.45" />
          {/* Rosemary & sea salt */}
          <path d="M35 45 L46 39 M56 44 L66 37 M74 47 L84 41" stroke="#15803d" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="42" cy="48" r="1.4" fill="#ffffff" />
          <circle cx="63" cy="47" r="1.4" fill="#ffffff" />
          <circle cx="80" cy="49" r="1.4" fill="#ffffff" />
        </svg>
      );

    case 'cheesecake': {
      const isPistachio = match.variant === 'pistachio';
      const topFill = isPistachio ? '#84cc16' : '#e11d48';
      return (
        <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
          <ellipse cx="60" cy="79" rx="42" ry="8.5" fill="#000" opacity="0.1" />
          <ellipse cx="60" cy="76" rx="40" ry="7.5" fill="#ffffff" stroke="#d6d3d1" strokeWidth="1.2" />
          {/* Cheesecake wedge */}
          <path d="M26 64 L94 64 L94 71 L26 71 Z" fill="#b45309" rx="2" />
          <path d="M26 42 L94 36 L94 64 L26 64 Z" fill="#fffbeb" stroke="#fde68a" strokeWidth="0.9" />
          <path d="M26 36 L94 30 L94 37 L26 43 Z" fill={topFill} />
          <path d="M36 42 Q38 51 41 41 M61 40 Q63 48 66 39" fill={topFill} />
          {isPistachio ? (
            <g>
              <ellipse cx="60" cy="30" rx="5.5" ry="3.2" fill="#4d7c0f" />
              <ellipse cx="72" cy="29" rx="4.5" ry="2.6" fill="#65a30d" />
            </g>
          ) : (
            <g>
              <path d="M58 31 C56 21, 69 21, 67 31 Z" fill="#be123c" />
              <path d="M60 22 L63 18 L66 22 Z" fill="#16a34a" />
            </g>
          )}
        </svg>
      );
    }

    case 'cannoli':
      return (
        <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
          <ellipse cx="60" cy="79" rx="42" ry="8.5" fill="#000" opacity="0.1" />
          <ellipse cx="60" cy="76" rx="40" ry="7.5" fill="#ffffff" stroke="#d6d3d1" strokeWidth="1.2" />
          {/* Two golden fried shells */}
          <g transform="rotate(-8 60 52)">
            <rect x="26" y="42" width="68" height="22" rx="10" fill="#b45309" stroke="#78350f" strokeWidth="1.2" />
            <circle cx="27" cy="53" r="9.5" fill="#fffbeb" />
            <circle cx="93" cy="53" r="9.5" fill="#fffbeb" />
            {/* Pistachio & chocolate chips */}
            <circle cx="25" cy="50" r="2" fill="#65a30d" />
            <circle cx="28" cy="56" r="1.8" fill="#451a03" />
            <circle cx="93" cy="50" r="2" fill="#65a30d" />
            <circle cx="95" cy="56" r="1.8" fill="#f97316" />
          </g>
        </svg>
      );

    case 'chocolate_cake':
      return (
        <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
          <ellipse cx="60" cy="79" rx="42" ry="8.5" fill="#000" opacity="0.1" />
          <ellipse cx="60" cy="76" rx="40" ry="7.5" fill="#ffffff" stroke="#d6d3d1" strokeWidth="1.2" />
          <path d="M26 42 L94 34 L94 69 L26 69 Z" fill="#5c2d16" />
          <path d="M26 52 L94 48 L94 54 L26 57 Z" fill="#3b1a0b" />
          <path d="M25 36 L95 28 L95 36 L25 44 Z" fill="#3b1a0b" />
          <path d="M40 42 Q42 52 45 41 M68 38 Q71 49 74 37" fill="#3b1a0b" />
          <circle cx="72" cy="27" r="4" fill="#dc2626" />
          <path d="M62 28 C60 22, 68 22, 67 28 Z" fill="#16a34a" />
        </svg>
      );

    case 'apple_tart':
      return (
        <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
          <ellipse cx="60" cy="79" rx="42" ry="8.5" fill="#000" opacity="0.1" />
          <ellipse cx="60" cy="76" rx="40" ry="7.5" fill="#ffffff" stroke="#d6d3d1" strokeWidth="1.2" />
          <path d="M26 42 L94 35 L94 69 L26 69 Z" fill="#f59e0b" />
          <path d="M26 63 L94 63 L94 70 L26 70 Z" fill="#b45309" />
          {/* Warm baked sponge & golden top */}
          <path d="M26 42 L94 35 L94 43 L26 49 Z" fill="#d97706" />
          {/* Apple / fruit slices */}
          <path d="M42 39 C46 31, 56 32, 54 39 Z" fill="#fef08a" stroke="#ca8a04" strokeWidth="1" />
          <path d="M58 37 C62 29, 72 30, 70 37 Z" fill="#fef08a" stroke="#ca8a04" strokeWidth="1" />
          <path d="M72 35 C76 28, 84 29, 82 35 Z" fill="#fef08a" stroke="#ca8a04" strokeWidth="1" />
        </svg>
      );

    case 'panna_cotta':
      return (
        <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
          <ellipse cx="60" cy="79" rx="40" ry="8.5" fill="#000" opacity="0.1" />
          <ellipse cx="60" cy="76" rx="38" ry="7.5" fill="#ffffff" stroke="#d6d3d1" strokeWidth="1.2" />
          <path d="M35 72 L43 32 C45 27, 75 27, 77 32 L85 72 Z" fill="#fffdf7" stroke="#f3e8d2" strokeWidth="1" />
          <path d="M43 32 C45 27, 75 27, 77 32 L79 41 C72 44, 66 37, 61 44 C56 38, 49 44, 41 40 Z" fill="#e11d48" />
          <circle cx="57" cy="25" r="3.5" fill="#be123c" />
          <circle cx="65" cy="26" r="3" fill="#e11d48" />
        </svg>
      );

    case 'pancake':
      return (
        <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
          <ellipse cx="60" cy="79" rx="42" ry="8.5" fill="#000" opacity="0.1" />
          <ellipse cx="60" cy="75" rx="40" ry="7.5" fill="#ffffff" stroke="#d6d3d1" strokeWidth="1.2" />
          <ellipse cx="60" cy="65" rx="30" ry="8" fill="#d97706" />
          <ellipse cx="60" cy="56" rx="29" ry="8" fill="#f59e0b" />
          <ellipse cx="60" cy="47" rx="28" ry="8" fill="#fbbf24" />
          {/* Maple syrup + butter pat */}
          <path d="M42 45 C48 41, 72 41, 78 45 L75 56 C71 58, 70 49, 64 53 C58 57, 54 48, 46 53 Z" fill="#92400e" opacity="0.85" />
          <rect x="53" y="38" width="14" height="7" rx="2" fill="#fef08a" />
        </svg>
      );

    case 'bruschetta':
      return (
        <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
          <ellipse cx="60" cy="79" rx="44" ry="8" fill="#000" opacity="0.1" />
          <ellipse cx="60" cy="76" rx="42" ry="7.5" fill="#ffffff" stroke="#d6d3d1" strokeWidth="1.2" />
          <g transform="rotate(-10 46 54)">
            <rect x="22" y="45" width="46" height="20" rx="6" fill="#d97706" stroke="#92400e" strokeWidth="1.2" />
            <circle cx="36" cy="47" r="4" fill="#dc2626" />
            <circle cx="46" cy="45" r="4.2" fill="#ef4444" />
            <circle cx="55" cy="48" r="3.8" fill="#dc2626" />
            <ellipse cx="46" cy="41" rx="4" ry="2.2" fill="#16a34a" />
          </g>
          <g transform="rotate(8 76 56)">
            <rect x="52" y="47" width="46" height="20" rx="6" fill="#b45309" stroke="#78350f" strokeWidth="1.2" />
            <circle cx="67" cy="48" r="4" fill="#ef4444" />
            <circle cx="77" cy="47" r="4" fill="#dc2626" />
            <circle cx="86" cy="49" r="3.8" fill="#ef4444" />
            <ellipse cx="77" cy="43" rx="4" ry="2.2" fill="#15803d" />
          </g>
        </svg>
      );

    case 'meat_dish':
      return (
        <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
          <ellipse cx="60" cy="79" rx="43" ry="8.5" fill="#000" opacity="0.1" />
          <ellipse cx="60" cy="54" rx="44" ry="22" fill="#ffffff" stroke="#d4d4d8" strokeWidth="1.4" />
          <ellipse cx="60" cy="54" rx="34" ry="16" fill="#f5f5f4" />
          {/* Seared steak / roast */}
          <path d="M32 52 C32 39, 86 38, 86 52 C86 64, 34 65, 32 52 Z" fill="#9a3412" />
          <path d="M36 51 C38 42, 80 41, 81 51 C76 58, 42 58, 36 51 Z" fill="#c2410c" />
          <path d="M46 44 L42 56 M58 43 L54 57 M70 44 L66 56" stroke="#7c2d12" strokeWidth="2.2" strokeLinecap="round" />
          {/* Rosemary + lemon */}
          <path d="M36 42 L50 35" stroke="#15803d" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="80" cy="58" r="6" fill="#facc15" />
        </svg>
      );

    case 'fish_dish':
      return (
        <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
          <ellipse cx="60" cy="79" rx="43" ry="8.5" fill="#000" opacity="0.1" />
          <ellipse cx="60" cy="54" rx="44" ry="22" fill="#ffffff" stroke="#d4d4d8" strokeWidth="1.4" />
          {/* Salmon / fish fillet */}
          <path d="M30 56 C35 39, 85 38, 90 54 C84 65, 36 65, 30 56 Z" fill="#fb7185" stroke="#e11d48" strokeWidth="1.2" />
          <path d="M40 46 Q48 52 44 60 M55 44 Q63 52 58 60 M70 45 Q77 52 72 59" stroke="#ffe4e6" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          {/* Lemon slices + herbs */}
          <circle cx="38" cy="40" r="6.5" fill="#fde047" stroke="#eab308" strokeWidth="1" />
          <path d="M74 41 C77 35, 84 36, 82 42 Z" fill="#16a34a" />
          <circle cx="81" cy="59" r="3.5" fill="#ef4444" />
        </svg>
      );

    case 'grilled_veg':
      return (
        <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
          <ellipse cx="60" cy="79" rx="43" ry="8.5" fill="#000" opacity="0.1" />
          <ellipse cx="60" cy="54" rx="44" ry="22" fill="#ffffff" stroke="#d4d4d8" strokeWidth="1.4" />
          {/* Colorful veggies */}
          <ellipse cx="44" cy="52" rx="12" ry="7" transform="rotate(-15 44 52)" fill="#4ade80" stroke="#15803d" strokeWidth="1.2" />
          <ellipse cx="68" cy="46" rx="11" ry="6.5" transform="rotate(18 68 46)" fill="#fbbf24" stroke="#d97706" strokeWidth="1.2" />
          <ellipse cx="62" cy="60" rx="12" ry="7" fill="#a855f7" stroke="#6b21a8" strokeWidth="1.2" />
          <circle cx="48" cy="42" r="5" fill="#ef4444" />
          <circle cx="77" cy="58" r="4.5" fill="#f97316" />
          <path d="M52 50 L62 44" stroke="#166534" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
  }
};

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
    if (isRecipeIngredientHeader(ing)) continue;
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
  const dishMatch = useMemo(
    () => resolveDishIllustration(title, category, ingredients),
    [title, category, ingredients]
  );

  const tokens = useMemo(
    () => (dishMatch ? [] : resolveDishArtTokens(title, ingredients)),
    [dishMatch, title, ingredients]
  );

  const backdrop = CATEGORY_BACKDROP[category] || CATEGORY_BACKDROP.Altro;

  if (compact) {
    return (
      <div className={`w-full h-full flex items-center justify-center ${backdrop}`}>
        {dishMatch ? (
          <DishIllustrationSvg match={dishMatch} className="w-7 h-7 drop-shadow-xs" />
        ) : tokens.length > 0 ? (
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
      {dishMatch ? (
        <div className="relative z-10 w-28 h-24 sm:w-32 sm:h-24 flex items-center justify-center">
          <DishIllustrationSvg match={dishMatch} className="w-full h-full drop-shadow-sm" />
        </div>
      ) : tokens.length > 0 ? (
        <div className="relative z-10 flex items-center justify-center gap-1.5 sm:gap-2">
          {tokens.map((token, idx) => (
            <div
              key={`${token}-${idx}`}
              className={`rounded-2xl bg-white/92 dark:bg-slate-900/85 border border-stone-200/80 dark:border-white/[0.1] shadow-sm flex items-center justify-center ${
                tokens.length === 1
                  ? 'w-16 h-16'
                  : idx === 0
                    ? 'w-12 h-12 sm:w-14 sm:h-14'
                    : 'w-10 h-10 sm:w-11 sm:h-11 opacity-95'
              }`}
            >
              <GroceryProductArt
                name={token}
                className={
                  tokens.length === 1
                    ? 'w-11 h-11'
                    : idx === 0
                      ? 'w-9 h-9 sm:w-10 sm:h-10'
                      : 'w-7 h-7 sm:w-8 sm:h-8'
                }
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
