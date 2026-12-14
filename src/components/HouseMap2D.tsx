import React, { useMemo, useRef, useState } from 'react';
import { Eye, Layers, Maximize2, Minus, Plus, RotateCcw } from 'lucide-react';
import {
  FLOORPLAN_BOUNDS,
  FLOORPLAN_DOORS,
  FLOORPLAN_FURNITURE,
  FLOORPLAN_NO_GO_ZONES,
  FLOORPLAN_ROBOT_DOCK,
  FLOORPLAN_ROBOT_POSITION,
  FLOORPLAN_ROOMS,
  FLOORPLAN_RUG,
  FLOORPLAN_WALLS,
  FloorPlanRoomId,
  ROBOT_ORIGINAL_MAP_IMAGE,
} from '../utils/houseFloorplan';
import { triggerHaptic } from '../utils/haptics';

interface HouseMap2DProps {
  selectedRoomId: FloorPlanRoomId | null;
  onSelectRoom: (roomId: FloorPlanRoomId | null) => void;
  showFurniture: boolean;
  showRobotAndNoGo: boolean;
  showLabels: boolean;
  isDark?: boolean;
}

const PAD_X = 0.85;
const PAD_Y = 0.85;
const VB_W = FLOORPLAN_BOUNDS.width + PAD_X * 2;
const VB_H = FLOORPLAN_BOUNDS.height + PAD_Y * 2;

