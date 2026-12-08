import React, { useId } from 'react';
import { Store } from 'lucide-react';
import { SupermarketId } from '../types/home';

const ASSET_BASE = import.meta.env.BASE_URL || '/';
const CONAD_LOGO_SRC = `${ASSET_BASE}assets/aistudio/image_726e4b23.png`;
const ACTION_LOGO_SRC = `${ASSET_BASE}assets/aistudio/image_e7fb4e5b.png`;
const IKEA_LOGO_SRC = `${ASSET_BASE}assets/aistudio/image_8d99c5f2.png`;

export type CustomStoreBrand = 'action' | 'ikea';

export interface CustomStoreTone {
  pillClass: string;
  badgeClass: string;
  cornerHighlightedClass: string;
  cornerMutedClass: string;
}

const CUSTOM_STORE_TONES: CustomStoreTone[] = [
  {
    // 0: Indigo (Action)
    pillClass:
      'bg-indigo-100/80 dark:bg-indigo-500/15 text-indigo-800 dark:text-indigo-200 border-indigo-300/70 dark:border-indigo-500/35',
    badgeClass:
      'bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-200 border-indigo-200 dark:border-indigo-500/35',
    cornerHighlightedClass:
      'bg-indigo-500/15 dark:bg-indigo-400/20 text-indigo-800 dark:text-indigo-200 border-indigo-400/35 dark:border-indigo-400/30',
    cornerMutedClass:
      'bg-indigo-50/75 dark:bg-spesa-subtle/75 text-indigo-700/90 dark:text-indigo-200/85 border-indigo-200/80 dark:border-spesa-border-strong/80',
  },
  {
    // 1: Fuchsia (IKEA)
    pillClass:
      'bg-fuchsia-100/80 dark:bg-fuchsia-500/15 text-fuchsia-800 dark:text-fuchsia-200 border-fuchsia-300/70 dark:border-fuchsia-500/35',
    badgeClass:
      'bg-fuchsia-50 dark:bg-fuchsia-500/20 text-fuchsia-700 dark:text-fuchsia-200 border-fuchsia-200 dark:border-fuchsia-500/35',
    cornerHighlightedClass:
      'bg-fuchsia-500/15 dark:bg-fuchsia-400/20 text-fuchsia-800 dark:text-fuchsia-200 border-fuchsia-400/35 dark:border-fuchsia-400/30',
    cornerMutedClass:
      'bg-fuchsia-50/75 dark:bg-spesa-subtle/75 text-fuchsia-700/90 dark:text-fuchsia-200/85 border-fuchsia-200/80 dark:border-spesa-border-strong/80',
  },
  {
    // 2: Teal (Mela Rossa / others)
    pillClass:
      'bg-teal-100/80 dark:bg-teal-500/15 text-teal-800 dark:text-teal-200 border-teal-300/70 dark:border-teal-500/35',
    badgeClass:
      'bg-teal-50 dark:bg-teal-500/20 text-teal-700 dark:text-teal-200 border-teal-200 dark:border-teal-500/35',
    cornerHighlightedClass:
      'bg-teal-500/15 dark:bg-teal-400/20 text-teal-800 dark:text-teal-200 border-teal-400/35 dark:border-teal-400/30',
    cornerMutedClass:
      'bg-teal-50/75 dark:bg-spesa-subtle/75 text-teal-700/90 dark:text-teal-200/85 border-teal-200/80 dark:border-spesa-border-strong/80',
  },
  {
    // 3: Orange
    pillClass:
      'bg-orange-100/80 dark:bg-orange-500/15 text-orange-800 dark:text-orange-200 border-orange-300/70 dark:border-orange-500/35',
    badgeClass:
      'bg-orange-50 dark:bg-orange-500/20 text-orange-700 dark:text-orange-200 border-orange-200 dark:border-orange-500/35',
    cornerHighlightedClass:
      'bg-orange-500/15 dark:bg-orange-400/20 text-orange-800 dark:text-orange-200 border-orange-400/35 dark:border-orange-400/30',
    cornerMutedClass:
      'bg-orange-50/75 dark:bg-spesa-subtle/75 text-orange-700/90 dark:text-orange-200/85 border-orange-200/80 dark:border-spesa-border-strong/80',
  },
  {
    // 4: Violet
    pillClass:
      'bg-violet-100/80 dark:bg-violet-500/15 text-violet-800 dark:text-violet-200 border-violet-300/70 dark:border-violet-500/35',
    badgeClass:
      'bg-violet-50 dark:bg-violet-500/20 text-violet-700 dark:text-violet-200 border-violet-200 dark:border-violet-500/35',
    cornerHighlightedClass:
      'bg-violet-500/15 dark:bg-violet-400/20 text-violet-800 dark:text-violet-200 border-violet-400/35 dark:border-violet-400/30',
    cornerMutedClass:
      'bg-violet-50/75 dark:bg-spesa-subtle/75 text-violet-700/90 dark:text-violet-200/85 border-violet-200/80 dark:border-spesa-border-strong/80',
  },
  {
    // 5: Cyan
    pillClass:
      'bg-cyan-100/80 dark:bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border-cyan-300/70 dark:border-cyan-500/35',
    badgeClass:
      'bg-cyan-50 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-200 border-cyan-200 dark:border-cyan-500/35',
    cornerHighlightedClass:
      'bg-cyan-500/15 dark:bg-cyan-400/20 text-cyan-800 dark:text-cyan-200 border-cyan-400/35 dark:border-cyan-400/30',
    cornerMutedClass:
      'bg-cyan-50/75 dark:bg-spesa-subtle/75 text-cyan-700/90 dark:text-cyan-200/85 border-cyan-200/80 dark:border-spesa-border-strong/80',
  },
  {
    // 6: Pink
    pillClass:
      'bg-pink-100/80 dark:bg-pink-500/15 text-pink-800 dark:text-pink-200 border-pink-300/70 dark:border-pink-500/35',
    badgeClass:
      'bg-pink-50 dark:bg-pink-500/20 text-pink-700 dark:text-pink-200 border-pink-200 dark:border-pink-500/35',
    cornerHighlightedClass:
      'bg-pink-500/15 dark:bg-pink-400/20 text-pink-800 dark:text-pink-200 border-pink-400/35 dark:border-pink-400/30',
    cornerMutedClass:
      'bg-pink-50/75 dark:bg-spesa-subtle/75 text-pink-700/90 dark:text-pink-200/85 border-pink-200/80 dark:border-spesa-border-strong/80',
  },
];

