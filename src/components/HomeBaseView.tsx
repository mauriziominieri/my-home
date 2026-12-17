import { useEffect, useState } from 'react';
import {
  BellRing,
  BookOpen,
  Box,
  Briefcase,
  Car,
  ChefHat,
  ChevronRight,
  Database,
  FolderOpen,
  Laugh,
  LayoutDashboard,
  Map as MapIcon,
  Receipt,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Thermometer,
} from 'lucide-react';
import { NavSection } from '../types/home';
import { DefaultStartSection } from '../utils/appSettings';
import { triggerHaptic } from '../utils/haptics';
import { HomeBaseMobileView } from './HomeBaseMobileView';

interface HomeBaseViewProps {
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
  mappa: 'Mappa Casa',
  mappa2: 'Mappa 2 (3D)',
  bollette: 'Bollette',
  ricerche: 'Prodotti',
  documenti: 'Documenti',
  macchina: 'Macchina',
  promemoria: 'Promemoria',
  vinted: 'Vinted',
  pasticci: 'Pasticci',
  lavoro: 'Lavoro',
  info: 'Info Utili',
  impostazioni: 'Impostazioni',
};

interface LauncherTile {
  id: NavSection;
  label: string;
  description: string;
  icon: typeof ShoppingCart;
  iconBoxClass: string;
}

const OTHER_SECTIONS: LauncherTile[] = ([
  {
    id: 'bollette',
    label: 'Bollette',
    description: 'Luce, acqua, TARI e GSE',
    icon: Receipt,
    iconBoxClass: 'bg-violet-500/12 text-violet-600 dark:bg-violet-400/15 dark:text-violet-300',
  },
  {
    id: 'domotica',
    label: 'Clima & Domotica',
    description: 'Pompa di calore e VMC',
    icon: Thermometer,
    iconBoxClass: 'bg-cyan-500/12 text-cyan-600 dark:bg-cyan-400/15 dark:text-cyan-300',
  },
  {
    id: 'consumi',
    label: 'Consumi Annuali',
    description: 'Letture F1, F2, F3',
    icon: Database,
    iconBoxClass: 'bg-indigo-500/12 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-300',
  },
  {
    id: 'documenti',
    label: 'Documenti',
    description: 'Archivio PDF e garanzie',
    icon: FolderOpen,
    iconBoxClass: 'bg-teal-500/12 text-teal-600 dark:bg-teal-400/15 dark:text-teal-300',
  },
  {
    id: 'impostazioni',
    label: 'Impostazioni',
    description: 'Sfondo e avvio app',
    icon: Settings,
    iconBoxClass: 'bg-slate-500/12 text-slate-700 dark:bg-slate-400/15 dark:text-slate-300',
  },
  {
    id: 'info',
    label: 'Info Utili',
    description: 'Guide e note casa',
    icon: BookOpen,
    iconBoxClass: 'bg-stone-500/12 text-stone-700 dark:bg-stone-400/15 dark:text-stone-300',
  },
  {
    id: 'lavoro',
    label: 'Lavoro',
    description: 'Buste paga e carriera',
    icon: Briefcase,
    iconBoxClass: 'bg-orange-500/12 text-orange-600 dark:bg-orange-400/15 dark:text-orange-300',
  },
  {
    id: 'macchina',
    label: 'Macchina',
    description: 'Spese, RCA e tagliandi',
    icon: Car,
    iconBoxClass: 'bg-blue-500/12 text-blue-600 dark:bg-blue-400/15 dark:text-blue-300',
  },
  {
    id: 'mappa',
    label: 'Mappa',
    description: 'Planimetria 2D e modello 3D',
    icon: MapIcon,
    iconBoxClass: 'bg-indigo-500/12 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-300',
  },
  {
    id: 'mappa2',
    label: 'Mappa 2',
    description: 'Modello 3D camere e misure',
    icon: Box,
    iconBoxClass: 'bg-amber-500/12 text-amber-600 dark:bg-amber-400/15 dark:text-amber-300',
  },
  {
    id: 'panoramica',
    label: 'Panoramica',
    description: 'Riepilogo casa',
    icon: LayoutDashboard,
    iconBoxClass: 'bg-sky-500/12 text-sky-600 dark:bg-sky-400/15 dark:text-sky-300',
  },
  {
    id: 'ricerche',
    label: 'Prodotti',
    description: 'Ricerche e prezzi',
    icon: ShoppingBag,
    iconBoxClass: 'bg-fuchsia-500/12 text-fuchsia-600 dark:bg-fuchsia-400/15 dark:text-fuchsia-300',
  },
  {
    id: 'ricette',
    label: 'Ricette',
    description: 'Piatti, foto e link',
    icon: ChefHat,
    iconBoxClass: 'bg-amber-500/12 text-amber-600 dark:bg-amber-400/15 dark:text-amber-300',
  },
  {
    id: 'vinted',
    label: 'Vinted',
    description: 'Vendite e spedizioni',
    icon: Tag,
    iconBoxClass: 'bg-pink-500/12 text-pink-600 dark:bg-pink-400/15 dark:text-pink-300',
  },
  {
    id: 'pasticci',
    label: 'Pasticci',
    description: 'Episodi di Roberta',
    icon: Laugh,
    iconBoxClass: 'bg-rose-500/12 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300',
  },
] satisfies LauncherTile[]).sort((a, b) =>
  a.label.localeCompare(b.label, 'it', { sensitivity: 'base' })
);

