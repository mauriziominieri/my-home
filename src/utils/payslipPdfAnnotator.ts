import type { WorkPayslipEntry, WorkPayslipLineItem, WorkRalHistoryItem } from '../types/home';
import { explainPayslipLineItem } from './payslipGlossary';

export type PayslipHotspotCategory =
  | 'guadagno'
  | 'trattenuta'
  | 'ticket'
  | 'tasse_inps'
  | 'tfr_ferie'
  | 'contratto_info';

export interface PayslipHotspotRectPct {
  left: number; // 0..100
  top: number; // 0..100
  width: number; // 0..100
  height: number; // 0..100
}

export interface PayslipPdfHotspot {
  id: string;
  pageNumber: number;
  rectPct: PayslipHotspotRectPct;
  title: string;
  code?: string;
  category: PayslipHotspotCategory;
  amountLabel?: string;
  shortMeaning: string;
  explanation: string;
  formula?: string;
  rawText: string;
}

export interface PayslipPageAnnotationResult {
  pageNumber: number;
  width: number;
  height: number;
  hasTextLayer: boolean;
  hotspots: PayslipPdfHotspot[];
}

interface RawSpan {
  str: string;
  left: number;
  top: number;
  baselineY: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
  centerX: number;
}

interface PdfTextContentItemLike {
  str?: string;
  transform?: number[];
  width?: number;
  height?: number;
}

export interface PdfViewportLike {
  width: number;
  height: number;
  transform: number[];
  scale?: number;
}

export interface PdfPageLike {
  getViewport: (params: { scale: number }) => PdfViewportLike;
  getTextContent: () => Promise<{ items: unknown[] }>;
}

export const PAYSLIP_HOTSPOT_CATEGORY_LABELS: Record<PayslipHotspotCategory, string> = {
  guadagno: 'Guadagni & Netto',
  trattenuta: 'Trattenute & Tasse',
  ticket: 'Buoni Pasto',
  tasse_inps: 'Tasse, INPS & Progressivi',
  tfr_ferie: 'TFR, Ferie & Permessi',
  contratto_info: 'Contratto & Base',
};

function multiplyAffine(m1: number[], m2: number[]): number[] {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

function normalizeText(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function formatEurPlain(n: number, decimals = 2): string {
  return new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}

function parseNumToken(raw: string): number | null {
  const clean = raw.replace(/[€\s]/g, '').trim();
  if (!clean) return null;
  if (/^-?\d{1,3}(?:\.\d{3})*,\d{1,5}$/.test(clean) || /^-?\d+,\d{1,5}$/.test(clean)) {
    const val = Number(clean.replace(/\./g, '').replace(',', '.'));
    return Number.isFinite(val) ? val : null;
  }
  if (/^-?\d{1,3}(?:,\d{3})*\.\d{1,2}$/.test(clean) || /^-?\d+\.\d{1,2}$/.test(clean)) {
    const val = Number(clean.replace(/,/g, ''));
    return Number.isFinite(val) ? val : null;
  }
  return null;
}

function extractMoneyNumbers(text: string): number[] {
  const tokens =
    text.match(
      /(?<![\d.,])(?:\d{1,3}(?:\.\d{3})+,\d{2}|\d{1,6},\d{2}|\d{1,3}(?:,\d{3})+\.\d{2}|\d{1,6}\.\d{2})(?!\d)/g
    ) || [];
  const out: number[] = [];
  for (const t of tokens) {
    const v = parseNumToken(t);
    if (v !== null && Number.isFinite(v)) out.push(Math.round(v * 100) / 100);
  }
  return out;
}

function isNumericOnlyText(text: string): boolean {
  const trimmed = text.replace(/[€%+\-().\s]/g, '');
  return trimmed.length > 0 && /^[\d,./]+$/.test(trimmed) && /\d/.test(trimmed);
}

function toRectPct(
  spans: RawSpan[],
  pageWidth: number,
  pageHeight: number,
  padX = 3,
  padY = 2
): PayslipHotspotRectPct {
  let minL = Infinity;
  let minT = Infinity;
  let maxR = -Infinity;
  let maxB = -Infinity;
  for (const s of spans) {
    if (s.left < minL) minL = s.left;
    if (s.top < minT) minT = s.top;
    if (s.right > maxR) maxR = s.right;
    if (s.bottom > maxB) maxB = s.bottom;
  }
  const l = Math.max(0, minL - padX);
  const t = Math.max(0, minT - padY);
  const r = Math.min(pageWidth, maxR + padX);
  const b = Math.min(pageHeight, maxB + padY);
  return {
    left: Number(((l / pageWidth) * 100).toFixed(3)),
    top: Number(((t / pageHeight) * 100).toFixed(3)),
    width: Number((Math.max(8, r - l) / pageWidth * 100).toFixed(3)),
    height: Number((Math.max(8, b - t) / pageHeight * 100).toFixed(3)),
  };
}

function rectsOverlapRatio(a: PayslipHotspotRectPct, b: PayslipHotspotRectPct): number {
  const xOverlap = Math.max(0, Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left));
  const yOverlap = Math.max(0, Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top));
  const inter = xOverlap * yOverlap;
  if (inter <= 0) return 0;
  const minArea = Math.min(a.width * a.height, b.width * b.height);
  return minArea > 0 ? inter / minArea : 0;
}

function clusterSpansIntoRows(spans: RawSpan[], yTolerance = 3.2): RawSpan[][] {
  const sorted = [...spans].sort((a, b) => a.baselineY - b.baselineY || a.left - b.left);
  const rows: RawSpan[][] = [];
  for (const span of sorted) {
    const existing = rows.find((r) => Math.abs(r[0].baselineY - span.baselineY) <= yTolerance);
    if (existing) {
      existing.push(span);
    } else {
      rows.push([span]);
    }
  }
  for (const row of rows) {
    row.sort((a, b) => a.left - b.left);
  }
  return rows;
}

