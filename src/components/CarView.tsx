import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Calendar,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  Fuel,
  Gauge,
  GripVertical,
  HelpCircle,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  Share2,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import {
  CarDocumentSlotType,
  CarEntryType,
  CarInsurancePolicy,
  CarLogEntry,
  CarProfile,
  HomeDocumentRecord,
  HomeReminderRecord,
  ParsedCarStructuredData,
} from '../types/home';
import { auth } from '../firebase';
import { resolveApiUrl } from '../utils/apiBase';
import { extractPdfTextFromBytes } from '../utils/billImporter';
import { renderPdfPagesToJpegDataUrl } from '../utils/pdfItalianExtractor';
import {
  buildCarDocumentRef,
  parseCarDocumentRef,
} from '../utils/carGroceryStore';
import {
  CAR_DOCUMENT_SLOTS,
  INSURANCE_GLOSSARY,
  parseCarDocumentText,
} from '../utils/carInsuranceParser';
import {
  buildDocumentSharePayload,
  downloadShareableItem,
  formatFileSize,
  MAX_CLOUD_FILE_BYTES,
  resolveDocumentDisplayFileName,
  ShareableItemPayload,
} from '../utils/documentVault';
import {
  computeReminderLifecycle,
  formatIsoToItDate,
  REMINDER_CATEGORY_META,
} from '../utils/remindersStore';
import { useReorderableSections } from '../hooks/useReorderableSections';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { DocumentPreviewModal, DocumentPreviewTarget } from './DocumentPreviewModal';
import { DragOverlaySectionMeta, SectionDragOverlay } from './SectionDragOverlay';
import { ShareSheetModal } from './ShareSheetModal';
import { SwipeableSheet } from './SwipeableSheet';

const Panda3DViewerLazy = lazy(() =>
  import('./Panda3DViewer').then((m) => ({ default: m.Panda3DViewer }))
);

interface CarViewProps {
  profile: CarProfile;
  insurancePolicy: CarInsurancePolicy;
  logs: CarLogEntry[];
  carDocuments: HomeDocumentRecord[];
  carReminders?: HomeReminderRecord[];
  batteryReminderCapacity?: { pct: number; date?: string };
  readOnly?: boolean;
  onSignIn?: () => void;
  onOpenReminders?: () => void;
  onOpenDocuments?: () => void;
  onSaveProfile: (profile: Omit<CarProfile, 'id'>) => Promise<void>;
  onSaveInsurancePolicy: (policy: CarInsurancePolicy) => Promise<void>;
  onUploadCarDocument: (
    docItem: Omit<HomeDocumentRecord, 'id'>,
    file: File,
    options?: { extractedText?: string; carData?: ParsedCarStructuredData }
  ) => Promise<void>;
  onDeleteCarDocument: (docId: string) => Promise<void>;
  onAddLog: (entry: Omit<CarLogEntry, 'id'>) => Promise<void>;
  onUpdateLog: (id: string, entry: Omit<CarLogEntry, 'id'>) => Promise<void>;
  onDeleteLog: (id: string) => Promise<void>;
}

type CarTabId = 'panoramica' | 'interventi' | 'documenti' | 'polizza' | 'tecnica' | 'tutto';
type TechGroupId = 'gpl' | 'manutenzione' | 'gomme';

const ENTRY_TYPE_META: Record<
  CarEntryType,
  { label: string; shortLabel: string; accentClass: string; icon: typeof Wrench }
> = {
  manutenzione: {
    label: 'Tagliando / Manutenzione',
    shortLabel: 'Tagliandi',
    accentClass: 'text-sky-700 dark:text-sky-300',
    icon: Wrench,
  },
  scadenza: {
    label: 'Bollo / Assicurazione / Revisione',
    shortLabel: 'Scadenze',
    accentClass: 'text-amber-700 dark:text-amber-300',
    icon: Calendar,
  },
  gomme: {
    label: 'Pneumatici',
    shortLabel: 'Pneumatici',
    accentClass: 'text-violet-700 dark:text-violet-300',
    icon: Gauge,
  },
  rifornimento: {
    label: 'Rifornimento',
    shortLabel: 'Rifornimenti',
    accentClass: 'text-emerald-700 dark:text-emerald-300',
    icon: Fuel,
  },
  spesa_auto: {
    label: 'Altra spesa / Accessori',
    shortLabel: 'Altro',
    accentClass: 'text-slate-700 dark:text-slate-300',
    icon: Car,
  },
};

function parseItDate(raw?: string): Date | null {
  if (!raw) return null;
  const m = raw.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 23, 59, 59);
  return Number.isNaN(d.getTime()) ? null : d;
}

