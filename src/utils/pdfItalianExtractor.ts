import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument } from 'pdf-lib';

if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

export interface CoverLanguageEntry {
  lang: string;
  label: string;
  startPage: number;
  explicitEndPage?: number;
}

export interface PdfItalianAnalysis {
  totalPages: number;
  keepPages: number[];
  italianPages: number[];
  coverPages: number[];
  rangeText: string;
  method: 'cover_index' | 'text_detection' | 'already_italian' | 'none';
  confidence: 'alta' | 'media' | 'bassa';
  summary: string;
  detectedIndexEntries: CoverLanguageEntry[];
  pageOffsetApplied: number;
}

export interface PdfExtractResult {
  bytes: Uint8Array;
  file: File;
  pageCount: number;
  originalPageCount: number;
  originalSize: number;
  newSize: number;
  keptPages: number[];
  rangeText: string;
}

interface TextChunkItem {
  str: string;
  x: number;
  y: number;
}

const KNOWN_LANG_TOKENS: Array<{
  code: string;
  shortCodePattern?: RegExp;
  fullNamePattern: RegExp;
}> = [
  {
    code: 'IT',
    shortCodePattern: /^(?:IT|ITA)$/,
    fullNamePattern:
      /^(?:italiano|italian)\b|istruzioni\s+per\s+l['’]?uso|manuale\s+(?:dell['’]?utente|utente|d['’]?uso|di\s+istruzioni)/i,
  },
  {
    code: 'EN',
    shortCodePattern: /^(?:EN|ENG)$/,
    fullNamePattern: /^(?:english)\b|user\s+manual|operating\s+instructions/i,
  },
  {
    code: 'FR',
    shortCodePattern: /^(?:FR|FRA)$/,
    fullNamePattern: /^(?:fran[çc]ais|french)\b|notice\s+d['’]?utilisation|mode\s+d['’]?emploi/i,
  },
  {
    code: 'DE',
    shortCodePattern: /^(?:DE|DEU)$/,
    fullNamePattern:
      /^(?:deutsch|german)\b|benutzerinformation|gebrauchsanweisung|bedienungsanleitung/i,
  },
  {
    code: 'ES',
    shortCodePattern: /^(?:ES|ESP)$/,
    fullNamePattern: /^(?:espa[ñn]ol|spanish)\b|manual\s+de\s+instrucciones/i,
  },
  {
    code: 'PT',
    shortCodePattern: /^(?:PT|PRT)$/,
    fullNamePattern: /^(?:portugu[êe]s|portuguese)\b|manual\s+de\s+instru[çc][õo]es/i,
  },
  {
    code: 'NL',
    shortCodePattern: /^(?:NL|NLD)$/,
    fullNamePattern: /^(?:nederlands|dutch)\b|gebruiksaanwijzing/i,
  },
  {
    code: 'PL',
    shortCodePattern: /^(?:PL|POL)$/,
    fullNamePattern: /^(?:polski|polish)\b|instrukcja\s+obs[łl]ugi/i,
  },
  {
    code: 'SV',
    shortCodePattern: /^(?:SV|SWE)$/,
    fullNamePattern: /^(?:svenska|swedish)\b|bruksanvisning/i,
  },
  {
    code: 'NO',
    shortCodePattern: /^(?:NO|NOR)$/,
    fullNamePattern: /^(?:norsk|norwegian)\b|bruksanvisning/i,
  },
  {
    code: 'DA',
    shortCodePattern: /^(?:DA|DAN)$/,
    fullNamePattern: /^(?:dansk|danish)\b|brugsanvisning/i,
  },
  {
    code: 'FI',
    shortCodePattern: /^(?:FI|FIN)$/,
    fullNamePattern: /^(?:suomi|finnish)\b|k[äa]ytt[öo]ohje/i,
  },
  {
    code: 'CS',
    shortCodePattern: /^(?:CS|CZ|CZE)$/,
    fullNamePattern: /^(?:[čc]e[šs]tina|czech)\b|n[áa]vod\s+k\s+pou[žz]it[íi]/i,
  },
  {
    code: 'SK',
    shortCodePattern: /^(?:SK|SLK)$/,
    fullNamePattern: /^(?:sloven[čc]ina|slovak)\b/i,
  },
  {
    code: 'HU',
    shortCodePattern: /^(?:HU|HUN)$/,
    fullNamePattern: /^(?:magyar|hungarian)\b|haszn[áa]lati\s+[úu]tmutat[óo]/i,
  },
  {
    code: 'RO',
    shortCodePattern: /^(?:RO|RON)$/,
    fullNamePattern: /^(?:rom[âa]n[ăa]|romanian)\b/i,
  },
  {
    code: 'EL',
    shortCodePattern: /^(?:EL|GR|GRE)$/,
    fullNamePattern: /^(?:greek|ελληνικ[άα])\b/i,
  },
  {
    code: 'TR',
    shortCodePattern: /^(?:TR|TUR)$/,
    fullNamePattern: /^(?:t[üu]rk[çc]e|turkish)\b|kullanma\s+k[ıi]lavuzu/i,
  },
  {
    code: 'RU',
    shortCodePattern: /^(?:RU|RUS)$/,
    fullNamePattern: /^(?:russian|русский)\b|руководство/i,
  },
  {
    code: 'BG',
    shortCodePattern: /^(?:BG|BUL)$/,
    fullNamePattern: /^(?:bulgarian|български)\b/i,
  },
  {
    code: 'HR',
    shortCodePattern: /^(?:HR|HRV)$/,
    fullNamePattern: /^(?:hrvatski|croatian)\b/i,
  },
  {
    code: 'SL',
    shortCodePattern: /^(?:SL|SLV)$/,
    fullNamePattern: /^(?:sloven[šs][čc]ina|slovenian)\b/i,
  },
  {
    code: 'ET',
    shortCodePattern: /^(?:ET|EST)$/,
    fullNamePattern: /^(?:eesti|estonian)\b/i,
  },
  {
    code: 'LV',
    shortCodePattern: /^(?:LV|LAV)$/,
    fullNamePattern: /^(?:latvie[šs]u|latvian)\b/i,
  },
  {
    code: 'LT',
    shortCodePattern: /^(?:LT|LIT)$/,
    fullNamePattern: /^(?:lietuvi[ųu]|lithuanian)\b/i,
  },
  {
    code: 'UK',
    shortCodePattern: /^(?:UK|UKR)$/,
    fullNamePattern: /^(?:українська|ukrainian)\b/i,
  },
  {
    code: 'AR',
    shortCodePattern: /^(?:AR|ARA)$/,
    fullNamePattern: /^(?:arabic|العربية)\b/i,
  },
  {
    code: 'ZH',
    shortCodePattern: /^(?:ZH|CHS|CHT)$/,
    fullNamePattern: /^(?:chinese|中文)\b/i,
  },
];

const ITALIAN_STOPWORDS_RE =
  /\b(?:il|lo|gli|della|dello|delle|degli|dei|nel|nella|nelle|negli|sul|sulla|sulle|sugli|alla|alle|agli|allo|dalla|dalle|dagli|dallo|per|con|che|non|sono|pu[òo]|essere|questo|questa|queste|questi|quello|quella|prima|dopo|sempre|anche|tutti|tutte|oppure|quindi|inoltre|durante|senza|istruzioni|sicurezza|avvertenze|utilizzo|installazione|manutenzione|cottura|lavastoviglie|lavatrice|asciugatrice|frigorifero|apparecchio|elettrodomestico|alimentazione|garanzia|pagina|capitolo|tabella|funzioni|pulizia|errore|risoluzione|premere|spegnere|accendere|temperatura|livello|potenza|programma|programmi|cestello|brillantante|detersivo|scarico|acqua|filtro|sportello|avvio|asciugatura|risciacquo|collegare|scollegare|utilizzare|selezionare|controllare|verificare|pulire|chiudere|aprire|aggiungere|rimuovere|attenzione|pericolo)\b/gi;

const FOREIGN_LANG_STOPWORD_BUCKETS: Array<{ lang: string; regex: RegExp }> = [
  {
    lang: 'EN',
    regex:
      /\b(?:the|and|with|your|this|that|from|should|must|have|has|are|were|not|can|cannot|will|would|could|please|before|after|never|always|which|when|where|these|those|other|about|into|only|also|then|than|their|there|they|you|caution|appliance|instructions|switching|setting|cleaning|maintenance|installation|press|turn|ensure|check|clean|close|open|dishwasher|washing|troubleshooting|warranty|safety|children|connect|disconnect|select|remove|avoid|damage)\b/gi,
  },
  {
    lang: 'FR',
    regex:
      /\b(?:les|des|avec|pour|dans|vous|votre|vos|cette|sont|avant|apr[èe]s|toujours|jamais|utilisation|s[ée]curit[ée]|nettoyage|appareil|entretien|lave-vaisselle|touche|appuyer|remplir|veuillez|avertissement|rin[çc]age|programme|eau|pas|une|aux|mais|tr[èe]s|tout|tous|toutes|nous|leur|leurs)\b/gi,
  },
  {
    lang: 'DE',
    regex:
      /\b(?:und|der|die|das|mit|f[üu]r|nicht|sie|ihre|ihr|bitte|ger[äa]t|sicherheit|hinweise|reinigung|wartung|geschirrsp[üu]ler|wasser|programm|taste|dr[üu]cken|einschalten|ausschalten|achtung|warnung|bevor|nach|immer|niemals|oder|wenn|auch|sind|wird|kann|muss|k[öo]nnen|m[üu]ssen)\b/gi,
  },
  {
    lang: 'ES',
    regex:
      /\b(?:los|las|para|usted|ustedes|esta|este|estos|estas|puede|pueden|antes|despu[ée]s|siempre|nunca|seguridad|limpieza|mantenimiento|instalaci[óo]n|lavavajillas|aparato|instrucciones|advertencia|precauci[óo]n|agua|programa|bot[óo]n|pulsar|encender|apagar|tambi[ée]n)\b/gi,
  },
  {
    lang: 'PT',
    regex:
      /\b(?:voc[êe]|antes|depois|nunca|seguran[çc]a|limpeza|manuten[çc][ãa]o|instala[çc][ãa]o|aparelho|instru[çc][õo]es|aten[çc][ãa]o|aviso|[áa]gua|bot[ãa]o|pressionar|desligar|ligar|m[áa]quina|n[ãa]o)\b/gi,
  },
  {
    lang: 'NL',
    regex:
      /\b(?:voor|met|het|een|niet|gebruik|veiligheid|reiniging|onderhoud|installatie|vaatwasser|apparaat|instructies|waarschuwing|voordat|altijd|nooit|drukken|water|programma|deur|knop|zijn|worden|moet)\b/gi,
  },
  {
    lang: 'PL',
    regex:
      /\b(?:jest|nie|przed|urz[ąa]dzenia|instrukcja|bezpiecze[ńn]stwa|czyszczenie|konserwacja|instalacja|zmywarka|prosz[ęe]|nigdy|zawsze|woda|przycisk|uwaga|ostrze[żz]enie|mo[żz]na|nale[żz]y|oraz|lub|kt[óo]re|przez)\b/gi,
  },
  {
    lang: 'CS',
    regex:
      /\b(?:p[řr]ed|nikdy|v[žz]dy|bezpe[čc]nost|[čc]i[šs]t[ěe]n[íi]|[úu]dr[žz]ba|instalace|my[čc]ka|spot[řr]ebi[čc]|n[áa]vod|upozorn[ěe]n[íi]|varov[áa]n[íi]|voda|tla[čc][íi]tko|pros[íi]m|m[ůu][žz]ete|mus[íi]|nebo|jsou|nen[íi])\b/gi,
  },
  {
    lang: 'HU',
    regex:
      /\b(?:biztons[áa]gi|tiszt[íi]t[áa]s|karbantart[áa]s|telep[íi]t[ée]s|mosogat[óo]g[ée]p|k[ée]sz[üu]l[ée]k|haszn[áa]lati|[úu]tmutat[óo]|figyelem|figyelmeztet[ée]s|mindig|soha|el[őo]tt|ut[áa]n|nyomja|v[íi]z|vagy|hogy)\b/gi,
  },
  {
    lang: 'NORDIC',
    regex:
      /\b(?:och|med|f[öo]r|inte|eller|alltid|aldrig|s[äa]kerhet|reng[öo]ring|underh[åa]ll|diskmaskin|apparat|bruksanvisning|varning|vatten|knapp|tryck|sikkerhet|vedlikehold|oppvaskmaskin|advarsel|sikkerhed|opvaskemaskine|reng[øo]ring|ikke|altid)\b/gi,
  },
  {
    lang: 'FI',
    regex:
      /\b(?:k[äa]ytt[öo]ohje|turvallisuus|puhdistus|huolto|asennus|astianpesukone|laite|varoitus|huomio|aina|koskaan|ennen|j[äa]lkeen|vesi|ohjelma|paina)\b/gi,
  },
  {
    lang: 'RO',
    regex:
      /\b(?:pentru|[îi]nainte|dup[ăa]|[îi]ntotdeauna|niciodat[ăa]|siguran[țţ][ăa]|cur[ăa][țţ]are|[îi]ntre[țţ]inere|instalare|ma[şs]in[ăa]|aparat|instruc[țţ]iuni|avertisment|aten[țţ]ie|ap[ăa]|buton|ap[ăa]sa[țţ]i|este|sunt)\b/gi,
  },
  {
    lang: 'TR',
    regex:
      /\b(?:g[üu]venlik|temizlik|bak[ıi]m|kurulum|bula[şs][ıi]k|cihaz|kullanma|k[ıi]lavuzu|uyar[ıi]|dikkat|zaman|asla|[öo]nce|sonra|bas[ıi]n|veya|i[çc]in|de[ğg]il)\b/gi,
  },
  {
    lang: 'CYRILLIC',
    regex: /[а-яА-ЯёЁіїєґ]{3,}/g,
  },
  {
    lang: 'GREEK',
    regex: /[α-ωΑ-Ωά-ώ]{3,}/g,
  },
  {
    lang: 'ARABIC',
    regex: /[\u0600-\u06FF]{3,}/g,
  },
];

async function extractPageLines(page: pdfjsLib.PDFPageProxy): Promise<string[]> {
  const textContent = await page.getTextContent();
  const chunks: TextChunkItem[] = [];
  for (const rawItem of textContent.items) {
    if (!('str' in rawItem)) continue;
    const str = (rawItem.str || '').replace(/\s+/g, ' ').trim();
    if (!str) continue;
    const tr = rawItem.transform || [1, 0, 0, 1, 0, 0];
    chunks.push({
      str,
      x: Number(tr[4] || 0),
      y: Number(tr[5] || 0),
    });
  }

  // Group items sharing roughly the same horizontal baseline (within 4.5 PDF units)
  chunks.sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: TextChunkItem[][] = [];
  for (const item of chunks) {
    const existingRow = rows.find((r) => Math.abs(r[0].y - item.y) <= 4.5);
    if (existingRow) {
      existingRow.push(item);
    } else {
      rows.push([item]);
    }
  }

  return rows
    .map((row) => {
      row.sort((a, b) => a.x - b.x);
      return row.map((r) => r.str).join(' ').replace(/\s+/g, ' ').trim();
    })
    .filter(Boolean);
}

function detectLanguageCodeForLine(
  line: string
): { code: string; strong: boolean } | null {
  const cleaned = line
    .trim()
    .replace(/^[\[(|/\-:\s]+/, '')
    .replace(/[\]):\-\s]+$/, '');
  if (!cleaned) return null;

  const firstToken = cleaned.split(/[\s:/|\-]+/)[0] || '';
  for (const entry of KNOWN_LANG_TOKENS) {
    if (entry.fullNamePattern.test(cleaned)) {
      return { code: entry.code, strong: true };
    }
    if (entry.shortCodePattern && entry.shortCodePattern.test(firstToken)) {
      return { code: entry.code, strong: false };
    }
  }
  return null;
}

const MEASUREMENT_UNIT_AFTER_NUM_RE =
  /^[\s°]*(?:cm|mm|m|kg|g|l|ml|w|kw|kwh|v|hz|a|db|bar|coperti|min|ore|h|%)\b/i;

function parseLanguageIndexFromLines(
  lines: string[],
  totalPages: number
): CoverLanguageEntry[] {
  const entries: Array<CoverLanguageEntry & { strong: boolean }> = [];
  const seenLangs = new Set<string>();

  for (const rawLine of lines) {
    const line = rawLine.replace(/[._·•]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (line.length < 3 || line.length > 140) continue;

    // Pattern A: "IT Istruzioni per l'uso 65" or "IT 65-85"
    let matchedLang: string | null = null;
    let matchedStrong = false;
    let startPage = 0;
    let explicitEndPage: number | undefined;
    let label = line;

    const trailingRangeMatch = line.match(
      /^(.*?)\s+(\d{1,4})(?:\s*[-–]\s*(\d{1,4}))?$/
    );
    if (trailingRangeMatch) {
      const prefix = trailingRangeMatch[1].trim();
      const num1 = Number(trailingRangeMatch[2]);
      const num2 = trailingRangeMatch[3] ? Number(trailingRangeMatch[3]) : undefined;
      const detected = detectLanguageCodeForLine(prefix);
      if (detected && num1 >= 1 && num1 <= totalPages) {
        matchedLang = detected.code;
        matchedStrong = detected.strong;
        startPage = num1;
        if (num2 && num2 >= num1 && num2 <= totalPages) {
          explicitEndPage = num2;
        }
        label = prefix;
      }
    }

    // Pattern B: "65 IT Istruzioni per l'uso"
    if (!matchedLang) {
      const leadingNumMatch = line.match(/^(\d{1,4})\s+(.+)$/);
      if (leadingNumMatch) {
        const num1 = Number(leadingNumMatch[1]);
        const rest = leadingNumMatch[2].trim();
        const detected = detectLanguageCodeForLine(rest);
        if (
          detected &&
          num1 >= 1 &&
          num1 <= totalPages &&
          !MEASUREMENT_UNIT_AFTER_NUM_RE.test(rest)
        ) {
          matchedLang = detected.code;
          matchedStrong = detected.strong;
          startPage = num1;
          label = rest;
        }
      }
    }

    if (!matchedLang || startPage < 1 || startPage > totalPages) continue;
    if (seenLangs.has(matchedLang)) continue;
    seenLangs.add(matchedLang);
    entries.push({
      lang: matchedLang,
      label: label.slice(0, 70),
      startPage,
      explicitEndPage,
      strong: matchedStrong,
    });
  }

  // Fallback for multi-column cover index tables merged on the same Y coordinate
  if (entries.length < 2 || !entries.some((e) => e.lang === 'IT')) {
    const joined = lines.join(' ').replace(/[._·•]+/g, ' ').replace(/\s+/g, ' ');
    // Short ISO codes MUST be uppercase; full language names are matched case-insensitively
    const globalPairRe =
      /\b(IT|ITA|EN|ENG|FR|FRA|DE|DEU|ES|ESP|PT|PRT|NL|PL|SV|NO|DA|FI|CS|HU|RO|TR|RU|[Ii]taliano|[Ii]talian|[Ee]nglish|[Ff]ran[çc]ais|[Ff]rench|[Dd]eutsch|[Gg]erman|[Ee]spa[ñn]ol|[Ss]panish|[Pp]ortugu[êe]s|[Nn]ederlands|[Pp]olski|[Ss]venska|[Dd]ansk|[Ss]uomi|[ČčCc]e[šs]tina|[Mm]agyar|[Rr]om[âa]n[ăa]|[Tt][üu]rk[çc]e|[Rr]ussian)\b(?:\s+[^0-9]{1,34}?)?\s+(\d{1,4})(?:\s*[-–]\s*(\d{1,4}))?(?=\s|$)/g;
    let m: RegExpExecArray | null;
    while ((m = globalPairRe.exec(joined)) !== null) {
      const token = m[1];
      const num1 = Number(m[2]);
      const num2 = m[3] ? Number(m[3]) : undefined;
      const trailingContext = joined.slice(globalPairRe.lastIndex, globalPairRe.lastIndex + 24);
      if (MEASUREMENT_UNIT_AFTER_NUM_RE.test(trailingContext)) continue;

      const detected = detectLanguageCodeForLine(token);
      if (!detected || num1 < 1 || num1 > totalPages) continue;
      if (seenLangs.has(detected.code)) continue;
      seenLangs.add(detected.code);
      entries.push({
        lang: detected.code,
        label: token.toUpperCase(),
        startPage: num1,
        explicitEndPage: num2 && num2 >= num1 && num2 <= totalPages ? num2 : undefined,
        strong: detected.strong,
      });
    }
  }

  // Filter out spurious single matches; require at least 2 distinct languages with distinct startPages
  entries.sort((a, b) => a.startPage - b.startPage);
  const distinctStartPages = new Set(entries.map((e) => e.startPage));
  if (entries.length < 2 || distinctStartPages.size < 2) {
    return [];
  }
  const hasNonItForeignMatch = entries.some((e) => e.lang !== 'IT');
  if (!hasNonItForeignMatch) {
    return [];
  }
  return entries.map(({ strong: _strong, ...rest }) => rest);
}

interface PageLanguageScore {
  itScore: number;
  otherScore: number;
  dominantForeignLang: string | null;
  wordsCount: number;
}

function scorePageLanguage(text: string): PageLanguageScore {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return { itScore: 0, otherScore: 0, dominantForeignLang: null, wordsCount: 0 };
  }
  const words = normalized.split(' ').filter((w) => w.length >= 2);
  const itMatches = normalized.match(ITALIAN_STOPWORDS_RE) || [];

  let bestForeignScore = 0;
  let dominantForeignLang: string | null = null;
  for (const bucket of FOREIGN_LANG_STOPWORD_BUCKETS) {
    const matches = normalized.match(bucket.regex);
    const count = matches ? matches.length : 0;
    if (count > bestForeignScore) {
      bestForeignScore = count;
      dominantForeignLang = bucket.lang;
    }
  }

  return {
    itScore: itMatches.length,
    otherScore: bestForeignScore,
    dominantForeignLang,
    wordsCount: words.length,
  };
}

async function verifyCoverIndexIsMultilingual(
  pdf: pdfjsLib.PDFDocumentProxy,
  entries: CoverLanguageEntry[],
  totalPages: number
): Promise<boolean> {
  const foreignEntries = entries.filter((e) => e.lang !== 'IT');
  if (foreignEntries.length === 0) return false;

  const samplePages = new Set<number>();
  for (const entry of foreignEntries.slice(0, 3)) {
    samplePages.add(entry.startPage);
    if (entry.startPage + 1 <= totalPages) {
      samplePages.add(entry.startPage + 1);
    }
    if (entry.startPage + 2 <= totalPages) {
      samplePages.add(entry.startPage + 2);
    }
  }

  let confirmedForeign = 0;
  let confirmedItalian = 0;
  for (const pNum of samplePages) {
    const page = await pdf.getPage(pNum);
    const lines = await extractPageLines(page);
    const { itScore, otherScore } = scorePageLanguage(lines.join(' '));
    if (otherScore >= 5 && otherScore >= itScore * 1.8 && otherScore - itScore >= 3) {
      confirmedForeign += 1;
    } else if (itScore >= 3 && itScore >= otherScore * 1.25) {
      confirmedItalian += 1;
    }
  }

  return confirmedForeign >= 1 && confirmedItalian <= confirmedForeign;
}

export function formatPageRangesSummary(pages: number[]): string {
  const unique = Array.from(
    new Set(pages.filter((p) => Number.isInteger(p) && p >= 1))
  ).sort((a, b) => a - b);
  if (unique.length === 0) return '';

  const parts: string[] = [];
  let rangeStart = unique[0];
  let prev = unique[0];

  for (let i = 1; i < unique.length; i++) {
    const curr = unique[i];
    if (curr === prev + 1) {
      prev = curr;
      continue;
    }
    parts.push(rangeStart === prev ? String(rangeStart) : `${rangeStart}-${prev}`);
    rangeStart = curr;
    prev = curr;
  }
  parts.push(rangeStart === prev ? String(rangeStart) : `${rangeStart}-${prev}`);
  return parts.join(', ');
}

export function parsePageRangesInput(input: string, totalPages: number): number[] {
  const out = new Set<number>();
  const tokens = input
    .split(/[,\s;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  for (const token of tokens) {
    const rangeMatch = token.match(/^(\d+)-(\d+)$/);
    if (rangeMatch) {
      const a = Math.max(1, Math.min(totalPages, Number(rangeMatch[1])));
      const b = Math.max(1, Math.min(totalPages, Number(rangeMatch[2])));
      const lo = Math.min(a, b);
      const hi = Math.max(a, b);
      for (let p = lo; p <= hi; p++) {
        out.add(p);
      }
      continue;
    }
    if (/^\d+$/.test(token)) {
      const p = Number(token);
      if (p >= 1 && p <= totalPages) {
        out.add(p);
      }
    }
  }

  return Array.from(out).sort((a, b) => a - b);
}

async function readPdfBytesFromSource(source: Blob | ArrayBuffer | Uint8Array): Promise<Uint8Array> {
  if (source instanceof Uint8Array) return source;
  if (source instanceof ArrayBuffer) return new Uint8Array(source);
  const buf = await source.arrayBuffer();
  return new Uint8Array(buf);
}

export async function analyzePdfItalianPages(
  source: Blob | ArrayBuffer | Uint8Array
): Promise<PdfItalianAnalysis> {
  const rawBytes = await readPdfBytesFromSource(source);
  const loadingTask = pdfjsLib.getDocument({ data: rawBytes.slice() });
  const pdf = await loadingTask.promise;

  try {
    const totalPages = pdf.numPages;
    if (totalPages <= 1) {
      return {
        totalPages,
        keepPages: totalPages === 1 ? [1] : [],
        italianPages: totalPages === 1 ? [1] : [],
        coverPages: totalPages === 1 ? [1] : [],
        rangeText: totalPages === 1 ? '1' : '',
        method: 'already_italian',
        confidence: 'media',
        summary: 'Documento di una sola pagina.',
        detectedIndexEntries: [],
        pageOffsetApplied: 0,
      };
    }

    // Check Page 1 (and Page 2 if Page 1 doesn't contain a language index)
    const coverPageIndicesToScan = totalPages >= 2 ? [1, 2] : [1];
    let indexPageNum = 1;
    let indexEntries: CoverLanguageEntry[] = [];

    for (const pNum of coverPageIndicesToScan) {
      const page = await pdf.getPage(pNum);
      const lines = await extractPageLines(page);
      const parsed = parseLanguageIndexFromLines(lines, totalPages);
      if (parsed.length >= 2 && parsed.some((e) => e.lang === 'IT')) {
        const verified = await verifyCoverIndexIsMultilingual(pdf, parsed, totalPages);
        if (verified) {
          indexEntries = parsed;
          indexPageNum = pNum;
          break;
        }
      }
    }

    const itIdx = indexEntries.findIndex((e) => e.lang === 'IT');
    if (itIdx !== -1 && indexEntries.length >= 2) {
      const itEntry = indexEntries[itIdx];
      const nextEntry = indexEntries[itIdx + 1];
      const rawStart = itEntry.startPage;
      const rawEnd = itEntry.explicitEndPage
        ? itEntry.explicitEndPage
        : nextEntry
          ? Math.max(rawStart, nextEntry.startPage - 1)
          : totalPages;

      // Verify if printed numbering matches PDF 1-based numbering or is offset by +1..+4 cover pages
      let bestOffset = 0;
      const startPageScore = async (pdfPageNum: number) => {
        if (pdfPageNum < 1 || pdfPageNum > totalPages) return { itScore: 0, otherScore: 0 };
        const p = await pdf.getPage(pdfPageNum);
        const lines = await extractPageLines(p);
        return scorePageLanguage(lines.join(' '));
      };

      const scoreAtZero = await startPageScore(rawStart);
      if (scoreAtZero.otherScore > scoreAtZero.itScore + 2) {
        for (let off = 1; off <= 4; off++) {
          const candidateScore = await startPageScore(rawStart + off);
          if (candidateScore.itScore >= candidateScore.otherScore && candidateScore.itScore >= 2) {
            bestOffset = off;
            break;
          }
        }
      }

      const finalStart = Math.max(1, Math.min(totalPages, rawStart + bestOffset));
      const finalEnd = Math.max(finalStart, Math.min(totalPages, rawEnd + bestOffset));

      const coverPages = indexPageNum === 2 ? [1, 2] : [1];
      const italianPages: number[] = [];
      for (let p = finalStart; p <= finalEnd; p++) {
        italianPages.push(p);
      }

      const keepPages = Array.from(new Set([...coverPages, ...italianPages])).sort(
        (a, b) => a - b
      );
      const rangeText = formatPageRangesSummary(keepPages);
      const nextInfo = nextEntry
        ? ` (${nextEntry.lang} da pag. ${nextEntry.startPage + bestOffset})`
        : ' (fino a fine PDF)';

      return {
        totalPages,
        keepPages,
        italianPages,
        coverPages,
        rangeText,
        method: 'cover_index',
        confidence: 'alta',
        summary: `Indice lingue rilevato a pag. ${indexPageNum}: IT da pag. ${finalStart}${nextInfo} → ${keepPages.length}/${totalPages} pagine (${rangeText}).`,
        detectedIndexEntries: indexEntries,
        pageOffsetApplied: bestOffset,
      };
    }

    // Strategy B: Fallback page-by-page language detection across the PDF
    const pageScores: Array<{
      page: number;
      isIt: boolean;
      isForeign: boolean;
      itScore: number;
      otherScore: number;
    }> = [];

    for (let pNum = 1; pNum <= totalPages; pNum++) {
      const p = await pdf.getPage(pNum);
      const lines = await extractPageLines(p);
      const { itScore, otherScore } = scorePageLanguage(lines.join(' '));
      const isIt = itScore >= 3 && itScore >= otherScore * 1.25;
      const isForeign =
        otherScore >= 5 && otherScore >= itScore * 1.8 && otherScore - itScore >= 3;
      pageScores.push({ page: pNum, isIt, isForeign, itScore, otherScore });
    }

    // Bridge 1-2 page gaps (e.g. diagram-only pages) inside an Italian sequence when no foreign text dominates
    const italianSet = new Set<number>();
    for (const s of pageScores) {
      if (s.isIt) italianSet.add(s.page);
    }

    for (let pNum = 2; pNum < totalPages; pNum++) {
      if (italianSet.has(pNum)) continue;
      const prevIn = italianSet.has(pNum - 1);
      const nextIn1 = italianSet.has(pNum + 1);
      const nextIn2 = pNum + 2 <= totalPages && italianSet.has(pNum + 2);
      const curScore = pageScores[pNum - 1];
      if (prevIn && (nextIn1 || nextIn2) && !curScore.isForeign) {
        italianSet.add(pNum);
      }
    }

    const italianPages = Array.from(italianSet).sort((a, b) => a - b);
    const foreignCount = pageScores.filter((s) => s.isForeign && !italianSet.has(s.page)).length;

    if (italianPages.length === 0) {
      const allPages = Array.from({ length: totalPages }, (_, i) => i + 1);
      return {
        totalPages,
        keepPages: allPages,
        italianPages: [],
        coverPages: [1],
        rangeText: formatPageRangesSummary(allPages),
        method: 'none',
        confidence: 'bassa',
        summary: `Nessuna sezione esclusivamente in italiano rilevata su ${totalPages} pagine. Puoi inserire manualmente l'intervallo (es. 1, 65-85).`,
        detectedIndexEntries: [],
        pageOffsetApplied: 0,
      };
    }

    const keepPages = Array.from(new Set([1, ...italianPages])).sort((a, b) => a - b);
    const rangeText = formatPageRangesSummary(keepPages);

    if (foreignCount <= 1 && italianPages.length >= Math.max(2, totalPages - 3)) {
      return {
        totalPages,
        keepPages,
        italianPages,
        coverPages: [1],
        rangeText,
        method: 'already_italian',
        confidence: 'alta',
        summary: `Il PDF risulta già quasi interamente in italiano (${keepPages.length}/${totalPages} pagine).`,
        detectedIndexEntries: [],
        pageOffsetApplied: 0,
      };
    }

    const highConf = italianPages.length >= 3 && foreignCount >= 5;
    return {
      totalPages,
      keepPages,
      italianPages,
      coverPages: [1],
      rangeText,
      method: 'text_detection',
      confidence: highConf ? 'alta' : 'media',
      summary: `Rilevato testo italiano su ${italianPages.length} pagine (${foreignCount} pagine in altre lingue) → selezionate ${keepPages.length}/${totalPages} pagine (${rangeText}).`,
      detectedIndexEntries: [],
      pageOffsetApplied: 0,
    };
  } finally {
    await loadingTask.destroy();
  }
}

export async function extractPdfPagesToFile(
  source: Blob | ArrayBuffer | Uint8Array,
  pageNumbers1Based: number[],
  outputFileName: string,
  outputSuffix = 'IT'
): Promise<PdfExtractResult> {
  const rawBytes = await readPdfBytesFromSource(source);
  const srcPdf = await PDFDocument.load(rawBytes, { ignoreEncryption: true });
  const originalPageCount = srcPdf.getPageCount();

  const validPages = Array.from(
    new Set(
      pageNumbers1Based.filter(
        (p) => Number.isInteger(p) && p >= 1 && p <= originalPageCount
      )
    )
  ).sort((a, b) => a - b);

  if (validPages.length === 0) {
    throw new Error('Seleziona almeno una pagina valida da mantenere nel PDF.');
  }

  const outPdf = await PDFDocument.create();
  const title = srcPdf.getTitle();
  const cleanSuffix = outputSuffix.replace(/[^A-Za-z0-9+-]/g, '') || 'IT';
  if (title) outPdf.setTitle(`${title} (${cleanSuffix})`);

  const indices0Based = validPages.map((p) => p - 1);
  const copiedPages = await outPdf.copyPages(srcPdf, indices0Based);
  for (const copied of copiedPages) {
    outPdf.addPage(copied);
  }

  const outBytes = await outPdf.save({ useObjectStreams: true });
  const normalizedBase = outputFileName
    .replace(/\.pdf$/i, '')
    .replace(/(?:-[A-Z]{2}(?:\+[A-Z]{2})*)+$/i, '')
    .trim();
  const finalName = `${normalizedBase || 'manuale'}-${cleanSuffix.replace(/\+/g, '-')}.pdf`;
  const copyBuffer = new Uint8Array(outBytes.byteLength);
  copyBuffer.set(outBytes);
  const outFile = new File([copyBuffer.buffer], finalName, {
    type: 'application/pdf',
    lastModified: Date.now(),
  });

  return {
    bytes: outBytes,
    file: outFile,
    pageCount: validPages.length,
    originalPageCount,
    originalSize: rawBytes.byteLength,
    newSize: outBytes.byteLength,
    keptPages: validPages,
    rangeText: formatPageRangesSummary(validPages),
  };
}

export interface AutoTrimResult {
  trimmed: boolean;
  file: File;
  analysis?: PdfItalianAnalysis;
  extract?: PdfExtractResult;
}

/**
 * Automatically reduces multilingual PDF manuals (>= 8 pages) to
 * cover page + Italian pages only when multilingual detection finds clear Italian
 * and foreign sections. Never modifies single-language Italian PDFs.
 */
export async function autoTrimMultilingualManualPdf(
  file: File
): Promise<AutoTrimResult> {
  const isPdf =
    file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
  if (!isPdf || file.size <= 0) {
    return { trimmed: false, file };
  }

  try {
    const rawBytes = new Uint8Array(await file.arrayBuffer());
    const analysis = await analyzePdfItalianPages(rawBytes);

    if (
      analysis.totalPages < 8 ||
      (analysis.method !== 'cover_index' && analysis.method !== 'text_detection') ||
      (analysis.method === 'text_detection' && analysis.confidence === 'bassa') ||
      analysis.italianPages.length < 2 ||
      analysis.keepPages.length >= Math.floor(analysis.totalPages * 0.85)
    ) {
      return { trimmed: false, file, analysis };
    }

    const extract = await extractPdfPagesToFile(
      rawBytes,
      analysis.keepPages,
      file.name || 'manuale.pdf'
    );

    const substantialPageReduction =
      extract.pageCount <= Math.floor(analysis.totalPages * 0.75);
    if (
      extract.newSize >= file.size * 0.92 &&
      !(substantialPageReduction && extract.newSize <= file.size)
    ) {
      return { trimmed: false, file, analysis };
    }

    return {
      trimmed: true,
      file: extract.file,
      analysis,
      extract,
    };
  } catch {
    return { trimmed: false, file };
  }
}

const PDF_MULTILANG_LS_KEY = 'myhome_pdf_multilang_cache_v2';
const PDF_MULTILANG_MEM_CACHE = new Map<string, boolean>();
let pdfMultilangStorageHydrated = false;

function hydratePdfMultilangStorage(): void {
  if (pdfMultilangStorageHydrated || typeof window === 'undefined') return;
  pdfMultilangStorageHydrated = true;
  try {
    window.localStorage.removeItem('myhome_pdf_multilang_cache_v1');
    const raw = window.localStorage.getItem(PDF_MULTILANG_LS_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return;
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'boolean') {
        PDF_MULTILANG_MEM_CACHE.set(k, v);
      }
    }
  } catch {
    // ignore storage errors
  }
}

function persistPdfMultilangStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    const entries = Array.from(PDF_MULTILANG_MEM_CACHE.entries());
    const trimmed = entries.length > 400 ? entries.slice(entries.length - 400) : entries;
    window.localStorage.setItem(PDF_MULTILANG_LS_KEY, JSON.stringify(Object.fromEntries(trimmed)));
  } catch {
    // ignore quota errors
  }
}

