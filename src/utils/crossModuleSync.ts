import {
  CarDocumentSlotType,
  CarEntryType,
  CarInsurancePolicy,
  CarLogEntry,
  CarProfile,
  HomeDocumentCategory,
  HomeDocumentRecord,
  HomeReminderRecord,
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
import { parseRecurringDocumentRef } from './recurringDocuments';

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
  if (
    /\b(?:casa|abitazione|immobile|mutuo|extra\s*family|vita|animali|cane|amazon|vinted)\b/.test(
      hay
    ) &&
    !/\b(?:auto|panda|veicolo|rca|bollo|revisione|gpl|bombola|gomme|pneumatici|tagliando)\b/.test(
      hay
    )
  ) {
    return false;
  }
  return /\b(?:assicurazion\w*\s*(?:auto|rca)|polizz\w*\s*(?:auto|rca)|\brca\b|bollo\s*auto|revisione\s*(?:auto|ministeriale)|bombol\w*\s*gpl|serbatoio\s*gpl|bombol\w*\s*metano|tagliando|cambio\s*olio|filtro\s*(?:olio|aria\s*motore|abitacolo|antipolline|carburante)|candele|cinghia\s*(?:di\s*distribuzione|servizi)|batteria\s*auto|liquido\s*(?:freni|refrigerante)|olio\s*cambio|adblue|gas\s*climatizzatore|pastiglie\s*freni|dischi\s*freno|gomme|pneumatici|convergenza|equilibratura|spazzole\s*tergicristallo|kit\s*gonfiaggio|fiat\s*panda|rinnovo\s*patente)\b/i.test(
    hay
  );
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
}