function joinSpansText(spans: RawSpan[]): string {
  let out = '';
  for (let i = 0; i < spans.length; i++) {
    const s = spans[i];
    if (i === 0) {
      out = s.str;
      continue;
    }
    const prev = spans[i - 1];
    const gap = s.left - prev.right;
    if (gap <= 1.2 && /^[.,:;)\]]/.test(s.str)) {
      out += s.str;
    } else {
      out += ' ' + s.str;
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

interface SemanticRule {
  pattern: RegExp;
  title: string | ((raw: string) => string);
  category: PayslipHotspotCategory;
  shortMeaning: string;
  explanation: string | ((raw: string, nums: number[]) => string);
  formula?: string | ((raw: string, nums: number[]) => string | undefined);
}

const SPECIAL_SUMMARY_AND_HEADER_RULES: SemanticRule[] = [
  {
    pattern: /\bnetto\s+(?:da\s+pagare|a\s+pagare|del\s+mese|in\s+busta|cedolino)\b/i,
    title: 'Netto da Pagare (In Banca)',
    category: 'guadagno',
    shortMeaning: 'La cifra vera che entra sul tuo conto corrente.',
    explanation:
      'È il risultato finale della busta paga: prendi tutto quello che hai guadagnato nel mese (Totale Competenze) e sottrai tasse e contributi INPS (Totale Trattenute).',
    formula: 'Totale Competenze − Totale Trattenute = Netto in Banca',
  },
  {
    pattern: /\btotale\s+competenze\b/i,
    title: 'Totale Competenze (Lordo del Mese)',
    category: 'guadagno',
    shortMeaning: 'Tutto quello che hai guadagnato questo mese prima delle tasse.',
    explanation:
      'Somma lo stipendio fisso, eventuali festività pagate, straordinari o premi del mese prima di togliere contributi INPS e tasse IRPEF.',
  },
  {
    pattern: /\btotale\s+trattenute\b/i,
    title: 'Totale Trattenute (Tasse + INPS)',
    category: 'trattenuta',
    shortMeaning: 'Somma di tutti i contributi INPS e delle tasse tolti dal lordo.',
    explanation:
      'Include la quota per la tua futura pensione (INPS/FAP), le tasse allo Stato (IRPEF) e le rate mensili per Regione e Comune.',
  },
  {
    pattern: /\btotale\s+retributivo\b/i,
    title: 'Totale Retributivo (Stipendio Fisso Base)',
    category: 'contratto_info',
    shortMeaning: 'Il tuo stipendio mensile fisso di base da contratto.',
    explanation:
      'Somma tutte le voci fisse in alto (Minimo contrattuale + Scatti di anzianità + eventuale Superminimo o E.D.R.). È la tua paga garantita ogni mese lavorato.',
  },
  {
    pattern: /^minimo$/i,
    title: 'Minimo Contrattuale (Paga Base)',
    category: 'contratto_info',
    shortMeaning: 'Paga base fissa decisa dal Contratto Nazionale per il tuo livello.',
    explanation:
      'È la fetta principale e fissa dello stipendio prevista dal tuo CCNL in base al tuo livello di inquadramento. Aumenta quando viene rinnovato il contratto nazionale.',
  },
  {
    pattern: /^scatti$/i,
    title: 'Scatti di Anzianità',
    category: 'contratto_info',
    shortMeaning: 'Aumento automatico mensile per gli anni passati in azienda.',
    explanation:
      'Premio di fedeltà previsto dal contratto nazionale: ogni 2 o 3 anni nella stessa azienda ricevi un nuovo scatto che si somma per sempre alla paga base.',
  },
  {
    pattern: /^(?:superm\.?|sup\.?\s*ass\.?|ad\.?\s*pers\.?)$/i,
    title: 'Superminimo / Ad Personam',
    category: 'contratto_info',
    shortMeaning: 'Extra mensile fisso concordato individualmente oltre il minimo.',
    explanation:
      'Quota aggiuntiva pattuita con l’azienda oltre la paga base nazionale. Se indicato come "Assorbibile", futuri aumenti del minimo possono compensarsi con questa voce.',
  },
  {
    pattern: /^e\.?\s*d\.?\s*r\.?$/i,
    title: 'E.D.R. (Elemento Distinto Retribuzione)',
    category: 'contratto_info',
    shortMeaning: 'Quota fissa mensile da accordo nazionale (10,33 €).',
    explanation:
      'Elemento fisso di 10,33 € al mese per 13 mensilità istituito nel 1992 e mantenuto nei contratti privati.',
  },
  {
    pattern: /^i\.?\s*v\.?\s*c\.?$/i,
    title: 'I.V.C. (Indennità Vacanza Contrattuale)',
    category: 'contratto_info',
    shortMeaning: 'Piccolo anticipo mensile in attesa del nuovo contratto.',
    explanation:
      'Quando il Contratto Nazionale è scaduto, viene pagato questo piccolo anticipo automatico finché non viene firmato il rinnovo.',
  },
  {
    pattern: /\bcontratto\s*:/i,
    title: 'Contratto Nazionale Applicato (CCNL)',
    category: 'contratto_info',
    shortMeaning: 'Il contratto collettivo che regola paga minima, ferie e 13ª.',
    explanation:
      'Indica il Contratto Collettivo Nazionale di Lavoro (es. Metalmeccanico, Istruzione e Ricerca, Commercio) che fissa minimi tabellari, scatti, permessi e tutele.',
  },
  {
    pattern: /\blivello\s+categoria\s*:|\bfascia(?:\s+stipendiale)?\s*:/i,
    title: 'Livello / Fascia di Inquadramento',
    category: 'contratto_info',
    shortMeaning: 'Il tuo gradino contrattuale che determina la paga base.',
    explanation:
      'Più è alto il livello professionale (o la fascia di anzianità nel pubblico), maggiore è il minimo tabellare mensile e il valore orario di ferie e straordinari.',
  },
  {
    pattern: /\b(?:data\s+assunzione|immissione\s+in\s+ruolo|decorrenza\s+giuridica)\b/i,
    title: 'Data di Assunzione / Immissione in Ruolo',
    category: 'contratto_info',
    shortMeaning: 'Da quando decorre il rapporto di lavoro attuale.',
    explanation:
      'Serve a calcolare l’anzianità aziendale, le date dei prossimi scatti di anzianità, l’eventuale aumento delle ferie spettanti e il salvadanaio TFR/TFS.',
  },
  {
    pattern: /\b(?:data\s+scatti|n\.?\s*scatti)\b/i,
    title: 'Scatti di Anzianità Maturati',
    category: 'contratto_info',
    shortMeaning: 'Numero di scatti già maturati e data dell’ultimo o prossimo.',
    explanation:
      'Mostra quanti scatti hai già accumulato in questa azienda e quando scatta il riferimento biennale/triennale per il prossimo aumento automatico.',
  },
  {
    pattern: /\bqualifica\s*:/i,
    title: 'Qualifica Professionale',
    category: 'contratto_info',
    shortMeaning: 'Inquadramento (Impiegato, Operaio, Quadro o Docente).',
    explanation:
      'Definisce la categoria legale del lavoratore e determina alcune modalità di calcolo delle assenze, dei contributi e dei preavvisi.',
  },
  {
    pattern: /\bimp\.?\s*fisc\.?\s*mese\b/i,
    title: 'Imponibile Fiscale del Mese (Base IRPEF)',
    category: 'tasse_inps',
    shortMeaning: 'I soldi su cui si calcolano le tasse IRPEF di questo mese.',
    explanation:
      'Si ottiene partendo dal lordo del mese e togliendo i contributi INPS per la pensione: non paghi tasse sui soldi già versati all’INPS.',
    formula: 'Lordo del mese − Contributi INPS',
  },
  {
    pattern: /\bimp\.?\s*lorda\s*mese\b/i,
    title: 'IRPEF Lorda del Mese (Tassa Intera)',
    category: 'tasse_inps',
    shortMeaning: 'La tassa calcolata prima di applicare gli sconti per lavoratori.',
    explanation:
      'È l’imposta teorica calcolata a scaglioni sull’imponibile fiscale del mese. Da questa cifra si sottraggono subito le detrazioni per ottenere l’Imposta Netta.',
  },
  {
    pattern: /\bdetraz\.?\s*mese\b/i,
    title: 'Totale Detrazioni del Mese (Sconti Tasse)',
    category: 'tasse_inps',
    shortMeaning: 'Sconto fiscale che riduce direttamente l’IRPEF da pagare.',
    explanation:
      'Somma la detrazione da lavoro dipendente, eventuali detrazioni familiari e lo sconto extra (Ulteriore Detrazione): più è alta, meno tasse IRPEF paghi.',
    formula: 'IRPEF Lorda − Detrazioni Mese = Imposta Netta (Cod. 1001)',
  },
  {
    pattern: /\bdetr\.?\s*l\.?\s*dip\.?\s*progr?\b/i,
    title: 'Detrazione Lavoro Dipendente Progressiva (Da Inizio Anno)',
    category: 'tasse_inps',
    shortMeaning: 'Somma degli sconti fiscali lavoro dipendente accumulati da gennaio.',
    explanation:
      'Indica il totale delle detrazioni da lavoro dipendente (Art. 13 TUIR) già applicate dall’inizio dell’anno fino a questa busta paga.',
  },
  {
    pattern: /\b(?:lav\.?\s*dip\.?|detr\.?\s*l\.?\s*dip)\b/i,
    title: 'Detrazione Lavoro Dipendente',
    category: 'tasse_inps',
    shortMeaning: 'Sconto automatico sulle tasse riconosciuto a chi lavora come dipendente.',
    explanation:
      'È lo sconto fiscale principale previsto dal TUIR (Art. 13) in base al reddito e ai giorni lavorati nel mese ("N. gg. detr. mese").',
  },
  {
    pattern: /\bimp\.?\s*fisc\.?\s*prog\b/i,
    title: 'Imponibile Fiscale Progressivo (Da Inizio Anno)',
    category: 'tasse_inps',
    shortMeaning: 'Totale su cui hai pagato le tasse da gennaio a questo mese.',
    explanation:
      'Funziona come il contachilometri fiscale dell’anno: ti mostra quanto reddito imponibile hai accumulato finora e serve a dicembre per il conguaglio.',
  },
  {
    pattern: /\bimp\.?\s*lorda\s*prog\b/i,
    title: 'IRPEF Lorda Progressiva (Da Inizio Anno)',
    category: 'tasse_inps',
    shortMeaning: 'Somma delle tasse lorde calcolate da gennaio a oggi.',
    explanation: 'Accumulo da inizio anno dell’imposta IRPEF prima delle detrazioni fiscali.',
  },
  {
    pattern: /\bdetraz\.?\s*(?:l\.?\s*dip\.?\s*)?prog\b/i,
    title: 'Detrazioni Progressive (Da Inizio Anno)',
    category: 'tasse_inps',
    shortMeaning: 'Totale sconti fiscali già ricevuti da gennaio a questo mese.',
    explanation:
      'Somma tutte le detrazioni da lavoro e familiari applicate finora nell’anno solare.',
  },
  {
    pattern: /\bacc\.?\s*tfr\s*mese\b/i,
    title: 'TFR Accantonato Questo Mese',
    category: 'tfr_ferie',
    shortMeaning: 'Soldi messi nel tuo salvadanaio liquidazione questo mese.',
    explanation:
      'Ogni mese maturi circa il 6,91% della retribuzione utile TFR. Non entra subito sul conto ma resta tuo (in azienda o nel Fondo Pensione) come liquidazione futura.',
    formula: 'Retribuzione Utile TFR ÷ 13,5 − Contributo 0,50%',
  },
  {
    pattern: /\bretr\.?\s*ut\.?\s*tfr\b/i,
    title: 'Retribuzione Utile TFR',
    category: 'tfr_ferie',
    shortMeaning: 'La cifra del mese su cui si calcola la quota di TFR.',
    explanation:
      'Comprende tutte le voci fisse e continuative dello stipendio (inclusa eventuale festività "SI T.F.R."), esclusi rimborsi spese e buoni pasto.',
  },
  {
    pattern: /\bimp\.?\s*ctr\.?\s*tfr\b/i,
    title: 'Imponibile Contributo 0,50% TFR',
    category: 'tfr_ferie',
    shortMeaning: 'Base INPS usata per il contributo di garanzia TFR.',
    explanation:
      'È l’imponibile previdenziale arrotondato su cui viene calcolato lo 0,50% destinato al Fondo di Garanzia INPS per proteggere il tuo TFR.',
  },
  {
    pattern: /\bctr\.?\s*0[,.]50%?\s*tfr\b/i,
    title: 'Contributo 0,50% Fondo Garanzia TFR',
    category: 'tfr_ferie',
    shortMeaning: 'Quota obbligatoria INPS già inclusa nei conti del TFR.',
    explanation:
      'Piccolo contributo dello 0,50% che alimenta il Fondo di Garanzia INPS (ti protegge in caso di fallimento azienda) e viene scomputato dall’accantonamento mensile TFR.',
  },
  {
    pattern: /\btfr\s*12\s*ap\b/i,
    title: 'Fondo TFR al 31 Dicembre Anno Scorso',
    category: 'tfr_ferie',
    shortMeaning: 'Totale TFR che avevi già accumulato alla fine dell’anno precedente.',
    explanation:
      'Mostra il saldo accantonato del tuo salvadanaio TFR al 31/12 scorso (al netto di eventuali quote già trasferite al fondo pensione).',
  },
  {
    pattern: /\bimp\.?\s*prev\.?\s*pr\b/i,
    title: 'Imponibile INPS Progressivo (Da Inizio Anno)',
    category: 'tasse_inps',
    shortMeaning: 'Totale lordo pensionabile accumulato da gennaio a questo mese.',
    explanation:
      'È il totale da inizio anno su cui si versano i contributi per la tua pensione INPS: ti dà un’idea precisa della crescita della tua RAL nell’anno.',
  },
  {
    pattern: /\bctr\.?\s*prev\.?\s*pr\b/i,
    title: 'Contributi INPS Versati da Inizio Anno',
    category: 'tasse_inps',
    shortMeaning: 'Somma dei contributi trattenuti quest’anno per la pensione.',
    explanation:
      'Indica quanto hai già versato all’INPS a tuo carico dall’inizio dell’anno solare fino a questa busta paga.',
  },
  {
    pattern: /\bimp\.?\s*prev\.?\b/i,
    title: 'Imponibile Previdenziale INPS del Mese',
    category: 'tasse_inps',
    shortMeaning: 'Base del mese su cui si calcola il contributo pensione INPS.',
    explanation:
      'Comprende tutte le somme guadagnate nel mese soggette a contributi pensionistici (esclusi buoni pasto e rimborsi).',
  },
  {
    pattern: /\bimp\.?\s*inail\b/i,
    title: 'Imponibile Assicurazione INAIL',
    category: 'contratto_info',
    shortMeaning: 'Base su cui l’azienda paga la tua assicurazione infortuni INAIL.',
    explanation:
      'Numero statistico su cui il datore di lavoro versa interamente l’assicurazione contro gli infortuni sul lavoro: NON ti viene tolto nulla dallo stipendio.',
  },
  {
    pattern: /\bferie\b/i,
    title: 'Vacanze Pagate (Ferie)',
    category: 'tfr_ferie',
    shortMeaning: 'Giorni o ore di ferie rimaste disponibili da fare.',
    explanation: (_raw, nums) => {
      if (nums.length >= 4) {
        return `Anno precedente: ${nums[0]} · Maturate quest’anno: ${nums[1]} · Usate finora: ${nums[2]} → Rimaste da fare: ${nums[3]}. Formula: ${nums[0]} + ${nums[1]} − ${nums[2]} = ${nums[3]}.`;
      }
      if (nums.length >= 2) {
        return `Mostra quante ferie avevi, quante ne hai maturate quest’anno e il saldo residuo (${nums[nums.length - 1]}) ancora da utilizzare.`;
      }
      return 'Indica i giorni o le ore di ferie pagate ancora a tua disposizione.';
    },
    formula: 'Anno scorso + Maturate quest’anno − Usate = Saldo rimasto',
  },
  {
    pattern: /\bp\.?\s*\.?\s*a\.?\s*r\.?\b|\br\.?\s*o\.?\s*l\.?\b/i,
    title: 'Permessi Retribuiti (P.A.R. / ROL)',
    category: 'tfr_ferie',
    shortMeaning: 'Ore di permesso pagate per commissioni, visite o uscite anticipate.',
    explanation: (_raw, nums) => {
      if (nums.length >= 3) {
        const last = nums[nums.length - 1];
        return `Borsellino ore libere pagate: saldo attuale ${last} ore disponibili (avanzate dall’anno scorso + maturate quest’anno − eventuale utilizzo).`;
      }
      return 'Ore libere pagate che puoi prendere anche a poche ore per volta; se non godute entro la scadenza contrattuale vengono pagate in busta.';
    },
  },
  {
    pattern: /\bex[\s\-]*fest/i,
    title: 'Ex-Festività (Permessi Extra)',
    category: 'tfr_ferie',
    shortMeaning: 'Ore di permesso extra che sostituiscono vecchie feste abolite.',
    explanation:
      'Circa 32 ore all’anno di permesso pagato aggiuntivo; quelle non utilizzate entro l’anno vengono in genere liquidate in busta paga.',
  },
  {
    pattern: /\bbanca\s*ore\b/i,
    title: 'Banca Ore',
    category: 'tfr_ferie',
    shortMeaning: 'Salvadanaio ore extra convertibili in riposo pagato.',
    explanation:
      'Le ore lavorate oltre l’orario possono essere messe qui invece che pagate subito, per prenderti giorni o ore libere in seguito.',
  },
];

function classifyHotspotCategory(
  text: string,
  matchedLine?: WorkPayslipLineItem,
  geometricKind?: 'competenza' | 'trattenuta' | 'informativa'
): PayslipHotspotCategory {
  const n = normalizeText(text);
  if (matchedLine?.kind === 'ticket' || /\bticket\b|\bbuon[oi]\s*past|\bedenred|\bpluxee|\bsodexo/.test(n)) {
    return 'ticket';
  }
  if (
    /\btfr\b|\bferie\b|\bp\.?\s*\.?\s*a\.?\s*r\.?\b|\br\.?\s*o\.?\s*l\.?\b|\bex[\s\-]*fest|\bbanca\s*ore\b/.test(
      n
    )
  ) {
    return 'tfr_ferie';
  }
  if (
    matchedLine?.kind === 'trattenuta' ||
    matchedLine?.trattenuteEur !== undefined ||
    geometricKind === 'trattenuta'
  ) {
    return 'trattenuta';
  }
  if (
    matchedLine?.kind === 'competenza' ||
    matchedLine?.competenzeEur !== undefined ||
    geometricKind === 'competenza'
  ) {
    return 'guadagno';
  }
  if (
    /\bimp\.?\s*(?:fisc|prev|lorda|inail)|\bdetraz|\blav\.?\s*dip|\bf\.?\s*a\.?\s*p\.?\b|\birpef\b|\binps\b|\baddiz|\bad\.?\s*le\b|\bcod\.?\s*1001|\bult\.?\s*detrazione|\btrattamento\s*integrativo|\bdet\.?\s*ne\b/.test(
      n
    )
  ) {
    return 'tasse_inps';
  }
  if (matchedLine?.kind === 'informativa' || geometricKind === 'informativa') {
    return 'contratto_info';
  }
  return 'contratto_info';
}

function buildLineAmountLabel(
  rawSegment: string,
  matchedLine?: WorkPayslipLineItem,
  geometricKind?: 'competenza' | 'trattenuta' | 'informativa'
): string | undefined {
  if (matchedLine) {
    if (matchedLine.kind === 'ticket') {
      const val = matchedLine.competenzeEur ?? matchedLine.informativeEur;
      if (val) {
        return `+${formatEurPlain(val, 2)}${
          matchedLine.quantityOrBase ? ` (${matchedLine.quantityOrBase})` : ''
        }`;
      }
    }
    if (matchedLine.competenzeEur !== undefined) {
      return `+${formatEurPlain(matchedLine.competenzeEur, 2)}`;
    }
    if (matchedLine.trattenuteEur !== undefined) {
      return `-${formatEurPlain(matchedLine.trattenuteEur, 2)}`;
    }
    if (matchedLine.informativeEur !== undefined) {
      return `${formatEurPlain(matchedLine.informativeEur, 2)} (info)`;
    }
  }
  const nums = extractMoneyNumbers(rawSegment);
  if (nums.length === 0) return undefined;
  if (/\bticket\b|\bbuon[oi]\s*past/i.test(rawSegment)) {
    const allNums = (rawSegment.match(/\d{1,4}(?:,\d{2,5})?/g) || [])
      .map((t) => parseNumToken(t))
      .filter((v): v is number => v !== null && v > 0);
    const qty = allNums.find((n) => n >= 1 && n <= 35 && Math.abs(n - Math.round(n)) < 0.01);
    const unit = allNums.find((n) => n >= 2 && n <= 15 && n !== qty);
    const tot = allNums.find((n) => n >= 20 && n !== qty && n !== unit);
    if (tot) {
      return `+${formatEurPlain(tot, 2)}${qty && unit ? ` (${Math.round(qty)} × ${formatEurPlain(unit, 2)})` : ''}`;
    }
  }
  const val = nums[nums.length - 1];
  if (geometricKind === 'competenza') return `+${formatEurPlain(val, 2)}`;
  if (geometricKind === 'trattenuta') return `-${formatEurPlain(val, 2)}`;
  if (geometricKind === 'informativa') return `${formatEurPlain(val, 2)} (info)`;
  return formatEurPlain(val, 2);
}

function buildShortMeaning(explanation: string): string {
  const firstSentence = explanation.split(/(?<=[.!])\s+/)[0] || explanation;
  return firstSentence.length > 110 ? `${firstSentence.slice(0, 107).trim()}…` : firstSentence;
}

function matchPayslipLineItem(
  segmentText: string,
  lineItems: WorkPayslipLineItem[]
): WorkPayslipLineItem | undefined {
  if (lineItems.length === 0) return undefined;
  const normSeg = normalizeText(segmentText);
  const codeMatch = normSeg.match(/^\s*(?:[012]\s+){0,2}(\d{3,5})\s+/);
  const segCode = codeMatch ? codeMatch[1] : null;

  for (const li of lineItems) {
    if (segCode && li.code && li.code === segCode) return li;
  }

  for (const li of lineItems) {
    // If both row and candidate line item have explicit distinct codes, never cross-match
    if (segCode && li.code && segCode !== li.code) continue;
    const descNorm = normalizeText(li.description).replace(/\s*\(buoni pasto\)/g, '');
    if (descNorm.length >= 4 && normSeg.includes(descNorm)) {
      return li;
    }
  }
  return undefined;
}

function splitRowByGaps(
  row: RawSpan[],
  options: {
    inBodyZone: boolean;
    calendarCutX: number;
  }
): RawSpan[][] {
  // Inside the body table, keep the voice code + description + quantities + amount unified as one row,
  // while cutting out the far-right "Presenze mese" calendar grid (Dal/Al/Giorni Ord. Evento...).
  if (options.inBodyZone) {
    const filtered = row.filter((s) => s.left < options.calendarCutX && s.left < 572);
    if (filtered.length === 0) return [];
    return [filtered];
  }

  // Outside body table (header / footer), split cleanly on column/box boundaries
  const groups: RawSpan[][] = [];
  let current: RawSpan[] = [];
  for (const span of row) {
    if (span.left >= 572) continue; // ignore vertical margin print stamps (AUT.N., 10:19:05, DIREZ.CENTRALE)
    if (current.length === 0) {
      current.push(span);
      continue;
    }
    const prev = current[current.length - 1];
    const gap = span.left - prev.right;
    const prevText = joinSpansText(current);
    const prevHasLabel = /[a-zA-ZÀ-ü]{2,}/.test(prevText);
    const prevEndsWithNumber = /[\d,]+$/.test(prev.str.trim());
    const spanStartsWithLetters = /^[a-zA-ZÀ-ü]/.test(span.str.trim());
    const spanIsPureValue = isNumericOnlyText(span.str);

    // Keep "1.972,00" + "Netto da pagare" together
    const isNettoLeadPair =
      isNumericOnlyText(prevText) && /\bnetto\s+(?:da|a)\s+pagare\b/i.test(span.str);
    if (isNettoLeadPair) {
      current.push(span);
      continue;
    }

    // Keep adjacent fragments of the same label token (e.g. "P" + ".A.R." or "EX-FEST" + ".")
    if (gap <= 2 && /^[.,:;\-)\]]/.test(span.str.trim())) {
      current.push(span);
      continue;
    }

    // Hard split when gap is very wide (e.g. separate page-side boxes)
    if (gap > 56) {
      groups.push(current);
      current = [span];
      continue;
    }

    // Keep FERIE / P.A.R. / EX-FEST multi-column numbers together with their label
    if (
      /^\s*(?:FERIE|P\.?\s*\.?\s*A\.?\s*R\.?|ROL|EX[\s\-]*FEST|BANCA\s*ORE)\b/i.test(prevText) &&
      spanIsPureValue &&
      gap < 56
    ) {
      current.push(span);
      continue;
    }

    // Split right after a box numeric value when a new label starts (even with tight 3pt column padding!)
    if (prevEndsWithNumber && spanStartsWithLetters && gap >= 2.5) {
      groups.push(current);
      current = [span];
      continue;
    }

    // Glue a single immediate value after a label if gap is within box width
    if (prevHasLabel && !prevEndsWithNumber && spanIsPureValue && gap <= 54) {
      current.push(span);
      continue;
    }

    // Split right after empty Zucchetti DETRAZIONI/footer headers ("Coniuge", "Figli", "Altri", "N. gg. detr.")
    // or right before the start of a known distinct footer field even when column gap is tight (3-16pt).
    const prevEndsEmptyFooterLabel =
      /(?:^|\s)(?:coniuge|figli|altri|altre|familiari|lav\.?\s*dip\.?|n\.?\s*gg\.?\s*detr\.?(?:\s*(?:mese|prog\.?))?|detr\.?\s*fam\.?(?:\s*(?:mm|progr\.?))?|detr\.?\s*per\s*oneri)$/i.test(
        prevText.trim()
      );
    const spanStartsKnownFooterField =
      /^(?:coniuge|figli|altri|imp\.?\s*(?:fisc|lorda|prev|inail|ctr)|detraz|detr\.?|lav\.?\s*dip|n\.?\s*gg\.?\s*detr|acc\.?\s*tfr|retr\.?\s*ut|tfr\s*12|ctr\.?\s*(?:prev|0[.,]50)|ferie\b|p\.?\s*\.?\s*a\.?\s*r\.?|ex[\s\-]*fest|banca\s*ore)/i.test(
        span.str.trim()
      );
    if (gap >= 3 && spanStartsWithLetters && (prevEndsEmptyFooterLabel || spanStartsKnownFooterField)) {
      groups.push(current);
      current = [span];
      continue;
    }

    if (gap > 16 && spanStartsWithLetters) {
      groups.push(current);
      current = [span];
    } else {
      current.push(span);
    }
  }
  if (current.length > 0) groups.push(current);
  return groups;
}

