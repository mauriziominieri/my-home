import {
  CarDocumentSlotType,
  CarInsuranceCoverage,
  CarInsurancePolicy,
  CarLogEntry,
  CarProfile,
  ParsedCarStructuredData,
} from '../types/home';
import { parseItNumber } from './billImporter';

export interface InsuranceGlossaryEntry {
  id: string;
  term: string;
  shortTag: string;
  summary: string;
  whyItMatters: string;
}

export const INSURANCE_GLOSSARY: InsuranceGlossaryEntry[] = [
  {
    id: 'rca',
    term: 'RCA (Responsabilità Civile Auto)',
    shortTag: 'Obbligatoria per legge',
    summary:
      'È la copertura base senza cui l’auto non può circolare né restare parcheggiata su strada pubblica. Paga i danni fisici e materiali causati ad ALTRE persone, altri veicoli o cose se provochi un incidente.',
    whyItMatters:
      'Attenzione: l’RCA NON paga i danni alla tua auto né le lesioni di chi era alla guida con colpa (per questo esistono garanzie extra come Infortuni al Conducente o Kasko).',
  },
  {
    id: 'infortuni_conducente',
    term: 'Infortuni al conducente',
    shortTag: 'Protegge chi guida',
    summary:
      'Mentre l’RCA tutela i passeggeri e gli altri automobilisti, chi è al volante e causa un incidente resta scoperto dall’RCA base. Questa garanzia rimborsa spese mediche, invalidità o indennizzi proprio per il guidatore.',
    whyItMatters:
      'Con ~25 €/anno è una delle garanzie accessorie più utili perché copre l’unico occupante dell’auto non protetto dalla legge RCA.',
  },
  {
    id: 'tutela_legale',
    term: 'Tutela Legale',
    shortTag: 'Avvocati & periti',
    summary:
      'Copre le spese di avvocato, periti tecnici e costi processuali in caso di contestazioni su un incidente, ritiro/sospensione patente, ricorsi per multe o procedimenti penali stradali.',
    whyItMatters:
      'Evita di dover pagare di tasca propria parcelle legali costose quando la dinamica di un sinistro è contestata.',
  },
  {
    id: 'assistenza_stradale',
    term: 'Assistenza stradale',
    shortTag: 'Carro attrezzi H24',
    summary:
      'Garantisce l’intervento del carro attrezzi, soccorso sul posto (batteria scarica, foratura, guasto) e traino fino all’officina in caso di fermo improvviso.',
    whyItMatters:
      'Un singolo traino in autostrada o fuori città costa facilmente 150–250 €, molto più dell’intero costo annuale della garanzia.',
  },
  {
    id: 'protezione_satellitare',
    term: 'Protezione Satellitare (Scatola Nera / GPS)',
    shortTag: 'GPS & tracciamento',
    summary:
      'Prevede un dispositivo GPS installato a bordo (o app/box ConTe) che rileva la posizione, ricostruisce eventuali urti/sinistri e aiuta il recupero in caso di furto o emergenza.',
    whyItMatters:
      'In caso di incidente con dinamica dubbia fornisce la prova oggettiva dei movimenti e riduce il rischio di truffe o rincari ingiustificati.',
  },
  {
    id: 'bonus_malus_cu',
    term: 'Bonus Malus, Classe CU e Classe Admiral',
    shortTag: 'Classi di merito (1 migliore → 18)',
    summary:
      'La Classe CU (Conversione Universale) è la classe ufficiale valida in TUTTE le compagnie italiane (va da 18 a 1: più è bassa, meno paghi). Ogni anno senza incidenti con colpa scendi di 1 classe; con un sinistro con colpa sali di 2.',
    whyItMatters:
      'La "Classe interna Admiral" (gruppo di ConTe.it) è invece la scala interna usata solo da ConTe per calcolare la tua tariffa: al cambio compagnia fa fede solo la Classe CU.',
  },
  {
    id: 'attestato_rischio',
    term: 'Attestato di Rischio (ATR)',
    shortTag: 'Pagella ultimi 5–10 anni',
    summary:
      'È il documento digitale ufficiale (consultabile anche in banca dati ANIA) che certifica la tua Classe CU e il numero di sinistri con o senza colpa negli ultimi anni.',
    whyItMatters:
      'Viene rilasciato circa 30 giorni prima della scadenza e ti permette di fare preventivi con altre compagnie senza dover portare carta.',
  },
  {
    id: 'decorrenza_comporto',
    term: 'Decorrenza, Scadenza e 15 giorni di tolleranza',
    shortTag: 'Durata & rinnovo',
    summary:
      'La Decorrenza è il giorno in cui inizia la copertura (20 Novembre 2026) e la Scadenza è l’ultimo giorno valido (20 Novembre 2027). In Italia le polizze annuali RCA non hanno rinnovo tacito automatico, ma godono di 15 giorni di copertura extra dopo la scadenza.',
    whyItMatters:
      'Il periodo di comporto di 15 giorni vale solo per l’RCA in Italia (non per l’estero o garanzie accessorie); conviene sempre rinnovare o cambiare prima della scadenza.',
  },
  {
    id: 'soggetti_polizza',
    term: 'Proprietario, Contraente e Conducente Principale',
    shortTag: 'Chi firma vs chi guida',
    summary:
      'Il Contraente è chi stipula e paga la polizza; il Proprietario è l’intestatario al PRA/libretto; il Conducente Principale è chi usa abitualmente l’auto. In questa polizza coincidono tutti in Roberta Dell’Angelo.',
    whyItMatters:
      'Frazionamento "Annuale" significa pagamento in un’unica rata all’anno (di solito costa meno rispetto al pagamento semestrale o mensile).',
  },
  {
    id: 'dichiarazioni_rivalsa',
    term: 'Modifiche veicolo, Km annui e Ricovero notturno',
    shortTag: 'Attenzione alle clausole',
    summary:
      'I dati dichiarati (es. Box, 5.000 km/anno, antifurto, modifiche veicolo = Sì) servono a calcolare il rischio. Se si verifica un sinistro e un dato dichiarato è falso (es. modifica non dichiarata o guida in stato di ebbrezza), la compagnia può esercitare la "rivalsa" chiedendo indietro parte del risarcimento.',
    whyItMatters:
      'Qui è già dichiarato "Modifiche veicolo: Sì" e "Box": tieni sempre aggiornati i dati reali in caso di variazioni importanti.',
  },
];

