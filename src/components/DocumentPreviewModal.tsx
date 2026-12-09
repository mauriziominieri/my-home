import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertTriangle,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  ShieldCheck,
  Sparkles,
  Unlock,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  formatFileSize,
  getVaultFile,
  isMaskedEncryptedFileName,
  resolveDocumentDisplayFileName,
  resolveVaultBlobPresentation,
  ShareableItemPayload,
  triggerBlobDownload,
} from '../utils/documentVault';
import { getVaultCryptoState, isVaultLockedError, VaultLockedReason } from '../utils/vaultCrypto';
import { resolveApiUrl } from '../utils/apiBase';
import { PayslipInteractiveModal } from './PayslipInteractiveModal';

if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

export interface DocumentPreviewTarget {
  title: string;
  subtitle?: string;
  attachmentKey?: string;
  cloudUrl?: string;
  fileName?: string;
  mimeType?: string;
  sharePayload: ShareableItemPayload;
  readOnly?: boolean;
  isPayslip?: boolean;
  documentKind?: 'payslip' | 'cu_cud';
}

interface DocumentPreviewModalProps {
  target: DocumentPreviewTarget | null;
  onClose: () => void;
  onRequestVaultUnlock?: (reason: VaultLockedReason, onUnlocked: () => void) => void;
}

type PreviewContent =
  | {
      kind: 'pdf';
      bytes: Uint8Array;
      blob: Blob;
      fileName: string;
      size: number;
    }
  | {
      kind: 'image';
      url: string;
      blob: Blob;
      fileName: string;
      size: number;
    }
  | {
      kind: 'html';
      html: string;
      blob: Blob;
      fileName: string;
      size: number;
      externalUrl?: string;
    }
  | {
      kind: 'text';
      text: string;
      blob: Blob;
      fileName: string;
      size: number;
    }
  | {
      kind: 'binary';
      blob: Blob;
      fileName: string;
      mimeType: string;
      size: number;
    }
  | {
      kind: 'external';
      externalUrl: string;
      fallbackHtml: string;
      fallbackFileName: string;
    };

interface PdfCanvasPageProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNumber: number;
  zoom: number;
  containerWidth: number;
}

const PdfCanvasPage: React.FC<PdfCanvasPageProps> = ({
  pdfDoc,
  pageNumber,
  zoom,
  containerWidth,
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isVisible, setIsVisible] = useState(pageNumber <= 3);
  const [renderedKey, setRenderedKey] = useState<string>('');
  const [aspectHeight, setAspectHeight] = useState<number>(480);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setIsVisible(true);
        }
      },
      { rootMargin: '450px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const targetRenderWidth = useMemo(() => {
    const safeContainer = Math.max(260, containerWidth || 340);
    return Math.round(safeContainer * zoom);
  }, [containerWidth, zoom]);

  const currentKey = `${pageNumber}:${targetRenderWidth}`;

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

        setAspectHeight(Math.round(viewport.height));

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;

        canvas.width = Math.max(1, Math.floor(viewport.width * dpr));
        canvas.height = Math.max(1, Math.floor(viewport.height * dpr));
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderTask = page.render({
          canvas,
          canvasContext: ctx,
          viewport,
        });
        await renderTask.promise;
        if (!cancelled) {
          setRenderedKey(currentKey);
        }
      } catch {
        // ignore cancellation errors on zoom or close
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
  }, [isVisible, pdfDoc, pageNumber, targetRenderWidth, currentKey]);

  return (
    <div
      ref={wrapperRef}
      className="relative flex flex-col items-center bg-white sm:rounded-lg border-y sm:border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden mx-auto"
      style={{
        width: `${targetRenderWidth}px`,
        minHeight: renderedKey === currentKey ? undefined : `${aspectHeight}px`,
      }}
    >
      <canvas ref={canvasRef} className="block max-w-full" />
      <div className="w-full px-3 py-1 bg-slate-50 dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 text-[10px] font-mono text-slate-400 dark:text-slate-500 text-center tabular-nums">
        Pagina {pageNumber} di {pdfDoc.numPages}
      </div>
    </div>
  );
};