interface CuBoxDef {
  title: string;
  codeLabel: string;
  category: PayslipHotspotCategory;
  isMoney?: boolean;
  shortMeaning: string;
  explanation: string | ((rawValue: string) => string);
  formula?: string;
}

const CU_FISCAL_BOX_DEFS: Record<string, CuBoxDef> = {
  '1': {
    title: 'Redditi Lavoro Dipendente (Tempo Indeterminato)',
    codeLabel: 'Punto 1 CU',
    category: 'guadagno',
    isMoney: true,
    shortMeaning: 'Lo stipendio annuo su cui hai pagato le tasse IRPEF (già al netto dei contributi INPS).',
    explanation:
      'È l’imponibile fiscale annuo per lavoro a tempo indeterminato: rappresenta la somma degli stipendi lordi dell’anno dopo aver già tolto i contributi INPS per la pensione. È leggermente più basso della RAL.',
    formula: 'Punto 1 ≈ RAL (Punto 4 INPS) − Contributi INPS lavoratore',
  },
  '2': {
    title: 'Redditi Lavoro Dipendente (Tempo Determinato)',
    codeLabel: 'Punto 2 CU',
    category: 'guadagno',
    isMoney: true,
    shortMeaning: 'Lo stipendio annuo imponibile da contratto a tempo determinato o supplenza.',
    explanation:
      'Indica l’imponibile fiscale annuo per rapporti a tempo determinato (inclusi eventuali contratti scolastici a termine). È la base su cui sono state calcolate le ritenute IRPEF.',
  },
  '5': {
    title: 'Giorni di Lavoro Dipendente nell’Anno',
    codeLabel: 'Punto 5 CU',
    category: 'contratto_info',
    isMoney: false,
    shortMeaning: 'Quanti giorni dell’anno hai lavorato e per cui ti spettavano gli sconti IRPEF.',
    explanation: (rawVal) =>
      `Indica i giorni effettivi di rapporto di lavoro nell’anno (valore: ${rawVal}, max 365/366). Su questi giorni vengono proporzionate le detrazioni da lavoro dipendente nel 730.`,
  },
  '8': {
    title: 'Data Inizio Rapporto di Lavoro',
    codeLabel: 'Punto 8 CU',
    category: 'contratto_info',
    isMoney: false,
    shortMeaning: 'Il giorno in cui è iniziato il contratto di lavoro.',
    explanation: 'Segna la data di assunzione o di inizio del rapporto certificato in questa CU.',
  },
  '9': {
    title: 'Data Cessazione Rapporto di Lavoro',
    codeLabel: 'Punto 9 CU',
    category: 'contratto_info',
    isMoney: false,
    shortMeaning: 'Il giorno in cui si è concluso il contratto (vuoto se sei ancora assunto).',
    explanation: 'Indica la data finale del rapporto di lavoro se terminato nel corso dell’anno.',
  },
  '21': {
    title: 'Ritenute IRPEF Pagate nell’Anno',
    codeLabel: 'Punto 21 CU',
    category: 'trattenuta',
    isMoney: true,
    shortMeaning: 'Tutte le tasse IRPEF trattenute dal tuo stipendio da gennaio a dicembre.',
    explanation:
      'È l’IRPEF netta complessiva già versata allo Stato dall’azienda/ente al posto tuo durante tutto l’anno (compreso il conguaglio finale di dicembre).',
    formula: 'IRPEF Netta (Punto 21) = IRPEF Lorda (361) − Detrazioni (374)',
  },
  '22': {
    title: 'Addizionale Regionale all’IRPEF',
    codeLabel: 'Punto 22 CU',
    category: 'trattenuta',
    isMoney: true,
    shortMeaning: 'La tassa annuale dovuta alla tua Regione (sanità e trasporti locali).',
    explanation:
      'È l’addizionale regionale calcolata sul tuo imponibile IRPEF dell’anno certificato; viene poi trattenuta a rate mensili l’anno successivo in busta paga.',
  },
  '26': {
    title: 'Acconto Addizionale Comunale',
    codeLabel: 'Punto 26 CU',
    category: 'trattenuta',
    isMoney: true,
    shortMeaning: 'Anticipo della tassa destinata al tuo Comune per l’anno certificato.',
    explanation:
      'Rappresenta la quota di acconto dell’addizionale comunale già trattenuta per l’anno indicato nella CU.',
  },
  '27': {
    title: 'Saldo Addizionale Comunale',
    codeLabel: 'Punto 27 CU',
    category: 'trattenuta',
    isMoney: true,
    shortMeaning: 'Saldo finale della tassa destinata al tuo Comune per l’anno certificato.',
    explanation:
      'Sommato al Punto 26 costituisce l’intera tassa comunale dovuta per l’anno (mentre il Punto 29 è solo l’anticipo per l’anno nuovo).',
  },
  '29': {
    title: 'Acconto Addizionale Comunale Anno Successivo',
    codeLabel: 'Punto 29 CU',
    category: 'tasse_inps',
    isMoney: true,
    shortMeaning: 'Anticipo (30%) delle tasse comunali calcolato per l’anno dopo.',
    explanation:
      'Non fa parte delle tasse dell’anno vecchio: è la quota di anticipo per l’anno successivo che paghi a piccole rate in busta paga.',
  },
  '361': {
    title: 'IRPEF Lorda (Prima degli Sconti Fiscali)',
    codeLabel: 'Punto 361 CU',
    category: 'tasse_inps',
    isMoney: true,
    shortMeaning: 'Quanto sarebbe stata la tassa IRPEF pura applicando gli scaglioni, prima delle detrazioni.',
    explanation:
      'È l’imposta teorica calcolata per scaglioni sul reddito del Punto 1/2 prima di togliere lo sconto da lavoro dipendente e le altre detrazioni.',
  },
  '367': {
    title: 'Detrazione Lavoro Dipendente (Art. 13 TUIR)',
    codeLabel: 'Punto 367 CU',
    category: 'guadagno',
    isMoney: true,
    shortMeaning: 'Lo sconto automatico sulle tasse riconosciuto a chi lavora come dipendente.',
    explanation:
      'È lo sconto fiscale principale che riduce l’IRPEF lorda del Punto 361 in proporzione al reddito e ai giorni lavorati (Punto 5).',
  },
  '374': {
    title: 'Totale Detrazioni sulle Tasse',
    codeLabel: 'Punto 374 CU',
    category: 'guadagno',
    isMoney: true,
    shortMeaning: 'La somma di tutti gli sconti IRPEF applicati nell’anno (meno tasse pagate).',
    explanation:
      'Raccoglie tutte le detrazioni riconosciute dal sostituto d’imposta (lavoro dipendente, familiari a carico, oneri) che hanno abbassato l’IRPEF lorda.',
    formula: 'IRPEF Netta (375) = IRPEF Lorda (361) − Totale Detrazioni (374)',
  },
  '375': {
    title: 'Imposta Netta Annuale',
    codeLabel: 'Punto 375 CU',
    category: 'trattenuta',
    isMoney: true,
    shortMeaning: 'L’IRPEF finale dovuta dopo aver tolto tutte le detrazioni.',
    explanation:
      'Coincide normalmente con le Ritenute IRPEF del Punto 21: è il risultato di IRPEF Lorda (361) meno Detrazioni (374).',
  },
  '391': {
    title: 'Trattamento Integrativo (Ex Bonus 100 €)',
    codeLabel: 'Punto 391 CU',
    category: 'guadagno',
    isMoney: true,
    shortMeaning: 'Bonus fiscale netto erogato in busta paga per i redditi entro le soglie di legge.',
    explanation:
      'Somma extra netta riconosciuta dallo Stato direttamente in busta paga durante l’anno a riduzione del carico fiscale.',
  },
  '441': {
    title: 'Contributi Assistenza Sanitaria (Es. Metasalute / Fondo Est)',
    codeLabel: 'Punto 441 CU',
    category: 'guadagno',
    isMoney: true,
    shortMeaning: 'Soldi versati per la tua assicurazione sanitaria integrativa che non pagano tasse.',
    explanation:
      'Indica i contributi di assistenza sanitaria versati (fino a 3.615,20 €/anno esclusi dal reddito imponibile IRPEF).',
  },
  '449': {
    title: 'Altri Redditi / Premi Imponibili',
    codeLabel: 'Punto 449 CU',
    category: 'guadagno',
    isMoney: true,
    shortMeaning: 'Importo relativo a premi o somme aggiuntive certificate nella sezione.',
    explanation: 'Riepiloga somme accessorie o premi certificati dal sostituto d’imposta.',
  },
  '474': {
    title: 'Welfare Aziendale & Fringe Benefit Esentasse',
    codeLabel: 'Punto 474 CU',
    category: 'guadagno',
    isMoney: true,
    shortMeaning: 'Valore di buoni spesa, benzina, bollette o welfare ricevuti senza pagarci tasse.',
    explanation:
      'Raccoglie i fringe benefit e il welfare aziendale erogati nell’anno entro la soglia di esenzione fiscale e contributiva.',
  },
  '806': {
    title: 'TFR Accantonato al 31/12 (Quota in Azienda / Tesoreria)',
    codeLabel: 'Punto 806 CU',
    category: 'tfr_ferie',
    isMoney: true,
    shortMeaning: 'Quota di liquidazione TFR maturata nell’anno e rimasta in azienda o Tesoreria INPS.',
    explanation:
      'Indica il TFR maturato nel corso dell’anno (o il saldo accantonato) che resta custodito dall’azienda o dal Fondo Tesoreria INPS.',
  },
  '809': {
    title: 'TFR Erogato / Accantonato Complessivo',
    codeLabel: 'Punto 809 CU',
    category: 'tfr_ferie',
    isMoney: true,
    shortMeaning: 'Totale TFR accantonato o maturato indicato nel riepilogo di fine rapporto.',
    explanation:
      'Mostra l’ammontare del TFR accantonato presso il datore di lavoro (punti 806–810 della sezione Trattamento di Fine Rapporto).',
  },
  '810': {
    title: 'TFR Maturato nell’Anno in Azienda',
    codeLabel: 'Punto 810 CU',
    category: 'tfr_ferie',
    isMoney: true,
    shortMeaning: 'Quanto nuovo TFR si è aggiunto al tuo salvadanaio aziendale nell’anno.',
    explanation: 'Quota di liquidazione TFR maturata sugli stipendi di quest’anno.',
  },
  '811': {
    title: 'TFR Versato a Fondo Pensione Complementare',
    codeLabel: 'Punto 811 CU',
    category: 'tfr_ferie',
    isMoney: true,
    shortMeaning: 'Quota di TFR trasferita direttamente nel tuo fondo pensione integrativo.',
    explanation:
      'Indica il TFR destinato alla previdenza complementare (es. Fondo Cometa, Fon.Te., Fondo Espero) invece che lasciato in azienda.',
  },
  '812': {
    title: 'TFR Maturato al Fondo Pensione',
    codeLabel: 'Punto 812 CU',
    category: 'tfr_ferie',
    isMoney: true,
    shortMeaning: 'Importo del TFR maturato e conferito al fondo pensione nell’anno.',
    explanation: 'Quota di TFR destinata al tuo fondo di previdenza complementare.',
  },
  '813': {
    title: 'TFR Complessivo Destinato a Previdenza Complementare',
    codeLabel: 'Punto 813 CU',
    category: 'tfr_ferie',
    isMoney: true,
    shortMeaning: 'Totale TFR versato nel fondo pensione integrativo certificato nella CU.',
    explanation: 'Riepiloga l’importo del TFR conferito al fondo pensione.',
  },
  '920': {
    title: 'Imposta Sostitutiva sulla Rivalutazione TFR',
    codeLabel: 'Punto 920 CU',
    category: 'tasse_inps',
    isMoney: true,
    shortMeaning: 'Piccola tassa (17%) applicata solo sugli interessi di rivalutazione del TFR.',
    explanation:
      'Ogni anno il tuo TFR accumulato cresce per legge (1,5% + 75% dell’inflazione): il Punto 920 indica la piccola tassa pagata su quella rivalutazione.',
  },
};

