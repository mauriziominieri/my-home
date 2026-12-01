import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Bell,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Download,
  Droplets,
  ExternalLink,
  Eye,
  FileCheck2,
  FileUp,
  GripVertical,
  HelpCircle,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  Mail,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Share2,
  Sun,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { BillImportModal } from './BillImportModal';
import { DocumentPreviewModal, DocumentPreviewTarget } from './DocumentPreviewModal';
import { DragOverlaySectionMeta, SectionDragOverlay } from './SectionDragOverlay';
import { ShareSheetModal } from './ShareSheetModal';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { SwipeableSheet } from './SwipeableSheet';
import { useReorderableSections } from '../hooks/useReorderableSections';
import {
  buildElectricityBillSharePayload,
  buildTariBillSharePayload,
  buildWaterBillSharePayload,
  deleteVaultFiles,
  downloadShareableItem,
  getElectricityBillFileKey,
  getTariBillFileKey,
  getWaterBillFileKey,
  isOctopusContractRecord,
  listVaultFileMetadata,
  openVaultFileInNewTab,
  saveVaultFile,
  ShareableItemPayload,
  VAULT_UPDATED_EVENT,
  VaultFileMeta,
} from '../utils/documentVault';
import {
  BillRecord,
  EnergyReading,
  GsePaymentRecord,
  GsePaymentType,
  SupplierMarketOffer,
  TariBillRecord,
  WaterBillRecord,
} from '../types/home';
import {
  buildCanonicalGseStoredPeriod,
  formatCleanGsePeriod,
  formatElectricityBillDisplay,
  formatGsePaymentDisplay,
  formatGsePaymentTypeLabel,
  formatTariBillDisplay,
  formatWaterBillDisplay,
  normalizeCleanPeriodLabel,
  parseItalianDateMs,
} from '../utils/billNaming';
import {
  repairTariBillsFromVault,
  repairWaterBillsFromVault,
} from '../utils/waterBillRepair';
import {
  compareSortValues,
  parseFirstPunNumber,
  parseItDateToIso,
  SortableTh,
  SortState,
  toggleSort,
} from './SortableHeader';
import { doc } from 'firebase/firestore';
import { auth, db, trackedGetDoc as getDoc } from '../firebase';

interface BillsViewProps {
  readings: EnergyReading[];
  electricityBills?: BillRecord[];
  waterBills?: WaterBillRecord[];
  tariBills?: TariBillRecord[];
  gsePayments?: GsePaymentRecord[];
  readOnly?: boolean;
  isGmailConnected?: boolean;
  onSignIn?: () => void;
  onConnectGmail?: () => void;
  onAddElectricityBill?: (bill: BillRecord, pdfFile?: File) => Promise<void>;
  onDeleteElectricityBill?: (bill: BillRecord) => Promise<void>;
  onClearAllBills?: () => Promise<void>;
  onAddWaterBill?: (bill: Omit<WaterBillRecord, 'id'>, pdfFile?: File) => Promise<void>;
  onUpdateWaterBill?: (id: string, bill: Omit<WaterBillRecord, 'id'>) => Promise<void>;
  onDeleteWaterBill?: (bill: WaterBillRecord) => Promise<void>;
  onAddTariBill?: (bill: Omit<TariBillRecord, 'id'>, pdfFile?: File) => Promise<void>;
  onUpdateTariBill?: (id: string, bill: Omit<TariBillRecord, 'id'>) => Promise<void>;
  onToggleTariPaid?: (bill: TariBillRecord) => Promise<void>;
  onDeleteTariBill?: (id: string) => Promise<void>;
  onAddGsePayment?: (payment: Omit<GsePaymentRecord, 'id'>) => Promise<void>;
  onDeleteGsePayment?: (id: string) => Promise<void>;
  onUpdateGsePayment?: (id: string, payment: Omit<GsePaymentRecord, 'id'>) => Promise<void>;
}

interface SupplierOfferSummary {
  key: string;
  year: number;
  supplier: string;
  offerName: string;
  billCount: number;
  totalKwh: number;
  totalElectricityOnly: number;
  totalCanoneTv: number;
  totalPaid: number;
  avgRealPerKwh: number;
  avgVariablePerKwh: number;
}

type UtilityTab = 'tutte' | 'luce' | 'acqua' | 'tari' | 'gse';

type MobileBillActionTarget =
  | {
      kind: 'luce';
      title: string;
      subtitle: string;
      amountLabel: string;
      fileKey: string;
      hasPdf: boolean;
      canDelete: boolean;
      canAttachPdf: boolean;
      sharePayload: ShareableItemPayload;
      bill: BillRecord;
    }
  | {
      kind: 'acqua';
      title: string;
      subtitle: string;
      amountLabel: string;
      fileKey: string;
      hasPdf: boolean;
      canDelete: boolean;
      sharePayload: ShareableItemPayload;
      bill: WaterBillRecord;
    }
  | {
      kind: 'tari';
      title: string;
      subtitle: string;
      amountLabel: string;
      fileKey: string;
      hasPdf: boolean;
      canDelete: boolean;
      sharePayload: ShareableItemPayload;
      bill: TariBillRecord;
    }
  | {
      kind: 'gse';
      title: string;
      subtitle: string;
      amountLabel: string;
      fileKey: string;
      hasPdf: boolean;
      canDelete: boolean;
      sharePayload: ShareableItemPayload;
      payment: GsePaymentRecord;
    };

function buildGseSharePayload(
  payment: GsePaymentRecord,
  title: string
): ShareableItemPayload {
  const amountText = payment.amountEur.toFixed(2).replace('.', ',');
  const lines = [
    title,
    `Data accredito: ${payment.paymentDate} (Anno ${payment.year})`,
    `Importo accreditato: +${amountText} €`,
    payment.kwhInjected ? `Energia immessa: ${payment.kwhInjected} kWh` : '',
    payment.reference ? `Riferimento: ${payment.reference}` : '',
    payment.note ? `Note: ${payment.note}` : '',
  ].filter(Boolean);

  const html = `<!doctype html>
<html lang="it">
<head><meta charset="utf-8" /><title>${title}</title></head>
<body style="font-family:system-ui,sans-serif;margin:32px;color:#0f172a">
  <h1>${title}</h1>
  <p>Data accredito: <strong>${payment.paymentDate}</strong> · Importo: <strong>+${amountText} €</strong></p>
  ${payment.reference ? `<p>Riferimento: ${payment.reference}</p>` : ''}
  ${payment.note ? `<p>Note: ${payment.note}</p>` : ''}
</body>
</html>`;

  return {
    title,
    subtitle: `${payment.paymentDate} · +${amountText} €`,
    shareText: lines.join('\n'),
    htmlDocument: html,
    fallbackFileName: `bonifico-gse-${payment.id}.html`,
    attachmentKey: payment.attachmentFileKey,
  };
}

