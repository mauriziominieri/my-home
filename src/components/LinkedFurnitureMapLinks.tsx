import React from 'react';
import { MapPin } from 'lucide-react';
import type { MappaRoomId } from '../utils/mappaModel';

export interface MappaLinkableTarget {
  id: string;
  label: string;
  roomId: MappaRoomId;
  roomName: string;
  groupId?: string;
  groupRoleLabel?: string;
}

const CAMERA_ORDER: Record<string, { order: number; shortLabel: string }> = {
  furn_salone_telecamera: { order: 0, shortLabel: 'Salone' },
  furn_rob_telecamera: { order: 1, shortLabel: 'Roberta' },
  furn_mat_telecamera: { order: 2, shortLabel: 'Matrimoniale' },
  furn_mau_telecamera: { order: 3, shortLabel: 'Maurizio' },
};

const AWNING_ORDER: Record<string, { order: number; shortLabel: string }> = {
  furn_tovest_tenda_1: { order: 0, shortLabel: '1' },
  furn_tovest_tenda_2: { order: 1, shortLabel: '2' },
  furn_tovest_tenda_3: { order: 2, shortLabel: '3' },
  furn_tovest_tenda_4: { order: 3, shortLabel: '4' },
};

const FEBAL_ORDER: Record<string, { order: number; shortLabel: string }> = {
  furn_salone_madia: { order: 0, shortLabel: 'Madia' },
  furn_salone_cassettoni: { order: 1, shortLabel: 'Cassettoni' },
  furn_salone_pensili_tv: { order: 2, shortLabel: 'Pensili TV' },
  furn_mat_letto: { order: 3, shortLabel: 'Letto' },
  furn_mat_armadio: { order: 4, shortLabel: 'Armadio' },
};

function formatShortMapItemLabel(
  item: MappaLinkableTarget,
  idx: number,
  allNumeric: boolean
): string {
  if (allNumeric) return String(idx + 1);
  if (CAMERA_ORDER[item.id]) return CAMERA_ORDER[item.id].shortLabel;
  if (AWNING_ORDER[item.id]) return AWNING_ORDER[item.id].shortLabel;
  if (FEBAL_ORDER[item.id]) return FEBAL_ORDER[item.id].shortLabel;
  return item.groupRoleLabel || item.roomName || String(idx + 1);
}

function sortLinkedFurnitureItems(items: MappaLinkableTarget[]): {
  sorted: MappaLinkableTarget[];
  allNumeric: boolean;
} {
  if (items.length <= 1) return { sorted: items, allNumeric: false };
  const allCameras = items.every((i) => i.groupId === 'group_telecamerina' || i.id in CAMERA_ORDER);
  if (allCameras) {
    return {
      sorted: [...items].sort(
        (a, b) => (CAMERA_ORDER[a.id]?.order ?? 99) - (CAMERA_ORDER[b.id]?.order ?? 99)
      ),
      allNumeric: false,
    };
  }
  const allAwnings = items.every((i) => i.groupId === 'group_tende_sole' || i.id in AWNING_ORDER);
  if (allAwnings) {
    return {
      sorted: [...items].sort(
        (a, b) => (AWNING_ORDER[a.id]?.order ?? 99) - (AWNING_ORDER[b.id]?.order ?? 99)
      ),
      allNumeric: true,
    };
  }
  const allFebal = items.every((i) => i.groupId === 'group_febal' || i.id in FEBAL_ORDER);
  if (allFebal) {
    return {
      sorted: [...items].sort(
        (a, b) => (FEBAL_ORDER[a.id]?.order ?? 99) - (FEBAL_ORDER[b.id]?.order ?? 99)
      ),
      allNumeric: false,
    };
  }
  const uniqueRooms = new Set(items.map((i) => i.roomId));
  return {
    sorted: items,
    allNumeric: uniqueRooms.size < items.length,
  };
}

interface LinkedFurnitureMapLinksProps {
  items: MappaLinkableTarget[];
  onSelect: (furnitureId: string) => void;
  variant?: 'desktop' | 'mobile-card' | 'mobile-detail';
  stopPropagation?: boolean;
}