export function buildPdfMultilangCacheKey(opts: {
  fileKey?: string;
  fileSize?: number;
  fileName?: string;
}): string {
  const keyPart = (opts.fileKey || '').trim();
  const sizePart = Number(opts.fileSize || 0);
  const namePart = (opts.fileName || '').trim().toLowerCase();
  return `${keyPart}::${sizePart}::${namePart}`;
}

export function getCachedPdfMultilingual(cacheKey: string): boolean | undefined {
  if (!cacheKey) return undefined;
  hydratePdfMultilangStorage();
  return PDF_MULTILANG_MEM_CACHE.get(cacheKey);
}

export function setCachedPdfMultilingual(cacheKey: string, value: boolean): void {
  if (!cacheKey) return;
  hydratePdfMultilangStorage();
  if (PDF_MULTILANG_MEM_CACHE.get(cacheKey) === value) return;
  PDF_MULTILANG_MEM_CACHE.set(cacheKey, value);
  persistPdfMultilangStorage();
}

export function isAlreadySingleItalianPdfMetadata(meta: {
  fileName?: string;
  notes?: string;
}): boolean {
  const fileName = (meta.fileName || '').trim();
  const notes = (meta.notes || '').trim();
  const hasMultiLangSuffix = /-(?:[A-Z]{2}-)+[A-Z]{2}\.pdf$/i.test(fileName);
  if (hasMultiLangSuffix) return false;
  if (/(?:^|[^+\-])[-_](?:IT|ITA)\.pdf$/i.test(fileName)) {
    return true;
  }
  if (/(?:\(\s*IT\s*\)|\[\s*IT\s*\])\.pdf$/i.test(fileName)) {
    return true;
  }
  if (/\bSolo\s+IT\b/i.test(notes)) {
    return true;
  }
  return false;
}