const CU_INPS_BOX_DEFS: Record<string, CuBoxDef> = {
  '4': {
    title: 'Imponibile Previdenziale INPS (= RAL Reale)',
    codeLabel: 'Punto 4 INPS',
    category: 'guadagno',
    isMoney: true,
    shortMeaning: 'La tua vera RAL certificata all’INPS prima delle trattenute per la pensione.',
    explanation:
      'Nella sezione Dati Previdenziali INPS, il Punto 4 indica tutto lo stipendio lordo su cui vengono calcolati i tuoi contributi pensionistici: è il numero più preciso per conoscere la tua RAL dell’anno.',
  },
  '5': {
    title: 'Contributi INPS a Carico del Lavoratore',
    codeLabel: 'Punto 5 INPS',
    category: 'trattenuta',
    isMoney: true,
    shortMeaning: 'I soldi trattenuti dal tuo lordo e versati all’INPS per la tua futura pensione.',
    explanation:
      'Indica i contributi previdenziali obbligatori (circa 9,19%) pagati da te durante l’anno; sottraendo questi dalla RAL ottieni circa l’Imponibile Fiscale del Punto 1.',
  },
  '6': {
    title: 'Contributi INPS Lavoratore / Mesi Coperti',
    codeLabel: 'Punto 6 INPS',
    category: 'tasse_inps',
    isMoney: false,
    shortMeaning: 'Riepilogo contributi INPS trattenuti oppure mesi dell’anno coperti da contributi.',
    explanation:
      'A seconda del tracciato CU, questo riquadro mostra i contributi previdenziali trattenuti al lavoratore o l’indicazione dei mesi retribuiti ("Tutti" se hai lavorato l’intero anno).',
  },
  '18': {
    title: 'Imponibile Pensionistico Dipendenti Pubblici (= RAL PA)',
    codeLabel: 'Punto 18 INPS PA',
    category: 'guadagno',
    isMoney: true,
    shortMeaning: 'La tua RAL annua certificata per la gestione pensionistica pubblica NoiPA / ex-INPDAP.',
    explanation:
      'Nella Sezione 2 Dipendenti Pubblici, il Punto 18 indica l’imponibile pensionistico annuo su cui si calcolano i contributi per la pensione statale.',
  },
  '20': {
    title: 'Contributi Previdenziali a Carico Lavoratore (PA)',
    codeLabel: 'Punto 20 INPS PA',
    category: 'trattenuta',
    isMoney: true,
    shortMeaning: 'Contributi pensionistici versati nell’anno dal dipendente pubblico.',
    explanation:
      'Indica i contributi trattenuti sullo stipendio NoiPA destinati alla tua futura pensione INPS Gestione Dipendenti Pubblici.',
  },
};

