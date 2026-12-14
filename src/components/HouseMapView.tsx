import React, { useEffect, useMemo, useState } from 'react';
import {
  Armchair,
  Bot,
  Box,
  Compass,
  Crosshair,
  Image as ImageIcon,
  Layers,
  Map as MapIcon,
  Package,
  SplitSquareHorizontal,
  Tag,
  Thermometer,
  X,
} from 'lucide-react';
import { HomeArticleRecord, HomeSystemConfig, NavSection } from '../types/home';
import {
  FLOORPLAN_BOUNDS,
  FLOORPLAN_FURNITURE,
  FLOORPLAN_NO_GO_ZONES,
  FLOORPLAN_ROOMS,
  FLOORPLAN_TOTAL_SQM,
  FloorPlanRoomId,
  getFloorPlanRoom,
  ROBOT_ORIGINAL_MAP_IMAGE,
} from '../utils/houseFloorplan';
import { triggerHaptic } from '../utils/haptics';
import { HouseMap2D } from './HouseMap2D';
import { HouseMap3D } from './HouseMap3D';

type MapViewMode = '2d' | '3d' | 'split';

interface HouseMapViewProps {
  homeConfig?: Omit<HomeSystemConfig, 'ownerId'> | HomeSystemConfig;
  articles?: HomeArticleRecord[];
  onNavigate?: (section: NavSection) => void;
}

function readIsDarkMode(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.classList.contains('dark');
}

function getInitialViewMode(): MapViewMode {
  if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
    return 'split';
  }
  return '3d';
}