export interface CarDocumentSlotInfo {
  slotType: CarDocumentSlotType;
  title: string;
  categoryHint: string;
  description: string;
  requiredInCar: boolean;
}

export const CAR_DOCUMENT_SLOTS: CarDocumentSlotInfo[] = [
  {
    slotType: 'certificato_assicurazione',
    title: 'Certificato di Assicurazione',
    categoryHint: 'Da tenere in auto (PDF su telefono o stampato)',
    description:
      'Documento ufficiale che prova che l’auto è assicurata per la circolazione su strada. Va esibito in caso di controllo delle Forze dell’Ordine.',
    requiredInCar: true,
  },
  {
    slotType: 'attestato_rischio',
    title: 'Attestato di Rischio (ATR)',
    categoryHint: 'Storico sinistri & Classe CU',
    description:
      'Documento annuale con Classe CU, Classe interna e storia sinistri degli ultimi anni: indispensabile per confrontare preventivi al rinnovo.',
    requiredInCar: false,
  },
  {
    slotType: 'polizza_contratto',
    title: 'Contratto / Riepilogo Polizza ConTe',
    categoryHint: 'Massimali, garanzie e condizioni',
    description:
      'Fascicolo contrattuale con dettaglio premi, massimali RCA, eventuali franchigie, numeri assistenza stradale e clausole.',
    requiredInCar: false,
  },
  {
    slotType: 'carta_verde',
    title: 'Carta Verde (Certificato Internazionale)',
    categoryHint: 'Per viaggi all’estero',
    description:
      'Certificato internazionale di assicurazione necessario per circolare in alcuni Paesi extra-UE (es. Svizzera/Balcani a seconda della copertura).',
    requiredInCar: false,
  },
  {
    slotType: 'quietanza',
    title: 'Quietanza / Ricevuta Pagamento',
    categoryHint: 'Prova del pagamento premio',
    description:
      'Ricevuta fiscale/bancaria del premio versato (€ 511,32) valida per eventuali verifiche amministrative o rimborsi.',
    requiredInCar: false,
  },
  {
    slotType: 'libretto_circolazione',
    title: 'Libretto / Revisione / Bollo',
    categoryHint: 'Carta di circolazione & tagliando revisione',
    description:
      'Copia digitale del Documento Unico / Carta di Circolazione, certificato ultima revisione o ricevuta pagamento bollo auto.',
    requiredInCar: true,
  },
];

const ITALIAN_MONTHS: Record<string, string> = {
  gennaio: '01',
  febbraio: '02',
  marzo: '03',
  aprile: '04',
  maggio: '05',
  giugno: '06',
  luglio: '07',
  agosto: '08',
  settembre: '09',
  ottobre: '10',
  novembre: '11',
  dicembre: '12',
};