function isCertificazioneUnicaPage(rows: RawSpan[][]): boolean {
  const fullNorm = normalizeText(rows.map((r) => joinSpansText(r)).join('\n'));
  if (
    /\bcertificazione\s*unica\b|\bmodello\s*cu\b|\bcu\s*20[1-3]\d\b|\bcud\b/.test(fullNorm) ||
    (/dati\s*relativi\s*al\s*datore\s*di\s*lavoro/.test(fullNorm) &&
      /dati\s*fiscali|dati\s*relativi\s*al\s*dipendente/.test(fullNorm)) ||
    (/\bredditi\s*(?:di\s*)?lavoro\s*dipendente\b/.test(fullNorm) &&
      /\britenute\s*irpef\b|\bimposta\s*lorda\b|\baddizionale\s*regionale\b/.test(fullNorm)) ||
    (/\bdati\s*previdenziali\b/.test(fullNorm) && /\bimponibile\s*previdenziale\b/.test(fullNorm)) ||
    (/\b361\b/.test(fullNorm) && /\b374\b/.test(fullNorm) && /\b375\b/.test(fullNorm)) ||
    (/\b806\b/.test(fullNorm) && /\b807\b/.test(fullNorm) && /\b808\b/.test(fullNorm))
  ) {
    return true;
  }
  return false;
}

function isCuBoxToken(str: string): string | null {
  const clean = str.trim().replace(/[.:]$/, '');
  if (/^\d{1,3}$/.test(clean) && Number(clean) >= 1 && Number(clean) <= 999) {
    return clean;
  }
  return null;
}

function formatCuBoxValueLabel(def: CuBoxDef, rawVal: string): string {
  const n = parseNumToken(rawVal);
  if (def.isMoney && n !== null) {
    if (def.category === 'trattenuta') return `-${formatEurPlain(n, 2)}`;
    if (def.category === 'guadagno' && !/18|4\b|1\b|2\b/.test(def.codeLabel)) {
      return `+${formatEurPlain(n, 2)}`;
    }
    return formatEurPlain(n, 2);
  }
  return rawVal.trim();
}