export function HouseMapView({
  homeConfig,
  articles = [],
  onNavigate,
}: HouseMapViewProps) {
  const [viewMode, setViewMode] = useState<MapViewMode>(getInitialViewMode);
  const [selectedRoomId, setSelectedRoomId] = useState<FloorPlanRoomId | null>('soggiorno');
  const [showFurniture, setShowFurniture] = useState(true);
  const [showRobotAndNoGo, setShowRobotAndNoGo] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [showOriginalModal, setShowOriginalModal] = useState(false);
  const [focusRequest, setFocusRequest] = useState<{
    roomId: FloorPlanRoomId;
    nonce: number;
  } | null>(null);
  const [isDark, setIsDark] = useState<boolean>(readIsDarkMode);

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const sync = () => setIsDark(readIsDarkMode());
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!showOriginalModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowOriginalModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showOriginalModal]);

  const selectedRoom = useMemo(() => getFloorPlanRoom(selectedRoomId), [selectedRoomId]);

  const roomFurnitureCount = useMemo(() => {
    if (!selectedRoom) return 0;
    return FLOORPLAN_FURNITURE.filter((f) => f.roomId === selectedRoom.id).length;
  }, [selectedRoom]);

  const matchedArticles = useMemo(() => {
    if (!selectedRoom || articles.length === 0) return [];
    const keys = selectedRoom.articleRoomKeys.map((k) => k.toLowerCase());
    return articles.filter((art) => {
      const r = (art.room || '').trim().toLowerCase();
      if (!r || r.startsWith('__')) return false;
      return keys.some((k) => r === k || r.includes(k));
    });
  }, [articles, selectedRoom]);

  const targetTemp = useMemo(() => {
    if (!selectedRoom || !homeConfig) return null;
    if (selectedRoom.climateZone === 'giorno') return homeConfig.zoneLivingTarget;
    if (selectedRoom.climateZone === 'notte') return homeConfig.zoneBedroomTarget;
    return null;
  }, [homeConfig, selectedRoom]);

  function handleSelectRoom(roomId: FloorPlanRoomId | null) {
    setSelectedRoomId(roomId);
  }

  function handleFocusRoom3D(roomId: FloorPlanRoomId) {
    triggerHaptic('selection');
    setSelectedRoomId(roomId);
    if (viewMode === '2d') {
      setViewMode('3d');
    }
    setFocusRequest({ roomId, nonce: Date.now() });
  }

  return (
    <div className="space-y-4">
      {/* Page Header & Controls */}
      <div className="rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white dark:bg-spesa-card p-3.5 sm:p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/12 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-300 flex items-center justify-center shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-stone-100 truncate">
                Mappa Casa 2D &amp; 3D
              </h1>
              <p className="text-xs text-slate-500 dark:text-stone-400 truncate">
                {FLOORPLAN_ROOMS.length} ambienti · ~{FLOORPLAN_TOTAL_SQM.toFixed(1).replace('.', ',')} m² · {FLOORPLAN_BOUNDS.width.toFixed(1).replace('.', ',')} × {FLOORPLAN_BOUNDS.height.toFixed(1).replace('.', ',')} m
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Segmented Control */}
            <div
              role="group"
              aria-label="Modalità visualizzazione mappa"
              className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/[0.08]"
            >
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setViewMode('2d');
                }}
                aria-pressed={viewMode === '2d'}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  viewMode === '2d'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-stone-100 shadow-xs'
                    : 'text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5 shrink-0" />
                <span>2D</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setViewMode('3d');
                }}
                aria-pressed={viewMode === '3d'}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  viewMode === '3d'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-stone-100 shadow-xs'
                    : 'text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Box className="w-3.5 h-3.5 shrink-0" />
                <span>3D</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setViewMode('split');
                }}
                aria-pressed={viewMode === 'split'}
                className={`hidden lg:inline-flex min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold items-center gap-1.5 transition-colors whitespace-nowrap ${
                  viewMode === 'split'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-stone-100 shadow-xs'
                    : 'text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <SplitSquareHorizontal className="w-3.5 h-3.5 shrink-0" />
                <span>Affiancate</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setShowOriginalModal(true);
              }}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] text-xs font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <ImageIcon className="w-3.5 h-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <span>Disegno originale</span>
            </button>
          </div>
        </div>

        {/* Layer Toggles & Quick Room Selector */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-white/[0.06]">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500 mr-1">
              <Layers className="w-3 h-3" />
              <span>Livelli</span>
            </span>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setShowFurniture((v) => !v);
              }}
              aria-pressed={showFurniture}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                showFurniture
                  ? 'bg-brand-600/12 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300 border border-brand-500/25'
                  : 'bg-slate-100 text-slate-600 dark:bg-white/[0.05] dark:text-stone-400 border border-transparent'
              }`}
            >
              <Armchair className="w-3.5 h-3.5 shrink-0" />
              <span>Arredi</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setShowRobotAndNoGo((v) => !v);
              }}
              aria-pressed={showRobotAndNoGo}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                showRobotAndNoGo
                  ? 'bg-rose-500/12 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300 border border-rose-500/25'
                  : 'bg-slate-100 text-slate-600 dark:bg-white/[0.05] dark:text-stone-400 border border-transparent'
              }`}
            >
              <Bot className="w-3.5 h-3.5 shrink-0" />
              <span>Robot &amp; Zone</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setShowLabels((v) => !v);
              }}
              aria-pressed={showLabels}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                showLabels
                  ? 'bg-indigo-500/12 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300 border border-indigo-500/25'
                  : 'bg-slate-100 text-slate-600 dark:bg-white/[0.05] dark:text-stone-400 border border-transparent'
              }`}
            >
              <Tag className="w-3.5 h-3.5 shrink-0" />
              <span>Etichette</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                handleSelectRoom(null);
              }}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedRoomId === null
                  ? 'bg-slate-900 text-white dark:bg-stone-100 dark:text-slate-900'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/[0.06] dark:text-stone-300 dark:hover:bg-white/[0.1]'
              }`}
            >
              Tutte
            </button>
            {FLOORPLAN_ROOMS.map((room) => {
              const active = selectedRoomId === room.id;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    handleSelectRoom(active ? null : room.id);
                  }}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/[0.06] dark:text-stone-300 dark:hover:bg-white/[0.1]'
                  }`}
                >
                  {room.shortName}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main 2D / 3D Canvas Viewport */}
      <div
        className={`grid gap-4 ${
          viewMode === 'split' ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'
        }`}
      >
        {(viewMode === '2d' || viewMode === 'split') && (
          <section
            aria-label="Mappa 2D"
            className={`rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white dark:bg-spesa-card overflow-hidden shadow-xs flex flex-col ${
              viewMode === 'split'
                ? 'lg:col-span-5 h-[520px] lg:h-[620px]'
                : 'h-[62vh] min-h-[460px] max-h-[760px]'
            }`}
          >
            <div className="px-3.5 py-2.5 border-b border-slate-200/80 dark:border-white/[0.08] flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-white/[0.02]">
              <div className="flex items-center gap-2 min-w-0">
                <MapIcon className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span className="text-xs font-bold text-slate-900 dark:text-stone-100 truncate">
                  Planimetria 2D
                </span>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                Trascina e ingrandisci · Tocca una stanza
              </span>
            </div>
            <div className="flex-1 min-h-0">
              <HouseMap2D
                selectedRoomId={selectedRoomId}
                onSelectRoom={handleSelectRoom}
                showFurniture={showFurniture}
                showRobotAndNoGo={showRobotAndNoGo}
                showLabels={showLabels}
                isDark={isDark}
              />
            </div>
          </section>
        )}

        {(viewMode === '3d' || viewMode === 'split') && (
          <section
            aria-label="Mappa 3D"
            className={`rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white dark:bg-spesa-card overflow-hidden shadow-xs flex flex-col ${
              viewMode === 'split'
                ? 'lg:col-span-7 h-[540px] lg:h-[620px]'
                : 'h-[64vh] min-h-[480px] max-h-[780px]'
            }`}
          >
            <div className="px-3.5 py-2.5 border-b border-slate-200/80 dark:border-white/[0.08] flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-white/[0.02]">
              <div className="flex items-center gap-2 min-w-0">
                <Box className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
                <span className="text-xs font-bold text-slate-900 dark:text-stone-100 truncate">
                  Modello 3D Interattivo
                </span>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                Ruota, zooma e clicca sugli ambienti
              </span>
            </div>
            <div className="flex-1 min-h-0">
              <HouseMap3D
                selectedRoomId={selectedRoomId}
                onSelectRoom={handleSelectRoom}
                showFurniture={showFurniture}
                showRobotAndNoGo={showRobotAndNoGo}
                showLabels={showLabels}
                isDark={isDark}
                focusRequest={focusRequest}
              />
            </div>
          </section>
        )}
      </div>

      {/* Selected Room Inspector */}
      <div className="rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white dark:bg-spesa-card p-4 shadow-xs">
        {selectedRoom ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <span
                  className="w-3.5 h-3.5 rounded-sm mt-1 shrink-0"
                  style={{ backgroundColor: selectedRoom.accentColor }}
                />
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-stone-100">
                    {selectedRoom.name}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-stone-400">
                    {selectedRoom.zone} · {selectedRoom.dimensionsLabel} ·{' '}
                    <span className="font-semibold text-slate-700 dark:text-stone-200">
                      {selectedRoom.areaSqm.toFixed(1).replace('.', ',')} m²
                    </span>
                    {roomFurnitureCount > 0 ? ` · ${roomFurnitureCount} arredi` : ''}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {targetTemp !== null && (
                  <button
                    type="button"
                    onClick={() => onNavigate?.('domotica')}
                    className="min-h-[34px] px-2.5 py-1 rounded-xl bg-cyan-500/12 hover:bg-cyan-500/20 text-cyan-700 dark:bg-cyan-400/15 dark:text-cyan-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Thermometer className="w-3.5 h-3.5 shrink-0" />
                    <span>Target {targetTemp.toFixed(1).replace('.', ',')} °C</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleFocusRoom3D(selectedRoom.id)}
                  className="min-h-[34px] px-3 py-1 rounded-xl bg-brand-600 hover:bg-brand-700 text-white dark:bg-brand-400 dark:hover:bg-brand-300 dark:text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Crosshair className="w-3.5 h-3.5 shrink-0" />
                  <span>Centra in 3D</span>
                </button>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-stone-300 leading-relaxed">
              {selectedRoom.description}
            </p>

            {selectedRoom.id === 'soggiorno' && (
              <div className="rounded-xl bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25 px-3 py-2 text-xs text-rose-900 dark:text-rose-200 flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="font-semibold inline-flex items-center gap-1.5">
                  <Bot className="w-3.5 h-3.5 shrink-0" />
                  <span>Robottino lavapavimenti:</span>
                </span>
                <span>
                  Base di ricarica vicino all’ingresso del corridoio ·{' '}
                  {FLOORPLAN_NO_GO_ZONES.length} zone vietate configurate
                </span>
              </div>
            )}

            {matchedArticles.length > 0 && (
              <div className="pt-2 border-t border-slate-100 dark:border-white/[0.06] space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5" />
                  <span>Dispositivi e articoli registrati ({matchedArticles.length})</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {matchedArticles.map((art) => (
                    <span
                      key={art.id}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/[0.06] text-xs font-medium text-slate-700 dark:text-stone-200"
                    >
                      {art.brand ? `${art.brand} ` : ''}
                      {art.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-stone-400">
            <span>
              Tocca o clicca una stanza nella mappa 2D o 3D per vedere dimensioni, clima e dettagli.
            </span>
            <span className="font-semibold text-slate-700 dark:text-stone-300">
              Superficie totale mappata: ~{FLOORPLAN_TOTAL_SQM.toFixed(1).replace('.', ',')} m²
            </span>
          </div>
        )}
      </div>

      {/* Original Robot Drawing Modal */}
      {showOriginalModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Disegno originale del robottino lavapavimenti"
          onClick={() => setShowOriginalModal(false)}
          className="fixed inset-0 z-[90] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[90dvh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden flex flex-col"
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
                  Mappa originale del robottino
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                  Riferimento usato per ricostruire la planimetria 2D e il modello 3D
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowOriginalModal(false)}
                aria-label="Chiudi immagine originale"
                className="w-9 h-9 inline-flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-stone-400 dark:hover:text-white dark:hover:bg-white/10 transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-auto p-3 bg-slate-100 dark:bg-slate-950 flex items-center justify-center">
              <img
                src={ROBOT_ORIGINAL_MAP_IMAGE}
                alt="Disegno originale della casa creato dal robottino lavapavimenti"
                referrerPolicy="no-referrer"
                className="max-h-[72dvh] w-auto rounded-xl object-contain shadow-md"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