function getPreferredToneIndex(placeName?: string | null): number {
  const normalized = (placeName ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!normalized) return 0;
  if (normalized === 'action' || normalized.startsWith('action ')) return 0;
  if (normalized === 'ikea' || normalized.startsWith('ikea ')) return 1;
  if (normalized === 'mela rossa' || normalized.startsWith('mela rossa ')) return 2;
  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
  }
  return (hash % (CUSTOM_STORE_TONES.length - 2)) + 2;
}

export function getCustomStoreTone(placeName?: string | null): CustomStoreTone {
  return CUSTOM_STORE_TONES[getPreferredToneIndex(placeName)];
}

export function buildCustomStoreToneMap(placeNames: string[]): Record<string, CustomStoreTone> {
  const map: Record<string, CustomStoreTone> = {};
  const used = new Set<number>();
  for (const raw of placeNames) {
    const key = raw.trim().toLowerCase();
    if (!key || map[key]) continue;
    let idx = getPreferredToneIndex(raw);
    if (used.size < CUSTOM_STORE_TONES.length) {
      let attempts = 0;
      while (used.has(idx) && attempts < CUSTOM_STORE_TONES.length) {
        idx = (idx + 1) % CUSTOM_STORE_TONES.length;
        attempts += 1;
      }
      used.add(idx);
    }
    map[key] = CUSTOM_STORE_TONES[idx];
  }
  return map;
}

export function resolveCustomStoreBrand(placeName?: string | null): CustomStoreBrand | null {
  if (!placeName) return null;
  const normalized = placeName.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!normalized) return null;
  if (normalized === 'action' || normalized.startsWith('action ')) {
    return 'action';
  }
  if (normalized === 'ikea' || normalized.startsWith('ikea ')) {
    return 'ikea';
  }
  return null;
}

interface CustomStoreLogoProps {
  place?: string | null;
  className?: string;
  ikeaClassName?: string;
  fallback?: React.ReactNode;
}

export function CustomStoreLogo({
  place,
  className = 'w-4 h-4',
  ikeaClassName,
  fallback,
}: CustomStoreLogoProps) {
  const brand = resolveCustomStoreBrand(place);

  if (brand === 'action') {
    return (
      <img
        src={ACTION_LOGO_SRC}
        alt=""
        aria-hidden="true"
        draggable={false}
        className={`${className} rounded-[4px] object-contain shrink-0 select-none bg-white ring-1 ring-slate-200/80 dark:ring-white/15`}
      />
    );
  }

  if (brand === 'ikea') {
    return (
      <span
        aria-hidden="true"
        className={`${ikeaClassName ?? className} rounded-[3px] bg-[#0058A3] overflow-hidden inline-flex items-center justify-center shrink-0 select-none`}
      >
        <img
          src={IKEA_LOGO_SRC}
          alt=""
          draggable={false}
          className="w-full h-full object-contain"
        />
      </span>
    );
  }

  if (fallback !== undefined) {
    return <>{fallback}</>;
  }

  return <Store className={`${className} shrink-0`} aria-hidden="true" />;
}

interface SupermarketLogoProps {
  store: SupermarketId;
  className?: string;
}

