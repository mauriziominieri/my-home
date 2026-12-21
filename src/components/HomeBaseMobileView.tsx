import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronRight,
  Compass,
  Layers,
  LayoutGrid,
  List,
  Search,
  Settings,
  X,
} from 'lucide-react';
import { NavSection } from '../types/home';
import {
  DefaultStartSection,
  getAppSettings,
  subscribeAppSettings,
  updateAppSettings,
} from '../utils/appSettings';
import { triggerHaptic } from '../utils/haptics';
import { scheduleResetLockedMobileViewportScroll } from '../utils/mobileKeyboardScroll';
import { SwipeableSheet } from './SwipeableSheet';

type MobileHomeLayoutMode = 'grid' | 'list';
type MobileHomeSortMode = 'alpha_asc' | 'alpha_desc' | 'menu';
type HomeSectionGroupId = 'casa' | 'organizzazione' | 'sistema';

export interface HomeBaseMobileViewProps {
  onNavigate: (section: NavSection) => void;
  onOpenStartPageSettings?: () => void;
  groceryToBuyCount: number;
  dueRemindersCount: number;
  startSection: DefaultStartSection | string;
}

const START_SECTION_LABELS: Record<string, string> = {
  home: 'Pagina Base',
  spesa: 'Spesa',
  ricette: 'Ricette',
  remember_last: 'Ultima pagina',
  panoramica: 'Panoramica',
  consumi: 'Consumi Annuali',
  domotica: 'Clima & Domotica',
  mappa: 'Mappa (3D)',
  bollette: 'Bollette',
  ricerche: 'Prodotti',
  documenti: 'Documenti',
  macchina: 'Macchina',
  promemoria: 'Promemoria',
  vinted: 'Vinted',
  pasticci: 'Pasticci',
  valigia: 'Valigia',
  lavoro: 'Lavoro',
  info: 'Info Utili',
  impostazioni: 'Impostazioni',
};

interface HomeSectionMeta {
  id: NavSection;
  label: string;
  shortDesc: string;
  group: HomeSectionGroupId;
  menuOrder: number;
  keywords: string[];
}

const ALL_HOME_SECTIONS: HomeSectionMeta[] = [
  {
    id: 'spesa',
    label: 'Spesa',
    shortDesc: 'Lista e supermercati',
    group: 'organizzazione',
    menuOrder: 1,
    keywords: ['lista', 'carrello', 'supermercato', 'ins', 'md', 'conad', 'prezzi', 'catalogo', 'buoni pasto', 'spesa'],
  },
  {
    id: 'ricette',
    label: 'Ricette',
    shortDesc: 'Piatti, foto e link',
    group: 'organizzazione',
    menuOrder: 2,
    keywords: ['cucina', 'ingredienti', 'preparazione', 'piatti', 'ricettario', 'dolci', 'primi', 'secondi'],
  },
  {
    id: 'promemoria',
    label: 'Promemoria',
    shortDesc: 'Scadenze e avvisi casa',
    group: 'organizzazione',
    menuOrder: 2,
    keywords: ['scadenze', 'oggi', 'whatsapp', 'notifiche', 'avvisi', 'agenda', 'ricordare'],
  },
  {
    id: 'panoramica',
    label: 'Panoramica',
    shortDesc: 'Riepilogo casa',
    group: 'casa',
    menuOrder: 3,
    keywords: ['riepilogo', 'kwh', 'mensile', 'grafici', 'pod', 'dashboard', 'energia'],
  },
  {
    id: 'consumi',
    label: 'Consumi Annuali',
    shortDesc: 'Letture F1, F2, F3',
    group: 'casa',
    menuOrder: 4,
    keywords: ['letture', 'fasce', 'f1', 'f2', 'f3', 'edistribuzione', 'csv', 'database', 'energia', 'kwh'],
  },
  {
    id: 'domotica',
    label: 'Clima & Domotica',
    shortDesc: 'Pompa di calore e VMC',
    group: 'casa',
    menuOrder: 5,
    keywords: ['ariston', 'pompa di calore', 'vmc', 'caldaia', 'riscaldamento', 'raffrescamento', 'temperatura', 'clima'],
  },
  {
    id: 'mappa',
    label: 'Mappa',
    shortDesc: 'Modello 3D camere e pareti',
    group: 'casa',
    menuOrder: 6,
    keywords: ['mappa', 'piantina', 'planimetria', '3d', 'camera maurizio', 'pareti', 'vetrata', 'porta', 'misure', 'corridoio', 'salone'],
  },
  {
    id: 'bollette',
    label: 'Bollette',
    shortDesc: 'Luce, acqua, TARI e GSE',
    group: 'casa',
    menuOrder: 6,
    keywords: ['luce', 'acqua', 'tari', 'gse', 'fatture', 'enel', 'pagamenti', 'scambio sul posto', 'f24'],
  },
  {
    id: 'documenti',
    label: 'Documenti',
    shortDesc: 'Archivio PDF e garanzie',
    group: 'organizzazione',
    menuOrder: 7,
    keywords: ['pdf', 'garanzie', 'scontrini', 'manuali', 'archivio', 'file', 'contratti', 'casa'],
  },
  {
    id: 'lavoro',
    label: 'Lavoro',
    shortDesc: 'Buste paga e carriera',
    group: 'sistema',
    menuOrder: 8,
    keywords: ['buste paga', 'stipendio', 'ferie', 'rol', 'cud', '730', 'carriera', 'ufficio'],
  },
  {
    id: 'macchina',
    label: 'Macchina',
    shortDesc: 'Spese, RCA e tagliandi',
    group: 'organizzazione',
    menuOrder: 9,
    keywords: ['auto', 'rca', 'assicurazione', 'tagliando', 'bollo', 'revisione', 'benzina', 'manutenzione'],
  },
  {
    id: 'ricerche',
    label: 'Prodotti',
    shortDesc: 'Ricerche e prezzi',
    group: 'organizzazione',
    menuOrder: 10,
    keywords: ['acquisti', 'ricerche', 'confronto', 'link', 'wishlist', 'desideri', 'offerte'],
  },
  {
    id: 'vinted',
    label: 'Vinted',
    shortDesc: 'Vendite e spedizioni',
    group: 'organizzazione',
    menuOrder: 11,
    keywords: ['vendite', 'pacchi', 'spedizioni', 'etichette', 'vestiti', 'incassi'],
  },
  {
    id: 'pasticci',
    label: 'Pasticci',
    shortDesc: 'Episodi di Roberta',
    group: 'organizzazione',
    menuOrder: 12,
    keywords: ['roberta', 'guai', 'pasticci', 'dimenticanze', 'risate', 'episodi', 'archivio'],
  },
  {
    id: 'valigia',
    label: 'Valigia',
    shortDesc: 'Cose da portare in viaggio',
    group: 'organizzazione',
    menuOrder: 13,
    keywords: ['valigia', 'viaggio', 'vacanza', 'mare', 'checklist', 'vestiti', 'bagaglio'],
  },
  {
    id: 'info',
    label: 'Info Utili',
    shortDesc: 'Guide e note casa',
    group: 'sistema',
    menuOrder: 12,
    keywords: ['guide', 'istruzioni', 'note', 'wifi', 'codici', 'informazioni'],
  },
  {
    id: 'impostazioni',
    label: 'Impostazioni',
    shortDesc: 'Sfondo e avvio app',
    group: 'sistema',
    menuOrder: 13,
    keywords: ['tema', 'scuro', 'chiaro', 'accento', 'avvio', 'backup', 'test', 'sync'],
  },
];

const GROUP_LABELS: Record<HomeSectionGroupId, string> = {
  casa: 'Casa & Energia',
  organizzazione: 'Vita & Archivio',
  sistema: 'Lavoro & Sistema',
};

const GROUP_ORDER: HomeSectionGroupId[] = ['casa', 'organizzazione', 'sistema'];

