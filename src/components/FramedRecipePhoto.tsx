import React, { useRef, useState } from 'react';
import { Move } from 'lucide-react';
import { RecipePhotoFraming } from '../types/home';

interface FramedRecipePhotoProps {
  src: string;
  alt: string;
  framing?: RecipePhotoFraming;
  className?: string;
  imgClassName?: string;
  interactive?: boolean;
  onChangeFraming?: (next: RecipePhotoFraming) => void;
  onError?: () => void;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function normalizeRecipeFraming(framing?: RecipePhotoFraming): RecipePhotoFraming {
  return {
    x: clamp(typeof framing?.x === 'number' && Number.isFinite(framing.x) ? framing.x : 50, 0, 100),
    y: clamp(typeof framing?.y === 'number' && Number.isFinite(framing.y) ? framing.y : 50, 0, 100),
    zoom: clamp(
      typeof framing?.zoom === 'number' && Number.isFinite(framing.zoom) ? framing.zoom : 1,
      1,
      2.6
    ),
  };
}

export const FramedRecipePhoto: React.FC<FramedRecipePhotoProps> = ({
  src,
  alt,
  framing,
  className = 'w-full h-full',
  imgClassName = '',
  interactive = false,
  onChangeFraming,
  onError,
}) => {
  const safe = normalizeRecipeFraming(framing);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{
    pointerId: number;
    clientX: number;
    clientY: number;
    startX: number;
    startY: number;
  } | null>(null);
  const [dragging, setDragging] = useState(false);

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!interactive || !onChangeFraming) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      pointerId: e.pointerId,
      clientX: e.clientX,
      clientY: e.clientY,
      startX: safe.x,
      startY: safe.y,
    };
    setDragging(true);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!interactive || !onChangeFraming || !dragStartRef.current) return;
    if (dragStartRef.current.pointerId !== e.pointerId) return;
    const rect = containerRef.current?.getBoundingClientRect();
    const width = Math.max(120, rect?.width || 240);
    const height = Math.max(120, rect?.height || 240);
    const dx = e.clientX - dragStartRef.current.clientX;
    const dy = e.clientY - dragStartRef.current.clientY;
    const sensitivity = 1 / Math.max(0.7, safe.zoom * 0.85);
    const nextX = clamp(
      Math.round((dragStartRef.current.startX - (dx / width) * 100 * sensitivity) * 10) / 10,
      0,
      100
    );
    const nextY = clamp(
      Math.round((dragStartRef.current.startY - (dy / height) * 100 * sensitivity) * 10) / 10,
      0,
      100
    );
    onChangeFraming({ x: nextX, y: nextY, zoom: safe.zoom });
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (dragStartRef.current?.pointerId === e.pointerId) {
      dragStartRef.current = null;
      setDragging(false);
    }
  }

  return (
    <div
      ref={containerRef}
      data-no-sheet-swipe={interactive ? 'true' : undefined}
      onPointerDown={interactive ? handlePointerDown : undefined}
      onPointerMove={interactive ? handlePointerMove : undefined}
      onPointerUp={interactive ? handlePointerUp : undefined}
      onPointerCancel={interactive ? handlePointerUp : undefined}
      className={`relative overflow-hidden select-none bg-stone-100 dark:bg-slate-900 ${
        interactive ? 'touch-none cursor-grab active:cursor-grabbing' : ''
      } ${className}`}
    >
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        draggable={false}
        onError={onError}
        className={`w-full h-full object-cover pointer-events-none ${
          dragging ? '' : 'transition-transform duration-150'
        } ${imgClassName}`}
        style={{
          objectPosition: `${safe.x}% ${safe.y}%`,
          transformOrigin: `${safe.x}% ${safe.y}%`,
          transform: safe.zoom > 1.005 ? `scale(${safe.zoom})` : undefined,
        }}
      />

      {interactive && (
        <span className="pointer-events-none absolute top-2 left-2 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/60 backdrop-blur-xs text-white text-[10px] font-medium">
          <Move className="w-2.5 h-2.5" />
          <span>Trascina per centrare</span>
        </span>
      )}
    </div>
  );
};