function looksLikePdfBytes(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 5) return false;
  const limit = Math.min(bytes.byteLength - 4, 1024);
  for (let i = 0; i <= limit; i++) {
    if (
      bytes[i] === 0x25 && // %
      bytes[i + 1] === 0x50 && // P
      bytes[i + 2] === 0x44 && // D
      bytes[i + 3] === 0x46 // F
    ) {
      return true;
    }
  }
  return false;
}

export const DocumentPreviewModal: React.FC<DocumentPreviewModalProps> = ({
  target,
  onClose,
  onRequestVaultUnlock,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockedReason, setLockedReason] = useState<VaultLockedReason | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [isEncryptedFile, setIsEncryptedFile] = useState(false);
  const [content, setContent] = useState<PreviewContent | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [zoom, setZoom] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(true);
  const [containerWidth, setContainerWidth] = useState(340);
  const [interactivePayslipOpen, setInteractivePayslipOpen] = useState(false);
  const bodyScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!target) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [target, onClose]);

  useEffect(() => {
    const el = bodyScrollRef.current;
    if (!el) return;
    const updateWidth = () => {
      const paddingAllowance = isFullscreen ? 8 : 24;
      const maxTarget = isFullscreen ? 1400 : 840;
      const inner = Math.max(260, el.clientWidth - paddingAllowance);
      setContainerWidth(Math.min(inner, maxTarget));
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [target, isFullscreen]);

  useEffect(() => {
    if (!target) {
      setContent(null);
      setError(null);
      setLockedReason(null);
      setIsEncryptedFile(false);
      setLoading(false);
      setZoom(1);
      setIsFullscreen(true);
      setInteractivePayslipOpen(false);
      return;
    }

    let cancelled = false;
    let createdObjectUrl: string | null = null;

    setLoading(true);
    setError(null);
    setLockedReason(null);
    setIsEncryptedFile(false);
    setContent(null);
    setZoom(1);
    setIsFullscreen(true);
    setInteractivePayslipOpen(false);

    const resolveFromBlob = async (
      blob: Blob,
      rawName: string,
      rawMime: string
    ): Promise<PreviewContent> => {
      const presentation = await resolveVaultBlobPresentation(blob, rawName, rawMime, target.title);
      const effectiveBlob = presentation.typedBlob;
      const effectiveName = presentation.fileName;
      const nameLower = effectiveName.toLowerCase();
      const mimeLower = presentation.mimeType.toLowerCase();
      const buf = await effectiveBlob.arrayBuffer();
      const bytes = new Uint8Array(buf);

      if (
        mimeLower.includes('pdf') ||
        nameLower.endsWith('.pdf') ||
        looksLikePdfBytes(bytes)
      ) {
        const normalized =
          effectiveBlob.type === 'application/pdf'
            ? effectiveBlob
            : new Blob([bytes], { type: 'application/pdf' });
        return {
          kind: 'pdf',
          bytes,
          blob: normalized,
          fileName: nameLower.endsWith('.pdf') ? effectiveName : `${effectiveName}.pdf`,
          size: normalized.size,
        };
      }

      if (
        (mimeLower.startsWith('image/') && !mimeLower.includes('heic') && !mimeLower.includes('tiff')) ||
        /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(nameLower)
      ) {
        const url = URL.createObjectURL(effectiveBlob);
        createdObjectUrl = url;
        return {
          kind: 'image',
          url,
          blob: effectiveBlob,
          fileName: effectiveName,
          size: effectiveBlob.size,
        };
      }

      if (mimeLower.includes('html') || /\.(html?)$/i.test(nameLower)) {
        const html = await effectiveBlob.text();
        return {
          kind: 'html',
          html,
          blob: effectiveBlob,
          fileName: effectiveName,
          size: effectiveBlob.size,
        };
      }

      if (
        mimeLower.startsWith('text/') ||
        mimeLower.includes('json') ||
        mimeLower.includes('xml') ||
        /\.(txt|csv|json|md|xml|log)$/i.test(nameLower)
      ) {
        const text = await effectiveBlob.text();
        return {
          kind: 'text',
          text,
          blob: effectiveBlob,
          fileName: effectiveName,
          size: effectiveBlob.size,
        };
      }

      return {
        kind: 'binary',
        blob: effectiveBlob,
        fileName: effectiveName,
        mimeType: presentation.mimeType || 'application/octet-stream',
        size: effectiveBlob.size,
      };
    };

    void (async () => {
      try {
        if (!target.readOnly && target.attachmentKey) {
          const stored = await getVaultFile(target.attachmentKey);
          if (cancelled) return;
          if (stored && stored.blob && stored.blob.size > 0) {
            setIsEncryptedFile(Boolean(stored.encrypted));
            const effectiveFileName = resolveDocumentDisplayFileName(
              stored.fileName,
              resolveDocumentDisplayFileName(target.fileName, target.title, 'documento.pdf'),
              'documento.pdf'
            );
            const resolved = await resolveFromBlob(
              stored.blob,
              effectiveFileName,
              stored.mimeType || target.mimeType || stored.blob.type
            );
            if (!cancelled) setContent(resolved);
            return;
          }
        }

        if (target.cloudUrl && /^https?:\/\//i.test(target.cloudUrl.trim())) {
          const cleanUrl = target.cloudUrl.trim();
          const fetchEp = resolveApiUrl('/api/researches/fetch-document');
          if (fetchEp) {
            try {
              const unmaskedTargetFileName = !isMaskedEncryptedFileName(target.fileName)
                ? target.fileName
                : undefined;
              const resp = await fetch(fetchEp, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  url: cleanUrl,
                  title: target.title || unmaskedTargetFileName || 'documento',
                  allowLargePdf: true,
                }),
              });
              const ct = (resp.headers.get('content-type') || '').toLowerCase();
              if (resp.ok && !ct.includes('application/json') && !ct.includes('text/html')) {
                const remoteBlob = await resp.blob();
                if (!cancelled && remoteBlob.size > 0) {
                  const resolved = await resolveFromBlob(
                    remoteBlob,
                    unmaskedTargetFileName || target.title || 'documento.pdf',
                    ct || remoteBlob.type
                  );
                  if (!cancelled) setContent(resolved);
                  return;
                }
              }
            } catch {
              // fallback cleanly to external link / HTML card
            }
          }

          if (!cancelled) {
            setContent({
              kind: 'external',
              externalUrl: cleanUrl,
              fallbackHtml: target.sharePayload.htmlDocument,
              fallbackFileName: target.sharePayload.fallbackFileName,
            });
          }
          return;
        }

        const fallbackBlob = new Blob([target.sharePayload.htmlDocument], {
          type: 'text/html;charset=utf-8',
        });
        if (!cancelled) {
          setContent({
            kind: 'html',
            html: target.sharePayload.htmlDocument,
            blob: fallbackBlob,
            fileName: target.sharePayload.fallbackFileName,
            size: fallbackBlob.size,
          });
        }
      } catch (err) {
        if (!cancelled) {
          if (isVaultLockedError(err)) {
            setLockedReason(err.reason);
            setError(null);
          } else {
            setError(
              err instanceof Error
                ? err.message
                : 'Impossibile caricare il documento per l’anteprima.'
            );
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [target, reloadToken]);

  useEffect(() => {
    if (!content || content.kind !== 'pdf') {
      setPdfDoc(null);
      return;
    }

    let cancelled = false;
    let activeDoc: pdfjsLib.PDFDocumentProxy | null = null;
    const task = pdfjsLib.getDocument({ data: content.bytes.slice() });

    void task.promise
      .then((doc) => {
        if (cancelled) {
          void doc.cleanup();
          void task.destroy();
          return;
        }
        activeDoc = doc;
        setPdfDoc(doc);
      })
      .catch(() => {
        if (!cancelled) {
          setError('Impossibile decodificare le pagine di questo PDF.');
        }
      });

    return () => {
      cancelled = true;
      if (activeDoc) {
        void activeDoc.cleanup();
      }
      void task.destroy();
      setPdfDoc(null);
    };
  }, [content]);

  if (!target) return null;

  const handleDownloadCurrent = () => {
    if (!content) return;
    if (content.kind === 'external') {
      const htmlBlob = new Blob([content.fallbackHtml], {
        type: 'text/html;charset=utf-8',
      });
      triggerBlobDownload(htmlBlob, content.fallbackFileName);
      return;
    }
    triggerBlobDownload(content.blob, content.fileName, { isEncrypted: isEncryptedFile });
  };

  const modalNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={target.title}
      className={
        isFullscreen
          ? 'fixed inset-0 z-[95] flex flex-col bg-slate-100 dark:bg-slate-950'
          : 'fixed inset-0 z-[95] flex items-end md:items-center justify-center bg-slate-950/75 backdrop-blur-xs pt-[max(0.75rem,calc(env(safe-area-inset-top)+0.5rem))] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] md:p-4'
      }
      onClick={isFullscreen ? undefined : onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={
          isFullscreen
            ? 'w-full flex-1 min-h-0 flex flex-col bg-slate-100 dark:bg-slate-950 overflow-hidden'
            : 'w-full h-[min(92dvh,100%)] max-h-full md:h-[88vh] md:max-w-4xl flex flex-col bg-slate-100 dark:bg-slate-950 border-t md:border border-slate-200 dark:border-slate-800 rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden'
        }
      >
        {/* Top bar */}
        <div
          className={`bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 ${
            isFullscreen
              ? 'pt-[max(0.5rem,calc(env(safe-area-inset-top)+0.25rem))] pb-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:pl-[max(1rem,env(safe-area-inset-left))] sm:pr-[max(1rem,env(safe-area-inset-right))]'
              : 'px-3 sm:px-4 py-2'
          }`}
        >
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              {target.title}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
              {content && 'fileName' in content && !isMaskedEncryptedFileName(content.fileName)
                ? `${content.fileName}${content.size > 0 ? ` · ${formatFileSize(content.size)}` : ''}`
                : target.subtitle ||
                  resolveDocumentDisplayFileName(
                    target.fileName,
                    target.title,
                    'Anteprima documento'
                  )}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {(target.isPayslip ||
              target.documentKind === 'cu_cud' ||
              /\bcertificazione\s*unica\b|\bcu\s*20\d{2}\b|\bcud\b/i.test(
                `${target.title || ''} ${target.fileName || ''}`
              )) &&
              content?.kind === 'pdf' &&
              pdfDoc && (
              <button
                type="button"
                onClick={() => setInteractivePayslipOpen(true)}
                title="Spiega ogni voce direttamente sul PDF"
                className="min-h-[40px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 text-xs font-semibold rounded-xl border border-brand-500/40 bg-brand-600/10 dark:bg-brand-400/15 text-brand-700 dark:text-brand-300 hover:bg-brand-600/18 dark:hover:bg-brand-400/25 transition-colors"
              >
                <Sparkles className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden sm:inline">Spiega voci sul PDF</span>
                <span className="sm:hidden">Spiega</span>
              </button>
            )}

            {content?.kind === 'pdf' && pdfDoc && (
              <div className="inline-flex items-center rounded-xl sm:rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
                  aria-label="Riduci zoom"
                  title="Riduci zoom"
                  className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 sm:p-1.5 inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg sm:rounded"
                >
                  <ZoomOut className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                </button>
                <span className="px-1.5 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                  aria-label="Aumenta zoom"
                  title="Aumenta zoom"
                  className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 sm:p-1.5 inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg sm:rounded"
                >
                  <ZoomIn className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setIsFullscreen((prev) => !prev)}
              aria-label={isFullscreen ? 'Riduci in finestra' : 'Schermo intero'}
              title={isFullscreen ? 'Riduci in finestra' : 'Schermo intero'}
              className="hidden md:inline-flex min-w-[36px] min-h-[36px] items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>

            {content && (
              <button
                type="button"
                onClick={handleDownloadCurrent}
                aria-label="Scarica"
                title="Scarica"
                className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center gap-1.5 px-3 sm:px-3 py-1.5 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 dark:text-slate-950 dark:bg-brand-400 dark:hover:bg-brand-300 rounded-xl transition-colors"
              >
                <Download className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                <span className="hidden sm:inline">Scarica</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Chiudi anteprima"
              className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] inline-flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Viewer Body */}
        <div
          ref={bodyScrollRef}
          className={
            isFullscreen
              ? 'flex-1 min-h-0 overflow-auto py-1 sm:py-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.25rem,env(safe-area-inset-left))] pr-[max(0.25rem,env(safe-area-inset-right))] sm:pl-[max(0.5rem,env(safe-area-inset-left))] sm:pr-[max(0.5rem,env(safe-area-inset-right))] space-y-2'
              : 'flex-1 min-h-0 overflow-auto p-3 sm:p-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] space-y-3'
          }
        >
          {loading ? (
            <div className="h-full min-h-[260px] flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin text-brand-600 dark:text-brand-400" />
              <span className="text-xs font-medium">
                {isEncryptedFile ? 'Decifratura sicura in corso...' : 'Caricamento documento in corso...'}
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
                    ? 'Attiva la cifratura automatica AES-256-GCM legata al tuo Account Google.'
                    : getVaultCryptoState().accountAutoUnlock
                      ? 'Conferma un’ultima volta la tua chiave precedente per collegarla all’Account Google (dalla prossima volta si aprirà in automatico).'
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
                Anteprima non disponibile
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{error}</p>
            </div>
          ) : content?.kind === 'pdf' ? (
            pdfDoc ? (
              <div className={isFullscreen ? 'space-y-2 pb-2' : 'space-y-3 pb-4'}>
                {Array.from({ length: pdfDoc.numPages }, (_, idx) => idx + 1).map((pageNum) => (
                  <PdfCanvasPage
                    key={pageNum}
                    pdfDoc={pdfDoc}
                    pageNumber={pageNum}
                    zoom={zoom}
                    containerWidth={containerWidth}
                  />
                ))}
              </div>
            ) : (
              <div className="h-full min-h-[240px] flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin text-brand-600 dark:text-brand-400" />
                <span className="text-xs">Rendering pagine PDF...</span>
              </div>
            )
          ) : content?.kind === 'image' ? (
            <div className="flex items-center justify-center min-h-full">
              <img
                src={content.url}
                alt={target.title}
                className="max-w-full max-h-full object-contain rounded-lg shadow-sm bg-white"
              />
            </div>
          ) : content?.kind === 'html' ? (
            <iframe
              title={target.title}
              sandbox=""
              srcDoc={content.html}
              className="w-full h-full min-h-[75vh] bg-white rounded-lg border border-slate-200 dark:border-slate-800"
            />
          ) : content?.kind === 'text' ? (
            <pre className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
              {content.text}
            </pre>
          ) : content?.kind === 'external' ? (
            <div className="space-y-3">
              <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  Documento collegato tramite link esterno:
                </div>
                <a
                  href={content.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 dark:text-slate-950 dark:bg-brand-400 rounded-xl transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Apri link esterno</span>
                </a>
              </div>
              <iframe
                title={target.title}
                sandbox=""
                srcDoc={content.fallbackHtml}
                className="w-full min-h-[58vh] bg-white rounded-xl border border-slate-200 dark:border-slate-800"
              />
            </div>
          ) : content?.kind === 'binary' ? (
            <div className="max-w-md mx-auto my-8 p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl text-center space-y-3">
              <FileText className="w-8 h-8 text-brand-600 dark:text-brand-400 mx-auto" />
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100 break-all">
                {content.fileName}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Anteprima diretta non supportata per questo formato ({content.mimeType}). Usa il pulsante qui sotto per scaricarlo.
              </p>
              <button
                type="button"
                onClick={handleDownloadCurrent}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 dark:text-slate-950 dark:bg-brand-400 rounded-xl"
              >
                <Download className="w-4 h-4" />
                <span>Scarica file</span>
              </button>
            </div>
          ) : null}
        </div>
      </div>
      {interactivePayslipOpen && content?.kind === 'pdf' && (
        <PayslipInteractiveModal
          target={{
            title: target.title,
            subtitle: target.subtitle,
            initialPdfBytes: content.bytes,
            fileName: content.fileName,
            readOnly: target.readOnly,
          }}
          documentKind={
            target.documentKind ||
            (!target.isPayslip &&
            /\bcertificazione\s*unica\b|\bcu\s*20\d{2}\b|\bcud\b/i.test(
              `${target.title || ''} ${target.fileName || ''}`
            )
              ? 'cu_cud'
              : 'payslip')
          }
          onClose={() => setInteractivePayslipOpen(false)}
          onRequestVaultUnlock={onRequestVaultUnlock}
        />
      )}
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalNode, document.body)
    : modalNode;
};