/**
 * Fast check that detects whether a PDF actually contains multiple distinct
 * language sections (verified cover language index with >= 2 languages including IT,
 * or both Italian and multi-page foreign prose sections). Single-language Italian PDFs
 * (even with English UI button labels or a lone compliance page) return false.
 */
export async function detectPdfMultilingual(
  source: Blob | ArrayBuffer | Uint8Array
): Promise<boolean> {
  try {
    const rawBytes = await readPdfBytesFromSource(source);
    if (rawBytes.byteLength < 8) return false;
    const header = String.fromCharCode(...rawBytes.slice(0, 5));
    if (!header.startsWith('%PDF')) return false;

    const loadingTask = pdfjsLib.getDocument({ data: rawBytes.slice() });
    const pdf = await loadingTask.promise;
    try {
      const totalPages = pdf.numPages;
      if (totalPages <= 1) return false;

      // Strategy A: Check cover pages 1-2 for explicit multilingual index, and cross-verify against section pages
      const coverCount = Math.min(2, totalPages);
      for (let pNum = 1; pNum <= coverCount; pNum++) {
        const page = await pdf.getPage(pNum);
        const lines = await extractPageLines(page);
        const entries = parseLanguageIndexFromLines(lines, totalPages);
        if (entries.length >= 2 && entries.some((e) => e.lang === 'IT')) {
          const verified = await verifyCoverIndexIsMultilingual(pdf, entries, totalPages);
          if (verified) {
            return true;
          }
        }
      }

      // Strategy B: Inspect pages (all pages up to 24, or 24 evenly spaced pages on large PDFs)
      const pagesToScan: number[] = [];
      if (totalPages <= 24) {
        for (let p = 1; p <= totalPages; p++) pagesToScan.push(p);
      } else {
        const sampleTarget = 24;
        const picked = new Set<number>();
        for (let i = 0; i < sampleTarget; i++) {
          const p = Math.max(
            1,
            Math.min(totalPages, 1 + Math.round((i * (totalPages - 1)) / (sampleTarget - 1)))
          );
          picked.add(p);
        }
        pagesToScan.push(...Array.from(picked).sort((a, b) => a - b));
      }

      let itCount = 0;
      let foreignCount = 0;
      let strongForeignCount = 0;

      for (const pNum of pagesToScan) {
        const page = await pdf.getPage(pNum);
        const lines = await extractPageLines(page);
        const { itScore, otherScore } = scorePageLanguage(lines.join(' '));
        const isIt = itScore >= 3 && itScore >= otherScore * 1.25;
        const isForeign =
          otherScore >= 5 && otherScore >= itScore * 1.8 && otherScore - itScore >= 3;
        if (isIt) {
          itCount += 1;
        } else if (isForeign) {
          foreignCount += 1;
          if (otherScore >= 7 && itScore <= 1) {
            strongForeignCount += 1;
          }
        }
      }

      if (itCount === 0 || foreignCount === 0) {
        return false;
      }

      // On very short 2-4 page leaflets, 1 clear Italian page + 1 strong foreign prose page is legitimately bilingual
      if (totalPages <= 4) {
        return strongForeignCount >= 1;
      }

      // On standard multi-page manuals (>= 5 pages), require at least 2 foreign prose pages
      // and at least 12% foreign share so a single UI/compliance page never false-triggers
      if (foreignCount < 2) {
        return false;
      }

      const classifiedTotal = itCount + foreignCount;
      return foreignCount / classifiedTotal >= 0.12;
    } finally {
      await loadingTask.destroy();
    }
  } catch {
    return false;
  }
}

