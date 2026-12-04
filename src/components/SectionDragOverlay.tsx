import React from 'react';
import { createPortal } from 'react-dom';
import { GripVertical } from 'lucide-react';
import { ReorderableDragState } from '../hooks/useReorderableSections';

export interface DragOverlaySectionMeta {
  title: string;
  subtitle?: string;
  count?: number | string;
  icon: React.ReactNode;
  iconSurfaceClass?: string;
}

interface SectionDragOverlayProps<T extends string> {
  dragState: ReorderableDragState<T> | null;
  visibleIds: readonly T[];
  sectionMetaMap: Record<T, DragOverlaySectionMeta>;
  initialIndex: number;
  slotPitch: number;
  getDragSlotRef: (id: T) => (el: HTMLDivElement | null) => void;
}

export function SectionDragOverlay<T extends string>({
  dragState,
  visibleIds,
  sectionMetaMap,
  initialIndex,
  slotPitch,
  getDragSlotRef,
}: SectionDragOverlayProps<T>) {
  if (!dragState || visibleIds.length < 2) return null;

  const content = (
    <div className="fixed inset-0 z-[92] flex items-center justify-center p-3 sm:p-4 bg-slate-950/65 backdrop-blur-xs select-none touch-none">
      <div className="w-full max-w-md space-y-2.5">
        <div className="text-center text-xs font-semibold text-white/95 px-3">
          Sposta su o giù e rilascia per salvare l’ordine delle sezioni
        </div>
        <div className="space-y-2.5 max-h-[75dvh] overflow-y-auto overflow-x-hidden px-3.5 py-3">
          {visibleIds.map((secId, visIdx) => {
            const meta = sectionMetaMap[secId];
            if (!meta) return null;
            const isDragging = secId === dragState.sectionId;
            const pitch = slotPitch || 72;
            const rawOffset = isDragging
              ? dragState.currentY - dragState.startY - (visIdx - initialIndex) * pitch
              : 0;
            const minOffset = visIdx === 0 ? -Math.round(pitch * 0.45) : -240;
            const maxOffset =
              visIdx === visibleIds.length - 1 ? Math.round(pitch * 0.45) : 240;
            const clampedOffset = Math.max(minOffset, Math.min(maxOffset, rawOffset));

            return (
              <div
                key={`sec-drag-slot-${secId}`}
                ref={getDragSlotRef(secId)}
                style={
                  isDragging
                    ? { transform: `translate3d(0, ${clampedOffset}px, 0) scale(1.015)` }
                    : undefined
                }
                className={`rounded-2xl border px-3.5 py-3 flex items-center justify-between gap-3 transition-shadow ${
                  isDragging
                    ? 'relative z-20 bg-white dark:bg-slate-900 border-brand-500 ring-2 ring-brand-500/40 shadow-xl'
                    : 'bg-white/95 dark:bg-slate-900/95 border-slate-200 dark:border-slate-800 opacity-85 transition-transform duration-150'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      meta.iconSurfaceClass || 'bg-sky-500/10 text-sky-600 dark:text-sky-400'
                    }`}
                  >
                    {meta.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      {meta.title}
                      {meta.count !== undefined && meta.count !== '' && (
                        <span className="font-mono text-xs font-normal text-slate-500 dark:text-slate-400 tabular-nums ml-1.5">
                          ({meta.count})
                        </span>
                      )}
                    </div>
                    {meta.subtitle && (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {meta.subtitle}
                      </div>
                    )}
                  </div>
                </div>
                <GripVertical
                  className={`w-4 h-4 shrink-0 ${
                    isDragging
                      ? 'text-brand-600 dark:text-brand-400'
                      : 'text-slate-300 dark:text-slate-600'
                  }`}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(content, document.body);
  }
  return content;
}