function extractCuPdfAnnotationsForPage(
  rows: RawSpan[][],
  pageNumber: number,
  pageWidth: number,
  pageHeight: number,
  cuData?: WorkRalHistoryItem | null
): PayslipPdfHotspot[] {
  const hotspots: PayslipPdfHotspot[] = [];
  let seq = 0;
  let section: 'fiscal' | 'inps_s1' | 'inps_s2' | 'inail' | 'annotazioni' = 'fiscal';

  const seenBoxKeys = new Set<string>();
  const addBoxHotspot = (
    boxCode: string,
    def: CuBoxDef,
    spansToWrap: RawSpan[],
    rawValue: string
  ) => {
    const key = `${section}:${boxCode}:${Math.round(spansToWrap[0].top / 6)}`;
    if (seenBoxKeys.has(key)) return;
    seenBoxKeys.add(key);

    const expl =
      typeof def.explanation === 'function' ? def.explanation(rawValue) : def.explanation;
    const amountLabel = formatCuBoxValueLabel(def, rawValue);
    hotspots.push({
      id: `p${pageNumber}-cu-${section}-${boxCode}-${++seq}`,
      pageNumber,
      rectPct: toRectPct(spansToWrap, pageWidth, pageHeight, 4, 2.5),
      title: `${def.codeLabel} · ${def.title}`,
      code: def.codeLabel,
      category: def.category,
      amountLabel,
      shortMeaning: def.shortMeaning,
      explanation: expl,
      ...(def.formula ? { formula: def.formula } : {}),
      rawText: `${def.codeLabel} ${rawValue}`.trim(),
    });
  };

  for (let rIdx = 0; rIdx < rows.length; rIdx++) {
    const row = rows[rIdx];
    const rowNorm = normalizeText(joinSpansText(row));

    if (
      /dati\s*previdenziali|sezione\s*1\b.*inps|inps\s*lavoratori\s*subordinati(?!\s+gestione\s+pubblica)/.test(
        rowNorm
      )
    ) {
      section = 'inps_s1';
    } else if (
      /sezione\s*2\b.*dipendenti\s*pubblici|inps\s*lavoratori.*gestione\s*pubblica/.test(rowNorm)
    ) {
      section = 'inps_s2';
    } else if (/dati\s*assicurativi\s*inail/.test(rowNorm)) {
      section = 'inail';
    } else if (
      /trattamento\s*di\s*fine\s*rapporto,\s*altre\s*indennita|\bt\.?f\.?r\.?\b.*accantonat/.test(
        rowNorm
      )
    ) {
      section = 'fiscal';
    } else if (
      /\bannotazioni\b/.test(rowNorm) &&
      (rowNorm.length < 44 || /cod\.?\s*[a-z]{2}/i.test(rowNorm) || /^(?:descrizione\s+)?annotazioni/i.test(rowNorm))
    ) {
      section = 'annotazioni';
    }

    if (section === 'inail') continue;

    // 1. High-level Identity / Summary headers
    if (
      /dati\s*relativi\s*al\s*datore\s*di\s*lavoro|sostituto\s*d['’]?imposta/.test(rowNorm) &&
      rowNorm.length < 90
    ) {
      hotspots.push({
        id: `p${pageNumber}-cu-hdr-${++seq}`,
        pageNumber,
        rectPct: toRectPct(row, pageWidth, pageHeight, 4, 2.5),
        title: 'Dati del Datore di Lavoro (Sostituto d’Imposta)',
        category: 'contratto_info',
        ...(cuData?.company ? { amountLabel: cuData.company } : {}),
        shortMeaning: 'Chi ti ha pagato lo stipendio e ha versato le tasse allo Stato al posto tuo.',
        explanation:
          'Qui trovi nome, codice fiscale e sede dell’azienda (o ente pubblico) che certifica i compensi e le imposte versate durante l’anno.',
        rawText: joinSpansText(row),
      });
      continue;
    }

    if (/dati\s*relativi\s*al\s*dipendente|percipiente/.test(rowNorm) && rowNorm.length < 90) {
      hotspots.push({
        id: `p${pageNumber}-cu-hdr-${++seq}`,
        pageNumber,
        rectPct: toRectPct(row, pageWidth, pageHeight, 4, 2.5),
        title: 'Dati del Lavoratore (Percipiente)',
        category: 'contratto_info',
        shortMeaning: 'I tuoi dati anagrafici e il tuo Codice Fiscale a cui è intestata la CU.',
        explanation:
          'Verifica che nome, cognome, Codice Fiscale e Comune di residenza siano corretti: servono al fisco per associare la CU alla tua dichiarazione 730.',
        rawText: joinSpansText(row),
      });
      continue;
    }

    // 2. Annotazioni codes (e.g. Cod. AI, Cod. AL, Cod. ZZ)
    if (section === 'annotazioni' || /\bcod\.?\s*[a-z]{2}\b/i.test(rowNorm)) {
      const codMatch = rowNorm.match(/\bcod\.?\s*([a-z]{2})\b/i);
      if (codMatch) {
        const codeUp = codMatch[1].toUpperCase();
        const isAi = codeUp === 'AI';
        const rowNums = extractMoneyNumbers(joinSpansText(row));
        hotspots.push({
          id: `p${pageNumber}-cu-ann-${codeUp}-${++seq}`,
          pageNumber,
          rectPct: toRectPct(row, pageWidth, pageHeight, 4, 2.5),
          title: isAi
            ? 'Annotazione Cod. AI · Dettaglio Redditi & Periodo'
            : `Annotazione CU · Codice ${codeUp}`,
          code: `Cod. ${codeUp}`,
          category: isAi ? 'guadagno' : 'contratto_info',
          ...(rowNums.length > 0 ? { amountLabel: formatEurPlain(rowNums[rowNums.length - 1], 2) } : {}),
          shortMeaning: isAi
            ? 'Nota ufficiale che conferma l’importo del reddito da lavoro dipendente e i giorni lavorati.'
            : 'Nota informativa obbligatoria del datore di lavoro per chiarire singole voci della CU.',
          explanation: isAi
            ? 'Il codice AI nelle Annotazioni specifica nel dettaglio gli emolumenti di lavoro dipendente (tempo indeterminato o determinato) già sommati nella parte fiscale.'
            : 'Le annotazioni al fondo della CU forniscono al CAF/730 dettagli aggiuntivi su detrazioni, premi, fondo pensione o periodi particolari.',
          rawText: joinSpansText(row),
        });
        continue;
      }
    }

    const activeDefs =
      section === 'inps_s1' || section === 'inps_s2' ? CU_INPS_BOX_DEFS : CU_FISCAL_BOX_DEFS;

    // 3. Inline Box + Value pairs inside same row (e.g., "361  6.478,06  367  1.965,45" or span "4 34250,00")
    for (let sIdx = 0; sIdx < row.length; sIdx++) {
      const sp = row[sIdx];
      // Case 3a: Single span containing "BOX_CODE VALUE" together
      const combinedMatch = sp.str.trim().match(/^(\d{1,3})\s+(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})$/);
      if (combinedMatch) {
        const bCode = combinedMatch[1];
        const def = activeDefs[bCode];
        if (def) {
          const valNum = parseNumToken(combinedMatch[2]);
          if (!def.isMoney || (valNum !== null && valNum > 0)) {
            addBoxHotspot(bCode, def, [sp], combinedMatch[2]);
            continue;
          }
        }
      }

      // Case 3b: Box span followed immediately on the right by numeric/date span
      const bCode = isCuBoxToken(sp.str);
      if (bCode && activeDefs[bCode] && sIdx + 1 < row.length) {
        const def = activeDefs[bCode];
        const nextSp = row[sIdx + 1];
        const dx = nextSp.left - sp.right;
        if (dx >= -2 && dx <= 95 && !isCuBoxToken(nextSp.str)) {
          const valNum = parseNumToken(nextSp.str);
          const isDateLike = /^\d{2}[\/\-.]\d{2}[\/\-.]\d{4}$/.test(nextSp.str.trim());
          const isDaysLike = bCode === '5' && section === 'fiscal' && /^\d{1,3}$/.test(nextSp.str.trim());
          if (
            (def.isMoney && valNum !== null && valNum > 0 && /,\d{2}|\.\d{2}/.test(nextSp.str)) ||
            (!def.isMoney && (isDateLike || isDaysLike || /[a-zA-Z0-9]/.test(nextSp.str)))
          ) {
            if (!(section === 'inps_s1' && bCode === '6' && /tutti/i.test(nextSp.str))) {
              addBoxHotspot(bCode, def, [sp, nextSp], nextSp.str);
            }
          }
        }
      }
    }

    // 4. Stacked Agenzia Entrate CU Grid: Header Row of Box Numbers -> Value Row Below (dy 1..38pt)
    const boxSpansOnRow = row
      .map((sp) => ({ sp, code: isCuBoxToken(sp.str) }))
      .filter((x): x is { sp: RawSpan; code: string } => Boolean(x.code && activeDefs[x.code]));

    if (boxSpansOnRow.length >= 2) {
      let targetValueRow: RawSpan[] | null = null;
      for (let offset = 1; offset <= 2 && rIdx + offset < rows.length; offset++) {
        const candRow = rows[rIdx + offset];
        const dy = candRow[0].top - row[0].bottom;
        if (dy < 1 || dy > 38) continue;
        const hasMoneyOrDate = candRow.some(
          (s) =>
            extractMoneyNumbers(s.str).length > 0 ||
            /^\d{2}[\/\-.]\d{2}[\/\-.]\d{4}$/.test(s.str.trim()) ||
            /^\d{1,3}$/.test(s.str.trim())
        );
        const candBoxes = candRow.filter((s) => isCuBoxToken(s.str) !== null).length;
        if (hasMoneyOrDate && candBoxes < boxSpansOnRow.length) {
          targetValueRow = candRow;
          break;
        }
      }

      if (targetValueRow) {
        for (const { sp: boxSpan, code: bCode } of boxSpansOnRow) {
          const def = activeDefs[bCode];
          if (!def) continue;

          // Find closest horizontally aligned non-box value span in targetValueRow
          let bestVal: RawSpan | null = null;
          let bestDist = Infinity;
          for (const vSpan of targetValueRow) {
            if (isCuBoxToken(vSpan.str) && !def.isMoney && bCode !== '5') continue;
            const vNum = parseNumToken(vSpan.str);
            const hasCents = /,\d{2}|\.\d{2}/.test(vSpan.str);
            if (def.isMoney && (vNum === null || vNum <= 0 || !hasCents)) continue;
            if (!def.isMoney) {
              const trimV = vSpan.str.trim();
              if (!trimV || trimV.length > 20) continue;
              if (bCode === '5' && section === 'fiscal' && !/^\d{1,3}$/.test(trimV)) continue;
              if ((bCode === '8' || bCode === '9') && !/\d{2}[\/\-. ]\d{2}/.test(trimV)) continue;
            }
            const dist = Math.abs(vSpan.centerX - boxSpan.centerX);
            if (dist <= 52 && dist < bestDist) {
              bestDist = dist;
              bestVal = vSpan;
            }
          }

          if (bestVal) {
            addBoxHotspot(bCode, def, [boxSpan, bestVal], bestVal.str);
          }
        }
      }
    }

    // 5. Descriptive Label + Value fallback (if CU uses textual rows without box grid)
    const rowText = joinSpansText(row);
    const moneyOnRow = extractMoneyNumbers(rowText);
    if (moneyOnRow.length > 0) {
      const descriptiveRules: Array<{ rx: RegExp; code: string; def: CuBoxDef }> = [
        { rx: /\bredditi\s*(?:di\s*)?lavoro\s*dipendente\b/, code: '1', def: CU_FISCAL_BOX_DEFS['1'] },
        { rx: /\bimponibile\s*(?:previdenziale|inps|pensionistico)\b/, code: '4', def: CU_INPS_BOX_DEFS['4'] },
        { rx: /\bcontributi\s*(?:a\s*carico\s*del\s*lavoratore|previdenziali)\b/, code: '5', def: CU_INPS_BOX_DEFS['5'] },
        { rx: /\britenute\s*irpef\b/, code: '21', def: CU_FISCAL_BOX_DEFS['21'] },
        { rx: /\baddizionale\s*regionale\b/, code: '22', def: CU_FISCAL_BOX_DEFS['22'] },
        { rx: /\baddizionale\s*comunale\b/, code: '27', def: CU_FISCAL_BOX_DEFS['27'] },
        { rx: /\bimposta\s*lorda\b/, code: '361', def: CU_FISCAL_BOX_DEFS['361'] },
        { rx: /\btotale\s*detrazioni\b/, code: '374', def: CU_FISCAL_BOX_DEFS['374'] },
        { rx: /\btfr\s*accantonato\b/, code: '809', def: CU_FISCAL_BOX_DEFS['809'] },
      ];
      for (const dr of descriptiveRules) {
        if (dr.rx.test(rowNorm)) {
          const lastMoney = moneyOnRow[moneyOnRow.length - 1];
          if (lastMoney > 0) {
            addBoxHotspot(
              dr.code,
              dr.def,
              row,
              formatEurPlain(lastMoney, 2).replace(/\s*€$/, '')
            );
            break;
          }
        }
      }
    }
  }

  return hotspots;
}