export const LinkedFurnitureMapLinks: React.FC<LinkedFurnitureMapLinksProps> = ({
  items,
  onSelect,
  variant = 'desktop',
  stopPropagation = false,
}) => {
  if (!items || items.length === 0) return null;

  const handleClick = (e: React.MouseEvent, furnitureId: string) => {
    if (stopPropagation) e.stopPropagation();
    onSelect(furnitureId);
  };

  if (items.length === 1) {
    const furn = items[0];
    const singleCls =
      variant === 'mobile-card'
        ? 'min-h-[28px] inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/90 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/35 text-[11px] font-semibold active:scale-[0.98] transition-all'
        : variant === 'mobile-detail'
          ? 'min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 dark:bg-indigo-500/15 dark:hover:bg-indigo-500/25 dark:text-indigo-200 dark:border-indigo-500/35 text-xs font-semibold transition-colors'
          : 'inline-flex items-center justify-center gap-1 min-h-[40px] sm:min-h-0 px-2.5 py-2 sm:px-2 sm:py-1.5 text-xs sm:text-[11px] font-semibold text-indigo-700 hover:text-indigo-900 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 dark:text-indigo-300 dark:hover:text-indigo-200 dark:bg-indigo-500/15 dark:hover:bg-indigo-500/25 dark:border-indigo-500/35 rounded-lg transition-colors whitespace-nowrap';

    return (
      <button
        type="button"
        onClick={(e) => handleClick(e, furn.id)}
        title={`Mostra "${furn.label}" nella mappa della casa`}
        className={singleCls}
      >
        <MapPin
          className={
            variant === 'mobile-card'
              ? 'w-3 h-3 shrink-0'
              : variant === 'mobile-detail'
                ? 'w-3.5 h-3.5 shrink-0'
                : 'w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0'
          }
        />
        <span>Mappa</span>
      </button>
    );
  }

  const { sorted, allNumeric } = sortLinkedFurnitureItems(items);
  const wrapperCls =
    variant === 'mobile-card'
      ? 'inline-flex flex-wrap items-stretch rounded-lg border border-indigo-200/90 dark:border-indigo-500/35 bg-indigo-50/75 dark:bg-indigo-500/10 overflow-hidden max-w-full'
      : variant === 'mobile-detail'
        ? 'inline-flex flex-wrap items-stretch rounded-xl border border-indigo-200 dark:border-indigo-500/35 bg-indigo-50/75 dark:bg-indigo-500/10 overflow-hidden max-w-full'
        : 'inline-flex flex-wrap items-stretch rounded-lg border border-indigo-200 dark:border-indigo-500/35 bg-indigo-50/70 dark:bg-indigo-500/10 overflow-hidden max-w-full';

  const prefixCls =
    variant === 'mobile-card'
      ? 'inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-100/70 dark:bg-indigo-500/20 border-r border-indigo-200/90 dark:border-indigo-500/35 shrink-0'
      : variant === 'mobile-detail'
        ? 'inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-indigo-800 dark:text-indigo-200 bg-indigo-100/75 dark:bg-indigo-500/20 border-r border-indigo-200 dark:border-indigo-500/35 shrink-0'
        : 'inline-flex items-center gap-1 px-2 py-1.5 text-xs sm:text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-100/70 dark:bg-indigo-500/20 border-r border-indigo-200 dark:border-indigo-500/35 shrink-0';

  const segBtnCls =
    variant === 'mobile-card'
      ? 'min-h-[28px] px-2 py-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 active:bg-indigo-200/80 dark:active:bg-indigo-500/35 transition-colors whitespace-nowrap'
      : variant === 'mobile-detail'
        ? 'min-h-[36px] px-2.5 py-1.5 text-xs font-semibold text-indigo-800 dark:text-indigo-100 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 active:bg-indigo-200/80 dark:active:bg-indigo-500/35 transition-colors whitespace-nowrap'
        : 'min-h-[36px] sm:min-h-0 px-2.5 sm:px-2 py-1.5 text-xs sm:text-[11px] font-semibold text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 hover:text-indigo-950 dark:hover:text-white transition-colors whitespace-nowrap';

  return (
    <div
      className={wrapperCls}
      role="group"
      aria-label="Posizioni sulla mappa"
      onClick={stopPropagation ? (e) => e.stopPropagation() : undefined}
    >
      <span className={prefixCls}>
        <MapPin
          className={
            variant === 'mobile-card'
              ? 'w-3 h-3 shrink-0'
              : variant === 'mobile-detail'
                ? 'w-3.5 h-3.5 shrink-0'
                : 'w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0'
          }
        />
        <span>Mappa</span>
      </span>
      {sorted.map((furn, idx) => {
        const shortLabel = formatShortMapItemLabel(furn, idx, allNumeric);
        return (
          <button
            key={furn.id}
            type="button"
            onClick={(e) => handleClick(e, furn.id)}
            title={`Mostra "${furn.label}" (${furn.roomName}) nella mappa della casa`}
            className={`${segBtnCls} ${
              idx > 0 ? 'border-l border-indigo-200/80 dark:border-indigo-500/30' : ''
            } ${allNumeric ? 'min-w-[28px] tabular-nums' : ''}`}
          >
            {shortLabel}
          </button>
        );
      })}
    </div>
  );
};
