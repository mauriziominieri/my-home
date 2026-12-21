import React, { useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Layers } from 'lucide-react';
import {
  formatMappaMeasurement,
  type MappaFurnitureGroup,
  type MappaFurnitureItem,
} from '../utils/mappaModel';

const CAMERA_SLOTS: Record<string, { order: number; label: string }> = {
  furn_salone_telecamera: { order: 0, label: 'Salone' },
  furn_rob_telecamera: { order: 1, label: 'Roberta' },
  furn_mat_telecamera: { order: 2, label: 'Matrimoniale' },
  furn_mau_telecamera: { order: 3, label: 'Maurizio' },
};

const AWNING_SLOTS: Record<string, { order: number; label: string }> = {
  furn_tovest_tenda_1: { order: 0, label: '1 · Nord' },
  furn_tovest_tenda_2: { order: 1, label: '2 · Centro' },
  furn_tovest_tenda_3: { order: 2, label: '3 · Salone' },
  furn_tovest_tenda_4: { order: 3, label: '4 · Sud-Ovest' },
};

function stripCountSuffix(label: string): string {
  return label.replace(/\s*\(×\d+\)\s*$/u, '').trim();
}

interface MappaGroupSwitcherProps {
  group: MappaFurnitureGroup;
  members: MappaFurnitureItem[];
  activeFurnitureId: string;
  onSelect: (member: MappaFurnitureItem) => void;
}

