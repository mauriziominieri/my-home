import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertTriangle,
  Award,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  FileSearch,
  Layers,
  ListFilter,
  Loader2,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  Unlock,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { WorkPayslipEntry, WorkRalHistoryItem } from '../types/home';
import {
  getVaultFile,
  isMaskedEncryptedFileName,
  resolveDocumentDisplayFileName,
  triggerBlobDownload,
} from '../utils/documentVault';
import { getVaultCryptoState, isVaultLockedError, VaultLockedReason } from '../utils/vaultCrypto';
import {
  extractPayslipPdfAnnotationsForPage,
  PAYSLIP_HOTSPOT_CATEGORY_LABELS,
  PayslipHotspotCategory,
  PayslipPageAnnotationResult,
  PayslipPdfHotspot,
} from '../utils/payslipPdfAnnotator';
import { triggerHaptic } from '../utils/haptics';

if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

export interface PayslipInteractiveTarget {
  title: string;
  subtitle?: string;
  attachmentKey?: string;
  initialPdfBytes?: Uint8Array;
  fileName?: string;
  readOnly?: boolean;
}

interface PayslipInteractiveModalProps {
  target: PayslipInteractiveTarget | null;
  payslip?: WorkPayslipEntry | null;
  cuData?: WorkRalHistoryItem | null;
  documentKind?: 'payslip' | 'cu_cud';
  isTeacherPa?: boolean;
  onClose: () => void;
  onOpenFullBreakdown?: () => void;
  onRequestVaultUnlock?: (reason: VaultLockedReason, onUnlocked: () => void) => void;
}

type CategoryFilter = 'all' | PayslipHotspotCategory;

const CATEGORY_ORDER: PayslipHotspotCategory[] = [
  'guadagno',
  'trattenuta',
  'ticket',
  'tasse_inps',
  'tfr_ferie',
  'contratto_info',
];

const CATEGORY_STYLES: Record<
  PayslipHotspotCategory,
  {
    overlayIdle: string;
    overlaySelected: string;
    badgeBg: string;
    badgeText: string;
    accentText: string;
    calloutBorder: string;
    shortLabel: string;
  }
> = {
  guadagno: {
    overlayIdle:
      'bg-emerald-500/12 hover:bg-emerald-500/22 border border-emerald-500/55 hover:border-emerald-500',
    overlaySelected:
      'bg-emerald-500/26 border-2 border-emerald-600 ring-2 ring-emerald-500/45 shadow-md',
    badgeBg: 'bg-emerald-500/15 dark:bg-emerald-500/20',
    badgeText: 'text-emerald-700 dark:text-emerald-300',
    accentText: 'text-emerald-600 dark:text-emerald-400',
    calloutBorder: 'border-emerald-500/50 dark:border-emerald-500/45',
    shortLabel: '+ Guadagni',
  },
  trattenuta: {
    overlayIdle:
      'bg-rose-500/12 hover:bg-rose-500/22 border border-rose-500/55 hover:border-rose-500',
    overlaySelected:
      'bg-rose-500/26 border-2 border-rose-600 ring-2 ring-rose-500/45 shadow-md',
    badgeBg: 'bg-rose-500/15 dark:bg-rose-500/20',
    badgeText: 'text-rose-700 dark:text-rose-300',
    accentText: 'text-rose-600 dark:text-rose-400',
    calloutBorder: 'border-rose-500/50 dark:border-rose-500/45',
    shortLabel: '− Trattenute',
  },
  ticket: {
    overlayIdle:
      'bg-orange-500/14 hover:bg-orange-500/24 border border-orange-500/60 hover:border-orange-500',
    overlaySelected:
      'bg-orange-500/28 border-2 border-orange-600 ring-2 ring-orange-500/45 shadow-md',
    badgeBg: 'bg-orange-500/15 dark:bg-orange-500/20',
    badgeText: 'text-orange-700 dark:text-orange-300',
    accentText: 'text-orange-600 dark:text-orange-400',
    calloutBorder: 'border-orange-500/55 dark:border-orange-500/45',
    shortLabel: 'Buoni Pasto',
  },
  tasse_inps: {
    overlayIdle:
      'bg-sky-500/12 hover:bg-sky-500/22 border border-sky-500/55 hover:border-sky-500',
    overlaySelected:
      'bg-sky-500/26 border-2 border-sky-600 ring-2 ring-sky-500/45 shadow-md',
    badgeBg: 'bg-sky-500/15 dark:bg-sky-500/20',
    badgeText: 'text-sky-700 dark:text-sky-300',
    accentText: 'text-sky-600 dark:text-sky-400',
    calloutBorder: 'border-sky-500/50 dark:border-sky-500/45',
    shortLabel: 'Tasse & INPS',
  },
  tfr_ferie: {
    overlayIdle:
      'bg-amber-500/13 hover:bg-amber-500/24 border border-amber-500/60 hover:border-amber-500',
    overlaySelected:
      'bg-amber-500/28 border-2 border-amber-600 ring-2 ring-amber-500/45 shadow-md',
    badgeBg: 'bg-amber-500/15 dark:bg-amber-500/20',
    badgeText: 'text-amber-700 dark:text-amber-300',
    accentText: 'text-amber-600 dark:text-amber-400',
    calloutBorder: 'border-amber-500/55 dark:border-amber-500/45',
    shortLabel: 'TFR & Ferie',
  },
  contratto_info: {
    overlayIdle:
      'bg-slate-500/10 hover:bg-slate-500/20 border border-slate-500/45 hover:border-slate-600',
    overlaySelected:
      'bg-slate-500/24 border-2 border-slate-700 ring-2 ring-slate-500/45 shadow-md',
    badgeBg: 'bg-slate-500/15 dark:bg-slate-700/60',
    badgeText: 'text-slate-700 dark:text-slate-300',
    accentText: 'text-slate-700 dark:text-slate-300',
    calloutBorder: 'border-slate-400/70 dark:border-slate-600',
    shortLabel: 'Contratto',
  },
};

