import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  FileText,
  FileUp,
  Loader2,
  Receipt,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { BillRecord, TariBillRecord, WaterBillRecord } from '../types/home';
import {
  BillImportIdentityCandidate,
  DuplicateBillError,
  ImportedBillDraft,
  RejectedBillFile,
  buildBillIdentityKeySet,
  getBillImportIdentityKeys,
  parseBillText,
  parseImportedBillFilesDetailed,
} from '../utils/billImporter';
import { MAX_CLOUD_FILE_BYTES } from '../utils/documentVault';
import { SwipeableSheet } from './SwipeableSheet';

interface BillImportModalProps {
  defaultKind?: 'luce' | 'acqua' | 'tari';
  existingElectricityBills?: BillRecord[];
  existingWaterBills?: WaterBillRecord[];
  existingTariBills?: TariBillRecord[];
  onClose: () => void;
  onSaveElectricityBill?: (bill: BillRecord, pdfFile: File) => Promise<void>;
  onSaveWaterBill?: (bill: Omit<WaterBillRecord, 'id'>, pdfFile: File) => Promise<void>;
  onSaveTariBill?: (bill: Omit<TariBillRecord, 'id'>, pdfFile: File) => Promise<void>;
}

export function BillImportModal({
  defaultKind,
  existingElectricityBills = [],
  existingWaterBills = [],
  existingTariBills = [],
  onClose,
  onSaveElectricityBill,
  onSaveWaterBill,
  onSaveTariBill,
}: BillImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const savedIdentityKeysRef = useRef<Set<string>>(new Set());
  const [parsing, setParsing] = useState(false);
  const [savingAll, setSavingAll] = useState(false);
  const [savedCount, setSavedCount] = useState(0);
  const [duplicateCount, setDuplicateCount] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rejectedFiles, setRejectedFiles] = useState<RejectedBillFile[]>([]);
  const [drafts, setDrafts] = useState<ImportedBillDraft[]>([]);
  const [expandedRawId, setExpandedRawId] = useState<string | null>(null);
  const [forceTypeOnUpload, setForceTypeOnUpload] = useState<'auto' | 'luce' | 'acqua' | 'tari'>(
    defaultKind || 'auto'
  );

  function getArchiveIdentityKeys(): Set<string> {
    const keys = buildBillIdentityKeySet([
      ...existingElectricityBills.map((data) => ({ kind: 'luce' as const, data })),
      ...existingWaterBills.map((data) => ({ kind: 'acqua' as const, data })),
      ...existingTariBills.map((data) => ({ kind: 'tari' as const, data })),
    ]);
    for (const key of savedIdentityKeysRef.current) {
      keys.add(key);
    }
    return keys;
  }

  function isPdfFile(file: File): boolean {
    return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  }

  function isReadyForAutomaticSave(draft: ImportedBillDraft): boolean {
    if (draft.confidence !== 'alta') return false;
    if (draft.kind === 'luce') {
      return Boolean(
        draft.data.invoiceNumber.trim() &&
          draft.data.period.trim() &&
          draft.data.kwh > 0 &&
          draft.data.totalPaid > 0
      );
    }
    if (draft.kind === 'acqua') {
      return Boolean(
        draft.data.invoiceNumber.trim() &&
          draft.data.period.trim() &&
          draft.data.cubicMeters > 0 &&
          draft.data.totalPaid > 0
      );
    }
    return Boolean(
      draft.data.noticeNumber.trim() && draft.data.period.trim() && draft.data.totalPaid > 0
    );
  }

  async function handleFilesSelected(files: FileList | null) {
    if (!files || files.length === 0) return;
    const allFiles = Array.from(files);
    const pdfFiles = allFiles.filter(isPdfFile);
    const nonPdfRejected: RejectedBillFile[] = allFiles
      .filter((file) => !isPdfFile(file))
      .map((file) => ({
        fileName: file.name,
        reason: 'Formato non valido: sono accettati solo PDF originali di bollette (file ignorato).',
      }));

    if (pdfFiles.length === 0) {
      setErrorMsg(null);
      setRejectedFiles(nonPdfRejected);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setParsing(true);
    setErrorMsg(null);
    setRejectedFiles([]);
    setSavedCount(0);
    setDuplicateCount(0);
    try {
      const forced = forceTypeOnUpload === 'auto' ? undefined : forceTypeOnUpload;
      const { drafts: parsed, rejected } = await parseImportedBillFilesDetailed(pdfFiles, forced);
      const combinedRejected = [...nonPdfRejected, ...rejected];
      if (combinedRejected.length > 0) {
        setRejectedFiles(combinedRejected);
      }

      if (parsed.length === 0) {
        if (combinedRejected.length === 0) {
          setErrorMsg(
            'Nessuna bolletta riconosciuta. Carica il PDF originale di una bolletta Luce, Acqua o TARI.'
          );
        }
      } else {
        const seenKeys = getArchiveIdentityKeys();
        for (const key of buildBillIdentityKeySet(drafts)) {
          seenKeys.add(key);
        }
        const uniqueParsed: ImportedBillDraft[] = [];
        let duplicates = 0;
        for (const draft of parsed) {
          const keys = getBillImportIdentityKeys(draft);
          if (keys.some((key) => seenKeys.has(key))) {
            duplicates++;
            continue;
          }
          keys.forEach((key) => seenKeys.add(key));
          uniqueParsed.push(draft);
        }
        if (duplicates > 0) setDuplicateCount(duplicates);
        if (uniqueParsed.length === 0) {
          return;
        }

        const reviewDrafts: ImportedBillDraft[] = [];
        let autoSaved = 0;
        for (const draft of uniqueParsed) {
          if (!isReadyForAutomaticSave(draft)) {
            reviewDrafts.push(draft);
            continue;
          }
          try {
            const didSave = await saveDraft(draft);
            if (didSave) {
              autoSaved++;
            } else {
              duplicates++;
            }
          } catch (err) {
            reviewDrafts.push(draft);
            setErrorMsg(
              err instanceof Error
                ? err.message
                : 'Salvataggio automatico non riuscito: controlla i dati e riprova.'
            );
          }
        }
        if (duplicates > 0) setDuplicateCount(duplicates);
        if (reviewDrafts.length > 0) {
          setDrafts((prev) => [...prev, ...reviewDrafts]);
        }
        if (autoSaved > 0) setSavedCount((count) => count + autoSaved);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Errore durante la lettura del file bolletta.'
      );
    } finally {
      setParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function handleSwitchKind(draftId: string, nextKind: 'luce' | 'acqua' | 'tari') {
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.id !== draftId || d.kind === nextKind) return d;
        const reparsed = parseBillText(d.rawPreview || '', d.fileName, nextKind)[0];
        if (!reparsed) return d;
        return { ...reparsed, id: d.id, sourceFile: d.sourceFile };
      })
    );
  }

  function updateElecField<K extends keyof BillRecord>(
    draftId: string,
    key: K,
    value: BillRecord[K]
  ) {
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.id !== draftId || d.kind !== 'luce') return d;
        const nextData = { ...d.data, [key]: value };
        if (key === 'totalPaid' || key === 'canoneTv') {
          nextData.electricityOnly = Math.max(
            0,
            Math.round((Number(nextData.totalPaid) - Number(nextData.canoneTv)) * 100) / 100
          );
        }
        if (key === 'issueDate' && typeof value === 'string') {
          const dm = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
          if (dm) {
            nextData.year = Number(dm[3]);
            nextData.sortKey = `${dm[3]}-${dm[2]}`;
          }
        }
        return { ...d, data: nextData };
      })
    );
  }

  function updateWaterField<K extends keyof Omit<WaterBillRecord, 'id'>>(
    draftId: string,
    key: K,
    value: Omit<WaterBillRecord, 'id'>[K]
  ) {
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.id !== draftId || d.kind !== 'acqua') return d;
        return { ...d, data: { ...d.data, [key]: value } };
      })
    );
  }

  function updateTariField<K extends keyof Omit<TariBillRecord, 'id'>>(
    draftId: string,
    key: K,
    value: Omit<TariBillRecord, 'id'>[K]
  ) {
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.id !== draftId || d.kind !== 'tari') return d;
        return { ...d, data: { ...d.data, [key]: value } };
      })
    );
  }

  async function saveDraft(draft: ImportedBillDraft): Promise<boolean> {
    if (!draft.sourceFile || !isPdfFile(draft.sourceFile)) {
      throw new Error('Per registrare una bolletta è necessario allegare il PDF originale.');
    }
    const keys = getBillImportIdentityKeys(draft);
    const knownKeys = getArchiveIdentityKeys();
    if (keys.some((key) => knownKeys.has(key))) {
      return false;
    }
    try {
      if (draft.kind === 'luce' && onSaveElectricityBill) {
        await onSaveElectricityBill(draft.data, draft.sourceFile);
      } else if (draft.kind === 'acqua' && onSaveWaterBill) {
        await onSaveWaterBill(draft.data, draft.sourceFile);
      } else if (draft.kind === 'tari' && onSaveTariBill) {
        await onSaveTariBill(draft.data, draft.sourceFile);
      } else {
        throw new Error('Salvataggio non disponibile per questo tipo di bolletta (effettua prima il login).');
      }
      keys.forEach((key) => savedIdentityKeysRef.current.add(key));
      return true;
    } catch (err) {
      if (err instanceof DuplicateBillError) {
        keys.forEach((key) => savedIdentityKeysRef.current.add(key));
        return false;
      }
      throw err;
    }
  }

  async function handleSaveSingle(draft: ImportedBillDraft) {
    setErrorMsg(null);
    try {
      const didSave = await saveDraft(draft);
      setDrafts((prev) => prev.filter((d) => d.id !== draft.id));
      if (didSave) {
        setSavedCount((c) => c + 1);
      } else {
        setDuplicateCount((c) => c + 1);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Errore nel salvataggio su Firebase.');
    }
  }

  async function handleSaveAll() {
    if (drafts.length === 0) return;
    setSavingAll(true);
    setErrorMsg(null);
    let ok = 0;
    let skipped = 0;
    try {
      const remaining: ImportedBillDraft[] = [];
      for (const d of drafts) {
        try {
          const didSave = await saveDraft(d);
          if (didSave) {
            ok++;
          } else {
            skipped++;
          }
        } catch (err) {
          remaining.push(d);
          setErrorMsg(err instanceof Error ? err.message : 'Errore nel salvataggio di una bolletta.');
        }
      }
      setDrafts(remaining);
      if (ok > 0) setSavedCount((c) => c + ok);
      if (skipped > 0) setDuplicateCount((c) => c + skipped);
      if (remaining.length === 0 && skipped === 0) {
        onClose();
      }
    } finally {
      setSavingAll(false);
    }
  }

  return (
    <SwipeableSheet
      portal
      mobileBreakpoint="sm"
      disabled={savingAll}
      onDismiss={onClose}
      backdropClassName="fixed inset-0 z-[85] flex items-end sm:items-center justify-center bg-stone-950/60 dark:bg-black/75 backdrop-blur-[2px] p-0 sm:p-4 animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-4xl max-h-[min(92dvh,100%)] sm:max-h-[min(90vh,100%)] flex flex-col bg-white dark:bg-spesa-card border-t sm:border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
      ariaLabel="Importa bollette da PDF"
    >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0" aria-hidden="true">
          <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-spesa-strong" />
        </div>
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 dark:border-spesa-border flex items-start sm:items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 dark:text-stone-100 flex items-center gap-2">
              <FileUp className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
              <span>Importa bollette da PDF</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5 leading-relaxed">
              I dati vengono estratti solo dal PDF originale. Se manca un dato puoi correggere la bozza; il PDF deve poter essere archiviato su Firebase prima di registrare la bolletta.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi importazione bollette"
            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center sm:p-1.5 text-slate-500 dark:text-stone-400 hover:text-slate-900 dark:hover:text-stone-100 hover:bg-slate-100 dark:hover:bg-spesa-subtle rounded-xl sm:rounded-lg shrink-0"
          >
            <X className="w-5 h-5 sm:w-4 sm:h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Upload Bar */}
          <div className="bg-slate-50 dark:bg-spesa-canvas/70 border border-dashed border-sky-400/70 dark:border-sky-500/40 rounded-2xl sm:rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-2 sm:space-y-1">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <Upload className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <span>Seleziona uno o più file dal dispositivo</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs sm:text-[11px] text-slate-500 dark:text-slate-400">
                <span className="w-full sm:w-auto">Tipo rilevamento:</span>
                {(['auto', 'luce', 'acqua', 'tari'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setForceTypeOnUpload(t)}
                    className={`min-h-[40px] sm:min-h-0 px-3 py-1.5 sm:px-2 sm:py-0.5 rounded-xl sm:rounded border transition-colors ${
                      forceTypeOnUpload === t
                        ? 'bg-sky-50 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-500/40 font-semibold'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {t === 'auto'
                      ? 'Automatico'
                      : t === 'luce'
                        ? 'Luce'
                        : t === 'acqua'
                          ? 'Acqua'
                          : 'TARI'}
                  </button>
                ))}
              </div>
            </div>

            <div className="w-full sm:w-auto">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,application/pdf"
                onChange={(e) => void handleFilesSelected(e.target.files)}
                className="hidden"
              />
              <button
                type="button"
                disabled={parsing}
                onClick={() => fileInputRef.current?.click()}
                className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 dark:text-slate-950 dark:bg-sky-500 dark:hover:bg-sky-400 disabled:opacity-60 rounded-xl sm:rounded-lg transition-colors"
              >
                {parsing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Analisi in corso...
                  </>
                ) : (
                  <>
                    <FileUp className="w-4 h-4" />
                    Scegli PDF
                  </>
                )}
              </button>
            </div>
          </div>

          {rejectedFiles.length > 0 && (
            <div className="px-3.5 py-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/35 text-xs text-amber-900 dark:text-amber-200 space-y-1.5">
              <div className="flex items-center justify-between gap-2 font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  {rejectedFiles.length === 1
                    ? '1 file ignorato perché non riconosciuto come bolletta'
                    : `${rejectedFiles.length} file ignorati perché non riconosciuti come bollette`}
                </span>
                <button
                  type="button"
                  aria-label="Chiudi avviso file ignorati"
                  onClick={() => setRejectedFiles([])}
                  className="min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center sm:p-0.5 text-amber-700/70 hover:text-amber-900 dark:text-amber-300/70 dark:hover:text-amber-100 rounded-lg"
                >
                  <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                </button>
              </div>
              <ul className="space-y-1 pl-5 list-disc text-[11px]">
                {rejectedFiles.map((item, idx) => (
                  <li key={`${item.fileName}-${idx}`}>
                    <span className="font-mono font-semibold">{item.fileName}</span>: {item.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {errorMsg && (
            <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/35 text-xs text-rose-800 dark:text-rose-200">
              {errorMsg}
            </div>
          )}

          {duplicateCount > 0 && (
            <div className="px-3.5 py-2.5 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/35 text-xs text-indigo-800 dark:text-indigo-200">
              {duplicateCount === 1
                ? '1 bolletta già presente in archivio è stata ignorata.'
                : `${duplicateCount} bollette già presenti in archivio sono state ignorate.`}
            </div>
          )}

          {savedCount > 0 && (
            <div className="px-3.5 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Salvate {savedCount} {savedCount === 1 ? 'bolletta' : 'bollette'} su Firebase!
            </div>
          )}

          {/* Drafts list */}
          {drafts.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500 space-y-1">
              <p>Nessun file ancora in coda.</p>
              <p>Carica il PDF originale di una bolletta Luce, Acqua o TARI.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {drafts.map((draft) => (
                <div
                  key={draft.id}
                  className="bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold uppercase text-[10px] border ${
                          draft.kind === 'luce'
                            ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30'
                            : draft.kind === 'acqua'
                              ? 'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-500/30'
                              : 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-500/30'
                        }`}
                      >
                        {draft.kind === 'luce' ? (
                          <Zap className="w-3 h-3" />
                        ) : draft.kind === 'acqua' ? (
                          <Droplets className="w-3 h-3" />
                        ) : (
                          <Receipt className="w-3 h-3" />
                        )}
                        {draft.kind}
                      </span>
                      <span className="font-mono text-slate-800 dark:text-slate-200 font-medium">{draft.fileName}</span>
                      {draft.sourceFile && (
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] border ${
                            isPdfFile(draft.sourceFile) &&
                            draft.sourceFile.size > MAX_CLOUD_FILE_BYTES
                              ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30'
                              : isPdfFile(draft.sourceFile)
                                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {draft.sourceFile.size > MAX_CLOUD_FILE_BYTES
                            ? 'PDF oltre il limite Firebase'
                            : 'PDF originale richiesto'}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] ${
                          draft.confidence === 'alta'
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : draft.confidence === 'media'
                              ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Estrazione: {draft.confidence}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                      <select
                        value={draft.kind}
                        onChange={(e) =>
                          handleSwitchKind(draft.id, e.target.value as 'luce' | 'acqua' | 'tari')
                        }
                        className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2 sm:py-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl sm:rounded text-base sm:text-[11px] text-slate-800 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark]"
                      >
                        <option value="luce">Tipo: Luce</option>
                        <option value="acqua">Tipo: Acqua</option>
                        <option value="tari">Tipo: TARI</option>
                      </select>

                      {draft.rawPreview && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedRawId((prev) => (prev === draft.id ? null : draft.id))
                          }
                          className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:px-2 sm:py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded text-xs sm:text-[11px] text-slate-700 dark:text-slate-300 hover:text-sky-700 dark:hover:text-sky-300"
                        >
                          <FileText className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                          {expandedRawId === draft.id ? 'Nascondi testo' : 'Vedi testo PDF'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setDrafts((prev) => prev.filter((x) => x.id !== draft.id))}
                        aria-label="Rimuovi bozza"
                        className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center sm:p-1 text-slate-500 hover:text-rose-500 dark:hover:text-rose-400 rounded-xl sm:rounded"
                      >
                        <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                      </button>
                    </div>
                  </div>

                  {expandedRawId === draft.id && draft.rawPreview && (
                    <pre className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-[10px] font-mono text-slate-600 dark:text-slate-400 max-h-40 overflow-y-auto whitespace-pre-wrap">
                      {draft.rawPreview}
                    </pre>
                  )}

                  {draft.kind === 'luce' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      <label className="space-y-1">
                        <span className="text-[11px] sm:text-[10px] text-slate-500 dark:text-slate-400">Fornitore</span>
                        <input
                          type="text"
                          value={draft.data.supplier}
                          onChange={(e) => updateElecField(draft.id, 'supplier', e.target.value)}
                          className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded text-slate-900 dark:text-slate-100"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] sm:text-[10px] text-slate-500 dark:text-slate-400">Offerta</span>
                        <input
                          type="text"
                          value={draft.data.offerName}
                          onChange={(e) => updateElecField(draft.id, 'offerName', e.target.value)}
                          className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded text-slate-900 dark:text-slate-100"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] sm:text-[10px] text-slate-500 dark:text-slate-400">N° Fattura</span>
                        <input
                          type="text"
                          value={draft.data.invoiceNumber}
                          onChange={(e) =>
                            updateElecField(draft.id, 'invoiceNumber', e.target.value)
                          }
                          className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded font-mono text-slate-900 dark:text-slate-100"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] sm:text-[10px] text-slate-500 dark:text-slate-400">Data emissione</span>
                        <input
                          type="text"
                          value={draft.data.issueDate}
                          onChange={(e) => updateElecField(draft.id, 'issueDate', e.target.value)}
                          className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded font-mono text-slate-900 dark:text-slate-100"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] sm:text-[10px] text-slate-500 dark:text-slate-400">Periodo</span>
                        <input
                          type="text"
                          value={draft.data.period}
                          onChange={(e) => updateElecField(draft.id, 'period', e.target.value)}
                          className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded text-slate-900 dark:text-slate-100"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] sm:text-[10px] text-slate-500 dark:text-slate-400">kWh fatturati</span>
                        <input
                          type="number"
                          value={draft.data.kwh}
                          onChange={(e) => updateElecField(draft.id, 'kwh', Number(e.target.value) || 0)}
                          className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded font-mono text-slate-900 dark:text-slate-100"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] sm:text-[10px] text-slate-500 dark:text-slate-400">Canone TV (€)</span>
                        <input
                          type="number"
                          step="0.01"
                          value={draft.data.canoneTv}
                          onChange={(e) =>
                            updateElecField(draft.id, 'canoneTv', Number(e.target.value) || 0)
                          }
                          className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded font-mono text-slate-900 dark:text-slate-100"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] sm:text-[10px] text-slate-500 dark:text-slate-400">Totale pagato (€)</span>
                        <input
                          type="number"
                          step="0.01"
                          value={draft.data.totalPaid}
                          onChange={(e) =>
                            updateElecField(draft.id, 'totalPaid', Number(e.target.value) || 0)
                          }
                          className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded font-mono text-emerald-700 dark:text-emerald-300 font-semibold"
                        />
                      </label>
                    </div>
                  )}

                  {draft.kind === 'acqua' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      <label className="space-y-1">
                        <span className="text-[11px] sm:text-[10px] text-slate-500 dark:text-slate-400">N° Fattura</span>
                        <input
                          type="text"
                          value={draft.data.invoiceNumber}
                          onChange={(e) =>
                            updateWaterField(draft.id, 'invoiceNumber', e.target.value)
                          }
                          className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded font-mono text-slate-900 dark:text-slate-100"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] sm:text-[10px] text-slate-500 dark:text-slate-400">Data emissione</span>
                        <input
                          type="text"
                          value={draft.data.issueDate}
                          onChange={(e) => updateWaterField(draft.id, 'issueDate', e.target.value)}
                          className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded font-mono text-slate-900 dark:text-slate-100"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] sm:text-[10px] text-slate-500 dark:text-slate-400">Periodo</span>
                        <input
                          type="text"
                          value={draft.data.period}
                          onChange={(e) => updateWaterField(draft.id, 'period', e.target.value)}
                          className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded text-slate-900 dark:text-slate-100"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] sm:text-[10px] text-slate-500 dark:text-slate-400">Consumo (m³)</span>
                        <input
                          type="number"
                          step="0.1"
                          value={draft.data.cubicMeters}
                          onChange={(e) =>
                            updateWaterField(draft.id, 'cubicMeters', Number(e.target.value) || 0)
                          }
                          className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded font-mono text-slate-900 dark:text-slate-100"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] sm:text-[10px] text-slate-500 dark:text-slate-400">Quota fissa (€)</span>
                        <input
                          type="number"
                          step="0.01"
                          value={draft.data.fixedCostEur}
                          onChange={(e) =>
                            updateWaterField(draft.id, 'fixedCostEur', Number(e.target.value) || 0)
                          }
                          className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded font-mono text-slate-900 dark:text-slate-100"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] sm:text-[10px] text-slate-500 dark:text-slate-400">Totale pagato (€)</span>
                        <input
                          type="number"
                          step="0.01"
                          value={draft.data.totalPaid}
                          onChange={(e) =>
                            updateWaterField(draft.id, 'totalPaid', Number(e.target.value) || 0)
                          }
                          className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded font-mono text-cyan-700 dark:text-cyan-300 font-semibold"
                        />
                      </label>
                    </div>
                  )}

                  {draft.kind === 'tari' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      <label className="space-y-1">
                        <span className="text-[11px] sm:text-[10px] text-slate-500 dark:text-slate-400">N° Avviso</span>
                        <input
                          type="text"
                          value={draft.data.noticeNumber}
                          onChange={(e) =>
                            updateTariField(draft.id, 'noticeNumber', e.target.value)
                          }
                          className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded font-mono text-slate-900 dark:text-slate-100"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] sm:text-[10px] text-slate-500 dark:text-slate-400">Periodo</span>
                        <input
                          type="text"
                          value={draft.data.period}
                          onChange={(e) => updateTariField(draft.id, 'period', e.target.value)}
                          className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded text-slate-900 dark:text-slate-100"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] sm:text-[10px] text-slate-500 dark:text-slate-400">Scadenza</span>
                        <input
                          type="text"
                          value={draft.data.dueDate}
                          onChange={(e) => updateTariField(draft.id, 'dueDate', e.target.value)}
                          className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded font-mono text-slate-900 dark:text-slate-100"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] sm:text-[10px] text-slate-500 dark:text-slate-400">Importo (€)</span>
                        <input
                          type="number"
                          step="0.01"
                          value={draft.data.totalPaid}
                          onChange={(e) =>
                            updateTariField(draft.id, 'totalPaid', Number(e.target.value) || 0)
                          }
                          className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded font-mono text-indigo-700 dark:text-indigo-300 font-semibold"
                        />
                      </label>
                    </div>
                  )}

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => void handleSaveSingle(draft)}
                      className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 sm:px-3 sm:py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 dark:text-slate-950 dark:bg-emerald-500 dark:hover:bg-emerald-400 rounded-xl sm:rounded-lg transition-colors"
                    >
                      <CheckCircle2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                      Salva questa bolletta su Firebase
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:py-3.5 border-t border-slate-200 dark:border-spesa-border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 bg-slate-50 dark:bg-spesa-canvas/65 shrink-0">
          <span className="text-[11px] text-slate-500 dark:text-stone-400">
            {drafts.length > 0
              ? `${drafts.length} ${drafts.length === 1 ? 'bolletta pronta' : 'bollette pronte'} per il salvataggio`
              : 'Puoi importare più bollette insieme'}
          </span>
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-3.5 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 bg-white border border-slate-200 dark:text-stone-300 dark:hover:text-stone-100 dark:bg-spesa-subtle dark:border-spesa-border-strong rounded-xl sm:rounded-lg"
            >
              Chiudi
            </button>
            {drafts.length > 1 && (
              <button
                type="button"
                disabled={savingAll}
                onClick={() => void handleSaveAll()}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 dark:text-stone-950 dark:bg-sky-500 dark:hover:bg-sky-400 disabled:opacity-50 rounded-xl sm:rounded-lg"
              >
                {savingAll ? 'Salvataggio...' : `Salva tutte (${drafts.length}) su Firebase`}
              </button>
            )}
          </div>
        </div>
    </SwipeableSheet>
  );
}