function normalizeDateToken(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  const slash = trimmed.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/);
  if (slash) {
    const dNum = Number(slash[1]);
    const mNum = Number(slash[2]);
    if (dNum >= 1 && dNum <= 31 && mNum >= 1 && mNum <= 12) {
      const dd = String(dNum).padStart(2, '0');
      const mm = String(mNum).padStart(2, '0');
      const yyyy = slash[3].length === 2 ? `20${slash[3]}` : slash[3];
      return `${dd}/${mm}/${yyyy}`;
    }
  }
  const verbal = trimmed.match(
    /(\d{1,2})\s+(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\s+(\d{4})/i
  );
  if (verbal) {
    const dd = verbal[1].padStart(2, '0');
    const mm = ITALIAN_MONTHS[verbal[2].toLowerCase()] || '01';
    return `${dd}/${mm}/${verbal[3]}`;
  }
  const monthYear = trimmed.match(/\b(0?[1-9]|1[0-2])[/-](20\d{2})\b/);
  if (monthYear) {
    const m = Number(monthYear[1]);
    const y = Number(monthYear[2]);
    const lastDay = new Date(y, m, 0).getDate();
    return `${String(lastDay).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
  }
  return undefined;
}

function addYearsToItDate(dateIt: string | undefined, yearsToAdd: number): string | undefined {
  if (!dateIt) return undefined;
  const m = dateIt.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return undefined;
  const dd = Number(m[1]);
  const mm = Number(m[2]);
  const yyyy = Number(m[3]) + yearsToAdd;
  const lastDay = new Date(yyyy, mm, 0).getDate();
  return `${String(Math.min(dd, lastDay)).padStart(2, '0')}/${String(mm).padStart(2, '0')}/${yyyy}`;
}

function addYearsEndOfMonthItDate(
  dateIt: string | undefined,
  yearsToAdd: number
): string | undefined {
  if (!dateIt) return undefined;
  const m = dateIt.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return undefined;
  const mm = Number(m[2]);
  const yyyy = Number(m[3]) + yearsToAdd;
  const lastDay = new Date(yyyy, mm, 0).getDate();
  return `${String(lastDay).padStart(2, '0')}/${String(mm).padStart(2, '0')}/${yyyy}`;
}

function parseKmInteger(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return undefined;
  const n = Number(digits);
  return Number.isFinite(n) && n >= 100 && n <= 999_999 ? n : undefined;
}

function normalizeFuelLabel(raw: string): string | undefined {
  const s = raw.trim().toUpperCase();
  if (!s) return undefined;
  if (/BENZ.*GPL|B\/GPL|BENZINA\s*\/\s*GPL/.test(s)) return 'Ibrido (Benzina / GPL)';
  if (/BENZ.*MET|CNG/.test(s)) return 'Benzina / Metano';
  if (/BENZ/.test(s)) return 'Benzina';
  if (/GASOL|DIESEL/.test(s)) return 'Diesel';
  if (/ELETTR/.test(s)) return 'Elettrica';
  if (/IBRID/.test(s)) return 'Ibrida';
  return undefined;
}

function normalizeEuroClassLabel(raw: string): string | undefined {
  const s = raw.toUpperCase().replace(/\s+/g, ' ').trim();
  const euroMatch = s.match(/\bEURO\s*([1-7]\s*[A-Z]?(?:[- ][A-Z0-9]+)?)\b/);
  if (euroMatch?.[1]) {
    return `Euro ${euroMatch[1].replace(/\s+/g, '')}`.replace(/^Euro (\d)/, 'Euro $1');
  }
  if (/715\/2007|692\/2008/.test(s)) return 'Euro 5';
  if (/2017\/1151|2018\/1832/.test(s)) return 'Euro 6';
  return undefined;
}

export function inferCarDocumentSlot(
  fileName: string,
  text = '',
  fallback: CarDocumentSlotType = 'altro'
): CarDocumentSlotType {
  const hay = `${fileName} ${text.slice(0, 3500)}`.toLowerCase();
  if (/attestato\s+di\s+rischio|classe\s+di\s+merito.*sinistri/i.test(hay)) {
    return 'attestato_rischio';
  }
  if (/carta\s+verde|international\s+motor\s+insurance/i.test(hay)) {
    return 'carta_verde';
  }
  if (/certificato\s+di\s+assicurazione|certificato\s+assicurativo|contrassegno/i.test(hay)) {
    return 'certificato_assicurazione';
  }
  if (/quietanza|ricevuta\s+di\s+pagamento/i.test(hay)) {
    return 'quietanza';
  }
  if (
    /libretto|carta\s+di\s+circolazione|documento\s+unico|certificato\s+di\s+revisione|esito\s+revisione|revisione\s+(?:auto|periodica|ministeriale)|bollo\s+auto|tassa\s+automobilistica|bombola\s*gpl|serbatoio\s*gpl|collaudo\s*gpl|ministero\s+delle\s+infrastrutture/i.test(
      hay
    )
  ) {
    return 'libretto_circolazione';
  }
  if (
    /tagliando|cambio\s*olio|officina|meccanico|pneumatici|gomme|batteria\s*auto|patente|distribuzione|freni|fattura\s*auto/i.test(
      hay
    )
  ) {
    return 'altro';
  }
  if (/polizza|condizioni\s+di\s+assicurazione|riepilogo\s+polizza|conte\.it|admiral/i.test(hay)) {
    return 'polizza_contratto';
  }
  return fallback;
}

export interface ParsedCarDocumentResult {
  detectedSlotType: CarDocumentSlotType;
  documentTitle: string;
  provider: string;
  issueDate?: string;
  expiryDate?: string;
  referenceCode?: string;
  policyPatch: Partial<CarInsurancePolicy>;
  profilePatch: Partial<CarProfile>;
  carData: ParsedCarStructuredData;
  carLogDraft?: Omit<CarLogEntry, 'id'>;
  extractedSummary: string[];
}

export function parseCarDocumentText(
  rawText: string,
  fileName: string,
  chosenSlot: CarDocumentSlotType,
  aiCarData?: ParsedCarStructuredData
): ParsedCarDocumentResult {
  const cleanText = rawText.replace(/\u00a0/g, ' ');
  const combined = `${fileName}\n${cleanText}`;
  const lowerCombined = combined.toLowerCase();
  const detectedSlotType =
    chosenSlot !== 'altro' ? chosenSlot : inferCarDocumentSlot(fileName, cleanText, 'polizza_contratto');

  const slotMeta = CAR_DOCUMENT_SLOTS.find((s) => s.slotType === detectedSlotType);
  const extractedSummary: string[] = [];
  const policyPatch: Partial<CarInsurancePolicy> = {};
  const profilePatch: Partial<CarProfile> = {};
  const carData: ParsedCarStructuredData = {};

  const isLibrettoDoc =
    aiCarData?.documentKind === 'libretto' ||
    /carta\s+di\s+circolazione|documento\s+unico(?:\s+di\s+circolazione)?|libretto(?:\s+di\s+circolazione)?|\(\s*D\.1\s*\)|\(\s*P\.1\s*\)|\(\s*V\.9\s*\)/i.test(
      combined
    );
  const isRevisioneDoc =
    aiCarData?.documentKind === 'revisione' ||
    /certificato\s+di\s+revisione|revisione\s+periodica|esito\s*(?:della\s+)?revisione|esito\s*[:#-]?\s*regolare|portale\s+dell['’]?automobilista|motorizzazione/i.test(
      combined
    );
  const isBolloDoc =
    aiCarData?.documentKind === 'bollo' ||
    /bollo\s+auto|tassa\s+automobilistica|avviso\s+di\s+pagamento\s+bollo/i.test(combined);
  const isLpgDoc =
    aiCarData?.documentKind === 'gpl' ||
    /(?:bombola|serbatoio|impianto)\s*gpl|collaudo\s*gpl/i.test(combined);
  const isWorkshopDoc =
    aiCarData?.documentKind === 'manutenzione' ||
    /tagliando|cambio\s*olio|officina|fattura\s*(?:riparazione|intervento)|meccanico/i.test(
      combined
    );

  // 1. Insurance company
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
  let detectedCompany = aiCarData?.insuranceCompany?.trim() || '';
  if (!detectedCompany) {
    for (const [re, label] of companies) {
      if (re.test(combined)) {
        detectedCompany = label;
        break;
      }
    }
  }
  if (detectedCompany) {
    policyPatch.company = detectedCompany;
    profilePatch.insuranceCompany = detectedCompany;
    carData.insuranceCompany = detectedCompany;
    extractedSummary.push(`Compagnia: ${detectedCompany}`);
  }

  // 2. Policy number
  const polNumMatch = cleanText.match(
    /(?:polizza\s*(?:n\.?|numero|n°)|contratto\s*(?:n\.?|numero))\s*[:#-]?\s*([A-Z0-9/-]{5,24})/i
  );
  const policyNum = aiCarData?.policyNumber?.trim() || polNumMatch?.[1]?.trim();
  if (policyNum) {
    policyPatch.policyNumber = policyNum;
    carData.policyNumber = policyNum;
    extractedSummary.push(`N° Polizza: ${policyNum}`);
  }

  // 3. Plate (supports "(A) EA218ES" on Carta di Circolazione or standard Italian format)
  const plateEuMatch = cleanText.match(/(?:\(A\)|targa)\s*[:#-]?\s*([A-Z]{2}\s*\d{3}\s*[A-Z]{2})\b/i);
  const plateAnyMatch = combined.match(/\b([A-Z]{2}\s*\d{3}\s*[A-Z]{2})\b/);
  const rawPlate = aiCarData?.plate || plateEuMatch?.[1] || plateAnyMatch?.[1];
  if (rawPlate) {
    const cleanPlate = rawPlate.replace(/\s+/g, '').toUpperCase();
    if (/^[A-Z]{2}\d{3}[A-Z]{2}$/.test(cleanPlate)) {
      profilePatch.plate = cleanPlate;
      carData.plate = cleanPlate;
      extractedSummary.push(`Targa: ${cleanPlate}`);
    }
  }

  // 4. VIN / Telaio (EU code (E) on Carta di Circolazione or any 17-char VIN)
  const vinEuMatch = cleanText.match(
    /(?:\(E\)|telaio(?:\s+n\.?)?|numero\s+(?:di\s+)?telaio|\bVIN\b)\s*[:#-]?\s*([A-HJ-NPR-Z0-9]{17})\b/i
  );
  const vinFiatMatch = cleanText.match(/\b(ZFA[A-Z0-9]{14})\b/i);
  const vinVal = (aiCarData?.vin || vinEuMatch?.[1] || vinFiatMatch?.[1] || '')
    .replace(/[^A-Z0-9]/gi, '')
    .toUpperCase();
  if (vinVal.length === 17) {
    profilePatch.vin = vinVal;
    carData.vin = vinVal;
    extractedSummary.push(`Telaio VIN: ${vinVal}`);
  }

  // 5. Carta di Circolazione Brand / Model / First Registration / Engine / Fuel / Euro
  const brandMatch = cleanText.match(/(?:\(D\.1\)|marca)\s*[:#-]?\s*([A-Z0-9À-Ù ./-]{2,30})/i);
  const modelMatch = cleanText.match(
    /(?:\(D\.3\)|denominazione\s+commerciale)\s*[:#-]?\s*([A-Z0-9À-Ù ./-]{2,50})/i
  );
  const brandVal = (aiCarData?.brand || brandMatch?.[1] || '').trim().replace(/\s{2,}/g, ' ');
  const modelVal = (aiCarData?.model || modelMatch?.[1] || '').trim().replace(/\s{2,}/g, ' ');
  if (brandVal && !/^\d+$/.test(brandVal) && brandVal.length >= 2) {
    const cleanBrand =
      brandVal.toUpperCase() === brandVal
        ? brandVal.charAt(0) + brandVal.slice(1).toLowerCase()
        : brandVal;
    profilePatch.brand = cleanBrand.slice(0, 40);
    carData.brand = profilePatch.brand;
  }
  if (modelVal && modelVal.length >= 2) {
    profilePatch.model = modelVal.slice(0, 80);
    carData.model = profilePatch.model;
  }
  if (profilePatch.brand || profilePatch.model) {
    const fullName = [profilePatch.brand, profilePatch.model].filter(Boolean).join(' ').trim();
    if (fullName) {
      policyPatch.vehicleFullName = fullName.slice(0, 80);
      extractedSummary.push(`Veicolo: ${fullName.slice(0, 45)}`);
    }
  }

  const regMatch = cleanText.match(
    /(?:\(B\)|data\s+(?:di\s+)?(?:1[aª°]?\s*)?immatricolazione|immatricolat[oa]\s+il)\s*[:#-]?\s*([^\n]{6,24})/i
  );
  const regDate = normalizeDateToken(aiCarData?.registrationDate) || normalizeDateToken(regMatch?.[1]);
  if (regDate) {
    policyPatch.registrationDate = regDate;
    carData.registrationDate = regDate;
    const yr = regDate.slice(-4);
    if (/^(19|20)\d{2}$/.test(yr)) {
      profilePatch.year = yr;
      carData.year = yr;
    }
    extractedSummary.push(`Immatricolazione: ${regDate}`);
  } else if (aiCarData?.year && /^(19|20)\d{2}$/.test(aiCarData.year.trim())) {
    profilePatch.year = aiCarData.year.trim();
    carData.year = profilePatch.year;
    extractedSummary.push(`Anno: ${profilePatch.year}`);
  }

  const fuelEuMatch = cleanText.match(/(?:\(P\.3\)|alimentazione)\s*[:#-]?\s*([A-Z0-9 /.-]{3,32})/i);
  const fuelRaw = aiCarData?.fuelType || fuelEuMatch?.[1] || '';
  const fuelNormalized = fuelRaw
    ? normalizeFuelLabel(fuelRaw) || (aiCarData?.fuelType ? aiCarData.fuelType.trim() : undefined)
    : undefined;
  if (fuelNormalized) {
    profilePatch.fuelType = fuelNormalized;
    carData.fuelType = fuelNormalized;
    extractedSummary.push(`Alimentazione: ${fuelNormalized}`);
  }

  const dispMatch = cleanText.match(/(?:\(P\.1\)|cilindrata)\s*[:#-]?\s*(\d{3,4}(?:[.,]\d+)?)/i);
  const kwMatch = cleanText.match(/(?:\(P\.2\)|potenza(?:\s+netta)?(?:\s+max)?)\s*[:#-]?\s*(\d{2,3}(?:[.,]\d+)?)/i);
  const engineVal =
    aiCarData?.engine?.trim() ||
    (dispMatch?.[1] || kwMatch?.[1]
      ? [
          dispMatch?.[1] ? `${dispMatch[1].replace(',', '.')} cc` : '',
          kwMatch?.[1] ? `${kwMatch[1].replace(',', '.')} kW` : '',
        ]
          .filter(Boolean)
          .join(' · ')
      : '');
  if (engineVal) {
    profilePatch.engine = engineVal.slice(0, 60);
    carData.engine = profilePatch.engine;
    extractedSummary.push(`Motore: ${profilePatch.engine}`);
  }

  const euroEuMatch = cleanText.match(
    /(?:\(V\.9\)|classe\s+ambientale|direttiva\s+ce|rispetta\s+la\s+direttiva)\s*[:#-]?\s*([^\n]{3,40})/i
  );
  const euroDirectMatch = cleanText.match(/\bEURO\s*[1-7]\s*[A-Z]?\b/i);
  const euroVal =
    (aiCarData?.euroClass ? normalizeEuroClassLabel(aiCarData.euroClass) || aiCarData.euroClass.trim() : undefined) ||
    (euroEuMatch?.[1] ? normalizeEuroClassLabel(euroEuMatch[1]) : undefined) ||
    (euroDirectMatch?.[0] ? normalizeEuroClassLabel(euroDirectMatch[0]) : undefined);
  if (euroVal) {
    profilePatch.euroClass = euroVal;
    carData.euroClass = euroVal;
    extractedSummary.push(`Classe: ${euroVal}`);
  }

  // 6. Tires (deduplicate multiple sizes found on Carta di Circolazione)
  const tireMatches = Array.from(
    cleanText.matchAll(/\b(\d{3}\/\d{2}\s*R\s*\d{2}(?:\s*\d{2,3}[A-Z])?)\b/gi)
  ).map((m) => m[1].replace(/\s+/g, ' ').toUpperCase());
  const uniqueTires = Array.from(new Set(tireMatches));
  const tireVal = aiCarData?.tireSize?.trim() || uniqueTires.slice(0, 3).join(' · ');
  if (tireVal) {
    profilePatch.tireSize = tireVal.slice(0, 80);
    carData.tireSize = profilePatch.tireSize;
    extractedSummary.push(`Pneumatici: ${profilePatch.tireSize}`);
  }

  // 7. LPG System / Tank (Libretto annotations or LPG inspection sheet)
  const lpgBrands: [RegExp, string][] = [
    [/\blandi\s*renzo\b/i, 'Landi Renzo'],
    [/\bbrc\b/i, 'BRC'],
    [/\btartarini\b/i, 'Tartarini'],
    [/\blovato\b/i, 'Lovato'],
    [/\bzavoli\b/i, 'Zavoli'],
    [/\bromano\b/i, 'Romano Autogas'],
    [/\bstargas\b/i, 'Stargas'],
    [/\bomvl\b/i, 'OMVL'],
    [/\bemerg\b/i, 'Emer'],
  ];
  let lpgBrandVal = aiCarData?.lpgSystemBrand?.trim() || '';
  if (!lpgBrandVal) {
    for (const [re, label] of lpgBrands) {
      if (re.test(combined)) {
        lpgBrandVal = label;
        break;
      }
    }
  }
  if (lpgBrandVal) {
    profilePatch.lpgSystemBrand = lpgBrandVal;
    carData.lpgSystemBrand = lpgBrandVal;
    extractedSummary.push(`Impianto GPL: ${lpgBrandVal}`);
  }

  const lpgLitersMatch = cleanText.match(
    /(?:serbatoio\s*(?:gpl)?|bombola\s*(?:gpl)?|capacit[aà]\s*(?:complessiva|nominale|serbatoio)?)[^\d\n]{0,28}(\d{2}(?:[.,]\d{1,2})?)\s*(?:litri|lt\.?|l\b)/i
  );
  const lpgLitersVal =
    typeof aiCarData?.lpgTankLiters === 'number' &&
    aiCarData.lpgTankLiters > 10 &&
    aiCarData.lpgTankLiters < 150
      ? Math.round(aiCarData.lpgTankLiters * 100) / 100
      : lpgLitersMatch?.[1]
        ? parseItNumber(lpgLitersMatch[1])
        : undefined;
  if (lpgLitersVal && lpgLitersVal > 10 && lpgLitersVal < 150) {
    profilePatch.lpgTankLiters = Math.round(lpgLitersVal * 100) / 100;
    carData.lpgTankLiters = profilePatch.lpgTankLiters;
    extractedSummary.push(`Serbatoio GPL: ${profilePatch.lpgTankLiters} L`);
  }

  const lpgMatch = cleanText.match(
    /(?:bombola\s*gpl|serbatoio\s*gpl|scadenza\s*gpl|collaudo\s*gpl)[^\n]{0,36}?(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{1,2}[/-]20\d{2})/i
  );
  const lpgInstallMatch = cleanText.match(
    /(?:installazione\s+impianto\s+gpl|collaudo\s+(?:impianto\s+)?gpl\s+del|sostituzione\s+(?:bombola|serbatoio)\s+gpl\s+il)\s*[:#-]?\s*([^\n]{6,24})/i
  );
  const explicitLpgDate =
    normalizeDateToken(aiCarData?.lpgTankExpiry) || normalizeDateToken(lpgMatch?.[1]);
  const inferredLpgExpiryFromInstall = !explicitLpgDate && lpgInstallMatch?.[1]
    ? addYearsToItDate(normalizeDateToken(lpgInstallMatch[1]), 10)
    : undefined;
  const lpgDate = explicitLpgDate || inferredLpgExpiryFromInstall;
  if (lpgDate) {
    profilePatch.lpgTankExpiry = lpgDate;
    carData.lpgTankExpiry = lpgDate;
    extractedSummary.push(`Scadenza bombola GPL: ${lpgDate}`);
  }

  // 8. Insurance Dates
  const decMatch = cleanText.match(
    /(?:decorrenza|effetto(?:\s+dal)?|valida\s+dal)\s*[:#-]?\s*([^\n]{6,28})/i
  );
  const startDate =
    normalizeDateToken(aiCarData?.insuranceStartDate) || normalizeDateToken(decMatch?.[1]);
  if (startDate) {
    policyPatch.startDate = startDate;
    carData.insuranceStartDate = startDate;
    extractedSummary.push(`Decorrenza: ${startDate}`);
  }

  const scadMatch = cleanText.match(
    /(?:scadenza(?:\s+copertura|\s+polizza)?|valida\s+fino\s+al|fino\s+alle\s+24(?::00)?\s+del)\s*[:#-]?\s*([^\n]{6,28})/i
  );
  const endDate =
    normalizeDateToken(aiCarData?.insuranceExpiry) ||
    (!isRevisioneDoc && !isBolloDoc ? normalizeDateToken(scadMatch?.[1]) : undefined);
  if (endDate) {
    policyPatch.endDate = endDate;
    profilePatch.insuranceExpiry = endDate;
    carData.insuranceExpiry = endDate;
    extractedSummary.push(`Scadenza assicurazione: ${endDate}`);
  }

  // 9. Revisione (Certificato di Revisione or retro Carta di Circolazione)
  const revDateMatch = cleanText.match(
    /(?:data\s+(?:della\s+)?revisione|revisione\s+(?:effettuata|eseguita)\s+(?:il|in\s+data)|controllo\s+del)\s*[:#-]?\s*([^\n]{6,24})/i
  );
  const revDatePerformed =
    normalizeDateToken(aiCarData?.revisionDate) || normalizeDateToken(revDateMatch?.[1]);
  if (revDatePerformed) {
    carData.revisionDate = revDatePerformed;
  }
  const revResultMatch = cleanText.match(
    /esito(?:\s+revisione)?\s*[:#-]?\s*(REGOLARE|RIPETERE|SOSPESO|POSITIVO)/i
  );
  const revResult = (aiCarData?.revisionResult || revResultMatch?.[1] || '').toUpperCase() || undefined;
  if (revResult) carData.revisionResult = revResult;

  const revExpiryMatch = cleanText.match(
    /(?:prossima\s+revisione(?:\s+entro)?|scadenza\s+revisione|revisione\s+(?:valida\s+fino\s+al|entro)|da\s+sottoporre\s+a\s+(?:nuova\s+)?revisione\s+entro|nuova\s+revisione\s+entro)\s*[:#-]?\s*([^\n]{6,28})/i
  );
  let revExpiry =
    normalizeDateToken(aiCarData?.revisioneExpiry) || normalizeDateToken(revExpiryMatch?.[1]);
  if (!revExpiry && isRevisioneDoc && revDatePerformed) {
    revExpiry = addYearsEndOfMonthItDate(revDatePerformed, 2);
  } else if (!revExpiry && isLibrettoDoc && !revDatePerformed && regDate) {
    // If brand-new libretto without revision stamps yet, first revision is +4 years end of month
    const regYear = Number(regDate.slice(-4));
    const currentYear = new Date().getFullYear();
    if (regYear >= currentYear - 4) {
      revExpiry = addYearsEndOfMonthItDate(regDate, 4);
    }
  }
  if (revExpiry) {
    profilePatch.revisioneExpiry = revExpiry;
    carData.revisioneExpiry = revExpiry;
    extractedSummary.push(`Scadenza revisione: ${revExpiry}`);
  }

  // 10. Bollo Auto
  const bolloMatch = cleanText.match(
    /(?:scadenza\s+bollo|tassa\s+automobilistica.*?scad[a-z]*|bollo\s+valido\s+fino\s+al|validit[aà]\s+bollo)\s*[:#-]?\s*([^\n]{6,24})/i
  );
  const bolloDate = normalizeDateToken(aiCarData?.bolloExpiry) || normalizeDateToken(bolloMatch?.[1]);
  if (bolloDate) {
    profilePatch.bolloExpiry = bolloDate;
    carData.bolloExpiry = bolloDate;
    extractedSummary.push(`Scadenza bollo: ${bolloDate}`);
  }

  const bolloPaidMatch = cleanText.match(
    /(?:tassa\s+automobilistica|bollo)[^\n]{0,60}?(?:importo|totale(?:\s+pagato)?)\s*[:€\s]*([\d.,]{2,10})\s*€?/i
  );
  const bolloPaidEur =
    typeof aiCarData?.bolloPaidEur === 'number' && aiCarData.bolloPaidEur > 10
      ? Math.round(aiCarData.bolloPaidEur * 100) / 100
      : isBolloDoc && bolloPaidMatch?.[1]
        ? parseItNumber(bolloPaidMatch[1])
        : undefined;
  if (bolloPaidEur && bolloPaidEur > 10 && bolloPaidEur < 2500) {
    carData.bolloPaidEur = bolloPaidEur;
  }

  // 11. Odometer / Km (Certificato di Revisione / Tagliando / Polizza)
  const odoMatch = cleanText.match(
    /(?:chilometraggio(?:\s+rilevato)?|odometro|km\s+(?:attuali|rilevati|percorsi|certificati)|lettura\s+contachilometri|contachilometri)\s*[:#-]?\s*([\d.]{3,9})/i
  );
  const revKmInlineMatch = isRevisioneDoc
    ? cleanText.match(/\b(\d{2,3}[.]\d{3})\s*km\b/i)
    : null;
  const detectedKm =
    (typeof aiCarData?.currentKm === 'number' && aiCarData.currentKm >= 100
      ? Math.round(aiCarData.currentKm)
      : undefined) ||
    parseKmInteger(odoMatch?.[1]) ||
    parseKmInteger(revKmInlineMatch?.[1]);
  if (detectedKm) {
    profilePatch.currentKm = detectedKm;
    carData.currentKm = detectedKm;
    extractedSummary.push(`Km rilevati: ${detectedKm.toLocaleString('it-IT')} km`);
  }

  // 12. Maintenance / Fattura Officina (Oil, Battery, Timing Belt, Spark Plugs, Brakes, Coolant)
  const oilSpecMatch = cleanText.match(/\b(\d{1,2}W[-\s]?\d{2})\b/i);
  const oilSpecVal = aiCarData?.oilSpec?.trim() || oilSpecMatch?.[1]?.toUpperCase();
  if (oilSpecVal) {
    profilePatch.oilSpec = oilSpecVal;
    carData.oilSpec = oilSpecVal;
  }
  const invoiceDateMatch = cleanText.match(
    /(?:data\s+(?:intervento|lavori|fattura|tagliando|documento)|eseguito\s+il)\s*[:#-]?\s*([^\n]{6,24})/i
  );
  const invoiceDate = normalizeDateToken(invoiceDateMatch?.[1]);
  if (
    aiCarData?.lastOilChangeDate ||
    (/(?:cambio\s*olio|tagliando|filtro\s*olio)/i.test(lowerCombined) && invoiceDate)
  ) {
    const oilDt = normalizeDateToken(aiCarData?.lastOilChangeDate) || invoiceDate;
    if (oilDt) {
      profilePatch.lastOilChangeDate = oilDt;
      carData.lastOilChangeDate = oilDt;
      extractedSummary.push(`Cambio olio: ${oilDt}`);
    }
    const oilKm =
      (typeof aiCarData?.lastOilChangeKm === 'number' && aiCarData.lastOilChangeKm >= 100
        ? Math.round(aiCarData.lastOilChangeKm)
        : undefined) || detectedKm;
    if (oilKm) {
      profilePatch.lastOilChangeKm = oilKm;
      carData.lastOilChangeKm = oilKm;
    }
  }
  if (
    aiCarData?.batteryInstalledDate ||
    (/(?:batteria\s*auto|sostituzione\s*batteria)/i.test(lowerCombined) && invoiceDate)
  ) {
    const batDt = normalizeDateToken(aiCarData?.batteryInstalledDate) || invoiceDate;
    if (batDt) {
      profilePatch.batteryInstalledDate = batDt;
      carData.batteryInstalledDate = batDt;
      extractedSummary.push(`Batteria installata: ${batDt}`);
    }
  }
  const batSpecMatch = cleanText.match(/\b(\d{2,3}\s*Ah(?:\s*\d{3}\s*A)?)\b/i);
  const batSpec = aiCarData?.batterySpec?.trim() || batSpecMatch?.[1]?.trim();
  if (batSpec && /\bbatteria\b/i.test(lowerCombined)) {
    profilePatch.batterySpec = batSpec;
    carData.batterySpec = batSpec;
  }
  if (aiCarData?.timingBeltDate || (/cinghia\s*(?:di\s*)?distribuzione/i.test(lowerCombined) && invoiceDate)) {
    const tbDt = normalizeDateToken(aiCarData?.timingBeltDate) || invoiceDate;
    if (tbDt) {
      profilePatch.timingBeltDate = tbDt;
      carData.timingBeltDate = tbDt;
    }
    const tbKm =
      (typeof aiCarData?.timingBeltKm === 'number' ? Math.round(aiCarData.timingBeltKm) : undefined) ||
      detectedKm;
    if (tbKm) {
      profilePatch.timingBeltKm = tbKm;
      carData.timingBeltKm = tbKm;
    }
  }
  if (aiCarData?.sparkPlugsDate || (/\bcandele\b/i.test(lowerCombined) && invoiceDate)) {
    const spDt = normalizeDateToken(aiCarData?.sparkPlugsDate) || invoiceDate;
    if (spDt) {
      profilePatch.sparkPlugsDate = spDt;
      carData.sparkPlugsDate = spDt;
    }
  }
  if (aiCarData?.brakeFluidDate || (/liquido\s*freni/i.test(lowerCombined) && invoiceDate)) {
    const bfDt = normalizeDateToken(aiCarData?.brakeFluidDate) || invoiceDate;
    if (bfDt) {
      profilePatch.brakeFluidDate = bfDt;
      carData.brakeFluidDate = bfDt;
    }
  }
  if (aiCarData?.coolantDate || (/liquido\s*refrigerante|antigelo/i.test(lowerCombined) && invoiceDate)) {
    const clDt = normalizeDateToken(aiCarData?.coolantDate) || invoiceDate;
    if (clDt) {
      profilePatch.coolantDate = clDt;
      carData.coolantDate = clDt;
    }
  }

  // 13. Insurance Total premium & coverages
  const totalMatch = cleanText.match(
    /(?:premio\s+totale(?:\s+annuo)?|totale\s+(?:da\s+pagare|premio))\s*[:€\s]*([\d.,]{2,12})\s*€?/i
  );
  const totalPrem =
    typeof aiCarData?.totalPremiumEur === 'number' && aiCarData.totalPremiumEur > 50
      ? Math.round(aiCarData.totalPremiumEur * 100) / 100
      : totalMatch?.[1]
        ? parseItNumber(totalMatch[1])
        : undefined;
  if (totalPrem && totalPrem > 50 && totalPrem < 20000) {
    policyPatch.totalPremiumEur = Math.round(totalPrem * 100) / 100;
    carData.totalPremiumEur = policyPatch.totalPremiumEur;
    extractedSummary.push(`Premio totale: € ${policyPatch.totalPremiumEur.toFixed(2).replace('.', ',')}`);
  }

  const coverageRules: { id: string; name: string; re: RegExp; note: string }[] = [
    {
      id: 'rca',
      name: 'RCA (Responsabilità Civile Auto)',
      re: /\bRCA\b[^\d€\n]{0,36}?([\d.,]{2,10})\s*€/i,
      note: 'Obbligatoria per legge: copre i danni causati a terzi (persone, altri veicoli e cose).',
    },
    {
      id: 'infortuni_conducente',
      name: 'Infortuni al conducente',
      re: /Infortuni\s+(?:al\s+)?conducente[^\d€\n]{0,36}?([\d.,]{2,10})\s*€/i,
      note: 'Protegge chi guida in caso di incidente con colpa.',
    },
    {
      id: 'tutela_legale',
      name: 'Tutela Legale',
      re: /Tutela\s+Legale[^\d€\n]{0,36}?([\d.,]{2,10})\s*€/i,
      note: 'Copre spese legali, periti e avvocati in caso di controversie stradali.',
    },
    {
      id: 'assistenza_stradale',
      name: 'Assistenza stradale',
      re: /Assistenza\s+stradale[^\d€\n]{0,36}?([\d.,]{2,10})\s*€/i,
      note: 'Carro attrezzi e soccorso h24 in caso di guasto o incidente.',
    },
    {
      id: 'protezione_satellitare',
      name: 'Protezione Satellitare',
      re: /Protezione\s+Satellitare[^\d€\n]{0,36}?([\d.,]{2,10})\s*€/i,
      note: 'Dispositivo GPS/satellitare per localizzazione e sicurezza.',
    },
  ];

  const extractedCoverages: CarInsuranceCoverage[] = [];
  for (const rule of coverageRules) {
    const m = cleanText.match(rule.re);
    if (m?.[1]) {
      const val = parseItNumber(m[1]);
      if (val > 0 && val < 10000) {
        extractedCoverages.push({
          id: rule.id,
          name: rule.name,
          premiumEur: Math.round(val * 100) / 100,
          active: true,
          note: rule.note,
        });
      }
    }
  }
  if (extractedCoverages.length > 0) {
    policyPatch.coverages = extractedCoverages;
    extractedSummary.push(`Garanzie lette: ${extractedCoverages.length}`);
  }

  // 14. Classes CU / Internal & Policy specs
  const cuMatch = cleanText.match(/Classe\s+(?:CU|universale)\s*[:#-]?\s*(\d{1,2})/i);
  const classCuVal = aiCarData?.classCu?.trim() || cuMatch?.[1];
  if (classCuVal) {
    policyPatch.classCu = classCuVal;
    carData.classCu = classCuVal;
    extractedSummary.push(`Classe CU: ${classCuVal}`);
  }
  const admMatch = cleanText.match(/Classe\s+(?:Admiral|interna)\s*[:#-]?\s*(\d{1,2})/i);
  const classIntVal = aiCarData?.classInternal?.trim() || admMatch?.[1];
  if (classIntVal) {
    policyPatch.classInternal = classIntVal;
    carData.classInternal = classIntVal;
    extractedSummary.push(`Classe interna: ${classIntVal}`);
  }

  const faultMatch = cleanText.match(/Sinistri\s+con\s+colpa[^\d\n]{0,20}(\d{1,2})/i);
  if (faultMatch?.[1]) policyPatch.atFaultClaims5y = Number(faultMatch[1]);
  const noFaultMatch = cleanText.match(/Sinistri\s+senza\s+colpa[^\d\n]{0,20}(\d{1,2})/i);
  if (noFaultMatch?.[1]) policyPatch.noFaultClaims5y = Number(noFaultMatch[1]);

  const valMatch = cleanText.match(/Valore\s+Veicolo\s*[:€\s]*([\d.,]{3,12})/i);
  const vehVal =
    typeof aiCarData?.vehicleValueEur === 'number' && aiCarData.vehicleValueEur >= 200
      ? Math.round(aiCarData.vehicleValueEur * 100) / 100
      : valMatch?.[1]
        ? parseItNumber(valMatch[1])
        : undefined;
  if (vehVal && vehVal >= 200 && vehVal <= 300000) {
    policyPatch.vehicleValueEur = Math.round(vehVal * 100) / 100;
    carData.vehicleValueEur = policyPatch.vehicleValueEur;
    extractedSummary.push(`Valore veicolo: € ${policyPatch.vehicleValueEur.toLocaleString('it-IT')}`);
  }

  const kmMatch = cleanText.match(/Km\s+annui\s*[:#-]?\s*(\d{3,6})/i);
  const annualKmVal =
    typeof aiCarData?.annualKm === 'number' && aiCarData.annualKm >= 500
      ? Math.round(aiCarData.annualKm)
      : kmMatch?.[1]
        ? Number(kmMatch[1])
        : undefined;
  if (annualKmVal) {
    policyPatch.annualKm = annualKmVal;
    carData.annualKm = annualKmVal;
  }

  const boxMatch = cleanText.match(/Ricovero\s+notturno\s*[:#-]?\s*([A-Za-zÀ-ù ]{2,25})/i);
  if (aiCarData?.overnightParking || boxMatch?.[1]) {
    policyPatch.overnightParking = (aiCarData?.overnightParking || boxMatch?.[1] || '').trim();
  }
  const frazMatch = cleanText.match(/Frazionamento\s*[:#-]?\s*(Annuale|Semestrale|Mensile)/i);
  if (aiCarData?.paymentFrequency || frazMatch?.[1]) {
    policyPatch.paymentFrequency = aiCarData?.paymentFrequency || frazMatch?.[1];
  }

  // 15. Optional CarLog draft for Revisione / Bollo / Workshop invoices
  let carLogDraft: Omit<CarLogEntry, 'id'> | undefined;
  if (isRevisioneDoc && (revDatePerformed || revExpiry || detectedKm)) {
    carLogDraft = {
      entryType: 'scadenza',
      title: `Revisione ministeriale${revResult ? ` (${revResult})` : ''}`,
      date: revDatePerformed || new Date().toLocaleDateString('it-IT'),
      dueDate: revExpiry,
      km: detectedKm,
      costEur: aiCarData?.maintenanceCostEur,
      workshop: aiCarData?.workshop || 'Centro Revisioni',
      notes: 'Registrato automaticamente dal Certificato di Revisione.',
    };
  } else if (isBolloDoc && (bolloDate || bolloPaidEur)) {
    carLogDraft = {
      entryType: 'scadenza',
      title: 'Pagamento Bollo Auto',
      date: invoiceDate || startDate || new Date().toLocaleDateString('it-IT'),
      dueDate: bolloDate,
      costEur: bolloPaidEur,
      notes: 'Registrato automaticamente dalla ricevuta Bollo.',
    };
  } else if (isWorkshopDoc && (profilePatch.lastOilChangeDate || aiCarData?.maintenanceCostEur)) {
    carLogDraft = {
      entryType: 'manutenzione',
      title: profilePatch.lastOilChangeDate ? 'Tagliando & Cambio Olio' : 'Intervento Officina',
      date: profilePatch.lastOilChangeDate || invoiceDate || new Date().toLocaleDateString('it-IT'),
      km: detectedKm,
      costEur: aiCarData?.maintenanceCostEur,
      workshop: aiCarData?.workshop,
      notes: [oilSpecVal ? `Olio ${oilSpecVal}` : '', 'Registrato automaticamente da documento.']
        .filter(Boolean)
        .join(' · '),
    };
  }

  // Determine documentKind & user-friendly title/provider
  carData.documentKind =
    aiCarData?.documentKind ||
    (isRevisioneDoc
      ? 'revisione'
      : isLibrettoDoc
        ? 'libretto'
        : isBolloDoc
          ? 'bollo'
          : isLpgDoc
            ? 'gpl'
            : isWorkshopDoc
              ? 'manutenzione'
              : detectedSlotType === 'certificato_assicurazione' || detectedSlotType === 'polizza_contratto'
                ? 'polizza'
                : detectedSlotType === 'quietanza'
                  ? 'quietanza'
                  : detectedSlotType === 'attestato_rischio'
                    ? 'attestato'
                    : detectedSlotType === 'carta_verde'
                      ? 'carta_verde'
                      : 'altro');

  const plateLabel = profilePatch.plate || 'EA218ES';
  const baseName = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  let documentTitle: string;
  if (isRevisioneDoc) {
    documentTitle = `Certificato di Revisione · ${plateLabel}`;
  } else if (isLibrettoDoc) {
    documentTitle = `Carta di Circolazione · ${plateLabel}`;
  } else if (isBolloDoc) {
    documentTitle = `Bollo Auto · ${plateLabel}`;
  } else if (isLpgDoc) {
    documentTitle = `Certificato Impianto GPL · ${plateLabel}`;
  } else if (slotMeta?.title) {
    documentTitle = `${slotMeta.title} · ${plateLabel}`;
  } else {
    documentTitle = baseName || `Documento Auto · ${plateLabel}`;
  }

  const provider =
    detectedCompany ||
    (isRevisioneDoc || isLibrettoDoc
      ? 'Motorizzazione Civile / MIT'
      : isBolloDoc
        ? 'Regione / ACI Bollo'
        : aiCarData?.workshop || 'Auto / Veicolo');

  return {
    detectedSlotType,
    documentTitle: documentTitle.slice(0, 80),
    provider: provider.slice(0, 80),
    issueDate: revDatePerformed || startDate || regDate || invoiceDate,
    expiryDate: revExpiry || bolloDate || lpgDate || endDate,
    referenceCode: policyPatch.policyNumber,
    policyPatch,
    profilePatch,
    carData,
    carLogDraft,
    extractedSummary,
  };
}