const NOISE_ONLY_ROW_RX =
  /^(?:dal|al|prev|fisc|cod|descrizione|ore o giorni|compenso unitario|trattenute|competenze|presenze mese|dati fiscali|dati previdenziali|altri dati|legenda|note|detrazioni|coniuge|figli|altri|altre|familiari|detr\.?\s*per\s*oneri|detr\.?\s*fam\.?\s*(?:mm|progr\.?)|n\.?\s*gg\.?\s*detr\.?\s*(?:mese|prog\.?)|a\.?\s*prec\.?|spett\.?|godute|saldo|giorni|settimane|fondi\s*mm|c\.?\s*ore\s*[a-z]+|data\s*(?:valu|a\.?co|fine\s*rapporto)|maturazione\s*ferie|orario\s*settimanale|centro\s*di\s*costo|n\.?ro\s*matricola|numerazione\s*unica|prov\.?\s*lavoro|cod\.?\s*inps|descr\.?\s*banca|versamento\s*in\s*c\/c|ac\s*:|ap\s*:|reg\.|com\.|totale\s*totale)$/i;

const FOOTER_FIELD_NOISE_IN_BODY_RX =
  /\b(?:coniuge|figli|imp\.?\s*lorda\s*(?:mese|prog)|imp\.?\s*fisc\.?\s*(?:mese|prog)|detraz\.?\s*(?:mese|prog|l\.?\s*dip)|lav\.?\s*dip\.?|n\.?\s*gg\.?\s*detr|acc\.?\s*tfr|retr\.?\s*ut\.?\s*tfr|tfr\s*12\s*ap|imp\.?\s*prev\.?|ctr\.?\s*(?:prev|0[,.]50)|imp\.?\s*inail|dati\s+fiscali|dati\s+previdenziali|altri\s+dati|versamento\s+in\s+c\/c)\b/i;