export function buildCarSyncFromReminder(params: {
  reminderId: string;
  reminder: Omit<HomeReminderRecord, 'id'>;
  prevReminder?: HomeReminderRecord;
  carProfile: CarProfile;
  carPolicy: CarInsurancePolicy;
  carLogs: CarLogEntry[];
  todayIso: string;
}): CarSyncPlanFromReminder {
  const { reminderId, reminder, prevReminder, carProfile, carPolicy, carLogs, todayIso } = params;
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

  return {
    profilePatch: Object.keys(profilePatch).length > 0 ? profilePatch : undefined,
    policyPatch: Object.keys(policyPatch).length > 0 ? policyPatch : undefined,
    carLogUpsert,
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

  // Never create spurious reminders for plain product manuals / generic docs without an expiry date
  const isPeriodicCategory =
    deadlineKey !== null ||
    Boolean(recurringRef) ||
    doc.category === 'Assicurazioni';
  const hasExplicitExpiry = Boolean(expiryIso);
  const shouldCreate =
    (hasExplicitExpiry && doc.category !== 'Manuali & Istruzioni') ||
    (isPeriodicCategory &&
      (deadlineKey === 'insurance' ||
        deadlineKey === 'bollo' ||
        deadlineKey === 'revisione' ||
        deadlineKey === 'lpg_tank' ||
        deadlineKey === 'oil' ||
        deadlineKey === 'license' ||
        Boolean(recurringRef)));

  const startIso =
    issueIso ||
    (expiryIso
      ? shiftIsoDate(expiryIso, -durationYears, -durationMonths, -durationDays)
      : toIsoLocal(new Date()));

  const computedCycleEnd = shiftIsoDate(startIso, durationYears, durationMonths, durationDays);
  const customEndIso =
    expiryIso && expiryIso !== computedCycleEnd ? expiryIso : undefined;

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

export interface DocumentCrossSyncPlan {
  isCarDoc: boolean;
  enrichedDoc: Omit<HomeDocumentRecord, 'id'>;
  profilePatch?: Partial<CarProfile>;
  policyPatch?: Partial<CarInsurancePolicy>;
  reminderUpsert?: { id?: string; payload: Omit<HomeReminderRecord, 'id'> };
}

export function buildSyncPlanFromDocument(params: {
  docId: string;
  doc: Omit<HomeDocumentRecord, 'id'>;
  prevDoc?: HomeDocumentRecord;
  existingReminders: HomeReminderRecord[];
  carProfile: CarProfile;
  carPolicy: CarInsurancePolicy;
  todayIso: string;
  extractedText?: string;
}): DocumentCrossSyncPlan {
  const { docId, doc, prevDoc, existingReminders, carProfile, carPolicy, todayIso, extractedText } =
    params;
  const fullDoc: HomeDocumentRecord = { id: docId, ...doc };
  const plate = (carProfile.plate || 'EA218ES').replace(/[^a-zA-Z0-9]/g, '').toUpperCase() || 'EA218ES';
  const isCarDoc = isCarLinkedDocument(fullDoc, plate);

  const enrichedDoc: Omit<HomeDocumentRecord, 'id'> = { ...doc };

  // Keep non-car internal refs (RES:/ART:/REC:) intact, while ensuring standalone car docs carry AUTO: ref
  const hasResRef = Boolean(parseResearchDocumentRef(doc.referenceCode));
  const hasArtRef = Boolean(parseArticleDocumentRef(doc.referenceCode));
  const hasRecRef = Boolean(parseRecurringDocumentRef(doc.referenceCode));
  const hasCarRef = Boolean(parseCarDocumentRef(doc.referenceCode));

  let profilePatch: Partial<CarProfile> | undefined;
  let policyPatch: Partial<CarInsurancePolicy> | undefined;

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
      inferredSlot
    );

    const pPatch: Partial<CarProfile> = { ...parsed.profilePatch };
    const polPatch: Partial<CarInsurancePolicy> = { ...parsed.policyPatch };

    const expiryIt = toItDateSafe(doc.expiryDate);
    const issueIt = toItDateSafe(doc.issueDate);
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
  }

  // Sync to Promemoria
  const rule = inferReminderRuleForDocument({ ...fullDoc, ...enrichedDoc }, plate);
  let matchedReminder: HomeReminderRecord | undefined =
    (doc.linkedReminderId ? existingReminders.find((r) => r.id === doc.linkedReminderId) : undefined) ||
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

  let reminderUpsert: { id?: string; payload: Omit<HomeReminderRecord, 'id'> } | undefined;
  const docDatesChanged =
    !prevDoc ||
    prevDoc.expiryDate !== doc.expiryDate ||
    prevDoc.issueDate !== doc.issueDate ||
    prevDoc.title !== doc.title;

  if (matchedReminder) {
    // Update linked reminder if the document carries explicit expiry/issue changes or isn't linked yet
    const { id: remId, ...remRest } = matchedReminder;
    const isAttachmentFromReminder =
      Boolean(doc.linkedReminderId === remId) ||
      parseArticleDocumentRef(doc.referenceCode)?.articleId === remId;
    const explicitExpiryIso = toIsoDateSafe(doc.expiryDate);
    const currentRemDueIso = computeReminderLifecycle(
      matchedReminder,
      todayIso,
      carProfile.currentKm
    ).dueDateIso;

    const shouldUpdateMatched =
      !isAttachmentFromReminder ||
      (docDatesChanged && Boolean(explicitExpiryIso) && explicitExpiryIso !== currentRemDueIso);

    if (shouldUpdateMatched) {
      const nextStart = toIsoDateSafe(doc.issueDate) || matchedReminder.startDate || rule.startIso;
      const computedEnd = shiftIsoDate(
        nextStart,
        matchedReminder.durationYears || rule.durationYears,
        matchedReminder.durationMonths || rule.durationMonths,
        matchedReminder.durationDays || rule.durationDays
      );
      const nextCustomEnd =
        explicitExpiryIso && explicitExpiryIso !== computedEnd
          ? explicitExpiryIso
          : matchedReminder.customEndDate;
      const isQuietanzaDoc =
        rule.deadlineKey === 'insurance' &&
        (parseCarDocumentRef(enrichedDoc.referenceCode)?.slotType === 'quietanza' ||
          /\bquietanza\b/i.test(`${doc.title} ${doc.fileName || ''}`));

      reminderUpsert = {
        id: remId,
        payload: {
          ...remRest,
          startDate: nextStart,
          customEndDate: nextCustomEnd,
          sourceDocId: docId,
          sourceCarDeadlineKey: matchedReminder.sourceCarDeadlineKey || rule.deadlineKey || undefined,
          ...(isQuietanzaDoc
            ? {
                quietanzaDocId: docId,
                quietanzaFileKey: enrichedDoc.attachmentKey,
                quietanzaFileName: enrichedDoc.fileName,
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
              quietanzaFileName: enrichedDoc.fileName,
              quietanzaFileMime: enrichedDoc.fileMime,
              quietanzaFileSize: enrichedDoc.fileSize,
            }
          : {}),
      },
    };
  }

  return {
    isCarDoc,
    enrichedDoc,
    profilePatch,
    policyPatch,
    reminderUpsert,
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