export function SupermarketLogo({ store, className = 'w-6 h-6' }: SupermarketLogoProps) {
  const uid = useId();
  const mdClipId = `mdClip-${uid}`;

  if (store === 'ins') {
    return (
      <svg
        viewBox="0 0 40 40"
        className={`${className} shrink-0 select-none`}
        aria-hidden="true"
      >
        <rect
          x="1.2"
          y="1.2"
          width="37.6"
          height="37.6"
          rx="7.5"
          fill="#FFEA00"
          stroke="#003B95"
          strokeWidth="1.25"
        />
        {/* Real iN's mark (senza scritta "mercato") */}
        <rect x="4.5" y="10.0" width="3.7" height="3.7" fill="#ED1C24" />
        <rect x="4.5" y="15.0" width="3.7" height="14.5" fill="#003B95" />
        <path
          d="M9.4 29.5V11.0H13.8L18.4 22.1V11.0H22.0V29.5H17.6L13.0 18.4V29.5H9.4Z"
          fill="#003B95"
        />
        <path
          d="M24.6 11.0C26.2 11.0 27.3 12.2 27.3 13.9C27.3 15.8 25.9 17.3 23.6 17.7C24.5 16.7 24.9 15.8 24.7 15.0C23.4 14.8 22.6 14.0 22.6 12.9C22.6 11.8 23.5 11.0 24.6 11.0Z"
          fill="#ED1C24"
        />
        <path
          d="M34.9 16.9L33.2 19.3C32.3 18.5 31.3 18.1 30.3 18.1C29.4 18.1 28.8 18.5 28.8 19.1C28.8 19.8 29.7 20.2 31.4 20.7C33.9 21.5 35.6 22.7 35.6 25.2C35.6 28.0 33.4 29.8 29.8 29.8C27.6 29.8 25.8 29.1 24.5 27.9L26.3 25.3C27.4 26.2 28.6 26.7 29.8 26.7C30.9 26.7 31.6 26.2 31.6 25.5C31.6 24.7 30.8 24.3 29.0 23.7C26.5 22.9 25.0 21.7 25.0 19.4C25.0 16.7 27.2 15.0 30.3 15.0C32.2 15.0 33.8 15.7 34.9 16.9Z"
          fill="#003B95"
        />
      </svg>
    );
  }

  if (store === 'md') {
    return (
      <svg
        viewBox="0 0 40 40"
        className={`${className} shrink-0 select-none`}
        aria-hidden="true"
      >
        <defs>
          <clipPath id={mdClipId}>
            <rect x="2" y="2" width="36" height="36" rx="8.5" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${mdClipId})`}>
          {/* Blue side columns & base */}
          <rect x="2" y="2" width="36" height="36" fill="#0058A3" />
          {/* Bright yellow center field */}
          <rect x="6.4" y="2" width="27.2" height="36" fill="#FCEA10" />
          {/* Top 4 blue awning tabs */}
          <rect x="8.0" y="0.6" width="4.8" height="5.2" rx="1.4" fill="#0058A3" />
          <rect x="14.4" y="0.6" width="4.8" height="5.2" rx="1.4" fill="#0058A3" />
          <rect x="20.8" y="0.6" width="4.8" height="5.2" rx="1.4" fill="#0058A3" />
          <rect x="27.2" y="0.6" width="4.8" height="5.2" rx="1.4" fill="#0058A3" />
          {/* Bottom 4 blue awning tabs */}
          <rect x="8.0" y="34.2" width="4.8" height="5.2" rx="1.4" fill="#0058A3" />
          <rect x="14.4" y="34.2" width="4.8" height="5.2" rx="1.4" fill="#0058A3" />
          <rect x="20.8" y="34.2" width="4.8" height="5.2" rx="1.4" fill="#0058A3" />
          <rect x="27.2" y="34.2" width="4.8" height="5.2" rx="1.4" fill="#0058A3" />
          {/* Bold red slab-serif M */}
          <path
            d="M8.8 13.3H12.2L14.2 18.6L16.2 13.3H19.6V14.3L18.9 14.4V23L19.6 23.1V24.1H16V23.1L16.7 23V17.4L14.5 22.8H13.9L11.7 17.4V23L12.4 23.1V24.1H8.8V23.1L9.5 23V14.4L8.8 14.3V13.3Z"
            fill="#E30613"
            stroke="#E30613"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          {/* Bold red slab-serif D */}
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M20.7 13.3H26.2C29.7 13.3 31.3 15.5 31.3 18.7C31.3 21.9 29.7 24.1 26.2 24.1H20.7V23.1L21.5 23V14.4L20.7 14.3V13.3ZM24.3 15.2V22.2H25.8C27.6 22.2 28.4 20.9 28.4 18.7C28.4 16.5 27.6 15.2 25.8 15.2H24.3Z"
            fill="#E30613"
            stroke="#E30613"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          {/* Italian tricolor brush swoosh */}
          <path d="M12.2 28.1Q20 26.9 27.8 28.0" stroke="#009246" strokeWidth="1.05" strokeLinecap="round" fill="none" />
          <path d="M12.2 29.0Q20 27.8 27.8 28.9" stroke="#FFFFFF" strokeWidth="1.05" strokeLinecap="round" fill="none" />
          <path d="M12.2 29.9Q20 28.7 27.8 29.8" stroke="#E30613" strokeWidth="1.05" strokeLinecap="round" fill="none" />
        </g>
      </svg>
    );
  }

  // Real Conad Margherita logo
  return (
    <img
      src={CONAD_LOGO_SRC}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`${className} object-contain shrink-0 select-none`}
    />
  );
}
