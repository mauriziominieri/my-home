import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Eye,
  HeartPulse,
  Hospital,
  Pencil,
  Phone,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  WorkHealthCategory,
  WorkHealthClaimRecord,
  WorkHealthClaimStatus,
  WorkHealthClaimType,
  WorkHealthPolicyInfo,
  WorkHolderId,
} from '../types/home';
import {
  DEFAULT_METASALUTE_PORTAL_URL,
  isSafeHttpUrl,
  WORK_HEALTH_CATEGORY_LABELS,
  WORK_HEALTH_OPEN_STATUSES,
  WORK_HEALTH_PLAN_PRESETS,
  WORK_HEALTH_STATUS_LABELS,
  WORK_HEALTH_TYPE_LABELS,
} from '../utils/workHealthStore';

export interface WorkHealthCuContribution {
  year: number;
  amountEur: number;
}

export interface WorkHealthSectionProps {
  holder: WorkHolderId;
  companyName?: string;
  policy: WorkHealthPolicyInfo;
  claims: WorkHealthClaimRecord[];
  selectedYear: 'all' | number;
  cuContributions: WorkHealthCuContribution[];
  payslipMentionCount: number;
  readOnly?: boolean;
  compactMobile?: boolean;
  onSavePolicy?: (policy: WorkHealthPolicyInfo) => Promise<void>;
  onUpsertClaim?: (
    claim: Omit<WorkHealthClaimRecord, 'id'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteClaim?: (claimId: string) => Promise<void>;
}

type ClaimFilter = 'all' | 'open' | 'reimbursed' | 'direct';

function formatEur(val: number, decimals = 2): string {
  return new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(val);
}

function formatDateIt(iso?: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function parseInputMoney(raw: string): number {
  const cleaned = raw.trim().replace(/\./g, '').replace(',', '.');
  if (!cleaned) return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? Math.round(num * 100) / 100 : 0;
}

function parseOptionalInputMoney(raw: string): number | undefined {
  const cleaned = raw.trim().replace(/\./g, '').replace(',', '.');
  if (!cleaned) return undefined;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? Math.round(num * 100) / 100 : undefined;
}

function formatInputMoney(val?: number): string {
  if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) return '';
  return String(Math.round(val * 100) / 100).replace('.', ',');
}

function getCategoryIcon(cat: WorkHealthCategory, className = 'w-4 h-4') {
  switch (cat) {
    case 'visita':
      return <Stethoscope className={className} />;
    case 'diagnostica':
      return <Activity className={className} />;
    case 'odontoiatria':
      return <Sparkles className={className} />;
    case 'occhiali':
      return <Eye className={className} />;
    case 'fisioterapia':
      return <HeartPulse className={className} />;
    case 'ricovero':
      return <Hospital className={className} />;
    case 'prevenzione':
      return <ShieldCheck className={className} />;
    case 'ticket_ssn':
      return <Receipt className={className} />;
    default:
      return <HeartPulse className={className} />;
  }
}

function getStatusBadgeClass(status: WorkHealthClaimStatus): string {
  switch (status) {
    case 'rimborsata':
      return 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-500/35';
    case 'approvata':
      return 'bg-teal-100 dark:bg-teal-500/20 text-teal-800 dark:text-teal-200 border-teal-200 dark:border-teal-500/35';
    case 'inviata':
      return 'bg-sky-100 dark:bg-sky-500/20 text-sky-800 dark:text-sky-200 border-sky-200 dark:border-sky-500/35';
    case 'bozza':
      return 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-500/35';
    case 'rifiutata':
      return 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-500/35';
    case 'scaduta':
      return 'bg-slate-200 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600';
  }
}

const METASALUTE_DIRECT_LENSES_URL =
  'https://accessoriservato.fondometasalute.it/metasalute20/dipendente/prestazioni-dirette/index.xhtml';

const LENSES_FORM_FIELDS = [
  {
    label: 'Quesito diagnostico',
    detail: 'Difetto visivo indicato su ricetta/certificato (es. miopia, astigmatismo, ipermetropia).',
  },
  {
    label: 'Partita IVA e Ragione Sociale',
    detail: 'Dati fiscali dell’ottico/negozio riportati nell’intestazione del documento di spesa.',
  },
  {
    label: 'Numero e Data fattura',
    detail: 'Numero e data del documento fiscale o dello scontrino parlante emesso.',
  },
  {
    label: 'Modalità erogazione: Privato vs Ticket',
    detail: 'Scegli «Privato» per ottici e strutture private; «Ticket» solo per ticket sanitari pubblici SSN/ASL.',
  },
  {
    label: 'Importo totale fattura (incluso bollo)',
    detail: 'Totale intero pagato sullo scontrino/fattura (inclusi eventuali altri articoli o marca da bollo da 2 €).',
  },
  {
    label: 'Importo prestazione',
    detail: 'Solo la quota relativa alle lenti a contatto graduate (se hai preso solo quelle, è uguale al totale).',
  },
];

const LENSES_STEP6_DOCUMENTS = [
  {
    label: 'Documento di spesa',
    formats: 'PDF, JPEG, JPG, PNG',
    detail: 'Fattura o scontrino parlante con Codice Fiscale, P.IVA/Ragione Sociale dell’ottico e indicazione dispositivo medico CE.',
  },
  {
    label: 'Prescrizione medica',
    formats: 'PDF, JPEG, JPG, PNG',
    detail: 'Ricetta dell’oculista (o certificazione ottico-optometrista prevista dal piano) con difetto visivo e gradazione.',
  },
];

const LENSES_FLOW_STEPS = [
  { num: 1, title: 'Accessibilità nucleo', hint: 'Clicca Avanti' },
  { num: 2, title: 'Accessibilità al rimborso', hint: 'Clicca Avanti' },
  { num: 3, title: 'Numerosità richieste', hint: 'Clicca Avanti' },
  { num: 4, title: 'Scelta prestazione', hint: 'Lenti a contatto / occhiali' },
  { num: 5, title: 'Documento di spesa', hint: 'Dati fattura' },
  { num: 6, title: 'Documenti', hint: 'Upload file' },
  { num: 7, title: 'Riepilogo', hint: 'Conferma e invia' },
];

const QUICK_GUIDE_ITEMS = [
  {
    title: 'Assistenza diretta (Voucher)',
    text: 'Richiedi il voucher dal portale prima della visita in una struttura convenzionata: paghi solo eventuale franchigia o scoperto.',
  },
  {
    title: 'Rimborso fatture',
    text: 'Per strutture non convenzionate o ticket SSN, carica fattura quietanzata e prescrizione medica (se prevista dal piano) entro i termini.',
  },
  {
    title: 'Prevenzione e odontoiatria',
    text: 'Controlla ogni anno i pacchetti prevenzione inclusi nel tuo piano e l’eventuale pulizia denti annuale in convenzione diretta.',
  },
];

export function WorkHealthSection({
  holder,
  companyName,
  policy,
  claims,
  selectedYear,
  cuContributions,
  payslipMentionCount,
  readOnly = false,
  compactMobile = false,
  onSavePolicy,
  onUpsertClaim,
  onDeleteClaim,
}: WorkHealthSectionProps) {
  const [claimFilter, setClaimFilter] = useState<ClaimFilter>('all');
  const [claimSearch, setClaimSearch] = useState('');
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [statusUpdatingId, setStatusUpdatingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  // Policy modal state
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [policySaving, setPolicySaving] = useState(false);
  const [policyDraft, setPolicyDraft] = useState({
    providerName: 'MétaSalute',
    companyName: '',
    planName: '',
    policyNumber: '',
    memberCode: '',
    validUntil: '',
    annualCeilingInput: '',
    familyCovered: false,
    dependentsNote: '',
    portalUrl: DEFAULT_METASALUTE_PORTAL_URL,
    phoneNumber: '',
    notes: '',
  });

  // Claim modal state
  const [claimModalOpen, setClaimModalOpen] = useState(false);
  const [editingClaimId, setEditingClaimId] = useState<string | null>(null);
  const [claimSaving, setClaimSaving] = useState(false);
  const [claimDraft, setClaimDraft] = useState({
    title: '',
    date: new Date().toISOString().slice(0, 10),
    category: 'visita' as WorkHealthCategory,
    claimType: 'voucher' as WorkHealthClaimType,
    status: 'inviata' as WorkHealthClaimStatus,
    beneficiary: holder === 'roberta' ? 'Roberta' : 'Maurizio',
    providerStructure: '',
    practiceCode: '',
    totalCostInput: '',
    reimbursedInput: '',
    franchigiaInput: '',
    notes: '',
  });

  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 3200);
    return () => window.clearTimeout(t);
  }, [feedback]);

  useEffect(() => {
    if (!copiedToken) return;
    const t = window.setTimeout(() => setCopiedToken(null), 1800);
    return () => window.clearTimeout(t);
  }, [copiedToken]);

  useEffect(() => {
    if (!policyModalOpen && !claimModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPolicyModalOpen(false);
        setClaimModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [policyModalOpen, claimModalOpen]);

  const effectiveCompany = policy.companyName?.trim() || companyName?.trim() || '';
  const hasConfiguredPolicy = Boolean(
    policy.planName?.trim() ||
      policy.policyNumber?.trim() ||
      policy.memberCode?.trim() ||
      policy.validUntil ||
      policy.annualCeilingEur ||
      policy.phoneNumber?.trim() ||
      policy.updatedAtMs
  );

  const holderClaims = useMemo(() => {
    return claims
      .filter((c) => c.holder === holder)
      .sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0);
      });
  }, [claims, holder]);

  const yearClaims = useMemo(() => {
    if (selectedYear === 'all') return holderClaims;
    const prefix = `${selectedYear}-`;
    return holderClaims.filter((c) => c.date.startsWith(prefix));
  }, [holderClaims, selectedYear]);

  const filteredClaims = useMemo(() => {
    const q = claimSearch.trim().toLowerCase();
    return yearClaims.filter((c) => {
      if (claimFilter === 'open' && !WORK_HEALTH_OPEN_STATUSES.has(c.status)) return false;
      if (claimFilter === 'reimbursed' && c.status !== 'rimborsata') return false;
      if (claimFilter === 'direct' && c.claimType !== 'diretta' && c.claimType !== 'voucher') {
        return false;
      }
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        (c.providerStructure || '').toLowerCase().includes(q) ||
        (c.practiceCode || '').toLowerCase().includes(q) ||
        (c.beneficiary || '').toLowerCase().includes(q) ||
        WORK_HEALTH_CATEGORY_LABELS[c.category].toLowerCase().includes(q) ||
        (c.notes || '').toLowerCase().includes(q)
      );
    });
  }, [yearClaims, claimFilter, claimSearch]);

  const kpis = useMemo(() => {
    let totalSpent = 0;
    let totalReimbursed = 0;
    let openCount = 0;
    for (const c of yearClaims) {
      totalSpent += c.totalCostEur;
      totalReimbursed += c.reimbursedEur;
      if (WORK_HEALTH_OPEN_STATUSES.has(c.status)) openCount += 1;
    }
    const outOfPocket = Math.max(0, totalSpent - totalReimbursed);
    const coveragePct = totalSpent > 0 ? Math.min(100, Math.round((totalReimbursed / totalSpent) * 100)) : 0;
    const currentYear = new Date().getFullYear();
    const ceilingYear = selectedYear === 'all' ? currentYear : selectedYear;
    const ceilingUsed = holderClaims
      .filter((c) => c.date.startsWith(`${ceilingYear}-`))
      .reduce((acc, c) => acc + c.reimbursedEur, 0);
    return {
      totalSpent,
      totalReimbursed,
      outOfPocket,
      coveragePct,
      openCount,
      ceilingYear,
      ceilingUsed,
    };
  }, [yearClaims, holderClaims, selectedYear]);

  const latestCuContrib = useMemo(() => {
    if (cuContributions.length === 0) return null;
    if (selectedYear !== 'all') {
      const exact = cuContributions.find((c) => c.year === selectedYear);
      if (exact) return exact;
    }
    return [...cuContributions].sort((a, b) => b.year - a.year)[0];
  }, [cuContributions, selectedYear]);

  const validUntilStatus = useMemo(() => {
    if (!policy.validUntil || !/^\d{4}-\d{2}-\d{2}$/.test(policy.validUntil)) return null;
    const today = new Date().toISOString().slice(0, 10);
    if (policy.validUntil < today) {
      return { tone: 'warn' as const, label: `Scaduta il ${formatDateIt(policy.validUntil)}` };
    }
    const diffDays = Math.ceil(
      (new Date(`${policy.validUntil}T00:00:00`).getTime() -
        new Date(`${today}T00:00:00`).getTime()) /
        86_400_000
    );
    if (diffDays <= 45) {
      return { tone: 'warn' as const, label: `Rinnovo tra ${diffDays} gg (${formatDateIt(policy.validUntil)})` };
    }
    return { tone: 'ok' as const, label: `Valida fino al ${formatDateIt(policy.validUntil)}` };
  }, [policy.validUntil]);

  const handleCopy = async (token: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedToken(token);
    } catch {
      setFeedback({ text: 'Copia non riuscita in questo browser.', tone: 'err' });
    }
  };

  const openEditPolicyModal = () => {
    setPolicyDraft({
      providerName: policy.providerName || 'MétaSalute',
      companyName: policy.companyName || companyName || '',
      planName: policy.planName || '',
      policyNumber: policy.policyNumber || '',
      memberCode: policy.memberCode || '',
      validUntil: policy.validUntil || '',
      annualCeilingInput: formatInputMoney(policy.annualCeilingEur),
      familyCovered: Boolean(policy.familyCovered),
      dependentsNote: policy.dependentsNote || '',
      portalUrl: policy.portalUrl || DEFAULT_METASALUTE_PORTAL_URL,
      phoneNumber: policy.phoneNumber || '',
      notes: policy.notes || '',
    });
    setPolicyModalOpen(true);
  };

  const openNewClaimModal = (prefill?: Partial<typeof claimDraft>) => {
    setEditingClaimId(null);
    setClaimDraft({
      title: prefill?.title ?? '',
      date: prefill?.date ?? new Date().toISOString().slice(0, 10),
      category: prefill?.category ?? 'visita',
      claimType: prefill?.claimType ?? 'voucher',
      status: prefill?.status ?? 'inviata',
      beneficiary: prefill?.beneficiary ?? (holder === 'roberta' ? 'Roberta' : 'Maurizio'),
      providerStructure: prefill?.providerStructure ?? '',
      practiceCode: prefill?.practiceCode ?? '',
      totalCostInput: prefill?.totalCostInput ?? '',
      reimbursedInput: prefill?.reimbursedInput ?? '',
      franchigiaInput: prefill?.franchigiaInput ?? '',
      notes: prefill?.notes ?? '',
    });
    setClaimModalOpen(true);
  };

  const openEditClaimModal = (claim: WorkHealthClaimRecord) => {
    setEditingClaimId(claim.id);
    setClaimDraft({
      title: claim.title,
      date: claim.date,
      category: claim.category,
      claimType: claim.claimType,
      status: claim.status,
      beneficiary: claim.beneficiary || (holder === 'roberta' ? 'Roberta' : 'Maurizio'),
      providerStructure: claim.providerStructure || '',
      practiceCode: claim.practiceCode || '',
      totalCostInput: formatInputMoney(claim.totalCostEur),
      reimbursedInput: formatInputMoney(claim.reimbursedEur),
      franchigiaInput: formatInputMoney(claim.franchigiaEur),
      notes: claim.notes || '',
    });
    setClaimModalOpen(true);
  };

  const handleSubmitPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSavePolicy || readOnly) return;
    setPolicySaving(true);
    try {
      const nextPolicy: WorkHealthPolicyInfo = {
        holder,
        providerName: policyDraft.providerName.trim() || 'MétaSalute',
        companyName: policyDraft.companyName.trim(),
        planName: policyDraft.planName.trim(),
        policyNumber: policyDraft.policyNumber.trim() || undefined,
        memberCode: policyDraft.memberCode.trim() || undefined,
        validUntil: policyDraft.validUntil.trim() || undefined,
        annualCeilingEur: parseOptionalInputMoney(policyDraft.annualCeilingInput),
        familyCovered: policyDraft.familyCovered,
        dependentsNote: policyDraft.dependentsNote.trim() || undefined,
        portalUrl: isSafeHttpUrl(policyDraft.portalUrl)
          ? policyDraft.portalUrl.trim()
          : DEFAULT_METASALUTE_PORTAL_URL,
        phoneNumber: policyDraft.phoneNumber.trim() || undefined,
        notes: policyDraft.notes.trim() || undefined,
      };
      await onSavePolicy(nextPolicy);
      setPolicyModalOpen(false);
      setFeedback({ text: 'Dati polizza sanitaria salvati.', tone: 'ok' });
    } catch {
      setFeedback({ text: 'Impossibile salvare la polizza.', tone: 'err' });
    } finally {
      setPolicySaving(false);
    }
  };

  const handleSubmitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpsertClaim || readOnly) return;
    const cleanTitle = claimDraft.title.trim();
    if (!cleanTitle) {
      setFeedback({ text: 'Inserisci un titolo per la pratica.', tone: 'err' });
      return;
    }
    setClaimSaving(true);
    try {
      const totalCostEur = parseInputMoney(claimDraft.totalCostInput);
      const reimbursedEur = parseInputMoney(claimDraft.reimbursedInput);
      const franchigiaEur = parseOptionalInputMoney(claimDraft.franchigiaInput);
      await onUpsertClaim(
        {
          holder,
          date: /^\d{4}-\d{2}-\d{2}$/.test(claimDraft.date)
            ? claimDraft.date
            : new Date().toISOString().slice(0, 10),
          title: cleanTitle,
          category: claimDraft.category,
          claimType: claimDraft.claimType,
          status: claimDraft.status,
          beneficiary: claimDraft.beneficiary.trim() || undefined,
          providerStructure: claimDraft.providerStructure.trim() || undefined,
          practiceCode: claimDraft.practiceCode.trim() || undefined,
          totalCostEur,
          reimbursedEur,
          franchigiaEur,
          notes: claimDraft.notes.trim() || undefined,
        },
        editingClaimId || undefined
      );
      setClaimModalOpen(false);
      setFeedback({
        text: editingClaimId ? 'Pratica sanitaria aggiornata.' : 'Pratica sanitaria aggiunta.',
        tone: 'ok',
      });
    } catch {
      setFeedback({ text: 'Impossibile salvare la pratica.', tone: 'err' });
    } finally {
      setClaimSaving(false);
    }
  };

  const handleQuickStatusChange = async (
    claim: WorkHealthClaimRecord,
    nextStatus: WorkHealthClaimStatus
  ) => {
    if (!onUpsertClaim || readOnly || claim.status === nextStatus) return;
    setStatusUpdatingId(claim.id);
    try {
      const { id, ...rest } = claim;
      await onUpsertClaim({ ...rest, status: nextStatus }, id);
      setFeedback({
        text: `Stato aggiornato a "${WORK_HEALTH_STATUS_LABELS[nextStatus]}".`,
        tone: 'ok',
      });
    } catch {
      setFeedback({ text: 'Aggiornamento stato non riuscito.', tone: 'err' });
    } finally {
      setStatusUpdatingId(null);
    }
  };

  const handleConfirmDelete = async (claimId: string) => {
    if (!onDeleteClaim || readOnly) return;
    setDeletingId(claimId);
    try {
      await onDeleteClaim(claimId);
      setConfirmDeleteId(null);
      setFeedback({ text: 'Pratica eliminata.', tone: 'ok' });
    } catch {
      setFeedback({ text: 'Eliminazione non riuscita.', tone: 'err' });
    } finally {
      setDeletingId(null);
    }
  };

  const safePortalUrl = isSafeHttpUrl(policy.portalUrl)
    ? policy.portalUrl!.trim()
    : DEFAULT_METASALUTE_PORTAL_URL;

  const ceilingPct =
    policy.annualCeilingEur && policy.annualCeilingEur > 0
      ? Math.min(100, Math.round((kpis.ceilingUsed / policy.annualCeilingEur) * 100))
      : null;

  return (
    <div className={compactMobile ? 'space-y-3' : 'space-y-4'}>
      {feedback && (
        <div
          className={`rounded-xl border px-3 py-2 text-xs font-medium flex items-center justify-between gap-2 ${
            feedback.tone === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/35 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/35 text-rose-800 dark:text-rose-200'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Chiudi avviso"
            className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Policy Card */}
      <div className="rounded-2xl border border-teal-200/85 dark:border-teal-500/30 bg-gradient-to-br from-teal-50/85 via-white to-sky-50/60 dark:from-teal-950/35 dark:via-slate-900 dark:to-sky-950/25 p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-teal-600/15 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300 border border-teal-500/20 flex items-center justify-center shrink-0">
              <HeartPulse className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                  {policy.providerName || 'MétaSalute'}
                </h3>
                {effectiveCompany && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/90 dark:bg-slate-800/80 border border-slate-200/90 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                    <Building2 className="w-3 h-3 text-teal-600 dark:text-teal-400" />
                    {effectiveCompany}
                  </span>
                )}
                {policy.planName?.trim() && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-teal-600/12 dark:bg-teal-500/20 border border-teal-500/25 text-[11px] font-bold text-teal-800 dark:text-teal-200">
                    {policy.planName}
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                {validUntilStatus ? (
                  <span
                    className={
                      validUntilStatus.tone === 'warn'
                        ? 'font-semibold text-amber-700 dark:text-amber-300'
                        : 'text-emerald-700 dark:text-emerald-300 font-medium'
                    }
                  >
                    {validUntilStatus.label}
                  </span>
                ) : (
                  <span className="text-slate-500 dark:text-slate-400">
                    {hasConfiguredPolicy
                      ? 'Scadenza polizza non impostata'
                      : 'Completa i dati della tua polizza MétaSalute'}
                  </span>
                )}
                {policy.familyCovered && (
                  <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300 font-medium">
                    <Users className="w-3 h-3" />
                    Familiari coperti{policy.dependentsNote ? ` (${policy.dependentsNote})` : ''}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <a
              href={safePortalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] px-2.5 py-1.5 rounded-xl border border-teal-300/80 dark:border-teal-500/40 bg-white/90 dark:bg-slate-800/80 text-teal-800 dark:text-teal-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors"
            >
              <span>Portale</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            {!readOnly && onSavePolicy && (
              <button
                type="button"
                onClick={openEditPolicyModal}
                className="min-h-[36px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-700/70 transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{hasConfiguredPolicy ? 'Modifica polizza' : 'Configura polizza'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Policy Codes & Detected CU/Cedolino Info */}
        {(policy.policyNumber ||
          policy.memberCode ||
          policy.phoneNumber ||
          latestCuContrib ||
          payslipMentionCount > 0) && (
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-teal-200/60 dark:border-teal-500/20">
            {policy.policyNumber && (
              <button
                type="button"
                onClick={() => handleCopy('policyNumber', policy.policyNumber!)}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white/90 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:border-teal-400 transition-colors"
              >
                <span className="text-slate-500 dark:text-slate-400">Polizza:</span>
                <span className="font-mono font-semibold">{policy.policyNumber}</span>
                {copiedToken === 'policyNumber' ? (
                  <Check className="w-3 h-3 text-emerald-600" />
                ) : (
                  <Copy className="w-3 h-3 text-slate-400" />
                )}
              </button>
            )}
            {policy.memberCode && (
              <button
                type="button"
                onClick={() => handleCopy('memberCode', policy.memberCode!)}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white/90 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:border-teal-400 transition-colors"
              >
                <span className="text-slate-500 dark:text-slate-400">Iscritto:</span>
                <span className="font-mono font-semibold">{policy.memberCode}</span>
                {copiedToken === 'memberCode' ? (
                  <Check className="w-3 h-3 text-emerald-600" />
                ) : (
                  <Copy className="w-3 h-3 text-slate-400" />
                )}
              </button>
            )}
            {policy.phoneNumber && (
              <a
                href={`tel:${policy.phoneNumber.replace(/[^+\d]/g, '')}`}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white/90 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:border-teal-400 transition-colors"
              >
                <Phone className="w-3 h-3 text-teal-600 dark:text-teal-400" />
                <span className="font-mono font-semibold">{policy.phoneNumber}</span>
              </a>
            )}
            {latestCuContrib && (
              <span className="min-h-[32px] px-2.5 py-1 rounded-lg bg-emerald-50/90 dark:bg-emerald-500/15 border border-emerald-200/80 dark:border-emerald-500/30 text-[11px] font-medium text-emerald-800 dark:text-emerald-200 inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Contributo CU {latestCuContrib.year}:{' '}
                  <strong className="font-mono tabular-nums">
                    {formatEur(latestCuContrib.amountEur, 2)}
                  </strong>
                </span>
              </span>
            )}
            {!latestCuContrib && payslipMentionCount > 0 && (
              <span className="min-h-[32px] px-2.5 py-1 rounded-lg bg-sky-50/90 dark:bg-sky-500/15 border border-sky-200/80 dark:border-sky-500/30 text-[11px] font-medium text-sky-800 dark:text-sky-200 inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Rilevata in {payslipMentionCount} {payslipMentionCount === 1 ? 'cedolino' : 'cedolini'}
                </span>
              </span>
            )}
          </div>
        )}

        {policy.notes?.trim() && (
          <p className="text-[11.5px] leading-relaxed text-slate-600 dark:text-slate-300">
            {policy.notes}
          </p>
        )}
      </div>

      {/* Contact Lens Prescription Card (always visible for Maurizio) */}
      {holder === 'maurizio' && (
        <div className="rounded-2xl border border-sky-200/85 dark:border-sky-500/30 bg-gradient-to-r from-sky-50/85 via-white to-teal-50/60 dark:from-sky-950/35 dark:via-slate-900 dark:to-teal-950/25 px-3.5 py-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-600/12 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-500/20 flex items-center justify-center shrink-0">
              <Eye className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Gradazione lenti a contatto · Miopia
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Promemoria rapido per l’applicazione e i rimborsi
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="px-2.5 py-1.5 rounded-xl bg-white/95 dark:bg-slate-800/90 border border-sky-200/85 dark:border-sky-500/30 text-center min-w-[84px]">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                OS · Sinistro
              </div>
              <div className="text-sm font-bold font-mono tabular-nums text-sky-800 dark:text-sky-200">
                -3.50
              </div>
            </div>
            <div className="px-2.5 py-1.5 rounded-xl bg-white/95 dark:bg-slate-800/90 border border-teal-200/85 dark:border-teal-500/30 text-center min-w-[84px]">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                OD · Destro
              </div>
              <div className="text-sm font-bold font-mono tabular-nums text-teal-800 dark:text-teal-200">
                -3.75
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                handleCopy('lensRx', 'Miopia: OS (sinistro) -3.50, OD (destro) -3.75')
              }
              className="min-h-[36px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1.5 hover:border-sky-400 transition-colors"
              title="Copia gradazione miopia"
            >
              {copiedToken === 'lensRx' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Copiata</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                  <span>Copia</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <span>Spese {selectedYear === 'all' ? 'totali' : selectedYear}</span>
            <Receipt className="w-3.5 h-3.5 shrink-0" />
          </div>
          <div className="text-base sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatEur(kpis.totalSpent, 2)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {yearClaims.length} {yearClaims.length === 1 ? 'pratica' : 'pratiche'}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/60 dark:bg-emerald-500/5 p-3 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
            <span>Rimborsato</span>
            <Wallet className="w-3.5 h-3.5 shrink-0" />
          </div>
          <div className="text-base sm:text-xl font-bold font-mono tabular-nums text-emerald-800 dark:text-emerald-200">
            {formatEur(kpis.totalReimbursed, 2)}
          </div>
          <div className="text-[11px] text-emerald-700/85 dark:text-emerald-300/85">
            {kpis.totalSpent > 0 ? `Copertura ${kpis.coveragePct}%` : 'Nessuna spesa registrata'}
          </div>
        </div>

        <div className="rounded-xl border border-amber-200/80 dark:border-amber-500/25 bg-amber-50/55 dark:bg-amber-500/5 p-3 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
            <span>A tuo carico</span>
            <Stethoscope className="w-3.5 h-3.5 shrink-0" />
          </div>
          <div className="text-base sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatEur(kpis.outOfPocket, 2)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Franchigie e scoperti
          </div>
        </div>

        <div className="rounded-xl border border-sky-200/80 dark:border-sky-500/25 bg-sky-50/55 dark:bg-sky-500/5 p-3 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">
            <span>Pratiche aperte</span>
            <Activity className="w-3.5 h-3.5 shrink-0" />
          </div>
          <div className="text-base sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {kpis.openCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Bozze, inviate, approvate
          </div>
        </div>
      </div>

      {/* Annual Ceiling Bar (only if configured) */}
      {policy.annualCeilingEur && policy.annualCeilingEur > 0 && ceilingPct !== null && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 px-3.5 py-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Massimale annuo {kpis.ceilingYear}
            </span>
            <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
              {formatEur(kpis.ceilingUsed, 0)} / {formatEur(policy.annualCeilingEur, 0)} ({ceilingPct}%)
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                ceilingPct >= 90
                  ? 'bg-amber-500'
                  : 'bg-gradient-to-r from-teal-500 to-emerald-500'
              }`}
              style={{ width: `${ceilingPct}%` }}
            />
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Residuo stimato:{' '}
            <strong className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
              {formatEur(Math.max(0, policy.annualCeilingEur - kpis.ceilingUsed), 2)}
            </strong>
          </div>
        </div>
      )}

      {/* Claims Header & Filters */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `Tutte (${yearClaims.length})` },
                { id: 'open', label: `Aperte (${kpis.openCount})` },
                {
                  id: 'reimbursed',
                  label: `Rimborsate (${yearClaims.filter((c) => c.status === 'rimborsata').length})`,
                },
                {
                  id: 'direct',
                  label: `Dirette / Voucher (${yearClaims.filter((c) => c.claimType === 'diretta' || c.claimType === 'voucher').length})`,
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setClaimFilter(opt.id)}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11.5px] font-semibold transition-colors whitespace-nowrap ${
                  claimFilter === opt.id
                    ? 'bg-teal-600 text-white dark:bg-teal-500 dark:text-slate-950'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {!readOnly && onUpsertClaim && (
            <button
              type="button"
              onClick={() => openNewClaimModal()}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors shrink-0"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              <span>Nuova pratica</span>
            </button>
          )}
        </div>

        {yearClaims.length >= 4 && (
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={claimSearch}
              onChange={(e) => setClaimSearch(e.target.value)}
              placeholder="Cerca visita, struttura, codice pratica..."
              aria-label="Cerca pratiche sanitarie"
              className="w-full min-h-[38px] pl-8 pr-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/35"
            />
            {claimSearch && (
              <button
                type="button"
                onClick={() => setClaimSearch('')}
                aria-label="Svuota ricerca pratiche"
                className="p-1 text-slate-400 hover:text-slate-600 absolute right-2 top-1/2 -translate-y-1/2"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Claims List */}
        {filteredClaims.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 px-4 py-6 text-center space-y-2">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center mx-auto">
              <HeartPulse className="w-5 h-5" />
            </div>
            <div className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100">
              {yearClaims.length === 0
                ? 'Nessuna pratica sanitaria registrata'
                : 'Nessuna pratica corrisponde ai filtri'}
            </div>
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {yearClaims.length === 0
                ? 'Registra qui visite, esami, voucher in convenzione diretta, lenti, odontoiatria e richieste di rimborso MétaSalute per tenere sotto controllo franchigie e rimborsi.'
                : 'Prova a cambiare filtro o a svuotare la ricerca.'}
            </p>
            {yearClaims.length === 0 && !readOnly && onUpsertClaim && (
              <button
                type="button"
                onClick={() => openNewClaimModal()}
                className="mt-1 min-h-[38px] px-4 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Aggiungi prima pratica</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {filteredClaims.map((claim) => {
              const outOfPocket = Math.max(0, claim.totalCostEur - claim.reimbursedEur);
              const isConfirmingDel = confirmDeleteId === claim.id;
              return (
                <div
                  key={claim.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/75 p-3 sm:p-3.5 space-y-2 transition-colors hover:border-teal-300/70 dark:hover:border-teal-500/35"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-xl bg-teal-500/12 dark:bg-teal-500/18 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0 mt-0.5">
                        {getCategoryIcon(claim.category, 'w-4 h-4')}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[13px] sm:text-sm font-bold text-slate-900 dark:text-slate-100 break-words">
                            {claim.title}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                            {WORK_HEALTH_TYPE_LABELS[claim.claimType]}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums">{formatDateIt(claim.date)}</span>
                          <span>· {WORK_HEALTH_CATEGORY_LABELS[claim.category]}</span>
                          {claim.beneficiary && <span>· {claim.beneficiary}</span>}
                          {claim.providerStructure && <span>· {claim.providerStructure}</span>}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!readOnly && onUpsertClaim ? (
                        <select
                          aria-label={`Stato pratica ${claim.title}`}
                          value={claim.status}
                          disabled={statusUpdatingId === claim.id}
                          onChange={(e) =>
                            handleQuickStatusChange(claim, e.target.value as WorkHealthClaimStatus)
                          }
                          className={`min-h-[30px] px-2 py-0.5 rounded-lg border text-[11px] font-bold cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-500/35 ${getStatusBadgeClass(
                            claim.status
                          )}`}
                        >
                          {(Object.keys(WORK_HEALTH_STATUS_LABELS) as WorkHealthClaimStatus[]).map(
                            (st) => (
                              <option key={st} value={st} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                                {WORK_HEALTH_STATUS_LABELS[st]}
                              </option>
                            )
                          )}
                        </select>
                      ) : (
                        <span
                          className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold ${getStatusBadgeClass(
                            claim.status
                          )}`}
                        >
                          {WORK_HEALTH_STATUS_LABELS[claim.status]}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] font-mono tabular-nums">
                      <span className="text-slate-600 dark:text-slate-300">
                        Speso:{' '}
                        <strong className="text-slate-900 dark:text-slate-100">
                          {formatEur(claim.totalCostEur, 2)}
                        </strong>
                      </span>
                      <span className="text-emerald-700 dark:text-emerald-300">
                        Rimb.: <strong>{formatEur(claim.reimbursedEur, 2)}</strong>
                      </span>
                      {outOfPocket > 0 && (
                        <span className="text-amber-700 dark:text-amber-300">
                          Tuo carico: <strong>{formatEur(outOfPocket, 2)}</strong>
                        </span>
                      )}
                      {claim.practiceCode && (
                        <button
                          type="button"
                          onClick={() => handleCopy(claim.id, claim.practiceCode!)}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10.5px] font-sans font-medium text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-300"
                          title="Copia codice pratica / voucher"
                        >
                          <span className="font-mono">{claim.practiceCode}</span>
                          {copiedToken === claim.id ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3 opacity-70" />
                          )}
                        </button>
                      )}
                    </div>

                    {!readOnly && (
                      <div className="flex items-center gap-1 shrink-0">
                        {isConfirmingDel ? (
                          <>
                            <button
                              type="button"
                              disabled={deletingId === claim.id}
                              onClick={() => handleConfirmDelete(claim.id)}
                              className="min-h-[30px] px-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold"
                            >
                              {deletingId === claim.id ? '...' : 'Elimina'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[30px] px-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-semibold"
                            >
                              Annulla
                            </button>
                          </>
                        ) : (
                          <>
                            {onUpsertClaim && (
                              <button
                                type="button"
                                onClick={() => openEditClaimModal(claim)}
                                aria-label={`Modifica ${claim.title}`}
                                className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-teal-600 dark:hover:text-teal-300 inline-flex items-center justify-center transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {onDeleteClaim && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(claim.id)}
                                aria-label={`Elimina ${claim.title}`}
                                className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 inline-flex items-center justify-center transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {claim.notes && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      {claim.notes}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Collapsible Saved Guides & Quick Reference */}
      <div className="rounded-xl border border-slate-200/85 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          className="w-full min-h-[42px] px-3.5 py-2 flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition-colors"
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
            <span className="truncate">Guide e promemoria MétaSalute (Lenti a contatto)</span>
          </span>
          {showGuide ? (
            <ChevronUp className="w-4 h-4 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 shrink-0" />
          )}
        </button>
        {showGuide && (
          <div className="px-3.5 pb-3.5 pt-2.5 space-y-3 border-t border-slate-200/70 dark:border-slate-800">
            {/* Saved guide: Lenti a contatto graduate */}
            <div className="rounded-xl border border-teal-200/85 dark:border-teal-500/30 bg-white dark:bg-slate-800/65 p-3 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-teal-500/12 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0 mt-0.5">
                    <Eye className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Rimborso Lenti a Contatto Graduate
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Progetti Speciali → Lenti → Macroarea Lenti → LENTI A CONTATTO GRADUATE CORRETTIVE
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <a
                    href={METASALUTE_DIRECT_LENSES_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[32px] px-2.5 py-1 rounded-lg border border-teal-300/80 dark:border-teal-500/40 bg-teal-50/70 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200 text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-teal-100/80 dark:hover:bg-teal-900/50 transition-colors"
                  >
                    <span>Apri pagina rimborso</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  {!readOnly && onUpsertClaim && (
                    <button
                      type="button"
                      onClick={() =>
                        openNewClaimModal({
                          title: 'Lenti a contatto graduate',
                          category: 'occhiali',
                          claimType: 'rimborso',
                          status: 'bozza',
                        notes:
                          holder === 'maurizio'
                            ? 'Miopia (OS -3.50 / OD -3.75) · Progetti Speciali → Lenti · Passi 1–3: Avanti · Passo 4: Lenti a contatto (o Lenti occhiali) · Passo 5: Documento di spesa (Privato) · Passo 6: Documenti (Documento di spesa + Prescrizione medica in PDF/JPEG/JPG/PNG) · Passo 7: Riepilogo.'
                            : 'Progetti Speciali → Lenti · Passi 1–3: Avanti · Passo 4: Lenti a contatto (o Lenti occhiali) · Passo 5: Documento di spesa (Privato) · Passo 6: Documenti (Documento di spesa + Prescrizione medica in PDF/JPEG/JPG/PNG) · Passo 7: Riepilogo.',
                      })
                    }
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Registra lenti</span>
                  </button>
                )}
              </div>
            </div>

              {/* Percorso completo a 7 passi */}
              <div className="space-y-2">
                <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  Percorso completo (7 passi)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5">
                  {LENSES_FLOW_STEPS.map((step) => {
                    const isDetailStep = step.num === 5 || step.num === 6;
                    const isChoiceStep = step.num === 4;
                    const isSummaryStep = step.num === 7;
                    return (
                      <div
                        key={step.num}
                        className={`rounded-lg border px-2 py-1.5 space-y-0.5 ${
                          step.num === 6
                            ? 'bg-indigo-50/75 dark:bg-indigo-950/35 border-indigo-200/90 dark:border-indigo-500/35'
                            : isDetailStep
                              ? 'bg-teal-50/75 dark:bg-teal-950/35 border-teal-200/90 dark:border-teal-500/35'
                              : isChoiceStep
                                ? 'bg-sky-50/75 dark:bg-sky-950/30 border-sky-200/90 dark:border-sky-500/35'
                                : isSummaryStep
                                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200/90 dark:border-emerald-500/35'
                                  : 'bg-slate-50/90 dark:bg-slate-900/55 border-slate-200/80 dark:border-slate-700/60'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="w-4 h-4 rounded-full bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 text-[9.5px] font-bold inline-flex items-center justify-center shrink-0">
                            {step.num}
                          </span>
                          <span className="text-[10px] font-bold text-slate-800 dark:text-slate-100 leading-tight truncate">
                            {step.title}
                          </span>
                        </div>
                        <div className="text-[9.5px] text-slate-600 dark:text-slate-300 leading-tight pl-5">
                          {step.hint}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="grid sm:grid-cols-2 gap-2">
                  <div className="rounded-lg bg-slate-50/90 dark:bg-slate-900/55 border border-slate-200/75 dark:border-slate-700/60 px-2.5 py-2 text-[11px] leading-snug text-slate-700 dark:text-slate-200">
                    <strong>Passi 1–3:</strong> in <em>Accessibilità nucleo</em>,{' '}
                    <em>Accessibilità al rimborso</em> e <em>Numerosità delle richieste</em> basta
                    cliccare sempre <strong>Avanti</strong>.
                  </div>
                  <div className="rounded-lg bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-500/30 px-2.5 py-2 text-[11px] leading-snug text-sky-900 dark:text-sky-100">
                    <strong>Passo 4 · Scelta prestazione:</strong> seleziona{' '}
                    <strong>Lenti a contatto</strong> oppure <strong>Lenti occhiali</strong> in base
                    all’acquisto.
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 pt-1 border-t border-slate-200/65 dark:border-slate-700/60">
                <div className="text-[10.5px] font-bold uppercase tracking-wide text-teal-700 dark:text-teal-300">
                  Passo 5 · Documento di spesa
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {LENSES_FORM_FIELDS.map((f) => (
                    <div
                      key={f.label}
                      className="rounded-lg bg-slate-50/90 dark:bg-slate-900/55 border border-slate-200/75 dark:border-slate-700/60 p-2 space-y-0.5"
                    >
                      <div className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                        {f.label}
                      </div>
                      <p className="text-[10.5px] leading-snug text-slate-600 dark:text-slate-300">
                        {f.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 pt-1 border-t border-slate-200/65 dark:border-slate-700/60">
                <div className="text-[10.5px] font-bold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
                  Passo 6 · Documenti richiesti (upload)
                </div>
                <div className="grid sm:grid-cols-2 gap-2">
                  {LENSES_STEP6_DOCUMENTS.map((docItem) => (
                    <div
                      key={docItem.label}
                      className="rounded-lg bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-500/30 p-2.5 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11.5px] font-bold text-slate-900 dark:text-slate-100">
                          {docItem.label}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-white/90 dark:bg-slate-900/70 border border-indigo-200/80 dark:border-indigo-500/30 font-mono text-[9.5px] font-semibold text-indigo-700 dark:text-indigo-300 whitespace-nowrap">
                          {docItem.formats}
                        </span>
                      </div>
                      <p className="text-[10.5px] leading-snug text-slate-600 dark:text-slate-300">
                        {docItem.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-500/30 px-2.5 py-2 text-[11px] leading-snug text-emerald-900 dark:text-emerald-200">
                <strong>Passo 7 · Riepilogo:</strong> controlla beneficiario, prestazione, importi e
                allegati caricati, poi conferma e invia la richiesta di rimborso.
              </div>

              <div className="rounded-lg bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-500/30 px-2.5 py-2 text-[11px] leading-snug text-amber-900 dark:text-amber-200">
                <strong>Attenzione ai documenti:</strong> serve uno{' '}
                <strong>scontrino parlante</strong> (o fattura) con il tuo Codice Fiscale,
                P.IVA/Ragione Sociale dell’ottico e indicazione dispositivo medico CE. Per la{' '}
                <strong>Prescrizione medica</strong> il <em>giudizio di idoneità alla mansione</em>{' '}
                del medico del lavoro <strong>non è sufficiente</strong> (mancano difetto visivo e
                gradazione): serve la prescrizione dell’oculista o la certificazione
                ottico-optometrista con i diottri.
              </div>
            </div>

            {/* Cosa dire ai medici */}
            <div className="rounded-xl border border-sky-200/85 dark:border-sky-500/30 bg-sky-50/70 dark:bg-sky-950/30 p-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
              <div className="min-w-0 space-y-1">
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Stethoscope className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>Cosa dire ai medici</span>
                </div>
                <p className="text-[11.5px] leading-relaxed text-slate-700 dark:text-slate-200 italic">
                  «Sono iscritto al fondo sanitario Metasalute e devo richiedere il rimborso della
                  prestazione. Potrebbe rilasciarmi una fattura intestata a me, con la descrizione
                  specifica della prestazione effettuata, e il relativo referto o documentazione
                  clinica?»
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    'doctorScript',
                    'Sono iscritto al fondo sanitario Metasalute e devo richiedere il rimborso della prestazione. Potrebbe rilasciarmi una fattura intestata a me, con la descrizione specifica della prestazione effettuata, e il relativo referto o documentazione clinica?'
                  )
                }
                className="min-h-[34px] px-3 rounded-lg border border-sky-300/80 dark:border-sky-500/40 bg-white/95 dark:bg-slate-800/90 text-sky-800 dark:text-sky-200 text-[11px] font-semibold inline-flex items-center gap-1.5 hover:bg-sky-100/70 dark:hover:bg-sky-900/40 shrink-0 self-start transition-colors"
                title="Copia frase da dire ai medici"
              >
                {copiedToken === 'doctorScript' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Copiata</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 opacity-75" />
                    <span>Copia</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid sm:grid-cols-3 gap-2.5">
              {QUICK_GUIDE_ITEMS.map((item) => (
                <div
                  key={item.title}
                  className="rounded-lg bg-white dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 p-2.5 space-y-1"
                >
                  <div className="text-[11.5px] font-bold text-slate-800 dark:text-slate-100">
                    {item.title}
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                    {item.text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Policy Modal */}
      {policyModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] bg-slate-950/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setPolicyModalOpen(false)}
          >
            <form
              onSubmit={handleSubmitPolicy}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg max-h-[90vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <HeartPulse className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Polizza sanitaria aziendale
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPolicyModalOpen(false)}
                  aria-label="Chiudi scheda polizza"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Fondo / Assicurazione
                    </span>
                    <input
                      type="text"
                      maxLength={60}
                      value={policyDraft.providerName}
                      onChange={(e) =>
                        setPolicyDraft((p) => ({ ...p, providerName: e.target.value }))
                      }
                      placeholder="Es. MétaSalute"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Azienda
                    </span>
                    <input
                      type="text"
                      maxLength={60}
                      value={policyDraft.companyName}
                      onChange={(e) =>
                        setPolicyDraft((p) => ({ ...p, companyName: e.target.value }))
                      }
                      placeholder="Es. Indra"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </label>
                </div>

                <div className="space-y-1.5">
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Piano attivo
                    </span>
                    <input
                      type="text"
                      maxLength={80}
                      value={policyDraft.planName}
                      onChange={(e) => setPolicyDraft((p) => ({ ...p, planName: e.target.value }))}
                      placeholder="Es. Piano Base, Piano B, Piano D..."
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {WORK_HEALTH_PLAN_PRESETS.slice(0, 7).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setPolicyDraft((p) => ({ ...p, planName: preset }))}
                        className={`px-2 py-1 rounded-lg text-[10.5px] font-semibold border transition-colors ${
                          policyDraft.planName === preset
                            ? 'bg-teal-600 text-white border-teal-600'
                            : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Numero polizza / tessera
                    </span>
                    <input
                      type="text"
                      maxLength={60}
                      value={policyDraft.policyNumber}
                      onChange={(e) =>
                        setPolicyDraft((p) => ({ ...p, policyNumber: e.target.value }))
                      }
                      placeholder="Opzionale"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Codice iscritto / convenzione
                    </span>
                    <input
                      type="text"
                      maxLength={60}
                      value={policyDraft.memberCode}
                      onChange={(e) =>
                        setPolicyDraft((p) => ({ ...p, memberCode: e.target.value }))
                      }
                      placeholder="Opzionale"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-slate-900 dark:text-slate-100"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Scadenza / rinnovo annuale
                    </span>
                    <input
                      type="date"
                      value={policyDraft.validUntil}
                      onChange={(e) =>
                        setPolicyDraft((p) => ({ ...p, validUntil: e.target.value }))
                      }
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Massimale annuo (€, opzionale)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={policyDraft.annualCeilingInput}
                      onChange={(e) =>
                        setPolicyDraft((p) => ({ ...p, annualCeilingInput: e.target.value }))
                      }
                      placeholder="Es. 3000"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-slate-900 dark:text-slate-100"
                    />
                  </label>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800 dark:text-slate-100">
                    <input
                      type="checkbox"
                      checked={policyDraft.familyCovered}
                      onChange={(e) =>
                        setPolicyDraft((p) => ({ ...p, familyCovered: e.target.checked }))
                      }
                      className="w-4 h-4 rounded accent-teal-600"
                    />
                    <span>Copertura estesa ai familiari</span>
                  </label>
                  {policyDraft.familyCovered && (
                    <input
                      type="text"
                      maxLength={120}
                      value={policyDraft.dependentsNote}
                      onChange={(e) =>
                        setPolicyDraft((p) => ({ ...p, dependentsNote: e.target.value }))
                      }
                      placeholder="Es. Roberta, nucleo fiscale..."
                      className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    />
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Numero Verde / assistenza
                    </span>
                    <input
                      type="tel"
                      maxLength={40}
                      value={policyDraft.phoneNumber}
                      onChange={(e) =>
                        setPolicyDraft((p) => ({ ...p, phoneNumber: e.target.value }))
                      }
                      placeholder="Es. 800..."
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Link portale ufficiale
                    </span>
                    <input
                      type="url"
                      maxLength={240}
                      value={policyDraft.portalUrl}
                      onChange={(e) =>
                        setPolicyDraft((p) => ({ ...p, portalUrl: e.target.value }))
                      }
                      placeholder="https://www.fondometasalute.it"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Note</span>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={policyDraft.notes}
                    onChange={(e) => setPolicyDraft((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Condizioni particolari, franchigie, riferimenti HR Indra..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 resize-none"
                  />
                </label>
              </div>

              <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50/70 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setPolicyModalOpen(false)}
                  className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  disabled={policySaving}
                  className="min-h-[40px] px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold disabled:opacity-60"
                >
                  {policySaving ? 'Salvataggio...' : 'Salva polizza'}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Claim Modal */}
      {claimModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] bg-slate-950/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setClaimModalOpen(false)}
          >
            <form
              onSubmit={handleSubmitClaim}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg max-h-[90vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {editingClaimId ? 'Modifica pratica sanitaria' : 'Nuova pratica sanitaria'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setClaimModalOpen(false)}
                  aria-label="Chiudi scheda pratica"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Prestazione / titolo *
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={claimDraft.title}
                    onChange={(e) => setClaimDraft((c) => ({ ...c, title: e.target.value }))}
                    placeholder="Es. Visita dermatologica, Pulizia denti, Lenti..."
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">Data *</span>
                    <input
                      type="date"
                      required
                      value={claimDraft.date}
                      onChange={(e) => setClaimDraft((c) => ({ ...c, date: e.target.value }))}
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Categoria
                    </span>
                    <select
                      value={claimDraft.category}
                      onChange={(e) =>
                        setClaimDraft((c) => ({
                          ...c,
                          category: e.target.value as WorkHealthCategory,
                        }))
                      }
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    >
                      {(Object.keys(WORK_HEALTH_CATEGORY_LABELS) as WorkHealthCategory[]).map(
                        (cat) => (
                          <option key={cat} value={cat}>
                            {WORK_HEALTH_CATEGORY_LABELS[cat]}
                          </option>
                        )
                      )}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Modalità
                    </span>
                    <select
                      value={claimDraft.claimType}
                      onChange={(e) =>
                        setClaimDraft((c) => ({
                          ...c,
                          claimType: e.target.value as WorkHealthClaimType,
                        }))
                      }
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    >
                      {(Object.keys(WORK_HEALTH_TYPE_LABELS) as WorkHealthClaimType[]).map((t) => (
                        <option key={t} value={t}>
                          {WORK_HEALTH_TYPE_LABELS[t]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">Stato</span>
                    <select
                      value={claimDraft.status}
                      onChange={(e) =>
                        setClaimDraft((c) => ({
                          ...c,
                          status: e.target.value as WorkHealthClaimStatus,
                        }))
                      }
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    >
                      {(Object.keys(WORK_HEALTH_STATUS_LABELS) as WorkHealthClaimStatus[]).map(
                        (s) => (
                          <option key={s} value={s}>
                            {WORK_HEALTH_STATUS_LABELS[s]}
                          </option>
                        )
                      )}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-200 block">
                      Beneficiario
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        maxLength={60}
                        value={claimDraft.beneficiary}
                        onChange={(e) =>
                          setClaimDraft((c) => ({ ...c, beneficiary: e.target.value }))
                        }
                        placeholder="Es. Maurizio"
                        className="flex-1 min-w-0 min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                      {['Maurizio', 'Roberta'].map((person) => (
                        <button
                          key={person}
                          type="button"
                          onClick={() => setClaimDraft((c) => ({ ...c, beneficiary: person }))}
                          className={`px-2 py-2 rounded-lg text-[10.5px] font-semibold border ${
                            claimDraft.beneficiary === person
                              ? 'bg-teal-600 text-white border-teal-600'
                              : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {person[0]}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Struttura / medico
                    </span>
                    <input
                      type="text"
                      maxLength={80}
                      value={claimDraft.providerStructure}
                      onChange={(e) =>
                        setClaimDraft((c) => ({ ...c, providerStructure: e.target.value }))
                      }
                      placeholder="Es. Centro medico..."
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Codice pratica / voucher MétaSalute
                  </span>
                  <input
                    type="text"
                    maxLength={80}
                    value={claimDraft.practiceCode}
                    onChange={(e) =>
                      setClaimDraft((c) => ({ ...c, practiceCode: e.target.value }))
                    }
                    placeholder="Opzionale"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-slate-900 dark:text-slate-100"
                  />
                </label>

                <div className="grid grid-cols-3 gap-2.5">
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Speso (€)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={claimDraft.totalCostInput}
                      onChange={(e) =>
                        setClaimDraft((c) => ({ ...c, totalCostInput: e.target.value }))
                      }
                      placeholder="0,00"
                      className="w-full min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                      Rimborsato (€)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={claimDraft.reimbursedInput}
                      onChange={(e) =>
                        setClaimDraft((c) => ({ ...c, reimbursedInput: e.target.value }))
                      }
                      placeholder="0,00"
                      className="w-full min-h-[40px] px-2.5 rounded-xl border border-emerald-200 dark:border-emerald-500/40 bg-emerald-50/50 dark:bg-emerald-950/30 font-mono text-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-amber-700 dark:text-amber-300">
                      Franchigia (€)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={claimDraft.franchigiaInput}
                      onChange={(e) =>
                        setClaimDraft((c) => ({ ...c, franchigiaInput: e.target.value }))
                      }
                      placeholder="Opz."
                      className="w-full min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-slate-900 dark:text-slate-100"
                    />
                  </label>
                </div>

                {claimDraft.status === 'rimborsata' &&
                  claimDraft.totalCostInput.trim() &&
                  !claimDraft.reimbursedInput.trim() && (
                    <button
                      type="button"
                      onClick={() =>
                        setClaimDraft((c) => ({ ...c, reimbursedInput: c.totalCostInput }))
                      }
                      className="text-[11px] font-semibold text-teal-700 dark:text-teal-300 underline underline-offset-2"
                    >
                      Imposta rimborso pari al totale ({claimDraft.totalCostInput} €)
                    </button>
                  )}

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Note</span>
                  <textarea
                    rows={2}
                    maxLength={240}
                    value={claimDraft.notes}
                    onChange={(e) => setClaimDraft((c) => ({ ...c, notes: e.target.value }))}
                    placeholder="Es. prescrizione allegata, scadenza invio documenti..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 resize-none"
                  />
                </label>
              </div>

              <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50/70 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setClaimModalOpen(false)}
                  className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  disabled={claimSaving}
                  className="min-h-[40px] px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold disabled:opacity-60"
                >
                  {claimSaving
                    ? 'Salvataggio...'
                    : editingClaimId
                      ? 'Salva modifiche'
                      : 'Aggiungi pratica'}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
}