function getDaysRemaining(raw?: string): number | null {
  const dt = parseItDate(raw);
  if (!dt) return null;
  return Math.ceil((dt.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function formatEur(val: number): string {
  return `${val.toFixed(2).replace('.', ',')} €`;
}

function getInitialCarTab(): CarTabId {
  if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
    return 'tutto';
  }
  return 'panoramica';
}

export function CarView({
  profile,
  insurancePolicy,
  logs,
  carDocuments,
  carReminders = [],
  batteryReminderCapacity,
  readOnly = false,
  onSignIn,
  onOpenReminders,
  onOpenDocuments,
  onSaveProfile,
  onSaveInsurancePolicy,
  onUploadCarDocument,
  onDeleteCarDocument,
  onAddLog,
  onUpdateLog,
  onDeleteLog,
}: CarViewProps) {
  const [activeTab, setActiveTab] = useState<CarTabId>(getInitialCarTab);
  const [openTechGroups, setOpenTechGroups] = useState<Record<TechGroupId, boolean>>({
    gpl: true,
    manutenzione: false,
    gomme: false,
  });

  const [editingProfile, setEditingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const [brand, setBrand] = useState(profile.brand);
  const [model, setModel] = useState(profile.model);
  const [plate, setPlate] = useState(profile.plate);
  const [year, setYear] = useState(profile.year || '');
  const [fuelType, setFuelType] = useState(profile.fuelType || 'Ibrido (Benzina / GPL)');
  const [engine, setEngine] = useState(profile.engine || '');
  const [vin, setVin] = useState(profile.vin || '');
  const [tireSize, setTireSize] = useState(profile.tireSize || '');
  const [currentKm, setCurrentKm] = useState(
    profile.currentKm !== undefined ? String(profile.currentKm) : ''
  );
  const [insuranceCompany, setInsuranceCompany] = useState(profile.insuranceCompany || '');
  const [insuranceExpiry, setInsuranceExpiry] = useState(profile.insuranceExpiry || '');
  const [bolloExpiry, setBolloExpiry] = useState(profile.bolloExpiry || '');
  const [revisioneExpiry, setRevisioneExpiry] = useState(profile.revisioneExpiry || '');
  const [profileNotes, setProfileNotes] = useState(profile.notes || '');

  // Extended technical & maintenance fields
  const [lpgTankLiters, setLpgTankLiters] = useState(
    profile.lpgTankLiters !== undefined ? String(profile.lpgTankLiters) : '31.84'
  );
  const [petrolTankLiters, setPetrolTankLiters] = useState(
    profile.petrolTankLiters !== undefined ? String(profile.petrolTankLiters) : ''
  );
  const [lpgSystemBrand, setLpgSystemBrand] = useState(profile.lpgSystemBrand || '');
  const [lpgTankExpiry, setLpgTankExpiry] = useState(profile.lpgTankExpiry || '');
  const [euroClass, setEuroClass] = useState(profile.euroClass || '');
  const [oilSpec, setOilSpec] = useState(profile.oilSpec || '');
  const [oilCapacityLiters, setOilCapacityLiters] = useState(
    profile.oilCapacityLiters !== undefined ? String(profile.oilCapacityLiters) : ''
  );
  const [lastOilChangeDate, setLastOilChangeDate] = useState(profile.lastOilChangeDate || '');
  const [lastOilChangeKm, setLastOilChangeKm] = useState(
    profile.lastOilChangeKm !== undefined ? String(profile.lastOilChangeKm) : ''
  );
  const [oilIntervalKm, setOilIntervalKm] = useState(
    profile.oilIntervalKm !== undefined ? String(profile.oilIntervalKm) : '15000'
  );
  const [oilIntervalMonths, setOilIntervalMonths] = useState(
    profile.oilIntervalMonths !== undefined ? String(profile.oilIntervalMonths) : '12'
  );
  const [batterySpec, setBatterySpec] = useState(profile.batterySpec || '');
  const [batteryInstalledDate, setBatteryInstalledDate] = useState(
    profile.batteryInstalledDate || ''
  );
  const [batteryIntervalMonths, setBatteryIntervalMonths] = useState(
    profile.batteryIntervalMonths !== undefined ? String(profile.batteryIntervalMonths) : '54'
  );
  const [batteryCapacityPct, setBatteryCapacityPct] = useState(
    profile.batteryCapacityPct !== undefined ? String(profile.batteryCapacityPct) : ''
  );
  const [batteryCapacityDate, setBatteryCapacityDate] = useState(profile.batteryCapacityDate || '');
  const [timingBeltDate, setTimingBeltDate] = useState(profile.timingBeltDate || '');
  const [timingBeltKm, setTimingBeltKm] = useState(
    profile.timingBeltKm !== undefined ? String(profile.timingBeltKm) : ''
  );
  const [sparkPlugsDate, setSparkPlugsDate] = useState(profile.sparkPlugsDate || '');
  const [sparkPlugsKm, setSparkPlugsKm] = useState(
    profile.sparkPlugsKm !== undefined ? String(profile.sparkPlugsKm) : ''
  );
  const [brakeFluidDate, setBrakeFluidDate] = useState(profile.brakeFluidDate || '');
  const [coolantDate, setCoolantDate] = useState(profile.coolantDate || '');
  const [tirePressure, setTirePressure] = useState(profile.tirePressure || '');
  const [paintCode, setPaintCode] = useState(profile.paintCode || '');
  const [radioCode, setRadioCode] = useState(profile.radioCode || '');
  const [spareKeyNote, setSpareKeyNote] = useState(profile.spareKeyNote || '');

  // Insurance Policy editor & UX toggles
  const [editingPolicy, setEditingPolicy] = useState(false);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [policyDraft, setPolicyDraft] = useState<CarInsurancePolicy>(insurancePolicy);
  const [expandedCoverageIds, setExpandedCoverageIds] = useState<Set<string>>(
    () => new Set(['rca', 'infortuni_conducente'])
  );
  const [showGlossary, setShowGlossary] = useState(false);
  const [policyDetailTab, setPolicyDetailTab] = useState<'veicolo' | 'assicurazione' | 'soggetti'>(
    'veicolo'
  );

  // Document upload & auto-fill
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingSlotUpload, setPendingSlotUpload] =
    useState<CarDocumentSlotType>('polizza_contratto');
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [docNotice, setDocNotice] = useState<{
    tone: 'ok' | 'info' | 'err';
    title: string;
    details?: string[];
  } | null>(null);
  const [downloadingDocId, setDownloadingDocId] = useState<string | null>(null);
  const [shareDocItem, setShareDocItem] = useState<ShareableItemPayload | null>(null);
  const [previewDocTarget, setPreviewDocTarget] = useState<DocumentPreviewTarget | null>(null);
  const [mobileDocActionTarget, setMobileDocActionTarget] = useState<{
    doc: HomeDocumentRecord;
    slotType?: CarDocumentSlotType;
  } | null>(null);
  const [pendingDeleteDoc, setPendingDeleteDoc] = useState<HomeDocumentRecord | null>(null);
  const [deletingDoc, setDeletingDoc] = useState(false);

  // Log form
  const [showLogForm, setShowLogForm] = useState(false);
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [savingLog, setSavingLog] = useState(false);
  const [filterType, setFilterType] = useState<'all' | CarEntryType>('all');
  const [pendingDelete, setPendingDelete] = useState<CarLogEntry | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [lType, setLType] = useState<CarEntryType>('manutenzione');
  const [lTitle, setLTitle] = useState('');
  const [lDate, setLDate] = useState(new Date().toLocaleDateString('it-IT'));
  const [lDueDate, setLDueDate] = useState('');
  const [lKm, setLKm] = useState('');
  const [lCost, setLCost] = useState('');
  const [lWorkshop, setLWorkshop] = useState('');
  const [lNotes, setLNotes] = useState('');

  function openEditProfile() {
    setBrand(profile.brand);
    setModel(profile.model);
    setPlate(profile.plate);
    setYear(profile.year || '');
    setFuelType(profile.fuelType || 'Ibrido (Benzina / GPL)');
    setEngine(profile.engine || '');
    setVin(profile.vin || '');
    setTireSize(profile.tireSize || '');
    setCurrentKm(profile.currentKm !== undefined ? String(profile.currentKm) : '150000');
    setInsuranceCompany(profile.insuranceCompany || insurancePolicy.company || '');
    setInsuranceExpiry(profile.insuranceExpiry || insurancePolicy.endDate || '');
    setBolloExpiry(profile.bolloExpiry || '');
    setRevisioneExpiry(profile.revisioneExpiry || '');
    setProfileNotes(profile.notes || '');
    setLpgTankLiters(
      profile.lpgTankLiters !== undefined ? String(profile.lpgTankLiters) : '31.84'
    );
    setPetrolTankLiters(
      profile.petrolTankLiters !== undefined ? String(profile.petrolTankLiters) : ''
    );
    setLpgSystemBrand(profile.lpgSystemBrand || '');
    setLpgTankExpiry(profile.lpgTankExpiry || '');
    setEuroClass(profile.euroClass || '');
    setOilSpec(profile.oilSpec || '');
    setOilCapacityLiters(
      profile.oilCapacityLiters !== undefined ? String(profile.oilCapacityLiters) : ''
    );
    setLastOilChangeDate(profile.lastOilChangeDate || '');
    setLastOilChangeKm(
      profile.lastOilChangeKm !== undefined ? String(profile.lastOilChangeKm) : ''
    );
    setOilIntervalKm(
      profile.oilIntervalKm !== undefined ? String(profile.oilIntervalKm) : '15000'
    );
    setOilIntervalMonths(
      profile.oilIntervalMonths !== undefined ? String(profile.oilIntervalMonths) : '12'
    );
    setBatterySpec(profile.batterySpec || '');
    setBatteryInstalledDate(profile.batteryInstalledDate || '');
    setBatteryIntervalMonths(
      profile.batteryIntervalMonths !== undefined ? String(profile.batteryIntervalMonths) : '54'
    );
    setBatteryCapacityPct(
      profile.batteryCapacityPct !== undefined
        ? String(profile.batteryCapacityPct)
        : batteryReminderCapacity?.pct !== undefined
          ? String(batteryReminderCapacity.pct)
          : ''
    );
    setBatteryCapacityDate(
      profile.batteryCapacityDate || batteryReminderCapacity?.date || ''
    );
    setTimingBeltDate(profile.timingBeltDate || '');
    setTimingBeltKm(profile.timingBeltKm !== undefined ? String(profile.timingBeltKm) : '');
    setSparkPlugsDate(profile.sparkPlugsDate || '');
    setSparkPlugsKm(profile.sparkPlugsKm !== undefined ? String(profile.sparkPlugsKm) : '');
    setBrakeFluidDate(profile.brakeFluidDate || '');
    setCoolantDate(profile.coolantDate || '');
    setTirePressure(profile.tirePressure || '');
    setPaintCode(profile.paintCode || '');
    setRadioCode(profile.radioCode || '');
    setSpareKeyNote(profile.spareKeyNote || '');
    setEditingProfile(true);
  }

  function openEditPolicy() {
    setPolicyDraft(JSON.parse(JSON.stringify(insurancePolicy)) as CarInsurancePolicy);
    setEditingPolicy(true);
  }

  function parseOptionalDecimal(raw: string): number | undefined {
    const clean = raw.trim().replace(',', '.');
    if (!clean) return undefined;
    const n = Number(clean);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : undefined;
  }

  function parseOptionalInt(raw: string): number | undefined {
    const clean = raw.trim().replace(/[^\d]/g, '');
    if (!clean) return undefined;
    const n = Number(clean);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  }

  async function handleSubmitProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const kmVal = parseOptionalInt(currentKm);
      await onSaveProfile({
        brand: brand.trim() || 'Fiat',
        model: model.trim() || 'Panda 2ª serie - Panda 1.2 Dynamic Mamy',
        plate: plate.trim().toUpperCase() || 'EA218ES',
        year: year.trim() || undefined,
        fuelType: fuelType.trim() || undefined,
        engine: engine.trim() || undefined,
        vin: vin.trim().toUpperCase() || undefined,
        tireSize: tireSize.trim() || undefined,
        currentKm: kmVal,
        insuranceCompany: insuranceCompany.trim() || undefined,
        insuranceExpiry: insuranceExpiry.trim() || undefined,
        bolloExpiry: bolloExpiry.trim() || undefined,
        revisioneExpiry: revisioneExpiry.trim() || undefined,
        notes: profileNotes.trim() || undefined,
        lpgTankLiters: parseOptionalDecimal(lpgTankLiters),
        petrolTankLiters: parseOptionalDecimal(petrolTankLiters),
        lpgSystemBrand: lpgSystemBrand.trim() || undefined,
        lpgTankExpiry: lpgTankExpiry.trim() || undefined,
        euroClass: euroClass.trim() || undefined,
        oilSpec: oilSpec.trim() || undefined,
        oilCapacityLiters: parseOptionalDecimal(oilCapacityLiters),
        lastOilChangeDate: lastOilChangeDate.trim() || undefined,
        lastOilChangeKm: parseOptionalInt(lastOilChangeKm),
        oilIntervalKm: parseOptionalInt(oilIntervalKm),
        oilIntervalMonths: parseOptionalInt(oilIntervalMonths),
        batterySpec: batterySpec.trim() || undefined,
        batteryInstalledDate: batteryInstalledDate.trim() || undefined,
        batteryIntervalMonths: parseOptionalInt(batteryIntervalMonths),
        batteryCapacityPct: (() => {
          const cap = parseOptionalDecimal(batteryCapacityPct);
          return cap !== undefined ? Math.min(100, Math.max(0, cap)) : undefined;
        })(),
        batteryCapacityDate: batteryCapacityDate.trim() || undefined,
        timingBeltDate: timingBeltDate.trim() || undefined,
        timingBeltKm: parseOptionalInt(timingBeltKm),
        sparkPlugsDate: sparkPlugsDate.trim() || undefined,
        sparkPlugsKm: parseOptionalInt(sparkPlugsKm),
        brakeFluidDate: brakeFluidDate.trim() || undefined,
        coolantDate: coolantDate.trim() || undefined,
        tirePressure: tirePressure.trim() || undefined,
        paintCode: paintCode.trim() || undefined,
        radioCode: radioCode.trim() || undefined,
        spareKeyNote: spareKeyNote.trim() || undefined,
      });
      setEditingProfile(false);
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSubmitPolicy(e: React.FormEvent) {
    e.preventDefault();
    setSavingPolicy(true);
    try {
      const sumCoverages = policyDraft.coverages
        .filter((c) => c.active)
        .reduce((acc, c) => acc + (Number(c.premiumEur) || 0), 0);
      const nextPolicy: CarInsurancePolicy = {
        ...policyDraft,
        totalPremiumEur:
          policyDraft.totalPremiumEur > 0
            ? Math.round(policyDraft.totalPremiumEur * 100) / 100
            : Math.round(sumCoverages * 100) / 100,
        lastDocUpdatedAt: new Date().toLocaleDateString('it-IT'),
      };
      await onSaveInsurancePolicy(nextPolicy);
      await onSaveProfile({
        ...profile,
        insuranceCompany: nextPolicy.company || profile.insuranceCompany,
        insuranceExpiry: nextPolicy.endDate || profile.insuranceExpiry,
        model: nextPolicy.vehicleFullName || profile.model,
      });
      setEditingPolicy(false);
      setDocNotice({
        tone: 'ok',
        title: `Polizza ${nextPolicy.company} aggiornata e salvata.`,
      });
    } finally {
      setSavingPolicy(false);
    }
  }

  function triggerUploadForSlot(slotType: CarDocumentSlotType) {
    setPendingSlotUpload(slotType);
    uploadInputRef.current?.click();
  }

  async function handleCarDocumentUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || readOnly) return;

    if (file.size > MAX_CLOUD_FILE_BYTES) {
      setDocNotice({
        tone: 'err',
        title: `Il file "${file.name}" supera il limite di ${Math.floor(MAX_CLOUD_FILE_BYTES / 1_000_000)} MB.`,
      });
      return;
    }

    setUploadingDoc(true);
    setDocNotice(null);
    try {
      let extractedText = '';
      let imageBase64 = '';
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      if (isPdf) {
        try {
          const bytes = new Uint8Array(await file.arrayBuffer());
          extractedText = (await extractPdfTextFromBytes(bytes, 10)).trim();
          if (extractedText.length < 60) {
            imageBase64 = (await renderPdfPagesToJpegDataUrl(bytes, 2)) || '';
          }
        } catch {
          extractedText = '';
        }
      } else if (file.type.startsWith('image/')) {
        try {
          imageBase64 = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
            reader.onerror = () => resolve('');
            reader.readAsDataURL(file);
          });
        } catch {
          imageBase64 = '';
        }
      } else if (file.type.startsWith('text/')) {
        extractedText = await file.text();
      }

      const initialParsed = parseCarDocumentText(extractedText, file.name, pendingSlotUpload);
      let aiCarData: ParsedCarStructuredData | undefined;
      if (imageBase64 || initialParsed.extractedSummary.length < 2) {
        const classifyApiUrl = resolveApiUrl('/api/documents/classify');
        if (classifyApiUrl) {
          try {
            const idToken = await auth.currentUser?.getIdToken().catch(() => null);
            const clsResp = await fetch(classifyApiUrl, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
              },
              body: JSON.stringify({
                fileName: file.name,
                mimeType: file.type || (isPdf ? 'application/pdf' : 'image/jpeg'),
                textContent: extractedText.slice(0, 18_000),
                imageBase64: imageBase64 || undefined,
              }),
            });
            if (clsResp.ok) {
              const clsJson = (await clsResp.json()) as { carData?: ParsedCarStructuredData };
              if (clsJson?.carData) aiCarData = clsJson.carData;
            }
          } catch {
            // Fallback seamlessly to local parser
          }
        }
      }

      const parsed = parseCarDocumentText(extractedText, file.name, pendingSlotUpload, aiCarData);
      const safeProfilePatch: Partial<CarProfile> = { ...parsed.profilePatch };
      if (profile.plate && safeProfilePatch.plate && safeProfilePatch.plate !== profile.plate.toUpperCase()) {
        delete safeProfilePatch.plate;
      }
      if (
        typeof safeProfilePatch.currentKm === 'number' &&
        typeof profile.currentKm === 'number' &&
        safeProfilePatch.currentKm <= profile.currentKm
      ) {
        delete safeProfilePatch.currentKm;
      }

      const hasPolicyUpdates = Object.keys(parsed.policyPatch).length > 0;
      const hasProfileUpdates = Object.keys(safeProfilePatch).length > 0;

      if (hasPolicyUpdates) {
        const mergedCoverages = [...insurancePolicy.coverages];
        if (parsed.policyPatch.coverages?.length) {
          for (const incomingCov of parsed.policyPatch.coverages) {
            const idx = mergedCoverages.findIndex((c) => c.id === incomingCov.id);
            if (idx >= 0) {
              mergedCoverages[idx] = { ...mergedCoverages[idx], ...incomingCov };
            } else {
              mergedCoverages.push(incomingCov);
            }
          }
        }
        await onSaveInsurancePolicy({
          ...insurancePolicy,
          ...parsed.policyPatch,
          coverages: mergedCoverages,
          lastDocUpdatedAt: new Date().toLocaleDateString('it-IT'),
        });
      }

      if (hasProfileUpdates) {
        await onSaveProfile({
          ...profile,
          ...safeProfilePatch,
        });
      }

      const isInsuranceSlot =
        parsed.detectedSlotType === 'certificato_assicurazione' ||
        parsed.detectedSlotType === 'polizza_contratto' ||
        parsed.detectedSlotType === 'attestato_rischio' ||
        parsed.detectedSlotType === 'carta_verde' ||
        parsed.detectedSlotType === 'quietanza';

      const docPayload: Omit<HomeDocumentRecord, 'id'> = {
        title: parsed.documentTitle,
        category: isInsuranceSlot ? 'Assicurazioni' : 'Auto & Veicoli',
        provider: parsed.provider || insurancePolicy.company || 'Auto / Veicolo',
        referenceCode: buildCarDocumentRef(parsed.detectedSlotType, profile.plate),
        issueDate: parsed.issueDate || new Date().toLocaleDateString('it-IT'),
        expiryDate: parsed.expiryDate || (isInsuranceSlot ? insurancePolicy.endDate : undefined),
        fileName: file.name,
        fileMime: file.type || 'application/pdf',
        fileSize: file.size,
        pinned:
          parsed.detectedSlotType === 'certificato_assicurazione' ||
          parsed.detectedSlotType === 'libretto_circolazione',
        notes: parsed.referenceCode
          ? `Polizza ${parsed.referenceCode} · Targa ${profile.plate}`
          : `Documento auto targa ${profile.plate}`,
      };

      await onUploadCarDocument(docPayload, file, {
        extractedText: extractedText || undefined,
        carData: parsed.carData,
      });

      setDocNotice({
        tone: 'ok',
        title:
          parsed.extractedSummary.length > 0
            ? `"${file.name}" archiviato e schede aggiornate automaticamente.`
            : `"${file.name}" archiviato nello spazio documenti (${profile.plate}).`,
        details: [
          ...(parsed.extractedSummary.length > 0
            ? parsed.extractedSummary
            : [
                'File salvato nel vault sicuro (accessibile anche nella sezione Documenti).',
              ]),
          'Sincronizzato automaticamente con Macchina, Documenti e Promemoria.',
        ],
      });
    } catch (err) {
      setDocNotice({
        tone: 'err',
        title: err instanceof Error ? err.message : 'Errore durante il caricamento del documento.',
      });
    } finally {
      setUploadingDoc(false);
    }
  }

  async function handleDownloadDoc(docItem: HomeDocumentRecord) {
    setDownloadingDocId(docItem.id);
    try {
      const payload = buildDocumentSharePayload(docItem);
      await downloadShareableItem(readOnly ? { ...payload, attachmentKey: undefined } : payload);
    } finally {
      setDownloadingDocId(null);
    }
  }

  function canPreviewCarDoc(docItem: HomeDocumentRecord): boolean {
    return Boolean(
      (!readOnly && (docItem.attachmentKey || docItem.fileName)) || docItem.cloudUrl
    );
  }

  function isPdfCarDoc(docItem: HomeDocumentRecord): boolean {
    return (
      docItem.fileMime === 'application/pdf' ||
      /\.pdf$/i.test(docItem.fileName || docItem.title || '')
    );
  }

  function openCarDocPreview(docItem: HomeDocumentRecord) {
    const sharePayload = buildDocumentSharePayload(docItem);
    setPreviewDocTarget({
      title: resolveDocumentDisplayFileName(docItem.title, docItem.fileName, 'Documento auto'),
      subtitle: `${docItem.provider || 'Auto'} · ${docItem.category || profile.plate}`,
      attachmentKey: readOnly ? undefined : docItem.attachmentKey,
      cloudUrl: docItem.cloudUrl,
      fileName: resolveDocumentDisplayFileName(docItem.fileName, docItem.title, 'Documento auto'),
      mimeType: docItem.fileMime,
      sharePayload,
      readOnly,
    });
  }

  async function confirmDeleteDoc() {
    if (!pendingDeleteDoc) return;
    setDeletingDoc(true);
    try {
      await onDeleteCarDocument(pendingDeleteDoc.id);
      setPendingDeleteDoc(null);
    } finally {
      setDeletingDoc(false);
    }
  }

  function resetLogForm() {
    setEditingLogId(null);
    setLType('manutenzione');
    setLTitle('');
    setLDate(new Date().toLocaleDateString('it-IT'));
    setLDueDate('');
    setLKm(profile.currentKm !== undefined ? String(profile.currentKm) : '');
    setLCost('');
    setLWorkshop('');
    setLNotes('');
  }

  function openEditLog(item: CarLogEntry) {
    setEditingLogId(item.id);
    setLType(item.entryType);
    setLTitle(item.title);
    setLDate(item.date);
    setLDueDate(item.dueDate || '');
    setLKm(item.km !== undefined ? String(item.km) : '');
    setLCost(item.costEur !== undefined ? String(item.costEur) : '');
    setLWorkshop(item.workshop || '');
    setLNotes(item.notes || '');
    setShowLogForm(true);
  }

  async function handleSubmitLog(e: React.FormEvent) {
    e.preventDefault();
    if (!lTitle.trim()) return;
    setSavingLog(true);
    try {
      const kmVal = lKm.trim() ? Number(lKm.replace(/[^\d]/g, '')) : undefined;
      const costVal = lCost.trim() ? Number(lCost.replace(',', '.')) : undefined;
      const payload: Omit<CarLogEntry, 'id'> = {
        entryType: lType,
        title: lTitle.trim(),
        date: lDate.trim() || new Date().toLocaleDateString('it-IT'),
        dueDate: lDueDate.trim() || undefined,
        km: kmVal !== undefined && Number.isFinite(kmVal) ? kmVal : undefined,
        costEur: costVal !== undefined && Number.isFinite(costVal) ? costVal : undefined,
        workshop: lWorkshop.trim() || undefined,
        notes: lNotes.trim() || undefined,
      };
      if (editingLogId) {
        await onUpdateLog(editingLogId, payload);
      } else {
        await onAddLog(payload);
      }
      setShowLogForm(false);
      resetLogForm();
    } finally {
      setSavingLog(false);
    }
  }

  async function confirmDeleteLog() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await onDeleteLog(pendingDelete.id);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  function toggleCoverageInfo(id: string) {
    setExpandedCoverageIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const sortedLogs = useMemo(() => {
    return [...logs]
      .filter((l) => filterType === 'all' || l.entryType === filterType)
      .sort((a, b) => {
        const da = parseItDate(a.date)?.getTime() || 0;
        const db = parseItDate(b.date)?.getTime() || 0;
        return db - da;
      });
  }, [logs, filterType]);

  const allLogsNewestFirst = useMemo(() => {
    return [...logs].sort((a, b) => {
      const da = parseItDate(a.date)?.getTime() || 0;
      const db = parseItDate(b.date)?.getTime() || 0;
      return db - da;
    });
  }, [logs]);

  const totals = useMemo(() => {
    const totalCost = logs.reduce((s, l) => s + (l.costEur || 0), 0);
    const maxLogKm = logs.reduce((max, l) => Math.max(max, l.km || 0), 0);
    const displayKm = Math.max(profile.currentKm || 0, maxLogKm);
    return { totalCost, displayKm };
  }, [logs, profile.currentKm]);

  const formattedPlate = useMemo(() => {
    const clean = (profile.plate || 'EA218ES').replace(/\s+/g, '').toUpperCase();
    return clean.length === 7
      ? `${clean.slice(0, 2)} ${clean.slice(2, 5)} ${clean.slice(5)}`
      : clean;
  }, [profile.plate]);

  const docSlotStats = useMemo(() => {
    const covered = CAR_DOCUMENT_SLOTS.filter((slot) =>
      carDocuments.some((d) => parseCarDocumentRef(d.referenceCode)?.slotType === slot.slotType)
    ).length;
    return { covered, total: CAR_DOCUMENT_SLOTS.length };
  }, [carDocuments]);

  const effectiveInsuranceExpiry = profile.insuranceExpiry || insurancePolicy.endDate;
  const effectiveCompany = profile.insuranceCompany || insurancePolicy.company;

  const deadlines = [
    {
      label: 'Assicurazione',
      value: effectiveInsuranceExpiry,
      sub: effectiveCompany || 'ConTe.it',
    },
    {
      label: 'Bollo Auto',
      value: profile.bolloExpiry,
      sub: 'Tassa annuale',
    },
    {
      label: 'Revisione',
      value: profile.revisioneExpiry,
      sub: 'Controllo biennale',
    },
  ];

  const todayIso = useMemo(() => {
    const dt = new Date();
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
      dt.getDate()
    ).padStart(2, '0')}`;
  }, []);

  const enrichedCarReminders = useMemo(() => {
    return carReminders
      .filter((r) => !r.completed)
      .map((reminder) => ({
        reminder,
        lifecycle: computeReminderLifecycle(reminder, todayIso, totals.displayKm),
      }))
      .sort((a, b) => a.lifecycle.remainingDays - b.lifecycle.remainingDays);
  }, [carReminders, todayIso, totals.displayKm]);

  const otherCarDocuments = useMemo(() => {
    const slotTypes = new Set(CAR_DOCUMENT_SLOTS.map((s) => s.slotType));
    return carDocuments.filter((d) => {
      const ref = parseCarDocumentRef(d.referenceCode);
      return !ref || !slotTypes.has(ref.slotType);
    });
  }, [carDocuments]);

  const activeCoverages = insurancePolicy.coverages.filter((c) => c.active);
  const effectiveBatteryPct = profile.batteryCapacityPct ?? batteryReminderCapacity?.pct;
  const effectiveBatteryDate = profile.batteryCapacityDate || batteryReminderCapacity?.date;

  const showTechSection = activeTab === 'tecnica' || activeTab === 'tutto';
  const showPolicySection = activeTab === 'polizza' || activeTab === 'tutto';
  const showDocsSection = activeTab === 'documenti' || activeTab === 'tutto';
  const showLogsSection = activeTab === 'interventi' || activeTab === 'tutto';

  const renderKeyValRows = (rows: Array<[string, string]>) => (
    <dl className="divide-y divide-slate-200/70 dark:divide-slate-800/70 text-[13px] sm:text-xs">
      {rows.map(([label, val]) => {
        const isPlaceholder = val.startsWith('Da ');
        return (
          <div
            key={label}
            className="py-2 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-3"
          >
            <dt className="text-slate-500 dark:text-slate-400 text-[11px] sm:text-xs sm:shrink-0">
              {label}
            </dt>
            <dd
              className={`sm:text-right tabular-nums break-words ${
                isPlaceholder
                  ? 'text-slate-400 dark:text-slate-500 italic text-xs'
                  : 'text-slate-900 dark:text-slate-100 font-medium'
              }`}
            >
              {val}
            </dd>
          </div>
        );
      })}
    </dl>
  );

  const gplRows: Array<[string, string]> = [
    ['Alimentazione', profile.fuelType || 'Ibrido (Benzina / GPL)'],
    [
      'Chilometraggio attuale',
      totals.displayKm > 0 ? `~${totals.displayKm.toLocaleString('it-IT')} km` : '150.000 km',
    ],
    [
      'Serbatoio GPL',
      profile.lpgTankLiters !== undefined
        ? `${profile.lpgTankLiters.toFixed(2).replace('.', ',')} L`
        : '31,84 L',
    ],
    [
      'Serbatoio Benzina',
      profile.petrolTankLiters !== undefined
        ? `${profile.petrolTankLiters} L`
        : 'Da verificare (es. 35 L)',
    ],
    ['Impianto GPL', profile.lpgSystemBrand || 'Da controllare su libretto'],
    ['Scadenza bombola GPL', profile.lpgTankExpiry || 'Da verificare (10 anni)'],
    ['Classe ambientale', profile.euroClass || 'Da verificare (punto V.9)'],
    ['Motorizzazione', profile.engine || '1.2'],
  ];

  const maintenanceRows: Array<[string, string]> = [
    [
      'Olio motore',
      profile.oilSpec
        ? `${profile.oilSpec}${profile.oilCapacityLiters ? ` (${profile.oilCapacityLiters} L)` : ''}`
        : 'Da verificare (es. 5W-40)',
    ],
    [
      'Ultimo cambio olio',
      profile.lastOilChangeDate || profile.lastOilChangeKm
        ? `${profile.lastOilChangeDate || 'Data n/d'}${
            profile.lastOilChangeKm
              ? ` · ${profile.lastOilChangeKm.toLocaleString('it-IT')} km`
              : ''
          }`
        : 'Da annotare (data e km)',
    ],
    [
      'Intervallo cambio olio',
      `${(profile.oilIntervalKm || 15000).toLocaleString('it-IT')} km o ${
        profile.oilIntervalMonths || 12
      } mesi`,
    ],
    [
      'Batteria (Ah / Spunto)',
      profile.batterySpec || 'Da verificare nel cofano (es. 12V 50Ah)',
    ],
    [
      'Data cambio batteria',
      profile.batteryInstalledDate
        ? `${profile.batteryInstalledDate} (durata ~${profile.batteryIntervalMonths || 54} mesi)`
        : 'Da annotare',
    ],
    [
      'Capacità batteria (%)',
      effectiveBatteryPct !== undefined
        ? `${effectiveBatteryPct}%${effectiveBatteryDate ? ` (${effectiveBatteryDate})` : ''}`
        : 'Da annotare dopo test',
    ],
    [
      'Cinghia distribuzione',
      profile.timingBeltDate || profile.timingBeltKm
        ? `${profile.timingBeltDate || 'Data n/d'}${
            profile.timingBeltKm ? ` · ${profile.timingBeltKm.toLocaleString('it-IT')} km` : ''
          }`
        : 'Da verificare (~100-120k km)',
    ],
    [
      'Candele (GPL)',
      profile.sparkPlugsDate || profile.sparkPlugsKm
        ? `${profile.sparkPlugsDate || 'Data n/d'}${
            profile.sparkPlugsKm ? ` · ${profile.sparkPlugsKm.toLocaleString('it-IT')} km` : ''
          }`
        : 'Da annotare (ogni ~30k km)',
    ],
    [
      'Liquidi freni / radiatore',
      profile.brakeFluidDate || profile.coolantDate
        ? `Freni: ${profile.brakeFluidDate || '—'} · Rad.: ${profile.coolantDate || '—'}`
        : 'Da annotare',
    ],
  ];

  const codesRows: Array<[string, string]> = [
    ['Misura pneumatici', profile.tireSize || 'Da leggere su spalla / libretto'],
    ['Pressione (bar)', profile.tirePressure || 'Da leggere su montante portiera'],
    ['Numero telaio (VIN)', profile.vin || 'Da copiare da libretto'],
    ['Codice vernice', profile.paintCode || 'Da leggere su targhetta cofano'],
    ['Codice autoradio', profile.radioCode || 'Da annotare'],
    ['Seconda chiave / Card', profile.spareKeyNote || 'Da annotare'],
    ['Scadenza Bollo', profile.bolloExpiry || 'Da inserire'],
    ['Scadenza Revisione', profile.revisioneExpiry || 'Da inserire'],
  ];

  const tabs: Array<{ id: CarTabId; label: string }> = [
    { id: 'panoramica', label: 'Panoramica' },
    { id: 'interventi', label: `Interventi (${logs.length})` },
    { id: 'documenti', label: `Documenti (${carDocuments.length})` },
    { id: 'polizza', label: 'Polizza' },
    { id: 'tecnica', label: 'Tecnica & GPL' },
    { id: 'tutto', label: 'Vedi tutto' },
  ];

  type CarPanoramicaSectionId =
    | 'model3d'
    | 'quick_cards'
    | 'quick_upload'
    | 'latest_logs'
    | 'car_reminders';
  type CarTuttoSectionId = 'model3d' | 'tecnica' | 'polizza' | 'documenti' | 'interventi';

  const DEFAULT_PANORAMICA_ORDER = useMemo<readonly CarPanoramicaSectionId[]>(
    () => ['model3d', 'quick_cards', 'quick_upload', 'latest_logs', 'car_reminders'],
    []
  );
  const DEFAULT_TUTTO_ORDER = useMemo<readonly CarTuttoSectionId[]>(
    () => ['model3d', 'tecnica', 'polizza', 'documenti', 'interventi'],
    []
  );

  const {
    sectionOrder: panoramicaOrder,
    dragState: panoramicaDragState,
    dragInitialIndexRef: panoramicaDragInitialIndexRef,
    dragSlotPitch: panoramicaDragSlotPitch,
    setVisibleIds: setPanoramicaVisibleIds,
    getSectionRef: getPanoramicaSectionRef,
    getDragSlotRef: getPanoramicaDragSlotRef,
    getHeaderHoldProps: getPanoramicaHeaderHoldProps,
  } = useReorderableSections<CarPanoramicaSectionId>(
    'myhome_car_panoramica_order_v1',
    DEFAULT_PANORAMICA_ORDER
  );

  const {
    sectionOrder: tuttoOrder,
    dragState: tuttoDragState,
    dragInitialIndexRef: tuttoDragInitialIndexRef,
    dragSlotPitch: tuttoDragSlotPitch,
    setVisibleIds: setTuttoVisibleIds,
    getSectionRef: getTuttoSectionRef,
    getDragSlotRef: getTuttoDragSlotRef,
    getHeaderHoldProps: getTuttoHeaderHoldProps,
  } = useReorderableSections<CarTuttoSectionId>(
    'myhome_car_tutto_order_v1',
    DEFAULT_TUTTO_ORDER
  );

  const visiblePanoramicaSections = useMemo<CarPanoramicaSectionId[]>(
    () => panoramicaOrder.filter((id) => (id === 'quick_upload' ? !readOnly : true)),
    [panoramicaOrder, readOnly]
  );

  const visibleTuttoSections = useMemo<CarTuttoSectionId[]>(
    () => [...tuttoOrder],
    [tuttoOrder]
  );

  useEffect(() => {
    setPanoramicaVisibleIds(visiblePanoramicaSections);
  }, [visiblePanoramicaSections, setPanoramicaVisibleIds]);

  useEffect(() => {
    setTuttoVisibleIds(visibleTuttoSections);
  }, [visibleTuttoSections, setTuttoVisibleIds]);

  const panoramicaDragMetaMap = useMemo<Record<CarPanoramicaSectionId, DragOverlaySectionMeta>>(
    () => ({
      model3d: {
        title: 'Modello 3D Interattivo',
        icon: <Car className="w-4 h-4" />,
        iconSurfaceClass: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
      },
      quick_cards: {
        title: 'Accesso rapido Documenti / Polizza / Tecnica',
        icon: <Sparkles className="w-4 h-4" />,
        iconSurfaceClass: 'bg-brand-500/10 text-brand-600 dark:text-brand-400',
      },
      quick_upload: {
        title: 'Carica un documento auto',
        icon: <Upload className="w-4 h-4" />,
        iconSurfaceClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      },
      latest_logs: {
        title: 'Ultimi interventi',
        count: logs.length,
        icon: <Wrench className="w-4 h-4" />,
        iconSurfaceClass: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
      },
      car_reminders: {
        title: 'Promemoria & Scadenze Auto',
        count: enrichedCarReminders.length,
        icon: <Bell className="w-4 h-4" />,
        iconSurfaceClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
      },
    }),
    [logs.length, enrichedCarReminders.length]
  );

  const tuttoDragMetaMap = useMemo<Record<CarTuttoSectionId, DragOverlaySectionMeta>>(
    () => ({
      model3d: {
        title: 'Modello 3D Interattivo',
        icon: <Car className="w-4 h-4" />,
        iconSurfaceClass: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
      },
      tecnica: {
        title: 'Scheda Tecnica, GPL & Manutenzione',
        icon: <Gauge className="w-4 h-4" />,
        iconSurfaceClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
      },
      polizza: {
        title: `Polizza Assicurativa ${insurancePolicy.company}`,
        icon: <Shield className="w-4 h-4" />,
        iconSurfaceClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      },
      documenti: {
        title: 'Documenti Assicurazione & Veicolo',
        count: carDocuments.length,
        icon: <FileText className="w-4 h-4" />,
        iconSurfaceClass: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
      },
      interventi: {
        title: 'Storico Interventi & Spese',
        count: sortedLogs.length,
        icon: <Wrench className="w-4 h-4" />,
        iconSurfaceClass: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
      },
    }),
    [insurancePolicy.company, carDocuments.length, sortedLogs.length]
  );

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Hidden shared upload input for car documents */}
      <input
        ref={uploadInputRef}
        type="file"
        accept="application/pdf,.pdf,image/*"
        onChange={(e) => void handleCarDocumentUpload(e)}
        className="hidden"
      />

      {/* Header + Primary Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 tracking-tight">
            <Car className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
            <span className="truncate">
              {insurancePolicy.vehicleFullName || `${profile.brand} ${profile.model}`}
            </span>
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
            Scadenze, polizza {effectiveCompany}, documenti di bordo e storico tagliandi.
          </p>
        </div>

        {!readOnly && (
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                resetLogForm();
                setShowLogForm(true);
              }}
              className="col-span-2 sm:col-span-1 min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-sky-600 hover:bg-sky-700 dark:bg-sky-400 dark:hover:bg-sky-300 rounded-xl transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Registra intervento</span>
            </button>
            <button
              type="button"
              onClick={openEditProfile}
              className="min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
              <span>Dati veicolo</span>
            </button>
            <button
              type="button"
              onClick={openEditPolicy}
              className="min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 border border-emerald-200 dark:border-emerald-500/35 rounded-xl transition-colors whitespace-nowrap"
            >
              <Shield className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Modifica polizza</span>
            </button>
          </div>
        )}
      </div>

      <AccessUnlockBanner
        isSignedIn={!readOnly}
        onSignIn={onSignIn}
        pageName="Macchina & Assicurazione"
        unlockedFeatures={[
          'Dati completi del contraente/proprietario e modifica polizza',
          'Caricamento PDF con lettura automatica di polizza, attestato e libretto',
          'Registrazione tagliandi, gomme, rifornimenti e scadenze',
        ]}
      />

      {docNotice && (
        <div
          role={docNotice.tone === 'err' ? 'alert' : 'status'}
          className={`rounded-2xl border px-4 py-3 text-xs flex items-start justify-between gap-3 ${
            docNotice.tone === 'err'
              ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-200'
              : docNotice.tone === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/35 text-emerald-800 dark:text-emerald-200'
                : 'bg-sky-50 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/30 text-sky-800 dark:text-sky-200'
          }`}
        >
          <div className="space-y-1.5 min-w-0">
            <div className="font-semibold flex items-center gap-2">
              {docNotice.tone === 'ok' ? (
                <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{docNotice.title}</span>
            </div>
            {docNotice.details && docNotice.details.length > 0 && (
              <div className="text-[11px] opacity-90 space-y-0.5">
                {docNotice.details.map((item, i) => (
                  <div key={i}>· {item}</div>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setDocNotice(null)}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white shrink-0"
            aria-label="Chiudi avviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Hero Scheda Veicolo + Targa + Griglia 2x2 Scadenze */}
      <section className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="inline-flex items-stretch rounded-lg overflow-hidden border-2 border-slate-300 bg-white shadow-xs select-all shrink-0">
              <div className="w-4 bg-blue-700 flex flex-col items-center justify-end pb-1 text-[8px] font-bold text-white leading-none">
                I
              </div>
              <div className="px-2.5 py-1 font-mono text-base sm:text-lg font-black tracking-wider text-slate-950 whitespace-nowrap">
                {formattedPlate}
              </div>
              <div className="w-3 bg-blue-700" />
            </div>

            <div className="min-w-0">
              <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                {profile.brand} {profile.model}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5 tabular-nums">
                <span>{profile.fuelType || 'Ibrido Benzina / GPL'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                  {totals.displayKm > 0
                    ? `${totals.displayKm.toLocaleString('it-IT')} km`
                    : '150.000 km'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-emerald-700 dark:text-emerald-300">
                  GPL{' '}
                  {profile.lpgTankLiters !== undefined
                    ? `${profile.lpgTankLiters.toFixed(2).replace('.', ',')} L`
                    : '31,84 L'}
                </span>
                {insurancePolicy.registrationDate && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Imm. {insurancePolicy.registrationDate}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1 pb-0.5 shrink-0">
            {onOpenReminders && (
              <button
                type="button"
                onClick={onOpenReminders}
                className="min-h-[40px] md:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-500/15 hover:bg-amber-100 dark:hover:bg-amber-500/25 border border-amber-200 dark:border-amber-500/35 rounded-xl whitespace-nowrap shrink-0"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Promemoria ({enrichedCarReminders.length})</span>
              </button>
            )}
            {onOpenDocuments && (
              <button
                type="button"
                onClick={onOpenDocuments}
                className="min-h-[40px] md:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-800 dark:text-sky-200 bg-sky-50 dark:bg-sky-500/15 hover:bg-sky-100 dark:hover:bg-sky-500/25 border border-sky-200 dark:border-sky-500/35 rounded-xl whitespace-nowrap shrink-0"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Documenti ({carDocuments.length})</span>
              </button>
            )}
            <a
              href="https://www.ilportaledellautomobilista.it/web/portale-automobilista/verifica-ultima-revisione"
              target="_blank"
              rel="noreferrer"
              className="min-h-[40px] md:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/10 hover:bg-sky-100 dark:hover:bg-sky-500/20 border border-sky-200 dark:border-sky-500/30 rounded-xl whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Verifica Revisione</span>
            </a>
            <a
              href="https://online.aci.it/acinet/calcolobollo/"
              target="_blank"
              rel="noreferrer"
              className="min-h-[40px] md:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Calcolo Bollo ACI</span>
            </a>
          </div>
        </div>

        {/* Griglia 2x2 su mobile, 4 colonne su desktop */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          {deadlines.map((d) => {
            const days = getDaysRemaining(d.value);
            const urgent = days !== null && days <= 30;
            const expired = days !== null && days < 0;
            return (
              <div
                key={d.label}
                className={`rounded-xl p-3 sm:p-3.5 border ${
                  expired
                    ? 'bg-rose-50/90 dark:bg-rose-950/30 border-rose-200 dark:border-rose-500/40'
                    : urgent
                      ? 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-500/40'
                      : 'bg-slate-50 dark:bg-slate-950/65 border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {d.label}
                </div>
                <div className="text-sm sm:text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                  {d.value || 'Da inserire'}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                  {days !== null ? (
                    expired ? (
                      <span className="text-rose-700 dark:text-rose-300 font-semibold">
                        Scaduta da {Math.abs(days)} gg
                      </span>
                    ) : (
                      <span
                        className={
                          urgent
                            ? 'text-amber-700 dark:text-amber-300 font-semibold'
                            : 'text-emerald-700 dark:text-emerald-300 font-medium'
                        }
                      >
                        Tra {days} giorni
                      </span>
                    )
                  ) : (
                    d.sub
                  )}
                </div>
              </div>
            );
          })}

          <div className="bg-slate-50 dark:bg-slate-950/65 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 sm:p-3.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Premio Polizza
            </div>
            <div className="text-sm sm:text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5 truncate">
              {formatEur(insurancePolicy.totalPremiumEur)}
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate tabular-nums">
              {insurancePolicy.paymentFrequency} · {insurancePolicy.annualKm.toLocaleString('it-IT')} km/anno
            </div>
          </div>
        </div>
      </section>

      {/* Navigation Tabs: Single-line, Thumb-swipeable */}
      <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1 py-0.5">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[42px] md:min-h-[36px] px-3.5 py-2 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                active
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ==================== PANORAMICA (MOBILE-FIRST OVERVIEW) ==================== */}
      {activeTab === 'panoramica' && (
        <div className="space-y-4">
          {visiblePanoramicaSections.map((secId) => {
            const isDragged = panoramicaDragState?.sectionId === secId;
            const reorderCls = `transition-[transform,opacity] duration-200 ${
              isDragged ? 'opacity-40 scale-[0.985]' : ''
            }`;

            if (secId === 'model3d') {
              return (
                <section
                  key="model3d"
                  ref={getPanoramicaSectionRef('model3d')}
                  className={`space-y-1.5 ${reorderCls}`}
                >
                  <div
                    {...getPanoramicaHeaderHoldProps('model3d', visiblePanoramicaSections)}
                    className="flex items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 select-none"
                  >
                    <span
                      role="presentation"
                      data-section-grip="true"
                      onClick={(e) => e.stopPropagation()}
                      title="Trascina per riordinare la sezione"
                      aria-label="Trascina per riordinare Modello 3D"
                      className="inline-flex items-center justify-center w-7 h-7 -ml-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                    >
                      <GripVertical className="w-4 h-4" />
                    </span>
                    <span>Modello 3D Interattivo</span>
                  </div>
                  <Suspense
                    fallback={
                      <div className="h-[380px] sm:h-[460px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-900 flex items-center justify-center text-xs text-slate-300">
                        Caricamento modello 3D Fiat Panda...
                      </div>
                    }
                  >
                    <Panda3DViewerLazy
                      plate={formattedPlate}
                      brand={profile.brand}
                      model={profile.model}
                      fuelType={profile.fuelType}
                      lpgTankLiters={profile.lpgTankLiters}
                      currentKm={totals.displayKm > 0 ? totals.displayKm : profile.currentKm}
                      profile={profile}
                      batteryReminderCapacity={batteryReminderCapacity}
                    />
                  </Suspense>
                </section>
              );
            }

            if (secId === 'quick_cards') {
              return (
                <section
                  key="quick_cards"
                  ref={getPanoramicaSectionRef('quick_cards')}
                  className={`space-y-1.5 ${reorderCls}`}
                >
                  <div
                    {...getPanoramicaHeaderHoldProps('quick_cards', visiblePanoramicaSections)}
                    className="flex items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 select-none"
                  >
                    <span
                      role="presentation"
                      data-section-grip="true"
                      onClick={(e) => e.stopPropagation()}
                      title="Trascina per riordinare la sezione"
                      aria-label="Trascina per riordinare Scorciatoie Auto"
                      className="inline-flex items-center justify-center w-7 h-7 -ml-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                    >
                      <GripVertical className="w-4 h-4" />
                    </span>
                    <span>Scorciatoie Schede</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveTab('documenti')}
                      className="w-full min-h-[72px] text-left bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 hover:border-sky-300 dark:hover:border-sky-500/40 rounded-2xl p-4 flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                          <FileCheck2 className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            Documenti di Bordo
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                            {docSlotStats.covered} su {docSlotStats.total} completi · {carDocuments.length} file
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('polizza')}
                      className="w-full min-h-[72px] text-left bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-500/40 rounded-2xl p-4 flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                          <ShieldCheck className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            Polizza {effectiveCompany}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
                            {activeCoverages.length} garanzie · Classe CU {insurancePolicy.classCu}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('tecnica')}
                      className="w-full min-h-[72px] text-left bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 hover:border-amber-300 dark:hover:border-amber-500/40 rounded-2xl p-4 flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                          <Wrench className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            Tecnica, Olio &amp; GPL
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
                            {effectiveBatteryPct !== undefined
                              ? `Batteria ${effectiveBatteryPct}%`
                              : profile.tireSize || 'Specifiche, oli e codici'}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  </div>
                </section>
              );
            }

            if (secId === 'quick_upload' && !readOnly) {
              return (
                <section
                  key="quick_upload"
                  ref={getPanoramicaSectionRef('quick_upload')}
                  {...getPanoramicaHeaderHoldProps('quick_upload', visiblePanoramicaSections)}
                  className={`bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 select-none ${reorderCls}`}
                >
                  <div className="min-w-0 flex items-start gap-2">
                    <span
                      role="presentation"
                      data-section-grip="true"
                      onClick={(e) => e.stopPropagation()}
                      title="Trascina per riordinare la sezione"
                      aria-label="Trascina per riordinare Carica documento auto"
                      className="inline-flex items-center justify-center w-8 h-8 -ml-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                    >
                      <GripVertical className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Carica un documento auto (PDF o foto)
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Polizza, certificato assicurazione o libretto: estrae e aggiorna i dati in automatico.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={uploadingDoc}
                    onClick={() => triggerUploadForSlot('polizza_contratto')}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-sky-600 hover:bg-sky-700 dark:bg-sky-400 dark:hover:bg-sky-300 disabled:opacity-60 rounded-xl shrink-0"
                  >
                    <Upload className="w-4 h-4" />
                    <span>{uploadingDoc ? 'Caricamento...' : 'Carica PDF / Foto'}</span>
                  </button>
                </section>
              );
            }

            if (secId === 'latest_logs') {
              return (
                <section
                  key="latest_logs"
                  ref={getPanoramicaSectionRef('latest_logs')}
                  className={`bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden ${reorderCls}`}
                >
                  <div
                    {...getPanoramicaHeaderHoldProps('latest_logs', visiblePanoramicaSections)}
                    className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 select-none"
                  >
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      <span
                        role="presentation"
                        data-section-grip="true"
                        onClick={(e) => e.stopPropagation()}
                        title="Trascina per riordinare la sezione"
                        aria-label="Trascina per riordinare Ultimi interventi"
                        className="inline-flex items-center justify-center w-8 h-8 -ml-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                      >
                        <GripVertical className="w-4 h-4" />
                      </span>
                      <Wrench className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                      Ultimi interventi ({logs.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('interventi')}
                      className="min-h-[36px] inline-flex items-center gap-1 px-2.5 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-500/10 rounded-lg"
                    >
                      <span>Vedi tutti</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {allLogsNewestFirst.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                      <p>Nessun intervento o spesa registrata.</p>
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => {
                            resetLogForm();
                            setShowLogForm(true);
                          }}
                          className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/10 rounded-xl"
                        >
                          <Plus className="w-4 h-4" />
                          Aggiungi il primo intervento
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {allLogsNewestFirst.slice(0, 4).map((log) => {
                        const meta = ENTRY_TYPE_META[log.entryType] || ENTRY_TYPE_META.manutenzione;
                        const Icon = meta.icon;
                        return (
                          <div
                            key={log.id}
                            className="px-4 py-3.5 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                                <Icon className={`w-4 h-4 ${meta.accentClass}`} />
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                  {log.title}
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 mt-0.5 tabular-nums">
                                  <span>{meta.shortLabel}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono">{log.date}</span>
                                  {log.km !== undefined && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="font-mono text-sky-700 dark:text-sky-300">
                                        {log.km.toLocaleString('it-IT')} km
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {log.costEur !== undefined && (
                                <span className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-slate-100">
                                  {formatEur(log.costEur)}
                                </span>
                              )}
                              {!readOnly && (
                                <button
                                  type="button"
                                  onClick={() => openEditLog(log)}
                                  className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-slate-400 hover:text-sky-600 dark:hover:text-sky-300 rounded-xl"
                                  aria-label={`Modifica ${log.title}`}
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            }

            return (
              <section
                key="car_reminders"
                ref={getPanoramicaSectionRef('car_reminders')}
                className={`bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden ${reorderCls}`}
              >
                <div
                  {...getPanoramicaHeaderHoldProps('car_reminders', visiblePanoramicaSections)}
                  className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 select-none"
                >
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <span
                      role="presentation"
                      data-section-grip="true"
                      onClick={(e) => e.stopPropagation()}
                      title="Trascina per riordinare la sezione"
                      aria-label="Trascina per riordinare Promemoria e Scadenze Auto"
                      className="inline-flex items-center justify-center w-8 h-8 -ml-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                    >
                      <GripVertical className="w-4 h-4" />
                    </span>
                    <Bell className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    Promemoria &amp; Scadenze Auto collegate ({enrichedCarReminders.length})
                  </h2>
                  {onOpenReminders && (
                    <button
                      type="button"
                      onClick={onOpenReminders}
                      className="min-h-[36px] inline-flex items-center gap-1 px-2.5 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/10 rounded-lg"
                    >
                      <span>Apri in Promemoria</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {enrichedCarReminders.length === 0 ? (
                  <div className="p-5 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                    <p>Nessun promemoria auto attivo collegato a questa vettura.</p>
                    {onOpenReminders && (
                      <button
                        type="button"
                        onClick={onOpenReminders}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-500/15 hover:bg-amber-100 dark:hover:bg-amber-500/25 border border-amber-200 dark:border-amber-500/35 rounded-xl"
                      >
                        <Bell className="w-3.5 h-3.5" />
                        <span>Gestisci in Promemoria</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {enrichedCarReminders.slice(0, 6).map(({ reminder, lifecycle }) => {
                      const catMeta = REMINDER_CATEGORY_META[reminder.category];
                      const isOverdue = lifecycle.isOverdue;
                      const isDueSoon = lifecycle.isInWarningWindow;
                      return (
                        <div
                          key={reminder.id}
                          className="px-4 py-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {reminder.title}
                              </span>
                              <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                {catMeta?.shortLabel || reminder.category}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                              <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                                Scad. {formatIsoToItDate(lifecycle.dueDateIso)}
                              </span>
                              <span
                                className={`font-semibold ${
                                  isOverdue
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : isDueSoon
                                      ? 'text-amber-700 dark:text-amber-300'
                                      : 'text-emerald-700 dark:text-emerald-300'
                                }`}
                              >
                                {lifecycle.remainingHumanLabel}
                              </span>
                              {reminder.capacityPct !== undefined && (
                                <span className="text-sky-700 dark:text-sky-300">
                                  · Batteria {reminder.capacityPct}%
                                </span>
                              )}
                              {reminder.intervalKm !== undefined && (
                                <span>· Ogni {reminder.intervalKm.toLocaleString('it-IT')} km</span>
                              )}
                              {reminder.trackKm && lifecycle.kmRemaining !== undefined && (
                                <span
                                  className={
                                    lifecycle.kmRemaining <= 0
                                      ? 'font-semibold text-rose-600 dark:text-rose-400'
                                      : lifecycle.kmRemaining <= 1500
                                        ? 'font-semibold text-amber-700 dark:text-amber-300'
                                        : ''
                                  }
                                >
                                  ·{' '}
                                  {lifecycle.kmRemaining <= 0
                                    ? `Oltre soglia km (+${Math.abs(lifecycle.kmRemaining).toLocaleString('it-IT')} km)`
                                    : `Tra ${lifecycle.kmRemaining.toLocaleString('it-IT')} km`}
                                </span>
                              )}
                            </div>
                          </div>
                          {onOpenReminders && (
                            <button
                              type="button"
                              onClick={onOpenReminders}
                              className="min-h-[36px] px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 hover:bg-amber-100 dark:hover:bg-amber-500/25 border border-amber-200 dark:border-amber-500/35 rounded-lg shrink-0"
                            >
                              Gestisci
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* ==================== SEZIONI SINGOLE / VEDI TUTTO ==================== */}
      {(() => {
        const isTutto = activeTab === 'tutto';
        const sectionList: CarTuttoSectionId[] = isTutto
          ? visibleTuttoSections
          : ([
              showTechSection ? 'tecnica' : null,
              showPolicySection ? 'polizza' : null,
              showDocsSection ? 'documenti' : null,
              showLogsSection ? 'interventi' : null,
            ].filter(Boolean) as CarTuttoSectionId[]);

        if (sectionList.length === 0) return null;

        return (
          <div className="space-y-4">
            {sectionList.map((secId) => {
              const isDragged = isTutto && tuttoDragState?.sectionId === secId;
              const reorderCls = `transition-[transform,opacity] duration-200 ${
                isDragged ? 'opacity-40 scale-[0.985]' : ''
              }`;

              if (secId === 'model3d') {
                return (
                  <section
                    key="model3d"
                    ref={getTuttoSectionRef('model3d')}
                    className={`space-y-1.5 ${reorderCls}`}
                  >
                    <div
                      {...getTuttoHeaderHoldProps('model3d', visibleTuttoSections)}
                      className="flex items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 select-none"
                    >
                      <span
                        role="presentation"
                        data-section-grip="true"
                        onClick={(e) => e.stopPropagation()}
                        title="Trascina per riordinare la sezione"
                        aria-label="Trascina per riordinare Modello 3D"
                        className="inline-flex items-center justify-center w-7 h-7 -ml-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                      >
                        <GripVertical className="w-4 h-4" />
                      </span>
                      <span>Modello 3D Interattivo</span>
                    </div>
                    <Suspense
                      fallback={
                        <div className="h-[380px] sm:h-[460px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-900 flex items-center justify-center text-xs text-slate-300">
                          Caricamento modello 3D Fiat Panda...
                        </div>
                      }
                    >
                      <Panda3DViewerLazy
                        plate={formattedPlate}
                        brand={profile.brand}
                        model={profile.model}
                        fuelType={profile.fuelType}
                        lpgTankLiters={profile.lpgTankLiters}
                        currentKm={totals.displayKm > 0 ? totals.displayKm : profile.currentKm}
                        profile={profile}
                        batteryReminderCapacity={batteryReminderCapacity}
                      />
                    </Suspense>
                  </section>
                );
              }

              if (secId === 'tecnica') {
                return (
                  <section
                    key="tecnica"
                    ref={isTutto ? getTuttoSectionRef('tecnica') : undefined}
                    className={`bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden ${reorderCls}`}
                  >
                    <div
                      {...(isTutto ? getTuttoHeaderHoldProps('tecnica', visibleTuttoSections) : {})}
                      className={`px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                        isTutto ? 'select-none' : ''
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        {isTutto && (
                          <span
                            role="presentation"
                            data-section-grip="true"
                            onClick={(e) => e.stopPropagation()}
                            title="Trascina per riordinare la sezione"
                            aria-label="Trascina per riordinare Scheda Tecnica"
                            className="inline-flex items-center justify-center w-8 h-8 -ml-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                          >
                            <GripVertical className="w-4 h-4" />
                          </span>
                        )}
                        <div>
                          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                            <Wrench className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                            Scheda Tecnica, GPL &amp; Manutenzione
                          </h2>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Specifiche del veicolo, impianto GPL, liquidi, batteria e codici utili.
                          </p>
                        </div>
                      </div>
            {!readOnly && (
              <button
                type="button"
                onClick={openEditProfile}
                className="min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/10 hover:bg-sky-100 dark:hover:bg-sky-500/20 border border-sky-200 dark:border-sky-500/30 rounded-xl transition-colors shrink-0"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Compila / Modifica voci</span>
              </button>
            )}
          </div>

          <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-3 gap-3.5 sm:gap-4">
            {/* Group 1: GPL */}
            <div className="bg-slate-50 dark:bg-slate-950/65 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() =>
                  setOpenTechGroups((prev) => ({ ...prev, gpl: !prev.gpl }))
                }
                className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-2 text-left border-b border-slate-200/80 dark:border-slate-800 lg:pointer-events-none"
              >
                <span className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  <Fuel className="w-4 h-4 shrink-0" />
                  Motorizzazione &amp; GPL
                </span>
                <span className="lg:hidden text-slate-400">
                  {openTechGroups.gpl ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </span>
              </button>
              <div className={`p-4 ${openTechGroups.gpl ? 'block' : 'hidden lg:block'}`}>
                {renderKeyValRows(gplRows)}
              </div>
            </div>

            {/* Group 2: Olio, Batteria & Tagliandi */}
            <div className="bg-slate-50 dark:bg-slate-950/65 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() =>
                  setOpenTechGroups((prev) => ({ ...prev, manutenzione: !prev.manutenzione }))
                }
                className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-2 text-left border-b border-slate-200/80 dark:border-slate-800 lg:pointer-events-none"
              >
                <span className="flex items-center gap-2 text-xs font-bold text-sky-700 dark:text-sky-300">
                  <Wrench className="w-4 h-4 shrink-0" />
                  Olio, Batteria &amp; Tagliandi
                </span>
                <span className="lg:hidden text-slate-400">
                  {openTechGroups.manutenzione ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </span>
              </button>
              <div className={`p-4 ${openTechGroups.manutenzione ? 'block' : 'hidden lg:block'}`}>
                {renderKeyValRows(maintenanceRows)}
              </div>
            </div>

            {/* Group 3: Gomme & Codici */}
            <div className="bg-slate-50 dark:bg-slate-950/65 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() =>
                  setOpenTechGroups((prev) => ({ ...prev, gomme: !prev.gomme }))
                }
                className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-2 text-left border-b border-slate-200/80 dark:border-slate-800 lg:pointer-events-none"
              >
                <span className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300">
                  <Gauge className="w-4 h-4 shrink-0" />
                  Gomme, Codici &amp; Libretto
                </span>
                <span className="lg:hidden text-slate-400">
                  {openTechGroups.gomme ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </span>
              </button>
              <div className={`p-4 ${openTechGroups.gomme ? 'block' : 'hidden lg:block'}`}>
                {renderKeyValRows(codesRows)}
              </div>
            </div>
          </div>
                  </section>
                );
              }

              if (secId === 'polizza') {
                return (
                  <section
                    key="polizza"
                    ref={isTutto ? getTuttoSectionRef('polizza') : undefined}
                    className={`bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden ${reorderCls}`}
                  >
                    <div
                      {...(isTutto ? getTuttoHeaderHoldProps('polizza', visibleTuttoSections) : {})}
                      className={`px-4 sm:px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                        isTutto ? 'select-none' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {isTutto && (
                            <span
                              role="presentation"
                              data-section-grip="true"
                              onClick={(e) => e.stopPropagation()}
                              title="Trascina per riordinare la sezione"
                              aria-label="Trascina per riordinare Polizza Assicurativa"
                              className="inline-flex items-center justify-center w-8 h-8 -ml-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                            >
                              <GripVertical className="w-4 h-4" />
                            </span>
                          )}
                          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            Polizza Assicurativa {insurancePolicy.company}
                          </h2>
                        </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                <span>Classe CU {insurancePolicy.classCu}</span>
                <span aria-hidden="true">·</span>
                <span>Admiral {insurancePolicy.classInternal}</span>
                {insurancePolicy.policyNumber && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">Polizza #{insurancePolicy.policyNumber}</span>
                  </>
                )}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 tabular-nums">
                {insurancePolicy.startDate} →{' '}
                <strong className="text-slate-900 dark:text-slate-100">
                  {insurancePolicy.endDate}
                </strong>{' '}
                · {insurancePolicy.paymentFrequency} ·{' '}
                <strong className="text-emerald-700 dark:text-emerald-300 font-mono">
                  {formatEur(insurancePolicy.totalPremiumEur)}
                </strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowGlossary((v) => !v)}
                className={`min-h-[44px] md:min-h-[36px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border transition-colors ${
                  showGlossary
                    ? 'bg-sky-600 text-white border-sky-600 dark:bg-sky-400 dark:text-slate-950 dark:border-sky-400'
                    : 'bg-sky-50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30 hover:bg-sky-100 dark:hover:bg-sky-500/20'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>{showGlossary ? 'Nascondi guida' : 'Guida semplice termini'}</span>
              </button>
              {!readOnly && (
                <button
                  type="button"
                  onClick={openEditPolicy}
                  className="min-h-[44px] md:min-h-[36px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Modifica voci</span>
                </button>
              )}
            </div>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            {/* Garanzie attive */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 sm:gap-3">
              {activeCoverages.map((cov) => {
                const isExpanded = expandedCoverageIds.has(cov.id);
                const pct =
                  insurancePolicy.totalPremiumEur > 0
                    ? Math.round((cov.premiumEur / insurancePolicy.totalPremiumEur) * 100)
                    : 0;
                return (
                  <div
                    key={cov.id}
                    className="bg-slate-50 dark:bg-slate-950/65 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5 flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm sm:text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {cov.name}
                        </div>
                        <div className="text-xs sm:text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          {pct}% del premio
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                          {formatEur(cov.premiumEur)}
                        </div>
                        {cov.note && (
                          <button
                            type="button"
                            onClick={() => toggleCoverageInfo(cov.id)}
                            className="min-h-[40px] md:min-h-[32px] inline-flex items-center gap-1 text-xs sm:text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300 mt-0.5"
                          >
                            <HelpCircle className="w-3.5 h-3.5" />
                            <span>{isExpanded ? 'Nascondi' : 'Cos’è?'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {cov.note && isExpanded && (
                      <p className="text-xs sm:text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed pt-2 border-t border-slate-200 dark:border-slate-800/80">
                        {cov.note}
                      </p>
                    )}
                  </div>
                );
              })}

              {/* Totale polizza */}
              <div className="bg-emerald-50/80 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-500/30 rounded-xl p-3.5 flex flex-col justify-between gap-2">
                <div>
                  <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    Totale Polizza ({insurancePolicy.paymentFrequency})
                  </div>
                  <div className="text-xl font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5">
                    {formatEur(insurancePolicy.totalPremiumEur)}
                  </div>
                </div>
                <p className="text-xs sm:text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {activeCoverages.length} garanzie attive · Scade il{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {insurancePolicy.endDate}
                  </strong>
                  .
                </p>
              </div>
            </div>

            {/* Glossario */}
            {showGlossary && (
              <div className="bg-slate-50 dark:bg-slate-950/75 border border-sky-200 dark:border-sky-500/30 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-sky-700 dark:text-sky-300">
                    <BookOpen className="w-4 h-4" />
                    Guida semplice all&apos;assicurazione
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowGlossary(false)}
                    className="min-h-[40px] md:min-h-[36px] px-2.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    Chiudi
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {INSURANCE_GLOSSARY.map((item) => (
                    <div
                      key={item.id}
                      className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-1.5"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {item.term}
                        </h3>
                        <span className="text-[11px] font-medium text-sky-700 dark:text-sky-300 shrink-0">
                          {item.shortTag}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {item.summary}
                      </p>
                      <p className="text-xs text-emerald-700 dark:text-emerald-300/90 leading-relaxed">
                        <strong>Perché conta:</strong> {item.whyItMatters}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Mobile Segmented Selector for the 3 Policy Sub-Panels */}
            <div className="flex lg:hidden items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              {(
                [
                  { id: 'veicolo', label: 'Veicolo' },
                  { id: 'assicurazione', label: 'Bonus Malus' },
                  { id: 'soggetti', label: 'Contraente' },
                ] as const
              ).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setPolicyDetailTab(sub.id)}
                  className={`flex-1 min-h-[40px] px-2 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                    policyDetailTab === sub.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>

            {/* 3 Schede Dati Polizza (Tabbed on mobile, 3-col on lg:) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Dati Veicolo */}
              <div
                className={`bg-slate-50 dark:bg-slate-950/65 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 space-y-3 ${
                  policyDetailTab === 'veicolo' ? 'block' : 'hidden lg:block'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold text-sky-700 dark:text-sky-300 border-b border-slate-200 dark:border-slate-800 pb-2">
                  <Car className="w-4 h-4" />
                  Dati Veicolo Dichiarati
                </div>
                {renderKeyValRows([
                  ['Veicolo', insurancePolicy.vehicleFullName],
                  ['Targa', profile.plate],
                  ['Immatricolazione', insurancePolicy.registrationDate],
                  ['Valore Veicolo', formatEur(insurancePolicy.vehicleValueEur)],
                  ['Ricovero notturno', insurancePolicy.overnightParking],
                  ['Km annui dichiarati', `${insurancePolicy.annualKm.toLocaleString('it-IT')} km`],
                  ['Utilizzo veicolo', insurancePolicy.vehicleUsage],
                  ['Modifiche veicolo', insurancePolicy.vehicleModified],
                  ['Alimentazione', profile.fuelType || 'Benzina'],
                  ['Antifurto', insurancePolicy.antiTheft],
                ])}
              </div>

              {/* Dati Assicurativi */}
              <div
                className={`bg-slate-50 dark:bg-slate-950/65 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 space-y-3 ${
                  policyDetailTab === 'assicurazione' ? 'block' : 'hidden lg:block'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 border-b border-slate-200 dark:border-slate-800 pb-2">
                  <ShieldCheck className="w-4 h-4" />
                  Dati Assicurativi &amp; Bonus Malus
                </div>
                {renderKeyValRows([
                  ['Compagnia', insurancePolicy.company],
                  ['Decorrenza', insurancePolicy.startDate],
                  ['Scadenza', insurancePolicy.endDate],
                  ['Premio totale', formatEur(insurancePolicy.totalPremiumEur)],
                  ['Frazionamento', insurancePolicy.paymentFrequency],
                  ['Situazione assicurativa', insurancePolicy.insuranceSituation],
                  ['Classe CU (universale)', insurancePolicy.classCu],
                  ['Classe Admiral (interna)', insurancePolicy.classInternal],
                  ['Sospensioni patente (5 anni)', String(insurancePolicy.licenseSuspensions5y)],
                  ['Multe guida in stato ebrezza', String(insurancePolicy.duiFines)],
                  ['Sinistri con colpa (5 anni)', String(insurancePolicy.atFaultClaims5y)],
                  ['Sinistri senza colpa (5 anni)', String(insurancePolicy.noFaultClaims5y)],
                ])}
              </div>

              {/* Soggetti */}
              <div
                className={`bg-slate-50 dark:bg-slate-950/65 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 space-y-3 ${
                  policyDetailTab === 'soggetti' ? 'block' : 'hidden lg:block'
                }`}
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-violet-700 dark:text-violet-300">
                    <UserCheck className="w-4 h-4" />
                    Soggetti Polizza
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <Lock className="w-3 h-3" />
                    Privato
                  </span>
                </div>

                {!readOnly && insurancePolicy.subject ? (
                  <div className="space-y-3">
                    <div className="text-xs font-semibold text-violet-800 dark:text-violet-200">
                      {insurancePolicy.subject.role}
                    </div>
                    {renderKeyValRows([
                      ['Nome e Cognome', insurancePolicy.subject.fullName],
                      ['Sesso', insurancePolicy.subject.gender],
                      ['Data di nascita', insurancePolicy.subject.birthDate],
                      [
                        'Luogo di nascita',
                        `${insurancePolicy.subject.birthPlace} (${insurancePolicy.subject.birthCountry})`,
                      ],
                      ['Codice Fiscale', insurancePolicy.subject.taxCode],
                      ['Residenza', insurancePolicy.subject.residence],
                      ['Professione', insurancePolicy.subject.profession],
                      ['Stato civile', insurancePolicy.subject.maritalStatus],
                      ['Numero figli', String(insurancePolicy.subject.childrenCount)],
                      ['Titolo di studi', insurancePolicy.subject.education],
                    ])}
                  </div>
                ) : (
                  <div className="py-6 text-center space-y-3">
                    <Lock className="w-6 h-6 text-slate-400 dark:text-slate-600 mx-auto" />
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      I dati anagrafici completi sono visibili solo dopo l&apos;accesso.
                    </p>
                    {onSignIn && (
                      <button
                        type="button"
                        onClick={onSignIn}
                        className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 rounded-xl"
                      >
                        Accedi per visualizzare
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
                  </section>
                );
              }

              if (secId === 'documenti') {
                return (
                  <section
                    key="documenti"
                    ref={isTutto ? getTuttoSectionRef('documenti') : undefined}
                    className={`bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden ${reorderCls}`}
                  >
                    <div
                      {...(isTutto ? getTuttoHeaderHoldProps('documenti', visibleTuttoSections) : {})}
                      className={`px-4 sm:px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isTutto ? 'select-none' : ''
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        {isTutto && (
                          <span
                            role="presentation"
                            data-section-grip="true"
                            onClick={(e) => e.stopPropagation()}
                            title="Trascina per riordinare la sezione"
                            aria-label="Trascina per riordinare Documenti Auto"
                            className="inline-flex items-center justify-center w-8 h-8 -ml-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                          >
                            <GripVertical className="w-4 h-4" />
                          </span>
                        )}
                        <div>
                          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                            <FileCheck2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                            Documenti Assicurazione &amp; Veicolo ({carDocuments.length})
                          </h2>
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                            Carica Certificato, Attestato, Polizza, Carta Verde o Libretto: aggiorna automaticamente le schede.
                          </p>
                        </div>
                      </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onOpenDocuments && (
                <button
                  type="button"
                  onClick={onOpenDocuments}
                  className="min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl shrink-0"
                >
                  <FileText className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  <span>Apri in Documenti</span>
                </button>
              )}
              {!readOnly && (
                <button
                  type="button"
                  disabled={uploadingDoc}
                  onClick={() => triggerUploadForSlot('polizza_contratto')}
                  className="min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-sky-600 hover:bg-sky-700 dark:bg-sky-400 dark:hover:bg-sky-300 disabled:opacity-60 rounded-xl shrink-0"
                >
                  <Upload className="w-4 h-4" />
                  <span>{uploadingDoc ? 'Lettura e salvataggio...' : 'Carica documento'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Checklist documenti consigliati */}
          <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {CAR_DOCUMENT_SLOTS.map((slot) => {
              const matchedDocs = carDocuments.filter(
                (d) => parseCarDocumentRef(d.referenceCode)?.slotType === slot.slotType
              );
              const hasDoc = matchedDocs.length > 0;
              return (
                <div
                  key={slot.slotType}
                  className={`rounded-xl border p-3.5 sm:p-4 flex flex-col justify-between gap-3 ${
                    hasDoc
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/15 border-emerald-200 dark:border-emerald-500/35'
                      : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {hasDoc ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <FileText className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
                        )}
                        <h3 className="text-sm sm:text-xs font-bold text-slate-900 dark:text-slate-100">
                          {slot.title}
                        </h3>
                      </div>
                      {slot.requiredInCar && (
                        <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 shrink-0">
                          Obblig. in auto
                        </span>
                      )}
                    </div>
                    <div className="text-xs sm:text-[11px] font-medium text-sky-700 dark:text-sky-300">
                      {slot.categoryHint}
                    </div>
                    <p className="text-xs sm:text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                      {slot.description}
                    </p>
                  </div>

                  <div className="space-y-2 pt-2.5 border-t border-slate-200/80 dark:border-slate-800/70">
                    {matchedDocs.map((docItem) => {
                      const canOpen = canPreviewCarDoc(docItem);
                      const isPdf = isPdfCarDoc(docItem);
                      const displayTitle = docItem.title || slot.title;
                      const resolvedDocFileName = resolveDocumentDisplayFileName(
                        docItem.fileName,
                        '',
                        ''
                      );
                      const metaParts = [
                        resolvedDocFileName && resolvedDocFileName !== displayTitle
                          ? resolvedDocFileName
                          : '',
                        docItem.fileSize ? formatFileSize(docItem.fileSize) : '',
                        docItem.expiryDate ? `Scad. ${docItem.expiryDate}` : '',
                      ].filter(Boolean);
                      return (
                        <div
                          key={docItem.id}
                          className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
                        >
                          {/* Mobile: coerente con Bollette & Documenti (tocca per aprire + ... azioni) */}
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              if (canOpen) {
                                openCarDocPreview(docItem);
                              } else {
                                setMobileDocActionTarget({ doc: docItem, slotType: slot.slotType });
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                if (canOpen) {
                                  openCarDocPreview(docItem);
                                } else {
                                  setMobileDocActionTarget({ doc: docItem, slotType: slot.slotType });
                                }
                              }
                            }}
                            className="md:hidden px-3 py-2.5 flex items-center gap-2.5 active:bg-slate-50 dark:active:bg-slate-800/50 transition-colors cursor-pointer"
                          >
                            <div className="w-9 h-9 rounded-lg bg-emerald-500/10 dark:bg-emerald-400/10 flex items-center justify-center shrink-0">
                              <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                            </div>
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="text-[13px] font-bold text-slate-900 dark:text-slate-100 leading-snug break-words">
                                {displayTitle}
                              </div>
                              <div className="text-[11px] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-slate-500 dark:text-slate-400 tabular-nums">
                                {metaParts.length > 0 && (
                                  <span className="truncate max-w-full">{metaParts.join(' · ')}</span>
                                )}
                                {canOpen && (
                                  <>
                                    {metaParts.length > 0 && <span aria-hidden="true">·</span>}
                                    <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                                      <FileCheck2 className="w-3 h-3" />
                                      <span>{isPdf ? 'PDF' : 'File'}</span>
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              aria-label={`Azioni per ${displayTitle}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setMobileDocActionTarget({ doc: docItem, slotType: slot.slotType });
                              }}
                              onKeyDown={(e) => e.stopPropagation()}
                              className="min-w-[38px] min-h-[44px] -mr-1.5 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 rounded-xl shrink-0"
                            >
                              <MoreHorizontal className="w-5 h-5" />
                            </button>
                          </div>

                          {/* Desktop: Apri + Scarica + Condividi + Elimina */}
                          <div className="hidden md:block p-2.5 space-y-2">
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                                {displayTitle}
                              </div>
                              <div className="text-[11px] text-slate-500 tabular-nums mt-0.5 truncate">
                                {metaParts.join(' · ') || 'Salvato'}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {canOpen && (
                                <button
                                  type="button"
                                  onClick={() => openCarDocPreview(docItem)}
                                  className="flex-1 min-h-[32px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold bg-sky-50 dark:bg-sky-500/15 hover:bg-sky-100 dark:hover:bg-sky-500/25 border border-sky-200 dark:border-sky-500/35 text-sky-700 dark:text-sky-300 rounded-lg transition-colors"
                                  title="Visualizza documento"
                                  aria-label={`Visualizza ${displayTitle}`}
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Apri</span>
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={downloadingDocId === docItem.id}
                                onClick={() => void handleDownloadDoc(docItem)}
                                className="flex-1 min-h-[32px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-lg transition-colors disabled:opacity-55"
                                title="Scarica documento"
                                aria-label={`Scarica ${displayTitle}`}
                              >
                                <Download className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                                <span>Scarica</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setShareDocItem(buildDocumentSharePayload(docItem))}
                                className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg transition-colors shrink-0"
                                title="Condividi documento"
                                aria-label={`Condividi ${displayTitle}`}
                              >
                                <Share2 className="w-3.5 h-3.5" />
                              </button>
                              {!readOnly && (
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteDoc(docItem)}
                                  className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg shrink-0"
                                  title="Elimina documento"
                                  aria-label={`Elimina ${displayTitle}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {!readOnly && (
                      <button
                        type="button"
                        disabled={uploadingDoc}
                        onClick={() => triggerUploadForSlot(slot.slotType)}
                        className="w-full min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl transition-colors disabled:opacity-60"
                      >
                        <Upload className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                        <span>{hasDoc ? 'Carica nuova versione' : `Carica ${slot.title.split(' ')[0]}`}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Altri documenti auto */}
          {otherCarDocuments.length > 0 && (
            <div className="px-4 sm:px-5 pb-4 space-y-2.5">
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Altri documenti auto allegati ({otherCarDocuments.length})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {otherCarDocuments.map((docItem) => {
                    const canOpen = canPreviewCarDoc(docItem);
                    const isPdf = isPdfCarDoc(docItem);
                    return (
                      <div
                        key={docItem.id}
                        className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden text-xs"
                      >
                        {/* Mobile: coerente con Bollette & Documenti */}
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            if (canOpen) {
                              openCarDocPreview(docItem);
                            } else {
                              setMobileDocActionTarget({ doc: docItem });
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              if (canOpen) {
                                openCarDocPreview(docItem);
                              } else {
                                setMobileDocActionTarget({ doc: docItem });
                              }
                            }
                          }}
                          className="md:hidden px-3.5 py-3 flex items-center gap-2.5 active:bg-slate-100 dark:active:bg-slate-800/50 transition-colors cursor-pointer"
                        >
                          <div className="w-9 h-9 rounded-lg bg-sky-500/10 dark:bg-sky-400/10 flex items-center justify-center shrink-0">
                            <FileText className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                          </div>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="text-[14px] font-bold text-slate-900 dark:text-slate-100 leading-snug break-words">
                              {docItem.title}
                            </div>
                            <div className="text-xs flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-slate-500 dark:text-slate-400 tabular-nums">
                              {resolveDocumentDisplayFileName(docItem.fileName, '', '') && (
                                <span>
                                  {resolveDocumentDisplayFileName(docItem.fileName, '', '')}
                                </span>
                              )}
                              {docItem.fileSize ? (
                                <>
                                  {resolveDocumentDisplayFileName(docItem.fileName, '', '') && (
                                    <span aria-hidden="true">·</span>
                                  )}
                                  <span>{formatFileSize(docItem.fileSize)}</span>
                                </>
                              ) : null}
                              {canOpen && (
                                <>
                                  {(resolveDocumentDisplayFileName(docItem.fileName, '', '') ||
                                    docItem.fileSize) && <span aria-hidden="true">·</span>}
                                  <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                                    <FileCheck2 className="w-3 h-3" />
                                    <span>{isPdf ? 'PDF' : 'File'}</span>
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            aria-label={`Azioni per ${docItem.title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setMobileDocActionTarget({ doc: docItem });
                            }}
                            onKeyDown={(e) => e.stopPropagation()}
                            className="min-w-[38px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 rounded-xl shrink-0"
                          >
                            <MoreHorizontal className="w-5 h-5" />
                          </button>
                        </div>

                        {/* Desktop */}
                        <div className="hidden md:flex items-center justify-between gap-2.5 p-3">
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                              {docItem.title}
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate mt-0.5">
                              {[
                                resolveDocumentDisplayFileName(docItem.fileName, '', ''),
                                docItem.fileSize ? formatFileSize(docItem.fileSize) : '',
                              ]
                                .filter(Boolean)
                                .join(' · ') ||
                                docItem.provider ||
                                profile.plate}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {canOpen && (
                              <button
                                type="button"
                                onClick={() => openCarDocPreview(docItem)}
                                className="min-h-[32px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold bg-sky-50 dark:bg-sky-500/15 hover:bg-sky-100 dark:hover:bg-sky-500/25 border border-sky-200 dark:border-sky-500/35 text-sky-700 dark:text-sky-300 rounded-lg transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Apri</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={downloadingDocId === docItem.id}
                              onClick={() => void handleDownloadDoc(docItem)}
                              className="min-h-[32px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-lg transition-colors disabled:opacity-55"
                            >
                              <Download className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                              <span>Scarica</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setShareDocItem(buildDocumentSharePayload(docItem))}
                              className="min-h-[32px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg transition-colors"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                              <span>Condividi</span>
                            </button>
                            {!readOnly && (
                              <button
                                type="button"
                                onClick={() => setPendingDeleteDoc(docItem)}
                                className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                                aria-label="Elimina documento"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
                  </section>
                );
              }

              return (
                <div
                  key="interventi"
                  ref={isTutto ? getTuttoSectionRef('interventi') : undefined}
                  className={`space-y-3 ${reorderCls}`}
                >
                  {/* Horizontal Thumb-Swipeable Filter Bar */}
                  <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1 py-0.5">
                    <button
                      type="button"
                      onClick={() => setFilterType('all')}
                      className={`min-h-[40px] md:min-h-[34px] px-3 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                        filterType === 'all'
                          ? 'bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      Tutti ({logs.length})
                    </button>
                    {(Object.keys(ENTRY_TYPE_META) as CarEntryType[]).map((t) => {
                      const count = logs.filter((l) => l.entryType === t).length;
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setFilterType(t)}
                          className={`min-h-[40px] md:min-h-[34px] px-3 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                            filterType === t
                              ? 'bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950'
                              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          {ENTRY_TYPE_META[t].shortLabel} ({count})
                        </button>
                      );
                    })}
                  </div>

                  <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                    <div
                      {...(isTutto ? getTuttoHeaderHoldProps('interventi', visibleTuttoSections) : {})}
                      className={`px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 ${
                        isTutto ? 'select-none' : ''
                      }`}
                    >
                      <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                        {isTutto && (
                          <span
                            role="presentation"
                            data-section-grip="true"
                            onClick={(e) => e.stopPropagation()}
                            title="Trascina per riordinare la sezione"
                            aria-label="Trascina per riordinare Storico Interventi"
                            className="inline-flex items-center justify-center w-8 h-8 -ml-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                          >
                            <GripVertical className="w-4 h-4" />
                          </span>
                        )}
                        <Wrench className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                        Storico Interventi &amp; Spese ({sortedLogs.length})
                      </h2>
              {totals.totalCost > 0 && (
                <span className="text-xs font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                  Totale: <strong className="text-slate-900 dark:text-slate-100">{formatEur(totals.totalCost)}</strong>
                </span>
              )}
            </div>

            {sortedLogs.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2.5">
                <p>Nessun intervento trovato con questo filtro.</p>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => {
                      resetLogForm();
                      setShowLogForm(true);
                    }}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-sky-600 hover:bg-sky-700 dark:bg-sky-400 dark:hover:bg-sky-300 rounded-xl"
                  >
                    <Plus className="w-4 h-4" />
                    Registra intervento
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {sortedLogs.map((log) => {
                  const meta = ENTRY_TYPE_META[log.entryType] || ENTRY_TYPE_META.manutenzione;
                  const Icon = meta.icon;
                  return (
                    <div
                      key={log.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/75 dark:hover:bg-slate-800/25"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                          <Icon className={`w-4 h-4 ${meta.accentClass}`} />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {log.title}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                            <span className={`font-semibold ${meta.accentClass}`}>
                              {meta.shortLabel}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{log.date}</span>
                            {log.km !== undefined && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono text-sky-700 dark:text-sky-300">
                                  {log.km.toLocaleString('it-IT')} km
                                </span>
                              </>
                            )}
                            {log.dueDate && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono text-amber-700 dark:text-amber-300">
                                  Prossima: {log.dueDate}
                                </span>
                              </>
                            )}
                          </div>
                          {(log.workshop || log.notes) && (
                            <div className="text-xs text-slate-600 dark:text-slate-400">
                              {log.workshop ? `${log.workshop}${log.notes ? ' · ' : ''}` : ''}
                              {log.notes}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 pl-12 sm:pl-0 shrink-0">
                        {log.costEur !== undefined ? (
                          <div className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-slate-100">
                            {formatEur(log.costEur)}
                          </div>
                        ) : (
                          <span />
                        )}
                        {!readOnly && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditLog(log)}
                              className="min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                              aria-label={`Modifica ${log.title}`}
                            >
                              <Pencil className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDelete(log)}
                              className="min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] inline-flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                              aria-label={`Elimina ${log.title}`}
                            >
                              <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
                </div>
                </div>
              );
            })}
          </div>
        );
      })()}

      {/* ==================== MODAL / BOTTOM SHEET: MODIFICA POLIZZA ==================== */}
      {editingPolicy && !readOnly && (
        <SwipeableSheet
          asForm
          mobileBreakpoint="sm"
          disabled={savingPolicy}
          onSubmit={handleSubmitPolicy}
          onDismiss={() => setEditingPolicy(false)}
          backdropClassName="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm sm:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full sm:max-w-3xl max-h-[min(90dvh,100%)] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
          ariaLabel={`Modifica Polizza ${policyDraft.company}`}
        >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2.5 sm:hidden shrink-0" />
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                Modifica Polizza ({policyDraft.company})
              </h3>
              <button
                type="button"
                onClick={() => setEditingPolicy(false)}
                className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-xl"
                aria-label="Chiudi modale polizza"
              >
                <X className="w-5 h-5 sm:w-4 sm:h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Compagnia</span>
                  <input
                    type="text"
                    value={policyDraft.company}
                    onChange={(e) => setPolicyDraft({ ...policyDraft, company: e.target.value })}
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Numero Polizza (opz.)</span>
                  <input
                    type="text"
                    value={policyDraft.policyNumber || ''}
                    onChange={(e) =>
                      setPolicyDraft({ ...policyDraft, policyNumber: e.target.value || undefined })
                    }
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Decorrenza (GG/MM/AAAA)</span>
                  <input
                    type="text"
                    value={policyDraft.startDate}
                    onChange={(e) => setPolicyDraft({ ...policyDraft, startDate: e.target.value })}
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Scadenza (GG/MM/AAAA)</span>
                  <input
                    type="text"
                    value={policyDraft.endDate}
                    onChange={(e) => setPolicyDraft({ ...policyDraft, endDate: e.target.value })}
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Premio totale (€)</span>
                  <input
                    type="number"
                    step="0.01"
                    value={policyDraft.totalPremiumEur}
                    onChange={(e) =>
                      setPolicyDraft({ ...policyDraft, totalPremiumEur: Number(e.target.value) || 0 })
                    }
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Frazionamento</span>
                  <input
                    type="text"
                    value={policyDraft.paymentFrequency}
                    onChange={(e) =>
                      setPolicyDraft({ ...policyDraft, paymentFrequency: e.target.value })
                    }
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Classe CU</span>
                  <input
                    type="text"
                    value={policyDraft.classCu}
                    onChange={(e) => setPolicyDraft({ ...policyDraft, classCu: e.target.value })}
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Classe Admiral</span>
                  <input
                    type="text"
                    value={policyDraft.classInternal}
                    onChange={(e) => setPolicyDraft({ ...policyDraft, classInternal: e.target.value })}
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Valore Veicolo (€)</span>
                  <input
                    type="number"
                    step="1"
                    value={policyDraft.vehicleValueEur}
                    onChange={(e) =>
                      setPolicyDraft({ ...policyDraft, vehicleValueEur: Number(e.target.value) || 0 })
                    }
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Km annui</span>
                  <input
                    type="number"
                    step="100"
                    value={policyDraft.annualKm}
                    onChange={(e) =>
                      setPolicyDraft({ ...policyDraft, annualKm: Number(e.target.value) || 0 })
                    }
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Ricovero notturno</span>
                  <input
                    type="text"
                    value={policyDraft.overnightParking}
                    onChange={(e) =>
                      setPolicyDraft({ ...policyDraft, overnightParking: e.target.value })
                    }
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Modifiche veicolo</span>
                  <input
                    type="text"
                    value={policyDraft.vehicleModified}
                    onChange={(e) =>
                      setPolicyDraft({ ...policyDraft, vehicleModified: e.target.value })
                    }
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                  />
                </label>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="font-semibold text-slate-800 dark:text-slate-200">Garanzie attive e premi (€)</div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {policyDraft.coverages.map((cov, idx) => (
                    <div
                      key={cov.id}
                      className={`flex items-center justify-between gap-2.5 border rounded-xl px-3 py-2 min-h-[46px] transition-colors ${
                        cov.active
                          ? 'bg-emerald-50/50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/35'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 opacity-80'
                      }`}
                    >
                      <button
                        type="button"
                        role="switch"
                        aria-checked={cov.active}
                        onClick={() => {
                          const updated = [...policyDraft.coverages];
                          updated[idx] = { ...cov, active: !cov.active };
                          setPolicyDraft({ ...policyDraft, coverages: updated });
                        }}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer focus:outline-none"
                      >
                        <span
                          aria-hidden="true"
                          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                            cov.active
                              ? 'bg-emerald-600 dark:bg-emerald-400'
                              : 'bg-slate-300 dark:bg-slate-700'
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 rounded-full bg-white dark:bg-slate-950 shadow-xs transition-transform duration-200 ${
                              cov.active ? 'translate-x-4' : 'translate-x-0'
                            }`}
                          />
                        </span>
                        <span
                          className={`text-xs truncate ${
                            cov.active
                              ? 'font-semibold text-slate-900 dark:text-slate-100'
                              : 'font-medium text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {cov.name}
                        </span>
                      </button>
                      <input
                        type="number"
                        step="0.01"
                        value={cov.premiumEur}
                        onChange={(e) => {
                          const updated = [...policyDraft.coverages];
                          updated[idx] = { ...cov, premiumEur: Number(e.target.value) || 0 };
                          setPolicyDraft({ ...policyDraft, coverages: updated });
                        }}
                        className="w-24 min-h-[40px] sm:min-h-[34px] px-2 py-1 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg font-mono text-right text-slate-900 dark:text-slate-100 dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-4 sm:px-5 py-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:pb-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setEditingPolicy(false)}
                className="min-h-[44px] sm:min-h-[38px] px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-xl"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={savingPolicy}
                className="min-h-[44px] sm:min-h-[38px] px-5 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-xl"
              >
                {savingPolicy ? 'Salvataggio...' : 'Salva polizza'}
              </button>
            </div>
        </SwipeableSheet>
      )}

      {/* ==================== MODAL / BOTTOM SHEET: DATI VEICOLO ==================== */}
      {editingProfile && !readOnly && (
        <SwipeableSheet
          asForm
          mobileBreakpoint="sm"
          disabled={savingProfile}
          onSubmit={handleSubmitProfile}
          onDismiss={() => setEditingProfile(false)}
          backdropClassName="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm sm:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full sm:max-w-4xl max-h-[min(90dvh,100%)] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
          ariaLabel={`Modifica Scheda Veicolo ${profile.plate}`}
        >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2.5 sm:hidden shrink-0" />
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                Modifica Scheda Veicolo ({profile.plate})
              </h3>
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-xl"
                aria-label="Chiudi scheda veicolo"
              >
                <X className="w-5 h-5 sm:w-4 sm:h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Marca *</span>
                <input
                  type="text"
                  required
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Modello *</span>
                <input
                  type="text"
                  required
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Targa *</span>
                <input
                  type="text"
                  required
                  value={plate}
                  onChange={(e) => setPlate(e.target.value.toUpperCase())}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 uppercase focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Anno immatricolazione</span>
                <input
                  type="text"
                  placeholder="Es. 2010"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Alimentazione</span>
                <input
                  type="text"
                  placeholder="Es. Ibrido (Benzina / GPL)"
                  value={fuelType}
                  onChange={(e) => setFuelType(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Motorizzazione / CV</span>
                <input
                  type="text"
                  placeholder="Es. 1.2 69 CV"
                  value={engine}
                  onChange={(e) => setEngine(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Chilometraggio attuale (km)</span>
                <input
                  type="number"
                  placeholder="Es. 150000"
                  value={currentKm}
                  onChange={(e) => setCurrentKm(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Serbatoio GPL (Litri)</span>
                <input
                  type="text"
                  placeholder="Es. 31.84"
                  value={lpgTankLiters}
                  onChange={(e) => setLpgTankLiters(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Serbatoio Benzina (Litri)</span>
                <input
                  type="text"
                  placeholder="Es. 35"
                  value={petrolTankLiters}
                  onChange={(e) => setPetrolTankLiters(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Marca impianto GPL</span>
                <input
                  type="text"
                  placeholder="Es. Landi Renzo / BRC"
                  value={lpgSystemBrand}
                  onChange={(e) => setLpgSystemBrand(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Scadenza bombola GPL</span>
                <input
                  type="text"
                  placeholder="GG/MM/AAAA o MM/AAAA"
                  value={lpgTankExpiry}
                  onChange={(e) => setLpgTankExpiry(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Classe Euro</span>
                <input
                  type="text"
                  placeholder="Es. Euro 4 / Euro 5"
                  value={euroClass}
                  onChange={(e) => setEuroClass(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Compagnia Assicurazione</span>
                <input
                  type="text"
                  placeholder="Es. ConTe.it"
                  value={insuranceCompany}
                  onChange={(e) => setInsuranceCompany(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Scadenza Assicurazione</span>
                <input
                  type="text"
                  placeholder="GG/MM/AAAA"
                  value={insuranceExpiry}
                  onChange={(e) => setInsuranceExpiry(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Scadenza Bollo</span>
                <input
                  type="text"
                  placeholder="GG/MM/AAAA"
                  value={bolloExpiry}
                  onChange={(e) => setBolloExpiry(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Scadenza Revisione</span>
                <input
                  type="text"
                  placeholder="GG/MM/AAAA"
                  value={revisioneExpiry}
                  onChange={(e) => setRevisioneExpiry(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>

              <div className="sm:col-span-2 lg:col-span-4 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs font-bold text-sky-700 dark:text-sky-300">
                Manutenzione Programmata &amp; Ricambi
              </div>

              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Olio Motore (Specifica)</span>
                <input
                  type="text"
                  placeholder="Es. 5W-40 ACEA C3"
                  value={oilSpec}
                  onChange={(e) => setOilSpec(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Quantità Olio (Litri)</span>
                <input
                  type="text"
                  placeholder="Es. 2.8"
                  value={oilCapacityLiters}
                  onChange={(e) => setOilCapacityLiters(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Data ultimo cambio olio</span>
                <input
                  type="text"
                  placeholder="GG/MM/AAAA"
                  value={lastOilChangeDate}
                  onChange={(e) => setLastOilChangeDate(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Km ultimo cambio olio</span>
                <input
                  type="number"
                  placeholder="Es. 142000"
                  value={lastOilChangeKm}
                  onChange={(e) => setLastOilChangeKm(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Intervallo olio (km / mesi)</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="number"
                    placeholder="15000 km"
                    value={oilIntervalKm}
                    onChange={(e) => setOilIntervalKm(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                  />
                  <input
                    type="number"
                    placeholder="12 mesi"
                    value={oilIntervalMonths}
                    onChange={(e) => setOilIntervalMonths(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                  />
                </div>
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Batteria (Ah / Spunto)</span>
                <input
                  type="text"
                  placeholder="Es. 12V 50Ah 450A"
                  value={batterySpec}
                  onChange={(e) => setBatterySpec(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Data cambio batteria</span>
                <input
                  type="text"
                  placeholder="Es. 26/11/2026"
                  value={batteryInstalledDate}
                  onChange={(e) => setBatteryInstalledDate(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Durata batteria (mesi)</span>
                <input
                  type="number"
                  placeholder="54"
                  value={batteryIntervalMonths}
                  onChange={(e) => setBatteryIntervalMonths(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Capacità batteria (%)</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  placeholder="Es. 36"
                  value={batteryCapacityPct}
                  onChange={(e) => setBatteryCapacityPct(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Data misura capacità</span>
                <input
                  type="text"
                  placeholder="Es. 26/11/2026"
                  value={batteryCapacityDate}
                  onChange={(e) => setBatteryCapacityDate(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Cinghia distribuzione (Data)</span>
                <input
                  type="text"
                  placeholder="GG/MM/AAAA"
                  value={timingBeltDate}
                  onChange={(e) => setTimingBeltDate(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Km ultima cinghia</span>
                <input
                  type="number"
                  placeholder="Es. 120000"
                  value={timingBeltKm}
                  onChange={(e) => setTimingBeltKm(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Cambio candele (Data)</span>
                <input
                  type="text"
                  placeholder="GG/MM/AAAA"
                  value={sparkPlugsDate}
                  onChange={(e) => setSparkPlugsDate(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Km ultimo cambio candele</span>
                <input
                  type="number"
                  placeholder="Es. 135000"
                  value={sparkPlugsKm}
                  onChange={(e) => setSparkPlugsKm(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Liquido freni (ultimo)</span>
                <input
                  type="text"
                  placeholder="GG/MM/AAAA"
                  value={brakeFluidDate}
                  onChange={(e) => setBrakeFluidDate(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Liquido radiatore</span>
                <input
                  type="text"
                  placeholder="GG/MM/AAAA"
                  value={coolantDate}
                  onChange={(e) => setCoolantDate(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </label>

              <div className="sm:col-span-2 lg:col-span-4 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs font-bold text-amber-700 dark:text-amber-300">
                Gomme, Codici Utili &amp; Libretto
              </div>

              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Misura Pneumatici</span>
                <input
                  type="text"
                  placeholder="Es. 175/65 R14"
                  value={tireSize}
                  onChange={(e) => setTireSize(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Pressione Pneumatici</span>
                <input
                  type="text"
                  placeholder="Es. Ant 2.2 / Post 2.1 bar"
                  value={tirePressure}
                  onChange={(e) => setTirePressure(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Codice Vernice</span>
                <input
                  type="text"
                  placeholder="Es. 249 Bianco"
                  value={paintCode}
                  onChange={(e) => setPaintCode(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Codice Autoradio / PIN</span>
                <input
                  type="text"
                  placeholder="Es. 4 cifre"
                  value={radioCode}
                  onChange={(e) => setRadioCode(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Telaio (VIN)</span>
                <input
                  type="text"
                  placeholder="ZFA169..."
                  value={vin}
                  onChange={(e) => setVin(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Seconda chiave / Code Card</span>
                <input
                  type="text"
                  placeholder="Dove si trova la chiave di scorta..."
                  value={spareKeyNote}
                  onChange={(e) => setSpareKeyNote(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1 sm:col-span-2 lg:col-span-4">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Note libretto / officina di fiducia</span>
                <input
                  type="text"
                  maxLength={240}
                  placeholder="Officina di fiducia, carro attrezzi, annotazioni..."
                  value={profileNotes}
                  onChange={(e) => setProfileNotes(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
            </div>

            <div className="px-4 sm:px-5 py-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:pb-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="min-h-[44px] sm:min-h-[38px] px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-xl"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="min-h-[44px] sm:min-h-[38px] px-5 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-xl"
              >
                {savingProfile ? 'Salvataggio...' : 'Salva dati veicolo'}
              </button>
            </div>
        </SwipeableSheet>
      )}

      {/* ==================== MODAL / BOTTOM SHEET: REGISTRA INTERVENTO ==================== */}
      {showLogForm && !readOnly && (
        <SwipeableSheet
          asForm
          mobileBreakpoint="sm"
          disabled={savingLog}
          onSubmit={handleSubmitLog}
          onDismiss={() => {
            setShowLogForm(false);
            resetLogForm();
          }}
          backdropClassName="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm sm:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full sm:max-w-2xl max-h-[min(90dvh,100%)] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
          ariaLabel={editingLogId ? 'Modifica intervento' : `Nuovo intervento ${profile.plate}`}
        >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2.5 sm:hidden shrink-0" />
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                {editingLogId ? 'Modifica intervento' : `Nuovo intervento · ${profile.plate}`}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowLogForm(false);
                  resetLogForm();
                }}
                className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-xl"
                aria-label="Chiudi modale intervento"
              >
                <X className="w-5 h-5 sm:w-4 sm:h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Categoria *</span>
                <select
                  value={lType}
                  onChange={(e) => setLType(e.target.value as CarEntryType)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
                >
                  {Object.entries(ENTRY_TYPE_META).map(([k, m]) => (
                    <option key={k} value={k}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Data *</span>
                <input
                  type="text"
                  required
                  placeholder="GG/MM/AAAA"
                  value={lDate}
                  onChange={(e) => setLDate(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Descrizione *</span>
                <input
                  type="text"
                  required
                  maxLength={80}
                  placeholder="Es. Tagliando completo olio + filtri / Cambio gomme..."
                  value={lTitle}
                  onChange={(e) => setLTitle(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Km al momento</span>
                <input
                  type="number"
                  placeholder="Es. 135400"
                  value={lKm}
                  onChange={(e) => setLKm(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Costo (€)</span>
                <input
                  type="text"
                  placeholder="Es. 145.00"
                  value={lCost}
                  onChange={(e) => setLCost(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Officina / Ente</span>
                <input
                  type="text"
                  placeholder="Es. Officina Rossi / ConTe.it..."
                  value={lWorkshop}
                  onChange={(e) => setLWorkshop(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Prossima scadenza (opz.)</span>
                <input
                  type="text"
                  placeholder="GG/MM/AAAA"
                  value={lDueDate}
                  onChange={(e) => setLDueDate(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Note dettagliate (opz.)</span>
                <input
                  type="text"
                  maxLength={240}
                  placeholder="Ricambi sostituiti, olio 5W-40, garanzia..."
                  value={lNotes}
                  onChange={(e) => setLNotes(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </label>
            </div>

            <div className="px-4 sm:px-5 py-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:pb-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowLogForm(false);
                  resetLogForm();
                }}
                className="min-h-[44px] sm:min-h-[38px] px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-xl"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={savingLog}
                className="min-h-[44px] sm:min-h-[38px] px-5 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-xl"
              >
                {savingLog ? 'Salvataggio...' : editingLogId ? 'Salva modifiche' : 'Salva intervento'}
              </button>
            </div>
        </SwipeableSheet>
      )}

      {/* Modal Elimina Documento Auto */}
      {pendingDeleteDoc && (
        <SwipeableSheet
          mobileBreakpoint="sm"
          disabled={deletingDoc}
          onDismiss={() => setPendingDeleteDoc(null)}
          backdropClassName="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 dark:bg-black/70 backdrop-blur-sm sm:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full sm:max-w-md bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-700 rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-4 animate-sheet-slide-up"
          ariaLabel={`Eliminare ${resolveDocumentDisplayFileName(
            pendingDeleteDoc.title,
            pendingDeleteDoc.fileName,
            'Documento auto'
          )}`}
        >
            <div className="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto -mt-1" />
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Eliminare &quot;
                  {resolveDocumentDisplayFileName(
                    pendingDeleteDoc.title,
                    pendingDeleteDoc.fileName,
                    'Documento auto'
                  )}
                  &quot;?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Il documento verrà rimosso dall&apos;archivio della macchina e dal vault.
                </p>
              </div>
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={deletingDoc}
                onClick={() => setPendingDeleteDoc(null)}
                className="min-h-[44px] sm:min-h-[36px] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl"
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={deletingDoc}
                onClick={() => void confirmDeleteDoc()}
                className="min-h-[44px] sm:min-h-[36px] px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-xl"
              >
                {deletingDoc ? 'Eliminazione...' : 'Elimina'}
              </button>
            </div>
        </SwipeableSheet>
      )}

      {/* Modal Elimina Log */}
      {pendingDelete && (
        <SwipeableSheet
          mobileBreakpoint="sm"
          disabled={deleting}
          onDismiss={() => setPendingDelete(null)}
          backdropClassName="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 dark:bg-black/70 backdrop-blur-sm sm:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full sm:max-w-md bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-700 rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-4 animate-sheet-slide-up"
          ariaLabel={`Eliminare ${pendingDelete.title}`}
        >
            <div className="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto -mt-1" />
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Eliminare &quot;{pendingDelete.title}&quot;?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Verrà rimossa dallo storico del veicolo ({profile.plate}).
                </p>
              </div>
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="min-h-[44px] sm:min-h-[36px] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl"
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void confirmDeleteLog()}
                className="min-h-[44px] sm:min-h-[36px] px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-xl"
              >
                {deleting ? 'Eliminazione...' : 'Elimina'}
              </button>
            </div>
        </SwipeableSheet>
      )}

      {/* Mobile Quick Action Bottom Sheet (<768px) per documenti macchina */}
      {mobileDocActionTarget && (
        <SwipeableSheet
          mobileBreakpoint="md"
          onDismiss={() => setMobileDocActionTarget(null)}
          backdropClassName="fixed inset-0 z-50 md:hidden flex items-end bg-slate-950/60 backdrop-blur-xs animate-sheet-backdrop-in"
          sheetClassName="w-full max-h-[min(85vh,100%)] overflow-y-auto bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-1.5 shadow-2xl animate-sheet-slide-up"
          ariaLabel={mobileDocActionTarget.doc.title}
        >
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-2" />

          <div className="px-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              {mobileDocActionTarget.doc.title}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
              {[
                resolveDocumentDisplayFileName(mobileDocActionTarget.doc.fileName, '', ''),
                mobileDocActionTarget.doc.fileSize
                  ? formatFileSize(mobileDocActionTarget.doc.fileSize)
                  : '',
                mobileDocActionTarget.doc.expiryDate
                  ? `Scad. ${mobileDocActionTarget.doc.expiryDate}`
                  : '',
              ]
                .filter(Boolean)
                .join(' · ') || `${mobileDocActionTarget.doc.provider} · ${profile.plate}`}
            </div>
          </div>

          {canPreviewCarDoc(mobileDocActionTarget.doc) && (
            <button
              type="button"
              onClick={() => {
                const doc = mobileDocActionTarget.doc;
                setMobileDocActionTarget(null);
                openCarDocPreview(doc);
              }}
              className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-sky-700 dark:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Eye className="w-4 h-4 shrink-0" />
              <span>
                {isPdfCarDoc(mobileDocActionTarget.doc)
                  ? 'Visualizza PDF'
                  : 'Visualizza documento'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const doc = mobileDocActionTarget.doc;
              setMobileDocActionTarget(null);
              void handleDownloadDoc(doc);
            }}
            className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" />
            <span>
              {isPdfCarDoc(mobileDocActionTarget.doc) && !readOnly
                ? 'Scarica PDF sul telefono'
                : 'Scarica sul telefono'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              const doc = mobileDocActionTarget.doc;
              setMobileDocActionTarget(null);
              setShareDocItem(buildDocumentSharePayload(doc));
            }}
            className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Share2 className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" />
            <span>Condividi</span>
          </button>

          {!readOnly && mobileDocActionTarget.slotType && (
            <button
              type="button"
              onClick={() => {
                const slotType = mobileDocActionTarget.slotType!;
                setMobileDocActionTarget(null);
                triggerUploadForSlot(slotType);
              }}
              className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Upload className="w-4 h-4 shrink-0 text-sky-600 dark:text-sky-400" />
              <span>Carica nuova versione</span>
            </button>
          )}

          {!readOnly && (
            <button
              type="button"
              onClick={() => {
                const doc = mobileDocActionTarget.doc;
                setMobileDocActionTarget(null);
                setPendingDeleteDoc(doc);
              }}
              className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>Elimina documento</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileDocActionTarget(null)}
            className="min-h-[44px] w-full rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1"
          >
            Annulla
          </button>
        </SwipeableSheet>
      )}

      {shareDocItem && (
        <ShareSheetModal
          item={shareDocItem}
          readOnly={readOnly}
          onClose={() => setShareDocItem(null)}
        />
      )}

      <DocumentPreviewModal
        target={previewDocTarget}
        onClose={() => setPreviewDocTarget(null)}
      />
      <SectionDragOverlay
        dragState={panoramicaDragState}
        visibleIds={visiblePanoramicaSections}
        sectionMetaMap={panoramicaDragMetaMap}
        initialIndex={panoramicaDragInitialIndexRef.current}
        slotPitch={panoramicaDragSlotPitch}
        getDragSlotRef={getPanoramicaDragSlotRef}
      />

      <SectionDragOverlay
        dragState={tuttoDragState}
        visibleIds={visibleTuttoSections}
        sectionMetaMap={tuttoDragMetaMap}
        initialIndex={tuttoDragInitialIndexRef.current}
        slotPitch={tuttoDragSlotPitch}
        getDragSlotRef={getTuttoDragSlotRef}
      />
    </div>
  );
}