export async function extractPayslipPdfAnnotationsForPage(
  page: PdfPageLike,
  pageNumber: number,
  payslip?: WorkPayslipEntry | null,
  options?: {
    documentKind?: 'payslip' | 'cu_cud';
    cuData?: WorkRalHistoryItem | null;
  }
): Promise<PayslipPageAnnotationResult> {
  const viewport = page.getViewport({ scale: 1 });
  const pageWidth = Math.max(1, viewport.width);
  const pageHeight = Math.max(1, viewport.height);
  const textContent = await page.getTextContent();

  const spans: RawSpan[] = [];
  for (const raw of textContent.items) {
    const item = raw as PdfTextContentItemLike;
    if (!item || typeof item.str !== 'string') continue;
    const str = item.str.replace(/\s+/g, ' ').trim();
    if (!str) continue;
    const tr = multiplyAffine(viewport.transform, item.transform || [1, 0, 0, 1, 0, 0]);
    const fontSize = Math.max(6, Math.hypot(tr[2], tr[3]) || Math.abs(item.height || 9) || 9);
    const width = Math.max(4, Number(item.width || 0) * (viewport.scale || 1));
    const left = tr[4];
    const baselineY = tr[5];
    const top = baselineY - fontSize * 0.88;
    const height = fontSize * 1.18;
    spans.push({
      str,
      left,
      top,
      baselineY,
      right: left + width,
      bottom: top + height,
      width,
      height,
      centerX: left + width / 2,
    });
  }

  if (spans.length === 0) {
    return {
      pageNumber,
      width: pageWidth,
      height: pageHeight,
      hasTextLayer: false,
      hotspots: [],
    };
  }

  const rows = clusterSpansIntoRows(spans, 2.85);

  // Route Certificazione Unica (CU / ex CUD) pages to specialized CU box annotator
  if (
    options?.documentKind === 'cu_cud' ||
    (!payslip && isCertificazioneUnicaPage(rows))
  ) {
    const cuHotspots = extractCuPdfAnnotationsForPage(
      rows,
      pageNumber,
      pageWidth,
      pageHeight,
      options?.cuData
    );
    return {
      pageNumber,
      width: pageWidth,
      height: pageHeight,
      hasTextLayer: true,
      hotspots: cuHotspots,
    };
  }

  // Locate Zucchetti body table boundaries & "Presenze mese" X cutoff dynamically
  let bodyStartTop = -1;
  let bodyEndTop = pageHeight * 0.82;
  let calendarCutX = pageWidth * 0.96;
  let trattenuteColRightX = -1;
  let competenzeColLeftX = -1;

  for (const row of rows) {
    const joined = normalizeText(joinSpansText(row));
    if (
      /\bdescrizione\b/.test(joined) &&
      (/\bcompetenze\b/.test(joined) || /\btrattenute\b/.test(joined) || /\bimporto\b/.test(joined))
    ) {
      bodyStartTop = row[0].bottom + 2;
      const trattSpan = row.find((s) => /trattenut/i.test(s.str));
      const compSpan = row.find((s) => /competenze/i.test(s.str));
      const presenzeSpan = row.find((s) => /presenze|dal|evento/i.test(s.str));
      if (trattSpan) trattenuteColRightX = trattSpan.right + 4;
      if (compSpan) competenzeColLeftX = compSpan.left - 8;
      if (compSpan && compSpan.right < pageWidth * 0.72) {
        calendarCutX = Math.min(calendarCutX, compSpan.right + 14);
      } else if (presenzeSpan && presenzeSpan.left > pageWidth * 0.55) {
        calendarCutX = Math.min(calendarCutX, presenzeSpan.left - 8);
      }
    }
    if (
      bodyStartTop > 0 &&
      row[0].top > bodyStartTop &&
      (/\btotale\s*totale\b/i.test(joined) ||
        /^\s*totale\s+\d[\d.,]*\s+\d[\d.,]*\b/i.test(joined) ||
        /\btotale\s+(?:competenze|trattenute)\b/i.test(joined) ||
        /\bnetto\s+(?:da|a)\s+pagare\b/i.test(joined) ||
        /\bdati\s+(?:fiscali|previdenziali)\b/i.test(joined) ||
        /\bdetrazioni\b/i.test(joined) ||
        /\b(?:coniuge|figli)\b.*\b(?:altri|imp\.?\s*lorda|detraz)\b/i.test(joined) ||
        /\bimp\.?\s*(?:fisc|lorda|prev|inail|ctr\.?\s*tfr)\b/i.test(joined) ||
        /\bdetraz\.?\s*(?:mese|prog|l\.?\s*dip)\b/i.test(joined) ||
        /\b(?:acc\.?\s*tfr|retr\.?\s*ut\.?\s*tfr|tfr\s*12\s*ap)\b/i.test(joined) ||
        /\b(?:altri\s+dati|versamento\s+in\s+c\/c)\b/i.test(joined) ||
        /^\s*(?:ferie|p\.?\s*\.?\s*a\.?\s*r\.?|rol|ex[\s\-]*fest\.?)\b.*\b(?:a\.?\s*prec\.?|spett\.?|godute|saldo)\b/i.test(
          joined
        ))
    ) {
      bodyEndTop = Math.min(bodyEndTop, row[0].top - 2);
    }
  }

  const lineItems = payslip?.lineItems || [];
  const hotspots: PayslipPdfHotspot[] = [];
  let seq = 0;

  // 1. Detect stacked column label -> value pairs in top fixed salary header (Zucchetti MINIMO / SCATTI / Totale retributivo)
  const consumedRowIndices = new Set<number>();
  for (let rIdx = 0; rIdx < rows.length - 1; rIdx++) {
    const row = rows[rIdx];
    const nextRow = rows[rIdx + 1];
    if (bodyStartTop > 0 && row[0].top >= bodyStartTop) break;
    const dy = nextRow[0].top - row[0].bottom;
    if (dy < 1 || dy > 22) continue;

    const headerCandidates = row.filter((s) =>
      /^(?:MINIMO|SCATTI|SC\.CONG\.|PR\.PROD\.|SUPERM\.|SUP\.ASS\.|EL\.RETR\.|E\.D\.R\.|I\.V\.C\.|AD\.PERS\.|Totale retributivo)$/i.test(
        s.str.trim()
      )
    );
    if (headerCandidates.length === 0) continue;

    for (const labelSpan of headerCandidates) {
      const matchingVal = nextRow.find(
        (v) => isNumericOnlyText(v.str) && Math.abs(v.centerX - labelSpan.centerX) <= 34
      );
      if (!matchingVal) continue;

      const pairedText = `${labelSpan.str} ${matchingVal.str}`;
      const matchedRule = SPECIAL_SUMMARY_AND_HEADER_RULES.find((r) =>
        r.pattern.test(labelSpan.str.trim())
      );
      if (!matchedRule) continue;
      const valNum = parseNumToken(matchingVal.str);
      const amountLabel = valNum !== null ? formatEurPlain(valNum, 2) : matchingVal.str;
      const explanation =
        typeof matchedRule.explanation === 'function'
          ? matchedRule.explanation(pairedText, valNum !== null ? [valNum] : [])
          : matchedRule.explanation;

      hotspots.push({
        id: `p${pageNumber}-hdr-${++seq}`,
        pageNumber,
        rectPct: toRectPct([labelSpan, matchingVal], pageWidth, pageHeight, 4, 2.5),
        title:
          typeof matchedRule.title === 'function'
            ? matchedRule.title(pairedText)
            : matchedRule.title,
        category: matchedRule.category,
        amountLabel,
        shortMeaning: matchedRule.shortMeaning,
        explanation,
        rawText: pairedText,
      });
      consumedRowIndices.add(rIdx + 1);
    }
  }

  // 2. Process all rows (Header metadata, Body voices, Totals & Footer boxes)
  for (let rIdx = 0; rIdx < rows.length; rIdx++) {
    if (consumedRowIndices.has(rIdx)) continue;
    const row = rows[rIdx];
    const rowJoined = joinSpansText(row);

    // Handle Zucchetti "Totale Totale 650,61 2622,61" or "Totale 650,61 2622,61" footer totals row BEFORE splitting by column gaps
    const isFooterTotalsRow =
      /^\s*totale\s*totale\b/i.test(rowJoined) ||
      (bodyStartTop > 0 &&
        row[0].top > bodyStartTop &&
        /^\s*totale\s+\d[\d.,]*\s+\d[\d.,]*\s*$/i.test(rowJoined));
    if (isFooterTotalsRow) {
      const bodyTotalsSpans = row.filter((s) => s.left < 572);
      const numSpans = bodyTotalsSpans.filter((s) => isNumericOnlyText(s.str));
      if (numSpans.length >= 2) {
        const v0 = parseNumToken(numSpans[0].str);
        const v1 = parseNumToken(numSpans[1].str);
        if (v0 !== null) {
          hotspots.push({
            id: `p${pageNumber}-tot-tratt-${++seq}`,
            pageNumber,
            rectPct: toRectPct([numSpans[0]], pageWidth, pageHeight, 4, 2.5),
            title: 'Totale Trattenute (Tasse + INPS)',
            category: 'trattenuta',
            amountLabel: `-${formatEurPlain(v0, 2)}`,
            shortMeaning: 'Somma totale delle tasse e dei contributi tolti dal lordo.',
            explanation:
              'Raccoglie tutte le trattenute del mese (contributi pensione INPS/FAP, IRPEF, addizionali regionali/comunali e conguagli a debito) sottratte dal Totale Competenze.',
            rawText: `Totale Trattenute ${numSpans[0].str}`,
          });
        }
        if (v1 !== null) {
          hotspots.push({
            id: `p${pageNumber}-tot-comp-${++seq}`,
            pageNumber,
            rectPct: toRectPct([numSpans[1]], pageWidth, pageHeight, 4, 2.5),
            title: 'Totale Competenze (Lordo del Mese)',
            category: 'guadagno',
            amountLabel: `+${formatEurPlain(v1, 2)}`,
            shortMeaning: 'Somma di tutto il lordo guadagnato prima delle trattenute.',
            explanation:
              'Raccoglie tutte le voci positive guadagnate nel mese (stipendio, festività, straordinari, premi) prima di calcolare tasse e contributi INPS.',
            rawText: `Totale Competenze ${numSpans[1].str}`,
          });
        }
      }
      continue;
    }

    const rowTop = row[0].top;
    const inBodyZone = bodyStartTop > 0 && rowTop >= bodyStartTop && rowTop <= bodyEndTop;

    const segments = splitRowByGaps(row, {
      inBodyZone,
      calendarCutX,
    });

    for (const segSpans of segments) {
      const segText = joinSpansText(segSpans);
      if (!segText || segText.length < 3) continue;
      if (NOISE_ONLY_ROW_RX.test(segText)) continue;
      if (/^giorni\s+ord\b/i.test(segText) || /^evento\b/i.test(segText)) continue;

      // Skip Zucchetti top column header words already handled or empty
      if (
        rowTop < (bodyStartTop > 0 ? bodyStartTop : pageHeight * 0.4) &&
        /^(?:MINIMO|SCATTI|SC\.CONG\.|PR\.PROD\.|SUPERM\.|SUP\.ASS\.|EL\.RETR\.|SC\.12\/79|EL\.PROF\.|AD\.PERS\.|I\.V\.C\.|E\.D\.R\.|Totale retributivo)$/i.test(
          segText
        )
      ) {
        continue;
      }

      // Skip raw IBAN / bank address lines
      if (
        /^IT\d{2}\s*[A-Z]\s*\d{5}/i.test(segText) ||
        /^poste\s+italiane|^spett\./i.test(segText)
      ) {
        continue;
      }

      // Match 1: Check explicit summary / fiscal / leave / header semantic rules first
      const summaryMatch = SPECIAL_SUMMARY_AND_HEADER_RULES.find((r) => r.pattern.test(segText));
      if (summaryMatch && !inBodyZone) {
        const nums =
          extractMoneyNumbers(segText).length > 0
            ? extractMoneyNumbers(segText)
            : (segText.match(/\d+(?:[.,]\d+)?/g) || [])
                .map((t) => Number(t.replace(',', '.')))
                .filter((v) => Number.isFinite(v));

        const isLeaveRow = /\b(?:ferie|p\.?\s*\.?\s*a\.?\s*r\.?|rol|ex[\s\-]*fest)\b/i.test(
          segText
        );
        // Require numeric evidence for fiscal/TFR/leave boxes so empty labels don't clutter
        if (summaryMatch.category !== 'contratto_info' && nums.length === 0) {
          continue;
        }
        // For contract headers like "Data assunzione 13/09/2021" or "Contratto: C011...", require colon or date/value
        if (summaryMatch.category === 'contratto_info' && !/[:\/\d]/.test(segText)) {
          continue;
        }

        const expl =
          typeof summaryMatch.explanation === 'function'
            ? summaryMatch.explanation(segText, nums)
            : summaryMatch.explanation;
        const form =
          typeof summaryMatch.formula === 'function'
            ? summaryMatch.formula(segText, nums)
            : summaryMatch.formula;

        let amountLabel: string | undefined;
        if (isLeaveRow && nums.length > 0) {
          amountLabel = `Saldo: ${String(nums[nums.length - 1]).replace('.', ',')}`;
        } else if (
          (summaryMatch.category !== 'contratto_info' || /\bimp\.?\s*inail\b/i.test(segText)) &&
          nums.length > 0
        ) {
          const val = nums[nums.length - 1];
          amountLabel =
            summaryMatch.category === 'trattenuta'
              ? `-${formatEurPlain(val, 2)}`
              : formatEurPlain(val, 2);
        } else if (summaryMatch.category === 'contratto_info') {
          const colonIdx = segText.indexOf(':');
          if (colonIdx !== -1 && colonIdx < segText.length - 2) {
            amountLabel = segText.slice(colonIdx + 1).trim();
          } else {
            const valMatch = segText.match(/(\d{2}\/\d{2}\/\d{4}|\d+(?:[.,]\d+)?)\s*$/);
            if (valMatch) {
              amountLabel = valMatch[1];
            }
          }
        }

        hotspots.push({
          id: `p${pageNumber}-sum-${++seq}`,
          pageNumber,
          rectPct: toRectPct(segSpans, pageWidth, pageHeight, 3.5, 2.5),
          title:
            typeof summaryMatch.title === 'function'
              ? summaryMatch.title(segText)
              : summaryMatch.title,
          category: summaryMatch.category,
          amountLabel,
          shortMeaning: summaryMatch.shortMeaning,
          explanation: expl,
          ...(form ? { formula: form } : {}),
          rawText: segText,
        });
        continue;
      }

      // Match 2: Body Line Item (or matched against extracted payslip lineItems)
      const matchedLine = matchPayslipLineItem(segText, lineItems);
      if (!matchedLine && FOOTER_FIELD_NOISE_IN_BODY_RX.test(segText)) {
        continue;
      }
      const hasBodyCodeAndAmount =
        inBodyZone &&
        /[a-zA-ZÀ-ü]{3,}/.test(segText) &&
        extractMoneyNumbers(segText).length > 0 &&
        !FOOTER_FIELD_NOISE_IN_BODY_RX.test(segText);

      if (matchedLine || hasBodyCodeAndAmount) {
        const cleanSegTitle = matchedLine
          ? matchedLine.description
          : segText
              .replace(/^\s*(?:[012]\s+){0,2}(?:\d{3,5}\s+)?/, '')
              .replace(/\s+\d[\d.,\s]*$/, '')
              .trim();
        if (!cleanSegTitle || cleanSegTitle.length < 3) continue;

        const codeMatch = segText.match(/^\s*(?:[012]\s+){0,2}(\d{3,5})\s+/);
        const code = matchedLine?.code || (codeMatch ? codeMatch[1] : undefined);

        let geometricKind: 'competenza' | 'trattenuta' | 'informativa' | undefined;
        if (inBodyZone && trattenuteColRightX > 0 && competenzeColLeftX > 0) {
          const lastNumSpan = [...segSpans].reverse().find((s) => isNumericOnlyText(s.str));
          if (lastNumSpan) {
            if (lastNumSpan.left >= competenzeColLeftX - 18) {
              geometricKind = 'competenza';
            } else if (lastNumSpan.right <= trattenuteColRightX + 6 && lastNumSpan.left >= trattenuteColRightX - 58) {
              geometricKind = 'trattenuta';
            } else {
              geometricKind = 'informativa';
            }
          }
        }

        const category = classifyHotspotCategory(cleanSegTitle, matchedLine, geometricKind);
        const explanation = explainPayslipLineItem(cleanSegTitle, {
          isDeduction: category === 'trattenuta',
          kind: matchedLine?.kind || geometricKind,
        });

        let customFormula: string | undefined;
        if (matchedLine?.quantityOrBase && matchedLine.competenzeEur) {
          customFormula = `${matchedLine.quantityOrBase} = +${formatEurPlain(matchedLine.competenzeEur, 2)}`;
        } else if (matchedLine?.quantityOrBase && matchedLine.trattenuteEur) {
          customFormula = `${matchedLine.quantityOrBase} → -${formatEurPlain(matchedLine.trattenuteEur, 2)}`;
        }

        const amountLabel = buildLineAmountLabel(segText, matchedLine, geometricKind);

        hotspots.push({
          id: `p${pageNumber}-line-${++seq}`,
          pageNumber,
          rectPct: toRectPct(segSpans, pageWidth, pageHeight, 3, 2),
          title: code ? `${code} · ${cleanSegTitle}` : cleanSegTitle,
          ...(code ? { code } : {}),
          category,
          ...(amountLabel ? { amountLabel } : {}),
          shortMeaning: buildShortMeaning(explanation),
          explanation,
          ...(customFormula ? { formula: customFormula } : {}),
          rawText: segText,
        });
      }
    }
  }

  // Deduplicate heavily overlapping rectangles (> 72% overlap), preferring higher specificity
  const deduped: PayslipPdfHotspot[] = [];
  for (const cand of hotspots) {
    const dupIdx = deduped.findIndex(
      (existing) => rectsOverlapRatio(existing.rectPct, cand.rectPct) > 0.72
    );
    if (dupIdx === -1) {
      deduped.push(cand);
    } else if (cand.amountLabel && !deduped[dupIdx].amountLabel) {
      deduped[dupIdx] = cand;
    }
  }

  return {
    pageNumber,
    width: pageWidth,
    height: pageHeight,
    hasTextLayer: true,
    hotspots: deduped,
  };
}
