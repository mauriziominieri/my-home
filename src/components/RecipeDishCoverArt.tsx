import React, { useMemo } from 'react';
import { RecipeCategory } from '../types/home';

export type RecipeCoverSize = 'xs' | 'sm' | 'md' | 'lg';

interface RecipeDishCoverArtProps {
  title: string;
  category: RecipeCategory;
  ingredients?: string[];
  compact?: boolean;
  size?: RecipeCoverSize;
}

export const RECIPE_CATEGORY_BACKDROP: Record<RecipeCategory, string> = {
  Primi:
    'bg-gradient-to-br from-amber-50 via-orange-50/85 to-amber-100/80 dark:from-amber-950/55 dark:via-orange-950/35 dark:to-stone-900',
  Secondi:
    'bg-gradient-to-br from-rose-50/90 via-amber-50/70 to-orange-100/75 dark:from-rose-950/45 dark:via-stone-900 dark:to-amber-950/45',
  Contorni:
    'bg-gradient-to-br from-emerald-50 via-lime-50/75 to-teal-100/70 dark:from-emerald-950/50 dark:via-stone-900 dark:to-teal-950/45',
  Dolci:
    'bg-gradient-to-br from-pink-50/85 via-rose-50/70 to-amber-100/75 dark:from-rose-950/45 dark:via-stone-900 dark:to-amber-950/40',
};

export const RECIPE_CATEGORY_INITIALS_INK: Record<RecipeCategory, string> = {
  Primi: 'text-amber-800/80 dark:text-amber-200/85',
  Secondi: 'text-rose-800/80 dark:text-rose-200/85',
  Contorni: 'text-emerald-800/80 dark:text-emerald-200/85',
  Dolci: 'text-pink-800/80 dark:text-rose-200/85',
};

const INITIALS_STOPWORDS = new Set([
  'a',
  'ad',
  'ai',
  'al',
  'all',
  'alla',
  'alle',
  'agli',
  'allo',
  'con',
  'col',
  'coi',
  'da',
  'dai',
  'dal',
  'dall',
  'dalla',
  'dalle',
  'dagli',
  'dallo',
  'de',
  'dei',
  'del',
  'dell',
  'della',
  'delle',
  'degli',
  'dello',
  'di',
  'e',
  'ed',
  'fra',
  'il',
  'lo',
  'la',
  'l',
  'i',
  'gli',
  'le',
  'in',
  'nei',
  'nel',
  'nell',
  'nella',
  'nelle',
  'negli',
  'nello',
  'o',
  'od',
  'per',
  'su',
  'sui',
  'sul',
  'sull',
  'sulla',
  'sulle',
  'sugli',
  'sullo',
  'tra',
  'un',
  'uno',
  'una',
]);

export function getRecipeInitials(title: string): string {
  const cleaned = (title || '')
    .replace(/['’`]/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim();
  if (!cleaned) return '';

  const allWords = cleaned.split(/\s+/).filter(Boolean);
  if (allWords.length === 0) return '';

  const meaningful = allWords.filter((w) => !INITIALS_STOPWORDS.has(w.toLowerCase()));
  const picked = meaningful.length > 0 ? meaningful : allWords;

  if (picked.length === 1) {
    return Array.from(picked[0])[0]?.toLocaleUpperCase('it-IT') || '';
  }

  const firstChar = Array.from(picked[0])[0] || '';
  const secondChar = Array.from(picked[1])[0] || '';
  return `${firstChar}${secondChar}`.toLocaleUpperCase('it-IT');
}

const SIZE_TEXT_CLASS: Record<RecipeCoverSize, string> = {
  xs: 'text-[13px] font-bold tracking-tight',
  sm: 'text-xl sm:text-2xl font-extrabold tracking-tight',
  md: 'text-3xl sm:text-4xl font-extrabold tracking-tight',
  lg: 'text-5xl font-extrabold tracking-tight',
};

export const RecipeDishCoverArt = React.memo(function RecipeDishCoverArt({
  title,
  category,
  compact = false,
  size,
}: RecipeDishCoverArtProps) {
  const initials = useMemo(() => getRecipeInitials(title), [title]);
  const backdrop = RECIPE_CATEGORY_BACKDROP[category] || RECIPE_CATEGORY_BACKDROP.Primi;
  const ink = RECIPE_CATEGORY_INITIALS_INK[category] || RECIPE_CATEGORY_INITIALS_INK.Primi;
  const resolvedSize: RecipeCoverSize = size ?? (compact ? 'xs' : 'md');

  return (
    <div
      className={`relative w-full h-full overflow-hidden flex items-center justify-center select-none ${backdrop}`}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(255,255,255,0.55),transparent_72%)] dark:bg-[radial-gradient(circle_at_50%_40%,rgba(255,255,255,0.05),transparent_72%)] pointer-events-none"
      />
      {initials && (
        <span
          aria-hidden="true"
          className={`relative z-10 leading-none ${SIZE_TEXT_CLASS[resolvedSize]} ${ink}`}
        >
          {initials}
        </span>
      )}
    </div>
  );
});