function normalizeSearchStr(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

const HomeSectionArt = React.memo(function HomeSectionArt({
  section,
  className = 'w-12 h-12',
}: {
  section: NavSection;
  className?: string;
}) {
  const renderIcon = () => {
    switch (section) {
      case 'spesa':
        return (
          <>
            {/* Borsa spesa fresca */}
            <path
              d="M15.5 13 C15.5 8.8 24.5 8.8 24.5 13"
              fill="none"
              stroke="#047857"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
            <path d="M23.5 9.5 L27.5 14 L22 15.5 Z" fill="#f97316" stroke="#c2410c" strokeWidth="1" strokeLinejoin="round" />
            <path d="M26 7.5 C27 9.5 26 11.5 24.5 12" fill="none" stroke="#16a34a" strokeWidth="1.6" strokeLinecap="round" />
            <rect x="10" y="13" width="20" height="20" rx="4.5" fill="#10b981" stroke="#047857" strokeWidth="1.2" />
            <rect x="13" y="17.5" width="14" height="10" rx="2.5" fill="#d1fae5" />
            <path d="M16 22.5 L18.7 25 L24 19.5" fill="none" stroke="#047857" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          </>
        );

      case 'ricette':
        return (
          <>
            {/* Cappello chef / pentola ricette */}
            <path
              d="M12.5 18 C10.2 18 9 16.3 9 14.3 C9 12.2 10.6 10.6 12.7 10.6 C13.5 10.6 14.2 10.8 14.8 11.2 C15.7 9.4 17.7 8.3 20 8.3 C22.3 8.3 24.3 9.4 25.2 11.2 C25.8 10.8 26.5 10.6 27.3 10.6 C29.4 10.6 31 12.2 31 14.3 C31 16.3 29.8 18 27.5 18 V22.5 H12.5 Z"
              fill="#fef3c7"
              stroke="#d97706"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <rect x="12" y="22.5" width="16" height="4.2" rx="1.4" fill="#fbbf24" stroke="#b45309" strokeWidth="1.2" />
            <path d="M11.5 28.8 H28.5" stroke="#b45309" strokeWidth="2.1" strokeLinecap="round" />
            <circle cx="20" cy="14.5" r="2.2" fill="#f97316" />
          </>
        );

      case 'promemoria':
        return (
          <>
            {/* Campana scadenze calda */}
            <path d="M20 7 V9" stroke="#b45309" strokeWidth="2.2" strokeLinecap="round" />
            <path
              d="M13 18.5 C13 13.5 16 10.5 20 10.5 C24 10.5 27 13.5 27 18.5 V24.5 L29.5 28 H10.5 L13 24.5 Z"
              fill="#fbbf24"
              stroke="#b45309"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path d="M17.2 28.5 C17.5 30.8 18.6 32 20 32 C21.4 32 22.5 30.8 22.8 28.5" fill="#d97706" stroke="#92400e" strokeWidth="1.1" />
            <circle cx="26.8" cy="12.5" r="4.2" fill="#f43f5e" stroke="#ffffff" strokeWidth="1.4" />
            <path d="M26.8 10.7 V13 M26.8 14.3 V14.5" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
          </>
        );

      case 'panoramica':
        return (
          <>
            {/* Casa panoramica */}
            <path d="M7.5 19.5 L20 9 L32.5 19.5" fill="none" stroke="#0284c7" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M10.5 18 V31.5 C10.5 32.3 11.2 33 12 33 H28 C28.8 33 29.5 32.3 29.5 31.5 V18 L20 10.5 Z" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.3" strokeLinejoin="round" />
            <rect x="17" y="22.5" width="6" height="10.5" rx="1.6" fill="#0ea5e9" />
            <rect x="13" y="16" width="5" height="4.5" rx="1.1" fill="#38bdf8" />
            <rect x="22" y="16" width="5" height="4.5" rx="1.1" fill="#38bdf8" />
            <circle cx="29" cy="10" r="3.4" fill="#fbbf24" stroke="#d97706" strokeWidth="1" />
          </>
        );

      case 'consumi':
        return (
          <>
            {/* Grafico fasce F1 F2 F3 */}
            <rect x="8.5" y="9" width="23" height="22.5" rx="4" fill="#eef2ff" stroke="#4f46e5" strokeWidth="1.3" />
            <line x1="11.5" y1="27.5" x2="28.5" y2="27.5" stroke="#818cf8" strokeWidth="1.5" strokeLinecap="round" />
            <rect x="12" y="18" width="4.2" height="9.5" rx="1.3" fill="#f59e0b" />
            <rect x="18" y="13.5" width="4.2" height="14" rx="1.3" fill="#6366f1" />
            <rect x="24" y="20.5" width="4.2" height="7" rx="1.3" fill="#10b981" />
          </>
        );

      case 'domotica':
        return (
          <>
            {/* Termostato clima / VMC */}
            <circle cx="20" cy="20" r="12" fill="#ecfeff" stroke="#0891b2" strokeWidth="1.4" />
            <path d="M12.5 26 A9.5 9.5 0 1 1 27.5 26" fill="none" stroke="#06b6d4" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M20 13.5 V22.2" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="20" cy="24" r="3" fill="#0ea5e9" stroke="#0369a1" strokeWidth="1.1" />
            <path d="M20 15.5 V22" stroke="#38bdf8" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M27.2 12.2 L29.2 10.2 M12.8 12.2 L10.8 10.2" stroke="#0891b2" strokeWidth="1.6" strokeLinecap="round" />
          </>
        );

      case 'mappa':
        return (
          <>
            {/* Modello 3D isometrico camere e pareti */}
            <path d="M20 8.5 L31 14.5 V26 L20 32 L9 26 V14.5 Z" fill="#fef3c7" stroke="#d97706" strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M9 14.5 L20 20.5 L31 14.5 M20 20.5 V32" fill="none" stroke="#b45309" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M13 18.8 L17.5 21.2 V27.5 L13 25 Z" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.1" strokeLinejoin="round" />
            <path d="M23 22 L27 19.8 V26.2 L23 28.4 Z" fill="#fde68a" stroke="#b45309" strokeWidth="1.1" strokeLinejoin="round" />
          </>
        );

      case 'bollette':
        return (
          <>
            {/* Bolletta luce/acqua */}
            <path d="M11 8.5 H29 V32 L26 29.8 L23 32 L20 29.8 L17 32 L14 29.8 L11 32 Z" fill="#f5f3ff" stroke="#7c3aed" strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M20.5 13 L16 19.5 H20 L18.5 25 L24 18 H20 Z" fill="#f59e0b" stroke="#b45309" strokeWidth="1" strokeLinejoin="round" />
            <path d="M26 22 C26 22 24 24.4 24 25.6 A2 2 0 0 0 28 25.6 C28 24.4 26 22 26 22 Z" fill="#0ea5e9" />
          </>
        );

      case 'documenti':
        return (
          <>
            {/* Cartella archivio PDF */}
            <path d="M8.5 12.5 C8.5 11.1 9.6 10 11 10 H16.5 L19 12.8 H29 C30.4 12.8 31.5 13.9 31.5 15.3 V28.5 C31.5 29.9 30.4 31 29 31 H11 C9.6 31 8.5 29.9 8.5 28.5 Z" fill="#14b8a6" stroke="#0f766e" strokeWidth="1.2" />
            <rect x="13" y="14.5" width="14" height="6" rx="1.4" fill="#ffffff" stroke="#0d9488" strokeWidth="1" />
            <rect x="8.5" y="16.5" width="23" height="14.5" rx="3" fill="#2dd4bf" stroke="#0f766e" strokeWidth="1.2" />
            <line x1="14" y1="22.2" x2="26" y2="22.2" stroke="#115e59" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="14" y1="26" x2="22" y2="26" stroke="#115e59" strokeWidth="1.8" strokeLinecap="round" />
          </>
        );

      case 'lavoro':
        return (
          <>
            {/* Valigetta lavoro */}
            <path d="M15.5 13.5 V11 C15.5 9.9 16.4 9 17.5 9 H22.5 C23.6 9 24.5 9.9 24.5 11 V13.5" fill="none" stroke="#9a3412" strokeWidth="2.2" strokeLinecap="round" />
            <rect x="8.5" y="13.5" width="23" height="17.5" rx="3.8" fill="#f97316" stroke="#c2410c" strokeWidth="1.2" />
            <path d="M8.5 19 C15 21.8 25 21.8 31.5 19" fill="none" stroke="#fed7aa" strokeWidth="1.6" />
            <rect x="17.5" y="18.2" width="5" height="4.2" rx="1.2" fill="#fef3c7" stroke="#9a3412" strokeWidth="1.1" />
          </>
        );

      case 'macchina':
        return (
          <>
            {/* Auto compatta */}
            <path d="M12.5 19 L15.5 13 H24.5 L27.5 19 Z" fill="#7dd3fc" stroke="#0369a1" strokeWidth="1.2" strokeLinejoin="round" />
            <rect x="8.5" y="18.5" width="23" height="9" rx="3.5" fill="#0ea5e9" stroke="#0369a1" strokeWidth="1.2" />
            <rect x="16.5" y="21" width="7" height="2.6" rx="1.1" fill="#e0f2fe" />
            <circle cx="13.8" cy="28" r="3.4" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1.3" />
            <circle cx="26.2" cy="28" r="3.4" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1.3" />
          </>
        );

      case 'ricerche':
        return (
          <>
            {/* Shopping bag prodotti & prezzi */}
            <path d="M15.5 14 C15.5 10 24.5 10 24.5 14" fill="none" stroke="#a21caf" strokeWidth="2.2" strokeLinecap="round" />
            <rect x="10.5" y="14" width="19" height="18" rx="4" fill="#e879f9" stroke="#a21caf" strokeWidth="1.2" />
            <circle cx="20" cy="23" r="4.5" fill="#fae8ff" />
            <circle cx="20" cy="23" r="2.2" fill="#c026d3" />
          </>
        );

      case 'vinted':
        return (
          <>
            {/* Cartellino vendite / pacchi */}
            <path
              d="M11 18.5 L20.5 9 H29.5 C30.3 9 31 9.7 31 10.5 V19.5 L21.5 29 C20.4 30.1 18.6 30.1 17.5 29 L11 22.5 C9.9 21.4 9.9 19.6 11 18.5 Z"
              fill="#f43f5e"
              stroke="#be123c"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <circle cx="26.5" cy="13.5" r="2.1" fill="#fff1f2" />
            <line x1="15.5" y1="20.5" x2="21.5" y2="14.5" stroke="#ffe4e6" strokeWidth="1.8" strokeLinecap="round" />
          </>
        );

      case 'pasticci':
        return (
          <>
            {/* Diario pasticci divertenti */}
            <circle cx="20" cy="20" r="11.5" fill="#ffe4e6" stroke="#e11d48" strokeWidth="1.4" />
            <path d="M14.5 17.5 Q16 15.5 17.5 17.5" fill="none" stroke="#9f1239" strokeWidth="1.9" strokeLinecap="round" />
            <path d="M22.5 17.5 Q24 15.5 25.5 17.5" fill="none" stroke="#9f1239" strokeWidth="1.9" strokeLinecap="round" />
            <path d="M14.2 21.5 H25.8 C25.2 25.6 22.8 27.6 20 27.6 C17.2 27.6 14.8 25.6 14.2 21.5 Z" fill="#fb7185" stroke="#9f1239" strokeWidth="1.2" strokeLinejoin="round" />
            <circle cx="29.5" cy="11" r="3" fill="#fbbf24" stroke="#d97706" strokeWidth="1" />
          </>
        );

      case 'valigia':
        return (
          <>
            {/* Valigia da viaggio */}
            <path d="M16 12.5 V10 C16 8.9 16.9 8 18 8 H22 C23.1 8 24 8.9 24 10 V12.5" fill="none" stroke="#0369a1" strokeWidth="2" strokeLinecap="round" />
            <rect x="9" y="12.5" width="22" height="17.5" rx="3.5" fill="#0ea5e9" stroke="#0369a1" strokeWidth="1.3" />
            <line x1="15" y1="12.5" x2="15" y2="30" stroke="#bae6fd" strokeWidth="1.8" strokeOpacity="0.85" />
            <line x1="25" y1="12.5" x2="25" y2="30" stroke="#bae6fd" strokeWidth="1.8" strokeOpacity="0.85" />
            <rect x="17.5" y="18" width="5" height="4" rx="1" fill="#e0f2fe" stroke="#0284c7" strokeWidth="0.9" />
            <circle cx="13" cy="31.2" r="1.4" fill="#334155" />
            <circle cx="27" cy="31.2" r="1.4" fill="#334155" />
          </>
        );

      case 'info':
        return (
          <>
            {/* Manuale guida casa */}
            <rect x="10.5" y="8.5" width="19" height="23" rx="3" fill="#6366f1" stroke="#4338ca" strokeWidth="1.2" />
            <rect x="10.5" y="8.5" width="4.2" height="23" rx="1.6" fill="#3730a3" />
            <rect x="17" y="13" width="9.5" height="4.2" rx="1" fill="#e0e7ff" />
            <line x1="17" y1="21" x2="26.5" y2="21" stroke="#c7d2fe" strokeWidth="1.7" strokeLinecap="round" />
            <line x1="17" y1="25" x2="24" y2="25" stroke="#c7d2fe" strokeWidth="1.7" strokeLinecap="round" />
          </>
        );

      case 'impostazioni':
      default:
        return (
          <>
            {/* Sliders / Preferenze */}
            <rect x="8.5" y="10" width="23" height="20" rx="5" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.2" />
            <line x1="13" y1="16" x2="27" y2="16" stroke="#64748b" strokeWidth="2.1" strokeLinecap="round" />
            <circle cx="22.5" cy="16" r="2.8" fill="#10b981" stroke="#047857" strokeWidth="1.1" />
            <line x1="13" y1="24" x2="27" y2="24" stroke="#64748b" strokeWidth="2.1" strokeLinecap="round" />
            <circle cx="17" cy="24" r="2.8" fill="#0ea5e9" stroke="#0369a1" strokeWidth="1.1" />
          </>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 40 40"
      aria-hidden="true"
      className={`${className} shrink-0 select-none pointer-events-none`}
    >
      {renderIcon()}
    </svg>
  );
});

export function HomeBaseMobileView({
  onNavigate,
  onOpenStartPageSettings,
  groceryToBuyCount,
  dueRemindersCount,
  startSection,
}: HomeBaseMobileViewProps) {
  const [layoutMode, setLayoutMode] = useState<MobileHomeLayoutMode>(
    () => getAppSettings().homeMobileLayout
  );
  const layoutModeRef = useRef(layoutMode);
  layoutModeRef.current = layoutMode;

  const [groupByScope, setGroupByScope] = useState<boolean>(
    () => getAppSettings().homeMobileGrouped
  );
  const groupByScopeRef = useRef(groupByScope);
  groupByScopeRef.current = groupByScope;

  const [sortMode, setSortMode] = useState<MobileHomeSortMode>(
    () => getAppSettings().homeMobileSort
  );
  const sortModeRef = useRef(sortMode);
  sortModeRef.current = sortMode;

  useEffect(() => {
    return subscribeAppSettings((nextSettings) => {
      if (nextSettings.homeMobileLayout !== layoutModeRef.current) {
        setLayoutMode(nextSettings.homeMobileLayout);
      }
      if (nextSettings.homeMobileGrouped !== groupByScopeRef.current) {
        setGroupByScope(nextSettings.homeMobileGrouped);
      }
      if (nextSettings.homeMobileSort !== sortModeRef.current) {
        setSortMode(nextSettings.homeMobileSort);
      }
    });
  }, []);

  const [settingsOpen, setSettingsOpen] = useState(false);

  // Portaled Floating Liquid Glass Search State (matching GroceryMobileView)
  const [searchOpen, setSearchOpen] = useState(false);
  const [isClosingSearch, setIsClosingSearch] = useState(false);
  const [mobileQuery, setMobileQuery] = useState('');
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const searchPortalRef = useRef<HTMLDivElement | null>(null);
  const searchSheetRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const idleSearchFormRef = useRef<HTMLDivElement | null>(null);
  const resultsScrollRef = useRef<HTMLDivElement | null>(null);

  const searchOpenRef = useRef(false);
  searchOpenRef.current = searchOpen && !isClosingSearch;
  const closeAnimTimerRef = useRef<number | null>(null);
  const kbOpenedDuringSearchRef = useRef(false);
  const pushedHistoryStateRef = useRef(false);
  const ignoringPopstateCountRef = useRef(0);
  const pointerInSheetTimerRef = useRef<number | null>(null);
  const pointerInSheetRef = useRef(false);
  const blurCloseTimerRef = useRef<number | null>(null);
  const idleTapStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastTouchActivateRef = useRef(0);
  const touchStartYRef = useRef<number | null>(null);
  const touchStartTimeRef = useRef(0);
  const dragAllowedRef = useRef(false);

  useEffect(() => {
    return () => {
      if (closeAnimTimerRef.current !== null) window.clearTimeout(closeAnimTimerRef.current);
      if (blurCloseTimerRef.current !== null) window.clearTimeout(blurCloseTimerRef.current);
      if (pointerInSheetTimerRef.current !== null) window.clearTimeout(pointerInSheetTimerRef.current);
    };
  }, []);

  const goTo = (section: NavSection) => {
    triggerHaptic('selection');
    onNavigate(section);
  };

  const changeLayoutMode = (next: MobileHomeLayoutMode) => {
    triggerHaptic('light');
    setLayoutMode(next);
    if (getAppSettings().homeMobileLayout !== next) {
      updateAppSettings({ homeMobileLayout: next });
    }
  };

  const toggleGroupByScope = () => {
    triggerHaptic('light');
    const next = !groupByScopeRef.current;
    setGroupByScope(next);
    if (getAppSettings().homeMobileGrouped !== next) {
      updateAppSettings({ homeMobileGrouped: next });
    }
  };

  const changeSortMode = (next: MobileHomeSortMode) => {
    triggerHaptic('light');
    setSortMode(next);
    if (getAppSettings().homeMobileSort !== next) {
      updateAppSettings({ homeMobileSort: next });
    }
  };

  // visualViewport & Android hardware Back tracking when floating search drawer is open
  useEffect(() => {
    const portalEl = searchPortalRef.current;
    if (!searchOpen || typeof window === 'undefined' || !portalEl) {
      if (portalEl) {
        portalEl.style.top = '';
        portalEl.style.height = '';
        delete portalEl.dataset.kb;
      }
      return;
    }

    const handlePopState = () => {
      if (ignoringPopstateCountRef.current > 0) {
        ignoringPopstateCountRef.current -= 1;
        return;
      }
      if (searchOpenRef.current) {
        closeMobileSearch({ fromPopstate: true });
      }
    };
    window.addEventListener('popstate', handlePopState);

    const vv = window.visualViewport;
    if (!vv) {
      return () => {
        window.removeEventListener('popstate', handlePopState);
      };
    }

    let rafId: number | null = null;
    const applyViewport = () => {
      rafId = null;
      const top = Math.max(0, Math.round(vv.offsetTop));
      const height = Math.max(220, Math.round(vv.height));
      const kbHeight = window.innerHeight - vv.height;
      const kbOpen = kbHeight > 100;
      portalEl.style.top = `${top}px`;
      portalEl.style.height = `${height}px`;
      portalEl.dataset.kb = kbOpen ? '1' : '0';

      if (kbOpen) {
        kbOpenedDuringSearchRef.current = true;
        if (blurCloseTimerRef.current !== null) {
          window.clearTimeout(blurCloseTimerRef.current);
          blurCloseTimerRef.current = null;
        }
      } else if (kbOpenedDuringSearchRef.current && kbHeight <= 60 && searchOpenRef.current) {
        kbOpenedDuringSearchRef.current = false;
        closeMobileSearch();
      }
    };

    const scheduleViewportSync = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(applyViewport);
    };

    applyViewport();
    const settleTimers = [120, 320].map((ms) => window.setTimeout(scheduleViewportSync, ms));
    vv.addEventListener('resize', scheduleViewportSync);
    vv.addEventListener('scroll', scheduleViewportSync);
    window.addEventListener('resize', scheduleViewportSync);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      settleTimers.forEach((t) => window.clearTimeout(t));
      vv.removeEventListener('resize', scheduleViewportSync);
      vv.removeEventListener('scroll', scheduleViewportSync);
      window.removeEventListener('resize', scheduleViewportSync);
      portalEl.style.top = '';
      portalEl.style.height = '';
      delete portalEl.dataset.kb;
    };
  }, [searchOpen]);

  useEffect(() => {
    const formEl = idleSearchFormRef.current;
    if (!formEl || searchOpen) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      idleTapStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
      };
    };

    const handleTouchEnd = (e: TouchEvent) => {
      const start = idleTapStartRef.current;
      idleTapStartRef.current = null;
      if (!start || e.changedTouches.length === 0) return;
      const touch = e.changedTouches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (dx * dx + dy * dy > 16 * 16) return;

      const target = e.target as HTMLElement | null;
      if (target?.closest('button[aria-label="Svuota ricerca"]')) return;

      e.preventDefault();
      lastTouchActivateRef.current = Date.now();
      openMobileSearch();
      searchInputRef.current?.focus({ preventScroll: true });
    };

    const handleTouchCancel = () => {
      idleTapStartRef.current = null;
    };

    formEl.addEventListener('touchstart', handleTouchStart, { passive: true });
    formEl.addEventListener('touchend', handleTouchEnd, { passive: false });
    formEl.addEventListener('touchcancel', handleTouchCancel, { passive: true });
    return () => {
      formEl.removeEventListener('touchstart', handleTouchStart);
      formEl.removeEventListener('touchend', handleTouchEnd);
      formEl.removeEventListener('touchcancel', handleTouchCancel);
    };
  }, [searchOpen]);

  function markPointerInSheet() {
    pointerInSheetRef.current = true;
    if (pointerInSheetTimerRef.current !== null) {
      window.clearTimeout(pointerInSheetTimerRef.current);
    }
    pointerInSheetTimerRef.current = window.setTimeout(() => {
      pointerInSheetRef.current = false;
      pointerInSheetTimerRef.current = null;
    }, 350);
  }

  function openMobileSearch() {
    if (closeAnimTimerRef.current !== null) {
      window.clearTimeout(closeAnimTimerRef.current);
      closeAnimTimerRef.current = null;
    }
    if (blurCloseTimerRef.current !== null) {
      window.clearTimeout(blurCloseTimerRef.current);
      blurCloseTimerRef.current = null;
    }
    kbOpenedDuringSearchRef.current = false;
    setIsClosingSearch(false);
    setDragOffsetY(0);
    setIsDragging(false);
    searchOpenRef.current = true;
    setSearchOpen(true);

    if (typeof window !== 'undefined' && !pushedHistoryStateRef.current) {
      try {
        const baseState =
          window.history.state && typeof window.history.state === 'object'
            ? window.history.state
            : {};
        window.history.pushState({ ...baseState, __homeSearchOpen: true }, '');
        pushedHistoryStateRef.current = true;
      } catch {
        // ignore
      }
    }
  }

  function closeMobileSearch(options?: { immediate?: boolean; fromPopstate?: boolean }) {
    if (isClosingSearch && !options?.immediate) return;
    if (closeAnimTimerRef.current !== null) {
      window.clearTimeout(closeAnimTimerRef.current);
      closeAnimTimerRef.current = null;
    }
    if (blurCloseTimerRef.current !== null) {
      window.clearTimeout(blurCloseTimerRef.current);
      blurCloseTimerRef.current = null;
    }
    if (pointerInSheetTimerRef.current !== null) {
      window.clearTimeout(pointerInSheetTimerRef.current);
      pointerInSheetTimerRef.current = null;
    }
    pointerInSheetRef.current = false;
    kbOpenedDuringSearchRef.current = false;
    searchOpenRef.current = false;
    searchInputRef.current?.blur();
    scheduleResetLockedMobileViewportScroll();
    setIsDragging(false);

    if (options?.fromPopstate) {
      pushedHistoryStateRef.current = false;
    } else if (pushedHistoryStateRef.current && typeof window !== 'undefined') {
      pushedHistoryStateRef.current = false;
      try {
        const currentState = window.history.state as { __homeSearchOpen?: boolean } | null;
        if (currentState?.__homeSearchOpen) {
          ignoringPopstateCountRef.current += 1;
          window.history.back();
        }
      } catch {
        // ignore
      }
    }

    if (options?.immediate) {
      setIsClosingSearch(false);
      setDragOffsetY(0);
      setSearchOpen(false);
      return;
    }

    const slideDistance = Math.max(320, (searchSheetRef.current?.offsetHeight || 240) + 72);
    setIsClosingSearch(true);
    setDragOffsetY(slideDistance);
    closeAnimTimerRef.current = window.setTimeout(() => {
      closeAnimTimerRef.current = null;
      setSearchOpen(false);
      setIsClosingSearch(false);
      setDragOffsetY(0);
    }, 200);
  }

  function activateSearchFromClick(e: React.MouseEvent<HTMLDivElement>) {
    if (searchOpen && !isClosingSearch) return;
    if (Date.now() - lastTouchActivateRef.current < 450) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button[aria-label="Svuota ricerca"]')) return;
    openMobileSearch();
    searchInputRef.current?.focus({ preventScroll: true });
  }

  function preventSearchBlurOnPointer(e: React.MouseEvent) {
    e.preventDefault();
  }

  function handleSwipeStart(e: React.TouchEvent, fromResultsContainer = false) {
    if (e.touches.length !== 1) return;
    if (fromResultsContainer && resultsScrollRef.current && resultsScrollRef.current.scrollTop > 4) {
      dragAllowedRef.current = false;
      return;
    }
    dragAllowedRef.current = true;
    touchStartYRef.current = e.touches[0].clientY;
    touchStartTimeRef.current = Date.now();
  }

  function handleSwipeMove(e: React.TouchEvent, fromResultsContainer = false) {
    if (!dragAllowedRef.current || touchStartYRef.current === null) return;
    if (fromResultsContainer && resultsScrollRef.current && resultsScrollRef.current.scrollTop > 4) {
      dragAllowedRef.current = false;
      setIsDragging(false);
      setDragOffsetY(0);
      return;
    }
    const delta = e.touches[0].clientY - touchStartYRef.current;
    if (delta > 8) {
      setIsDragging(true);
      setDragOffsetY(Math.min(delta, 260));
    } else if (dragOffsetY > 0) {
      setDragOffsetY(0);
    }
  }

  function handleSwipeEnd() {
    if (!dragAllowedRef.current || touchStartYRef.current === null) {
      setIsDragging(false);
      setDragOffsetY(0);
      return;
    }
    const elapsed = Math.max(1, Date.now() - touchStartTimeRef.current);
    const velocity = dragOffsetY / elapsed;
    const shouldClose = dragOffsetY > 44 || (dragOffsetY > 20 && velocity > 0.35);

    touchStartYRef.current = null;
    dragAllowedRef.current = false;
    setIsDragging(false);

    if (shouldClose) {
      closeMobileSearch();
    } else {
      setDragOffsetY(0);
    }
  }

  const otherSections = useMemo(() => {
    const list = ALL_HOME_SECTIONS.filter((s) => s.id !== 'spesa' && s.id !== 'promemoria');
    if (sortMode === 'menu') {
      return [...list].sort((a, b) => a.menuOrder - b.menuOrder);
    }
    if (sortMode === 'alpha_desc') {
      return [...list].sort((a, b) =>
        b.label.localeCompare(a.label, 'it', { sensitivity: 'base' })
      );
    }
    return [...list].sort((a, b) =>
      a.label.localeCompare(b.label, 'it', { sensitivity: 'base' })
    );
  }, [sortMode]);

  const groupedOtherSections = useMemo(() => {
    if (!groupByScope) return [] as Array<[HomeSectionGroupId, HomeSectionMeta[]]>;
    return GROUP_ORDER.map((groupId) => [
      groupId,
      otherSections.filter((s) => s.group === groupId),
    ] as [HomeSectionGroupId, HomeSectionMeta[]]).filter(([, items]) => items.length > 0);
  }, [groupByScope, otherSections]);

  const searchMatches = useMemo(() => {
    const q = normalizeSearchStr(mobileQuery);
    if (!q) return [];
    const scored: Array<{ section: HomeSectionMeta; score: number }> = [];
    for (const sec of ALL_HOME_SECTIONS) {
      const labelNorm = normalizeSearchStr(sec.label);
      const descNorm = normalizeSearchStr(sec.shortDesc);
      const kwNorm = sec.keywords.map(normalizeSearchStr);
      let score = 0;
      if (labelNorm === q) score = 1000;
      else if (labelNorm.startsWith(q)) score = 700;
      else if (labelNorm.includes(q)) score = 500;
      else if (kwNorm.some((kw) => kw === q)) score = 450;
      else if (kwNorm.some((kw) => kw.startsWith(q))) score = 350;
      else if (descNorm.includes(q) || kwNorm.some((kw) => kw.includes(q))) score = 200;
      if (score > 0) {
        scored.push({ section: sec, score });
      }
    }
    return scored
      .sort((a, b) =>
        b.score !== a.score
          ? b.score - a.score
          : a.section.label.localeCompare(b.section.label, 'it', { sensitivity: 'base' })
      )
      .map((s) => s.section);
  }, [mobileQuery]);

  const startSectionLabel = START_SECTION_LABELS[startSection] || 'Pagina Base';
  const isCustomSettingsActive =
    layoutMode !== 'grid' || groupByScope || sortMode !== 'alpha_asc';
  const activeSettingsCount =
    (layoutMode !== 'grid' ? 1 : 0) +
    (groupByScope ? 1 : 0) +
    (sortMode !== 'alpha_asc' ? 1 : 0);

  const renderGroupHeader = (label: string, count: number) => (
    <div className="flex items-center gap-2 pt-1 pb-0.5 px-0.5">
      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-stone-300 whitespace-nowrap">
        {label}
      </span>
      <span className="inline-flex items-center justify-center rounded-md border px-1.5 py-[1px] text-[10px] font-bold tabular-nums leading-tight bg-slate-100 dark:bg-spesa-subtle/80 text-slate-600 dark:text-stone-300 border-slate-200/80 dark:border-spesa-border-strong">
        {count}
      </span>
      <span className="h-px flex-1 bg-slate-200/80 dark:bg-spesa-subtle" aria-hidden="true" />
    </div>
  );

  const renderGridTile = (tile: HomeSectionMeta) => {
    const isStart = startSection === tile.id;
    return (
      <button
        key={tile.id}
        type="button"
        onClick={() => goTo(tile.id)}
        className={`relative overflow-hidden min-h-[116px] rounded-2xl border px-2 ${
          isStart ? 'pt-7' : 'pt-3.5'
        } pb-2.5 flex flex-col items-center justify-start text-center active:scale-[0.96] transition-all duration-200 touch-manipulation select-none bg-white dark:bg-spesa-card/95 border-slate-200/95 dark:border-spesa-border-strong/85 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.09),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.52),0_1px_3px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.09)] hover:border-sky-400/75 dark:hover:border-sky-500/50`}
      >
        {isStart && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 z-10 rounded-br-xl border-b border-r border-sky-400/35 dark:border-sky-400/30 bg-gradient-to-br from-sky-500/20 to-sky-400/10 dark:from-sky-400/25 dark:to-sky-500/12 text-sky-800 dark:text-sky-200 px-2 py-1 text-[10px] font-bold uppercase tracking-wide leading-none"
          >
            Avvio
          </span>
        )}

        <HomeSectionArt section={tile.id} className="w-12 h-12 shrink-0" />

        <div className="mt-1 w-full text-[13px] font-bold leading-[1.2] text-slate-900 dark:text-stone-50 line-clamp-2 break-words">
          {tile.label}
        </div>

        <div className="mt-0.5 w-full text-[10.5px] font-medium leading-tight text-slate-500 dark:text-stone-400 line-clamp-1">
          {tile.shortDesc}
        </div>
      </button>
    );
  };

  const renderListRow = (tile: HomeSectionMeta) => {
    const isStart = startSection === tile.id;
    const liveBadgeText =
      tile.id === 'spesa' && groceryToBuyCount > 0
        ? `${groceryToBuyCount} in lista`
        : tile.id === 'promemoria' && dueRemindersCount > 0
          ? `${dueRemindersCount} oggi`
          : null;
    return (
      <button
        key={tile.id}
        type="button"
        onClick={() => goTo(tile.id)}
        className="w-full min-h-[64px] rounded-2xl border border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.09),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.52),0_1px_3px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.09)] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:scale-[0.985] transition-all touch-manipulation select-none"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <HomeSectionArt section={tile.id} className="w-10 h-10 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[15px] font-bold leading-snug text-slate-900 dark:text-stone-50 truncate">
                {tile.label}
              </span>
              {isStart && (
                <span className="text-[10.5px] font-bold uppercase tracking-wide text-sky-700 dark:text-sky-300 shrink-0">
                  · Avvio
                </span>
              )}
            </div>
            <div className="text-xs text-slate-500 dark:text-stone-400 truncate mt-0.5">
              {tile.shortDesc}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {liveBadgeText && (
            <span
              className={`text-xs font-bold tabular-nums ${
                tile.id === 'spesa'
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-amber-700 dark:text-amber-300'
              }`}
            >
              {liveBadgeText}
            </span>
          )}
          <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0" />
        </div>
      </button>
    );
  };

  const settingsPortalNode = settingsOpen ? (
    <SwipeableSheet
      onDismiss={() => setSettingsOpen(false)}
      mobileBreakpoint="always"
      backdropClassName="md:hidden fixed inset-0 z-[75] bg-stone-950/50 backdrop-blur-[2px] flex items-end justify-center animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg rounded-t-3xl bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl max-h-[85vh] flex flex-col animate-sheet-slide-up"
      ariaLabel="Impostazioni Pagina Base"
    >
      <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong mx-auto mb-2 shrink-0" />
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Settings className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <h3 className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
            Impostazioni Pagina Base
          </h3>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {isCustomSettingsActive && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                changeLayoutMode('grid');
                if (groupByScope) toggleGroupByScope();
                changeSortMode('alpha_asc');
              }}
              className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/15"
            >
              Azzera
            </button>
          )}
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            className="min-h-[44px] px-3.5 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white"
          >
            Chiudi
          </button>
        </div>
      </div>

      <div className="overflow-y-auto overscroll-contain py-3 space-y-5">
        {/* Avvio app */}
        <div className="space-y-1.5">
          <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
            Avvio dispositivo
          </div>
          <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border overflow-hidden">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setSettingsOpen(false);
                if (onOpenStartPageSettings) {
                  onOpenStartPageSettings();
                } else {
                  goTo('impostazioni');
                }
              }}
              className="w-full min-h-[56px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                  <Compass className="w-[18px] h-[18px]" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                    All&apos;avvio apre
                  </div>
                  <div className="text-xs text-slate-500 dark:text-stone-400 truncate">
                    Attuale: {startSectionLabel}
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-400 shrink-0">
                <span>Cambia</span>
                <ChevronRight className="w-4 h-4" />
              </span>
            </button>
          </div>
        </div>

        {/* Visualizzazione */}
        <div className="space-y-1.5">
          <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
            Visualizzazione
          </div>
          <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
            <div className="px-3.5 py-3 space-y-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-slate-200/70 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200 flex items-center justify-center shrink-0">
                  {layoutMode === 'grid' ? (
                    <LayoutGrid className="w-[18px] h-[18px]" />
                  ) : (
                    <List className="w-[18px] h-[18px]" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                    Formato sezioni
                  </div>
                  <div className="text-xs text-slate-500 dark:text-stone-400">
                    Scegli griglia compatta o elenco
                  </div>
                </div>
              </div>

              <div
                className="grid grid-cols-2 gap-1 p-1 bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-xl"
                role="group"
                aria-label="Formato visualizzazione sezioni"
              >
                <button
                  type="button"
                  onClick={() => changeLayoutMode('grid')}
                  aria-pressed={layoutMode === 'grid'}
                  className={`min-h-[40px] px-3 rounded-lg inline-flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${
                    layoutMode === 'grid'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-stone-300'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4 shrink-0" />
                  <span>Griglia</span>
                </button>
                <button
                  type="button"
                  onClick={() => changeLayoutMode('list')}
                  aria-pressed={layoutMode === 'list'}
                  className={`min-h-[40px] px-3 rounded-lg inline-flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${
                    layoutMode === 'list'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-stone-300'
                  }`}
                >
                  <List className="w-4 h-4 shrink-0" />
                  <span>Elenco</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={groupByScope}
              onClick={toggleGroupByScope}
              className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    groupByScope
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-slate-200/70 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                  }`}
                >
                  <Layers className="w-[18px] h-[18px]" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                    Raggruppa per ambito
                  </div>
                  <div className="text-xs text-slate-500 dark:text-stone-400">
                    Dividi in Casa, Vita e Sistema
                  </div>
                </div>
              </div>
              <span
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                  groupByScope
                    ? 'bg-emerald-600 dark:bg-emerald-500'
                    : 'bg-slate-300 dark:bg-spesa-control'
                }`}
                aria-hidden="true"
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                    groupByScope ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          </div>
        </div>

        {/* Ordine */}
        <div className="space-y-1.5">
          <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
            Ordina sezioni
          </div>
          <div className="space-y-1.5">
            {(
              [
                {
                  id: 'alpha_asc' as const,
                  label: 'Ordine alfabetico (A → Z)',
                  icon: ArrowUp,
                },
                {
                  id: 'alpha_desc' as const,
                  label: 'Ordine alfabetico (Z → A)',
                  icon: ArrowDown,
                },
                {
                  id: 'menu' as const,
                  label: 'Ordine menu principale',
                  icon: List,
                },
              ] as const
            ).map((opt) => {
              const active = sortMode === opt.id;
              const OptIcon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => changeSortMode(opt.id)}
                  className={`w-full min-h-[48px] px-3.5 rounded-2xl flex items-center justify-between gap-2 text-sm font-semibold text-left transition-colors ${
                    active
                      ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-500/40'
                      : 'bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 border border-slate-200/60 dark:border-spesa-border'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <OptIcon className="w-4 h-4 shrink-0 opacity-75" />
                    <span className="truncate">{opt.label}</span>
                  </span>
                  {active && (
                    <Check className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </SwipeableSheet>
  ) : null;

  const hasSearchSheetPanel = Boolean(mobileQuery.trim());

  const searchBarPortalNode = (
    <div
      ref={searchPortalRef}
      className={`group/portal md:hidden fixed left-0 right-0 flex flex-col justify-end pointer-events-none ${
        searchOpen ? 'top-0 bottom-0 z-[75]' : 'bottom-0 z-[70]'
      }`}
      style={!searchOpen ? { transform: 'translate3d(0, 0, 0)' } : undefined}
    >
      {searchOpen && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Chiudi ricerca"
          onTouchMove={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            closeMobileSearch();
          }}
          className={`absolute inset-0 w-full h-full appearance-none border-0 p-0 m-0 touch-none select-none !cursor-default transition-opacity duration-200 bg-stone-950/22 dark:bg-black/48 backdrop-blur-[2.5px] ${
            isClosingSearch ? 'pointer-events-none opacity-0' : 'pointer-events-auto opacity-100'
          }`}
        />
      )}

      <div
        ref={searchSheetRef}
        onTouchStart={() => {
          if (searchOpenRef.current) markPointerInSheet();
        }}
        onMouseDown={() => {
          if (searchOpenRef.current) markPointerInSheet();
        }}
        className={`relative z-10 touch-manipulation ${
          searchOpen
            ? `${
                isClosingSearch ? 'pointer-events-none' : 'pointer-events-auto'
              } w-full max-w-lg mx-auto px-3 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] group-data-[kb=1]/portal:pb-2 ${
                hasSearchSheetPanel
                  ? layoutMode === 'grid'
                    ? 'max-h-[min(410px,64%)] group-data-[kb=1]/portal:max-h-[min(320px,68%)]'
                    : 'max-h-[min(365px,58%)] group-data-[kb=1]/portal:max-h-[min(295px,62%)]'
                  : ''
              } min-h-0 flex flex-col justify-end`
            : 'pointer-events-none px-4 pt-5 pb-[max(0.85rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-stone-950/[0.08] via-stone-950/[0.025] to-transparent dark:from-black/45 dark:via-black/14 dark:to-transparent'
        }`}
        style={{
          transform: searchOpen
            ? dragOffsetY > 0
              ? `translate3d(0, ${dragOffsetY}px, 0)`
              : 'translate3d(0, 0, 0)'
            : undefined,
          transition: isDragging ? 'none' : 'transform 210ms cubic-bezier(0.32, 0.72, 0, 1)',
        }}
      >
        {searchOpen && hasSearchSheetPanel && (
          <div
            className={`mb-2.5 flex-1 min-h-0 flex flex-col overflow-hidden rounded-3xl bg-white/90 dark:bg-spesa-card/90 backdrop-blur-2xl backdrop-saturate-[185%] border border-white/95 dark:border-white/[0.18] ring-1 ring-slate-900/[0.06] dark:ring-black/35 shadow-[0_14px_40px_-8px_rgba(15,23,42,0.22),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_18px_44px_-8px_rgba(0,0,0,0.82),inset_0_1px_0_rgba(255,255,255,0.14)] ${
              !isDragging && !isClosingSearch && dragOffsetY === 0 ? 'animate-search-drawer-up' : ''
            }`}
          >
            <div
              onTouchStart={(e) => handleSwipeStart(e, false)}
              onTouchMove={(e) => handleSwipeMove(e, false)}
              onTouchEnd={handleSwipeEnd}
              className="pt-2 pb-1.5 px-3 select-none touch-none shrink-0"
            >
              <div className="w-8 h-1 rounded-full bg-slate-300/90 dark:bg-white/25 mx-auto" />
            </div>

            <div
              ref={resultsScrollRef}
              onTouchStart={(e) => handleSwipeStart(e, true)}
              onTouchMove={(e) => handleSwipeMove(e, true)}
              onTouchEnd={handleSwipeEnd}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-1.5 pb-2.5 space-y-1.5"
            >
              {searchMatches.length === 0 ? (
                <div className="text-center text-xs text-slate-500 dark:text-stone-400 py-3">
                  Nessuna sezione trovata per &quot;{mobileQuery.trim()}&quot;.
                </div>
              ) : layoutMode === 'grid' ? (
                <div className="grid grid-cols-2 min-[380px]:grid-cols-3 gap-2">
                  {searchMatches.map((sec) => (
                    <button
                      key={`search-grid-${sec.id}`}
                      type="button"
                      onMouseDown={preventSearchBlurOnPointer}
                      onClick={() => {
                        closeMobileSearch({ immediate: true });
                        setMobileQuery('');
                        goTo(sec.id);
                      }}
                      className="min-h-[106px] rounded-2xl border border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-subtle/80 shadow-[0_3px_10px_-3px_rgba(15,23,42,0.09),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_4px_12px_-3px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] px-2 py-2.5 flex flex-col items-center justify-center gap-1.5 text-center active:scale-[0.96] transition-transform"
                    >
                      <HomeSectionArt section={sec.id} className="w-11 h-11 shrink-0" />
                      <div className="w-full text-[12.5px] font-bold leading-tight text-slate-900 dark:text-stone-100 line-clamp-2">
                        {sec.label}
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {searchMatches.map((sec) => (
                    <button
                      key={`search-list-${sec.id}`}
                      type="button"
                      onMouseDown={preventSearchBlurOnPointer}
                      onClick={() => {
                        closeMobileSearch({ immediate: true });
                        setMobileQuery('');
                        goTo(sec.id);
                      }}
                      className="w-full min-h-[56px] px-3.5 py-2 rounded-2xl border border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-subtle/80 shadow-xs flex items-center justify-between gap-2.5 text-left active:scale-[0.985] transition-transform"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <HomeSectionArt section={sec.id} className="w-9 h-9 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="text-[14.5px] font-bold leading-snug text-slate-900 dark:text-stone-100 truncate">
                            {sec.label}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-stone-400 truncate">
                            {sec.shortDesc}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Always-Mounted Modern Liquid Glass Search Capsule */}
        <div
          ref={idleSearchFormRef}
          role="search"
          onClick={activateSearchFromClick}
          onTouchStart={(e) => {
            if (searchOpen) handleSwipeStart(e, false);
          }}
          onTouchMove={(e) => {
            if (searchOpen) handleSwipeMove(e, false);
          }}
          onTouchEnd={() => {
            if (searchOpen) handleSwipeEnd();
          }}
          className={`relative z-10 pointer-events-auto shrink-0 rounded-full backdrop-blur-2xl backdrop-saturate-[190%] transition-all pl-2.5 pr-2 py-1.5 overflow-hidden ${
            searchOpen
              ? 'w-full bg-gradient-to-b from-white/92 via-white/82 to-white/78 dark:from-spesa-strong/82 dark:via-spesa-subtle/78 dark:to-spesa-card/88 border border-white dark:border-white/[0.26] ring-2 ring-emerald-500/35 dark:ring-emerald-400/35 shadow-[0_14px_34px_-6px_rgba(15,23,42,0.26),0_4px_14px_-2px_rgba(16,185,129,0.16),inset_0_1.5px_0_rgba(255,255,255,0.98)] dark:shadow-[0_18px_40px_-6px_rgba(0,0,0,0.82),0_4px_14px_-2px_rgba(16,185,129,0.18),inset_0_1.5px_0_rgba(255,255,255,0.22)]'
              : 'w-full max-w-lg mx-auto bg-gradient-to-b from-white/88 via-white/76 to-white/70 dark:from-spesa-strong/76 dark:via-spesa-subtle/70 dark:to-spesa-card/82 border border-white/95 dark:border-white/[0.24] ring-1 ring-slate-900/[0.09] dark:ring-black/35 shadow-[0_14px_34px_-6px_rgba(15,23,42,0.24),0_4px_12px_-2px_rgba(15,23,42,0.10),inset_0_1.5px_0_rgba(255,255,255,0.96),inset_0_-1px_0_rgba(15,23,42,0.05)] dark:shadow-[0_16px_38px_-6px_rgba(0,0,0,0.80),0_4px_14px_-2px_rgba(0,0,0,0.45),inset_0_1.5px_0_rgba(255,255,255,0.22),inset_0_-1px_0_rgba(0,0,0,0.35)] cursor-text touch-manipulation active:scale-[0.985]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span
              className={`w-8 h-8 rounded-full shrink-0 inline-flex items-center justify-center border transition-colors ${
                searchOpen
                  ? 'bg-emerald-500/18 dark:bg-emerald-400/22 border-emerald-500/30 dark:border-emerald-300/30 text-emerald-700 dark:text-emerald-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]'
                  : 'bg-brand-500/14 dark:bg-brand-400/20 border-brand-500/25 dark:border-brand-300/25 text-brand-700 dark:text-brand-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]'
              }`}
              aria-hidden="true"
            >
              <Search className="w-[16px] h-[16px]" strokeWidth={2.3} />
            </span>
            <input
              ref={searchInputRef}
              type="search"
              size={1}
              enterKeyHint="go"
              autoComplete="off"
              maxLength={60}
              value={mobileQuery}
              onFocus={() => {
                if (blurCloseTimerRef.current !== null) {
                  window.clearTimeout(blurCloseTimerRef.current);
                  blurCloseTimerRef.current = null;
                }
                if (!searchOpen || isClosingSearch) openMobileSearch();
              }}
              onBlur={() => {
                if (!searchOpenRef.current || pointerInSheetRef.current) return;
                if (blurCloseTimerRef.current !== null) {
                  window.clearTimeout(blurCloseTimerRef.current);
                }
                blurCloseTimerRef.current = window.setTimeout(() => {
                  blurCloseTimerRef.current = null;
                  if (
                    searchOpenRef.current &&
                    !pointerInSheetRef.current &&
                    document.activeElement !== searchInputRef.current
                  ) {
                    closeMobileSearch();
                  }
                }, 160);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (searchMatches.length > 0) {
                    const topMatch = searchMatches[0];
                    closeMobileSearch({ immediate: true });
                    setMobileQuery('');
                    goTo(topMatch.id);
                  } else {
                    searchInputRef.current?.blur();
                    if (!mobileQuery.trim()) closeMobileSearch();
                  }
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  closeMobileSearch();
                }
              }}
              onChange={(e) => {
                if (!searchOpen || isClosingSearch) openMobileSearch();
                setMobileQuery(e.target.value);
              }}
              placeholder="Cerca sezione o funzione..."
              className="w-0 flex-1 min-w-0 min-h-[38px] bg-transparent text-base text-slate-900 dark:text-stone-50 placeholder:text-slate-600/85 dark:placeholder:text-stone-200/80 font-medium focus:outline-none [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
            />
            {mobileQuery && (
              <button
                type="button"
                aria-label="Svuota ricerca"
                onMouseDown={preventSearchBlurOnPointer}
                onClick={(e) => {
                  e.stopPropagation();
                  setMobileQuery('');
                  if (resultsScrollRef.current) {
                    resultsScrollRef.current.scrollTop = 0;
                  }
                  searchInputRef.current?.focus({ preventScroll: true });
                }}
                className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-stone-300 dark:hover:text-white rounded-full shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const groceryMeta =
    ALL_HOME_SECTIONS.find((s) => s.id === 'spesa') ?? ALL_HOME_SECTIONS[0];
  const remindersMeta =
    ALL_HOME_SECTIONS.find((s) => s.id === 'promemoria') ?? ALL_HOME_SECTIONS[2];

  return (
    <div
      className={`md:hidden space-y-4 ${
        searchOpen ? 'pb-[70dvh]' : 'pb-[calc(6.25rem+env(safe-area-inset-bottom))]'
      }`}
    >
      {/* Clean Mobile Header matching GroceryMobileView */}
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-stone-100 truncate">
          Pagina Base
        </h1>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            title="Scegli la pagina da aprire all'avvio su questo dispositivo"
            onClick={() => {
              triggerHaptic('selection');
              if (onOpenStartPageSettings) {
                onOpenStartPageSettings();
              } else {
                goTo('impostazioni');
              }
            }}
            className="min-h-[44px] px-3 rounded-xl border border-slate-200/95 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-slate-800 dark:text-stone-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.97] transition-all shadow-[0_2px_8px_-2px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_4px_12px_-3px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)]"
          >
            <Compass className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <span className="text-[12.5px] font-bold truncate max-w-[110px]">
              {startSectionLabel}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setSettingsOpen(true);
            }}
            aria-label="Impostazioni Pagina Base"
            className="relative w-11 h-11 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-slate-800 dark:text-stone-100 inline-flex items-center justify-center shrink-0 active:scale-[0.97] transition-transform"
          >
            <Settings className="w-[18px] h-[18px] text-slate-600 dark:text-stone-300 shrink-0" />
            {activeSettingsCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 text-[10px] font-bold tabular-nums inline-flex items-center justify-center leading-none">
                {activeSettingsCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Azioni quotidiane principali */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2 className="text-[12.5px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
            Uso quotidiano
          </h2>
        </div>

        {layoutMode === 'grid' ? (
          <div className="grid grid-cols-2 gap-2.5">
            {/* Card Spesa */}
            <button
              type="button"
              onClick={() => goTo('spesa')}
              className="relative overflow-hidden min-h-[134px] rounded-2xl border border-emerald-400/80 dark:border-emerald-400/55 bg-gradient-to-b from-emerald-50/95 to-emerald-100/55 dark:from-emerald-900/45 dark:to-emerald-950/60 shadow-[0_5px_14px_-3px_rgba(16,185,129,0.16),0_1px_3px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.82)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(167,243,208,0.15)] px-3 pt-7 pb-3 flex flex-col items-center justify-center text-center active:scale-[0.96] transition-all touch-manipulation select-none"
            >
              {(groceryToBuyCount > 0 || startSection === 'spesa') && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 left-0 z-10 rounded-br-xl border-b border-r border-emerald-400/40 dark:border-emerald-400/35 bg-gradient-to-br from-emerald-500/22 to-emerald-400/10 dark:from-emerald-400/28 dark:to-emerald-500/12 text-emerald-800 dark:text-emerald-200 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wide tabular-nums leading-none"
                >
                  {groceryToBuyCount > 0 ? `${groceryToBuyCount} in lista` : 'Avvio'}
                </span>
              )}

              <HomeSectionArt section="spesa" className="w-14 h-14 shrink-0" />

              <div className="mt-1 text-[15px] font-bold leading-tight text-slate-900 dark:text-stone-50">
                {groceryMeta.label}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-emerald-800/85 dark:text-emerald-200/85 truncate max-w-full">
                {groceryMeta.shortDesc}
              </div>
            </button>

            {/* Card Promemoria */}
            <button
              type="button"
              onClick={() => goTo('promemoria')}
              className={`relative overflow-hidden min-h-[134px] rounded-2xl border px-3 pt-7 pb-3 flex flex-col items-center justify-center text-center active:scale-[0.96] transition-all touch-manipulation select-none ${
                dueRemindersCount > 0
                  ? 'border-amber-400/85 dark:border-amber-400/55 bg-gradient-to-b from-amber-50/95 to-amber-100/55 dark:from-amber-900/40 dark:to-amber-950/60 shadow-[0_5px_14px_-3px_rgba(245,158,11,0.18),0_1px_3px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.82)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(253,230,138,0.14)]'
                  : 'border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.09),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.52),0_1px_3px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.09)]'
              }`}
            >
              {(dueRemindersCount > 0 || startSection === 'promemoria') && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 left-0 z-10 rounded-br-xl border-b border-r border-amber-400/40 dark:border-amber-400/35 bg-gradient-to-br from-amber-500/22 to-amber-400/10 dark:from-amber-400/28 dark:to-amber-500/12 text-amber-800 dark:text-amber-200 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wide tabular-nums leading-none"
                >
                  {dueRemindersCount > 0 ? `${dueRemindersCount} oggi` : 'Avvio'}
                </span>
              )}

              <HomeSectionArt section="promemoria" className="w-14 h-14 shrink-0" />

              <div className="mt-1 text-[15px] font-bold leading-tight text-slate-900 dark:text-stone-50">
                {remindersMeta.label}
              </div>
              <div
                className={`mt-0.5 text-[11px] font-medium truncate max-w-full ${
                  dueRemindersCount > 0
                    ? 'text-amber-800/90 dark:text-amber-200/90'
                    : 'text-slate-500 dark:text-stone-400'
                }`}
              >
                {remindersMeta.shortDesc}
              </div>
            </button>
          </div>
        ) : (
          <div className="space-y-1.5">
            {renderListRow(groceryMeta)}
            {renderListRow(remindersMeta)}
          </div>
        )}
      </section>

      {/* Tutte le altre sezioni */}
      <section className="space-y-2.5">
        <div className="h-px bg-slate-200/90 dark:bg-spesa-subtle" role="separator" />
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2 className="text-[13px] font-bold uppercase tracking-wider text-slate-600 dark:text-stone-300 tabular-nums">
            Tutte le sezioni ({otherSections.length})
          </h2>
        </div>

        {layoutMode === 'grid' ? (
          groupByScope ? (
            <div className="space-y-3">
              {groupedOtherSections.map(([groupId, items]) => (
                <div key={`home-grid-grp-${groupId}`} className="space-y-1.5">
                  {renderGroupHeader(GROUP_LABELS[groupId], items.length)}
                  <div className="grid grid-cols-2 min-[360px]:grid-cols-3 gap-2">
                    {items.map((tile) => renderGridTile(tile))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 min-[360px]:grid-cols-3 gap-2">
              {otherSections.map((tile) => renderGridTile(tile))}
            </div>
          )
        ) : groupByScope ? (
          <div className="space-y-3">
            {groupedOtherSections.map(([groupId, items]) => (
              <div key={`home-list-grp-${groupId}`} className="space-y-1.5">
                {renderGroupHeader(GROUP_LABELS[groupId], items.length)}
                <div className="space-y-1.5">
                  {items.map((tile) => renderListRow(tile))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-1.5">
            {otherSections.map((tile) => renderListRow(tile))}
          </div>
        )}
      </section>

      {typeof document !== 'undefined'
        ? createPortal(searchBarPortalNode, document.body)
        : searchBarPortalNode}
      {settingsPortalNode &&
        (typeof document !== 'undefined'
          ? createPortal(settingsPortalNode, document.body)
          : settingsPortalNode)}
    </div>
  );
}