export function HomeBaseView({
  onNavigate,
  onOpenStartPageSettings,
  groceryToBuyCount,
  dueRemindersCount,
  startSection,
}: HomeBaseViewProps) {
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 767px)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  if (isMobileViewport) {
    return (
      <HomeBaseMobileView
        onNavigate={onNavigate}
        onOpenStartPageSettings={onOpenStartPageSettings}
        groceryToBuyCount={groceryToBuyCount}
        dueRemindersCount={dueRemindersCount}
        startSection={startSection}
      />
    );
  }

  const goTo = (section: NavSection) => {
    triggerHaptic('selection');
    onNavigate(section);
  };

  const grocerySubtitle =
    groceryToBuyCount > 0
      ? `${groceryToBuyCount} ${groceryToBuyCount === 1 ? 'articolo' : 'articoli'} in lista`
      : 'Lista e prezzi supermercati';

  const remindersSubtitle =
    dueRemindersCount > 0
      ? `${dueRemindersCount} in scadenza oggi`
      : 'Scadenze e avvisi casa';

  const startSectionLabel = START_SECTION_LABELS[startSection] || 'Pagina Base';

  return (
    <div className="max-w-5xl mx-auto space-y-5 sm:space-y-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-4">
      <div className="flex items-center justify-between gap-3 pt-0.5">
        <div className="min-w-0">
          <h1 className="text-[22px] sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-stone-100 [text-wrap:balance]">
            Scegli dove andare
          </h1>
        </div>

        <button
          type="button"
          title="Scegli la pagina da aprire all'avvio su questo dispositivo"
          onClick={() => {
            if (onOpenStartPageSettings) {
              triggerHaptic('selection');
              onOpenStartPageSettings();
            } else {
              goTo('impostazioni');
            }
          }}
          className="min-h-[44px] px-3 py-1.5 rounded-xl border border-stone-200/90 dark:border-white/[0.1] bg-white/90 hover:bg-white dark:bg-white/[0.05] dark:hover:bg-white/[0.09] text-left inline-flex items-center gap-2 transition-colors shrink-0 active:scale-[0.98]"
        >
          <Settings className="w-4 h-4 shrink-0 text-brand-600 dark:text-brand-400" />
          <span className="flex flex-col leading-tight min-w-0">
            <span className="text-[10px] font-medium text-slate-500 dark:text-stone-400 whitespace-nowrap">
              All&apos;avvio apre
            </span>
            <span className="text-xs font-bold text-slate-800 dark:text-stone-100 truncate max-w-[125px] sm:max-w-[180px]">
              {startSectionLabel}
            </span>
          </span>
        </button>
      </div>

      {/* Azioni quotidiane principali */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => goTo('spesa')}
          className="group min-h-[84px] p-4 rounded-2xl border border-emerald-500/25 dark:border-emerald-400/25 bg-white/95 hover:bg-white dark:bg-white/[0.05] dark:hover:bg-white/[0.08] text-left flex items-center justify-between gap-3.5 transition-all active:scale-[0.985]"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:bg-emerald-400/18 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <ShoppingCart className="w-6 h-6" strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <div className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
                Spesa
              </div>
              <div className="text-xs text-slate-600 dark:text-stone-400 truncate tabular-nums mt-0.5">
                {grocerySubtitle}
              </div>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-400 dark:text-stone-500 group-hover:translate-x-0.5 transition-transform shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => goTo('promemoria')}
          className={`group min-h-[84px] p-4 rounded-2xl border text-left flex items-center justify-between gap-3.5 transition-all active:scale-[0.985] ${
            dueRemindersCount > 0
              ? 'border-amber-500/35 dark:border-amber-400/35 bg-white/95 hover:bg-white dark:bg-white/[0.05] dark:hover:bg-white/[0.08]'
              : 'border-stone-200/90 dark:border-white/[0.09] bg-white/95 hover:bg-white dark:bg-white/[0.04] dark:hover:bg-white/[0.07]'
          }`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <span
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                dueRemindersCount > 0
                  ? 'bg-amber-500/18 text-amber-600 dark:bg-amber-400/20 dark:text-amber-300'
                  : 'bg-amber-500/12 text-amber-600 dark:bg-amber-400/15 dark:text-amber-300'
              }`}
            >
              <BellRing className="w-6 h-6" strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <div className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
                Promemoria
              </div>
              <div
                className={`text-xs truncate tabular-nums mt-0.5 ${
                  dueRemindersCount > 0
                    ? 'font-semibold text-amber-700 dark:text-amber-300'
                    : 'text-slate-600 dark:text-stone-400'
                }`}
              >
                {remindersSubtitle}
              </div>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-400 dark:text-stone-500 group-hover:translate-x-0.5 transition-transform shrink-0" />
        </button>
      </div>

      {/* Tutte le altre sezioni */}
      <div className="space-y-2.5">
        <h2 className="text-xs font-semibold text-slate-500 dark:text-stone-400 px-0.5">
          Tutte le sezioni
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
          {OTHER_SECTIONS.map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => goTo(tile.id)}
                className="group min-h-[96px] p-3.5 sm:p-4 rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white/95 hover:bg-white dark:bg-white/[0.04] dark:hover:bg-white/[0.08] text-left flex flex-col justify-between gap-2.5 transition-all active:scale-[0.97]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${tile.iconBoxClass}`}
                  >
                    <Icon className="w-5 h-5" strokeWidth={2} />
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-300 dark:text-stone-600 group-hover:text-slate-500 dark:group-hover:text-stone-400 group-hover:translate-x-0.5 transition-all shrink-0" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
                    {tile.label}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate mt-0.5">
                    {tile.description}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