interface InteractivePdfPageProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNumber: number;
  zoom: number;
  containerWidth: number;
  hotspots: PayslipPdfHotspot[];
  showOverlays: boolean;
  selectedHotspotId: string | null;
  onSelectHotspot: (hotspot: PayslipPdfHotspot) => void;
  onClearSelection: () => void;
  onStepHotspot: (dir: -1 | 1) => void;
  canStep: boolean;
  hotspotPositionLabel: string;
  registerHotspotEl: (id: string, el: HTMLButtonElement | null) => void;
}

const InteractivePdfPage: React.FC<InteractivePdfPageProps> = ({
  pdfDoc,
  pageNumber,
  zoom,
  containerWidth,
  hotspots,
  showOverlays,
  selectedHotspotId,
  onSelectHotspot,
  onClearSelection,
  onStepHotspot,
  canStep,
  hotspotPositionLabel,
  registerHotspotEl,
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isVisible, setIsVisible] = useState(pageNumber <= 3);
  const [pageDims, setPageDims] = useState<{ width: number; height: number }>({
    width: Math.max(280, Math.round(containerWidth * zoom)),
    height: Math.round(Math.max(280, containerWidth * zoom) * 1.414),
  });

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setIsVisible(true);
        }
      },
      { rootMargin: '500px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const targetRenderWidth = useMemo(() => {
    const safeContainer = Math.max(280, containerWidth || 340);
    return Math.round(safeContainer * zoom);
  }, [containerWidth, zoom]);

  useEffect(() => {
    if (!isVisible) return;
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    void (async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const scale = targetRenderWidth / Math.max(1, baseViewport.width);
        const viewport = page.getViewport({ scale });
        const dpr = Math.min(window.devicePixelRatio || 1, 2.25);

        const cssW = Math.floor(viewport.width);
        const cssH = Math.floor(viewport.height);
        setPageDims({ width: cssW, height: cssH });

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;

        canvas.width = Math.max(1, Math.floor(viewport.width * dpr));
        canvas.height = Math.max(1, Math.floor(viewport.height * dpr));
        canvas.style.width = `${cssW}px`;
        canvas.style.height = `${cssH}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderTask = page.render({
          canvas,
          canvasContext: ctx,
          viewport,
        });
        await renderTask.promise;
      } catch {
        // ignore cancel during zoom/unmount
      }
    })();

    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [isVisible, pdfDoc, pageNumber, targetRenderWidth]);

  const selectedOnThisPage = useMemo(
    () => hotspots.find((h) => h.id === selectedHotspotId) || null,
    [hotspots, selectedHotspotId]
  );

  // Compute anchored on-PDF floating popover position (desktop lg+)
  const calloutStyle = useMemo<React.CSSProperties | null>(() => {
    if (!selectedOnThisPage) return null;
    const r = selectedOnThisPage.rectPct;
    const placeAbove = r.top > 56;
    const alignRight = r.left + r.width / 2 > 54;
    const style: React.CSSProperties = {
      maxWidth: 'min(360px, 86%)',
      minWidth: '250px',
    };
    if (placeAbove) {
      style.bottom = `${Math.max(2, 100 - r.top + 1.2)}%`;
    } else {
      style.top = `${Math.min(92, r.top + r.height + 1.2)}%`;
    }
    if (alignRight) {
      style.right = `${Math.max(2, 100 - (r.left + r.width))}%`;
    } else {
      style.left = `${Math.max(2, Math.min(58, r.left))}%`;
    }
    return style;
  }, [selectedOnThisPage]);

  return (
    <div
      ref={wrapperRef}
      className="relative flex flex-col items-center bg-white sm:rounded-lg border-y sm:border border-slate-200 dark:border-slate-800 shadow-sm mx-auto"
      style={{
        width: `${pageDims.width}px`,
      }}
    >
      <div
        className="relative select-none"
        style={{
          width: `${pageDims.width}px`,
          height: `${pageDims.height}px`,
        }}
      >
        <canvas ref={canvasRef} className="block w-full h-full" />

        {showOverlays && (
          <div className="absolute inset-0 z-10 pointer-events-none">
            {hotspots.map((hotspot) => {
              const isSelected = hotspot.id === selectedHotspotId;
              const styleDef = CATEGORY_STYLES[hotspot.category];
              const isDimmed = Boolean(selectedHotspotId) && !isSelected;
              return (
                <button
                  key={hotspot.id}
                  ref={(el) => registerHotspotEl(hotspot.id, el)}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerHaptic('selection');
                    onSelectHotspot(hotspot);
                  }}
                  aria-label={`${hotspot.title}${hotspot.amountLabel ? ` (${hotspot.amountLabel})` : ''}`}
                  aria-pressed={isSelected}
                  title={`${hotspot.title}${hotspot.amountLabel ? ` · ${hotspot.amountLabel}` : ''}`}
                  style={{
                    left: `${hotspot.rectPct.left}%`,
                    top: `${hotspot.rectPct.top}%`,
                    width: `${hotspot.rectPct.width}%`,
                    height: `${hotspot.rectPct.height}%`,
                  }}
                  className={`pointer-events-auto absolute rounded-[3px] transition-all cursor-pointer focus:outline-none ${
                    isSelected
                      ? `${styleDef.overlaySelected} z-20`
                      : `${styleDef.overlayIdle} ${isDimmed ? 'opacity-55 hover:opacity-100' : 'opacity-90'}`
                  }`}
                />
              );
            })}
          </div>
        )}

        {/* Desktop floating explanation callout anchored directly on the PDF */}
        {selectedOnThisPage && calloutStyle && (
          <div
            onClick={(e) => e.stopPropagation()}
            style={calloutStyle}
            className={`hidden lg:block absolute z-30 bg-white/97 dark:bg-slate-900/97 backdrop-blur-md border-2 ${CATEGORY_STYLES[selectedOnThisPage.category].calloutBorder} rounded-xl shadow-2xl p-3.5 text-left`}
          >
            <div className="flex items-start justify-between gap-2 mb-1.5">
              <div className="min-w-0">
                <span
                  className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${CATEGORY_STYLES[selectedOnThisPage.category].badgeBg} ${CATEGORY_STYLES[selectedOnThisPage.category].badgeText}`}
                >
                  {PAYSLIP_HOTSPOT_CATEGORY_LABELS[selectedOnThisPage.category]}
                </span>
                <h4 className="mt-1 text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
                  {selectedOnThisPage.title}
                </h4>
              </div>
              <button
                type="button"
                onClick={onClearSelection}
                aria-label="Chiudi scheda voce"
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {selectedOnThisPage.amountLabel && (
              <div
                className={`mb-2 text-sm font-mono font-bold tabular-nums ${CATEGORY_STYLES[selectedOnThisPage.category].accentText}`}
              >
                {selectedOnThisPage.amountLabel}
              </div>
            )}

            <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
              {selectedOnThisPage.explanation}
            </p>

            {selectedOnThisPage.formula && (
              <div className="mt-2 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                {selectedOnThisPage.formula}
              </div>
            )}

            {canStep && (
              <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onStepHotspot(-1)}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prec.</span>
                </button>
                <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 tabular-nums">
                  {hotspotPositionLabel}
                </span>
                <button
                  type="button"
                  onClick={() => onStepHotspot(1)}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  <span>Succ.</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="w-full px-3 py-1 bg-slate-50 dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 text-[10px] font-mono text-slate-400 dark:text-slate-500 flex items-center justify-between tabular-nums">
        <span>
          Pagina {pageNumber} di {pdfDoc.numPages}
        </span>
        <span>
          {hotspots.length === 1 ? '1 voce rilevata' : `${hotspots.length} voci rilevate`}
        </span>
      </div>
    </div>
  );
};

export const PayslipInteractiveModal: React.FC<PayslipInteractiveModalProps> = ({
  target,
  payslip,
  cuData = null,
  documentKind,
  isTeacherPa = false,
  onClose,
  onOpenFullBreakdown,
  onRequestVaultUnlock,
}) => {
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockedReason, setLockedReason] = useState<VaultLockedReason | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [isEncryptedFile, setIsEncryptedFile] = useState(false);
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [effectiveFileName, setEffectiveFileName] = useState('cedolino.pdf');
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageAnnotations, setPageAnnotations] = useState<PayslipPageAnnotationResult[]>([]);

  const [zoom, setZoom] = useState(1);
  const [containerWidth, setContainerWidth] = useState(640);
  const [showOverlays, setShowOverlays] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedHotspotId, setSelectedHotspotId] = useState<string | null>(null);
  const [mobileListOpen, setMobileListOpen] = useState(false);

  const stageScrollRef = useRef<HTMLDivElement>(null);
  const hotspotElsRef = useRef<Map<string, HTMLButtonElement>>(new Map());

  const registerHotspotEl = useCallback((id: string, el: HTMLButtonElement | null) => {
    if (el) {
      hotspotElsRef.current.set(id, el);
    } else {
      hotspotElsRef.current.delete(id);
    }
  }, []);

  useEffect(() => {
    if (!target) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (mobileListOpen) {
          setMobileListOpen(false);
        } else if (selectedHotspotId) {
          setSelectedHotspotId(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [target, onClose, mobileListOpen, selectedHotspotId]);

  useEffect(() => {
    const el = stageScrollRef.current;
    if (!el) return;
    const updateWidth = () => {
      const inner = Math.max(280, el.clientWidth - 24);
      setContainerWidth(Math.min(inner, 960));
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [target]);

  // Load PDF bytes from initialPdfBytes OR encrypted Vault
  useEffect(() => {
    if (!target) {
      setPdfDoc(null);
      setPdfBlob(null);
      setPageAnnotations([]);
      setSelectedHotspotId(null);
      setError(null);
      setLockedReason(null);
      setLoading(false);
      setAnalyzing(false);
      setZoom(1);
      setCategoryFilter('all');
      setSearchQuery('');
      setMobileListOpen(false);
      return;
    }

    let cancelled = false;
    let activeDoc: pdfjsLib.PDFDocumentProxy | null = null;
    let activeTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    setLoading(true);
    setAnalyzing(false);
    setError(null);
    setLockedReason(null);
    setPdfDoc(null);
    setPdfBlob(null);
    setPageAnnotations([]);
    setSelectedHotspotId(null);
    setCategoryFilter('all');
    setSearchQuery('');
    setMobileListOpen(false);

    void (async () => {
      try {
        let bytes: Uint8Array | null = null;
        let resolvedBlob: Blob | null = null;
        let fileName = resolveDocumentDisplayFileName(
          target.fileName,
          target.title,
          'cedolino.pdf'
        );

        if (target.initialPdfBytes && target.initialPdfBytes.byteLength > 0) {
          bytes = target.initialPdfBytes;
          resolvedBlob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
        } else if (!target.readOnly && target.attachmentKey) {
          const stored = await getVaultFile(target.attachmentKey);
          if (cancelled) return;
          if (!stored || !stored.blob || stored.blob.size === 0) {
            throw new Error('File PDF originale non trovato nel Vault locale o su cloud.');
          }
          setIsEncryptedFile(Boolean(stored.encrypted));
          fileName = resolveDocumentDisplayFileName(
            stored.fileName,
            resolveDocumentDisplayFileName(target.fileName, target.title, 'cedolino.pdf'),
            'cedolino.pdf'
          );
          const buf = await stored.blob.arrayBuffer();
          bytes = new Uint8Array(buf);
          resolvedBlob =
            stored.blob.type === 'application/pdf'
              ? stored.blob
              : new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
        } else {
          throw new Error('Allegato PDF non disponibile per la lettura guidata.');
        }

        if (cancelled) return;
        setEffectiveFileName(fileName);
        setPdfBlob(resolvedBlob);

        activeTask = pdfjsLib.getDocument({ data: bytes.slice() });
        const doc = await activeTask.promise;
        if (cancelled) {
          void doc.cleanup();
          void activeTask.destroy();
          return;
        }
        activeDoc = doc;
        setPdfDoc(doc);
        setLoading(false);

        setAnalyzing(true);
        const targetIsCu =
          documentKind === 'cu_cud' ||
          Boolean(cuData) ||
          (!payslip &&
            /\bcertificazione\s*unica\b|\bcu\s*20\d{2}\b|\bcud\b/i.test(
              `${target.title || ''} ${target.fileName || ''}`
            ));
        const pagesResults: PayslipPageAnnotationResult[] = [];
        for (let pNum = 1; pNum <= doc.numPages; pNum++) {
          const page = await doc.getPage(pNum);
          if (cancelled) return;
          const res = await extractPayslipPdfAnnotationsForPage(page, pNum, payslip, {
            documentKind: targetIsCu ? 'cu_cud' : 'payslip',
            cuData,
          });
          pagesResults.push(res);
        }
        if (!cancelled) {
          setPageAnnotations(pagesResults);
          setAnalyzing(false);
        }
      } catch (err) {
        if (!cancelled) {
          setLoading(false);
          setAnalyzing(false);
          if (isVaultLockedError(err)) {
            setLockedReason(err.reason);
            setError(null);
          } else {
            setError(
              err instanceof Error
                ? err.message
                : 'Impossibile aprire il documento PDF per la guida interattiva.'
            );
          }
        }
      }
    })();

    return () => {
      cancelled = true;
      if (activeDoc) {
        void activeDoc.cleanup();
      }
      if (activeTask) {
        void activeTask.destroy();
      }
    };
  }, [target, payslip, cuData, documentKind, reloadToken]);

  const allHotspots = useMemo(
    () => pageAnnotations.flatMap((p) => p.hotspots),
    [pageAnnotations]
  );

  const hasAnyTextLayer = useMemo(
    () => pageAnnotations.some((p) => p.hasTextLayer),
    [pageAnnotations]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<PayslipHotspotCategory, number> = {
      guadagno: 0,
      trattenuta: 0,
      ticket: 0,
      tasse_inps: 0,
      tfr_ferie: 0,
      contratto_info: 0,
    };
    for (const h of allHotspots) {
      counts[h.category] += 1;
    }
    return counts;
  }, [allHotspots]);

  const filteredHotspots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allHotspots.filter((h) => {
      if (categoryFilter !== 'all' && h.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        h.title.toLowerCase().includes(q) ||
        h.shortMeaning.toLowerCase().includes(q) ||
        h.explanation.toLowerCase().includes(q) ||
        (h.code && h.code.toLowerCase().includes(q)) ||
        (h.amountLabel && h.amountLabel.toLowerCase().includes(q))
      );
    });
  }, [allHotspots, categoryFilter, searchQuery]);

  const filteredByPage = useMemo(() => {
    const map = new Map<number, PayslipPdfHotspot[]>();
    for (const h of filteredHotspots) {
      const list = map.get(h.pageNumber);
      if (list) list.push(h);
      else map.set(h.pageNumber, [h]);
    }
    return map;
  }, [filteredHotspots]);

  const selectedHotspot = useMemo(
    () => filteredHotspots.find((h) => h.id === selectedHotspotId) || null,
    [filteredHotspots, selectedHotspotId]
  );

  const selectedIndex = useMemo(
    () => (selectedHotspot ? filteredHotspots.findIndex((h) => h.id === selectedHotspot.id) : -1),
    [filteredHotspots, selectedHotspot]
  );

  const selectAndScrollToHotspot = useCallback((hotspot: PayslipPdfHotspot, closeDrawer = false) => {
    setSelectedHotspotId(hotspot.id);
    if (!showOverlays) setShowOverlays(true);
    if (closeDrawer) setMobileListOpen(false);
    requestAnimationFrame(() => {
      const el = hotspotElsRef.current.get(hotspot.id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      }
    });
  }, [showOverlays]);

  const handleStepHotspot = useCallback(
    (dir: -1 | 1) => {
      if (filteredHotspots.length === 0) return;
      triggerHaptic('selection');
      const nextIdx =
        selectedIndex === -1
          ? 0
          : (selectedIndex + dir + filteredHotspots.length) % filteredHotspots.length;
      const next = filteredHotspots[nextIdx];
      if (next) selectAndScrollToHotspot(next);
    },
    [filteredHotspots, selectedIndex, selectAndScrollToHotspot]
  );

  if (!target) return null;

  const hotspotPositionLabel =
    selectedIndex >= 0
      ? `${selectedIndex + 1} / ${filteredHotspots.length}`
      : `0 / ${filteredHotspots.length}`;

  const isCuCud =
    documentKind === 'cu_cud' ||
    Boolean(cuData) ||
    (!payslip &&
      /\bcertificazione\s*unica\b|\bcu\s*20\d{2}\b|\bcud\b/i.test(
        `${target.title || ''} ${target.fileName || ''}`
      ));

  const is13a =
    !isCuCud &&
    (payslip?.specialTag === 'Tredicesima' ||
      payslip?.month === 13 ||
      /\b(?:tredicesima|13[aª°])\b/i.test(target.title));
  const is14a =
    !isCuCud &&
    (payslip?.specialTag === 'Quattordicesima' ||
      payslip?.month === 14 ||
      /\b(?:quattordicesima|14[aª°])\b/i.test(target.title));
  const isSpecialMensilita = is13a || is14a;

  const modalNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Lettura guidata ${target.title}`}
      className="fixed inset-0 z-[95] flex flex-col bg-slate-100 dark:bg-slate-950"
    >
      {/* Top Bar */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0 pt-[max(0.5rem,calc(env(safe-area-inset-top)+0.25rem))] pb-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:px-4">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-brand-600/12 dark:bg-brand-400/15 text-brand-700 dark:text-brand-300 shrink-0">
                <Sparkles className="w-3.5 h-3.5" />
              </span>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                {target.title}
              </h2>
              {isCuCud && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-bold shrink-0">
                  <span>CU / CUD</span>
                </span>
              )}
              {isSpecialMensilita && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold shrink-0">
                  <Award className="w-3 h-3" />
                  <span>{is14a ? '14ª Mensilità' : '13ª Mensilità'}</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate pl-8 tabular-nums">
              {analyzing
                ? 'Analisi coordinate voci sul PDF in corso...'
                : allHotspots.length > 0
                  ? `${allHotspots.length} ${isCuCud ? 'punti CU spiegati' : 'voci spiegate'} sul PDF · ${
                      !isMaskedEncryptedFileName(effectiveFileName)
                        ? effectiveFileName
                        : 'Documento protetto E2EE'
                    }`
                  : target.subtitle ||
                    (isCuCud
                      ? 'Lettura interattiva direttamente sulla Certificazione Unica (CU / CUD)'
                      : 'Lettura interattiva direttamente sul cedolino PDF')}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {pdfDoc && allHotspots.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setShowOverlays((prev) => !prev);
                }}
                aria-pressed={showOverlays}
                title={showOverlays ? 'Nascondi riquadri sul PDF' : 'Mostra riquadri sul PDF'}
                className={`min-h-[40px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-xl border transition-colors ${
                  showOverlays
                    ? 'bg-brand-600/10 dark:bg-brand-400/15 border-brand-500/40 text-brand-700 dark:text-brand-300'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {showOverlays ? (
                  <Eye className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                ) : (
                  <EyeOff className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                )}
                <span className="hidden md:inline">
                  {showOverlays ? 'Riquadri attivi' : 'Solo PDF'}
                </span>
              </button>
            )}

            {pdfDoc && (
              <div className="hidden sm:inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
                  aria-label="Riduci zoom"
                  className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="px-1.5 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.25, Number((z + 0.25).toFixed(2))))}
                  aria-label="Aumenta zoom"
                  className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {onOpenFullBreakdown && (
              <button
                type="button"
                onClick={onOpenFullBreakdown}
                title="Apri Radiografia Tabellare"
                className="min-h-[40px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                <Layers className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                <span className="hidden md:inline">Radiografia</span>
              </button>
            )}

            {pdfBlob && (
              <button
                type="button"
                onClick={() =>
                  triggerBlobDownload(pdfBlob, effectiveFileName, {
                    isEncrypted: isEncryptedFile,
                  })
                }
                aria-label="Scarica PDF"
                title="Scarica PDF"
                className="min-h-[40px] min-w-[40px] sm:min-h-[34px] sm:min-w-0 inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 dark:text-slate-950 dark:bg-brand-400 dark:hover:bg-brand-300 rounded-xl transition-colors"
              >
                <Download className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                <span className="hidden sm:inline">Scarica</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Chiudi cedolino guidato"
              className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] inline-flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Category Filter Bar */}
        {allHotspots.length > 0 && (
          <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors tabular-nums ${
                categoryFilter === 'all'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              Tutte ({allHotspots.length})
            </button>
            {CATEGORY_ORDER.filter((cat) => categoryCounts[cat] > 0)
              .filter((cat) => !(isTeacherPa && cat === 'ticket' && categoryCounts.ticket === 0))
              .map((cat) => {
                const st = CATEGORY_STYLES[cat];
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategoryFilter(cat);
                      if (selectedHotspot && selectedHotspot.category !== cat) {
                        setSelectedHotspotId(null);
                      }
                    }}
                    className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors tabular-nums ${
                      active
                        ? `${st.badgeBg} ${st.badgeText} ring-1 ring-current/30`
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {st.shortLabel} ({categoryCounts[cat]})
                  </button>
                );
              })}

            {/* Mobile quick zoom */}
            {pdfDoc && (
              <div className="ml-auto sm:hidden inline-flex items-center gap-1 shrink-0 pl-2">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
                  aria-label="Riduci zoom"
                  className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.25, Number((z + 0.25).toFixed(2))))}
                  aria-label="Aumenta zoom"
                  className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* PDF Canvas Stage */}
        <div
          ref={stageScrollRef}
          onClick={() => setSelectedHotspotId(null)}
          className="flex-1 min-w-0 min-h-0 overflow-auto py-2 sm:py-4 px-1.5 sm:px-4 space-y-3"
        >
          {loading ? (
            <div className="h-full min-h-[280px] flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin text-brand-600 dark:text-brand-400" />
              <span className="text-xs font-medium">
                {isEncryptedFile
                  ? `Decifratura sicura ${isCuCud ? 'CU' : 'documento'} in corso...`
                  : `Apertura ${isCuCud ? 'CU' : 'cedolino'} PDF in corso...`}
              </span>
            </div>
          ) : lockedReason ? (
            <div className="max-w-md mx-auto my-8 p-6 bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl text-center space-y-3.5 shadow-sm">
              <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center justify-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Documento cifrato AES-256 sul database</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {lockedReason === 'setup_required'
                    ? 'Attiva la cifratura automatica AES-256-GCM legata al tuo Account Google per leggere il PDF.'
                    : getVaultCryptoState().accountAutoUnlock
                      ? 'Conferma un’ultima volta la tua chiave precedente per collegarla all’Account Google.'
                      : 'Blocco manuale attivo. Inserisci la tua Chiave Segreta per decifrare e aprire il documento.'}
                </p>
              </div>
              {onRequestVaultUnlock && (
                <button
                  type="button"
                  onClick={() =>
                    onRequestVaultUnlock(lockedReason, () => setReloadToken((n) => n + 1))
                  }
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors"
                >
                  <Unlock className="w-4 h-4" />
                  <span>
                    {lockedReason === 'setup_required'
                      ? 'Attiva cifratura Google'
                      : getVaultCryptoState().accountAutoUnlock
                        ? 'Conferma chiave (1 volta)'
                        : 'Sblocca Vault ora'}
                  </span>
                </button>
              )}
            </div>
          ) : error ? (
            <div className="max-w-md mx-auto my-8 p-5 bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800/60 rounded-2xl text-center space-y-3">
              <AlertTriangle className="w-7 h-7 text-rose-500 mx-auto" />
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Lettura guidata non disponibile
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{error}</p>
            </div>
          ) : pdfDoc ? (
            <>
              {!analyzing && pageAnnotations.length > 0 && (!hasAnyTextLayer || allHotspots.length === 0) && (
                <div className="max-w-2xl mx-auto p-3.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-xl flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <FileSearch className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                      {hasAnyTextLayer
                        ? 'Non sono state riconosciute voci tabellari con coordinate standard in questo PDF. Puoi comunque leggere il documento originale qui sotto.'
                        : 'Questo PDF sembra una scansione fotografica senza testo selezionabile: non è possibile evidenziare automaticamente i singoli riquadri sopra le immagini.'}
                    </div>
                  </div>
                  {onOpenFullBreakdown && (
                    <button
                      type="button"
                      onClick={onOpenFullBreakdown}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 shrink-0"
                    >
                      Apri Radiografia dati
                    </button>
                  )}
                </div>
              )}

              {isCuCud && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="max-w-3xl mx-auto px-3.5 py-2.5 bg-sky-50/95 dark:bg-sky-950/35 border border-sky-200/90 dark:border-sky-800/60 rounded-xl flex items-start gap-2.5"
                >
                  <Sparkles className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                  <div className="text-[11px] sm:text-xs text-sky-950 dark:text-sky-100 leading-relaxed min-w-0">
                    <span className="font-bold">
                      Certificazione Unica (CU / ex CUD):
                    </span>{' '}
                    riassume tutto ciò che hai guadagnato nell’anno. Tocca qualsiasi punto numerato evidenziato (es.{' '}
                    <span className="font-semibold">Punto 1 Imponibile IRPEF, Punto 4/18 RAL INPS, Punto 21 Ritenute, 361–375 Detrazioni, 806–813 TFR</span>) per leggerlo in parole semplici.
                  </div>
                </div>
              )}

              {isSpecialMensilita && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="max-w-3xl mx-auto px-3.5 py-2.5 bg-amber-50/95 dark:bg-amber-950/35 border border-amber-200/90 dark:border-amber-800/60 rounded-xl flex items-start gap-2.5"
                >
                  <Award className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-[11px] sm:text-xs text-amber-950 dark:text-amber-100 leading-relaxed min-w-0">
                    <span className="font-bold">
                      {is14a ? 'Cedolino Quattordicesima' : 'Cedolino Tredicesima (Gratifica Natalizia)'}:
                    </span>{' '}
                    matura in <span className="font-semibold">1/12 per ogni mese lavorato</span> ed è tassata ad IRPEF piena{' '}
                    <span className="font-semibold">senza detrazioni lavoro dipendente (Art. 13 TUIR = 0,00 €)</span> né buoni pasto: ecco perché le trattenute IRPEF incidono di più rispetto a un mese ordinario.
                  </div>
                </div>
              )}

              {Array.from({ length: pdfDoc.numPages }, (_, idx) => idx + 1).map((pageNum) => (
                <InteractivePdfPage
                  key={pageNum}
                  pdfDoc={pdfDoc}
                  pageNumber={pageNum}
                  zoom={zoom}
                  containerWidth={containerWidth}
                  hotspots={filteredByPage.get(pageNum) || []}
                  showOverlays={showOverlays}
                  selectedHotspotId={selectedHotspotId}
                  onSelectHotspot={(h) => selectAndScrollToHotspot(h)}
                  onClearSelection={() => setSelectedHotspotId(null)}
                  onStepHotspot={handleStepHotspot}
                  canStep={filteredHotspots.length > 1}
                  hotspotPositionLabel={hotspotPositionLabel}
                  registerHotspotEl={registerHotspotEl}
                />
              ))}
            </>
          ) : null}
        </div>

        {/* Desktop Synchronized Inspector Sidebar */}
        {pdfDoc && allHotspots.length > 0 && (
          <aside className="hidden lg:flex w-[360px] xl:w-[400px] shrink-0 flex-col bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 overflow-hidden">
            {/* Sidebar header & search */}
            <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isCuCud ? `Punti sulla CU (${filteredHotspots.length})` : `Voci sul Cedolino (${filteredHotspots.length})`}
                </h3>
                {filteredHotspots.length > 0 && (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleStepHotspot(-1)}
                      aria-label="Voce precedente"
                      className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 px-1 tabular-nums">
                      {hotspotPositionLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleStepHotspot(1)}
                      aria-label="Voce successiva"
                      className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    isCuCud
                      ? 'Cerca punto CU, voce o cifra (es. Punto 1, IRPEF, 361)...'
                      : 'Cerca voce, codice o cifra (es. 2308, IRPEF)...'
                  }
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                />
              </div>
            </div>

            {/* Active Voice Explanation Card */}
            {selectedHotspot ? (
              <div className="p-3.5 bg-slate-50/80 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 space-y-2 shrink-0">
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${CATEGORY_STYLES[selectedHotspot.category].badgeBg} ${CATEGORY_STYLES[selectedHotspot.category].badgeText}`}
                  >
                    {PAYSLIP_HOTSPOT_CATEGORY_LABELS[selectedHotspot.category]}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedHotspotId(null)}
                    className="text-[11px] font-semibold text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    Deseleziona
                  </button>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                    {selectedHotspot.title}
                  </h4>
                  {selectedHotspot.amountLabel && (
                    <span
                      className={`text-sm font-mono font-bold tabular-nums shrink-0 ${CATEGORY_STYLES[selectedHotspot.category].accentText}`}
                    >
                      {selectedHotspot.amountLabel}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {selectedHotspot.explanation}
                </p>
                {selectedHotspot.formula && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                    {selectedHotspot.formula}
                  </div>
                )}
              </div>
            ) : (
              <div className="px-3.5 py-2.5 bg-brand-600/6 dark:bg-brand-400/8 border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 shrink-0">
                Clicca direttamente su qualsiasi riquadro colorato sul documento PDF (oppure scegli una voce qui sotto) per leggerne il significato esatto.
              </div>
            )}

            {/* Scrollable Voice List */}
            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredHotspots.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  Nessuna voce trovata per il filtro corrente.
                </div>
              ) : (
                filteredHotspots.map((hotspot) => {
                  const isSelected = hotspot.id === selectedHotspotId;
                  const st = CATEGORY_STYLES[hotspot.category];
                  return (
                    <button
                      key={hotspot.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        selectAndScrollToHotspot(hotspot);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 transition-colors flex items-start justify-between gap-2.5 ${
                        isSelected
                          ? 'bg-brand-600/8 dark:bg-brand-400/12'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wide ${st.badgeBg} ${st.badgeText}`}
                          >
                            {st.shortLabel}
                          </span>
                          {pdfDoc.numPages > 1 && (
                            <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                              Pag. {hotspot.pageNumber}
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
                          {hotspot.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                          {hotspot.shortMeaning}
                        </div>
                      </div>
                      {hotspot.amountLabel && (
                        <div
                          className={`text-xs font-mono font-bold tabular-nums shrink-0 pt-0.5 ${st.accentText}`}
                        >
                          {hotspot.amountLabel}
                        </div>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Mobile Bottom Docked Explainer (<lg) */}
      {pdfDoc && allHotspots.length > 0 && (
        <div className="lg:hidden shrink-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] shadow-[0_-6px_24px_rgba(15,23,42,0.12)]">
          {selectedHotspot ? (
            <div className="py-2.5 max-h-[34dvh] overflow-y-auto space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider shrink-0 ${CATEGORY_STYLES[selectedHotspot.category].badgeBg} ${CATEGORY_STYLES[selectedHotspot.category].badgeText}`}
                  >
                    {CATEGORY_STYLES[selectedHotspot.category].shortLabel}
                  </span>
                  {selectedHotspot.amountLabel && (
                    <span
                      className={`text-xs font-mono font-bold tabular-nums truncate ${CATEGORY_STYLES[selectedHotspot.category].accentText}`}
                    >
                      {selectedHotspot.amountLabel}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {filteredHotspots.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStepHotspot(-1)}
                        aria-label="Voce precedente"
                        className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 px-1 tabular-nums">
                        {hotspotPositionLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleStepHotspot(1)}
                        aria-label="Voce successiva"
                        className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setMobileListOpen(true)}
                    aria-label="Apri elenco voci"
                    className="min-h-[36px] px-2 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <ListFilter className="w-3.5 h-3.5" />
                    <span>Voci</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedHotspotId(null)}
                    aria-label="Chiudi spiegazione"
                    className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
                {selectedHotspot.title}
              </h4>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {selectedHotspot.explanation}
              </p>
              {selectedHotspot.formula && (
                <div className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                  {selectedHotspot.formula}
                </div>
              )}
            </div>
          ) : (
            <div className="py-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  Tocca un riquadro colorato sul PDF
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Oppure sfoglia tutte le {filteredHotspots.length} voci spiegate
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleStepHotspot(1)}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950 text-xs font-bold inline-flex items-center gap-1"
                >
                  <span>Inizia</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setMobileListOpen(true)}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
                >
                  <ListFilter className="w-3.5 h-3.5" />
                  <span>Elenco</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mobile Full Voice Index Drawer */}
      {mobileListOpen && (
        <div
          className="lg:hidden fixed inset-0 z-[96] bg-slate-950/60 backdrop-blur-xs flex items-end"
          onClick={() => setMobileListOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full h-[80dvh] bg-white dark:bg-slate-900 rounded-t-3xl border-t border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]"
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {isCuCud
                    ? `Tutti i punti sulla CU (${filteredHotspots.length})`
                    : `Tutte le voci sul cedolino (${filteredHotspots.length})`}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tocca una voce per evidenziarla subito sul PDF
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileListOpen(false)}
                aria-label="Chiudi elenco voci"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-500 dark:text-slate-400 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cerca voce o codice..."
                  className="w-full pl-9 pr-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                />
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {filteredHotspots.map((hotspot) => {
                const st = CATEGORY_STYLES[hotspot.category];
                const isSelected = hotspot.id === selectedHotspotId;
                return (
                  <button
                    key={hotspot.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      selectAndScrollToHotspot(hotspot, true);
                    }}
                    className={`w-full text-left px-4 py-3 flex items-start justify-between gap-3 transition-colors ${
                      isSelected
                        ? 'bg-brand-600/10 dark:bg-brand-400/15'
                        : 'active:bg-slate-100 dark:active:bg-slate-800'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wide mb-1 ${st.badgeBg} ${st.badgeText}`}
                      >
                        {st.shortLabel}
                      </span>
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
                        {hotspot.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                        {hotspot.shortMeaning}
                      </div>
                    </div>
                    {hotspot.amountLabel && (
                      <div
                        className={`text-xs font-mono font-bold tabular-nums shrink-0 pt-1 ${st.accentText}`}
                      >
                        {hotspot.amountLabel}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalNode, document.body)
    : modalNode;
};