export function BillsView({
  electricityBills: propElectricityBills,
  waterBills: propWaterBills,
  tariBills: propTariBills = [],
  gsePayments: propGsePayments = [],
  readOnly = false,
  isGmailConnected = false,
  onSignIn,
  onConnectGmail,
  onAddElectricityBill,
  onDeleteElectricityBill,
  onAddWaterBill,
  onUpdateWaterBill,
  onDeleteWaterBill,
  onAddTariBill,
  onUpdateTariBill,
  onToggleTariPaid,
  onDeleteTariBill,
  onAddGsePayment,
  onDeleteGsePayment,
  onUpdateGsePayment,
}: BillsViewProps) {
  const [repairingWaterPeriods, setRepairingWaterPeriods] = useState(false);
  const [repairingTariNotices, setRepairingTariNotices] = useState(false);
  const [utilityTab, setUtilityTab] = useState<UtilityTab>('tutte');
  const [searchQuery, setSearchQuery] = useState('');
  const [groupAllBills, setGroupAllBills] = useState(true);
  const [allBillsSort, setAllBillsSort] = useState<
    'date_desc' | 'date_asc' | 'amount_desc' | 'name_asc'
  >('date_desc');
  const [allBillsYear, setAllBillsYear] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>(() => {
    try {
      const saved = window.localStorage.getItem('myhome_bills_view_mode_v1');
      if (saved === 'list' || saved === 'grid') return saved;
    } catch {
      // ignore storage issues
    }
    return 'list';
  });

  useEffect(() => {
    try {
      window.localStorage.setItem('myhome_bills_view_mode_v1', viewMode);
    } catch {
      // ignore storage issues
    }
  }, [viewMode]);

  const [vaultMeta, setVaultMeta] = useState<Record<string, VaultFileMeta>>({});
  const [vaultMetaLoaded, setVaultMetaLoaded] = useState(false);

  const allElectricityRecords = useMemo(() => {
    return propElectricityBills ?? [];
  }, [propElectricityBills]);

  const octopusContractRecords = useMemo(
    () => allElectricityRecords.filter(isOctopusContractRecord),
    [allElectricityRecords]
  );
  const octopusContractToManage = useMemo(
    () => propElectricityBills?.find(isOctopusContractRecord) ?? null,
    [propElectricityBills]
  );

  const bills = useMemo(
    () =>
      allElectricityRecords.filter((bill) => {
        const fileKey = bill.pdfFileKey || getElectricityBillFileKey(bill.invoiceNumber);
        return (
          !isOctopusContractRecord(bill) &&
          (readOnly ? Boolean(bill.pdfFileKey) : Boolean(bill.pdfFileKey || vaultMeta[fileKey]))
        );
      }),
    [allElectricityRecords, readOnly, vaultMeta]
  );

  const waterBills = useMemo(() => {
    return [...(propWaterBills ?? [])]
      .filter((bill) =>
        readOnly
          ? Boolean(bill.pdfFileKey)
          : Boolean(bill.pdfFileKey || vaultMeta[getWaterBillFileKey(bill.invoiceNumber)])
      )
      .sort((a, b) => a.invoiceNumber.localeCompare(b.invoiceNumber));
  }, [propWaterBills, readOnly, vaultMeta]);

  const tariBills = useMemo(() => {
    return [...propTariBills]
      .filter((bill) =>
        readOnly
          ? Boolean(bill.pdfFileKey)
          : Boolean(bill.pdfFileKey || vaultMeta[getTariBillFileKey(bill.noticeNumber)])
      )
      .sort((a, b) => b.year - a.year || a.noticeNumber.localeCompare(b.noticeNumber));
  }, [propTariBills, readOnly, vaultMeta]);

  const gsePayments = useMemo(
    () => [...propGsePayments].sort((a, b) => b.paymentDate.localeCompare(a.paymentDate)),
    [propGsePayments]
  );

  const [selectedBillYear, setSelectedBillYear] = useState<string>('all');
  const [selectedBillSupplier, setSelectedBillSupplier] = useState<string>('all');
  const [selectedWaterYear, setSelectedWaterYear] = useState<string>('all');
  const [selectedTariYear, setSelectedTariYear] = useState<string>('all');
  const [selectedGseYear, setSelectedGseYear] = useState<string>('all');

  type ElecSortKey =
    | 'date'
    | 'period'
    | 'supplier'
    | 'invoice'
    | 'kwh'
    | 'pun'
    | 'elecOnly'
    | 'total';
  type WaterSortKey = 'date' | 'period' | 'invoice' | 'mc' | 'fixed' | 'total';
  type TariSortKey = 'date' | 'period' | 'notice' | 'due' | 'source' | 'paid' | 'total';
  type GseSortKey = 'date' | 'amount';

  const [elecSort, setElecSort] = useState<SortState<ElecSortKey>>({
    key: 'date',
    dir: 'desc',
  });
  const [waterSort, setWaterSort] = useState<SortState<WaterSortKey>>({
    key: 'date',
    dir: 'desc',
  });
  const [tariSort, setTariSort] = useState<SortState<TariSortKey>>({
    key: 'date',
    dir: 'desc',
  });
  const [gseSort, setGseSort] = useState<SortState<GseSortKey>>({
    key: 'date',
    dir: 'desc',
  });

  const TRACKED_SUPPLIERS_DEFAULT: SupplierMarketOffer[] = [
    {
      supplier: 'Octopus Energy',
      offerName: 'Octopus Fissa 12M / 24M',
      rateEurKwh: 0.1727,
      fixedEurMonth: 6.0,
      estAnnualEur: 469.21,
      url: 'https://octopusenergy.it/offerta/tariffe',
      status: 'ok',
    },
    {
      supplier: 'ENGIE',
      offerName: 'Energia PuntoFisso 24M Solo Luce',
      rateEurKwh: 0.158,
      fixedEurMonth: 7.0,
      estAnnualEur: 447.4,
      url: 'https://www.engie.it/casa/offerte-luce-gas/energia-puntofisso-24mesi-singleele/',
      status: 'ok',
    },
    {
      supplier: 'Eni Plenitude',
      offerName: 'Fixa Time Luce',
      rateEurKwh: 0.2339,
      fixedEurMonth: 8.0,
      estAnnualEur: 633.97,
      url: 'https://eniplenitude.com/offerta/casa/gas-e-luce/fixa-time',
      status: 'ok',
    },
    {
      supplier: 'E.ON Energia',
      offerName: 'LuceClick 24M Verde',
      rateEurKwh: 0.1507,
      fixedEurMonth: 9.09,
      estAnnualEur: 455.69,
      url: 'https://www.eon-energia.com/luce/casa/offerta-luce-prezzo-fisso-24-mesi.html',
      status: 'ok',
    },
    {
      supplier: 'NeN',
      offerName: 'Luce Due 24M (Dieci 10A: 0.129 €/kWh)',
      rateEurKwh: 0.179,
      fixedEurMonth: 9.0,
      estAnnualEur: 519.7,
      url: 'https://nen.it/offerte-e-prezzi/prezzo-bloccato',
      status: 'ok',
    },
    {
      supplier: 'Sorgenia',
      offerName: 'Next Energy Luce Casa',
      rateEurKwh: 0.17,
      fixedEurMonth: 9.5,
      estAnnualEur: 505.0,
      url: 'https://www.sorgenia.it/offerte-luce-casa',
      status: 'ok',
    },
    {
      supplier: 'Enel Energia',
      offerName: 'Enel Fix Web Luce',
      rateEurKwh: 0.199,
      fixedEurMonth: 12.0,
      estAnnualEur: 601.7,
      url: 'https://www.enel.it/it-it/offerte-luce/enel-fix-web-luce',
      status: 'ok',
    },
  ];

  const [marketMonitor, setMarketMonitor] = useState<{
    myLockedRate: number;
    myFixedEurMonth: number;
    currentRate: number | null;
    updatedAt: string | null;
    competitors: SupplierMarketOffer[];
    bestCompetitor: SupplierMarketOffer | null;
  }>({
    myLockedRate: 0.1595,
    myFixedEurMonth: 6.0,
    currentRate: 0.1727,
    updatedAt: '2026-11-21T23:45:01Z',
    competitors: TRACKED_SUPPLIERS_DEFAULT,
    bestCompetitor: TRACKED_SUPPLIERS_DEFAULT[1],
  });

  const [importModalKind, setImportModalKind] = useState<
    'auto' | 'luce' | 'acqua' | 'tari' | null
  >(null);
  const [shareBillItem, setShareBillItem] = useState<ShareableItemPayload | null>(null);
  const [deleteBillFromShare, setDeleteBillFromShare] = useState<BillRecord | null>(null);
  const [previewTarget, setPreviewTarget] = useState<DocumentPreviewTarget | null>(null);
  const [mobileActionTarget, setMobileActionTarget] = useState<MobileBillActionTarget | null>(
    null
  );

  const attachFileInputRef = useRef<HTMLInputElement | null>(null);
  const [attachingFileKey, setAttachingFileKey] = useState<string | null>(null);
  const gseAttachmentInputRef = useRef<HTMLInputElement | null>(null);
  const [attachingGsePaymentId, setAttachingGsePaymentId] = useState<string | null>(null);

  const [attachNotice, setAttachNotice] = useState<string | null>(null);
  const [confirmDeleteOctopus, setConfirmDeleteOctopus] = useState(false);
  const [confirmDeleteGseId, setConfirmDeleteGseId] = useState<string | null>(null);
  const [openingAttachmentKey, setOpeningAttachmentKey] = useState<string | null>(null);
  const [pendingBillDelete, setPendingBillDelete] = useState<
    | { kind: 'elec'; label: string; bill: BillRecord }
    | { kind: 'water'; label: string; bill: WaterBillRecord }
    | { kind: 'tari'; label: string; bill: TariBillRecord }
    | { kind: 'gse'; label: string; payment: GsePaymentRecord }
    | null
  >(null);
  const [deletingBill, setDeletingBill] = useState(false);

  const [showGseForm, setShowGseForm] = useState(false);
  const [gseSaving, setGseSaving] = useState(false);
  const [gDate, setGDate] = useState('');
  const [gAmount, setGAmount] = useState('');
  const [gType, setGType] = useState<GsePaymentType>('altro');
  const [gReference, setGReference] = useState('');
  const [editingGsePayment, setEditingGsePayment] = useState<GsePaymentRecord | null>(null);

  const [editingTariBill, setEditingTariBill] = useState<TariBillRecord | null>(null);
  const [tPeriod, setTPeriod] = useState('');
  const [tTotalPaid, setTTotalPaid] = useState('');
  const [tDueDate, setTDueDate] = useState('');
  const [tYear, setTYear] = useState('');
  const [tPaid, setTPaid] = useState(false);
  const [tariSaving, setTariSaving] = useState(false);

  const [editingWaterBill, setEditingWaterBill] = useState<WaterBillRecord | null>(null);
  const [wPeriod, setWPeriod] = useState('');
  const [wIssueDate, setWIssueDate] = useState('');
  const [wYear, setWYear] = useState('');
  const [wCubicMeters, setWCubicMeters] = useState('');
  const [wFixedCostEur, setWFixedCostEur] = useState('');
  const [wTotalPaid, setWTotalPaid] = useState('');
  const [waterSaving, setWaterSaving] = useState(false);

  async function handleOpenAttachment(fileKey?: string, fallbackName?: string) {
    if (!fileKey || readOnly) return;
    setOpeningAttachmentKey(fileKey);
    try {
      const opened = await openVaultFileInNewTab(fileKey, undefined, fallbackName);
      if (!opened) {
        setAttachNotice('File allegato non ancora disponibile in locale/cloud per apertura diretta.');
      }
    } catch (err) {
      setAttachNotice(
        err instanceof Error ? err.message : 'Impossibile aprire l’allegato in nuova scheda.'
      );
    } finally {
      setOpeningAttachmentKey(null);
    }
  }

  function openBillPreview(params: {
    title: string;
    subtitle: string;
    fileKey?: string;
    sharePayload: ShareableItemPayload;
  }) {
    if (!params.fileKey || readOnly) return;
    const meta = vaultMeta[params.fileKey];
    setPreviewTarget({
      title: params.title,
      subtitle: params.subtitle,
      attachmentKey: params.fileKey,
      fileName: meta?.fileName,
      mimeType: meta?.mimeType || 'application/pdf',
      sharePayload: params.sharePayload,
      readOnly,
    });
  }

  async function handleConfirmBillDelete() {
    if (!pendingBillDelete) return;
    setDeletingBill(true);
    setAttachNotice(null);
    try {
      if (pendingBillDelete.kind === 'elec' && onDeleteElectricityBill) {
        await onDeleteElectricityBill(pendingBillDelete.bill);
        setAttachNotice(`Bolletta luce ${pendingBillDelete.label} e PDF eliminati.`);
      } else if (pendingBillDelete.kind === 'water' && onDeleteWaterBill) {
        await onDeleteWaterBill(pendingBillDelete.bill);
        setAttachNotice(`Bolletta acqua ${pendingBillDelete.label} e PDF eliminati.`);
      } else if (pendingBillDelete.kind === 'tari' && onDeleteTariBill) {
        await onDeleteTariBill(pendingBillDelete.bill.id);
        setAttachNotice(`Avviso TARI ${pendingBillDelete.label} e PDF eliminati.`);
      } else if (pendingBillDelete.kind === 'gse' && onDeleteGsePayment) {
        await onDeleteGsePayment(pendingBillDelete.payment.id);
        setAttachNotice('Bonifico GSE e relativo allegato eliminati.');
      }
      setPendingBillDelete(null);
    } catch (err) {
      setAttachNotice(
        err instanceof Error ? err.message : 'Errore durante l’eliminazione.'
      );
    } finally {
      setDeletingBill(false);
    }
  }

  useEffect(() => {
    let active = true;
    const refresh = () => {
      void listVaultFileMetadata()
        .then((meta) => {
          if (!active) return;
          setVaultMeta(meta);
          setVaultMetaLoaded(true);
        })
        .catch(() => {
          if (active) setVaultMetaLoaded(true);
        });
    };
    refresh();
    window.addEventListener(VAULT_UPDATED_EVENT, refresh);
    return () => {
      active = false;
      window.removeEventListener(VAULT_UPDATED_EVENT, refresh);
    };
  }, [importModalKind, bills.length, waterBills.length, tariBills.length, gsePayments.length]);

  async function handleAttachPdfToBill(files: FileList | null) {
    if (!files || files.length === 0 || !attachingFileKey) return;
    const f = files[0];
    setAttachNotice(null);
    try {
      const saved = await saveVaultFile(attachingFileKey, f, f.name, f.type);
      if (!saved.cloudSynced) {
        throw new Error(`Il PDF "${f.name}" non è stato salvato nel cloud.`);
      }
      setAttachNotice(`PDF "${f.name}" allegato e sincronizzato con successo.`);
      const updated = await listVaultFileMetadata();
      setVaultMeta(updated);
    } catch (err) {
      setAttachNotice(
        err instanceof Error ? err.message : 'Errore nel salvataggio del file PDF.'
      );
    } finally {
      setAttachingFileKey(null);
      if (attachFileInputRef.current) attachFileInputRef.current.value = '';
    }
  }

  async function handleAttachGseFile(files: FileList | null) {
    if (!files?.length || !attachingGsePaymentId || !onUpdateGsePayment) return;
    const file = files[0];
    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      setAttachNotice('Allega uno screenshot o un PDF del bonifico.');
      return;
    }

    const payment = gsePayments.find((entry) => entry.id === attachingGsePaymentId);
    if (!payment) {
      setAttachNotice('Il bonifico selezionato non è più presente nell’archivio.');
      return;
    }

    const previousFileKey = payment.attachmentFileKey;
    const nextFileKey = `gse_payment_${payment.id}_${Date.now()}`;
    let recordUpdated = false;
    setAttachNotice(null);
    try {
      const saved = await saveVaultFile(nextFileKey, file, file.name, file.type);
      if (!saved.cloudSynced) {
        throw new Error(
          saved.cloudTooLarge
            ? 'L’allegato supera il limite massimo consentito e non è stato collegato.'
            : 'L’allegato non è stato sincronizzato nel cloud e non è stato collegato.'
        );
      }

      await onUpdateGsePayment(payment.id, {
        ...payment,
        attachmentFileKey: nextFileKey,
      });
      recordUpdated = true;
      if (previousFileKey && previousFileKey !== nextFileKey) {
        await deleteVaultFiles([previousFileKey]);
      }
      setVaultMeta(await listVaultFileMetadata());
      setAttachNotice(`Allegato "${file.name}" salvato con il bonifico GSE.`);
    } catch (error) {
      let message =
        error instanceof Error
          ? error.message
          : 'Errore durante il salvataggio dell’allegato GSE.';
      if (!recordUpdated) {
        try {
          await deleteVaultFiles([nextFileKey]);
        } catch (cleanupError) {
          const cleanupMessage =
            cleanupError instanceof Error ? cleanupError.message : 'errore non specificato';
          message += ` Inoltre non è stato possibile rimuovere il file temporaneo: ${cleanupMessage}`;
        }
      }
      setAttachNotice(message);
    } finally {
      setAttachingGsePaymentId(null);
      if (gseAttachmentInputRef.current) gseAttachmentInputRef.current.value = '';
    }
  }

  async function handleDeleteOctopusContract() {
    if (!octopusContractToManage || !onDeleteElectricityBill) return;
    setConfirmDeleteOctopus(false);
    try {
      await onDeleteElectricityBill(octopusContractToManage);
      setAttachNotice('Contratto Octopus rimosso dall’archivio.');
    } catch (err) {
      setAttachNotice(
        err instanceof Error
          ? err.message
          : 'Errore durante la rimozione del contratto Octopus.'
      );
    }
  }

  async function handleRepairWaterPeriods() {
    if (!onUpdateWaterBill || repairingWaterPeriods || waterBills.length === 0) return;
    setRepairingWaterPeriods(true);
    setAttachNotice(null);
    try {
      const summary = await repairWaterBillsFromVault({
        bills: waterBills,
        onUpdateWaterBill,
        forceAll: true,
        ownerUid: auth.currentUser?.uid,
      });
      if (summary.updatedCount > 0) {
        setAttachNotice(
          `Analisi completata su ${summary.inspectedCount} PDF: aggiornati ${summary.updatedCount} periodi acqua.`
        );
      } else if (summary.inspectedCount > 0) {
        setAttachNotice(
          `Controllati ${summary.inspectedCount} PDF acqua: tutti i periodi sono già aggiornati.`
        );
      } else {
        setAttachNotice('Nessun PDF acqua trovato nell’archivio da analizzare.');
      }
    } catch (err) {
      setAttachNotice(
        err instanceof Error ? err.message : 'Errore durante l’analisi dei PDF acqua.'
      );
    } finally {
      setRepairingWaterPeriods(false);
    }
  }

  async function handleRepairTariNotices() {
    if (!onUpdateTariBill || repairingTariNotices || tariBills.length === 0) return;
    setRepairingTariNotices(true);
    setAttachNotice(null);
    try {
      const summary = await repairTariBillsFromVault({
        bills: tariBills,
        onUpdateTariBill,
        forceAll: true,
        ownerUid: auth.currentUser?.uid,
      });
      if (summary.updatedCount > 0) {
        setAttachNotice(
          `Analisi completata su ${summary.inspectedCount} PDF TARI: aggiornati ${summary.updatedCount} avvisi.`
        );
      } else if (summary.inspectedCount > 0) {
        setAttachNotice(
          `Controllati ${summary.inspectedCount} PDF TARI: titolo e importo risultano già aggiornati.`
        );
      } else {
        setAttachNotice('Nessun PDF TARI trovato nell’archivio da analizzare.');
      }
    } catch (err) {
      setAttachNotice(
        err instanceof Error ? err.message : 'Errore durante l’analisi dei PDF TARI.'
      );
    } finally {
      setRepairingTariNotices(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    const loadMonitor = async () => {
      if (!auth.currentUser) return;
      try {
        const snap = await getDoc(doc(db, 'appMeta', 'octopusTariff'));
        if (cancelled || !snap.exists()) return;
        const json = snap.data();
        if (json && typeof json.myLockedRate === 'number') {
          const fetchedList: SupplierMarketOffer[] = Array.isArray(json.competitors)
            ? (json.competitors as SupplierMarketOffer[])
            : [];
          const fetchedBySupplier = new Map(fetchedList.map((c) => [c.supplier, c]));
          const mergedCompetitors = TRACKED_SUPPLIERS_DEFAULT.map((def) => {
            const live = fetchedBySupplier.get(def.supplier);
            return live ? { ...def, ...live, url: def.url || live.url } : def;
          });
          for (const extra of fetchedList) {
            if (!mergedCompetitors.some((c) => c.supplier === extra.supplier)) {
              mergedCompetitors.push(extra);
            }
          }
          setMarketMonitor({
            myLockedRate: json.myLockedRate,
            myFixedEurMonth:
              typeof json.myFixedEurMonth === 'number' ? json.myFixedEurMonth : 6.0,
            currentRate: typeof json.currentRate === 'number' ? json.currentRate : null,
            updatedAt: typeof json.updatedAt === 'string' ? json.updatedAt : null,
            competitors: mergedCompetitors,
            bestCompetitor:
              (json.bestCompetitor as SupplierMarketOffer | null) ??
              TRACKED_SUPPLIERS_DEFAULT[1],
          });
        }
      } catch {
        // ignore if appMeta/octopusTariff has not been written yet
      }
    };
    void loadMonitor();
    return () => {
      cancelled = true;
    };
  }, [readOnly]);

  const offerSummaries = useMemo<SupplierOfferSummary[]>(() => {
    const map = new Map<string, BillRecord[]>();
    for (const b of bills) {
      const key = `${b.year}|${b.supplier}|${b.offerName}`;
      const list = map.get(key) ?? [];
      list.push(b);
      map.set(key, list);
    }
    return Array.from(map.entries())
      .map(([key, list]) => {
        const first = list[0];
        const totalKwh = list.reduce((s, b) => s + b.kwh, 0);
        const totalElectricityOnly = list.reduce((s, b) => s + b.electricityOnly, 0);
        const totalCanoneTv = list.reduce((s, b) => s + b.canoneTv, 0);
        const totalPaid = list.reduce((s, b) => s + b.totalPaid, 0);
        const avgVariablePerKwh =
          list.reduce((s, b) => s + b.variableCostPerKwh, 0) / Math.max(1, list.length);
        return {
          key,
          year: first.year,
          supplier: first.supplier,
          offerName: first.offerName,
          billCount: list.length,
          totalKwh,
          totalElectricityOnly,
          totalCanoneTv,
          totalPaid,
          avgRealPerKwh: totalKwh > 0 ? totalElectricityOnly / totalKwh : 0,
          avgVariablePerKwh,
        };
      })
      .sort((a, b) => b.year - a.year);
  }, [bills]);

  const octopusEstimate = useMemo(() => {
    const ref = offerSummaries[0];
    if (!ref || ref.totalKwh <= 0) {
      return { allInPerKwh: null as number | null, monthlyEur: null as number | null };
    }
    const monthsCovered = Math.max(1, ref.billCount * 2);
    const avgMonthlyKwh = ref.totalKwh / monthsCovered;
    const overheadPerKwh = Math.max(0.08, ref.avgRealPerKwh - ref.avgVariablePerKwh);
    const fixedFeeSavingPerKwh = (8.33 - 6.0) / Math.max(50, avgMonthlyKwh);
    const allInPerKwh = Math.max(
      marketMonitor.myLockedRate,
      marketMonitor.myLockedRate + overheadPerKwh - fixedFeeSavingPerKwh
    );
    return {
      allInPerKwh,
      monthlyEur: allInPerKwh * avgMonthlyKwh,
    };
  }, [offerSummaries, marketMonitor.myLockedRate]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const billYears = useMemo(
    () => Array.from(new Set(bills.map((b) => String(b.year)))).sort().reverse(),
    [bills]
  );
  const billSuppliers = useMemo(
    () => Array.from(new Set(bills.map((bill) => bill.supplier))).sort((a, b) => a.localeCompare(b)),
    [bills]
  );
  const waterYears = useMemo(
    () => Array.from(new Set(waterBills.map((b) => String(b.year)))).sort().reverse(),
    [waterBills]
  );
  const tariYears = useMemo(
    () => Array.from(new Set(tariBills.map((b) => String(b.year)))).sort().reverse(),
    [tariBills]
  );
  const gseYears = useMemo(
    () => Array.from(new Set(gsePayments.map((g) => String(g.year)))).sort().reverse(),
    [gsePayments]
  );
  const allCombinedYears = useMemo(() => {
    const s = new Set<string>([...billYears, ...waterYears, ...tariYears, ...gseYears]);
    return Array.from(s).sort().reverse();
  }, [billYears, waterYears, tariYears, gseYears]);

  const billPeriodDuplicates = useMemo(() => {
    const elec = new Map<string, number>();
    for (const b of bills) {
      const fk = b.pdfFileKey || getElectricityBillFileKey(b.invoiceNumber);
      const p = normalizeCleanPeriodLabel(b.period, b.issueDate, b.year, vaultMeta[fk]?.fileName);
      elec.set(p, (elec.get(p) || 0) + 1);
    }
    const water = new Map<string, number>();
    for (const w of waterBills) {
      const fk = w.pdfFileKey || getWaterBillFileKey(w.invoiceNumber);
      const p = normalizeCleanPeriodLabel(w.period, w.issueDate, w.year, vaultMeta[fk]?.fileName);
      water.set(p, (water.get(p) || 0) + 1);
    }
    const tari = new Map<string, number>();
    for (const t of tariBills) {
      const p = formatTariBillDisplay(t, 1).cleanPeriod;
      tari.set(p, (tari.get(p) || 0) + 1);
    }
    const gse = new Map<string, number>();
    for (const g of gsePayments) {
      const mk = g.paymentDate.slice(3) || String(g.year);
      gse.set(mk, (gse.get(mk) || 0) + 1);
    }
    return { elec, water, tari, gse };
  }, [bills, waterBills, tariBills, gsePayments, vaultMeta]);

  const filteredBills = useMemo(() => {
    const list = bills.filter((bill) => {
      if (selectedBillYear !== 'all' && String(bill.year) !== selectedBillYear) return false;
      if (selectedBillSupplier !== 'all' && bill.supplier !== selectedBillSupplier) return false;
      if (normalizedQuery) {
        const fk = bill.pdfFileKey || getElectricityBillFileKey(bill.invoiceNumber);
        const hay = [
          bill.period,
          bill.supplier,
          bill.offerName,
          bill.invoiceNumber,
          bill.issueDate,
          bill.note,
          String(bill.totalPaid),
          vaultMeta[fk]?.fileName,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  }, [bills, selectedBillYear, selectedBillSupplier, normalizedQuery, vaultMeta]);

  const billsTotals = useMemo(() => {
    const kwh = filteredBills.reduce((s, b) => s + b.kwh, 0);
    const elec = filteredBills.reduce((s, b) => s + b.electricityOnly, 0);
    const tv = filteredBills.reduce((s, b) => s + b.canoneTv, 0);
    const total = filteredBills.reduce((s, b) => s + b.totalPaid, 0);
    return {
      kwh,
      elec,
      tv,
      total,
      avgElecPerKwh: kwh > 0 ? elec / kwh : 0,
    };
  }, [filteredBills]);

  const filteredWaterBills = useMemo(() => {
    return waterBills.filter((b) => {
      if (selectedWaterYear !== 'all' && String(b.year) !== selectedWaterYear) return false;
      if (normalizedQuery) {
        const fk = b.pdfFileKey || getWaterBillFileKey(b.invoiceNumber);
        const hay = [
          b.period,
          b.invoiceNumber,
          b.issueDate,
          b.note,
          String(b.totalPaid),
          vaultMeta[fk]?.fileName,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    });
  }, [waterBills, selectedWaterYear, normalizedQuery, vaultMeta]);

  const waterTotals = useMemo(() => {
    const mc = filteredWaterBills.reduce((s, b) => s + b.cubicMeters, 0);
    const total = filteredWaterBills.reduce((s, b) => s + b.totalPaid, 0);
    return {
      mc,
      total,
      avgPerMc: mc > 0 ? total / mc : 0,
    };
  }, [filteredWaterBills]);

  const filteredTariBills = useMemo(() => {
    return tariBills.filter((t) => {
      if (selectedTariYear !== 'all' && String(t.year) !== selectedTariYear) return false;
      if (normalizedQuery) {
        const fk = t.pdfFileKey || getTariBillFileKey(t.noticeNumber);
        const hay = [
          t.period,
          t.supplier,
          t.noticeNumber,
          t.issueDate,
          t.dueDate,
          t.note,
          String(t.totalPaid),
          t.paid ? 'pagato' : 'da pagare',
          vaultMeta[fk]?.fileName,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    });
  }, [tariBills, selectedTariYear, normalizedQuery, vaultMeta]);

  const tariTotals = useMemo(() => {
    const total = filteredTariBills.reduce((s, b) => s + b.totalPaid, 0);
    const unpaidCount = filteredTariBills.filter((b) => !b.paid).length;
    return { total, unpaidCount };
  }, [filteredTariBills]);

  const globalTariUnpaidCount = useMemo(
    () => tariBills.filter((b) => !b.paid).length,
    [tariBills]
  );

  const filteredGsePayments = useMemo(() => {
    return gsePayments.filter((g) => {
      if (selectedGseYear !== 'all' && String(g.year) !== selectedGseYear) return false;
      if (normalizedQuery) {
        const hay = [
          g.period,
          g.paymentType,
          g.paymentDate,
          g.reference,
          g.note,
          String(g.amountEur),
          g.attachmentFileKey ? vaultMeta[g.attachmentFileKey]?.fileName : '',
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    });
  }, [gsePayments, selectedGseYear, normalizedQuery, vaultMeta]);

  const gseTotals = useMemo(() => {
    const total = filteredGsePayments.reduce((s, g) => s + g.amountEur, 0);
    const count = filteredGsePayments.length;
    return {
      total,
      count,
      avg: count > 0 ? total / count : 0,
      latest: filteredGsePayments[0] ?? null,
    };
  }, [filteredGsePayments]);

  const sortedElecBills = useMemo(() => {
    return [...filteredBills].sort((a, b) => {
      switch (elecSort.key) {
        case 'date': {
          const da = parseItalianDateMs(a.issueDate, a.year, a.sortKey) ?? 0;
          const db = parseItalianDateMs(b.issueDate, b.year, b.sortKey) ?? 0;
          return compareSortValues(da, db, elecSort.dir);
        }
        case 'period':
          return compareSortValues(a.sortKey, b.sortKey, elecSort.dir);
        case 'supplier':
          return compareSortValues(
            `${a.supplier} ${a.offerName}`,
            `${b.supplier} ${b.offerName}`,
            elecSort.dir
          );
        case 'invoice':
          return compareSortValues(a.invoiceNumber, b.invoiceNumber, elecSort.dir);
        case 'kwh':
          return compareSortValues(a.kwh, b.kwh, elecSort.dir);
        case 'pun':
          return compareSortValues(
            parseFirstPunNumber(a.punText),
            parseFirstPunNumber(b.punText),
            elecSort.dir
          );
        case 'elecOnly':
          return compareSortValues(a.electricityOnly, b.electricityOnly, elecSort.dir);
        case 'total':
          return compareSortValues(a.totalPaid, b.totalPaid, elecSort.dir);
      }
    });
  }, [filteredBills, elecSort]);

  const sortedWaterBills = useMemo(() => {
    return [...filteredWaterBills].sort((a, b) => {
      switch (waterSort.key) {
        case 'date':
        case 'period': {
          const da = parseItalianDateMs(a.issueDate, a.year) ?? 0;
          const db = parseItalianDateMs(b.issueDate, b.year) ?? 0;
          if (da !== db) return compareSortValues(da, db, waterSort.dir);
          return compareSortValues(a.invoiceNumber, b.invoiceNumber, waterSort.dir);
        }
        case 'invoice':
          return compareSortValues(a.invoiceNumber, b.invoiceNumber, waterSort.dir);
        case 'mc':
          return compareSortValues(a.cubicMeters, b.cubicMeters, waterSort.dir);
        case 'fixed':
          return compareSortValues(a.fixedCostEur, b.fixedCostEur, waterSort.dir);
        case 'total':
          return compareSortValues(a.totalPaid, b.totalPaid, waterSort.dir);
      }
    });
  }, [filteredWaterBills, waterSort]);

  const sortedTariBills = useMemo(() => {
    return [...filteredTariBills].sort((a, b) => {
      switch (tariSort.key) {
        case 'date':
        case 'period': {
          const da = parseItalianDateMs(a.issueDate || a.dueDate, a.year) ?? 0;
          const db = parseItalianDateMs(b.issueDate || b.dueDate, b.year) ?? 0;
          if (da !== db) return compareSortValues(da, db, tariSort.dir);
          return compareSortValues(a.noticeNumber, b.noticeNumber, tariSort.dir);
        }
        case 'notice':
          return compareSortValues(a.noticeNumber, b.noticeNumber, tariSort.dir);
        case 'due':
          return compareSortValues(
            parseItalianDateMs(a.dueDate, a.year) ?? 0,
            parseItalianDateMs(b.dueDate, b.year) ?? 0,
            tariSort.dir
          );
        case 'source':
          return compareSortValues(a.source, b.source, tariSort.dir);
        case 'paid':
          return compareSortValues(a.paid, b.paid, tariSort.dir);
        case 'total':
          return compareSortValues(a.totalPaid, b.totalPaid, tariSort.dir);
      }
    });
  }, [filteredTariBills, tariSort]);

  const sortedGsePayments = useMemo(() => {
    return [...filteredGsePayments].sort((a, b) => {
      switch (gseSort.key) {
        case 'date':
          return compareSortValues(
            parseItalianDateMs(a.paymentDate, a.year) ?? 0,
            parseItalianDateMs(b.paymentDate, b.year) ?? 0,
            gseSort.dir
          );
        case 'amount':
          return compareSortValues(a.amountEur, b.amountEur, gseSort.dir);
      }
    });
  }, [filteredGsePayments, gseSort]);

  const unifiedOverviewBills = useMemo(() => {
    const items = [
      ...bills
        .filter((b) => allBillsYear === 'all' || String(b.year) === allBillsYear)
        .map((b) => {
          const fk = b.pdfFileKey || getElectricityBillFileKey(b.invoiceNumber);
          const rawP = normalizeCleanPeriodLabel(
            b.period,
            b.issueDate,
            b.year,
            vaultMeta[fk]?.fileName
          );
          const display = formatElectricityBillDisplay(
            b,
            false,
            vaultMeta[fk]?.fileName,
            billPeriodDuplicates.elec.get(rawP) || 1
          );
          const mobileTitle = formatElectricityBillDisplay(
            b,
            false,
            vaultMeta[fk]?.fileName,
            1
          ).cleanPeriod;
          const canDelete = Boolean(
            onDeleteElectricityBill &&
              propElectricityBills?.some(
                (persisted) => persisted.invoiceNumber === b.invoiceNumber
              )
          );
          const payload = buildElectricityBillSharePayload(b);
          const actionTarget: MobileBillActionTarget = {
            kind: 'luce',
            title: display.title,
            subtitle: display.subtitleParts.join(' · '),
            amountLabel: `${b.totalPaid.toFixed(2).replace('.', ',')} €`,
            fileKey: fk,
            hasPdf: Boolean(vaultMeta[fk]),
            canDelete,
            canAttachPdf: !vaultMeta[fk],
            sharePayload: payload,
            bill: b,
          };
          return {
            id: `elec-${b.invoiceNumber}`,
            kind: 'luce' as const,
            kindLabel: display.kindLabel,
            title: display.title,
            mobileTitle,
            subtitle: display.subtitleParts.join(' · '),
            mobileMeta: `${b.supplier} · ${b.issueDate}`,
            dateStr: b.issueDate,
            dateMs: parseItalianDateMs(b.issueDate, b.year, b.sortKey) ?? 0,
            amount: b.totalPaid,
            fileKey: fk,
            hasFile: Boolean(vaultMeta[fk]),
            sharePayload: payload,
            actionTarget,
          };
        }),
      ...waterBills
        .filter((w) => allBillsYear === 'all' || String(w.year) === allBillsYear)
        .map((w) => {
          const fk = w.pdfFileKey || getWaterBillFileKey(w.invoiceNumber);
          const rawP = normalizeCleanPeriodLabel(
            w.period,
            w.issueDate,
            w.year,
            vaultMeta[fk]?.fileName
          );
          const display = formatWaterBillDisplay(
            w,
            vaultMeta[fk]?.fileName,
            billPeriodDuplicates.water.get(rawP) || 1
          );
          const mobileTitle = formatWaterBillDisplay(
            w,
            vaultMeta[fk]?.fileName,
            1
          ).cleanPeriod;
          const payload = buildWaterBillSharePayload(w);
          const waterMetaParts = [
            `#${w.invoiceNumber}`,
            w.issueDate,
            w.fixedCostEur > 0
              ? `Quota fissa incl. ${w.fixedCostEur.toFixed(2).replace('.', ',')} €`
              : '',
          ].filter(Boolean);
          const actionTarget: MobileBillActionTarget = {
            kind: 'acqua',
            title: display.title,
            subtitle: waterMetaParts.join(' · '),
            amountLabel: `${w.totalPaid.toFixed(2).replace('.', ',')} €`,
            fileKey: fk,
            hasPdf: Boolean(vaultMeta[fk]),
            canDelete: Boolean(onDeleteWaterBill),
            sharePayload: payload,
            bill: w,
          };
          return {
            id: `water-${w.id || w.invoiceNumber}`,
            kind: 'acqua' as const,
            kindLabel: display.kindLabel,
            title: display.title,
            mobileTitle,
            subtitle: display.subtitleParts.join(' · '),
            mobileMeta: w.issueDate,
            dateStr: w.issueDate,
            dateMs: parseItalianDateMs(w.issueDate, w.year) ?? 0,
            amount: w.totalPaid,
            fileKey: fk,
            hasFile: Boolean(vaultMeta[fk]),
            sharePayload: payload,
            actionTarget,
          };
        }),
      ...tariBills
        .filter((t) => allBillsYear === 'all' || String(t.year) === allBillsYear)
        .map((t) => {
          const fk = t.pdfFileKey || getTariBillFileKey(t.noticeNumber);
          const rawP = formatTariBillDisplay(t, 1).cleanPeriod;
          const display = formatTariBillDisplay(t, billPeriodDuplicates.tari.get(rawP) || 1);
          const mobileTitle = rawP;
          const payload = buildTariBillSharePayload(t);
          const actionTarget: MobileBillActionTarget = {
            kind: 'tari',
            title: display.title,
            subtitle: display.subtitleParts.join(' · '),
            amountLabel: `${t.totalPaid.toFixed(2).replace('.', ',')} €`,
            fileKey: fk,
            hasPdf: Boolean(vaultMeta[fk]),
            canDelete: Boolean(onDeleteTariBill),
            sharePayload: payload,
            bill: t,
          };
          return {
            id: `tari-${t.id || t.noticeNumber}`,
            kind: 'tari' as const,
            kindLabel: display.kindLabel,
            title: display.title,
            mobileTitle,
            subtitle: display.subtitleParts.join(' · '),
            mobileMeta: `Scad. ${t.dueDate}`,
            dateStr: t.issueDate || t.dueDate,
            dateMs: parseItalianDateMs(t.issueDate || t.dueDate, t.year) ?? 0,
            amount: t.totalPaid,
            fileKey: fk,
            hasFile: Boolean(vaultMeta[fk]),
            sharePayload: payload,
            actionTarget,
            paid: t.paid,
          };
        }),
      ...gsePayments
        .filter((g) => allBillsYear === 'all' || String(g.year) === allBillsYear)
        .map((g) => {
          const mk = g.paymentDate.slice(3) || String(g.year);
          const display = formatGsePaymentDisplay(g, billPeriodDuplicates.gse.get(mk) || 1);
          const gsePeriodBody = formatCleanGsePeriod(g, false)
            .replace(/^(?:Acconto|Conguaglio|Bonifico)\s+/i, '')
            .trim();
          const gseTypeShort = formatGsePaymentTypeLabel(g.paymentType).replace(' GSE', '');
          const mobileTitle = gsePeriodBody
            ? `${gseTypeShort} ${gsePeriodBody}`
            : formatGsePaymentTypeLabel(g.paymentType);
          const amountText = g.amountEur.toFixed(2).replace('.', ',');
          const payload = buildGseSharePayload(g, display.title);
          const hasAtt = Boolean(g.attachmentFileKey && vaultMeta[g.attachmentFileKey]);
          const actionTarget: MobileBillActionTarget = {
            kind: 'gse',
            title: display.title,
            subtitle: display.subtitleParts.join(' · '),
            amountLabel: `+${amountText} €`,
            fileKey: g.attachmentFileKey || '',
            hasPdf: hasAtt,
            canDelete: Boolean(onDeleteGsePayment),
            sharePayload: payload,
            payment: g,
          };
          return {
            id: `gse-${g.id}`,
            kind: 'gse' as const,
            kindLabel: display.kindLabel,
            title: display.title,
            mobileTitle,
            subtitle: display.subtitleParts.join(' · '),
            mobileMeta: g.paymentDate,
            dateStr: g.paymentDate,
            dateMs: parseItalianDateMs(g.paymentDate, g.year) ?? 0,
            amount: g.amountEur,
            fileKey: g.attachmentFileKey || '',
            hasFile: hasAtt,
            sharePayload: payload,
            actionTarget,
          };
        }),
    ].filter((item) => {
      if (!normalizedQuery) return true;
      return `${item.title} ${item.subtitle} ${item.amount}`
        .toLowerCase()
        .includes(normalizedQuery);
    });

    return items.sort((a, b) => {
      switch (allBillsSort) {
        case 'date_asc':
          return a.dateMs - b.dateMs || a.title.localeCompare(b.title, 'it');
        case 'amount_desc':
          return b.amount - a.amount || b.dateMs - a.dateMs;
        case 'name_asc':
          return a.title.localeCompare(b.title, 'it') || b.dateMs - a.dateMs;
        case 'date_desc':
        default:
          return b.dateMs - a.dateMs || a.title.localeCompare(b.title, 'it');
      }
    });
  }, [
    bills,
    waterBills,
    tariBills,
    gsePayments,
    vaultMeta,
    billPeriodDuplicates,
    allBillsSort,
    allBillsYear,
    normalizedQuery,
    onDeleteElectricityBill,
    propElectricityBills,
    onDeleteWaterBill,
    onDeleteTariBill,
    onDeleteGsePayment,
  ]);

  const overviewTotals = useMemo(() => {
    let expenses = 0;
    let credits = 0;
    for (const item of unifiedOverviewBills) {
      if (item.kind === 'gse') credits += item.amount;
      else expenses += item.amount;
    }
    return {
      expenses,
      credits,
      net: expenses - credits,
      count: unifiedOverviewBills.length,
    };
  }, [unifiedOverviewBills]);

  const totalArchiveCount =
    bills.length + waterBills.length + tariBills.length + gsePayments.length;
  const myAnnualBenchmarkEur =
    marketMonitor.myLockedRate * 2300 + marketMonitor.myFixedEurMonth * 12;

  async function handleSubmitGse(e: React.FormEvent) {
    e.preventDefault();
    if (
      (editingGsePayment ? !onUpdateGsePayment : !onAddGsePayment) ||
      !gDate ||
      !gAmount.trim()
    ) {
      return;
    }
    const amountEur = Number(gAmount.replace(',', '.'));
    if (!Number.isFinite(amountEur) || amountEur < 0) {
      setAttachNotice('Inserisci un importo valido e non negativo.');
      return;
    }
    setGseSaving(true);
    try {
      const [year, month, day] = gDate.split('-');
      const paymentDate = `${day}/${month}/${year}`;
      const payment: Omit<GsePaymentRecord, 'id'> = {
        paymentDate,
        year: Number(year),
        paymentType: gType,
        period: buildCanonicalGseStoredPeriod(paymentDate, gType, Number(year)),
        amountEur,
        kwhInjected: editingGsePayment?.kwhInjected,
        reference: gReference.trim() || undefined,
        note: editingGsePayment?.note,
        attachmentFileKey: editingGsePayment?.attachmentFileKey,
      };
      if (editingGsePayment) {
        await onUpdateGsePayment?.(editingGsePayment.id, payment);
      } else {
        await onAddGsePayment?.(payment);
      }
      setShowGseForm(false);
      setEditingGsePayment(null);
      setGDate('');
      setGAmount('');
      setGType('altro');
      setGReference('');
    } catch (error) {
      setAttachNotice(
        error instanceof Error ? error.message : 'Errore nel salvataggio del bonifico GSE.'
      );
    } finally {
      setGseSaving(false);
    }
  }

  function openGsePaymentEditor(payment?: GsePaymentRecord) {
    setEditingGsePayment(payment ?? null);
    setGDate(payment ? parseItDateToIso(payment.paymentDate) ?? '' : '');
    setGAmount(payment ? String(payment.amountEur) : '');
    setGType(payment?.paymentType ?? 'altro');
    setGReference(payment?.reference ?? '');
    setShowGseForm(true);
  }

  function openTariEditor(bill: TariBillRecord) {
    setEditingTariBill(bill);
    setTPeriod(bill.period || '');
    setTTotalPaid(bill.totalPaid > 0 ? String(bill.totalPaid) : '');
    setTDueDate(parseItDateToIso(bill.dueDate) ?? '');
    setTYear(String(bill.year || new Date().getFullYear()));
    setTPaid(Boolean(bill.paid));
  }

  async function handleSubmitTariEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingTariBill || !onUpdateTariBill || !tPeriod.trim()) return;
    const totalPaid = Number(tTotalPaid.replace(',', '.'));
    if (!Number.isFinite(totalPaid) || totalPaid < 0) {
      setAttachNotice('Inserisci un importo TARI valido.');
      return;
    }
    const parsedYear = Number(tYear);
    const year =
      Number.isFinite(parsedYear) && parsedYear >= 2020 && parsedYear <= 2100
        ? parsedYear
        : editingTariBill.year;
    let dueDate = editingTariBill.dueDate;
    if (tDueDate) {
      const [yy, mm, dd] = tDueDate.split('-');
      if (yy && mm && dd) dueDate = `${dd}/${mm}/${yy}`;
    }
    setTariSaving(true);
    try {
      await onUpdateTariBill(editingTariBill.id, {
        noticeNumber: editingTariBill.noticeNumber,
        pdfFileKey: editingTariBill.pdfFileKey,
        issueDate: editingTariBill.issueDate,
        dueDate,
        year,
        period: tPeriod.trim().slice(0, 80),
        supplier: editingTariBill.supplier,
        totalPaid: Math.round(totalPaid * 100) / 100,
        paid: tPaid,
        source: editingTariBill.source,
        note: editingTariBill.note,
      });
      setEditingTariBill(null);
      setAttachNotice('Avviso TARI aggiornato.');
    } catch (error) {
      setAttachNotice(
        error instanceof Error ? error.message : 'Errore nel salvataggio dell’avviso TARI.'
      );
    } finally {
      setTariSaving(false);
    }
  }

  function openWaterEditor(bill: WaterBillRecord) {
    setEditingWaterBill(bill);
    setWPeriod(bill.period || '');
    setWIssueDate(parseItDateToIso(bill.issueDate) ?? '');
    setWYear(String(bill.year || new Date().getFullYear()));
    setWCubicMeters(bill.cubicMeters > 0 ? String(bill.cubicMeters) : '');
    setWFixedCostEur(bill.fixedCostEur > 0 ? String(bill.fixedCostEur) : '0');
    setWTotalPaid(bill.totalPaid > 0 ? String(bill.totalPaid) : '');
  }

  async function handleSubmitWaterEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingWaterBill || !onUpdateWaterBill || !wPeriod.trim()) return;
    const totalPaid = Number(wTotalPaid.replace(',', '.'));
    if (!Number.isFinite(totalPaid) || totalPaid < 0) {
      setAttachNotice('Inserisci un importo bolletta acqua valido.');
      return;
    }
    const cubicMeters = wCubicMeters.trim() ? Number(wCubicMeters.replace(',', '.')) : 0;
    if (!Number.isFinite(cubicMeters) || cubicMeters < 0) {
      setAttachNotice('Inserisci un consumo stimato in m³ valido.');
      return;
    }
    const fixedCostEur = wFixedCostEur.trim() ? Number(wFixedCostEur.replace(',', '.')) : 0;
    if (!Number.isFinite(fixedCostEur) || fixedCostEur < 0) {
      setAttachNotice('Inserisci una quota fissa valida.');
      return;
    }
    const parsedYear = Number(wYear);
    const year =
      Number.isFinite(parsedYear) && parsedYear >= 2020 && parsedYear <= 2100
        ? parsedYear
        : editingWaterBill.year;
    let issueDate = editingWaterBill.issueDate;
    if (wIssueDate) {
      const [yy, mm, dd] = wIssueDate.split('-');
      if (yy && mm && dd) issueDate = `${dd}/${mm}/${yy}`;
    }
    setWaterSaving(true);
    try {
      await onUpdateWaterBill(editingWaterBill.id, {
        invoiceNumber: editingWaterBill.invoiceNumber,
        pdfFileKey: editingWaterBill.pdfFileKey,
        issueDate,
        year,
        period: wPeriod.trim().slice(0, 80),
        cubicMeters: Math.round(cubicMeters * 10) / 10,
        fixedCostEur: Math.round(fixedCostEur * 100) / 100,
        totalPaid: Math.round(totalPaid * 100) / 100,
        note: editingWaterBill.note,
      });
      setEditingWaterBill(null);
      setAttachNotice('Bolletta acqua aggiornata.');
    } catch (error) {
      setAttachNotice(
        error instanceof Error ? error.message : 'Errore nel salvataggio della bolletta acqua.'
      );
    } finally {
      setWaterSaving(false);
    }
  }

  function triggerMobileRowTap(target: MobileBillActionTarget) {
    if (!readOnly && target.hasPdf && target.fileKey) {
      openBillPreview({
        title: target.title,
        subtitle: target.subtitle,
        fileKey: target.fileKey,
        sharePayload: target.sharePayload,
      });
      return;
    }
    setMobileActionTarget(target);
  }

  const renderKindIconTile = (kind: 'luce' | 'acqua' | 'tari' | 'gse') => {
    switch (kind) {
      case 'luce':
        return (
          <div className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-sky-500/10 dark:bg-sky-400/10 flex items-center justify-center shrink-0">
            <Zap className="w-4 h-4 md:w-4.5 md:h-4.5 text-sky-600 dark:text-sky-400" />
          </div>
        );
      case 'acqua':
        return (
          <div className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-cyan-500/10 dark:bg-cyan-400/10 flex items-center justify-center shrink-0">
            <Droplets className="w-4 h-4 md:w-4.5 md:h-4.5 text-cyan-600 dark:text-cyan-400" />
          </div>
        );
      case 'tari':
        return (
          <div className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-indigo-500/10 dark:bg-indigo-400/10 flex items-center justify-center shrink-0">
            <Receipt className="w-4 h-4 md:w-4.5 md:h-4.5 text-indigo-600 dark:text-indigo-400" />
          </div>
        );
      case 'gse':
        return (
          <div className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-emerald-500/10 dark:bg-emerald-400/10 flex items-center justify-center shrink-0">
            <Sun className="w-4 h-4 md:w-4.5 md:h-4.5 text-emerald-600 dark:text-emerald-400" />
          </div>
        );
    }
  };

  type GroupedUtilityId = 'luce' | 'acqua' | 'tari' | 'gse';
  const DEFAULT_GROUPED_UTILITY_ORDER = useMemo<readonly GroupedUtilityId[]>(
    () => ['luce', 'acqua', 'tari', 'gse'],
    []
  );
  const {
    sectionOrder: groupedUtilityOrder,
    dragState: groupedDragState,
    dragInitialIndexRef: groupedDragInitialIndexRef,
    dragSlotPitch: groupedDragSlotPitch,
    setVisibleIds: setGroupedVisibleIds,
    getSectionRef: getGroupedSectionRef,
    getDragSlotRef: getGroupedDragSlotRef,
    getHeaderHoldProps: getGroupedHeaderHoldProps,
  } = useReorderableSections<GroupedUtilityId>(
    'myhome_bills_grouped_order_v1',
    DEFAULT_GROUPED_UTILITY_ORDER
  );

  const hasOctopusSection = useMemo(
    () =>
      Boolean(
        !offerSummaries.some((o) => o.supplier.toLowerCase().includes('octopus')) ||
          octopusContractToManage
      ),
    [offerSummaries, octopusContractToManage]
  );

  type LuceSectionId = 'luce_kpis' | 'luce_list' | 'octopus_contract' | 'luce_guide';
  const DEFAULT_LUCE_SECTION_ORDER = useMemo<readonly LuceSectionId[]>(
    () => ['luce_kpis', 'luce_list', 'octopus_contract', 'luce_guide'],
    []
  );
  const {
    sectionOrder: luceSectionOrder,
    dragState: luceDragState,
    dragInitialIndexRef: luceDragInitialIndexRef,
    dragSlotPitch: luceDragSlotPitch,
    setVisibleIds: setLuceVisibleIds,
    getSectionRef: getLuceSectionRef,
    getDragSlotRef: getLuceDragSlotRef,
    getHeaderHoldProps: getLuceHeaderHoldProps,
  } = useReorderableSections<LuceSectionId>(
    'myhome_bills_luce_order_v1',
    DEFAULT_LUCE_SECTION_ORDER
  );

  const visibleGroupedBuckets = useMemo(() => {
    const meta: Record<
      GroupedUtilityId,
      { kind: GroupedUtilityId; label: string; targetTab: GroupedUtilityId }
    > = {
      luce: { kind: 'luce', label: 'Luce', targetTab: 'luce' },
      acqua: { kind: 'acqua', label: 'Acqua', targetTab: 'acqua' },
      tari: { kind: 'tari', label: 'TARI', targetTab: 'tari' },
      gse: { kind: 'gse', label: 'Bonifici GSE', targetTab: 'gse' },
    };
    return groupedUtilityOrder
      .map((kind) => ({
        ...meta[kind],
        items: unifiedOverviewBills.filter((i) => i.kind === kind),
      }))
      .filter((g) => g.items.length > 0);
  }, [groupedUtilityOrder, unifiedOverviewBills]);

  const visibleGroupedKinds = useMemo<GroupedUtilityId[]>(
    () => visibleGroupedBuckets.map((b) => b.kind),
    [visibleGroupedBuckets]
  );

  useEffect(() => {
    setGroupedVisibleIds(visibleGroupedKinds);
  }, [visibleGroupedKinds, setGroupedVisibleIds]);

  const visibleLuceSections = useMemo<LuceSectionId[]>(
    () =>
      luceSectionOrder.filter((id) => {
        if (id === 'luce_kpis') return filteredBills.length > 0;
        if (id === 'octopus_contract') return hasOctopusSection;
        return true;
      }),
    [luceSectionOrder, filteredBills.length, hasOctopusSection]
  );

  useEffect(() => {
    setLuceVisibleIds(visibleLuceSections);
  }, [visibleLuceSections, setLuceVisibleIds]);

  const groupedDragMetaMap = useMemo<Record<GroupedUtilityId, DragOverlaySectionMeta>>(
    () => ({
      luce: {
        title: 'Luce',
        icon: <Zap className="w-4 h-4" />,
        iconSurfaceClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
      },
      acqua: {
        title: 'Acqua',
        icon: <Droplets className="w-4 h-4" />,
        iconSurfaceClass: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
      },
      tari: {
        title: 'TARI',
        icon: <Receipt className="w-4 h-4" />,
        iconSurfaceClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      },
      gse: {
        title: 'Bonifici GSE',
        icon: <Sun className="w-4 h-4" />,
        iconSurfaceClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
      },
    }),
    []
  );

  const luceDragMetaMap = useMemo<Record<LuceSectionId, DragOverlaySectionMeta>>(
    () => ({
      luce_kpis: {
        title: 'Riepilogo Luce (KPI)',
        icon: <Zap className="w-4 h-4" />,
        iconSurfaceClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
      },
      luce_list: {
        title: 'Storico Bollette Luce',
        count: filteredBills.length,
        icon: <Receipt className="w-4 h-4" />,
        iconSurfaceClass: 'bg-brand-500/10 text-brand-600 dark:text-brand-400',
      },
      octopus_contract: {
        title: 'Contratto Octopus Energy',
        icon: <FileCheck2 className="w-4 h-4" />,
        iconSurfaceClass: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
      },
      luce_guide: {
        title: 'Guida Bolletta & Sync Gmail',
        icon: <HelpCircle className="w-4 h-4" />,
        iconSurfaceClass: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
      },
    }),
    [filteredBills.length]
  );

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* ==================== HEADER & PRIMARY ACTIONS ==================== */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 tracking-tight">
            <Receipt className="w-5 h-5 text-brand-600 dark:text-brand-400 shrink-0" />
            <span>Bollette, TARI &amp; Fotovoltaico</span>
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
            Storico Luce, Acqua, avvisi TARI e accrediti GSE con PDF pronti da consultare e condividere.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!readOnly &&
            (utilityTab === 'gse'
              ? onAddGsePayment && (
                  <button
                    type="button"
                    onClick={() => openGsePaymentEditor()}
                    className="flex-1 sm:flex-initial min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-xl transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4 shrink-0" />
                    <span>Registra bonifico</span>
                  </button>
                )
              : (onAddElectricityBill || onAddWaterBill || onAddTariBill) && (
                  <button
                    type="button"
                    onClick={() => setImportModalKind('auto')}
                    className="flex-1 sm:flex-initial min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-brand-600 hover:bg-brand-700 dark:bg-brand-400 dark:hover:bg-brand-300 rounded-xl transition-colors whitespace-nowrap"
                  >
                    <FileUp className="w-4 h-4 shrink-0" />
                    <span>Importa bolletta</span>
                  </button>
                ))}
        </div>
      </div>

      <AccessUnlockBanner
        isSignedIn={!readOnly}
        isGmailConnected={isGmailConnected}
        onSignIn={onSignIn}
        onConnectGmail={onConnectGmail}
        pageName="Bollette"
        unlockedFeatures={[
          'Visualizza e scarica i PDF originali delle bollette su tutti i dispositivi',
          'Importa bollette Luce, Acqua, TARI e registra bonifici GSE',
          'Aggiorna lo stato pagato/da pagare degli avvisi TARI',
        ]}
        gmailFeatures={[
          'Scansione automatica INBOX Gmail per nuove bollette Luce/Acqua/TARI',
        ]}
      />

      {attachNotice && (
        <div className="bg-brand-50/90 dark:bg-brand-500/10 border border-brand-200 dark:border-brand-500/30 rounded-2xl px-4 py-3 text-xs text-brand-900 dark:text-brand-200 flex items-center justify-between gap-2">
          <span className="leading-relaxed">{attachNotice}</span>
          <button
            type="button"
            aria-label="Chiudi avviso"
            onClick={() => setAttachNotice(null)}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================== UNIFIED NAVIGATION: SEARCH + SWIPEABLE TABS + VIEW SWITCH ==================== */}
      <div className="space-y-2.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          {/* Horizontal swipeable utility tabs (single row on mobile & desktop) */}
          <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1 py-0.5 md:p-1 md:rounded-xl md:bg-slate-100/90 md:dark:bg-slate-900 md:border md:border-slate-200/80 md:dark:border-slate-800">
            <button
              type="button"
              onClick={() => setUtilityTab('tutte')}
              className={`min-h-[42px] md:min-h-[34px] inline-flex items-center gap-1.5 px-3.5 md:px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 rounded-xl md:rounded-lg transition-colors tabular-nums ${
                utilityTab === 'tutte'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 md:bg-white md:text-slate-900 md:dark:bg-slate-800 md:dark:text-slate-100 md:shadow-xs'
                  : 'bg-white dark:bg-slate-900 md:bg-transparent md:dark:bg-transparent text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 md:border-0 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 shrink-0" />
              <span>Tutte · {totalArchiveCount}</span>
            </button>

            <button
              type="button"
              onClick={() => setUtilityTab('luce')}
              className={`min-h-[42px] md:min-h-[34px] inline-flex items-center gap-1.5 px-3.5 md:px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 rounded-xl md:rounded-lg transition-colors tabular-nums ${
                utilityTab === 'luce'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 md:bg-white md:text-slate-900 md:dark:bg-slate-800 md:dark:text-slate-100 md:shadow-xs'
                  : 'bg-white dark:bg-slate-900 md:bg-transparent md:dark:bg-transparent text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 md:border-0 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400 shrink-0" />
              <span>Luce · {bills.length}</span>
            </button>

            <button
              type="button"
              onClick={() => setUtilityTab('acqua')}
              className={`min-h-[42px] md:min-h-[34px] inline-flex items-center gap-1.5 px-3.5 md:px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 rounded-xl md:rounded-lg transition-colors tabular-nums ${
                utilityTab === 'acqua'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 md:bg-white md:text-slate-900 md:dark:bg-slate-800 md:dark:text-slate-100 md:shadow-xs'
                  : 'bg-white dark:bg-slate-900 md:bg-transparent md:dark:bg-transparent text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 md:border-0 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Droplets className="w-3.5 h-3.5 text-cyan-500 dark:text-cyan-400 shrink-0" />
              <span>Acqua · {waterBills.length}</span>
            </button>

            <button
              type="button"
              onClick={() => setUtilityTab('tari')}
              className={`min-h-[42px] md:min-h-[34px] inline-flex items-center gap-1.5 px-3.5 md:px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 rounded-xl md:rounded-lg transition-colors tabular-nums ${
                utilityTab === 'tari'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 md:bg-white md:text-slate-900 md:dark:bg-slate-800 md:dark:text-slate-100 md:shadow-xs'
                  : 'bg-white dark:bg-slate-900 md:bg-transparent md:dark:bg-transparent text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 md:border-0 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Receipt className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400 shrink-0" />
              <span>
                TARI · {tariBills.length}
                {globalTariUnpaidCount > 0 ? ` (${globalTariUnpaidCount} da pag.)` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setUtilityTab('gse')}
              className={`min-h-[42px] md:min-h-[34px] inline-flex items-center gap-1.5 px-3.5 md:px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 rounded-xl md:rounded-lg transition-colors tabular-nums ${
                utilityTab === 'gse'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 md:bg-white md:text-slate-900 md:dark:bg-slate-800 md:dark:text-slate-100 md:shadow-xs'
                  : 'bg-white dark:bg-slate-900 md:bg-transparent md:dark:bg-transparent text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 md:border-0 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sun className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400 shrink-0" />
              <span>GSE · {gsePayments.length}</span>
            </button>
          </div>

          {/* Search + Desktop Elenco/Griglia toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="relative flex-1 md:w-64">
              <Search className="w-4 h-4 md:w-3.5 md:h-3.5 text-slate-400 dark:text-slate-500 absolute left-3.5 md:left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cerca periodo, fornitore, n° fattura..."
                className="w-full h-11 md:h-9 pl-10 md:pl-8 pr-10 md:pr-8 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl md:rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-brand-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Svuota ricerca"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 md:w-7 md:h-7 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-4 h-4 md:w-3.5 md:h-3.5" />
                </button>
              )}
            </div>

            <div className="hidden md:inline-flex items-center p-1 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-100/90 dark:bg-slate-900 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                title="Vista a elenco tabellare"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors ${
                  viewMode === 'list'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Elenco</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                title="Vista a schede"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Griglia</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ==================== TAB: TUTTE LE BOLLETTE ==================== */}
      {utilityTab === 'tutte' && (
        <div className="space-y-4">
          {/* KPI Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Uscite Utenze
              </div>
              <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {overviewTotals.expenses.toFixed(2).replace('.', ',')} €
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                Luce + Acqua + TARI
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Rimborsi GSE
              </div>
              <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5">
                +{overviewTotals.credits.toFixed(2).replace('.', ',')} €
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                Scambio sul Posto
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Spesa Netta Casa
              </div>
              <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-brand-700 dark:text-brand-300 mt-0.5">
                {overviewTotals.net.toFixed(2).replace('.', ',')} €
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                Uscite meno GSE
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Movimenti Visibili
              </div>
              <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {overviewTotals.count}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {allBillsYear === 'all' ? 'Tutti gli anni' : `Anno ${allBillsYear}`}
              </div>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-between gap-2">
            <div className="col-span-2 sm:col-span-1 flex items-center gap-2">
              <div className="relative flex-1 sm:flex-initial h-11 md:h-9 inline-flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 gap-1.5">
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <select
                  aria-label="Ordina tutte le bollette"
                  value={allBillsSort}
                  onChange={(e) =>
                    setAllBillsSort(
                      e.target.value as 'date_desc' | 'date_asc' | 'amount_desc' | 'name_asc'
                    )
                  }
                  className="w-full h-full text-base md:text-xs font-medium bg-transparent text-slate-800 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none"
                >
                  <option value="date_desc">Data: più recenti</option>
                  <option value="date_asc">Data: meno recenti</option>
                  <option value="amount_desc">Importo: più alto</option>
                  <option value="name_asc">Titolo A–Z</option>
                </select>
              </div>

              {allCombinedYears.length > 0 && (
                <div className="relative flex-1 sm:flex-initial h-11 md:h-9 inline-flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <select
                    aria-label="Filtra anno tutte"
                    value={allBillsYear}
                    onChange={(e) => setAllBillsYear(e.target.value)}
                    className="w-full h-full text-base md:text-xs font-medium bg-transparent text-slate-800 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none"
                  >
                    <option value="all">Tutti gli anni</option>
                    {allCombinedYears.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setGroupAllBills((prev) => !prev)}
              aria-pressed={groupAllBills}
              className={`col-span-2 sm:col-span-1 min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors ${
                groupAllBills
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950 dark:border-white'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{groupAllBills ? 'Raggruppate per utenza' : 'Elenco cronologico'}</span>
            </button>
          </div>

          {unifiedOverviewBills.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 px-4 py-10 text-center space-y-2">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Nessuna bolletta o bonifico trovato.
              </p>
              {(normalizedQuery || allBillsYear !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setAllBillsYear('all');
                  }}
                  className="text-xs font-semibold text-brand-700 dark:text-brand-300 hover:underline"
                >
                  Azzera ricerca e filtri
                </button>
              )}
            </div>
          ) : (
            (groupAllBills
              ? visibleGroupedBuckets
              : [
                  {
                    kind: 'all' as const,
                    label: 'Ordine cronologico',
                    targetTab: null,
                    items: unifiedOverviewBills,
                  },
                ]
            ).map((bucket) => {
              const bucketTotal = bucket.items.reduce((sum, i) => sum + i.amount, 0);
              const isGroupedBucket = groupAllBills && bucket.kind !== 'all';
              const isBucketDragged = isGroupedBucket && groupedDragState?.sectionId === bucket.kind;
              return (
                <section
                  key={bucket.kind}
                  ref={isGroupedBucket ? getGroupedSectionRef(bucket.kind) : undefined}
                  className={`bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden transition-[transform,opacity] duration-200 ${
                    isBucketDragged ? 'opacity-40 scale-[0.985]' : ''
                  }`}
                >
                  <div
                    {...(isGroupedBucket ? getGroupedHeaderHoldProps(bucket.kind, visibleGroupedKinds) : {})}
                    className={`px-4 py-3 bg-slate-50/80 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 ${
                      isGroupedBucket ? 'select-none' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {isGroupedBucket && visibleGroupedKinds.length > 1 && (
                        <span
                          role="presentation"
                          data-section-grip="true"
                          onClick={(e) => e.stopPropagation()}
                          title="Trascina per riordinare la sezione"
                          aria-label={`Trascina per riordinare ${bucket.label}`}
                          className="inline-flex items-center justify-center w-8 h-8 -ml-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                        >
                          <GripVertical className="w-4 h-4" />
                        </span>
                      )}
                      {bucket.kind === 'luce' && (
                        <Zap className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                      )}
                      {bucket.kind === 'acqua' && (
                        <Droplets className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                      )}
                      {bucket.kind === 'tari' && (
                        <Receipt className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      )}
                      {bucket.kind === 'gse' && (
                        <Sun className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                      <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                        {bucket.label}{' '}
                        <span className="font-mono font-normal text-slate-500 dark:text-slate-400 tabular-nums">
                          ({bucket.items.length})
                        </span>
                      </h3>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {bucket.kind !== 'all' && (
                        <span className="font-mono text-xs sm:text-sm font-bold tabular-nums text-slate-800 dark:text-slate-200">
                          {bucket.kind === 'gse' ? '+' : ''}
                          {bucketTotal.toFixed(2).replace('.', ',')} €
                        </span>
                      )}
                      {bucket.targetTab && (
                        <button
                          type="button"
                          onClick={() => setUtilityTab(bucket.targetTab)}
                          className="min-h-[32px] px-2 text-xs font-semibold text-brand-700 dark:text-brand-300 hover:underline whitespace-nowrap"
                        >
                          Apri scheda
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Mobile Touch List (<768px) */}
                  <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800/80">
                    {bucket.items.map((item) => (
                      <div
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => triggerMobileRowTap(item.actionTarget)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            triggerMobileRowTap(item.actionTarget);
                          }
                        }}
                        className="px-3.5 py-3 flex items-center gap-2.5 active:bg-slate-50 dark:active:bg-slate-800/40 transition-colors cursor-pointer"
                      >
                        {renderKindIconTile(item.kind)}

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="text-[14px] sm:text-[15px] font-bold text-slate-900 dark:text-slate-100 leading-snug break-words">
                            {item.mobileTitle}
                          </div>
                          <div className="text-xs flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-slate-500 dark:text-slate-400 tabular-nums">
                            <span>
                              {!groupAllBills ? `${item.kindLabel} · ` : ''}
                              {item.mobileMeta}
                            </span>
                            {!readOnly && vaultMetaLoaded && !item.hasFile && item.kind !== 'gse' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span
                                  title="PDF mancante"
                                  className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold shrink-0"
                                >
                                  <AlertTriangle className="w-3 h-3" />
                                  <span>No PDF</span>
                                </span>
                              </>
                            )}
                            {item.kind === 'tari' && 'paid' in item && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={
                                    item.paid
                                      ? 'text-emerald-700 dark:text-emerald-300 font-medium shrink-0'
                                      : 'text-rose-600 dark:text-rose-400 font-semibold shrink-0'
                                  }
                                >
                                  {item.paid ? 'Pagato' : 'Da pagare'}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <span
                            className={`font-mono text-[14px] sm:text-[15px] font-bold tabular-nums ${
                              item.kind === 'gse'
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {item.kind === 'gse' ? '+' : ''}
                            {item.amount.toFixed(2).replace('.', ',')} €
                          </span>
                          <button
                            type="button"
                            aria-label={`Azioni per ${item.title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setMobileActionTarget(item.actionTarget);
                            }}
                            className="min-w-[38px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 rounded-xl"
                          >
                            <MoreHorizontal className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop List / Grid (>=768px) */}
                  <div
                    className={
                      viewMode === 'grid'
                        ? 'hidden md:grid p-4 md:grid-cols-2 xl:grid-cols-3 gap-3'
                        : 'hidden md:block divide-y divide-slate-200 dark:divide-slate-800/70'
                    }
                  >
                    {bucket.items.map((item) => (
                      <div
                        key={item.id}
                        className={
                          viewMode === 'grid'
                            ? 'rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 flex flex-col justify-between gap-2.5'
                            : 'px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/30'
                        }
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {renderKindIconTile(item.kind)}
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {item.title}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
                              {item.subtitle}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center justify-between md:justify-end gap-2.5 shrink-0">
                          <span
                            className={`font-mono text-sm font-bold tabular-nums ${
                              item.kind === 'gse'
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {item.kind === 'gse' ? '+' : ''}
                            {item.amount.toFixed(2).replace('.', ',')} €
                          </span>
                          <div className="inline-flex items-center gap-1">
                            {!readOnly && item.hasFile && item.fileKey && (
                              <button
                                type="button"
                                onClick={() =>
                                  openBillPreview({
                                    title: item.title,
                                    subtitle: item.subtitle,
                                    fileKey: item.fileKey,
                                    sharePayload: item.sharePayload,
                                  })
                                }
                                title="Anteprima PDF"
                                className="p-1.5 text-brand-600 hover:bg-slate-200/70 dark:text-brand-300 dark:hover:bg-slate-800 rounded-lg transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {!readOnly && item.hasFile && item.fileKey && (
                              <button
                                type="button"
                                disabled={openingAttachmentKey === item.fileKey}
                                onClick={() =>
                                  void handleOpenAttachment(
                                    item.fileKey,
                                    vaultMeta[item.fileKey]?.fileName
                                  )
                                }
                                title="Apri PDF in nuova scheda"
                                className="p-1.5 text-sky-600 hover:bg-slate-200/70 dark:text-sky-300 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                void downloadShareableItem(
                                  readOnly
                                    ? { ...item.sharePayload, attachmentKey: undefined }
                                    : item.sharePayload
                                )
                              }
                              title="Scarica"
                              className="p-1.5 text-emerald-600 hover:bg-slate-200/70 dark:text-emerald-300 dark:hover:bg-slate-800 rounded-lg transition-colors"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteBillFromShare(null);
                                setShareBillItem(item.sharePayload);
                              }}
                              title="Condividi"
                              className="p-1.5 text-indigo-600 hover:bg-slate-200/70 dark:text-indigo-300 dark:hover:bg-slate-800 rounded-lg transition-colors"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })
          )}
        </div>
      )}

      {/* ==================== TAB: ACQUA ==================== */}
      {utilityTab === 'acqua' && (
        <div className="space-y-4">
          {/* KPI Acqua */}
          {filteredWaterBills.length > 0 && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
              <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Totale Pagato
                </div>
                <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {waterTotals.total.toFixed(2).replace('.', ',')} €
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Consumo Fatturato
                </div>
                <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-cyan-700 dark:text-cyan-300 mt-0.5">
                  {waterTotals.mc.toFixed(1).replace('.', ',')} m³
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Costo Medio Reale
                </div>
                <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5">
                  {waterTotals.avgPerMc > 0
                    ? `${waterTotals.avgPerMc.toFixed(2).replace('.', ',')} €/m³`
                    : '—'}
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Bollette Acqua
                </div>
                <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {filteredWaterBills.length}
                </div>
              </div>
            </div>
          )}

          {/* Filter & Action Toolbar */}
          {waterBills.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="grid grid-cols-2 sm:flex items-center gap-2">
                <div className="relative h-11 md:h-9 inline-flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 gap-1.5">
                  <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <select
                    aria-label="Ordina acqua"
                    value={`${waterSort.key}:${waterSort.dir}`}
                    onChange={(e) => {
                      const [key, dir] = e.target.value.split(':') as [
                        WaterSortKey,
                        'asc' | 'desc',
                      ];
                      setWaterSort({ key, dir });
                    }}
                    className="w-full h-full text-base md:text-xs font-medium bg-transparent text-slate-800 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none"
                  >
                    <option value="date:desc">Data: più recenti</option>
                    <option value="date:asc">Data: meno recenti</option>
                    <option value="total:desc">Importo: più alto</option>
                    <option value="mc:desc">Consumo: più alto</option>
                  </select>
                </div>

                <div className="relative h-11 md:h-9 inline-flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <select
                    aria-label="Filtra anno acqua"
                    value={selectedWaterYear}
                    onChange={(e) => setSelectedWaterYear(e.target.value)}
                    className="w-full h-full text-base md:text-xs font-medium bg-transparent text-slate-800 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none"
                  >
                    <option value="all">Tutti gli anni</option>
                    {waterYears.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="button"
                disabled={repairingWaterPeriods}
                onClick={() => {
                  if (readOnly) {
                    if (onSignIn) onSignIn();
                    else
                      setAttachNotice(
                        'Accedi con il tuo account per analizzare i PDF e aggiornare i periodi.'
                      );
                    return;
                  }
                  void handleRepairWaterPeriods();
                }}
                className="min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-cyan-800 dark:text-cyan-200 bg-cyan-50 dark:bg-cyan-500/15 hover:bg-cyan-100 dark:hover:bg-cyan-500/25 border border-cyan-200 dark:border-cyan-500/30 rounded-xl transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                {repairingWaterPeriods ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>Analizza periodi da PDF</span>
              </button>
            </div>
          )}

          {filteredWaterBills.length > 0 ? (
            <>
              {/* Mobile Touch Rows (<768px) */}
              <div className="md:hidden bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
                {sortedWaterBills.map((w) => {
                  const fileKey = w.pdfFileKey || getWaterBillFileKey(w.invoiceNumber);
                  const hasPdf = Boolean(vaultMeta[fileKey]);
                  const rawP = normalizeCleanPeriodLabel(
                    w.period,
                    w.issueDate,
                    w.year,
                    vaultMeta[fileKey]?.fileName
                  );
                  const display = formatWaterBillDisplay(
                    w,
                    vaultMeta[fileKey]?.fileName,
                    billPeriodDuplicates.water.get(rawP) || 1
                  );
                  const mobileTitle = formatWaterBillDisplay(
                    w,
                    vaultMeta[fileKey]?.fileName,
                    1
                  ).cleanPeriod;
                  const sharePayload = buildWaterBillSharePayload(w);
                  const sheetSubtitle = [
                    `#${w.invoiceNumber}`,
                    w.issueDate,
                    w.fixedCostEur > 0
                      ? `Quota fissa incl. ${w.fixedCostEur.toFixed(2).replace('.', ',')} €`
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  const actionTarget: MobileBillActionTarget = {
                    kind: 'acqua',
                    title: display.title,
                    subtitle: sheetSubtitle,
                    amountLabel: `${w.totalPaid.toFixed(2).replace('.', ',')} €`,
                    fileKey,
                    hasPdf,
                    canDelete: Boolean(onDeleteWaterBill),
                    sharePayload,
                    bill: w,
                  };
                  return (
                    <div
                      key={w.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => triggerMobileRowTap(actionTarget)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          triggerMobileRowTap(actionTarget);
                        }
                      }}
                      className="px-3.5 py-3 flex items-center gap-2.5 active:bg-slate-50 dark:active:bg-slate-800/40 transition-colors cursor-pointer"
                    >
                      {renderKindIconTile('acqua')}
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="text-[14px] sm:text-[15px] font-bold text-slate-900 dark:text-slate-100 leading-snug break-words">
                          {mobileTitle}
                        </div>
                        <div className="text-xs flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-slate-500 dark:text-slate-400 tabular-nums">
                          <span>{w.issueDate}</span>
                          {!readOnly && vaultMetaLoaded && !hasPdf && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span
                                title="PDF mancante"
                                className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold shrink-0"
                              >
                                <AlertTriangle className="w-3 h-3" />
                                <span>No PDF</span>
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <span className="font-mono text-[14px] sm:text-[15px] font-bold tabular-nums text-slate-900 dark:text-slate-100">
                          {w.totalPaid.toFixed(2).replace('.', ',')} €
                        </span>
                        <button
                          type="button"
                          aria-label={`Azioni per ${display.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setMobileActionTarget(actionTarget);
                          }}
                          className="min-w-[38px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 rounded-xl"
                        >
                          <MoreHorizontal className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table / Grid (>=768px) */}
              <div className="hidden md:block bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                {viewMode === 'list' ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <SortableTh
                            sortKey="period"
                            currentSort={waterSort}
                            onSort={(k) => setWaterSort((prev) => toggleSort(prev, k, 'desc'))}
                            className="px-4 py-2.5 font-medium"
                          >
                            Periodo
                          </SortableTh>
                          <SortableTh
                            sortKey="invoice"
                            currentSort={waterSort}
                            onSort={(k) => setWaterSort((prev) => toggleSort(prev, k, 'asc'))}
                            className="px-3 py-2.5 font-medium"
                          >
                            Fattura
                          </SortableTh>
                          <SortableTh
                            sortKey="mc"
                            currentSort={waterSort}
                            onSort={(k) => setWaterSort((prev) => toggleSort(prev, k, 'desc'))}
                            align="right"
                            className="px-3 py-2.5 font-medium text-right"
                          >
                            Consumo (m³)
                          </SortableTh>
                          <SortableTh
                            sortKey="fixed"
                            currentSort={waterSort}
                            onSort={(k) => setWaterSort((prev) => toggleSort(prev, k, 'desc'))}
                            align="right"
                            className="px-3 py-2.5 font-medium text-right"
                          >
                            Quota Fissa (incl.)
                          </SortableTh>
                          <SortableTh
                            sortKey="total"
                            currentSort={waterSort}
                            onSort={(k) => setWaterSort((prev) => toggleSort(prev, k, 'desc'))}
                            align="right"
                            className="px-4 py-2.5 font-medium text-right"
                          >
                            Totale Pagato
                          </SortableTh>
                          <th className="px-3 py-2.5 font-medium text-right">Azioni</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                        {sortedWaterBills.map((w) => {
                          const fileKey = w.pdfFileKey || getWaterBillFileKey(w.invoiceNumber);
                          const hasPdf = Boolean(vaultMeta[fileKey]);
                          const rawP = normalizeCleanPeriodLabel(
                            w.period,
                            w.issueDate,
                            w.year,
                            vaultMeta[fileKey]?.fileName
                          );
                          const display = formatWaterBillDisplay(
                            w,
                            vaultMeta[fileKey]?.fileName,
                            billPeriodDuplicates.water.get(rawP) || 1
                          );
                          const sharePayload = buildWaterBillSharePayload(w);
                          return (
                            <tr key={w.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                              <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                                <div>{display.title}</div>
                                {w.note && (
                                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                    {w.note}
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-2.5 font-mono text-slate-500 dark:text-slate-400">
                                <div>#{w.invoiceNumber}</div>
                                <div className="text-[10px]">{w.issueDate}</div>
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono tabular-nums text-cyan-700 dark:text-cyan-300">
                                {w.cubicMeters.toFixed(1).replace('.', ',')} m³
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                                {w.fixedCostEur.toFixed(2).replace('.', ',')} €
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                                {w.totalPaid.toFixed(2).replace('.', ',')} €
                              </td>
                              <td className="px-3 py-2.5 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-1">
                                  {!readOnly && hasPdf && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openBillPreview({
                                          title: display.title,
                                          subtitle: `#${w.invoiceNumber} · ${w.issueDate}`,
                                          fileKey,
                                          sharePayload,
                                        })
                                      }
                                      title="Anteprima PDF"
                                      className="p-1.5 text-brand-600 hover:bg-slate-200/70 dark:text-brand-300 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  {!readOnly && hasPdf && (
                                    <button
                                      type="button"
                                      disabled={openingAttachmentKey === fileKey}
                                      onClick={() =>
                                        void handleOpenAttachment(
                                          fileKey,
                                          vaultMeta[fileKey]?.fileName
                                        )
                                      }
                                      title="Apri PDF in nuova scheda"
                                      className="p-1.5 text-sky-600 hover:bg-slate-200/70 dark:text-sky-300 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
                                    >
                                      {openingAttachmentKey === fileKey ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <ExternalLink className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void downloadShareableItem(
                                        readOnly
                                          ? { ...sharePayload, attachmentKey: undefined }
                                          : sharePayload
                                      )
                                    }
                                    title="Scarica"
                                    className="p-1.5 text-emerald-600 hover:bg-slate-200/70 dark:text-emerald-300 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDeleteBillFromShare(null);
                                      setShareBillItem(sharePayload);
                                    }}
                                    title="Condividi"
                                    className="p-1.5 text-indigo-600 hover:bg-slate-200/70 dark:text-indigo-300 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                  >
                                    <Share2 className="w-3.5 h-3.5" />
                                  </button>
                                  {!readOnly && onUpdateWaterBill && (
                                    <button
                                      type="button"
                                      onClick={() => openWaterEditor(w)}
                                      title="Modifica periodo o dati"
                                      className="p-1.5 text-slate-500 hover:text-cyan-700 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-cyan-300 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  {!readOnly && onDeleteWaterBill && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPendingBillDelete({
                                          kind: 'water',
                                          label: `${w.period} (#${w.invoiceNumber})`,
                                          bill: w,
                                        })
                                      }
                                      title="Elimina bolletta acqua e PDF"
                                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-200/70 dark:text-slate-500 dark:hover:text-rose-400 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-4 grid grid-cols-2 xl:grid-cols-3 gap-3.5">
                    {sortedWaterBills.map((w) => {
                      const fileKey = w.pdfFileKey || getWaterBillFileKey(w.invoiceNumber);
                      const hasPdf = Boolean(vaultMeta[fileKey]);
                      const rawP = normalizeCleanPeriodLabel(
                        w.period,
                        w.issueDate,
                        w.year,
                        vaultMeta[fileKey]?.fileName
                      );
                      const display = formatWaterBillDisplay(
                        w,
                        vaultMeta[fileKey]?.fileName,
                        billPeriodDuplicates.water.get(rawP) || 1
                      );
                      const sharePayload = buildWaterBillSharePayload(w);
                      return (
                        <article
                          key={w.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 flex flex-col justify-between gap-3"
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-300">
                                Acqua · AcegasApsAmga
                              </span>
                              {!readOnly && vaultMetaLoaded && !hasPdf && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                                  <AlertTriangle className="w-3 h-3" />
                                  PDF mancante
                                </span>
                              )}
                            </div>
                            <div>
                              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                {display.title}
                              </div>
                              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                                Fattura #{w.invoiceNumber} · {w.issueDate}
                              </div>
                            </div>
                            <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] tabular-nums">
                              <div>
                                <div className="text-slate-500">Consumo</div>
                                <div className="font-mono font-semibold text-cyan-700 dark:text-cyan-300">
                                  {w.cubicMeters.toFixed(1).replace('.', ',')} m³
                                </div>
                              </div>
                              <div>
                                <div className="text-slate-500">Quota fissa (incl.)</div>
                                <div className="font-mono text-slate-800 dark:text-slate-200">
                                  {w.fixedCostEur.toFixed(2).replace('.', ',')} €
                                </div>
                              </div>
                              <div>
                                <div className="text-slate-500">Totale</div>
                                <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                                  {w.totalPaid.toFixed(2).replace('.', ',')} €
                                </div>
                              </div>
                            </div>
                          </div>
                          <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1">
                              {!readOnly && hasPdf && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openBillPreview({
                                      title: display.title,
                                      subtitle: `#${w.invoiceNumber} · ${w.issueDate}`,
                                      fileKey,
                                      sharePayload,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-brand-700 dark:text-brand-300 bg-brand-50 dark:bg-brand-500/15 rounded-md hover:bg-brand-100"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Apri</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  void downloadShareableItem(
                                    readOnly
                                      ? { ...sharePayload, attachmentKey: undefined }
                                      : sharePayload
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 rounded-md hover:bg-emerald-100"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Scarica</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteBillFromShare(null);
                                  setShareBillItem(sharePayload);
                                }}
                                className="p-1.5 text-indigo-600 dark:text-indigo-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-md"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="flex items-center gap-1">
                              {!readOnly && onUpdateWaterBill && (
                                <button
                                  type="button"
                                  onClick={() => openWaterEditor(w)}
                                  title="Modifica periodo o dati"
                                  className="p-1.5 text-slate-500 hover:text-cyan-700 dark:text-slate-400 dark:hover:text-cyan-300 rounded-md"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {!readOnly && onDeleteWaterBill && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPendingBillDelete({
                                      kind: 'water',
                                      label: `${w.period} (#${w.invoiceNumber})`,
                                      bill: w,
                                    })
                                  }
                                  className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-md"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Nessuna bolletta acqua trovata per i filtri selezionati.
            </div>
          )}

          {/* Collapsible Info Fornitura & Gmail Acqua */}
          <details className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3 text-xs">
            <summary className="cursor-pointer font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-between gap-2 select-none">
              <span className="inline-flex items-center gap-2">
                <Droplets className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                <span>Dettagli contratto acqua AcegasApsAmga &amp; sync Gmail</span>
              </span>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                Contratto 3040787553
              </span>
            </summary>
            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <p>
                Fornitura Padova · Cliente <span className="font-mono">1014119052</span> · Contatore{' '}
                <span className="font-mono">365230000000152556</span> · Uso domestico residente (2 componenti) con addebito diretto ING. Prossima bolletta prevista: <strong className="text-slate-900 dark:text-slate-100">15/03/2027</strong> (autolettura 28/02 – 05/03/2027).
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                La sincronizzazione Gmail cerca nella INBOX email da <span className="font-mono">acegasapsamga.it</span> relative al servizio idrico (escludendo la TARI), lasciando sempre i messaggi in INBOX.
              </p>
            </div>
          </details>
        </div>
      )}

      {/* ==================== TAB: TARI ==================== */}
      {utilityTab === 'tari' && (
        <div className="space-y-4">
          {filteredTariBills.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
              <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Totale TARI
                </div>
                <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {tariTotals.total.toFixed(2).replace('.', ',')} €
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Avvisi Caricati
                </div>
                <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-indigo-700 dark:text-indigo-300 mt-0.5">
                  {filteredTariBills.length}
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Stato Pagamenti
                </div>
                <div
                  className={`text-lg sm:text-xl font-bold font-mono tabular-nums mt-0.5 ${
                    tariTotals.unpaidCount > 0
                      ? 'text-rose-600 dark:text-rose-300'
                      : 'text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {tariTotals.unpaidCount > 0
                    ? `${tariTotals.unpaidCount} da pagare`
                    : 'Tutto pagato'}
                </div>
              </div>
            </div>
          )}

          {tariBills.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-2">
              <div className="grid grid-cols-2 sm:flex items-center gap-2">
                <div className="relative h-11 md:h-9 inline-flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 gap-1.5">
                  <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <select
                    aria-label="Ordina TARI"
                    value={`${tariSort.key}:${tariSort.dir}`}
                    onChange={(e) => {
                      const [key, dir] = e.target.value.split(':') as [TariSortKey, 'asc' | 'desc'];
                      setTariSort({ key, dir });
                    }}
                    className="w-full h-full text-base md:text-xs font-medium bg-transparent text-slate-800 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none"
                  >
                    <option value="date:desc">Data: più recenti</option>
                    <option value="date:asc">Data: meno recenti</option>
                    <option value="due:desc">Scadenza: più lontana</option>
                    <option value="total:desc">Importo: più alto</option>
                  </select>
                </div>

                {tariYears.length > 0 && (
                  <div className="relative h-11 md:h-9 inline-flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <select
                      aria-label="Filtra anno TARI"
                      value={selectedTariYear}
                      onChange={(e) => setSelectedTariYear(e.target.value)}
                      className="w-full h-full text-base md:text-xs font-medium bg-transparent text-slate-800 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none"
                    >
                      <option value="all">Tutti gli anni</option>
                      {tariYears.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {onUpdateTariBill && (
                <button
                  type="button"
                  disabled={repairingTariNotices}
                  onClick={() => {
                    if (readOnly) {
                      if (onSignIn) onSignIn();
                      else
                        setAttachNotice(
                          'Accedi con il tuo account per analizzare i PDF e aggiornare gli avvisi TARI.'
                        );
                      return;
                    }
                    void handleRepairTariNotices();
                  }}
                  className="min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-indigo-800 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-500/15 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 border border-indigo-200 dark:border-indigo-500/30 rounded-xl transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  {repairingTariNotices ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  <span>Analizza avvisi da PDF</span>
                </button>
              )}
            </div>
          )}

          {filteredTariBills.length > 0 ? (
            <>
              {/* Mobile Touch Rows (<768px) */}
              <div className="md:hidden bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
                {sortedTariBills.map((t) => {
                  const fileKey = t.pdfFileKey || getTariBillFileKey(t.noticeNumber);
                  const hasPdf = Boolean(vaultMeta[fileKey]);
                  const rawP = formatTariBillDisplay(t, 1).cleanPeriod;
                  const display = formatTariBillDisplay(
                    t,
                    billPeriodDuplicates.tari.get(rawP) || 1
                  );
                  const sharePayload = buildTariBillSharePayload(t);
                  const subtitle = `Avviso #${t.noticeNumber} · Scad. ${t.dueDate}`;
                  const actionTarget: MobileBillActionTarget = {
                    kind: 'tari',
                    title: display.title,
                    subtitle,
                    amountLabel: `${t.totalPaid.toFixed(2).replace('.', ',')} €`,
                    fileKey,
                    hasPdf,
                    canDelete: Boolean(onDeleteTariBill),
                    sharePayload,
                    bill: t,
                  };
                  return (
                    <div
                      key={t.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => triggerMobileRowTap(actionTarget)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          triggerMobileRowTap(actionTarget);
                        }
                      }}
                      className="px-3.5 py-3 flex items-center gap-2.5 active:bg-slate-50 dark:active:bg-slate-800/40 transition-colors cursor-pointer"
                    >
                      {renderKindIconTile('tari')}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-[14px] sm:text-[15px] font-bold text-slate-900 dark:text-slate-100 leading-snug break-words">
                          {rawP}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          <span>Scad. {t.dueDate}</span>
                          <button
                            type="button"
                            disabled={readOnly || !onToggleTariPaid}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onToggleTariPaid) void onToggleTariPaid(t);
                            }}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold transition-colors ${
                              t.paid
                                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                : 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{t.paid ? 'Pagato' : 'Da pagare'}</span>
                          </button>
                          {!readOnly && vaultMetaLoaded && !hasPdf && (
                            <span
                              title="PDF mancante"
                              className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold inline-flex items-center gap-1"
                            >
                              <AlertTriangle className="w-3 h-3" />
                              No PDF
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <span className="font-mono text-[14px] sm:text-[15px] font-bold tabular-nums text-slate-900 dark:text-slate-100">
                          {t.totalPaid.toFixed(2).replace('.', ',')} €
                        </span>
                        <button
                          type="button"
                          aria-label={`Azioni per ${display.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setMobileActionTarget(actionTarget);
                          }}
                          className="min-w-[38px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 rounded-xl"
                        >
                          <MoreHorizontal className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table / Grid (>=768px) */}
              <div className="hidden md:block bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                {viewMode === 'list' ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <SortableTh
                            sortKey="period"
                            currentSort={tariSort}
                            onSort={(k) => setTariSort((prev) => toggleSort(prev, k, 'desc'))}
                            className="px-4 py-2.5 font-medium"
                          >
                            Periodo / Anno
                          </SortableTh>
                          <SortableTh
                            sortKey="notice"
                            currentSort={tariSort}
                            onSort={(k) => setTariSort((prev) => toggleSort(prev, k, 'asc'))}
                            className="px-3 py-2.5 font-medium"
                          >
                            N° Avviso
                          </SortableTh>
                          <SortableTh
                            sortKey="due"
                            currentSort={tariSort}
                            onSort={(k) => setTariSort((prev) => toggleSort(prev, k, 'desc'))}
                            className="px-3 py-2.5 font-medium"
                          >
                            Scadenza
                          </SortableTh>
                          <SortableTh
                            sortKey="source"
                            currentSort={tariSort}
                            onSort={(k) => setTariSort((prev) => toggleSort(prev, k, 'asc'))}
                            className="px-3 py-2.5 font-medium"
                          >
                            Origine
                          </SortableTh>
                          <SortableTh
                            sortKey="paid"
                            currentSort={tariSort}
                            onSort={(k) => setTariSort((prev) => toggleSort(prev, k, 'asc'))}
                            className="px-3 py-2.5 font-medium"
                          >
                            Stato
                          </SortableTh>
                          <SortableTh
                            sortKey="total"
                            currentSort={tariSort}
                            onSort={(k) => setTariSort((prev) => toggleSort(prev, k, 'desc'))}
                            align="right"
                            className="px-4 py-2.5 font-medium text-right"
                          >
                            Importo
                          </SortableTh>
                          <th className="px-3 py-2.5 font-medium text-right">Azioni</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                        {sortedTariBills.map((t) => {
                          const fileKey = t.pdfFileKey || getTariBillFileKey(t.noticeNumber);
                          const hasPdf = Boolean(vaultMeta[fileKey]);
                          const rawP = formatTariBillDisplay(t, 1).cleanPeriod;
                          const display = formatTariBillDisplay(
                            t,
                            billPeriodDuplicates.tari.get(rawP) || 1
                          );
                          const sharePayload = buildTariBillSharePayload(t);
                          return (
                            <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                              <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                                <div>{display.title}</div>
                                {t.note && (
                                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                    {t.note}
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-2.5 font-mono text-slate-500 dark:text-slate-400">
                                <div>#{t.noticeNumber}</div>
                                <div className="text-[10px]">{t.issueDate}</div>
                              </td>
                              <td className="px-3 py-2.5 font-mono tabular-nums text-amber-700 dark:text-amber-300">
                                {t.dueDate}
                              </td>
                              <td className="px-3 py-2.5 text-slate-600 dark:text-slate-400">
                                {t.source === 'gmail-pdf' ? 'Auto Gmail' : 'Manuale'}
                              </td>
                              <td className="px-3 py-2.5">
                                <button
                                  type="button"
                                  disabled={readOnly || !onToggleTariPaid}
                                  onClick={() => onToggleTariPaid && void onToggleTariPaid(t)}
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold ${
                                    t.paid
                                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                      : 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
                                  }`}
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  {t.paid ? 'Pagato' : 'Da pagare'}
                                </button>
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                                {t.totalPaid.toFixed(2).replace('.', ',')} €
                              </td>
                              <td className="px-3 py-2.5 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-1">
                                  {!readOnly && hasPdf && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openBillPreview({
                                          title: display.title,
                                          subtitle: `Avviso #${t.noticeNumber} · Scad. ${t.dueDate}`,
                                          fileKey,
                                          sharePayload,
                                        })
                                      }
                                      title="Anteprima PDF"
                                      className="p-1.5 text-brand-600 hover:bg-slate-200/70 dark:text-brand-300 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  {!readOnly && hasPdf && (
                                    <button
                                      type="button"
                                      disabled={openingAttachmentKey === fileKey}
                                      onClick={() =>
                                        void handleOpenAttachment(
                                          fileKey,
                                          vaultMeta[fileKey]?.fileName
                                        )
                                      }
                                      title="Apri PDF in nuova scheda"
                                      className="p-1.5 text-sky-600 hover:bg-slate-200/70 dark:text-sky-300 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
                                    >
                                      {openingAttachmentKey === fileKey ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <ExternalLink className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void downloadShareableItem(
                                        readOnly
                                          ? { ...sharePayload, attachmentKey: undefined }
                                          : sharePayload
                                      )
                                    }
                                    title="Scarica"
                                    className="p-1.5 text-emerald-600 hover:bg-slate-200/70 dark:text-emerald-300 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDeleteBillFromShare(null);
                                      setShareBillItem(sharePayload);
                                    }}
                                    title="Condividi"
                                    className="p-1.5 text-indigo-600 hover:bg-slate-200/70 dark:text-indigo-300 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                  >
                                    <Share2 className="w-3.5 h-3.5" />
                                  </button>
                                  {!readOnly && onUpdateTariBill && (
                                    <button
                                      type="button"
                                      onClick={() => openTariEditor(t)}
                                      className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                      title="Modifica avviso TARI"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  {!readOnly && onDeleteTariBill && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPendingBillDelete({
                                          kind: 'tari',
                                          label: `${t.period} (#${t.noticeNumber})`,
                                          bill: t,
                                        })
                                      }
                                      className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                      title="Elimina avviso TARI e PDF"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-4 grid grid-cols-2 xl:grid-cols-3 gap-3.5">
                    {sortedTariBills.map((t) => {
                      const fileKey = t.pdfFileKey || getTariBillFileKey(t.noticeNumber);
                      const hasPdf = Boolean(vaultMeta[fileKey]);
                      const rawP = formatTariBillDisplay(t, 1).cleanPeriod;
                      const display = formatTariBillDisplay(
                        t,
                        billPeriodDuplicates.tari.get(rawP) || 1
                      );
                      const sharePayload = buildTariBillSharePayload(t);
                      return (
                        <article
                          key={t.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 flex flex-col justify-between gap-3"
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                                TARI · AcegasApsAmga
                              </span>
                              <button
                                type="button"
                                disabled={readOnly || !onToggleTariPaid}
                                onClick={() => onToggleTariPaid && void onToggleTariPaid(t)}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold ${
                                  t.paid
                                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
                                }`}
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                {t.paid ? 'Pagato' : 'Da pagare'}
                              </button>
                            </div>
                            <div>
                              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                {display.title}
                              </div>
                              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                                Avviso #{t.noticeNumber} · Scad. {t.dueDate}
                              </div>
                            </div>
                            <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                              {t.totalPaid.toFixed(2).replace('.', ',')} €
                            </div>
                          </div>
                          <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1">
                              {!readOnly && hasPdf && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openBillPreview({
                                      title: display.title,
                                      subtitle: `Avviso #${t.noticeNumber} · Scad. ${t.dueDate}`,
                                      fileKey,
                                      sharePayload,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-brand-700 dark:text-brand-300 bg-brand-50 dark:bg-brand-500/15 rounded-md hover:bg-brand-100"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Apri</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  void downloadShareableItem(
                                    readOnly
                                      ? { ...sharePayload, attachmentKey: undefined }
                                      : sharePayload
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 rounded-md hover:bg-emerald-100"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Scarica</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteBillFromShare(null);
                                  setShareBillItem(sharePayload);
                                }}
                                className="p-1.5 text-indigo-600 dark:text-indigo-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-md"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="flex items-center gap-1">
                              {!readOnly && onUpdateTariBill && (
                                <button
                                  type="button"
                                  onClick={() => openTariEditor(t)}
                                  className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 rounded-md"
                                  title="Modifica avviso TARI"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {!readOnly && onDeleteTariBill && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPendingBillDelete({
                                      kind: 'tari',
                                      label: `${t.period} (#${t.noticeNumber})`,
                                      bill: t,
                                    })
                                  }
                                  className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-md"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Nessun avviso TARI trovato.
              {!readOnly && ' Usa "Importa bolletta" per aggiungerne uno.'}
            </div>
          )}

          {/* Collapsible Info TARI */}
          <details className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3 text-xs">
            <summary className="cursor-pointer font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2 select-none">
              <Receipt className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>Come funziona il rilevamento automatico TARI su Gmail</span>
            </summary>
            <p className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              La sincronizzazione cerca nella sola INBOX le email provenienti da{' '}
              <span className="font-mono text-indigo-700 dark:text-indigo-300">tassa_rifiuti@acegasapsamga.it</span>{' '}
              o <span className="font-mono">acegasapsamga.it</span> relative alla TARI, estrae i PDF evitando duplicati e lascia sempre le email originali in INBOX.
            </p>
          </details>
        </div>
      )}

      {/* ==================== TAB: FOTOVOLTAICO / GSE ==================== */}
      {utilityTab === 'gse' && (
        <div className="space-y-4">
          {/* KPI GSE */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Totale Incassato GSE
              </div>
              <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5">
                +{gseTotals.total.toFixed(2).replace('.', ',')} €
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Bonifici Registrati
              </div>
              <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {gseTotals.count}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Media per Accredito
              </div>
              <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {gseTotals.count > 0
                  ? `${gseTotals.avg.toFixed(2).replace('.', ',')} €`
                  : '—'}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Ultimo Bonifico
              </div>
              <div className="text-sm sm:text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1 truncate">
                {gseTotals.latest
                  ? `${gseTotals.latest.paymentDate} (+${gseTotals.latest.amountEur.toFixed(0)} €)`
                  : 'Nessuno'}
              </div>
            </div>
          </div>

          {/* Sort & Year filters */}
          {gsePayments.length > 0 && (
            <div className="grid grid-cols-2 sm:flex items-center justify-end gap-2">
              <div className="relative h-11 md:h-9 inline-flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 gap-1.5">
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <select
                  aria-label="Ordina bonifici GSE"
                  value={`${gseSort.key}:${gseSort.dir}`}
                  onChange={(e) => {
                    const [key, dir] = e.target.value.split(':') as [GseSortKey, 'asc' | 'desc'];
                    setGseSort({ key, dir });
                  }}
                  className="w-full h-full text-base md:text-xs font-medium bg-transparent text-slate-800 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none"
                >
                  <option value="date:desc">Data: più recenti</option>
                  <option value="date:asc">Data: meno recenti</option>
                  <option value="amount:desc">Importo: più alto</option>
                </select>
              </div>

              {gseYears.length > 0 && (
                <div className="relative h-11 md:h-9 inline-flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <select
                    aria-label="Filtra anno GSE"
                    value={selectedGseYear}
                    onChange={(e) => setSelectedGseYear(e.target.value)}
                    className="w-full h-full text-base md:text-xs font-medium bg-transparent text-slate-800 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none"
                  >
                    <option value="all">Tutti gli anni</option>
                    {gseYears.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {sortedGsePayments.length > 0 ? (
            <>
              {/* Mobile Touch Rows (<768px) */}
              <div className="md:hidden bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
                {sortedGsePayments.map((p) => {
                  const hasAtt = Boolean(p.attachmentFileKey && vaultMeta[p.attachmentFileKey]);
                  const mk = p.paymentDate.slice(3) || String(p.year);
                  const display = formatGsePaymentDisplay(
                    p,
                    billPeriodDuplicates.gse.get(mk) || 1
                  );
                  const gsePeriodBody = formatCleanGsePeriod(p, false)
                    .replace(/^(?:Acconto|Conguaglio|Bonifico)\s+/i, '')
                    .trim();
                  const gseTypeShort = formatGsePaymentTypeLabel(p.paymentType).replace(' GSE', '');
                  const mobileTitle = gsePeriodBody
                    ? `${gseTypeShort} ${gsePeriodBody}`
                    : formatGsePaymentTypeLabel(p.paymentType);
                  const sharePayload = buildGseSharePayload(p, display.title);
                  const subtitle = `${p.paymentDate}${p.reference ? ` · #${p.reference}` : ''}`;
                  const actionTarget: MobileBillActionTarget = {
                    kind: 'gse',
                    title: display.title,
                    subtitle,
                    amountLabel: `+${p.amountEur.toFixed(2).replace('.', ',')} €`,
                    fileKey: p.attachmentFileKey || '',
                    hasPdf: hasAtt,
                    canDelete: Boolean(onDeleteGsePayment),
                    sharePayload,
                    payment: p,
                  };
                  return (
                    <div
                      key={p.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => triggerMobileRowTap(actionTarget)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          triggerMobileRowTap(actionTarget);
                        }
                      }}
                      className="px-3.5 py-3 flex items-center gap-2.5 active:bg-slate-50 dark:active:bg-slate-800/40 transition-colors cursor-pointer"
                    >
                      {renderKindIconTile('gse')}
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="text-[14px] sm:text-[15px] font-bold text-slate-900 dark:text-slate-100 leading-snug break-words">
                          {mobileTitle}
                        </div>
                        <div className="text-xs flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-slate-500 dark:text-slate-400 tabular-nums">
                          <span>{p.paymentDate}</span>
                          <span aria-hidden="true">·</span>
                          {hasAtt ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-medium">
                              <FileCheck2 className="w-3 h-3" />
                              Contabile
                            </span>
                          ) : (
                            <span>Senza allegato</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <span className="font-mono text-[14px] sm:text-[15px] font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                          +{p.amountEur.toFixed(2).replace('.', ',')} €
                        </span>
                        <button
                          type="button"
                          aria-label={`Azioni per ${display.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setMobileActionTarget(actionTarget);
                          }}
                          className="min-w-[38px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 rounded-xl"
                        >
                          <MoreHorizontal className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table / Grid (>=768px) */}
              <div className="hidden md:block bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                {viewMode === 'list' ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <SortableTh
                            sortKey="date"
                            currentSort={gseSort}
                            onSort={(k) => setGseSort((prev) => toggleSort(prev, k, 'desc'))}
                            className="px-4 py-2.5 font-medium"
                          >
                            Data Bonifico
                          </SortableTh>
                          <SortableTh
                            sortKey="amount"
                            currentSort={gseSort}
                            onSort={(k) => setGseSort((prev) => toggleSort(prev, k, 'desc'))}
                            align="right"
                            className="px-4 py-2.5 font-medium text-right"
                          >
                            Importo
                          </SortableTh>
                          <th className="px-3 py-2.5 font-medium text-right">Allegato</th>
                          {!readOnly && <th className="px-3 py-2.5 font-medium text-right">Azioni</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                        {sortedGsePayments.map((p) => {
                          const hasAtt = Boolean(p.attachmentFileKey && vaultMeta[p.attachmentFileKey]);
                          const mk = p.paymentDate.slice(3) || String(p.year);
                          const display = formatGsePaymentDisplay(
                            p,
                            billPeriodDuplicates.gse.get(mk) || 1
                          );
                          const sharePayload = buildGseSharePayload(p, display.title);
                          return (
                            <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                              <td className="px-4 py-2.5 text-slate-800 dark:text-slate-200">
                                <div className="font-medium text-slate-900 dark:text-slate-100">
                                  {display.title}
                                </div>
                                <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                  {p.paymentDate}
                                  {p.reference ? ` · #${p.reference}` : ''}
                                </div>
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-300">
                                +{p.amountEur.toFixed(2).replace('.', ',')} €
                              </td>
                              <td className="px-3 py-2.5 text-right">
                                {hasAtt && p.attachmentFileKey ? (
                                  <div className="inline-flex items-center justify-end gap-1">
                                    {!readOnly && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openBillPreview({
                                            title: display.title,
                                            subtitle: `${p.paymentDate}${p.reference ? ` · #${p.reference}` : ''}`,
                                            fileKey: p.attachmentFileKey,
                                            sharePayload,
                                          })
                                        }
                                        title="Anteprima allegato"
                                        className="p-1.5 text-brand-600 hover:bg-slate-200/70 dark:text-brand-300 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                      >
                                        <Eye className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                    {!readOnly && (
                                      <button
                                        type="button"
                                        disabled={openingAttachmentKey === p.attachmentFileKey}
                                        onClick={() =>
                                          void handleOpenAttachment(
                                            p.attachmentFileKey,
                                            vaultMeta[p.attachmentFileKey!]?.fileName
                                          )
                                        }
                                        title="Apri allegato in nuova scheda"
                                        className="p-1.5 text-sky-600 hover:bg-slate-200/70 dark:text-sky-300 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
                                      >
                                        {openingAttachmentKey === p.attachmentFileKey ? (
                                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        ) : (
                                          <ExternalLink className="w-3.5 h-3.5" />
                                        )}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => void downloadShareableItem(sharePayload)}
                                      title="Scarica allegato"
                                      className="p-1.5 text-emerald-600 hover:bg-slate-200/70 dark:text-emerald-300 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                    >
                                      <Download className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-xs text-slate-500">Nessun allegato</span>
                                )}
                              </td>
                              {!readOnly && (
                                <td className="px-3 py-2.5 text-right">
                                  <div className="inline-flex items-center justify-end gap-2">
                                    <button
                                      type="button"
                                      title={
                                        p.attachmentFileKey
                                          ? 'Sostituisci allegato'
                                          : 'Allega screenshot o PDF'
                                      }
                                      onClick={() => {
                                        setAttachingGsePaymentId(p.id);
                                        gseAttachmentInputRef.current?.click();
                                      }}
                                      className="inline-flex items-center gap-1 text-xs text-sky-700 dark:text-sky-300 hover:text-sky-600 dark:hover:text-sky-200"
                                    >
                                      <Paperclip className="w-3.5 h-3.5" />
                                      {p.attachmentFileKey ? 'Sostituisci' : 'Allega'}
                                    </button>
                                    {onUpdateGsePayment && (
                                      <button
                                        type="button"
                                        title="Modifica bonifico"
                                        onClick={() => openGsePaymentEditor(p)}
                                        className="p-1 text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-300"
                                        aria-label="Modifica bonifico GSE"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                    {onDeleteGsePayment && (
                                      confirmDeleteGseId === p.id ? (
                                        <span className="inline-flex items-center gap-1">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setConfirmDeleteGseId(null);
                                              void onDeleteGsePayment(p.id);
                                            }}
                                            className="px-1.5 py-0.5 text-[10px] font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded"
                                          >
                                            Elimina
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setConfirmDeleteGseId(null)}
                                            className="px-1.5 py-0.5 text-[10px] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                                          >
                                            No
                                          </button>
                                        </span>
                                      ) : (
                                        <button
                                          type="button"
                                          title="Elimina bonifico"
                                          onClick={() => setConfirmDeleteGseId(p.id)}
                                          className="p-1 text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400"
                                          aria-label="Elimina bonifico GSE"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      )
                                    )}
                                  </div>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-4 grid grid-cols-2 xl:grid-cols-3 gap-3.5">
                    {sortedGsePayments.map((p) => {
                      const hasAtt = Boolean(p.attachmentFileKey && vaultMeta[p.attachmentFileKey]);
                      const mk = p.paymentDate.slice(3) || String(p.year);
                      const display = formatGsePaymentDisplay(
                        p,
                        billPeriodDuplicates.gse.get(mk) || 1
                      );
                      const sharePayload = buildGseSharePayload(p, display.title);
                      return (
                        <article
                          key={p.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 flex flex-col justify-between gap-3"
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                                GSE · {p.paymentDate}
                              </span>
                              {hasAtt && (
                                <span className="font-medium text-emerald-700 dark:text-emerald-300">
                                  Allegato
                                </span>
                              )}
                            </div>
                            <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                              {display.title}
                            </div>
                            <div className="text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                              +{p.amountEur.toFixed(2).replace('.', ',')} €
                            </div>
                          </div>
                          <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1">
                              {!readOnly && hasAtt && p.attachmentFileKey && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openBillPreview({
                                      title: display.title,
                                      subtitle: `${p.paymentDate}${p.reference ? ` · #${p.reference}` : ''}`,
                                      fileKey: p.attachmentFileKey,
                                      sharePayload,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-brand-700 dark:text-brand-300 bg-brand-50 dark:bg-brand-500/15 rounded-md"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Apri</span>
                                </button>
                              )}
                              {hasAtt && p.attachmentFileKey && (
                                <button
                                  type="button"
                                  onClick={() => void downloadShareableItem(sharePayload)}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 rounded-md"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Scarica</span>
                                </button>
                              )}
                              {!readOnly && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAttachingGsePaymentId(p.id);
                                    gseAttachmentInputRef.current?.click();
                                  }}
                                  className="p-1.5 text-sky-700 dark:text-sky-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-md"
                                  title={p.attachmentFileKey ? 'Sostituisci allegato' : 'Allega file'}
                                >
                                  <Paperclip className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            {!readOnly && onDeleteGsePayment && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPendingBillDelete({
                                    kind: 'gse',
                                    label: `${display.title} (${p.paymentDate})`,
                                    payment: p,
                                  })
                                }
                                className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-md"
                                title="Elimina bonifico"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Nessun bonifico GSE registrato.
            </div>
          )}

          {/* Collapsible Info Fotovoltaico SSP */}
          <details className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3 text-xs">
            <summary className="cursor-pointer font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2 select-none">
              <Sun className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Impianto Huawei SUN2000-4KTL-L1 (4 kW) &amp; Scambio sul Posto</span>
            </summary>
            <p className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Con lo Scambio sul Posto (SSP) il GSE rimborsa l&apos;energia immessa in rete rispetto a quella prelevata: in genere arrivano 2 acconti semestrali (giugno e novembre) e 1 conguaglio annuale (maggio/giugno dell&apos;anno successivo).
            </p>
          </details>
        </div>
      )}

      {/* ==================== TAB: ELETTRICITA ==================== */}
      {utilityTab === 'luce' && (
        <div className="space-y-4">
          {visibleLuceSections.map((luceSecId) => {
            const isLuceDragged = luceDragState?.sectionId === luceSecId;
            const reorderLuceCls = `transition-[transform,opacity] duration-200 ${
              isLuceDragged ? 'opacity-40 scale-[0.985]' : ''
            }`;

            if (luceSecId === 'luce_kpis' && filteredBills.length > 0) {
              return (
                <section
                  key="luce_kpis"
                  ref={getLuceSectionRef('luce_kpis')}
                  className={`space-y-2 ${reorderLuceCls}`}
                >
                  {visibleLuceSections.length > 1 && (
                    <div
                      {...getLuceHeaderHoldProps('luce_kpis', visibleLuceSections)}
                      className="flex items-center gap-1.5 px-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 select-none"
                    >
                      <span
                        role="presentation"
                        data-section-grip="true"
                        onClick={(e) => e.stopPropagation()}
                        title="Trascina per riordinare la sezione"
                        aria-label="Trascina per riordinare Riepilogo Luce"
                        className="inline-flex items-center justify-center w-7 h-7 -ml-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                      >
                        <GripVertical className="w-4 h-4" />
                      </span>
                      <span>Riepilogo Luce</span>
                    </div>
                  )}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                    <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Totale Pagato
                      </div>
                      <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                        {billsTotals.total.toFixed(2).replace('.', ',')} €
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {filteredBills.length} {filteredBills.length === 1 ? 'bolletta' : 'bollette'}
                      </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Solo Luce
                      </div>
                      <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-sky-700 dark:text-sky-300 mt-0.5">
                        {billsTotals.elec.toFixed(2).replace('.', ',')} €
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        Escluso Canone TV
                      </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Canone TV
                      </div>
                      <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-300 mt-0.5">
                        {billsTotals.tv.toFixed(2).replace('.', ',')} €
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        Quote addebitate
                      </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Consumi &amp; Media Reale
                      </div>
                      <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5">
                        {billsTotals.kwh} kWh
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {billsTotals.avgElecPerKwh.toFixed(2).replace('.', ',')} €/kWh tutto incl.
                      </div>
                    </div>
                  </div>
                </section>
              );
            }

            if (luceSecId === 'luce_list') {
              return (
                <section
                  key="luce_list"
                  ref={getLuceSectionRef('luce_list')}
                  className={`space-y-3 ${reorderLuceCls}`}
                >
                  {/* Filter Bar Luce */}
                  {bills.length > 0 ? (
                    <div
                      {...getLuceHeaderHoldProps('luce_list', visibleLuceSections)}
                      className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-between gap-2 select-none"
                    >
                      <div className="col-span-2 sm:col-span-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {visibleLuceSections.length > 1 && (
                          <span
                            role="presentation"
                            data-section-grip="true"
                            onClick={(e) => e.stopPropagation()}
                            title="Trascina per riordinare la sezione"
                            aria-label="Trascina per riordinare Storico Luce"
                            className="inline-flex items-center justify-center w-8 h-8 -ml-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                          >
                            <GripVertical className="w-4 h-4" />
                          </span>
                        )}
                        <span>
                          Storico Luce · {filteredBills.length}{' '}
                          {filteredBills.length === 1 ? 'fattura' : 'fatture'}
                          {selectedBillYear !== 'all' ? ` · ${selectedBillYear}` : ''}
                          {selectedBillSupplier !== 'all' ? ` · ${selectedBillSupplier}` : ''}
                        </span>
                      </div>

              <div className="col-span-2 sm:col-span-1 grid grid-cols-2 sm:flex items-center gap-2">
                <div className="col-span-2 sm:col-span-1 relative h-11 md:h-9 inline-flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 gap-1.5">
                  <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <select
                    aria-label="Ordina luce"
                    value={`${elecSort.key}:${elecSort.dir}`}
                    onChange={(e) => {
                      const [key, dir] = e.target.value.split(':') as [
                        ElecSortKey,
                        'asc' | 'desc',
                      ];
                      setElecSort({ key, dir });
                    }}
                    className="w-full h-full text-base md:text-xs font-medium bg-transparent text-slate-800 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none"
                  >
                    <option value="date:desc">Data: più recenti</option>
                    <option value="date:asc">Data: meno recenti</option>
                    <option value="total:desc">Totale: più alto</option>
                    <option value="kwh:desc">Consumo (kWh): più alto</option>
                  </select>
                </div>

                <div className="relative h-11 md:h-9 inline-flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <select
                    aria-label="Anno luce"
                    value={selectedBillYear}
                    onChange={(e) => setSelectedBillYear(e.target.value)}
                    className="w-full h-full text-base md:text-xs font-medium bg-transparent text-slate-800 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none"
                  >
                    <option value="all">Tutti gli anni</option>
                    {billYears.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="relative h-11 md:h-9 inline-flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <select
                    aria-label="Fornitore luce"
                    value={selectedBillSupplier}
                    onChange={(e) => setSelectedBillSupplier(e.target.value)}
                    className="w-full h-full text-base md:text-xs font-medium bg-transparent text-slate-800 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none truncate"
                  >
                    <option value="all">Tutti i fornitori</option>
                    {billSuppliers.map((supplier) => (
                      <option key={supplier} value={supplier}>
                        {supplier}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          ) : null}

          {/* Storico Bollette Luce */}
          {filteredBills.length > 0 ? (
            <div id="storico-bollette-luce" className="scroll-mt-16">
              {/* Mobile Touch List (<768px) */}
              <div className="md:hidden bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
                {sortedElecBills.map((b) => {
                  const fileKey = b.pdfFileKey || getElectricityBillFileKey(b.invoiceNumber);
                  const hasPdf = Boolean(vaultMeta[fileKey]);
                  const rawP = normalizeCleanPeriodLabel(
                    b.period,
                    b.issueDate,
                    b.year,
                    vaultMeta[fileKey]?.fileName
                  );
                  const display = formatElectricityBillDisplay(
                    b,
                    false,
                    vaultMeta[fileKey]?.fileName,
                    billPeriodDuplicates.elec.get(rawP) || 1
                  );
                  const mobileTitle = formatElectricityBillDisplay(
                    b,
                    false,
                    vaultMeta[fileKey]?.fileName,
                    1
                  ).cleanPeriod;
                  const canDeleteBill = Boolean(
                    onDeleteElectricityBill &&
                      propElectricityBills?.some(
                        (persistedBill) => persistedBill.invoiceNumber === b.invoiceNumber
                      )
                  );
                  const sharePayload = buildElectricityBillSharePayload(b);
                  const subtitle = `${b.supplier} · ${b.kwh} kWh · #${b.invoiceNumber} · ${b.issueDate}`;
                  const actionTarget: MobileBillActionTarget = {
                    kind: 'luce',
                    title: display.title,
                    subtitle,
                    amountLabel: `${b.totalPaid.toFixed(2).replace('.', ',')} €`,
                    fileKey,
                    hasPdf,
                    canDelete: canDeleteBill,
                    canAttachPdf: !hasPdf,
                    sharePayload,
                    bill: b,
                  };
                  return (
                    <div
                      key={b.invoiceNumber}
                      role="button"
                      tabIndex={0}
                      onClick={() => triggerMobileRowTap(actionTarget)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          triggerMobileRowTap(actionTarget);
                        }
                      }}
                      className="px-3.5 py-3 flex items-center gap-2.5 active:bg-slate-50 dark:active:bg-slate-800/40 transition-colors cursor-pointer"
                    >
                      {renderKindIconTile('luce')}
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="text-[14px] sm:text-[15px] font-bold text-slate-900 dark:text-slate-100 leading-snug break-words">
                          {mobileTitle}
                        </div>
                        <div className="text-xs flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-slate-500 dark:text-slate-400 tabular-nums">
                          <span>
                            {b.supplier} · {b.issueDate}
                          </span>
                          {!readOnly && vaultMetaLoaded && !hasPdf && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span
                                title="PDF mancante"
                                className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold shrink-0"
                              >
                                <AlertTriangle className="w-3 h-3" />
                                <span>No PDF</span>
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <span className="font-mono text-[14px] sm:text-[15px] font-bold tabular-nums text-slate-900 dark:text-slate-100">
                          {b.totalPaid.toFixed(2).replace('.', ',')} €
                        </span>
                        <button
                          type="button"
                          aria-label={`Azioni per ${display.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setMobileActionTarget(actionTarget);
                          }}
                          className="min-w-[38px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 rounded-xl"
                        >
                          <MoreHorizontal className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table / Grid (>=768px) */}
              <div className="hidden md:block bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                {viewMode === 'list' ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <SortableTh
                            sortKey="period"
                            currentSort={elecSort}
                            onSort={(k) => setElecSort((prev) => toggleSort(prev, k, 'desc'))}
                            className="px-4 py-2.5 font-medium"
                          >
                            Periodo
                          </SortableTh>
                          <SortableTh
                            sortKey="supplier"
                            currentSort={elecSort}
                            onSort={(k) => setElecSort((prev) => toggleSort(prev, k, 'asc'))}
                            className="px-3 py-2.5 font-medium"
                          >
                            Fornitore
                          </SortableTh>
                          <SortableTh
                            sortKey="invoice"
                            currentSort={elecSort}
                            onSort={(k) => setElecSort((prev) => toggleSort(prev, k, 'asc'))}
                            className="px-3 py-2.5 font-medium"
                          >
                            Fattura
                          </SortableTh>
                          <SortableTh
                            sortKey="kwh"
                            currentSort={elecSort}
                            onSort={(k) => setElecSort((prev) => toggleSort(prev, k, 'desc'))}
                            align="right"
                            className="px-3 py-2.5 font-medium text-right"
                          >
                            kWh
                          </SortableTh>
                          <SortableTh
                            sortKey="pun"
                            currentSort={elecSort}
                            onSort={(k) => setElecSort((prev) => toggleSort(prev, k, 'desc'))}
                            align="right"
                            className="px-3 py-2.5 font-medium text-right"
                          >
                            PUN
                          </SortableTh>
                          <SortableTh
                            sortKey="elecOnly"
                            currentSort={elecSort}
                            onSort={(k) => setElecSort((prev) => toggleSort(prev, k, 'desc'))}
                            align="right"
                            className="px-3 py-2.5 font-medium text-right"
                          >
                            Solo Luce
                          </SortableTh>
                          <SortableTh
                            sortKey="total"
                            currentSort={elecSort}
                            onSort={(k) => setElecSort((prev) => toggleSort(prev, k, 'desc'))}
                            align="right"
                            className="px-4 py-2.5 font-medium text-right"
                          >
                            Totale
                          </SortableTh>
                          <th className="px-3 py-2.5 font-medium text-right">Azioni</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                        {sortedElecBills.map((b) => {
                          const fileKey =
                            b.pdfFileKey || getElectricityBillFileKey(b.invoiceNumber);
                          const hasPdf = Boolean(vaultMeta[fileKey]);
                          const rawP = normalizeCleanPeriodLabel(
                            b.period,
                            b.issueDate,
                            b.year,
                            vaultMeta[fileKey]?.fileName
                          );
                          const display = formatElectricityBillDisplay(
                            b,
                            false,
                            vaultMeta[fileKey]?.fileName,
                            billPeriodDuplicates.elec.get(rawP) || 1
                          );
                          const canDeleteBill = Boolean(
                            onDeleteElectricityBill &&
                              propElectricityBills?.some(
                                (persistedBill) => persistedBill.invoiceNumber === b.invoiceNumber
                              )
                          );
                          const sharePayload = buildElectricityBillSharePayload(b);
                          return (
                            <tr
                              key={b.invoiceNumber}
                              className="hover:bg-slate-50 dark:hover:bg-slate-800/30"
                            >
                              <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                                <div>{display.title}</div>
                                {b.note && (
                                  <div className="text-[10px] text-emerald-700 dark:text-emerald-400">
                                    {b.note}
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">
                                <div>{b.supplier}</div>
                                <div className="text-[10px] text-slate-500">{b.offerName}</div>
                              </td>
                              <td className="px-3 py-2.5 font-mono text-slate-500 dark:text-slate-400">
                                <div>#{b.invoiceNumber}</div>
                                <div className="text-[10px]">{b.issueDate}</div>
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                                {b.kwh}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                                {b.punText}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono tabular-nums text-sky-700 dark:text-sky-300">
                                {b.electricityOnly.toFixed(2).replace('.', ',')} €
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                                {b.totalPaid.toFixed(2).replace('.', ',')} €
                              </td>
                              <td className="px-3 py-2.5 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-1">
                                  {!readOnly && hasPdf && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openBillPreview({
                                          title: display.title,
                                          subtitle: `${b.supplier} · #${b.invoiceNumber} · ${b.issueDate}`,
                                          fileKey,
                                          sharePayload,
                                        })
                                      }
                                      title="Anteprima PDF"
                                      className="p-1.5 text-brand-600 hover:bg-slate-200/70 dark:text-brand-300 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  {!readOnly && hasPdf && (
                                    <button
                                      type="button"
                                      disabled={openingAttachmentKey === fileKey}
                                      onClick={() =>
                                        void handleOpenAttachment(
                                          fileKey,
                                          vaultMeta[fileKey]?.fileName
                                        )
                                      }
                                      title="Apri PDF in nuova scheda"
                                      className="p-1.5 text-sky-600 hover:bg-slate-200/70 dark:text-sky-300 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
                                    >
                                      {openingAttachmentKey === fileKey ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <ExternalLink className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  )}
                                  {!readOnly && !hasPdf ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setAttachingFileKey(fileKey);
                                        attachFileInputRef.current?.click();
                                      }}
                                      title="Importa il PDF originale di questa bolletta"
                                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-sky-700 dark:text-sky-200 bg-sky-500/10 dark:bg-sky-500/15 hover:bg-sky-500/20 border border-sky-500/30 rounded-lg transition-colors"
                                    >
                                      <FileUp className="w-3.5 h-3.5" />
                                      Importa
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void downloadShareableItem(
                                          readOnly
                                            ? { ...sharePayload, attachmentKey: undefined }
                                            : sharePayload
                                        )
                                      }
                                      title="Scarica"
                                      className="p-1.5 text-emerald-600 hover:bg-slate-200/70 dark:text-emerald-300 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                    >
                                      <Download className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDeleteBillFromShare(canDeleteBill ? b : null);
                                      setShareBillItem(sharePayload);
                                    }}
                                    title="Condividi"
                                    className="p-1.5 text-indigo-600 hover:bg-slate-200/70 dark:text-indigo-300 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                  >
                                    <Share2 className="w-3.5 h-3.5" />
                                  </button>
                                  {!readOnly && canDeleteBill && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPendingBillDelete({
                                          kind: 'elec',
                                          label: `${b.period} (#${b.invoiceNumber})`,
                                          bill: b,
                                        })
                                      }
                                      title="Elimina bolletta luce e PDF"
                                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-200/70 dark:text-slate-500 dark:hover:text-rose-400 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-4 grid grid-cols-2 xl:grid-cols-3 gap-3.5">
                    {sortedElecBills.map((b) => {
                      const fileKey = b.pdfFileKey || getElectricityBillFileKey(b.invoiceNumber);
                      const hasPdf = Boolean(vaultMeta[fileKey]);
                      const rawP = normalizeCleanPeriodLabel(
                        b.period,
                        b.issueDate,
                        b.year,
                        vaultMeta[fileKey]?.fileName
                      );
                      const display = formatElectricityBillDisplay(
                        b,
                        false,
                        vaultMeta[fileKey]?.fileName,
                        billPeriodDuplicates.elec.get(rawP) || 1
                      );
                      const canDeleteBill = Boolean(
                        onDeleteElectricityBill &&
                          propElectricityBills?.some(
                            (persistedBill) => persistedBill.invoiceNumber === b.invoiceNumber
                          )
                      );
                      const sharePayload = buildElectricityBillSharePayload(b);
                      return (
                        <article
                          key={b.invoiceNumber}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 flex flex-col justify-between gap-3"
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2 text-[11px]">
                              <span className="font-semibold text-sky-700 dark:text-sky-300">
                                Luce · {b.supplier}
                              </span>
                              {!readOnly && vaultMetaLoaded && !hasPdf && (
                                <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                                  <AlertTriangle className="w-3 h-3" />
                                  PDF mancante
                                </span>
                              )}
                            </div>
                            <div>
                              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                {display.title}
                              </div>
                              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                                Fattura #{b.invoiceNumber} · {b.issueDate}
                              </div>
                            </div>
                            <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] tabular-nums">
                              <div>
                                <div className="text-slate-500">Consumo</div>
                                <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                                  {b.kwh} kWh
                                </div>
                              </div>
                              <div>
                                <div className="text-slate-500">Solo Luce</div>
                                <div className="font-mono text-sky-700 dark:text-sky-300">
                                  {b.electricityOnly.toFixed(2).replace('.', ',')} €
                                </div>
                              </div>
                              <div>
                                <div className="text-slate-500">Totale</div>
                                <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                                  {b.totalPaid.toFixed(2).replace('.', ',')} €
                                </div>
                              </div>
                            </div>
                          </div>
                          <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1">
                              {!readOnly && hasPdf && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openBillPreview({
                                      title: display.title,
                                      subtitle: `${b.supplier} · #${b.invoiceNumber} · ${b.issueDate}`,
                                      fileKey,
                                      sharePayload,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-brand-700 dark:text-brand-300 bg-brand-50 dark:bg-brand-500/15 rounded-md hover:bg-brand-100"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Apri</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  void downloadShareableItem(
                                    readOnly
                                      ? { ...sharePayload, attachmentKey: undefined }
                                      : sharePayload
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 rounded-md hover:bg-emerald-100"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Scarica</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteBillFromShare(canDeleteBill ? b : null);
                                  setShareBillItem(sharePayload);
                                }}
                                className="p-1.5 text-indigo-600 dark:text-indigo-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-md"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            {!readOnly && canDeleteBill && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPendingBillDelete({
                                    kind: 'elec',
                                    label: `${b.period} (#${b.invoiceNumber})`,
                                    bill: b,
                                  })
                                }
                                className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-md"
                                title="Elimina bolletta"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Nessuna bolletta luce presente per i filtri selezionati.
            </div>
          )}
                </section>
              );
            }

            if (luceSecId === 'octopus_contract' && hasOctopusSection) {
              return (
                <section
                  key="octopus_contract"
                  ref={getLuceSectionRef('octopus_contract')}
                  className={`bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 ${reorderLuceCls}`}
                >
                  <div
                    {...getLuceHeaderHoldProps('octopus_contract', visibleLuceSections)}
                    className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 select-none"
                  >
                    <div className="min-w-0 flex items-start gap-2">
                      {visibleLuceSections.length > 1 && (
                        <span
                          role="presentation"
                          data-section-grip="true"
                          onClick={(e) => e.stopPropagation()}
                          title="Trascina per riordinare la sezione"
                          aria-label="Trascina per riordinare Contratto Octopus Energy"
                          className="inline-flex items-center justify-center w-8 h-8 -ml-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                        >
                          <GripVertical className="w-4 h-4" />
                        </span>
                      )}
                      <div className="min-w-0 space-y-1">
                        <div className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                          Contratto sottoscritto · Avvio 2027 ·{' '}
                          {offerSummaries.some((o) => o.supplier.toLowerCase().includes('octopus'))
                            ? 'Fornitura attiva'
                            : 'In attivazione'}
                        </div>
                        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                          Octopus Energy — Octopus Fissa 24M
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Cod. <span className="font-mono text-slate-700 dark:text-slate-300">OCTOFIX24v09</span> · 100% rinnovabile · 0 € penali di recesso.
                          {octopusContractRecords.length > 0 && ' Il file salvato è il contratto ufficiale.'}
                        </p>
                      </div>
                    </div>

                {octopusContractToManage && !readOnly && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {vaultMeta[
                      octopusContractToManage.pdfFileKey ||
                        getElectricityBillFileKey(octopusContractToManage.invoiceNumber)
                    ] && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            openBillPreview({
                              title: 'Contratto Octopus Energy',
                              subtitle: 'Octopus Fissa 24M · OCTOFIX24v09',
                              fileKey:
                                octopusContractToManage.pdfFileKey ||
                                getElectricityBillFileKey(octopusContractToManage.invoiceNumber),
                              sharePayload: buildElectricityBillSharePayload(octopusContractToManage),
                            })
                          }
                          className="min-h-[40px] md:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-brand-700 dark:text-brand-200 bg-brand-50 dark:bg-brand-500/15 hover:bg-brand-100 rounded-xl"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Apri PDF</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void downloadShareableItem(
                              buildElectricityBillSharePayload(octopusContractToManage)
                            )
                          }
                          className="min-h-[40px] md:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 rounded-xl"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Scarica</span>
                        </button>
                      </>
                    )}
                    {confirmDeleteOctopus ? (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[40px] md:min-h-[34px] bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/40 rounded-xl text-xs">
                        <span className="text-rose-700 dark:text-rose-200">Rimuovere?</span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteOctopusContract()}
                          className="px-2 py-1 font-semibold text-white bg-rose-600 rounded-lg"
                        >
                          Sì
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteOctopus(false)}
                          className="px-2 py-1 text-slate-600 dark:text-slate-300"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteOctopus(true)}
                        className="min-h-[40px] md:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 rounded-xl"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Rimuovi</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* 2x3 Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Materia Prima Fissa
                  </div>
                  <div className="text-sm sm:text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5">
                    0,1595 €/kWh
                  </div>
                  <div className="text-[11px] text-slate-500">bloccato 24 mesi</div>
                </div>
                <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Quota Fissa
                  </div>
                  <div className="text-sm sm:text-base font-bold font-mono tabular-nums text-sky-700 dark:text-sky-300 mt-0.5">
                    6,00 €/mese
                  </div>
                  <div className="text-[11px] text-slate-500">72 €/anno (-28 €/a)</div>
                </div>
                <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Stima Reale / kWh
                  </div>
                  <div className="text-sm sm:text-base font-bold font-mono tabular-nums text-violet-700 dark:text-violet-300 mt-0.5">
                    {octopusEstimate.allInPerKwh !== null
                      ? `~${octopusEstimate.allInPerKwh.toFixed(3).replace('.', ',')} €/kWh`
                      : '—'}
                  </div>
                  <div className="text-[11px] text-slate-500">tutto incluso · no TV</div>
                </div>
                <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Media Mensile Stimata
                  </div>
                  <div className="text-sm sm:text-base font-bold font-mono tabular-nums text-amber-700 dark:text-amber-300 mt-0.5">
                    {octopusEstimate.monthlyEur !== null
                      ? `~${octopusEstimate.monthlyEur.toFixed(0)} €/mese`
                      : '—'}
                  </div>
                  <div className="text-[11px] text-slate-500">ai tuoi consumi</div>
                </div>
                <div className="col-span-2 sm:col-span-2 bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Octopus oggi sul mercato
                    </div>
                    <div className="text-sm sm:text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                      {marketMonitor.currentRate !== null
                        ? `${marketMonitor.currentRate.toFixed(4).replace('.', ',')} €/kWh`
                        : '—'}
                    </div>
                  </div>
                  <div className="text-right text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    <div>Tuo benchmark</div>
                    <div className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                      {myAnnualBenchmarkEur.toFixed(0)} €/anno
                    </div>
                  </div>
                </div>
              </div>

              {/* Confronto Mercato Collapsible */}
              {marketMonitor.competitors.length > 0 && (
                <details className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <summary className="cursor-pointer py-1 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-between gap-2 select-none">
                    <span className="inline-flex items-center gap-2">
                      <Bell className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>
                        Confronto tariffe mercato ({marketMonitor.competitors.length} fornitori)
                      </span>
                    </span>
                    {marketMonitor.bestCompetitor &&
                      marketMonitor.bestCompetitor.estAnnualEur !== null &&
                      marketMonitor.bestCompetitor.estAnnualEur < myAnnualBenchmarkEur - 5 && (
                        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          Migliore: {marketMonitor.bestCompetitor.supplier}
                        </span>
                      )}
                  </summary>

                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {marketMonitor.competitors.map((comp) => {
                      const isCheaper =
                        comp.estAnnualEur !== null &&
                        comp.estAnnualEur < myAnnualBenchmarkEur - 5;
                      let hostname = '';
                      try {
                        hostname = new URL(comp.url).hostname.replace(/^www\./, '');
                      } catch {
                        hostname = '';
                      }
                      return (
                        <a
                          key={comp.supplier}
                          href={comp.url}
                          target="_blank"
                          rel="noreferrer"
                          className={`min-h-[52px] flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border transition-colors ${
                            isCheaper
                              ? 'bg-emerald-50/90 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-400/40 text-emerald-900 dark:text-emerald-100'
                              : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-brand-400'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs font-bold truncate">
                              <span>{comp.supplier}</span>
                              <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {comp.offerName}
                              {hostname ? ` · ${hostname}` : ''}
                            </div>
                          </div>
                          <div className="text-right font-mono tabular-nums shrink-0">
                            {comp.rateEurKwh !== null ? (
                              <>
                                <div className="text-xs font-bold">
                                  {comp.rateEurKwh.toFixed(4).replace('.', ',')} €/kWh
                                </div>
                                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                  {comp.fixedEurMonth !== null
                                    ? `+${comp.fixedEurMonth.toFixed(0)}€/m`
                                    : ''}
                                  {comp.estAnnualEur !== null
                                    ? ` · ~${comp.estAnnualEur.toFixed(0)}€/a`
                                    : ''}
                                </div>
                              </>
                            ) : (
                              <span className="text-[11px] text-brand-700 dark:text-brand-300 font-semibold">
                                Vedi sito
                              </span>
                            )}
                          </div>
                        </a>
                      );
                    })}
                  </div>
                </details>
              )}
                </section>
              );
            }

            return (
              <details
                key="luce_guide"
                ref={getLuceSectionRef('luce_guide') as unknown as React.RefObject<HTMLDetailsElement>}
                className={`bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3 text-xs ${reorderLuceCls}`}
              >
                <summary
                  {...getLuceHeaderHoldProps('luce_guide', visibleLuceSections)}
                  className="cursor-pointer font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2 select-none"
                >
                  {visibleLuceSections.length > 1 && (
                    <span
                      role="presentation"
                      data-section-grip="true"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      title="Trascina per riordinare la sezione"
                      aria-label="Trascina per riordinare Guida Bolletta"
                      className="inline-flex items-center justify-center w-8 h-8 -ml-2 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                    >
                      <GripVertical className="w-4 h-4" />
                    </span>
                  )}
                  <HelpCircle className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>La tua bolletta luce in parole semplici &amp; sync Gmail</span>
                </summary>
                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
                      <div className="font-semibold text-sky-700 dark:text-sky-300 mb-1">
                        1. Prezzo Energia (PUN vs Fisso)
                      </div>
                      <p className="text-slate-600 dark:text-slate-400">
                        Il PUN è il prezzo all&apos;ingrosso che varia ogni mese. Con una tariffa fissa blocchi invece il prezzo della materia prima per 12–24 mesi.
                      </p>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
                      <div className="font-semibold text-emerald-700 dark:text-emerald-300 mb-1">
                        2. Costi Fissi (33,35 €/mese)
                      </div>
                      <p className="text-slate-600 dark:text-slate-400">
                        Anche a 0 kWh paghi 24,35 €/mese tra fisso fornitore, rete e potenza 6 kW + 9,00 €/mese di Canone TV. Cambiando fornitore cambia solo il fisso del fornitore.
                      </p>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
                      <div className="font-semibold text-indigo-700 dark:text-indigo-300 mb-1">
                        3. Cosa NON cambia mai
                      </div>
                      <p className="text-slate-600 dark:text-slate-400">
                        Canone TV (90 €/anno) e costi di trasporto/contatore 6 kW sono fissati da Stato e ARERA e restano identici con qualsiasi operatore.
                      </p>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed flex items-start gap-2">
                    <Mail className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      La sincronizzazione Gmail legge la sola INBOX (Edison, Octopus, Acegas Acqua/TARI) ogni 10 minuti lasciando le email bollette sempre in INBOX, mentre i file e-distribuzione kWh vengono archiviati su Firestore.
                    </span>
                  </p>
                </div>
              </details>
            );
          })}
        </div>
      )}

      {/* Hidden File Inputs */}
      <input
        ref={attachFileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={(e) => void handleAttachPdfToBill(e.target.files)}
        className="hidden"
      />
      <input
        ref={gseAttachmentInputRef}
        type="file"
        accept="image/*,.pdf,application/pdf"
        onChange={(e) => void handleAttachGseFile(e.target.files)}
        className="hidden"
      />

      {/* ==================== MOBILE QUICK ACTION BOTTOM SHEET (<768px) ==================== */}
      {mobileActionTarget && (
        <SwipeableSheet
          mobileBreakpoint="md"
          onDismiss={() => setMobileActionTarget(null)}
          backdropClassName="fixed inset-0 z-50 md:hidden flex items-end bg-slate-950/60 backdrop-blur-xs animate-sheet-backdrop-in"
          sheetClassName="w-full bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl p-4 space-y-1.5 shadow-2xl animate-sheet-slide-up"
          ariaLabel={mobileActionTarget.title}
        >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-2" />

            <div className="px-2 pb-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug break-words">
                  {mobileActionTarget.title}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 leading-snug break-words mt-0.5 tabular-nums">
                  {mobileActionTarget.subtitle}
                </div>
              </div>
              <span
                className={`font-mono text-base font-bold tabular-nums shrink-0 ${
                  mobileActionTarget.kind === 'gse'
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {mobileActionTarget.amountLabel}
              </span>
            </div>

            {!readOnly && mobileActionTarget.hasPdf && mobileActionTarget.fileKey && (
              <button
                type="button"
                onClick={() => {
                  const target = mobileActionTarget;
                  setMobileActionTarget(null);
                  openBillPreview({
                    title: target.title,
                    subtitle: target.subtitle,
                    fileKey: target.fileKey,
                    sharePayload: target.sharePayload,
                  });
                }}
                className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-brand-700 dark:text-brand-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Eye className="w-4 h-4 shrink-0" />
                <span>Visualizza PDF</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                const payload = mobileActionTarget.sharePayload;
                setMobileActionTarget(null);
                void downloadShareableItem(
                  readOnly ? { ...payload, attachmentKey: undefined } : payload
                );
              }}
              className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Download className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" />
              <span>
                {mobileActionTarget.hasPdf && !readOnly
                  ? 'Scarica PDF sul telefono'
                  : 'Scarica riepilogo'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                const target = mobileActionTarget;
                setMobileActionTarget(null);
                setDeleteBillFromShare(
                  target.kind === 'luce' && target.canDelete ? target.bill : null
                );
                setShareBillItem(target.sharePayload);
              }}
              className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Share2 className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" />
              <span>Condividi</span>
            </button>

            {!readOnly &&
              mobileActionTarget.kind === 'luce' &&
              mobileActionTarget.canAttachPdf && (
                <button
                  type="button"
                  onClick={() => {
                    const fk = mobileActionTarget.fileKey;
                    setMobileActionTarget(null);
                    setAttachingFileKey(fk);
                    attachFileInputRef.current?.click();
                  }}
                  className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-brand-700 dark:text-brand-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <FileUp className="w-4 h-4 shrink-0" />
                  <span>Allega PDF originale</span>
                </button>
              )}

            {!readOnly &&
              mobileActionTarget.kind === 'acqua' &&
              onUpdateWaterBill && (
                <button
                  type="button"
                  onClick={() => {
                    const bill = mobileActionTarget.bill;
                    setMobileActionTarget(null);
                    openWaterEditor(bill);
                  }}
                  className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Pencil className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" />
                  <span>Modifica periodo o dati</span>
                </button>
              )}

            {!readOnly && mobileActionTarget.kind === 'tari' && (
              <>
                {onToggleTariPaid && (
                  <button
                    type="button"
                    onClick={() => {
                      const bill = mobileActionTarget.bill;
                      setMobileActionTarget(null);
                      void onToggleTariPaid(bill);
                    }}
                    className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${
                        mobileActionTarget.bill.paid
                          ? 'text-amber-500'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    />
                    <span>
                      {mobileActionTarget.bill.paid ? 'Segna come Da pagare' : 'Segna come Pagato'}
                    </span>
                  </button>
                )}
                {onUpdateTariBill && (
                  <button
                    type="button"
                    onClick={() => {
                      const bill = mobileActionTarget.bill;
                      setMobileActionTarget(null);
                      openTariEditor(bill);
                    }}
                    className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Pencil className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" />
                    <span>Modifica titolo o importo</span>
                  </button>
                )}
              </>
            )}

            {!readOnly && mobileActionTarget.kind === 'gse' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const paymentId = mobileActionTarget.payment.id;
                    setMobileActionTarget(null);
                    setAttachingGsePaymentId(paymentId);
                    gseAttachmentInputRef.current?.click();
                  }}
                  className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Paperclip className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" />
                  <span>
                    {mobileActionTarget.hasPdf
                      ? 'Sostituisci contabile / PDF'
                      : 'Allega contabile / PDF'}
                  </span>
                </button>
                {onUpdateGsePayment && (
                  <button
                    type="button"
                    onClick={() => {
                      const payment = mobileActionTarget.payment;
                      setMobileActionTarget(null);
                      openGsePaymentEditor(payment);
                    }}
                    className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Pencil className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" />
                    <span>Modifica bonifico</span>
                  </button>
                )}
              </>
            )}

            {!readOnly && mobileActionTarget.canDelete && (
              <button
                type="button"
                onClick={() => {
                  const t = mobileActionTarget;
                  setMobileActionTarget(null);
                  if (t.kind === 'luce') {
                    setPendingBillDelete({
                      kind: 'elec',
                      label: `${t.bill.period} (#${t.bill.invoiceNumber})`,
                      bill: t.bill,
                    });
                  } else if (t.kind === 'acqua') {
                    setPendingBillDelete({
                      kind: 'water',
                      label: `${t.bill.period} (#${t.bill.invoiceNumber})`,
                      bill: t.bill,
                    });
                  } else if (t.kind === 'tari') {
                    setPendingBillDelete({
                      kind: 'tari',
                      label: `${t.bill.period} (#${t.bill.noticeNumber})`,
                      bill: t.bill,
                    });
                  } else if (t.kind === 'gse') {
                    setPendingBillDelete({
                      kind: 'gse',
                      label: `${t.title} (${t.payment.paymentDate})`,
                      payment: t.payment,
                    });
                  }
                }}
                className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
              >
                <Trash2 className="w-4 h-4 shrink-0" />
                <span>Elimina</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileActionTarget(null)}
              className="min-h-[44px] w-full rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1"
            >
              Annulla
            </button>
        </SwipeableSheet>
      )}

      {/* ==================== MODAL / BOTTOM SHEET: REGISTRA / MODIFICA BONIFICO GSE ==================== */}
      {showGseForm && !readOnly && (
        <SwipeableSheet
          asForm
          mobileBreakpoint="md"
          disabled={gseSaving}
          onSubmit={handleSubmitGse}
          onDismiss={() => {
            setShowGseForm(false);
            setEditingGsePayment(null);
          }}
          backdropClassName="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs md:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full md:max-w-lg max-h-[min(90dvh,100%)] flex flex-col bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-800 rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
          ariaLabel={editingGsePayment ? 'Modifica bonifico GSE' : 'Nuovo bonifico GSE'}
        >
            <div className="md:hidden pt-3 pb-1 flex justify-center">
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>

            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingGsePayment ? 'Modifica bonifico GSE' : 'Nuovo bonifico GSE'}
              </h3>
              <button
                type="button"
                aria-label="Chiudi"
                onClick={() => {
                  setShowGseForm(false);
                  setEditingGsePayment(null);
                }}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm md:text-xs">
              <label className="space-y-1">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Data accredito *
                </span>
                <input
                  type="date"
                  required
                  value={gDate}
                  onChange={(e) => setGDate(e.target.value)}
                  className="w-full min-h-[44px] md:min-h-[38px] px-3 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-emerald-500"
                />
              </label>

              <label className="space-y-1">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Importo (€) *
                </span>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  placeholder="Es. 185.40"
                  value={gAmount}
                  onChange={(e) => setGAmount(e.target.value)}
                  className="w-full min-h-[44px] md:min-h-[38px] px-3 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </label>

              <label className="space-y-1">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Tipologia accredito
                </span>
                <select
                  aria-label="Tipologia bonifico GSE"
                  value={gType}
                  onChange={(e) => setGType(e.target.value as GsePaymentType)}
                  className="w-full min-h-[44px] md:min-h-[38px] px-3 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-emerald-500"
                >
                  <option value="altro">Bonifico GSE</option>
                  <option value="acconto">Acconto GSE</option>
                  <option value="conguaglio">Conguaglio GSE</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Riferimento / CRO (opz.)
                </span>
                <input
                  type="text"
                  placeholder="Numero CRO o note brevi"
                  value={gReference}
                  onChange={(e) => setGReference(e.target.value)}
                  className="w-full min-h-[44px] md:min-h-[38px] px-3 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </label>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowGseForm(false);
                  setEditingGsePayment(null);
                  setGDate('');
                  setGAmount('');
                  setGType('altro');
                  setGReference('');
                }}
                className="min-h-[44px] md:min-h-[38px] px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={gseSaving}
                className="min-h-[44px] md:min-h-[38px] flex-1 md:flex-none px-5 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-xl disabled:opacity-60"
              >
                {gseSaving
                  ? 'Salvataggio...'
                  : editingGsePayment
                    ? 'Salva modifiche'
                    : 'Salva bonifico'}
              </button>
            </div>
        </SwipeableSheet>
      )}

      {/* ==================== MODAL / BOTTOM SHEET: MODIFICA AVVISO TARI ==================== */}
      {editingTariBill && !readOnly && (
        <SwipeableSheet
          asForm
          mobileBreakpoint="md"
          disabled={tariSaving}
          onSubmit={handleSubmitTariEdit}
          onDismiss={() => setEditingTariBill(null)}
          backdropClassName="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs md:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full md:max-w-lg max-h-[min(90dvh,100%)] flex flex-col bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-800 rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
          ariaLabel="Modifica avviso TARI"
        >
            <div className="md:hidden pt-3 pb-1 flex justify-center">
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>

            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Modifica avviso TARI
              </h3>
              <button
                type="button"
                aria-label="Chiudi"
                onClick={() => setEditingTariBill(null)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm md:text-xs">
              <label className="sm:col-span-2 space-y-1">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Periodo / Titolo *
                </span>
                <input
                  type="text"
                  required
                  placeholder="Es. Gen – Dic 2025"
                  value={tPeriod}
                  onChange={(e) => setTPeriod(e.target.value)}
                  className="w-full min-h-[44px] md:min-h-[38px] px-3 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </label>

              <label className="space-y-1">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Importo totale (€) *
                </span>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  placeholder="Es. 260.00"
                  value={tTotalPaid}
                  onChange={(e) => setTTotalPaid(e.target.value)}
                  className="w-full min-h-[44px] md:min-h-[38px] px-3 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </label>

              <label className="space-y-1">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Anno *
                </span>
                <input
                  type="number"
                  required
                  min="2020"
                  max="2100"
                  value={tYear}
                  onChange={(e) => setTYear(e.target.value)}
                  className="w-full min-h-[44px] md:min-h-[38px] px-3 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </label>

              <label className="space-y-1">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Scadenza
                </span>
                <input
                  type="date"
                  value={tDueDate}
                  onChange={(e) => setTDueDate(e.target.value)}
                  className="w-full min-h-[44px] md:min-h-[38px] px-3 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-indigo-500"
                />
              </label>

              <label className="flex items-center gap-2.5 sm:pt-5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={tPaid}
                  onChange={(e) => setTPaid(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Avviso già pagato
                </span>
              </label>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingTariBill(null)}
                className="min-h-[44px] md:min-h-[38px] px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={tariSaving}
                className="min-h-[44px] md:min-h-[38px] flex-1 md:flex-none px-5 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-400 dark:hover:bg-indigo-300 rounded-xl disabled:opacity-60"
              >
                {tariSaving ? 'Salvataggio...' : 'Salva modifiche'}
              </button>
            </div>
        </SwipeableSheet>
      )}

      {/* ==================== MODAL / BOTTOM SHEET: MODIFICA BOLLETTA ACQUA ==================== */}
      {editingWaterBill && !readOnly && (
        <SwipeableSheet
          asForm
          mobileBreakpoint="md"
          disabled={waterSaving}
          onSubmit={handleSubmitWaterEdit}
          onDismiss={() => setEditingWaterBill(null)}
          backdropClassName="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs md:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full md:max-w-lg max-h-[min(90dvh,100%)] flex flex-col bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-800 rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
          ariaLabel="Modifica bolletta acqua"
        >
            <div className="md:hidden pt-3 pb-1 flex justify-center">
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>

            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Modifica bolletta acqua
              </h3>
              <button
                type="button"
                aria-label="Chiudi"
                onClick={() => setEditingWaterBill(null)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm md:text-xs">
              <label className="sm:col-span-2 space-y-1">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Periodo stimato *
                </span>
                <input
                  type="text"
                  required
                  placeholder="Es. Lug – Nov 2026"
                  value={wPeriod}
                  onChange={(e) => setWPeriod(e.target.value)}
                  className="w-full min-h-[44px] md:min-h-[38px] px-3 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                />
              </label>

              <label className="space-y-1">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Consumo stimato (m³) *
                </span>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.1"
                  placeholder="Es. 12.0"
                  value={wCubicMeters}
                  onChange={(e) => setWCubicMeters(e.target.value)}
                  className="w-full min-h-[44px] md:min-h-[38px] px-3 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </label>

              <label className="space-y-1">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Totale pagato (€) *
                </span>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  placeholder="Es. 50.47"
                  value={wTotalPaid}
                  onChange={(e) => setWTotalPaid(e.target.value)}
                  className="w-full min-h-[44px] md:min-h-[38px] px-3 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </label>

              <label className="space-y-1">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Data emissione
                </span>
                <input
                  type="date"
                  value={wIssueDate}
                  onChange={(e) => setWIssueDate(e.target.value)}
                  className="w-full min-h-[44px] md:min-h-[38px] px-3 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-cyan-500"
                />
              </label>

              <label className="space-y-1">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Anno *
                </span>
                <input
                  type="number"
                  required
                  min="2020"
                  max="2100"
                  value={wYear}
                  onChange={(e) => setWYear(e.target.value)}
                  className="w-full min-h-[44px] md:min-h-[38px] px-3 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </label>

              <label className="sm:col-span-2 space-y-1">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Quota fissa inclusa (€)
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={wFixedCostEur}
                  onChange={(e) => setWFixedCostEur(e.target.value)}
                  className="w-full min-h-[44px] md:min-h-[38px] px-3 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </label>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingWaterBill(null)}
                className="min-h-[44px] md:min-h-[38px] px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={waterSaving}
                className="min-h-[44px] md:min-h-[38px] flex-1 md:flex-none px-5 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-cyan-600 hover:bg-cyan-700 dark:bg-cyan-400 dark:hover:bg-cyan-300 rounded-xl disabled:opacity-60"
              >
                {waterSaving ? 'Salvataggio...' : 'Salva modifiche'}
              </button>
            </div>
        </SwipeableSheet>
      )}

      {shareBillItem && (
        <ShareSheetModal
          item={shareBillItem}
          readOnly={readOnly}
          onClose={() => {
            setShareBillItem(null);
            setDeleteBillFromShare(null);
          }}
          onReplaceAttachment={() => {
            if (!shareBillItem.attachmentKey) return;
            setAttachingFileKey(shareBillItem.attachmentKey);
            attachFileInputRef.current?.click();
          }}
          onDeleteItem={
            deleteBillFromShare && onDeleteElectricityBill
              ? () => onDeleteElectricityBill(deleteBillFromShare)
              : undefined
          }
        />
      )}

      <DocumentPreviewModal
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />

      {importModalKind && (
        <BillImportModal
          defaultKind={importModalKind === 'auto' ? undefined : importModalKind}
          existingElectricityBills={allElectricityRecords.filter(
            (bill) => !isOctopusContractRecord(bill)
          )}
          existingWaterBills={propWaterBills}
          existingTariBills={propTariBills}
          onClose={() => setImportModalKind(null)}
          onSaveElectricityBill={onAddElectricityBill}
          onSaveWaterBill={onAddWaterBill}
          onSaveTariBill={onAddTariBill}
        />
      )}

      {pendingBillDelete && (
        <SwipeableSheet
          mobileBreakpoint="md"
          disabled={deletingBill}
          onDismiss={() => setPendingBillDelete(null)}
          backdropClassName="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm md:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full md:max-w-md bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-700 rounded-t-3xl md:rounded-2xl shadow-2xl p-5 space-y-4 animate-sheet-slide-up"
          ariaLabel={`Eliminare ${pendingBillDelete.label}`}
        >
            <div className="md:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto -mt-1" />
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Eliminare {pendingBillDelete.label}?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Verranno rimossi sia i dati che l&apos;eventuale file allegato dall&apos;archivio (e dalla sezione Documenti).
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={deletingBill}
                onClick={() => setPendingBillDelete(null)}
                className="min-h-[44px] md:min-h-[38px] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl"
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={deletingBill}
                onClick={() => void handleConfirmBillDelete()}
                className="min-h-[44px] md:min-h-[38px] px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-xl disabled:opacity-50"
              >
                {deletingBill ? 'Eliminazione...' : 'Elimina'}
              </button>
            </div>
        </SwipeableSheet>
      )}
      <SectionDragOverlay
        dragState={groupedDragState}
        visibleIds={visibleGroupedKinds}
        sectionMetaMap={groupedDragMetaMap}
        initialIndex={groupedDragInitialIndexRef.current}
        slotPitch={groupedDragSlotPitch}
        getDragSlotRef={getGroupedDragSlotRef}
      />

      <SectionDragOverlay
        dragState={luceDragState}
        visibleIds={visibleLuceSections}
        sectionMetaMap={luceDragMetaMap}
        initialIndex={luceDragInitialIndexRef.current}
        slotPitch={luceDragSlotPitch}
        getDragSlotRef={getLuceDragSlotRef}
      />
    </div>
  );
}
