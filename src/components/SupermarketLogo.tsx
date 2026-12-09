import React, { useId } from 'react';
import { Store } from 'lucide-react';
import { SupermarketId } from '../types/home';

export type CustomStoreBrand = 'action' | 'ikea' | 'melarossa';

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
      'bg-indigo-50/90 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-200/90 dark:border-indigo-500/35',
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
      'bg-fuchsia-50/90 dark:bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-200/90 dark:border-fuchsia-500/35',
    badgeClass:
      'bg-fuchsia-50 dark:bg-fuchsia-500/20 text-fuchsia-700 dark:text-fuchsia-200 border-fuchsia-200 dark:border-fuchsia-500/35',
    cornerHighlightedClass:
      'bg-fuchsia-500/15 dark:bg-fuchsia-400/20 text-fuchsia-800 dark:text-fuchsia-200 border-fuchsia-400/35 dark:border-fuchsia-400/30',
    cornerMutedClass:
      'bg-fuchsia-50/75 dark:bg-spesa-subtle/75 text-fuchsia-700/90 dark:text-fuchsia-200/85 border-fuchsia-200/80 dark:border-spesa-border-strong/80',
  },
  {
    // 2: Red (Mela Rossa)
    pillClass:
      'bg-red-50/90 dark:bg-red-500/15 text-red-700 dark:text-red-300 border-red-200/90 dark:border-red-500/35',
    badgeClass:
      'bg-red-50 dark:bg-red-500/20 text-red-700 dark:text-red-200 border-red-200 dark:border-red-500/35',
    cornerHighlightedClass:
      'bg-red-500/15 dark:bg-red-400/20 text-red-800 dark:text-red-200 border-red-400/35 dark:border-red-400/30',
    cornerMutedClass:
      'bg-red-50/75 dark:bg-spesa-subtle/75 text-red-700/90 dark:text-red-200/85 border-red-200/80 dark:border-spesa-border-strong/80',
  },
  {
    // 3: Teal (others)
    pillClass:
      'bg-teal-50/90 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-200/90 dark:border-teal-500/35',
    badgeClass:
      'bg-teal-50 dark:bg-teal-500/20 text-teal-700 dark:text-teal-200 border-teal-200 dark:border-teal-500/35',
    cornerHighlightedClass:
      'bg-teal-500/15 dark:bg-teal-400/20 text-teal-800 dark:text-teal-200 border-teal-400/35 dark:border-teal-400/30',
    cornerMutedClass:
      'bg-teal-50/75 dark:bg-spesa-subtle/75 text-teal-700/90 dark:text-teal-200/85 border-teal-200/80 dark:border-spesa-border-strong/80',
  },
  {
    // 4: Violet
    pillClass:
      'bg-violet-50/90 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-200/90 dark:border-violet-500/35',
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
      'bg-cyan-50/90 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-200/90 dark:border-cyan-500/35',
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
      'bg-pink-50/90 dark:bg-pink-500/15 text-pink-700 dark:text-pink-300 border-pink-200/90 dark:border-pink-500/35',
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
  if (normalized === 'mela rossa' || normalized.startsWith('mela rossa ')) {
    return 'melarossa';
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
          rx="8.5"
          fill="#FFFFFF"
          stroke="#E2E8F0"
          strokeWidth="1"
        />
        {/* 3 ascending light-blue slanted stripes (Action ///) */}
        <path d="M5.4 28.5L9.8 11.5H10.7L6.3 28.5H5.4Z" fill="#5BB2E6" />
        <path d="M8.5 28.5L12.9 11.5H14.6L10.2 28.5H8.5Z" fill="#5BB2E6" />
        <path d="M12.3 28.5L16.7 11.5H19.4L15.0 28.5H12.3Z" fill="#5BB2E6" />
        {/* Bold slanted dark-navy Action A */}
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M17.2 28.5L21.0 13.7C21.4 12.2 22.3 11.5 23.8 11.5H31.5C33.1 11.5 34.0 12.4 33.7 14.0L31.2 28.5H26.9L27.7 23.0H23.0L21.5 28.5H17.2ZM25.3 14.9C24.7 14.9 24.4 15.2 24.2 15.9L23.4 19.7H28.3L29.0 15.8C29.1 15.2 28.8 14.9 28.1 14.9H25.3Z"
          fill="#00127B"
        />
      </svg>
    );
  }

  if (brand === 'ikea') {
    return (
      <svg
        viewBox="0 0 48 32"
        className={`${ikeaClassName ?? className} rounded-[3px] bg-[#0058A3] shrink-0 select-none`}
        aria-hidden="true"
      >
        <rect x="0" y="0" width="48" height="32" rx="3.5" fill="#0058A3" />
        <ellipse cx="24" cy="16" rx="22.4" ry="13.8" fill="#FFDB00" />
        {/* Bold flared IKEA vector letters */}
        <path
          d="M4.6 10.2H9.8L9.5 11.1V20.9L9.8 21.8H4.6L4.9 20.9V11.1L4.6 10.2Z"
          fill="#0058A3"
        />
        <path
          d="M11.3 10.2H16.2L15.9 11.1V15.3L19.6 10.2H24.4L23.6 11.0L20.1 15.6L24.5 21.1L25.1 21.8H19.4L19.0 20.9L15.9 16.5V20.9L16.2 21.8H11.3L11.6 20.9V11.1L11.3 10.2Z"
          fill="#0058A3"
        />
        <path
          d="M25.5 10.2H33.6V13.4L32.8 13.1H30.0V14.8H32.6V17.2H30.0V18.9H32.8L33.6 18.6V21.8H25.5L25.8 20.9V11.1L25.5 10.2Z"
          fill="#0058A3"
        />
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M36.8 10.2H42.1L45.4 20.9L45.8 21.8H40.6L40.4 20.9L39.9 19.6H37.3L36.8 20.9L36.6 21.8H34.0L34.4 20.9L36.8 10.2ZM38.7 13.6L37.8 17.0H39.5L38.7 13.6Z"
          fill="#0058A3"
        />
      </svg>
    );
  }

  if (brand === 'melarossa') {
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
          rx="8.5"
          fill="#FFF5F5"
          stroke="#FECACA"
          strokeWidth="1"
        />
        {/* Stem */}
        <path
          d="M20.2 12.2C20.2 9.4 21.3 7.6 22.8 6.8"
          stroke="#78350F"
          strokeWidth="2.1"
          strokeLinecap="round"
          fill="none"
        />
        {/* Leaf */}
        <path
          d="M20.5 10.6C21.8 7.6 25.4 6.5 28.4 7.7C27.2 10.7 23.7 11.9 20.5 10.6Z"
          fill="#16A34A"
        />
        {/* Glossy red apple body */}
        <path
          d="M20 13.6C17.4 11.4 12.2 11.6 9.8 15.8C7.6 19.8 9.2 27.6 13.5 31.8C15.5 33.7 17.8 33.6 20 32.3C22.2 33.6 24.5 33.7 26.5 31.8C30.8 27.6 32.4 19.8 30.2 15.8C27.8 11.6 22.6 11.4 20 13.6Z"
          fill="#DC2626"
        />
        {/* Subtle left highlight */}
        <path
          d="M13.3 16.5C11.9 18.2 11.8 21.3 12.6 23.7"
          stroke="#FCA5A5"
          strokeWidth="1.9"
          strokeLinecap="round"
          fill="none"
          opacity="0.75"
        />
      </svg>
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
        viewBox="0 0 40 36"
        className={`${className} shrink-0 select-none`}
        aria-hidden="true"
      >
        <rect
          x="1"
          y="1"
          width="38"
          height="34"
          rx="5.5"
          fill="#FFF200"
          stroke="#0A3B91"
          strokeWidth="1.2"
        />
        {/* Top row: i N ' s */}
        <rect x="4.5" y="4.8" width="3.8" height="3.2" fill="#ED1C24" />
        <rect x="4.5" y="8.8" width="3.8" height="10.8" fill="#0A3B91" />
        <path
          d="M9.0 19.6L11.2 5.4H14.8L18.4 13.8L19.7 5.4H23.1L20.9 19.6H17.3L13.7 11.2L12.4 19.6H9.0Z"
          fill="#0A3B91"
        />
        <path
          d="M25.6 5.4C26.9 5.4 27.9 6.3 27.9 7.8C27.9 9.5 26.7 10.7 24.8 11.0C25.6 10.2 25.9 9.4 25.7 8.7C24.6 8.5 23.9 7.9 23.9 6.9C23.9 6.0 24.7 5.4 25.6 5.4Z"
          fill="#ED1C24"
        />
        <path
          d="M35.1 9.6L33.8 11.8C32.9 11.1 32.0 10.7 31.1 10.7C30.4 10.7 30.0 11.0 30.0 11.5C30.0 12.1 30.7 12.4 32.3 12.9C34.5 13.6 35.8 14.6 35.8 16.5C35.8 18.8 33.8 20.1 30.7 20.1C28.8 20.1 27.2 19.5 26.2 18.5L27.7 16.4C28.6 17.1 29.7 17.6 30.8 17.6C31.7 17.6 32.3 17.2 32.3 16.6C32.3 16.0 31.7 15.6 30.1 15.1C27.9 14.4 26.6 13.4 26.6 11.5C26.6 9.3 28.5 8.1 31.3 8.1C33.0 8.1 34.3 8.7 35.1 9.6Z"
          fill="#0A3B91"
        />
        {/* Red horizontal separator */}
        <rect x="4.5" y="21.9" width="31.0" height="1.15" fill="#ED1C24" />
        {/* Bottom wordmark: mercato */}
        <text
          x="20"
          y="30.6"
          textAnchor="middle"
          fill="#0A3B91"
          fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
          fontWeight="700"
          fontSize="8.8"
          letterSpacing="-0.2"
        >
          mercato
        </text>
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

  // Conad yellow & orange 6-petal Margherita SVG
  return (
    <svg
      viewBox="0 0 40 40"
      className={`${className} shrink-0 select-none`}
      aria-hidden="true"
    >
      {/* Orange outer flower contour */}
      <g fill="#F47920">
        <circle cx="20" cy="10.4" r="9.0" />
        <circle cx="28.31" cy="15.2" r="9.0" />
        <circle cx="28.31" cy="24.8" r="9.0" />
        <circle cx="20" cy="29.6" r="9.0" />
        <circle cx="11.69" cy="24.8" r="9.0" />
        <circle cx="11.69" cy="15.2" r="9.0" />
        <circle cx="20" cy="20" r="10.5" />
      </g>
      {/* Bright yellow inner flower petals */}
      <g fill="#FFF200">
        <circle cx="20" cy="10.4" r="7.2" />
        <circle cx="28.31" cy="15.2" r="7.2" />
        <circle cx="28.31" cy="24.8" r="7.2" />
        <circle cx="20" cy="29.6" r="7.2" />
        <circle cx="11.69" cy="24.8" r="7.2" />
        <circle cx="11.69" cy="15.2" r="7.2" />
        <circle cx="20" cy="20" r="8.8" />
      </g>
      {/* Crisp inward orange petal clefts */}
      <g stroke="#F47920" strokeLinecap="round" strokeWidth="1.15">
        <line x1="25.9" y1="9.8" x2="24.4" y2="12.4" />
        <line x1="31.8" y1="20" x2="28.8" y2="20" />
        <line x1="25.9" y1="30.2" x2="24.4" y2="27.6" />
        <line x1="14.1" y1="30.2" x2="15.6" y2="27.6" />
        <line x1="8.2" y1="20" x2="11.2" y2="20" />
        <line x1="14.1" y1="9.8" x2="15.6" y2="12.4" />
      </g>
      {/* Solid orange center */}
      <circle cx="20" cy="20" r="6.4" fill="#F47920" />
    </svg>
  );
}