export const MappaGroupSwitcher: React.FC<MappaGroupSwitcherProps> = ({
  group,
  members,
  activeFurnitureId,
  onSelect,
}) => {
  const [expandedGroupIds, setExpandedGroupIds] = useState<Record<string, boolean>>({});

  if (members.length === 0) return null;

  const cleanTitle = stripCountSuffix(group.label);

  // 1) Telecamerine: symmetric 4-segment bar ordered South → North, no repeated dimensions
  if (group.id === 'group_telecamerina') {
    const ordered = [...members].sort(
      (a, b) => (CAMERA_SLOTS[a.id]?.order ?? 99) - (CAMERA_SLOTS[b.id]?.order ?? 99)
    );
    const sample = ordered[0];
    const allSameSize = ordered.every(
      (m) => m.widthM === sample.widthM && m.depthM === sample.depthM
    );

    return (
      <div className="pt-1 border-t border-slate-200/80 dark:border-white/10 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 min-w-0">
            <Layers className="w-3 h-3 text-indigo-500 shrink-0" />
            <span className="text-[10.5px] font-semibold text-slate-700 dark:text-stone-200 truncate">
              {cleanTitle}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-stone-600 text-[10.5px]">
              ·
            </span>
            <span className="text-[10.5px] text-slate-500 dark:text-stone-400 whitespace-nowrap">
              {ordered.length} stanze · Sud → Nord
            </span>
          </div>
          {allSameSize && (
            <span className="text-[10px] font-mono tabular-nums text-slate-400 dark:text-stone-500 whitespace-nowrap shrink-0">
              {formatMappaMeasurement(sample.widthM)} × {formatMappaMeasurement(sample.depthM)}
            </span>
          )}
        </div>

        <div
          role="group"
          aria-label={`Seleziona posizione ${cleanTitle}`}
          className="grid grid-cols-2 sm:grid-cols-4 gap-0.5 p-0.5 rounded-md bg-slate-100/90 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/10"
        >
          {ordered.map((member) => {
            const isSel = member.id === activeFurnitureId;
            const slotLabel = CAMERA_SLOTS[member.id]?.label ?? member.roomName;
            return (
              <button
                key={member.id}
                type="button"
                aria-pressed={isSel}
                onClick={() => onSelect(member)}
                title={`${member.label} · ${member.roomName}`}
                className={`min-h-[26px] px-2 py-0.5 rounded text-[11px] font-medium transition-colors duration-150 whitespace-nowrap truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${
                  isSel
                    ? 'bg-indigo-600 text-white font-semibold shadow-sm'
                    : 'text-slate-700 dark:text-stone-300 hover:bg-white/80 dark:hover:bg-white/10 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {slotLabel}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // 2) Tende da sole: symmetric 4-column segmented bar ordered Nord → Sud with clean width below
  if (group.id === 'group_tende_sole') {
    const ordered = [...members].sort(
      (a, b) => (AWNING_SLOTS[a.id]?.order ?? 99) - (AWNING_SLOTS[b.id]?.order ?? 99)
    );

    return (
      <div className="pt-2 border-t border-slate-200/80 dark:border-white/10 space-y-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Layers className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
          <span className="text-[11px] font-semibold text-slate-700 dark:text-stone-200 truncate">
            {cleanTitle}
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-stone-600 text-[11px]">
            ·
          </span>
          <span className="text-[11px] text-slate-500 dark:text-stone-400 whitespace-nowrap">
            {ordered.length} campate · Nord → Sud
          </span>
        </div>

        <div
          role="group"
          aria-label={`Seleziona ${cleanTitle}`}
          className="grid grid-cols-2 sm:grid-cols-4 gap-0.5 p-0.5 rounded-lg bg-slate-100/90 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/10"
        >
          {ordered.map((member) => {
            const isSel = member.id === activeFurnitureId;
            const slotLabel = AWNING_SLOTS[member.id]?.label ?? member.label;
            return (
              <button
                key={member.id}
                type="button"
                aria-pressed={isSel}
                onClick={() => onSelect(member)}
                title={`${member.label} · ${formatMappaMeasurement(member.widthM)} × ${formatMappaMeasurement(member.depthM)}`}
                className={`min-h-[42px] px-2 py-1.5 rounded-md transition-colors duration-150 flex flex-col items-center justify-center gap-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${
                  isSel
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-700 dark:text-stone-300 hover:bg-white/80 dark:hover:bg-white/10 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <span className={`text-[11.5px] leading-tight whitespace-nowrap ${isSel ? 'font-semibold' : 'font-medium'}`}>
                  {slotLabel}
                </span>
                <span
                  className={`text-[10px] font-mono tabular-nums leading-none whitespace-nowrap ${
                    isSel ? 'text-indigo-100' : 'text-slate-400 dark:text-stone-500'
                  }`}
                >
                  L {formatMappaMeasurement(member.widthM)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // 3) Composed sets (Cucina Veneta, Febal Casa, etc.):
  //    Clean header with stepper + collapsible structured 2/3-col grid (collapsed by default when > 6 items)
  const isLargeGroup = members.length > 6;
  const isExpanded = expandedGroupIds[group.id] ?? !isLargeGroup;
  const activeIdx = Math.max(
    0,
    members.findIndex((m) => m.id === activeFurnitureId)
  );
  const goPrev = () => {
    const prevIdx = (activeIdx - 1 + members.length) % members.length;
    onSelect(members[prevIdx]);
  };
  const goNext = () => {
    const nextIdx = (activeIdx + 1) % members.length;
    onSelect(members[nextIdx]);
  };
  const toggleExpanded = () => {
    setExpandedGroupIds((prev) => ({
      ...prev,
      [group.id]: !(prev[group.id] ?? !isLargeGroup),
    }));
  };

  return (
    <div className="pt-1 border-t border-slate-200/80 dark:border-white/10 space-y-1">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 min-w-0">
          <Layers className="w-3 h-3 text-indigo-500 shrink-0" />
          <span className="text-[10.5px] font-semibold text-slate-700 dark:text-stone-200 truncate">
            {cleanTitle}
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-stone-600 text-[10.5px]">
            ·
          </span>
          <span className="text-[10.5px] text-slate-500 dark:text-stone-400 tabular-nums whitespace-nowrap shrink-0">
            {activeIdx + 1}/{members.length}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <div className="inline-flex items-center rounded border border-slate-200 dark:border-white/10 bg-slate-50/90 dark:bg-white/[0.04] overflow-hidden">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Modulo precedente"
              title="Modulo precedente"
              className="w-6 h-5 inline-flex items-center justify-center text-slate-600 dark:text-stone-300 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500/60"
            >
              <ChevronLeft className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Modulo successivo"
              title="Modulo successivo"
              className="w-6 h-5 border-l border-slate-200 dark:border-white/10 inline-flex items-center justify-center text-slate-600 dark:text-stone-300 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500/60"
            >
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>

          <button
            type="button"
            onClick={toggleExpanded}
            aria-expanded={isExpanded}
            className="h-5 px-1.5 rounded border border-slate-200 dark:border-white/10 bg-slate-50/90 dark:bg-white/[0.04] hover:bg-slate-200/70 dark:hover:bg-white/10 text-[10.5px] font-medium text-slate-700 dark:text-stone-200 inline-flex items-center gap-0.5 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
          >
            <span>{isExpanded ? 'Chiudi' : 'Tutti'}</span>
            <ChevronDown
              className={`w-2.5 h-2.5 transition-transform duration-150 ${
                isExpanded ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {isExpanded && (
        <div
          role="group"
          aria-label={`Moduli di ${cleanTitle}`}
          className={
            members.length <= 5
              ? 'flex flex-nowrap sm:grid sm:grid-cols-5 gap-0.5 p-0.5 rounded-md bg-slate-100/90 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/10 overflow-x-auto'
              : 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1 max-h-[112px] overflow-y-auto pr-0.5'
          }
        >
          {members.map((member) => {
            const isSel = member.id === activeFurnitureId;
            const label =
              member.id === 'furn_salone_madia'
                ? 'Madia'
                : member.id === 'furn_salone_cassettoni'
                  ? 'Cassettoni'
                  : member.id === 'furn_salone_pensili_tv'
                    ? 'Pensili TV'
                    : member.id === 'furn_mat_letto'
                      ? 'Letto'
                      : member.id === 'furn_mat_armadio'
                        ? 'Armadio'
                        : (member.groupRoleLabel ?? member.label);
            return (
              <button
                key={member.id}
                type="button"
                aria-pressed={isSel}
                onClick={() => onSelect(member)}
                title={`${member.label} · ${formatMappaMeasurement(member.widthM)} × ${formatMappaMeasurement(member.kind === 'curtain' ? member.heightM : member.depthM)}`}
                className={
                  members.length <= 5
                    ? `flex-1 min-w-fit min-h-[25px] px-1.5 py-0.5 rounded text-[11px] font-medium transition-colors duration-150 whitespace-nowrap text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${
                        isSel
                          ? 'bg-indigo-600 text-white font-semibold shadow-sm'
                          : 'text-slate-700 dark:text-stone-300 hover:bg-white/80 dark:hover:bg-white/10 hover:text-slate-950 dark:hover:text-white'
                      }`
                    : `min-h-[24px] px-1.5 py-0.5 rounded border text-center transition-colors duration-150 flex items-center justify-center min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${
                        isSel
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                          : 'bg-slate-50/90 dark:bg-white/[0.04] border-slate-200/90 dark:border-white/10 text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/[0.08] hover:border-slate-300 dark:hover:border-white/20'
                      }`
                }
              >
                <span className={`text-[10.5px] truncate min-w-0 ${isSel ? 'font-semibold' : 'font-medium'}`}>
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
