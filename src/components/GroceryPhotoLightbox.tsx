import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Pencil, X } from 'lucide-react';
import { GroceryProductArt } from './GroceryProductArt';

export interface GroceryPhotoPreviewTarget {
  name: string;
  category: string;
  photoDataUrl: string;
  subtitle?: string;
  onEdit?: () => void;
}

interface GroceryPhotoLightboxProps {
  target: GroceryPhotoPreviewTarget | null;
  onClose: () => void;
}

export const GroceryPhotoLightbox: React.FC<GroceryPhotoLightboxProps> = ({
  target,
  onClose,
}) => {
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const touchStartYRef = useRef<number | null>(null);
  const touchStartTimeRef = useRef(0);
  const backdropPressRef = useRef(false);

  useEffect(() => {
    setDragY(0);
    setDragging(false);
    touchStartYRef.current = null;
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [target, onClose]);

  if (!target) return null;

  const lightboxNode = (
    <div
      onPointerDown={(e) => {
        backdropPressRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (backdropPressRef.current && e.target === e.currentTarget) {
          onClose();
        }
        backdropPressRef.current = false;
      }}
      style={dragY > 0 ? { opacity: Math.max(0.35, 1 - dragY / 360) } : undefined}
      className="fixed inset-0 z-[95] flex items-center justify-center bg-stone-950/85 backdrop-blur-md pt-[max(0.75rem,calc(env(safe-area-inset-top)+0.5rem))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:p-6"
    >
      <div
        onTouchStart={(e) => {
          if (e.touches.length !== 1) return;
          touchStartYRef.current = e.touches[0].clientY;
          touchStartTimeRef.current = Date.now();
          setDragging(true);
        }}
        onTouchMove={(e) => {
          if (touchStartYRef.current === null) return;
          const delta = e.touches[0].clientY - touchStartYRef.current;
          setDragY(delta > 0 ? Math.min(delta, 280) : 0);
        }}
        onTouchEnd={() => {
          if (touchStartYRef.current === null) {
            setDragging(false);
            setDragY(0);
            return;
          }
          const elapsed = Math.max(1, Date.now() - touchStartTimeRef.current);
          const velocity = dragY / elapsed;
          const shouldClose = dragY > 64 || (dragY > 24 && velocity > 0.35);
          touchStartYRef.current = null;
          setDragging(false);
          if (shouldClose) {
            onClose();
          } else {
            setDragY(0);
          }
        }}
        style={dragY > 0 ? { transform: `translateY(${dragY}px)` } : undefined}
        className={`w-full max-w-lg max-h-full rounded-3xl bg-white dark:bg-spesa-card border border-stone-200/80 dark:border-spesa-border-strong/80 shadow-2xl overflow-hidden flex flex-col ${
          dragging ? '' : 'transition-transform duration-200 ease-out'
        }`}
      >
        <div className="px-4 py-3 border-b border-stone-200 dark:border-spesa-border flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <GroceryProductArt
              name={target.name}
              category={target.category}
              className="w-8 h-8"
            />
            <div className="min-w-0">
              <div className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate">
                {target.name}
              </div>
              <div className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                {target.subtitle || target.category}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {target.onEdit && (
              <button
                type="button"
                onClick={() => {
                  const editFn = target.onEdit;
                  onClose();
                  editFn?.();
                }}
                aria-label={`Modifica ${target.name}`}
                className="min-h-[44px] px-3 rounded-xl text-[13px] font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-500/15 inline-flex items-center gap-1.5"
              >
                <Pencil className="w-4 h-4" />
                <span>Modifica</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Chiudi anteprima foto"
              className="min-w-[44px] min-h-[44px] -mr-1 inline-flex items-center justify-center rounded-xl text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-spesa-subtle"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-3 sm:p-4 bg-stone-100 dark:bg-spesa-canvas flex-1 min-h-0 flex items-center justify-center overflow-hidden">
          <img
            src={target.photoDataUrl}
            alt={target.name}
            draggable={false}
            className="max-h-[min(70dvh,100%)] w-auto max-w-full object-contain rounded-2xl shadow-lg select-none"
          />
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(lightboxNode, document.body)
    : lightboxNode;
};