/**
 * Renders the first 1-2 pages of a scanned PDF into a single compact JPEG Data URL
 * so Gemini Vision can OCR documents without an embedded text layer (e.g., Libretto, Revisione).
 */
export async function renderPdfPagesToJpegDataUrl(
  pdfBytes: Uint8Array,
  maxPages = 2
): Promise<string | undefined> {
  if (typeof document === 'undefined' || !pdfBytes?.byteLength) return undefined;
  const loadingTask = pdfjsLib.getDocument({ data: pdfBytes.slice() });
  try {
    const pdfDoc = await loadingTask.promise;
    const count = Math.min(Math.max(1, maxPages), pdfDoc.numPages);
    const renderedCanvases: HTMLCanvasElement[] = [];
    let maxW = 0;
    let totalH = 0;

    for (let p = 1; p <= count; p++) {
      const page = await pdfDoc.getPage(p);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = Math.min(2.0, Math.max(1.0, 1280 / Math.max(1, baseViewport.width)));
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      renderedCanvases.push(canvas);
      maxW = Math.max(maxW, canvas.width);
      totalH += canvas.height;
    }

    if (renderedCanvases.length === 0 || maxW <= 0 || totalH <= 0) return undefined;
    if (renderedCanvases.length === 1) {
      return renderedCanvases[0].toDataURL('image/jpeg', 0.82);
    }

    const gap = 12;
    const combined = document.createElement('canvas');
    combined.width = maxW;
    combined.height = totalH + gap * (renderedCanvases.length - 1);
    const combinedCtx = combined.getContext('2d');
    if (!combinedCtx) return renderedCanvases[0].toDataURL('image/jpeg', 0.82);
    combinedCtx.fillStyle = '#ffffff';
    combinedCtx.fillRect(0, 0, combined.width, combined.height);

    let y = 0;
    for (const c of renderedCanvases) {
      combinedCtx.drawImage(c, 0, y);
      y += c.height + gap;
    }
    return combined.toDataURL('image/jpeg', 0.8);
  } catch {
    return undefined;
  } finally {
    try {
      await loadingTask.destroy();
    } catch {
      // ignore destroy error
    }
  }
}

