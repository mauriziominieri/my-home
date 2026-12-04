import type { WorkPayslipEntry, WorkPayslipLineItem } from '../types/home';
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

const NOISE_ONLY_ROW_RX =
  /^(?:dal|al|prev|fisc|cod|descrizione|ore o giorni|compenso unitario|trattenute|competenze|presenze mese|dati fiscali|dati previdenziali|altri dati|legenda|note|detrazioni|coniuge|figli|altri|detr\.?\s*per\s*oneri|detr\.?\s*fam\.?\s*(?:mm|progr\.?)|n\.?\s*gg\.?\s*detr\.?\s*(?:mese|prog\.?)|a\.?\s*prec\.?|spett\.?|godute|saldo|giorni|settimane|fondi\s*mm|c\.?\s*ore\s*[a-z]+|data\s*(?:valu|a\.?co|fine\s*rapporto)|maturazione\s*ferie|orario\s*settimanale|centro\s*di\s*costo|n\.?ro\s*matricola|numerazione\s*unica|prov\.?\s*lavoro|cod\.?\s*inps|descr\.?\s*banca|versamento\s*in\s*c\/c|ac\s*:|ap\s*:|reg\.|com\.|totale\s*totale)$/i;

export async function extractPayslipPdfAnnotationsForPage(
  page: PdfPageLike,
  pageNumber: number,
  payslip?: WorkPayslipEntry | null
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
        /\btotale\s+competenze\b/i.test(joined) ||
        /\bnetto\s+(?:da|a)\s+pagare\b/i.test(joined) ||
        /\bdati\s+fiscali\b/i.test(joined))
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

    // Handle Zucchetti "Totale Totale 650,61 2622,61" footer totals row BEFORE splitting by column gaps
    if (/^\s*totale\s*totale\b/i.test(rowJoined)) {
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
      const hasBodyCodeAndAmount =
        inBodyZone &&
        /[a-zA-ZÀ-ü]{3,}/.test(segText) &&
        extractMoneyNumbers(segText).length > 0;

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
