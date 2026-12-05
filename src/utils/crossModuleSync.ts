import {
  CarDocumentSlotType,
  CarEntryType,
  CarInsurancePolicy,
  CarLogEntry,
  CarProfile,
  HomeDocumentCategory,
  HomeDocumentRecord,
  HomeReminderRecord,
  ParsedCarStructuredData,
} from '../types/home';
import {
  buildCarDocumentRef,
  parseArticleDocumentRef,
  parseCarDocumentRef,
  parseResearchDocumentRef,
  isCarLinkedDocument,
} from './carGroceryStore';
import { inferCarDocumentSlot, parseCarDocumentText } from './carInsuranceParser';
import {
  addDurationToDate,
  computeReminderLifecycle,
  isCarInsuranceReminder,
  normalizeReminderDateIso,
} from './remindersStore';
import {
  isCedolinoDocument,
  parseRecurringDocumentRef,
} from './recurringDocuments';
import { resolveDocumentDisplayFileName } from './vaultCrypto';

export type CarDeadlineKey = NonNullable<HomeReminderRecord['sourceCarDeadlineKey']>;

export function toIsoDateSafe(raw?: string): string {
  if (!raw) return '';
  const norm = normalizeReminderDateIso(raw);
  if (norm) return norm;
  const trimmed = raw.trim();
  const mmYyyy = trimmed.match(/^(0?[1-9]|1[0-2])[/-](20\d{2})$/);
  if (mmYyyy) {
    const m = Number(mmYyyy[1]);
    const y = Number(mmYyyy[2]);
    const lastDay = new Date(y, m, 0).getDate();
    return `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  }
  return '';
}

export function toItDateSafe(raw?: string): string {
  const iso = toIsoDateSafe(raw);
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function parseIsoDateLocal(iso: string): Date | null {
  const norm = toIsoDateSafe(iso);
  if (!norm) return null;
  const [y, m, d] = norm.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 0, 0, 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function toIsoLocal(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftIsoDate(iso: string, years = 0, months = 0, days = 0): string {
  const dt = parseIsoDateLocal(iso);
  if (!dt) return iso;
  return toIsoLocal(addDurationToDate(dt, years, months, days));
}

function extractCompanyFromText(raw?: string): string | undefined {
  if (!raw) return undefined;
  const companies: [RegExp, string][] = [
    [/\bconte(?:\.it)?\b|admiral/i, 'ConTe.it'],
    [/\bprima(?:\s+assicurazioni)?\b/i, 'Prima Assicurazioni'],
    [/\bunipol(?:sai)?\b/i, 'UnipolSai'],
    [/\ballianz\b/i, 'Allianz'],
    [/\bgenerali\b/i, 'Generali'],
    [/\blinear\b/i, 'Linear'],
    [/\bgenertel\b/i, 'Genertel'],
    [/\baxa\b/i, 'AXA'],
    [/\bzurich\b/i, 'Zurich'],
    [/\bquixa\b/i, 'Quixa'],
  ];
  for (const [re, label] of companies) {
    if (re.test(raw)) return label;
  }
  return undefined;
}

export function isCarRelatedReminder(
  reminder: Pick<HomeReminderRecord, 'category' | 'title' | 'notes' | 'sourceCarDeadlineKey'>,
  carPlate?: string
): boolean {
  if (reminder.sourceCarDeadlineKey) return true;
  if (reminder.category === 'auto_manutenzione' || reminder.category === 'auto_pagamento') {
    return true;
  }
  const hay = `${reminder.title || ''} ${reminder.notes || ''}`.toLowerCase();
  const plateClean = (carPlate || 'EA218ES').replace(/[^a-z0-9]/gi, '').toLowerCase();
  if (plateClean.length >= 5 && hay.replace(/[^a-z0-9]/g, '').includes(plateClean)) {
    return true;
  }
  const hasCarSpecificKeyword =
    /\b(?:auto|panda|veicolo|rca|rc\s*auto|bollo\s*auto|revisione|gpl|bombola|gomme|pneumatici|tagliando|meccanico|officina|carrozziere|elettrauto|gommista|fiat)\b/.test(
      hay
    ) ||
    /\bmacchina\b(?!(?:\s+del\s+caff[eè]|\s+da\s+cucire|\s+fotografic|\s+per\s+))/i.test(hay);
  if (
    /\b(?:casa|abitazione|immobile|mutuo|extra\s*family|vita|animali|cane|amazon|vinted)\b/.test(
      hay
    ) &&
    !hasCarSpecificKeyword
  ) {
    return false;
  }
  return (
    /\b(?:assicurazion\w*\s*(?:auto|rca)|polizz\w*\s*(?:auto|rca)|\brca\b|\brc\s*auto\b|bollo(?:\s*auto)?(?![^.]*\b(?:casa|catastale|mutuo)\b)|tassa\s*automobil|revisione\s*(?:auto|ministeriale)|bombol\w*\s*gpl|serbatoio\s*gpl|bombol\w*\s*metano|tagliando|cambio\s*olio|filtro\s*(?:olio|aria\s*motore|abitacolo|antipolline|carburante)|candele|cinghia\s*(?:di\s*distribuzione|servizi)|batteria\s*auto|liquido\s*(?:freni|refrigerante)|olio\s*cambio|adblue|gas\s*climatizzatore|pastiglie\s*freni|dischi\s*freno|frizione|ammortizzator\w*|parabrezza|gomme|pneumatici|pressione\s*gomme|convergenza|equilibratura|spazzole\s*tergicristall\w*|tergicristall\w*|kit\s*gonfiaggio|fiat\s*panda|rinnovo\s*patente|meccanico|officina|carrozziere|elettrauto|gommista|lavaggio\s*auto)\b/i.test(
      hay
    ) || /\bmacchina\b(?!(?:\s+del\s+caff[eè]|\s+da\s+cucire|\s+fotografic|\s+per\s+))/i.test(hay)
  );
}

export function inferSmartCarCategoryForQuickReminder(
  title: string,
  notes?: string,
  carPlate?: string
): HomeReminderRecord['category'] {
  if (!isCarRelatedReminder({ category: 'altro', title, notes }, carPlate)) {
    return 'altro';
  }
  const hay = `${title} ${notes || ''}`.toLowerCase();
  if (
    /\b(?:assicuraz|polizz|rca|rc\s*auto|conte\.it|bollo|tassa\s*automobil|revisione|patente|multa|bombol\w*\s*(?:gpl|metano)|scadenza\s*(?:auto|polizza))\b/.test(
      hay
    )
  ) {
    return 'auto_pagamento';
  }
  return 'auto_manutenzione';
}

export function inferCarDeadlineKey(
  reminder: Pick<HomeReminderRecord, 'category' | 'title' | 'notes' | 'sourceCarDeadlineKey'>
): CarDeadlineKey | null {
  if (reminder.sourceCarDeadlineKey) return reminder.sourceCarDeadlineKey;
  const hay = `${reminder.title || ''} ${reminder.notes || ''}`.toLowerCase();
  if (isCarInsuranceReminder(reminder) || /\b(?:rca|polizza\s*auto|conte\.it)\b/.test(hay)) {
    return 'insurance';
  }
  if (/\bbollo\b|tassa\s*automobil/i.test(hay)) return 'bollo';
  if (/\brevisione\b/i.test(hay)) return 'revisione';
  if (/\bbombol\w*\s*(?:gpl|metano)|serbatoio\s*gpl|collaudo\s*gpl/i.test(hay)) return 'lpg_tank';
  if (/\bbatteria\b/i.test(hay) && isCarRelatedReminder(reminder)) return 'battery';
  if (/\b(?:cambio\s*olio|tagliando|filtro\s*olio)\b/i.test(hay)) return 'oil';
  if (/\b(?:distribuzione|cinghia\s*(?:di\s*)?distribuzione)\b/i.test(hay)) return 'timing_belt';
  if (/\bcandele\b/i.test(hay)) return 'spark_plugs';
  if (/\bliquido\s*freni\b/i.test(hay)) return 'brake_fluid';
  if (/\b(?:liquido\s*refrigerante|radiatore|antigelo)\b/i.test(hay)) return 'coolant';
  if (/\b(?:gomme|pneumatici|inversione|convergenza|equilibratura)\b/i.test(hay)) return 'tires';
  if (/\bpatente\b/i.test(hay)) return 'license';
  return null;
}

export function inferCarDocMetaForReminder(
  reminder: Pick<HomeReminderRecord, 'category' | 'title' | 'notes' | 'sourceCarDeadlineKey'>,
  plate = 'EA218ES'
): { slotType: CarDocumentSlotType; category: HomeDocumentCategory; referenceCode: string } {
  const cleanPlate = (plate || 'EA218ES').replace(/[^a-zA-Z0-9]/g, '').toUpperCase() || 'EA218ES';
  const key = inferCarDeadlineKey(reminder);
  const hay = `${reminder.title || ''} ${reminder.notes || ''}`.toLowerCase();
  let slotType: CarDocumentSlotType = 'altro';
  let category: HomeDocumentCategory = 'Auto & Veicoli';

  if (key === 'insurance') {
    category = 'Assicurazioni';
    slotType = /\b(?:quietanza|ricevuta|pagamento)\b/.test(hay)
      ? 'quietanza'
      : /\bcertificato\b/.test(hay)
        ? 'certificato_assicurazione'
        : /\battestato\b/.test(hay)
          ? 'attestato_rischio'
          : /\bcarta\s*verde\b/.test(hay)
            ? 'carta_verde'
            : 'polizza_contratto';
  } else if (key === 'bollo' || key === 'revisione' || key === 'lpg_tank') {
    category = 'Auto & Veicoli';
    slotType = 'libretto_circolazione';
  } else if (key === 'license') {
    category = 'Identità & Fisco';
    slotType = 'altro';
  } else {
    category = 'Auto & Veicoli';
    slotType = 'altro';
  }

  return {
    slotType,
    category,
    referenceCode: buildCarDocumentRef(slotType, cleanPlate),
  };
}

function mapDeadlineKeyToCarEntryType(
  key: CarDeadlineKey | null,
  reminder: Pick<HomeReminderRecord, 'category' | 'title'>
): CarEntryType {
  if (key === 'tires') return 'gomme';
  if (key === 'insurance' || key === 'bollo' || key === 'revisione' || key === 'lpg_tank' || key === 'license') {
    return 'scadenza';
  }
  if (reminder.category === 'auto_pagamento') return 'scadenza';
  return 'manutenzione';
}

export interface CarSyncPlanFromReminder {
  profilePatch?: Partial<CarProfile>;
  policyPatch?: Partial<CarInsurancePolicy>;
  carLogUpsert?: { id: string; payload: Omit<CarLogEntry, 'id'> };
  documentUpsert?: { id: string; isNew: boolean; payload: Omit<HomeDocumentRecord, 'id'> };
  reminderPatch?: Partial<HomeReminderRecord>;
}

export function buildCarSyncFromReminder(params: {
  reminderId: string;
  reminder: Omit<HomeReminderRecord, 'id'>;
  prevReminder?: HomeReminderRecord;
  carProfile: CarProfile;
  carPolicy: CarInsurancePolicy;
  carLogs: CarLogEntry[];
  existingDocuments?: HomeDocumentRecord[];
  skipAutoDocCreation?: boolean;
  todayIso: string;
}): CarSyncPlanFromReminder {
  const {
    reminderId,
    reminder,
    prevReminder,
    carProfile,
    carPolicy,
    carLogs,
    existingDocuments = [],
    skipAutoDocCreation = false,
    todayIso,
  } = params;
  if (!isCarRelatedReminder(reminder, carProfile.plate)) {
    return {};
  }

  const key = inferCarDeadlineKey(reminder);
  const lifecycle = computeReminderLifecycle(
    { id: reminderId, ...reminder },
    todayIso,
    carProfile.currentKm
  );
  const dueIso = lifecycle.dueDateIso;
  const dueIt = toItDateSafe(dueIso);
  const startIt = toItDateSafe(reminder.lastRenewalDate || reminder.startDate);

  const profilePatch: Partial<CarProfile> = {};
  const policyPatch: Partial<CarInsurancePolicy> = {};

  if (key === 'insurance') {
    if (dueIt && dueIt !== (carProfile.insuranceExpiry || '')) {
      profilePatch.insuranceExpiry = dueIt;
    }
    if (dueIt && dueIt !== (carPolicy.endDate || '')) {
      policyPatch.endDate = dueIt;
    }
    if (startIt && startIt !== (carPolicy.startDate || '')) {
      policyPatch.startDate = startIt;
    }
    const comp = extractCompanyFromText(`${reminder.title} ${reminder.notes || ''}`);
    if (comp) {
      if (comp !== carProfile.insuranceCompany) profilePatch.insuranceCompany = comp;
      if (comp !== carPolicy.company) policyPatch.company = comp;
    }
    if (
      typeof reminder.paidPriceEur === 'number' &&
      reminder.paidPriceEur > 0 &&
      Math.abs(reminder.paidPriceEur - carPolicy.totalPremiumEur) > 0.009
    ) {
      policyPatch.totalPremiumEur = Math.round(reminder.paidPriceEur * 100) / 100;
    }
  } else if (key === 'bollo') {
    if (dueIt && dueIt !== (carProfile.bolloExpiry || '')) {
      profilePatch.bolloExpiry = dueIt;
    }
  } else if (key === 'revisione') {
    if (dueIt && dueIt !== (carProfile.revisioneExpiry || '')) {
      profilePatch.revisioneExpiry = dueIt;
    }
  } else if (key === 'lpg_tank') {
    if (dueIt && dueIt !== (carProfile.lpgTankExpiry || '')) {
      profilePatch.lpgTankExpiry = dueIt;
    }
  } else if (key === 'oil') {
    const startDateIt = toItDateSafe(reminder.startDate);
    if (startDateIt && startDateIt !== (carProfile.lastOilChangeDate || '')) {
      profilePatch.lastOilChangeDate = startDateIt;
    }
    if (
      typeof reminder.startKm === 'number' &&
      reminder.startKm > 0 &&
      reminder.startKm !== carProfile.lastOilChangeKm
    ) {
      profilePatch.lastOilChangeKm = Math.round(reminder.startKm);
    }
    if (
      typeof reminder.intervalKm === 'number' &&
      reminder.intervalKm > 0 &&
      reminder.intervalKm !== carProfile.oilIntervalKm
    ) {
      profilePatch.oilIntervalKm = Math.round(reminder.intervalKm);
    }
    const monthsTotal = (reminder.durationYears || 0) * 12 + (reminder.durationMonths || 0);
    if (monthsTotal > 0 && monthsTotal !== carProfile.oilIntervalMonths) {
      profilePatch.oilIntervalMonths = monthsTotal;
    }
  } else if (key === 'battery') {
    const startDateIt = toItDateSafe(reminder.startDate);
    if (startDateIt && startDateIt !== (carProfile.batteryInstalledDate || '')) {
      profilePatch.batteryInstalledDate = startDateIt;
    }
    const monthsTotal = (reminder.durationYears || 0) * 12 + (reminder.durationMonths || 0);
    if (monthsTotal > 0 && monthsTotal !== carProfile.batteryIntervalMonths) {
      profilePatch.batteryIntervalMonths = monthsTotal;
    }
    if (typeof reminder.capacityPct === 'number') {
      if (reminder.capacityPct !== carProfile.batteryCapacityPct) {
        profilePatch.batteryCapacityPct = reminder.capacityPct;
      }
      const capDateIt = toItDateSafe(reminder.capacityCheckedDate || todayIso);
      if (capDateIt && capDateIt !== (carProfile.batteryCapacityDate || '')) {
        profilePatch.batteryCapacityDate = capDateIt;
      }
    }
  } else if (key === 'timing_belt') {
    const startDateIt = toItDateSafe(reminder.startDate);
    if (startDateIt && startDateIt !== (carProfile.timingBeltDate || '')) {
      profilePatch.timingBeltDate = startDateIt;
    }
    if (
      typeof reminder.startKm === 'number' &&
      reminder.startKm > 0 &&
      reminder.startKm !== carProfile.timingBeltKm
    ) {
      profilePatch.timingBeltKm = Math.round(reminder.startKm);
    }
  } else if (key === 'spark_plugs') {
    const startDateIt = toItDateSafe(reminder.startDate);
    if (startDateIt && startDateIt !== (carProfile.sparkPlugsDate || '')) {
      profilePatch.sparkPlugsDate = startDateIt;
    }
    if (
      typeof reminder.startKm === 'number' &&
      reminder.startKm > 0 &&
      reminder.startKm !== carProfile.sparkPlugsKm
    ) {
      profilePatch.sparkPlugsKm = Math.round(reminder.startKm);
    }
  } else if (key === 'brake_fluid') {
    const startDateIt = toItDateSafe(reminder.startDate);
    if (startDateIt && startDateIt !== (carProfile.brakeFluidDate || '')) {
      profilePatch.brakeFluidDate = startDateIt;
    }
  } else if (key === 'coolant') {
    const startDateIt = toItDateSafe(reminder.startDate);
    if (startDateIt && startDateIt !== (carProfile.coolantDate || '')) {
      profilePatch.coolantDate = startDateIt;
    }
  }

  let carLogUpsert: { id: string; payload: Omit<CarLogEntry, 'id'> } | undefined;
  const didRenew =
    Boolean(prevReminder) &&
    (reminder.renewalCount || 0) > (prevReminder?.renewalCount || 0);
  const didComplete = !prevReminder?.completed && Boolean(reminder.completed);
  const hasPaidAmount =
    typeof reminder.paidPriceEur === 'number' && reminder.paidPriceEur > 0;
  const isNewMaintenanceTodayOrPast =
    !prevReminder &&
    reminder.category === 'auto_manutenzione' &&
    Boolean(reminder.startDate) &&
    reminder.startDate <= todayIso;

  const eventDateIso = didRenew
    ? reminder.lastRenewalDate || reminder.startDate || todayIso
    : didComplete
      ? reminder.completedDate || todayIso
      : reminder.lastRenewalDate || reminder.startDate || todayIso;

  const cleanRemIdSlug = reminderId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  const deterministicLogId = `car_log_rem_${cleanRemIdSlug}_${eventDateIso.replace(/-/g, '')}`.slice(
    0,
    80
  );
  const existingLog =
    carLogs.find((l) => l.id === deterministicLogId) ||
    (reminder.sourceCarLogId ? carLogs.find((l) => l.id === reminder.sourceCarLogId) : undefined);

  if (
    !reminder.isQuick &&
    key !== 'license' &&
    (didRenew || didComplete || hasPaidAmount || isNewMaintenanceTodayOrPast || Boolean(existingLog))
  ) {
    const targetId = existingLog?.id || deterministicLogId;
    const eventIt = toItDateSafe(eventDateIso) || toItDateSafe(todayIso);
    const noteParts = [
      reminder.notes?.trim() || '',
      reminder.bankName?.trim() ? `Pagato con ${reminder.bankName.trim()}` : '',
      'Sincronizzato da Promemoria',
    ]
      .filter(Boolean)
      .join(' · ')
      .slice(0, 240);

    carLogUpsert = {
      id: targetId,
      payload: {
        entryType: mapDeadlineKeyToCarEntryType(key, reminder),
        title: reminder.title.trim().slice(0, 80),
        date: eventIt,
        dueDate: dueIt || undefined,
        km:
          typeof reminder.startKm === 'number' && reminder.startKm > 0
            ? Math.round(reminder.startKm)
            : existingLog?.km,
        costEur:
          typeof reminder.paidPriceEur === 'number'
            ? reminder.paidPriceEur
            : existingLog?.costEur,
        workshop: existingLog?.workshop || reminder.bankName?.trim() || undefined,
        notes: existingLog?.notes && !didRenew && !hasPaidAmount ? existingLog.notes : noteParts,
      },
    };
  }

  const reminderPatch: Partial<HomeReminderRecord> = {};
  if (key && reminder.sourceCarDeadlineKey !== key) {
    reminderPatch.sourceCarDeadlineKey = key;
  }
  if (carLogUpsert && reminder.sourceCarLogId !== carLogUpsert.id) {
    reminderPatch.sourceCarLogId = carLogUpsert.id;
  }

  let documentUpsert: { id: string; isNew: boolean; payload: Omit<HomeDocumentRecord, 'id'> } | undefined;
  const cleanPlate =
    (carProfile.plate || 'EA218ES').replace(/[^a-zA-Z0-9]/g, '').toUpperCase() || 'EA218ES';
  const linkedDoc =
    (reminder.sourceDocId
      ? existingDocuments.find((d) => d.id === reminder.sourceDocId)
      : undefined) ||
    existingDocuments.find((d) => {
      if (d.linkedReminderId !== reminderId) return false;
      const slot = parseCarDocumentRef(d.referenceCode)?.slotType;
      return slot !== 'quietanza' && slot !== 'attestato_rischio';
    });

  if (linkedDoc) {
    const linkedSlot = parseCarDocumentRef(linkedDoc.referenceCode)?.slotType;
    const isHistoricalCopy =
      linkedSlot === 'quietanza' || linkedSlot === 'attestato_rischio';
    if (!isHistoricalCopy) {
      const { id: docId, ...docRest } = linkedDoc;
      const isReminderScheduleCard =
        docId.startsWith('doc_rem_') ||
        (!linkedDoc.fileName && !linkedDoc.fileSize && !linkedDoc.cloudUrl);

      if (isReminderScheduleCard) {
        const syncedCategory: HomeDocumentCategory =
          key === 'insurance'
            ? 'Assicurazioni'
            : key === 'license'
              ? 'Identità & Fisco'
              : 'Auto & Veicoli';
        const syncedProvider = (
          key === 'insurance'
            ? extractCompanyFromText(`${reminder.title} ${reminder.notes || ''}`) ||
              carProfile.insuranceCompany ||
              'Assicurazione Auto'
            : carProfile.brand
              ? `${carProfile.brand} ${cleanPlate}`
              : `Auto ${cleanPlate}`
        ).slice(0, 80);
        const syncedTitle = reminder.title.trim().slice(0, 80);
        const syncedIssue = startIt || linkedDoc.issueDate || toItDateSafe(todayIso);
        const syncedExpiry = dueIt || linkedDoc.expiryDate;
        const syncedNotes = [
          reminder.notes?.trim() || '',
          typeof reminder.paidPriceEur === 'number' && reminder.paidPriceEur > 0
            ? `Importo: € ${reminder.paidPriceEur.toFixed(2).replace('.', ',')}`
            : '',
          'Scheda sincronizzata da Promemoria (puoi allegare PDF o ricevuta)',
        ]
          .filter(Boolean)
          .join(' · ')
          .slice(0, 180);

        if (
          linkedDoc.title !== syncedTitle ||
          linkedDoc.category !== syncedCategory ||
          linkedDoc.provider !== syncedProvider ||
          (syncedIssue || '') !== (linkedDoc.issueDate || '') ||
          (syncedExpiry || '') !== (linkedDoc.expiryDate || '') ||
          (linkedDoc.notes || '') !== syncedNotes ||
          linkedDoc.linkedReminderId !== reminderId
        ) {
          documentUpsert = {
            id: docId,
            isNew: false,
            payload: {
              ...docRest,
              title: syncedTitle,
              category: syncedCategory,
              provider: syncedProvider,
              referenceCode:
                linkedDoc.referenceCode || buildCarDocumentRef('altro', cleanPlate),
              issueDate: syncedIssue,
              expiryDate: syncedExpiry,
              linkedReminderId: reminderId,
              notes: syncedNotes,
            },
          };
        }
      } else {
        const nextExpiry = dueIt || linkedDoc.expiryDate;
        const needsLink = linkedDoc.linkedReminderId !== reminderId;
        const needsExpiryUpdate = Boolean(dueIt) && dueIt !== (linkedDoc.expiryDate || '');
        if (needsLink || needsExpiryUpdate) {
          documentUpsert = {
            id: docId,
            isNew: false,
            payload: {
              ...docRest,
              expiryDate: nextExpiry,
              linkedReminderId: reminderId,
            },
          };
        }
      }
      if (reminder.sourceDocId !== docId) {
        reminderPatch.sourceDocId = docId;
      }
    }
  } else if (
    !skipAutoDocCreation &&
    (!prevReminder || !isCarRelatedReminder(prevReminder, carProfile.plate))
  ) {
    const syncedDocId = `doc_rem_${cleanRemIdSlug}`.slice(0, 80);
    const alreadyExistsById = existingDocuments.some((d) => d.id === syncedDocId);
    const syncedCategory: HomeDocumentCategory =
      key === 'insurance'
        ? 'Assicurazioni'
        : key === 'license'
          ? 'Identità & Fisco'
          : 'Auto & Veicoli';
    const syncedProvider = (
      key === 'insurance'
        ? extractCompanyFromText(`${reminder.title} ${reminder.notes || ''}`) ||
          carProfile.insuranceCompany ||
          'Assicurazione Auto'
        : carProfile.brand
          ? `${carProfile.brand} ${cleanPlate}`
          : `Auto ${cleanPlate}`
    ).slice(0, 80);
    const syncedNotes = [
      reminder.notes?.trim() || '',
      typeof reminder.paidPriceEur === 'number' && reminder.paidPriceEur > 0
        ? `Importo: € ${reminder.paidPriceEur.toFixed(2).replace('.', ',')}`
        : '',
      'Scheda sincronizzata da Promemoria (puoi allegare PDF o ricevuta)',
    ]
      .filter(Boolean)
      .join(' · ')
      .slice(0, 180);

    documentUpsert = {
      id: syncedDocId,
      isNew: !alreadyExistsById,
      payload: {
        title: reminder.title.trim().slice(0, 80),
        category: syncedCategory,
        provider: syncedProvider,
        referenceCode: buildCarDocumentRef('altro', cleanPlate),
        issueDate: startIt || toItDateSafe(todayIso),
        expiryDate: dueIt || undefined,
        linkedReminderId: reminderId,
        pinned: false,
        notes: syncedNotes,
      },
    };
    if (reminder.sourceDocId !== syncedDocId) {
      reminderPatch.sourceDocId = syncedDocId;
    }
  }

  return {
    profilePatch: Object.keys(profilePatch).length > 0 ? profilePatch : undefined,
    policyPatch: Object.keys(policyPatch).length > 0 ? policyPatch : undefined,
    carLogUpsert,
    documentUpsert,
    reminderPatch: Object.keys(reminderPatch).length > 0 ? reminderPatch : undefined,
  };
}

function normalizeTitleKey(raw?: string): string {
  return (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(?:ea\s*218\s*es|fiat|panda|auto)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function isAnprCertificateDocument(
  doc: Pick<HomeDocumentRecord, 'title' | 'provider' | 'fileName' | 'notes' | 'referenceCode'>
): boolean {
  if (parseRecurringDocumentRef(doc.referenceCode) === 'anpr_certificati') {
    return true;
  }
  const hay = [doc.title, doc.provider, doc.fileName, doc.notes, doc.referenceCode]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return /\b(?:certificat[oi]\s+anagrafic[oi]|stato\s*di\s*famiglia|certificato\s*(?:di\s*)?residenza|certificato\s*contestuale)\b|\banpr\b/i.test(
    hay
  );
}

function inferReminderRuleForDocument(
  doc: HomeDocumentRecord,
  carPlate: string
): {
  shouldCreate: boolean;
  isCar: boolean;
  deadlineKey: CarDeadlineKey | null;
  category: HomeReminderRecord['category'];
  title: string;
  startIso: string;
  customEndIso?: string;
  durationYears: number;
  durationMonths: number;
  durationDays: number;
  leadMonths: number;
  leadDays: number;
  renewable: boolean;
} {
  const hay = [doc.title, doc.provider, doc.fileName, doc.notes, doc.referenceCode]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  const isCar = isCarLinkedDocument(doc, carPlate);
  const expiryIso = toIsoDateSafe(doc.expiryDate);
  const issueIso = toIsoDateSafe(doc.issueDate);
  const recurringRef = parseRecurringDocumentRef(doc.referenceCode);

  let deadlineKey: CarDeadlineKey | null = null;
  if (isCar) {
    if (/\b(?:assicuraz|polizz|rca|rc\s*auto|certificato\s*(?:di\s*)?assicur|attestato\s*di\s*rischio|carta\s*verde|quietanza|conte|admiral|prima\s+assicuraz)\b/.test(hay) || doc.category === 'Assicurazioni') {
      deadlineKey = 'insurance';
    } else if (/\bbollo\b|tassa\s*automobil/.test(hay)) {
      deadlineKey = 'bollo';
    } else if (/\brevisione\b/.test(hay)) {
      deadlineKey = 'revisione';
    } else if (/\b(?:bombola\s*gpl|serbatoio\s*gpl|collaudo\s*gpl|bombola\s*metano)\b/.test(hay)) {
      deadlineKey = 'lpg_tank';
    } else if (/\b(?:tagliando|cambio\s*olio|filtro\s*olio)\b/.test(hay)) {
      deadlineKey = 'oil';
    } else if (/\b(?:gomme|pneumatici)\b/.test(hay)) {
      deadlineKey = 'tires';
    } else if (/\bbatteria\b/.test(hay)) {
      deadlineKey = 'battery';
    } else if (/\bpatente\b/.test(hay)) {
      deadlineKey = 'license';
    }
  } else if (/\bpatente\b/.test(hay)) {
    deadlineKey = 'license';
  }

  let durationYears = 1;
  let durationMonths = 0;
  const durationDays = 0;
  let leadMonths = 1;
  const leadDays = 0;
  let renewable = true;
  let title = doc.title.trim();
  let category: HomeReminderRecord['category'] = 'altro';

  if (deadlineKey === 'insurance') {
    category = 'auto_pagamento';
    const comp = extractCompanyFromText(hay) || (doc.provider && doc.provider !== 'Casa' ? doc.provider : 'Auto');
    title = `Assicurazione RCA (${comp})`;
    durationYears = 1;
  } else if (deadlineKey === 'bollo') {
    category = 'auto_pagamento';
    title = `Pagamento Bollo Auto (${carPlate})`;
    durationYears = 1;
  } else if (deadlineKey === 'revisione') {
    category = 'auto_pagamento';
    title = `Revisione ministeriale (${carPlate})`;
    durationYears = 2;
    leadMonths = 2;
  } else if (deadlineKey === 'lpg_tank') {
    category = 'auto_pagamento';
    title = `Bombola GPL (${carPlate})`;
    durationYears = 10;
    leadMonths = 3;
  } else if (deadlineKey === 'oil') {
    category = 'auto_manutenzione';
    title = `Cambio olio e filtro (${carPlate})`;
    durationYears = 1;
  } else if (deadlineKey === 'tires') {
    category = 'auto_manutenzione';
    title = `Controllo / Cambio gomme (${carPlate})`;
    durationYears = 0;
    durationMonths = 6;
  } else if (deadlineKey === 'battery') {
    category = 'auto_manutenzione';
    title = `Batteria auto (${carPlate})`;
    durationYears = 4;
    durationMonths = 6;
  } else if (deadlineKey === 'license') {
    category = 'auto_pagamento';
    title = 'Rinnovo Patente di guida';
    durationYears = 10;
    leadMonths = 3;
  } else if (isCar) {
    category =
      doc.category === 'Assicurazioni' || /\b(?:multa|pagamento|tassa|scadenz)\b/.test(hay)
        ? 'auto_pagamento'
        : 'auto_manutenzione';
  } else if (doc.category === 'Assicurazioni') {
    category = 'casa_mutuo';
  } else if (doc.category === 'Casa & Mutuo') {
    category = 'casa_mutuo';
  } else if (doc.category === 'Acquisti & Garanzie') {
    category = 'reso_garanzia';
    renewable = false;
  } else if (doc.category === 'Identità & Fisco') {
    category = 'altro';
  }

  const isCedolino = recurringRef === 'cedolino' || isCedolinoDocument(doc);
  const isAnprCertificate = isAnprCertificateDocument(doc);
  const isExpiringRecurringTemplate = recurringRef === 'isee_inps';

  if (recurringRef === 'isee_inps') {
    category = 'altro';
    durationYears = 0;
    durationMonths = 0;
    leadMonths = 1;
    renewable = true;
  }

  // Only create reminders for things that actually expire or renew:
  // - NEVER for payslips (cedolini / buste paga), ANPR anagrafici, manuals, or historical tax/bank statements
  // - Only if an explicit expiryDate is provided (on non-ANPR docs) OR it's an expiring car/driving deadline OR ISEE
  const hasExplicitExpiry = Boolean(expiryIso);
  const hasGenuineCarDeadline =
    deadlineKey === 'insurance' ||
    deadlineKey === 'bollo' ||
    deadlineKey === 'revisione' ||
    deadlineKey === 'lpg_tank' ||
    deadlineKey === 'oil' ||
    deadlineKey === 'license';
  const shouldCreate =
    !isCedolino &&
    !isAnprCertificate &&
    doc.category !== 'Manuali & Istruzioni' &&
    (hasExplicitExpiry || hasGenuineCarDeadline || isExpiringRecurringTemplate);

  const startIso =
    issueIso ||
    (expiryIso
      ? shiftIsoDate(expiryIso, -durationYears, -durationMonths, -durationDays)
      : toIsoLocal(new Date()));

  const iseeDefaultEndIso =
    recurringRef === 'isee_inps' && !expiryIso ? `${startIso.slice(0, 4)}-12-31` : undefined;

  const computedCycleEnd = shiftIsoDate(startIso, durationYears, durationMonths, durationDays);
  const customEndIso =
    expiryIso && expiryIso !== computedCycleEnd
      ? expiryIso
      : iseeDefaultEndIso && iseeDefaultEndIso !== computedCycleEnd
        ? iseeDefaultEndIso
        : undefined;

  return {
    shouldCreate,
    isCar,
    deadlineKey,
    category,
    title: title.slice(0, 80),
    startIso,
    customEndIso,
    durationYears,
    durationMonths,
    durationDays,
    leadMonths,
    leadDays,
    renewable,
  };
}

export function isAutoCreatedNonExpiringDocReminder(
  reminder: HomeReminderRecord,
  documents: HomeDocumentRecord[]
): boolean {
  if (reminder.sourceCarDeadlineKey) return false;
  const linkedDoc = reminder.sourceDocId
    ? documents.find((d) => d.id === reminder.sourceDocId)
    : undefined;
  if (linkedDoc && isCedolinoDocument(linkedDoc)) {
    return true;
  }
  if (!reminder.isQuick && linkedDoc && isAnprCertificateDocument(linkedDoc)) {
    return true;
  }
  const hay = `${reminder.title} ${reminder.notes || ''}`.toLowerCase();
  if (
    !reminder.isQuick &&
    /^certificato\s+anagrafic[oi]\s+anpr(?:\s+20\d{2})?$/i.test((reminder.title || '').trim())
  ) {
    return true;
  }
  const hasAutoCreatedNote = Boolean(reminder.notes && /creato da documento:/i.test(reminder.notes));
  if (!hasAutoCreatedNote) return false;
  if (
    !reminder.isQuick &&
    /\b(?:certificat[oi]\s+anagrafic[oi]|stato\s*di\s*famiglia|certificato\s*(?:di\s*)?residenza|certificato\s*contestuale)\b|\banpr\b/i.test(
      hay
    )
  ) {
    return true;
  }
  if (linkedDoc) {
    const recId = parseRecurringDocumentRef(linkedDoc.referenceCode);
    if (
      (recId === 'cu_cud' ||
        recId === 'modello_730' ||
        recId === 'giacenza_poste' ||
        recId === 'giacenza_banca') &&
      !linkedDoc.expiryDate?.trim()
    ) {
      return true;
    }
  }
  return /\b(?:cedolino|busta\s*paga|buste\s*paga|prospetto\s*paga|statino\s*paga)\b/.test(hay);
}

export interface DocumentCrossSyncPlan {
  isCarDoc: boolean;
  enrichedDoc: Omit<HomeDocumentRecord, 'id'>;
  profilePatch?: Partial<CarProfile>;
  policyPatch?: Partial<CarInsurancePolicy>;
  reminderUpsert?: { id?: string; payload: Omit<HomeReminderRecord, 'id'> };
  extraReminderUpserts?: Array<{ id?: string; payload: Omit<HomeReminderRecord, 'id'> }>;
  carLogUpsert?: { id: string; payload: Omit<CarLogEntry, 'id'> };
  extractedSummary?: string[];
}

export function buildSyncPlanFromDocument(params: {
  docId: string;
  doc: Omit<HomeDocumentRecord, 'id'>;
  prevDoc?: HomeDocumentRecord;
  existingReminders: HomeReminderRecord[];
  existingCarLogs?: CarLogEntry[];
  carProfile: CarProfile;
  carPolicy: CarInsurancePolicy;
  todayIso: string;
  extractedText?: string;
  carData?: ParsedCarStructuredData;
  explicitReminderLinkChange?: boolean;
}): DocumentCrossSyncPlan {
  const {
    docId,
    doc,
    prevDoc,
    existingReminders,
    existingCarLogs = [],
    carProfile,
    carPolicy,
    todayIso,
    extractedText,
    carData,
    explicitReminderLinkChange = false,
  } = params;
  const fullDoc: HomeDocumentRecord = { id: docId, ...doc };
  const plate = (carProfile.plate || 'EA218ES').replace(/[^a-zA-Z0-9]/g, '').toUpperCase() || 'EA218ES';
  const isCedolino =
    parseRecurringDocumentRef(doc.referenceCode) === 'cedolino' || isCedolinoDocument(fullDoc);
  const isAnprDoc = isAnprCertificateDocument(fullDoc);
  const isCarDoc =
    !isCedolino &&
    !isAnprDoc &&
    (isCarLinkedDocument(fullDoc, plate) ||
      Boolean(carData && Object.values(carData).some((v) => v !== undefined && v !== '')));

  const enrichedDoc: Omit<HomeDocumentRecord, 'id'> = { ...doc };
  if (isCedolino || isAnprDoc) {
    enrichedDoc.expiryDate = undefined;
    enrichedDoc.linkedReminderId = undefined;
  }

  // Keep non-car internal refs (RES:/ART:/REC:) intact, while ensuring standalone car docs carry AUTO: ref
  const hasResRef = Boolean(parseResearchDocumentRef(doc.referenceCode));
  const hasArtRef = Boolean(parseArticleDocumentRef(doc.referenceCode));
  const hasRecRef = Boolean(parseRecurringDocumentRef(doc.referenceCode));
  const hasCarRef = Boolean(parseCarDocumentRef(doc.referenceCode));

  let profilePatch: Partial<CarProfile> | undefined;
  let policyPatch: Partial<CarInsurancePolicy> | undefined;
  let carLogUpsert: { id: string; payload: Omit<CarLogEntry, 'id'> } | undefined;
  let extractedSummary: string[] | undefined;

  if (isCarDoc) {
    const inferredSlot = inferCarDocumentSlot(
      doc.fileName || doc.title,
      [doc.title, doc.provider, doc.notes, extractedText || ''].filter(Boolean).join('\n'),
      doc.category === 'Assicurazioni' ? 'polizza_contratto' : 'altro'
    );
    if (!hasCarRef && !hasResRef && !hasArtRef && !hasRecRef) {
      enrichedDoc.referenceCode = buildCarDocumentRef(inferredSlot, plate);
    }

    const parsed = parseCarDocumentText(
      extractedText || [doc.title, doc.provider, doc.notes].filter(Boolean).join('\n'),
      doc.fileName || doc.title,
      inferredSlot,
      carData
    );
    if (parsed.extractedSummary.length > 0) {
      extractedSummary = parsed.extractedSummary;
    }
    if (!enrichedDoc.issueDate && parsed.issueDate) {
      enrichedDoc.issueDate = parsed.issueDate.slice(0, 20);
    }
    if (!enrichedDoc.expiryDate && parsed.expiryDate) {
      enrichedDoc.expiryDate = parsed.expiryDate.slice(0, 20);
    }

    const pPatch: Partial<CarProfile> = { ...parsed.profilePatch };
    const polPatch: Partial<CarInsurancePolicy> = { ...parsed.policyPatch };

    // Protect existing plate & never regress current odometer with older revision certs
    if (carProfile.plate && pPatch.plate && pPatch.plate !== plate) {
      delete pPatch.plate;
    }
    if (
      typeof pPatch.currentKm === 'number' &&
      typeof carProfile.currentKm === 'number' &&
      pPatch.currentKm <= carProfile.currentKm
    ) {
      delete pPatch.currentKm;
    }

    const expiryIt = toItDateSafe(enrichedDoc.expiryDate);
    const issueIt = toItDateSafe(enrichedDoc.issueDate);
    const hay = [doc.title, doc.provider, doc.fileName, doc.notes].filter(Boolean).join(' ').toLowerCase();

    if (inferredSlot === 'polizza_contratto' || inferredSlot === 'certificato_assicurazione' || inferredSlot === 'quietanza' || inferredSlot === 'attestato_rischio' || inferredSlot === 'carta_verde' || doc.category === 'Assicurazioni') {
      if (expiryIt) {
        pPatch.insuranceExpiry = expiryIt;
        polPatch.endDate = expiryIt;
      }
      if (issueIt && !polPatch.startDate) {
        polPatch.startDate = issueIt;
      }
      const comp = extractCompanyFromText(`${doc.provider} ${doc.title}`);
      if (comp) {
        pPatch.insuranceCompany = comp;
        polPatch.company = comp;
      }
    } else if (/\bbollo\b|tassa\s*automobil/.test(hay) && expiryIt) {
      pPatch.bolloExpiry = expiryIt;
    } else if (/\brevisione\b/.test(hay) && expiryIt) {
      pPatch.revisioneExpiry = expiryIt;
    } else if (/\b(?:bombola\s*gpl|serbatoio\s*gpl|collaudo\s*gpl)\b/.test(hay) && expiryIt) {
      pPatch.lpgTankExpiry = expiryIt;
    } else if (/\b(?:tagliando|cambio\s*olio)\b/.test(hay) && issueIt) {
      pPatch.lastOilChangeDate = issueIt;
    } else if (/\bbatteria\b/.test(hay) && issueIt) {
      pPatch.batteryInstalledDate = issueIt;
    }

    // Filter out no-op fields against current profile/policy
    const cleanProfilePatch: Partial<CarProfile> = {};
    for (const [k, v] of Object.entries(pPatch) as [keyof CarProfile, unknown][]) {
      if (v !== undefined && v !== '' && carProfile[k] !== v) {
        (cleanProfilePatch as Record<string, unknown>)[k] = v;
      }
    }
    const cleanPolicyPatch: Partial<CarInsurancePolicy> = {};
    for (const [k, v] of Object.entries(polPatch) as [keyof CarInsurancePolicy, unknown][]) {
      if (v !== undefined && v !== '' && carPolicy[k] !== v) {
        (cleanPolicyPatch as Record<string, unknown>)[k] = v;
      }
    }

    if (Object.keys(cleanProfilePatch).length > 0) profilePatch = cleanProfilePatch;
    if (Object.keys(cleanPolicyPatch).length > 0) policyPatch = cleanPolicyPatch;

    if (parsed.carLogDraft) {
      const cleanDocSlug = docId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
      const deterministicLogId = `car_log_doc_${cleanDocSlug}`.slice(0, 80);
      const alreadySameEvent = existingCarLogs.some(
        (l) =>
          l.id === deterministicLogId ||
          (l.date === parsed.carLogDraft!.date &&
            l.title.toLowerCase() === parsed.carLogDraft!.title.toLowerCase())
      );
      if (!alreadySameEvent) {
        carLogUpsert = {
          id: deterministicLogId,
          payload: parsed.carLogDraft,
        };
      }
    }
  }

  let reminderUpsert: { id?: string; payload: Omit<HomeReminderRecord, 'id'> } | undefined;
  const unlinkReminderUpserts: Array<{ id: string; payload: Omit<HomeReminderRecord, 'id'> }> = [];
  const wasExplicitlyUnlinked = Boolean(
    explicitReminderLinkChange &&
      !doc.linkedReminderId &&
      (prevDoc?.linkedReminderId ||
        existingReminders.some((r) => r.sourceDocId === docId || r.quietanzaDocId === docId))
  );

  if (explicitReminderLinkChange) {
    for (const rem of existingReminders) {
      if (rem.id === doc.linkedReminderId) continue;
      if (rem.sourceDocId === docId || rem.quietanzaDocId === docId) {
        const { id: oldRemId, ...oldRemRest } = rem;
        unlinkReminderUpserts.push({
          id: oldRemId,
          payload: {
            ...oldRemRest,
            ...(rem.sourceDocId === docId ? { sourceDocId: undefined } : {}),
            ...(rem.quietanzaDocId === docId
              ? {
                  quietanzaDocId: undefined,
                  quietanzaFileKey: undefined,
                  quietanzaFileName: undefined,
                  quietanzaFileMime: undefined,
                  quietanzaFileSize: undefined,
                }
              : {}),
          },
        });
      }
    }
  }

  if (!isCedolino && !isAnprDoc && !wasExplicitlyUnlinked) {
    // Sync to Promemoria only for expiring / renewable documents (or explicit manual link)
    const rule = inferReminderRuleForDocument({ ...fullDoc, ...enrichedDoc }, plate);
    let matchedReminder: HomeReminderRecord | undefined =
      (doc.linkedReminderId
        ? existingReminders.find((r) => r.id === doc.linkedReminderId)
        : undefined) ||
      existingReminders.find((r) => r.sourceDocId === docId || r.quietanzaDocId === docId);

    if (!matchedReminder && rule.deadlineKey) {
      matchedReminder = existingReminders.find(
        (r) =>
          !r.isQuick &&
          (r.sourceCarDeadlineKey === rule.deadlineKey ||
            inferCarDeadlineKey(r) === rule.deadlineKey)
      );
    }
    if (!matchedReminder && rule.shouldCreate) {
      const docKey = normalizeTitleKey(doc.title);
      if (docKey.length >= 4) {
        matchedReminder = existingReminders.find(
          (r) => !r.isQuick && normalizeTitleKey(r.title) === docKey
        );
      }
    }

    const docDatesChanged =
      !prevDoc ||
      prevDoc.expiryDate !== doc.expiryDate ||
      prevDoc.issueDate !== doc.issueDate ||
      prevDoc.title !== doc.title;

    if (matchedReminder) {
    // Update linked reminder if the document carries explicit expiry/issue changes or isn't linked yet
    const { id: remId, ...remRest } = matchedReminder;
    const isQuietanzaDoc =
      rule.deadlineKey === 'insurance' &&
      (parseCarDocumentRef(enrichedDoc.referenceCode)?.slotType === 'quietanza' ||
        /\bquietanza\b/i.test(`${doc.title} ${doc.fileName || ''}`));
    const isAttachmentFromReminder =
      Boolean(doc.linkedReminderId === remId) ||
      Boolean(parseArticleDocumentRef(doc.referenceCode)?.articleId === remId);
    const explicitExpiryIso = toIsoDateSafe(doc.expiryDate);
    const currentRemDueIso = computeReminderLifecycle(
      matchedReminder,
      todayIso,
      carProfile.currentKm
    ).dueDateIso;

    const shouldUpdateDates =
      !isAttachmentFromReminder ||
      (docDatesChanged && Boolean(explicitExpiryIso) && explicitExpiryIso !== currentRemDueIso);
    const shouldLinkSourceDoc =
      !matchedReminder.sourceDocId && !isQuietanzaDoc && !parseArticleDocumentRef(doc.referenceCode);
    const shouldAttachQuietanza =
      isQuietanzaDoc && matchedReminder.quietanzaDocId !== docId;

    if (shouldUpdateDates || shouldLinkSourceDoc || shouldAttachQuietanza) {
      const nextStart = shouldUpdateDates
        ? toIsoDateSafe(doc.issueDate) || matchedReminder.startDate || rule.startIso
        : matchedReminder.startDate;
      const computedEnd = shiftIsoDate(
        nextStart,
        matchedReminder.durationYears || rule.durationYears,
        matchedReminder.durationMonths || rule.durationMonths,
        matchedReminder.durationDays || rule.durationDays
      );
      const nextCustomEnd = shouldUpdateDates
        ? explicitExpiryIso && explicitExpiryIso !== computedEnd
          ? explicitExpiryIso
          : matchedReminder.customEndDate
        : matchedReminder.customEndDate;

      reminderUpsert = {
        id: remId,
        payload: {
          ...remRest,
          startDate: nextStart,
          customEndDate: nextCustomEnd,
          sourceDocId: isQuietanzaDoc
            ? matchedReminder.sourceDocId || docId
            : shouldLinkSourceDoc || shouldUpdateDates
              ? docId
              : matchedReminder.sourceDocId,
          sourceCarDeadlineKey:
            matchedReminder.sourceCarDeadlineKey || rule.deadlineKey || undefined,
          ...(isQuietanzaDoc
            ? {
                quietanzaDocId: docId,
                quietanzaFileKey: enrichedDoc.attachmentKey,
                quietanzaFileName: resolveDocumentDisplayFileName(
                  enrichedDoc.fileName,
                  enrichedDoc.title
                ),
                quietanzaFileMime: enrichedDoc.fileMime,
                quietanzaFileSize: enrichedDoc.fileSize,
              }
            : {}),
        },
      };
      enrichedDoc.linkedReminderId = remId;
    }
  } else if (rule.shouldCreate) {
    const isQuietanzaDoc =
      rule.deadlineKey === 'insurance' &&
      (parseCarDocumentRef(enrichedDoc.referenceCode)?.slotType === 'quietanza' ||
        /\bquietanza\b/i.test(`${doc.title} ${doc.fileName || ''}`));
    reminderUpsert = {
      payload: {
        title: rule.title,
        category: rule.category,
        startDate: rule.startIso || todayIso,
        durationYears: rule.durationYears,
        durationMonths: rule.durationMonths,
        durationDays: rule.durationDays,
        customEndDate: rule.customEndIso,
        trackKm: rule.deadlineKey === 'oil' ? true : undefined,
        startKm: rule.deadlineKey === 'oil' ? carProfile.currentKm : undefined,
        intervalKm: rule.deadlineKey === 'oil' ? carProfile.oilIntervalKm || 15000 : undefined,
        notifyEnabled: true,
        leadMonths: rule.leadMonths,
        leadDays: rule.leadDays,
        notifyEmail: true,
        notifyWhatsapp: rule.isCar,
        renewable: rule.renewable,
        completed: false,
        renewalCount: 0,
        notes: [
          doc.provider && doc.provider !== 'Casa' ? `Ente: ${doc.provider}` : '',
          `Creato da documento: ${doc.title}`,
        ]
          .filter(Boolean)
          .join(' · ')
          .slice(0, 240),
        sourceDocId: docId,
        sourceCarDeadlineKey: rule.deadlineKey || undefined,
        ...(isQuietanzaDoc
          ? {
              quietanzaDocId: docId,
              quietanzaFileKey: enrichedDoc.attachmentKey,
              quietanzaFileName: resolveDocumentDisplayFileName(
                enrichedDoc.fileName,
                enrichedDoc.title
              ),
              quietanzaFileMime: enrichedDoc.fileMime,
              quietanzaFileSize: enrichedDoc.fileSize,
            }
          : {}),
      },
    };
  }
  }

  let extraReminderUpserts:
    | Array<{ id?: string; payload: Omit<HomeReminderRecord, 'id'> }>
    | undefined;
  if (isCarDoc && (profilePatch || policyPatch)) {
    const nextProfileState: Omit<CarProfile, 'id'> = {
      ...carProfile,
      ...(profilePatch || {}),
    };
    const nextPolicyState: CarInsurancePolicy = {
      ...carPolicy,
      ...(policyPatch || {}),
    };
    const primaryKey = reminderUpsert?.payload.sourceCarDeadlineKey;
    const primaryId = reminderUpsert?.id;
    const secondary = buildRemindersSyncFromCarUpdate({
      prevProfile: carProfile,
      nextProfile: nextProfileState,
      prevPolicy: carPolicy,
      nextPolicy: nextPolicyState,
      existingReminders,
      todayIso,
    }).filter((u) => {
      if (primaryId && u.id && u.id === primaryId) return false;
      if (primaryKey && u.payload.sourceCarDeadlineKey === primaryKey) return false;
      return true;
    });
    if (secondary.length > 0) {
      extraReminderUpserts = secondary.map((u) => ({
        ...u,
        payload: {
          ...u.payload,
          sourceDocId: u.payload.sourceDocId || docId,
        },
      }));
    }
  }

  if (unlinkReminderUpserts.length > 0) {
    const merged = [...(extraReminderUpserts || [])];
    for (const u of unlinkReminderUpserts) {
      if (reminderUpsert?.id === u.id) continue;
      if (merged.some((existing) => existing.id === u.id)) continue;
      merged.push(u);
    }
    extraReminderUpserts = merged;
  }

  return {
    isCarDoc,
    enrichedDoc,
    profilePatch,
    policyPatch,
    reminderUpsert,
    extraReminderUpserts,
    carLogUpsert,
    extractedSummary,
  };
}

export function buildRemindersSyncFromCarUpdate(params: {
  prevProfile?: CarProfile;
  nextProfile: Omit<CarProfile, 'id'>;
  prevPolicy?: CarInsurancePolicy;
  nextPolicy: CarInsurancePolicy;
  existingReminders: HomeReminderRecord[];
  todayIso: string;
}): Array<{ id?: string; payload: Omit<HomeReminderRecord, 'id'> }> {
  const { prevProfile, nextProfile, prevPolicy, nextPolicy, existingReminders, todayIso } = params;
  const upserts: Array<{ id?: string; payload: Omit<HomeReminderRecord, 'id'> }> = [];
  const plate = (nextProfile.plate || 'EA218ES').toUpperCase();

  const findExistingByKey = (key: CarDeadlineKey) =>
    existingReminders.find(
      (r) => !r.isQuick && (r.sourceCarDeadlineKey === key || inferCarDeadlineKey(r) === key)
    );

  // 1. Insurance RCA
  const nextInsEnd = toIsoDateSafe(nextProfile.insuranceExpiry || nextPolicy.endDate);
  const prevInsEnd = toIsoDateSafe(prevProfile?.insuranceExpiry || prevPolicy?.endDate);
  const nextPolStart = toIsoDateSafe(nextPolicy.startDate);
  const prevPolStart = toIsoDateSafe(prevPolicy?.startDate);
  const insChanged =
    nextInsEnd !== prevInsEnd ||
    nextPolStart !== prevPolStart ||
    nextPolicy.totalPremiumEur !== prevPolicy?.totalPremiumEur ||
    (nextProfile.insuranceCompany || nextPolicy.company) !==
      (prevProfile?.insuranceCompany || prevPolicy?.company);

  if (nextInsEnd && insChanged) {
    const existing = findExistingByKey('insurance');
    const startIso = nextPolStart || shiftIsoDate(nextInsEnd, -1, 0, 0);
    const defaultDue = shiftIsoDate(startIso, 1, 0, 0);
    const company = nextProfile.insuranceCompany || nextPolicy.company || 'ConTe.it';
    if (existing) {
      const { id, ...rest } = existing;
      upserts.push({
        id,
        payload: {
          ...rest,
          startDate: startIso,
          durationYears: 1,
          durationMonths: 0,
          durationDays: 0,
          customEndDate: nextInsEnd !== defaultDue ? nextInsEnd : undefined,
          paidPriceEur: nextPolicy.totalPremiumEur || rest.paidPriceEur,
          sourceCarDeadlineKey: 'insurance',
        },
      });
    } else {
      upserts.push({
        payload: {
          title: `Assicurazione RCA (${company})`,
          category: 'auto_pagamento',
          startDate: startIso,
          durationYears: 1,
          durationMonths: 0,
          durationDays: 0,
          customEndDate: nextInsEnd !== defaultDue ? nextInsEnd : undefined,
          paidPriceEur: nextPolicy.totalPremiumEur || undefined,
          notifyEnabled: true,
          leadMonths: 1,
          leadDays: 0,
          notifyEmail: true,
          notifyWhatsapp: true,
          renewable: true,
          completed: false,
          renewalCount: 0,
          sourceCarDeadlineKey: 'insurance',
          notes: 'Sincronizzato da scheda Macchina',
        },
      });
    }
  }

  // 2. Bollo
  const nextBollo = toIsoDateSafe(nextProfile.bolloExpiry);
  const prevBollo = toIsoDateSafe(prevProfile?.bolloExpiry);
  if (nextBollo && nextBollo !== prevBollo) {
    const existing = findExistingByKey('bollo');
    const startIso = shiftIsoDate(nextBollo, -1, 0, 0);
    if (existing) {
      const { id, ...rest } = existing;
      upserts.push({
        id,
        payload: {
          ...rest,
          startDate: startIso,
          durationYears: 1,
          durationMonths: 0,
          durationDays: 0,
          customEndDate: undefined,
          sourceCarDeadlineKey: 'bollo',
        },
      });
    } else {
      upserts.push({
        payload: {
          title: `Pagamento Bollo Auto (${plate})`,
          category: 'auto_pagamento',
          startDate: startIso,
          durationYears: 1,
          durationMonths: 0,
          durationDays: 0,
          notifyEnabled: true,
          leadMonths: 1,
          leadDays: 0,
          notifyEmail: true,
          notifyWhatsapp: false,
          renewable: true,
          completed: false,
          renewalCount: 0,
          sourceCarDeadlineKey: 'bollo',
          notes: 'Sincronizzato da scheda Macchina',
        },
      });
    }
  }

  // 3. Revisione
  const nextRev = toIsoDateSafe(nextProfile.revisioneExpiry);
  const prevRev = toIsoDateSafe(prevProfile?.revisioneExpiry);
  if (nextRev && nextRev !== prevRev) {
    const existing = findExistingByKey('revisione');
    const startIso = shiftIsoDate(nextRev, -2, 0, 0);
    if (existing) {
      const { id, ...rest } = existing;
      upserts.push({
        id,
        payload: {
          ...rest,
          startDate: startIso,
          durationYears: 2,
          durationMonths: 0,
          durationDays: 0,
          customEndDate: undefined,
          sourceCarDeadlineKey: 'revisione',
        },
      });
    } else {
      upserts.push({
        payload: {
          title: `Revisione ministeriale (${plate})`,
          category: 'auto_pagamento',
          startDate: startIso,
          durationYears: 2,
          durationMonths: 0,
          durationDays: 0,
          notifyEnabled: true,
          leadMonths: 2,
          leadDays: 0,
          notifyEmail: true,
          notifyWhatsapp: true,
          renewable: true,
          completed: false,
          renewalCount: 0,
          sourceCarDeadlineKey: 'revisione',
          notes: 'Sincronizzato da scheda Macchina',
        },
      });
    }
  }

  // 4. Bombola GPL
  const nextLpg = toIsoDateSafe(nextProfile.lpgTankExpiry);
  const prevLpg = toIsoDateSafe(prevProfile?.lpgTankExpiry);
  if (nextLpg && nextLpg !== prevLpg) {
    const existing = findExistingByKey('lpg_tank');
    const startIso = shiftIsoDate(nextLpg, -10, 0, 0);
    if (existing) {
      const { id, ...rest } = existing;
      upserts.push({
        id,
        payload: {
          ...rest,
          startDate: startIso,
          durationYears: 10,
          durationMonths: 0,
          durationDays: 0,
          customEndDate: undefined,
          sourceCarDeadlineKey: 'lpg_tank',
        },
      });
    } else {
      upserts.push({
        payload: {
          title: `Bombola GPL (${plate})`,
          category: 'auto_pagamento',
          startDate: startIso,
          durationYears: 10,
          durationMonths: 0,
          durationDays: 0,
          notifyEnabled: true,
          leadMonths: 3,
          leadDays: 0,
          notifyEmail: true,
          notifyWhatsapp: true,
          renewable: true,
          completed: false,
          renewalCount: 0,
          sourceCarDeadlineKey: 'lpg_tank',
          notes: 'Sostituzione/collaudo decennale serbatoio GPL · Sincronizzato da Macchina',
        },
      });
    }
  }

  // 5. Oil change
  const nextOilIso = toIsoDateSafe(nextProfile.lastOilChangeDate);
  const prevOilIso = toIsoDateSafe(prevProfile?.lastOilChangeDate);
  if (
    nextOilIso &&
    (nextOilIso !== prevOilIso ||
      nextProfile.lastOilChangeKm !== prevProfile?.lastOilChangeKm ||
      nextProfile.oilIntervalMonths !== prevProfile?.oilIntervalMonths)
  ) {
    const existing = findExistingByKey('oil');
    const months = nextProfile.oilIntervalMonths || 12;
    const years = Math.floor(months / 12);
    const remMonths = months % 12;
    if (existing) {
      const { id, ...rest } = existing;
      upserts.push({
        id,
        payload: {
          ...rest,
          startDate: nextOilIso,
          durationYears: years,
          durationMonths: remMonths,
          durationDays: 0,
          trackKm: true,
          startKm: nextProfile.lastOilChangeKm ?? rest.startKm,
          intervalKm: nextProfile.oilIntervalKm ?? rest.intervalKm ?? 15000,
          sourceCarDeadlineKey: 'oil',
        },
      });
    } else {
      upserts.push({
        payload: {
          title: `Cambio olio e filtro (${plate})`,
          category: 'auto_manutenzione',
          startDate: nextOilIso,
          durationYears: years,
          durationMonths: remMonths,
          durationDays: 0,
          trackKm: true,
          startKm: nextProfile.lastOilChangeKm ?? nextProfile.currentKm,
          intervalKm: nextProfile.oilIntervalKm || 15000,
          notifyEnabled: true,
          leadMonths: 1,
          leadDays: 0,
          notifyEmail: true,
          notifyWhatsapp: false,
          renewable: true,
          completed: false,
          renewalCount: 0,
          sourceCarDeadlineKey: 'oil',
          notes: 'Sincronizzato da scheda Macchina',
        },
      });
    }
  }

  // 6. Battery
  const nextBatIso = toIsoDateSafe(nextProfile.batteryInstalledDate);
  const prevBatIso = toIsoDateSafe(prevProfile?.batteryInstalledDate);
  const capChanged =
    nextProfile.batteryCapacityPct !== prevProfile?.batteryCapacityPct ||
    nextProfile.batteryCapacityDate !== prevProfile?.batteryCapacityDate;
  if ((nextBatIso && nextBatIso !== prevBatIso) || (capChanged && typeof nextProfile.batteryCapacityPct === 'number')) {
    const existing = findExistingByKey('battery');
    const months = nextProfile.batteryIntervalMonths || 54;
    const years = Math.floor(months / 12);
    const remMonths = months % 12;
    if (existing) {
      const { id, ...rest } = existing;
      upserts.push({
        id,
        payload: {
          ...rest,
          startDate: nextBatIso || rest.startDate,
          durationYears: nextBatIso ? years : rest.durationYears,
          durationMonths: nextBatIso ? remMonths : rest.durationMonths,
          capacityPct: nextProfile.batteryCapacityPct ?? rest.capacityPct,
          capacityCheckedDate:
            toIsoDateSafe(nextProfile.batteryCapacityDate) || rest.capacityCheckedDate || todayIso,
          sourceCarDeadlineKey: 'battery',
        },
      });
    } else if (nextBatIso || typeof nextProfile.batteryCapacityPct === 'number') {
      upserts.push({
        payload: {
          title: `Batteria auto (${plate})`,
          category: 'auto_manutenzione',
          startDate: nextBatIso || todayIso,
          durationYears: years,
          durationMonths: remMonths,
          durationDays: 0,
          capacityPct: nextProfile.batteryCapacityPct,
          capacityCheckedDate: toIsoDateSafe(nextProfile.batteryCapacityDate) || todayIso,
          notifyEnabled: true,
          leadMonths: 2,
          leadDays: 0,
          notifyEmail: true,
          notifyWhatsapp: false,
          renewable: true,
          completed: false,
          renewalCount: 0,
          sourceCarDeadlineKey: 'battery',
          notes: 'Sincronizzato da scheda Macchina',
        },
      });
    }
  }

  // 7. Timing Belt
  const nextBeltIso = toIsoDateSafe(nextProfile.timingBeltDate);
  const prevBeltIso = toIsoDateSafe(prevProfile?.timingBeltDate);
  if (
    nextBeltIso &&
    (nextBeltIso !== prevBeltIso || nextProfile.timingBeltKm !== prevProfile?.timingBeltKm)
  ) {
    const existing = findExistingByKey('timing_belt');
    if (existing) {
      const { id, ...rest } = existing;
      upserts.push({
        id,
        payload: {
          ...rest,
          startDate: nextBeltIso,
          startKm: nextProfile.timingBeltKm ?? rest.startKm,
          sourceCarDeadlineKey: 'timing_belt',
        },
      });
    } else {
      upserts.push({
        payload: {
          title: `Cinghia di distribuzione (${plate})`,
          category: 'auto_manutenzione',
          startDate: nextBeltIso,
          durationYears: 5,
          durationMonths: 0,
          durationDays: 0,
          trackKm: true,
          startKm: nextProfile.timingBeltKm ?? nextProfile.currentKm,
          intervalKm: 100000,
          notifyEnabled: true,
          leadMonths: 2,
          leadDays: 0,
          notifyEmail: true,
          notifyWhatsapp: false,
          renewable: true,
          completed: false,
          renewalCount: 0,
          sourceCarDeadlineKey: 'timing_belt',
          notes: 'Sincronizzato da scheda Macchina',
        },
      });
    }
  }

  // 8. Spark Plugs
  const nextPlugsIso = toIsoDateSafe(nextProfile.sparkPlugsDate);
  const prevPlugsIso = toIsoDateSafe(prevProfile?.sparkPlugsDate);
  if (
    nextPlugsIso &&
    (nextPlugsIso !== prevPlugsIso || nextProfile.sparkPlugsKm !== prevProfile?.sparkPlugsKm)
  ) {
    const existing = findExistingByKey('spark_plugs');
    if (existing) {
      const { id, ...rest } = existing;
      upserts.push({
        id,
        payload: {
          ...rest,
          startDate: nextPlugsIso,
          startKm: nextProfile.sparkPlugsKm ?? rest.startKm,
          sourceCarDeadlineKey: 'spark_plugs',
        },
      });
    } else {
      upserts.push({
        payload: {
          title: `Cambio candele (${plate})`,
          category: 'auto_manutenzione',
          startDate: nextPlugsIso,
          durationYears: 3,
          durationMonths: 0,
          durationDays: 0,
          trackKm: true,
          startKm: nextProfile.sparkPlugsKm ?? nextProfile.currentKm,
          intervalKm: 40000,
          notifyEnabled: true,
          leadMonths: 1,
          leadDays: 0,
          notifyEmail: true,
          notifyWhatsapp: false,
          renewable: true,
          completed: false,
          renewalCount: 0,
          sourceCarDeadlineKey: 'spark_plugs',
          notes: 'Sincronizzato da scheda Macchina',
        },
      });
    }
  }

  // 9. Brake Fluid
  const nextBrakeIso = toIsoDateSafe(nextProfile.brakeFluidDate);
  const prevBrakeIso = toIsoDateSafe(prevProfile?.brakeFluidDate);
  if (nextBrakeIso && nextBrakeIso !== prevBrakeIso) {
    const existing = findExistingByKey('brake_fluid');
    if (existing) {
      const { id, ...rest } = existing;
      upserts.push({
        id,
        payload: {
          ...rest,
          startDate: nextBrakeIso,
          sourceCarDeadlineKey: 'brake_fluid',
        },
      });
    } else {
      upserts.push({
        payload: {
          title: `Liquido freni (${plate})`,
          category: 'auto_manutenzione',
          startDate: nextBrakeIso,
          durationYears: 2,
          durationMonths: 0,
          durationDays: 0,
          notifyEnabled: true,
          leadMonths: 1,
          leadDays: 0,
          notifyEmail: true,
          notifyWhatsapp: false,
          renewable: true,
          completed: false,
          renewalCount: 0,
          sourceCarDeadlineKey: 'brake_fluid',
          notes: 'Sincronizzato da scheda Macchina',
        },
      });
    }
  }

  // 10. Coolant
  const nextCoolantIso = toIsoDateSafe(nextProfile.coolantDate);
  const prevCoolantIso = toIsoDateSafe(prevProfile?.coolantDate);
  if (nextCoolantIso && nextCoolantIso !== prevCoolantIso) {
    const existing = findExistingByKey('coolant');
    if (existing) {
      const { id, ...rest } = existing;
      upserts.push({
        id,
        payload: {
          ...rest,
          startDate: nextCoolantIso,
          sourceCarDeadlineKey: 'coolant',
        },
      });
    } else {
      upserts.push({
        payload: {
          title: `Liquido refrigerante (${plate})`,
          category: 'auto_manutenzione',
          startDate: nextCoolantIso,
          durationYears: 4,
          durationMonths: 0,
          durationDays: 0,
          notifyEnabled: true,
          leadMonths: 1,
          leadDays: 0,
          notifyEmail: true,
          notifyWhatsapp: false,
          renewable: true,
          completed: false,
          renewalCount: 0,
          sourceCarDeadlineKey: 'coolant',
          notes: 'Sincronizzato da scheda Macchina',
        },
      });
    }
  }

  return upserts;
}

export function buildSyncFromCarLog(params: {
  logId: string;
  entry: Omit<CarLogEntry, 'id'>;
  carProfile: CarProfile;
  existingReminders: HomeReminderRecord[];
  todayIso: string;
}): {
  profilePatch?: Partial<CarProfile>;
  reminderUpsert?: { id?: string; payload: Omit<HomeReminderRecord, 'id'> };
} {
  const { logId, entry, carProfile, existingReminders, todayIso } = params;
  const hay = `${entry.title} ${entry.notes || ''}`.toLowerCase();
  const dateIso = toIsoDateSafe(entry.date) || todayIso;
  const dueIso = toIsoDateSafe(entry.dueDate);
  const dueIt = toItDateSafe(dueIso);
  const dateIt = toItDateSafe(dateIso);
  const plate = (carProfile.plate || 'EA218ES').toUpperCase();

  const profilePatch: Partial<CarProfile> = {};
  let deadlineKey: CarDeadlineKey | null = null;
  if (/\b(?:assicuraz|rca|polizza)\b/.test(hay)) {
    deadlineKey = 'insurance';
    if (dueIt) profilePatch.insuranceExpiry = dueIt;
  } else if (/\bbollo\b/.test(hay)) {
    deadlineKey = 'bollo';
    if (dueIt) profilePatch.bolloExpiry = dueIt;
  } else if (/\brevisione\b/.test(hay)) {
    deadlineKey = 'revisione';
    if (dueIt) profilePatch.revisioneExpiry = dueIt;
  } else if (/\b(?:bombola\s*gpl|serbatoio\s*gpl|collaudo\s*gpl)\b/.test(hay)) {
    deadlineKey = 'lpg_tank';
    if (dueIt) profilePatch.lpgTankExpiry = dueIt;
  } else if (/\b(?:tagliando|cambio\s*olio|olio\s*motore)\b/.test(hay)) {
    deadlineKey = 'oil';
    if (dateIt) profilePatch.lastOilChangeDate = dateIt;
    if (typeof entry.km === 'number' && entry.km > 0) profilePatch.lastOilChangeKm = entry.km;
  } else if (/\bbatteria\b/.test(hay)) {
    deadlineKey = 'battery';
    if (dateIt) profilePatch.batteryInstalledDate = dateIt;
  } else if (/\bdistribuzione\b/.test(hay)) {
    deadlineKey = 'timing_belt';
    if (dateIt) profilePatch.timingBeltDate = dateIt;
    if (typeof entry.km === 'number' && entry.km > 0) profilePatch.timingBeltKm = entry.km;
  } else if (/\bcandele\b/.test(hay)) {
    deadlineKey = 'spark_plugs';
    if (dateIt) profilePatch.sparkPlugsDate = dateIt;
    if (typeof entry.km === 'number' && entry.km > 0) profilePatch.sparkPlugsKm = entry.km;
  } else if (/\bliquido\s*freni\b/.test(hay)) {
    deadlineKey = 'brake_fluid';
    if (dateIt) profilePatch.brakeFluidDate = dateIt;
  } else if (/\b(?:refrigerante|radiatore)\b/.test(hay)) {
    deadlineKey = 'coolant';
    if (dateIt) profilePatch.coolantDate = dateIt;
  } else if (entry.entryType === 'gomme' || /\b(?:gomme|pneumatici)\b/.test(hay)) {
    deadlineKey = 'tires';
  }

  let reminderUpsert: { id?: string; payload: Omit<HomeReminderRecord, 'id'> } | undefined;
  const shouldSyncReminder =
    Boolean(dueIso) ||
    (deadlineKey !== null &&
      ['insurance', 'bollo', 'revisione', 'lpg_tank', 'oil', 'battery', 'tires'].includes(
        deadlineKey
      ));

  if (shouldSyncReminder) {
    const existing =
      existingReminders.find((r) => r.sourceCarLogId === logId) ||
      (deadlineKey
        ? existingReminders.find(
            (r) => !r.isQuick && (r.sourceCarDeadlineKey === deadlineKey || inferCarDeadlineKey(r) === deadlineKey)
          )
        : undefined);

    const defaultYears =
      deadlineKey === 'lpg_tank'
        ? 10
        : deadlineKey === 'revisione'
          ? 2
          : deadlineKey === 'battery'
            ? 4
            : deadlineKey === 'tires'
              ? 0
              : 1;
    const defaultMonths = deadlineKey === 'battery' ? 6 : deadlineKey === 'tires' ? 6 : 0;
    const computedEnd = shiftIsoDate(dateIso, defaultYears, defaultMonths, 0);

    if (existing) {
      const { id, ...rest } = existing;
      reminderUpsert = {
        id,
        payload: {
          ...rest,
          startDate: dateIso,
          customEndDate: dueIso && dueIso !== computedEnd ? dueIso : rest.customEndDate,
          startKm:
            typeof entry.km === 'number' && entry.km > 0 && rest.trackKm
              ? entry.km
              : rest.startKm,
          paidPriceEur:
            typeof entry.costEur === 'number' ? entry.costEur : rest.paidPriceEur,
          completed: false,
          completedDate: undefined,
          sourceCarDeadlineKey: rest.sourceCarDeadlineKey || deadlineKey || undefined,
          sourceCarLogId: logId,
        },
      };
    } else if (dueIso || deadlineKey) {
      reminderUpsert = {
        payload: {
          title: `${entry.title.trim()} (${plate})`.slice(0, 80),
          category:
            entry.entryType === 'scadenza' ? 'auto_pagamento' : 'auto_manutenzione',
          startDate: dateIso,
          durationYears: defaultYears,
          durationMonths: defaultMonths,
          durationDays: 0,
          customEndDate: dueIso && dueIso !== computedEnd ? dueIso : undefined,
          trackKm: deadlineKey === 'oil' ? true : undefined,
          startKm: deadlineKey === 'oil' ? entry.km : undefined,
          intervalKm: deadlineKey === 'oil' ? carProfile.oilIntervalKm || 15000 : undefined,
          paidPriceEur: entry.costEur,
          notifyEnabled: true,
          leadMonths: 1,
          leadDays: 0,
          notifyEmail: true,
          notifyWhatsapp: entry.entryType === 'scadenza',
          renewable: true,
          completed: false,
          renewalCount: 0,
          sourceCarDeadlineKey: deadlineKey || undefined,
          sourceCarLogId: logId,
          notes: [
            entry.workshop ? `Officina: ${entry.workshop}` : '',
            entry.notes || 'Sincronizzato da intervento Macchina',
          ]
            .filter(Boolean)
            .join(' · ')
            .slice(0, 240),
        },
      };
    }
  }

  return {
    profilePatch: Object.keys(profilePatch).length > 0 ? profilePatch : undefined,
    reminderUpsert,
  };
}