export function HouseMap2D({
  selectedRoomId,
  onSelectRoom,
  showFurniture,
  showRobotAndNoGo,
  showLabels,
  isDark = false,
}: HouseMap2DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [showOriginalOverlay, setShowOriginalOverlay] = useState(false);
  const [overlayOpacity, setOverlayOpacity] = useState(0.35);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
    moved: boolean;
  } | null>(null);

  const clampZoom = (val: number) => Math.min(3.2, Math.max(0.75, Math.round(val * 100) / 100));

  function handleResetView() {
    triggerHaptic('selection');
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest('button, input, label')) return;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: pan.x,
      origPanY: pan.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = dragRef.current;
    if (!d || !d.active || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.hypot(dx, dy) > 4) {
      d.moved = true;
    }
    if (d.moved) {
      setPan({ x: d.origPanX + dx, y: d.origPanY + dy });
    }
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const d = dragRef.current;
    if (d && d.pointerId === e.pointerId) {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      window.setTimeout(() => {
        dragRef.current = null;
      }, 0);
    }
  }

  function handleWheel(e: React.WheelEvent<HTMLDivElement>) {
    if (Math.abs(e.deltaY) < 1) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    setZoom((prev) => clampZoom(prev * factor));
  }

  const pianoKeys = useMemo(() => Array.from({ length: 14 }, (_, i) => i), []);

  return (
    <div className="relative w-full h-full min-h-[420px] sm:min-h-[540px] flex flex-col overflow-hidden bg-slate-50 dark:bg-[#14171c] select-none">
      {/* 2D Interactive Canvas */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        className="relative flex-1 min-h-0 overflow-hidden cursor-grab active:cursor-grabbing touch-none flex items-center justify-center p-3 sm:p-5"
      >
        <div
          className="relative w-full h-full flex items-center justify-center transition-transform duration-75 ease-out will-change-transform"
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          }}
        >
          <svg
            viewBox={`${-PAD_X} ${-PAD_Y} ${VB_W} ${VB_H}`}
            className="w-full h-full max-h-full max-w-full drop-shadow-sm"
            role="img"
            aria-label="Planimetria 2D interattiva della casa"
            onClick={(e) => {
              if (dragRef.current?.moved) return;
              if (e.target === e.currentTarget) {
                onSelectRoom(null);
              }
            }}
          >
            <defs>
              <pattern
                id="rug-checker-pattern"
                width="0.22"
                height="0.22"
                patternUnits="userSpaceOnUse"
              >
                <rect width="0.22" height="0.22" fill={isDark ? '#3b4280' : '#8b9af5'} fillOpacity="0.32" />
                <rect width="0.11" height="0.11" fill={isDark ? '#6474d9' : '#4f46e5'} fillOpacity="0.26" />
                <rect x="0.11" y="0.11" width="0.11" height="0.11" fill={isDark ? '#6474d9' : '#4f46e5'} fillOpacity="0.26" />
              </pattern>

              <pattern
                id="nogo-hatch-pattern"
                width="0.28"
                height="0.28"
                patternTransform="rotate(40)"
                patternUnits="userSpaceOnUse"
              >
                <rect width="0.28" height="0.28" fill="#ef4444" fillOpacity="0.14" />
                <line x1="0" y1="0" x2="0" y2="0.28" stroke="#ef4444" strokeWidth="0.065" strokeOpacity="0.72" />
              </pattern>

              <pattern
                id="blueprint-grid-pattern"
                width="1"
                height="1"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 1 0 L 0 0 0 1"
                  fill="none"
                  stroke={isDark ? '#ffffff' : '#0f172a'}
                  strokeOpacity={isDark ? '0.05' : '0.045'}
                  strokeWidth="0.02"
                />
              </pattern>
            </defs>

            {/* Subtle 1-meter architectural grid */}
            <rect
              x={-PAD_X}
              y={-PAD_Y}
              width={VB_W}
              height={VB_H}
              fill="url(#blueprint-grid-pattern)"
              pointerEvents="none"
            />

            {/* Optional original robot floorplan image underlay for 1:1 visual check */}
            {showOriginalOverlay && (
              <image
                href={ROBOT_ORIGINAL_MAP_IMAGE}
                x={-3.52}
                y={-0.38}
                width={15.75}
                height={17.25}
                opacity={overlayOpacity}
                preserveAspectRatio="xMidYMid meet"
                pointerEvents="none"
              />
            )}

            {/* Room Floor Polygons */}
            {FLOORPLAN_ROOMS.map((room) => {
              const isSelected = selectedRoomId === room.id;
              const fill = isDark ? room.fill2dDark : room.fill2d;
              const fillOpacity = showOriginalOverlay
                ? isSelected
                  ? 0.65
                  : 0.35
                : isDark
                  ? isSelected
                    ? 0.56
                    : 0.36
                  : isSelected
                    ? 0.96
                    : 0.8;

              return (
                <g
                  key={room.id}
                  className="cursor-pointer transition-opacity"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (dragRef.current?.moved) return;
                    triggerHaptic('selection');
                    onSelectRoom(isSelected ? null : room.id);
                  }}
                >
                  {room.rects.map((rect, idx) => (
                    <rect
                      key={`${room.id}-r-${idx}`}
                      x={rect.x}
                      y={rect.y}
                      width={rect.w}
                      height={rect.h}
                      fill={fill}
                      fillOpacity={fillOpacity}
                      stroke={isSelected ? room.accentColor : 'none'}
                      strokeWidth={isSelected ? 0.09 : 0}
                    />
                  ))}
                  {isSelected &&
                    room.rects.map((rect, idx) => (
                      <rect
                        key={`${room.id}-hl-${idx}`}
                        x={rect.x + 0.06}
                        y={rect.y + 0.06}
                        width={Math.max(0.1, rect.w - 0.12)}
                        height={Math.max(0.1, rect.h - 0.12)}
                        fill="none"
                        stroke={isDark ? '#ffffff' : room.stroke2d}
                        strokeWidth={0.05}
                        strokeDasharray="0.18 0.1"
                        strokeOpacity={0.85}
                        pointerEvents="none"
                      />
                    ))}
                </g>
              );
            })}

            {/* Living Room Checkered Rug */}
            {showFurniture && (
              <rect
                x={FLOORPLAN_RUG.x}
                y={FLOORPLAN_RUG.y}
                width={FLOORPLAN_RUG.w}
                height={FLOORPLAN_RUG.h}
                rx={0.08}
                fill="url(#rug-checker-pattern)"
                stroke={isDark ? '#818cf8' : '#4338ca'}
                strokeOpacity={0.35}
                strokeWidth={0.025}
                pointerEvents="none"
              />
            )}

            {/* Furniture Vectors */}
            {showFurniture &&
              FLOORPLAN_FURNITURE.map((item) => {
                const furnFill = isDark ? '#e2e8f0' : '#ffffff';
                const furnStroke = isDark ? '#64748b' : '#475569';
                const furnMuted = isDark ? '#cbd5e1' : '#e2e8f0';

                switch (item.kind) {
                  case 'double_bed':
                    return (
                      <g key={item.id} pointerEvents="none" opacity={0.9}>
                        <rect
                          x={item.x}
                          y={item.y}
                          width={item.w}
                          height={item.h}
                          rx={0.08}
                          fill={furnFill}
                          fillOpacity={0.55}
                          stroke={furnStroke}
                          strokeWidth={0.035}
                        />
                        {/* Headboard strip on right */}
                        <rect
                          x={item.x + item.w - 0.18}
                          y={item.y + 0.04}
                          width={0.14}
                          height={item.h - 0.08}
                          rx={0.04}
                          fill={furnMuted}
                          stroke={furnStroke}
                          strokeWidth={0.025}
                        />
                        {/* Two pillows */}
                        <rect
                          x={item.x + item.w - 0.64}
                          y={item.y + 0.18}
                          width={0.38}
                          height={0.68}
                          rx={0.08}
                          fill={furnFill}
                          stroke={furnStroke}
                          strokeWidth={0.025}
                        />
                        <rect
                          x={item.x + item.w - 0.64}
                          y={item.y + item.h - 0.86}
                          width={0.38}
                          height={0.68}
                          rx={0.08}
                          fill={furnFill}
                          stroke={furnStroke}
                          strokeWidth={0.025}
                        />
                        {/* Duvet seam */}
                        <line
                          x1={item.x + item.w - 0.78}
                          y1={item.y + 0.05}
                          x2={item.x + item.w - 0.78}
                          y2={item.y + item.h - 0.05}
                          stroke={furnStroke}
                          strokeWidth={0.02}
                          strokeOpacity={0.6}
                        />
                      </g>
                    );

                  case 'sofa_l':
                    return (
                      <g key={item.id} pointerEvents="none" opacity={0.9}>
                        {/* Vertical left wing */}
                        <rect
                          x={item.x}
                          y={item.y}
                          width={0.92}
                          height={item.h - 0.88}
                          rx={0.1}
                          fill={furnFill}
                          fillOpacity={0.62}
                          stroke={furnStroke}
                          strokeWidth={0.035}
                        />
                        {/* Bottom horizontal wing */}
                        <rect
                          x={item.x}
                          y={item.y + item.h - 0.92}
                          width={item.w}
                          height={0.92}
                          rx={0.1}
                          fill={furnFill}
                          fillOpacity={0.68}
                          stroke={furnStroke}
                          strokeWidth={0.035}
                        />
                        {/* Backrest outlines */}
                        <rect
                          x={item.x + 0.04}
                          y={item.y + item.h - 0.24}
                          width={item.w - 0.08}
                          height={0.2}
                          rx={0.05}
                          fill={furnMuted}
                          fillOpacity={0.55}
                          stroke={furnStroke}
                          strokeWidth={0.02}
                        />
                        <rect
                          x={item.x + 0.04}
                          y={item.y + 0.04}
                          width={0.2}
                          height={item.h - 0.12}
                          rx={0.05}
                          fill={furnMuted}
                          fillOpacity={0.55}
                          stroke={furnStroke}
                          strokeWidth={0.02}
                        />
                      </g>
                    );

                  case 'sofa_2':
                    return (
                      <g key={item.id} pointerEvents="none" opacity={0.9}>
                        <rect
                          x={item.x}
                          y={item.y}
                          width={item.w}
                          height={item.h}
                          rx={0.08}
                          fill={furnFill}
                          fillOpacity={0.62}
                          stroke={furnStroke}
                          strokeWidth={0.032}
                        />
                        <line
                          x1={item.x + item.w / 2}
                          y1={item.y + 0.06}
                          x2={item.x + item.w / 2}
                          y2={item.y + item.h - 0.18}
                          stroke={furnStroke}
                          strokeWidth={0.02}
                          strokeOpacity={0.5}
                        />
                        <rect
                          x={item.x + 0.06}
                          y={item.y + item.h - 0.2}
                          width={item.w - 0.12}
                          height={0.16}
                          rx={0.04}
                          fill={furnMuted}
                          stroke={furnStroke}
                          strokeWidth={0.02}
                        />
                      </g>
                    );

                  case 'piano':
                    return (
                      <g key={item.id} pointerEvents="none" opacity={0.95}>
                        <rect
                          x={item.x}
                          y={item.y}
                          width={item.w}
                          height={item.h}
                          rx={0.06}
                          fill={furnFill}
                          fillOpacity={0.88}
                          stroke={furnStroke}
                          strokeWidth={0.035}
                        />
                        <rect
                          x={item.x + 0.08}
                          y={item.y + 0.08}
                          width={item.w - 0.16}
                          height={item.h * 0.44}
                          rx={0.02}
                          fill="#1e293b"
                          fillOpacity={0.12}
                        />
                        {pianoKeys.map((kIdx) => {
                          const kw = (item.w - 0.2) / pianoKeys.length;
                          const kx = item.x + 0.1 + kIdx * kw;
                          const hasSharp = kIdx % 7 !== 2 && kIdx % 7 !== 6 && kIdx < pianoKeys.length - 1;
                          return (
                            <g key={kIdx}>
                              <rect
                                x={kx}
                                y={item.y + 0.08}
                                width={kw}
                                height={item.h - 0.16}
                                fill="#ffffff"
                                stroke="#334155"
                                strokeWidth={0.015}
                              />
                              {hasSharp && (
                                <rect
                                  x={kx + kw * 0.65}
                                  y={item.y + 0.08}
                                  width={kw * 0.62}
                                  height={(item.h - 0.16) * 0.58}
                                  fill="#0f172a"
                                />
                              )}
                            </g>
                          );
                        })}
                      </g>
                    );

                  case 'desk_lamp':
                    return (
                      <g key={item.id} pointerEvents="none" opacity={0.9}>
                        <rect
                          x={item.x}
                          y={item.y}
                          width={item.w}
                          height={item.h}
                          rx={0.06}
                          fill={furnFill}
                          fillOpacity={0.62}
                          stroke={furnStroke}
                          strokeWidth={0.03}
                        />
                        <circle
                          cx={item.x + 0.28}
                          cy={item.y + item.h * 0.48}
                          r={0.14}
                          fill="#fef3c7"
                          stroke={furnStroke}
                          strokeWidth={0.024}
                        />
                      </g>
                    );

                  case 'toilet':
                    return (
                      <g key={item.id} pointerEvents="none" opacity={0.9}>
                        <rect
                          x={item.x + item.w - 0.24}
                          y={item.y + 0.04}
                          width={0.22}
                          height={item.h - 0.08}
                          rx={0.04}
                          fill={furnFill}
                          fillOpacity={0.8}
                          stroke={furnStroke}
                          strokeWidth={0.028}
                        />
                        <ellipse
                          cx={item.x + item.w * 0.38}
                          cy={item.y + item.h / 2}
                          rx={item.w * 0.32}
                          ry={item.h * 0.42}
                          fill={furnFill}
                          fillOpacity={0.8}
                          stroke={furnStroke}
                          strokeWidth={0.028}
                        />
                      </g>
                    );

                  default:
                    return (
                      <rect
                        key={item.id}
                        x={item.x}
                        y={item.y}
                        width={item.w}
                        height={item.h}
                        rx={0.06}
                        fill={furnFill}
                        fillOpacity={0.55}
                        stroke={furnStroke}
                        strokeWidth={0.028}
                        pointerEvents="none"
                      />
                    );
                }
              })}

            {/* Robot No-Go Zones + Charging Dock + Robot Unit */}
            {showRobotAndNoGo && (
              <g pointerEvents="none">
                {FLOORPLAN_NO_GO_ZONES.map((zone) => (
                  <rect
                    key={zone.id}
                    x={zone.x}
                    y={zone.y}
                    width={zone.w}
                    height={zone.h}
                    rx={0.04}
                    fill="url(#nogo-hatch-pattern)"
                    stroke="#ef4444"
                    strokeWidth={0.045}
                  />
                ))}

                {/* Robot Charging Dock */}
                <rect
                  x={FLOORPLAN_ROBOT_DOCK.x}
                  y={FLOORPLAN_ROBOT_DOCK.y}
                  width={FLOORPLAN_ROBOT_DOCK.w}
                  height={FLOORPLAN_ROBOT_DOCK.h}
                  rx={0.08}
                  fill={isDark ? '#e2e8f0' : '#ffffff'}
                  stroke="#334155"
                  strokeWidth={0.035}
                />
                <rect
                  x={FLOORPLAN_ROBOT_DOCK.x + 0.08}
                  y={FLOORPLAN_ROBOT_DOCK.y + 0.05}
                  width={FLOORPLAN_ROBOT_DOCK.w - 0.16}
                  height={0.11}
                  rx={0.03}
                  fill="#0f172a"
                />

                {/* Robot Vacuum Unit */}
                <circle
                  cx={FLOORPLAN_ROBOT_POSITION.x}
                  cy={FLOORPLAN_ROBOT_POSITION.y}
                  r={FLOORPLAN_ROBOT_POSITION.radius}
                  fill="#ffffff"
                  stroke="#0f172a"
                  strokeWidth={0.035}
                />
                <circle
                  cx={FLOORPLAN_ROBOT_POSITION.x}
                  cy={FLOORPLAN_ROBOT_POSITION.y}
                  r={0.075}
                  fill="#e2e8f0"
                  stroke="#475569"
                  strokeWidth={0.02}
                />
              </g>
            )}

            {/* Door Openings & Subtle Swing Threshold */}
            {FLOORPLAN_DOORS.map((door) => {
              const len = door.end - door.start;
              if (door.orientation === 'v') {
                return (
                  <g key={door.id} pointerEvents="none">
                    <line
                      x1={door.pos}
                      y1={door.start}
                      x2={door.pos}
                      y2={door.end}
                      stroke={isDark ? '#94a3b8' : '#64748b'}
                      strokeWidth={0.035}
                      strokeDasharray="0.1 0.08"
                    />
                    {!door.isWidePassage && (
                      <line
                        x1={door.pos}
                        y1={door.start}
                        x2={door.pos - len * 0.45}
                        y2={door.start + len * 0.45}
                        stroke={isDark ? '#cbd5e1' : '#334155'}
                        strokeWidth={0.03}
                        strokeOpacity={0.55}
                      />
                    )}
                  </g>
                );
              }
              return (
                <g key={door.id} pointerEvents="none">
                  <line
                    x1={door.start}
                    y1={door.pos}
                    x2={door.end}
                    y2={door.pos}
                    stroke={isDark ? '#94a3b8' : '#64748b'}
                    strokeWidth={0.035}
                    strokeDasharray="0.1 0.08"
                  />
                </g>
              );
            })}

            {/* Architectural Walls */}
            {FLOORPLAN_WALLS.map((w, idx) => (
              <line
                key={`wall-${idx}`}
                x1={w.x1}
                y1={w.y1}
                x2={w.x2}
                y2={w.y2}
                stroke={isDark ? '#e2e8f0' : '#1e293b'}
                strokeWidth={w.exterior ? 0.14 : 0.1}
                strokeLinecap="square"
                pointerEvents="none"
              />
            ))}

            {/* Room Labels */}
            {showLabels &&
              FLOORPLAN_ROOMS.map((room) => {
                const isSelected = selectedRoomId === room.id;
                const textColor = isDark ? '#f8fafc' : '#0f172a';
                const subColor = isDark ? '#cbd5e1' : '#334155';
                return (
                  <g
                    key={`${room.id}-lbl`}
                    pointerEvents="none"
                    className="select-none"
                  >
                    <text
                      x={room.labelPos.x}
                      y={room.labelPos.y}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={room.id === 'ripostiglio' || room.id === 'corridoio' ? 0.31 : 0.36}
                      fontWeight={isSelected ? 700 : 600}
                      fill={textColor}
                      stroke={isDark ? '#0f172a' : '#ffffff'}
                      strokeWidth={0.08}
                      paintOrder="stroke"
                    >
                      {room.shortName}
                    </text>
                    <text
                      x={room.labelPos.x}
                      y={room.labelPos.y + 0.38}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={0.22}
                      fontWeight={600}
                      fill={subColor}
                      stroke={isDark ? '#0f172a' : '#ffffff'}
                      strokeWidth={0.06}
                      paintOrder="stroke"
                    >
                      {room.areaSqm.toFixed(1).replace('.', ',')} m²
                    </text>
                  </g>
                );
              })}

            {/* Metric Scale Bar (2 m) */}
            <g transform={`translate(${0.1}, ${FLOORPLAN_BOUNDS.height + 0.42})`} pointerEvents="none">
              <line
                x1={0}
                y1={0}
                x2={2}
                y2={0}
                stroke={isDark ? '#94a3b8' : '#475569'}
                strokeWidth={0.04}
              />
              <line x1={0} y1={-0.1} x2={0} y2={0.1} stroke={isDark ? '#94a3b8' : '#475569'} strokeWidth={0.04} />
              <line x1={1} y1={-0.06} x2={1} y2={0.06} stroke={isDark ? '#94a3b8' : '#475569'} strokeWidth={0.03} />
              <line x1={2} y1={-0.1} x2={2} y2={0.1} stroke={isDark ? '#94a3b8' : '#475569'} strokeWidth={0.04} />
              <text
                x={2.18}
                y={0.04}
                fontSize={0.24}
                fontWeight={600}
                fill={isDark ? '#cbd5e1' : '#475569'}
              >
                2 m
              </text>
            </g>
          </svg>
        </div>
      </div>

      {/* Compact Floating 2D Toolbar (Bottom Center) */}
      <div className="shrink-0 px-3 py-2.5 border-t border-slate-200/80 dark:border-white/[0.08] bg-white/95 dark:bg-spesa-card/95 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              setShowOriginalOverlay((prev) => !prev);
            }}
            aria-pressed={showOriginalOverlay}
            className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              showOriginalOverlay
                ? 'bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/[0.08] dark:text-stone-200 dark:hover:bg-white/[0.12]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span>Disegno robot</span>
          </button>

          {showOriginalOverlay && (
            <label className="inline-flex items-center gap-1.5 px-2 py-1 rounded-xl bg-slate-100 dark:bg-white/[0.06] text-[11px] font-medium text-slate-600 dark:text-stone-300 whitespace-nowrap shrink-0">
              <Eye className="w-3 h-3 shrink-0" />
              <input
                type="range"
                min={0.15}
                max={0.85}
                step={0.05}
                value={overlayOpacity}
                onChange={(e) => setOverlayOpacity(Number(e.target.value))}
                aria-label="Opacità disegno robot"
                className="w-16 accent-brand-600 dark:accent-brand-400"
              />
            </label>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setZoom((z) => clampZoom(z - 0.25))}
            aria-label="Riduci zoom 2D"
            title="Riduci"
            className="w-9 h-9 inline-flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-slate-700 dark:text-stone-200 transition-colors shrink-0"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span className="min-w-[44px] text-center text-xs font-mono font-semibold tabular-nums text-slate-600 dark:text-stone-300">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => clampZoom(z + 0.25))}
            aria-label="Aumenta zoom 2D"
            title="Ingrandisci"
            className="w-9 h-9 inline-flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-slate-700 dark:text-stone-200 transition-colors shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Adatta planimetria 2D"
            title="Ripristina vista"
            className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-xs font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
          >
            {zoom !== 1 || pan.x !== 0 || pan.y !== 0 ? (
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="hidden sm:inline">Adatta</span>
          </button>
        </div>
      </div>
    </div>
  );
}
