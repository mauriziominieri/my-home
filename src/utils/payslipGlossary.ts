export type PayslipGlossaryCategory = 'testata' | 'corpo' | 'fisco' | 'tfr_ferie';

export interface PayslipGlossaryEntry {
  id: string;
  term: string;
  aliases?: string[];
  category: PayslipGlossaryCategory;
  shortMeaning: string;
  detail: string;
  formula?: string;
}

export const PAYSLIP_GLOSSARY_CATEGORY_LABELS: Record<PayslipGlossaryCategory, string> = {
  testata: 'Testata & Elementi Fissi',
  corpo: 'Voci di Corpo (Competenze & Ritenute)',
  fisco: 'INPS, IRPEF & Progressivi (YTD)',
  tfr_ferie: 'TFR, Ferie, ROL & Ex-Festività',
};

export const PAYSLIP_GLOSSARY_ENTRIES: PayslipGlossaryEntry[] = [
  // ── Testata & Elementi Fissi ──────────────────────────────────────────────
  {
    id: 'paga_base',
    term: 'Paga Base / Minimo Tabellare',
    aliases: ['Minimo contrattuale', 'Stipendio tabellare'],
    category: 'testata',
    shortMeaning: 'Retribuzione minima fissata dal CCNL per il tuo livello.',
    detail:
      'È lo stipendio lordo base stabilito dal Contratto Collettivo Nazionale (CCNL) in base alla qualifica e al livello di inquadramento. Aumenta in occasione dei rinnovi contrattuali nazionali.',
  },
  {
    id: 'contingenza',
    term: 'Indennità di Contingenza',
    aliases: ['Ex scala mobile'],
    category: 'testata',
    shortMeaning: 'Quota storica fissa legata al vecchio adeguamento al costo della vita.',
    detail:
      'Voce congelata dal 1992 che serviva a compensare l’inflazione. In molti CCNL moderni è stata accorpata nella Paga Base, ma in diversi cedolini (es. Commercio o Metalmeccanico storico) compare ancora separata ed è fissa.',
  },
  {
    id: 'edr',
    term: 'E.D.R. (Elemento Distinto della Retribuzione)',
    aliases: ['Elemento distinto'],
    category: 'testata',
    shortMeaning: 'Somma fissa di € 10,33 al mese per 13 mensilità prevista dall’accordo del 1992.',
    detail:
      'Importo fisso mensile introdotto dopo l’abolizione della scala mobile. Nei contratti più recenti può essere già incluso nel minimo tabellare.',
  },
  {
    id: 'superminimo',
    term: 'Superminimo (Assorbibile o Non Assorbibile)',
    aliases: ['Superminimo individuale', 'Ad personam'],
    category: 'testata',
    shortMeaning: 'Quota extra di stipendio negoziata individualmente oltre il minimo CCNL.',
    detail:
      'Se è "Assorbibile", quando il CCNL aumenta la Paga Base l’azienda può scalare l’aumento dal superminimo lasciando invariato il lordo totale. Se è "Non Assorbibile", ogni aumento del CCNL si somma interamente.',
  },
  {
    id: 'scatti',
    term: 'Scatti di Anzianità',
    aliases: ['Aumenti periodici di anzianità'],
    category: 'testata',
    shortMeaning: 'Aumenti automatici legati agli anni di permanenza in azienda.',
    detail:
      'Scattano ogni 2 o 3 anni (in base al CCNL) fino a un tetto massimo di scatti, premiando la continuità lavorativa nello stesso contratto.',
  },
  {
    id: 'terzo_elemento',
    term: 'Terzo Elemento / Indennità Fisse',
    aliases: ['Indennità di funzione', 'Indennità territoriale'],
    category: 'testata',
    shortMeaning: 'Voci fisse locali o legate a mansioni specifiche (es. cassa, ruolo, quadro).',
    detail:
      'Comprendono eventuali quote territoriali provinciali/regionali previste dal CCNL o indennità fisse mensili per responsabilità particolari.',
  },

  // ── Corpo (Competenze & Trattenute) ───────────────────────────────────────
  {
    id: 'totale_competenze',
    term: 'Totale Competenze (Lordo del mese)',
    aliases: ['Retribuzione lorda', 'Totale spettanze'],
    category: 'corpo',
    shortMeaning: 'Somma di tutte le voci positive maturate nel mese prima di tasse e contributi.',
    detail:
      'Include stipendio fisso, eventuali straordinari, premi, festività e indennità. Da questo totale vengono poi sottratti contributi INPS e tasse IRPEF.',
  },
  {
    id: 'netto_busta',
    term: 'Netto a Pagare (Netto in Busta)',
    aliases: ['Netto del mese', 'Netto cedolino'],
    category: 'corpo',
    shortMeaning: 'Importo effettivo bonificato sul tuo conto corrente.',
    detail:
      'Rappresenta ciò che resta dopo aver tolto i contributi previdenziali (INPS), le imposte (IRPEF e addizionali) ed eventuali trattenute sindacali/sanitarie.',
    formula: 'Totale Competenze − Totale Trattenute (± arrotondamenti)',
  },
  {
    id: 'straordinari',
    term: 'Lavoro Straordinario / Maggiorazioni',
    aliases: ['Straordinario diurno', 'Notturno', 'Festivo'],
    category: 'corpo',
    shortMeaning: 'Ore lavorate oltre l’orario contrattuale pagate con percentuale maggiorata.',
    detail:
      'La maggiorazione varia per CCNL e fascia (es. +15%/+25% diurno feriale, +30%/+50% notturno o festivo).',
  },
  {
    id: 'tredicesima_quattordicesima',
    term: '13ª (Tredicesima) e 14ª (Quattordicesima)',
    aliases: ['Mensilità aggiuntive', 'Gratifica natalizia'],
    category: 'corpo',
    shortMeaning: 'Mensilità extra maturate per dodicesimi durante l’anno.',
    detail:
      'La 13ª è pagata a dicembre in quasi tutti i contratti; la 14ª è prevista solo in alcuni CCNL (es. Commercio/Terziario, Turismo, Logistica) ed è erogata di norma a giugno o luglio.',
  },
  {
    id: 'buoni_pasto_rimborsi',
    term: 'Buoni Pasto / Rimborsi Spese / Trasferta',
    aliases: ['Ticket restaurant', 'Indennità mensa', 'Diaria'],
    category: 'corpo',
    shortMeaning: 'Indennità o rimborsi spesso esenti da tasse e contributi fino ai limiti di legge.',
    detail:
      'I buoni pasto elettronici (esenti fino a 8 €/giorno) e le trasferte documentate/forfettarie entro soglia non aumentano l’imponibile IRPEF.',
  },
  {
    id: 'fondi_sanitari',
    term: 'Cassa Sanitaria (Fondo Est / Metasalute / Quas)',
    aliases: ['Assistenza sanitaria integrativa'],
    category: 'corpo',
    shortMeaning: 'Quota mensile per l’assicurazione sanitaria integrativa prevista dal CCNL.',
    detail:
      'Permette rimborsi medici, visite specialistiche e prestazioni odontoiatriche convenzionate. Spesso la quota principale è a carico azienda e una piccola parte (es. 2 €) a carico lavoratore.',
  },
  {
    id: 'conguaglio_fiscale',
    term: 'Conguaglio Fiscale / IRPEF (di fine anno)',
    aliases: ['Conguaglio a debito', 'Conguaglio a credito'],
    category: 'corpo',
    shortMeaning: 'Ricalcolo annuale di dicembre tra le tasse già trattenute e il totale dovuto sull’anno.',
    detail:
      'Se durante l’anno hai preso premi, straordinari o avuto cambi di reddito, a dicembre il datore ricalcola l’IRPEF esatta sull’intero anno: può risultare un rimborso (a credito) o una trattenuta extra (a debito).',
  },
  {
    id: 'trattamento_integrativo',
    term: 'Trattamento Integrativo (ex Bonus Renzi / L. 21/2020)',
    aliases: ['Bonus L.21', 'Ulteriore detrazione'],
    category: 'corpo',
    shortMeaning: 'Somma netta fiscale fino a 100 €/mese (1.200 €/anno) per redditi entro soglia.',
    detail:
      'Spetta per intero fino a 15.000 € di reddito imponibile (e a condizioni specifiche fino a 28.000 € in base alle detrazioni). Viene erogato direttamente nel netto se spettante.',
  },

  // ── Fisco, INPS & Progressivi ─────────────────────────────────────────────
  {
    id: 'imponibile_inps',
    term: 'Imponibile INPS (Previdenziale)',
    aliases: ['Imponibile contributivo', 'Imponibile IVS'],
    category: 'fisco',
    shortMeaning: 'Lordo su cui si calcolano i contributi per la tua pensione.',
    detail:
      'Coincide quasi sempre con il totale competenze del mese arrotondato all’euro, esclusi eventuali rimborsi spese esenti.',
  },
  {
    id: 'inps_dipendente',
    term: 'Contributi INPS Dipendente (IVS / FPLD)',
    aliases: ['Ritenuta IVS 9,19%', 'FPLD', 'Fondo Pensioni Lavoratori Dipendenti'],
    category: 'fisco',
    shortMeaning: 'Quota trattenuta (~9,19% del lordo) che finisce nel tuo montante pensionistico INPS.',
    detail:
      'Il datore versa circa il 23,81% a proprio carico e trattiene a te circa il 9,19% (totale 33% accantonato ai fini pensionistici). In alcuni periodi possono esserci sgravi contributivi in busta.',
  },
  {
    id: 'imponibile_irpef',
    term: 'Imponibile IRPEF (Fiscale)',
    aliases: ['Imponibile fiscale'],
    category: 'fisco',
    shortMeaning: 'Base su cui si calcolano le tasse sul reddito (al netto dei contributi INPS).',
    detail:
      'Non paghi l’IRPEF sui contributi INPS già versati né sui contributi deducibili al fondo pensione.',
    formula: 'Imponibile INPS − Contributi INPS Dipendente − Contributi Fondo Pensione deducibili',
  },
  {
    id: 'irpef_lorda_detrazioni',
    term: 'IRPEF Lorda, Detrazioni & IRPEF Netta',
    aliases: ['Detrazioni lavoro dipendente', 'IRPEF trattenuta'],
    category: 'fisco',
    shortMeaning: 'L’imposta calcolata sugli scaglioni ridotta dallo sconto fiscale da lavoro dipendente.',
    detail:
      'Sull’Imponibile IRPEF si applicano le aliquote per scaglioni ottenendo l’IRPEF Lorda. Da questa si sottraggono le "Detrazioni Lavoro Dipendente" (e per eventuali familiari a carico), ottenendo l’IRPEF Netta trattenuta.',
    formula: 'IRPEF Netta = IRPEF Lorda − Detrazioni Lavoro Dipendente',
  },
  {
    id: 'addizionali',
    term: 'Addizionale Regionale e Comunale IRPEF',
    aliases: ['Addizionale reg.', 'Acconto/Saldo comunale'],
    category: 'fisco',
    shortMeaning: 'Tasse locali destinate a Regione e Comune di residenza fiscale.',
    detail:
      'Vengono trattenute a rate da gennaio a novembre sull’imponibile dell’anno precedente (più eventuale acconto comunale del 30% da marzo a novembre).',
  },
  {
    id: 'ytd',
    term: 'Progressivi Annui (YTD — Year To Date)',
    aliases: ['Progressivo imponibile', 'Progressivo INPS', 'Progressivo IRPEF'],
    category: 'fisco',
    shortMeaning: 'Totale cumulato da gennaio fino al mese del cedolino.',
    detail:
      'Mostra quanto hai guadagnato e quante tasse/contributi hai già versato dall’inizio dell’anno solare: sul cedolino di dicembre corrisponde ai dati principali che troverai nella CU (CUD).',
  },

  // ── TFR, Ferie, ROL & Ex-Festività ────────────────────────────────────────
  {
    id: 'tfr_mese_fondo',
    term: 'Quota TFR Mese & Fondo TFR Totale',
    aliases: ['Trattamento di Fine Rapporto', 'Liquidazione', 'Accantonamento TFR'],
    category: 'tfr_ferie',
    shortMeaning: 'Liquidazione maturata ogni mese (~6,91% del lordo utile) e salvadanaio totale.',
    detail:
      'Ogni mese maturi circa una mensilità divisa per 13,5 (meno 0,50% di contributo INPS). Può restare in azienda/Tesoreria INPS oppure essere conferito a un Fondo Pensione complementare (es. Cometa, Fon.Te.).',
    formula: 'Quota annua ≈ Retribuzione utile ÷ 13,5 (− 0,50% contributo)',
  },
  {
    id: 'ferie',
    term: 'Ferie (A.P. / Maturate / Godute / Residuo)',
    aliases: ['Ferie residue', 'Ferie anno precedente'],
    category: 'tfr_ferie',
    shortMeaning: 'Giorni/ore di riposo annuale retribuito che hai accumulato e ancora disponibili.',
    detail:
      'A.P. = residuo Anno Precedente; Maturate = quota maturata finora nell’anno (~1/12 al mese); Godute = giorni/ore usate; Residuo = saldo disponibile. Per legge almeno 4 settimane l’anno non possono essere monetizzate.',
    formula: 'Residuo = A.P. + Maturate − Godute',
  },
  {
    id: 'rol',
    term: 'ROL (Riduzione Orario di Lavoro)',
    aliases: ['Permessi ROL', 'Permessi retribuiti'],
    category: 'tfr_ferie',
    shortMeaning: 'Ore di permesso retribuito previste dal tuo CCNL (usabili anche a singole ore).',
    detail:
      'A differenza delle ferie, se i ROL non vengono fruiti entro la scadenza contrattuale (di solito 24 mesi dalla maturazione), molti CCNL ne prevedono il pagamento in busta come indennità sostitutiva.',
  },
  {
    id: 'ex_festivita',
    term: 'Ex-Festività (Festività Soppresse)',
    aliases: ['Ex festività', 'Permessi ex fest.'],
    category: 'tfr_ferie',
    shortMeaning: 'Permessi orari (di norma 32 ore/anno) riconosciuti per 4 festività civili/religiose soppresse.',
    detail:
      'Funzionano come i ROL: maturano mensilmente (~2,66 ore al mese a tempo pieno) e se non vengono goduti entro l’anno vengono in genere liquidati in busta paga.',
  },
];

const LINE_ITEM_EXPLAINER_RULES: Array<{ pattern: RegExp; explanation: string }> = [
  {
    pattern: /\bpaga\s*base\b|\bminimo\s*tabellare\b|\bminimo\s*contrattuale\b/,
    explanation: 'Stipendio base minimo previsto dal tuo CCNL per il livello di inquadramento.',
  },
  {
    pattern: /\bcontingenza\b/,
    explanation: 'Quota fissa storica inglobata dal 1992 per il vecchio adeguamento al costo della vita.',
  },
  {
    pattern: /\bsuperminimo\s*assorbibile\b/,
    explanation: 'Quota concordata oltre il minimo CCNL: futuri aumenti contrattuali possono ridurla.',
  },
  {
    pattern: /\bsuperminimo\s*non\s*assorbibile\b/,
    explanation: 'Quota concordata oltre il minimo CCNL garantita: si somma interamente a ogni aumento.',
  },
  {
    pattern: /\bsuperminimo\b|\bad\s*personam\b/,
    explanation: 'Quota extra concordata individualmente sopra il minimo del contratto collettivo.',
  },
  {
    pattern: /\bscatt[oi]\s*(?:di\s*)?anzianit/,
    explanation: 'Aumento periodico automatico maturato per gli anni di servizio in azienda.',
  },
  {
    pattern: /\be\.?\s*d\.?\s*r\.?\b|\belemento\s*distinto/,
    explanation: 'Elemento Distinto della Retribuzione: quota fissa mensile da accordo nazionale 1992.',
  },
  {
    pattern: /\bterzo\s*elemento\b/,
    explanation: 'Quota retributiva fissa integrativa stabilita da accordi territoriali o aziendali.',
  },
  {
    pattern: /\bretribuz(?:ione)?\s*ordinari|\bore\s*ordinari|\bstipendio\s*mensile\b|\blavorat[oe]\b/,
    explanation: 'Compenso lordo corrispondente alle ore o giornate lavorate nel mese ordinario.',
  },
  {
    pattern: /\bstraordinari|\blavoro\s*supplementare\b|\bmaggioraz/,
    explanation: 'Ore lavorate oltre l’orario contrattuale (o notturne/festive) con maggiorazione %.',
  },
  {
    pattern: /\btredicesim|\b13[\s°ª]*mens/,
    explanation: 'Quota di Tredicesima mensilità (maturata 1/12 al mese, liquidata di norma a dicembre).',
  },
  {
    pattern: /\bquattordicesim|\b14[\s°ª]*mens/,
    explanation: 'Quota di Quattordicesima mensilità prevista dal CCNL (erogata di norma a giugno/luglio).',
  },
  {
    pattern: /\bex[\s\-]*festivit/,
    explanation: 'Permessi retribuiti in sostituzione delle festività soppresse (goduti o monetizzati).',
  },
  {
    pattern: /\bferie\b/,
    explanation: 'Giornate o ore di ferie retribuite fruite nel mese (o indennità per ferie non godute).',
  },
  {
    pattern: /\br\.?\s*o\.?\s*l\.?\b|\briduzione\s*orario/,
    explanation: 'Ore di permesso retribuito per Riduzione Orario di Lavoro fruite o liquidate.',
  },
  {
    pattern: /\bfestivit[aà]\b/,
    explanation: 'Retribuzione o maggiorazione per giorno festivo infrasettimanale o coincidente con domenica.',
  },
  {
    pattern: /\bmalattia\b/,
    explanation: 'Indennità di malattia (quota INPS anticipata + eventuale integrazione a carico azienda).',
  },
  {
    pattern: /\binfortun|\binail\b/,
    explanation: 'Indennità economica per infortunio sul lavoro anticipata dal datore per conto INAIL.',
  },
  {
    pattern: /\bmaternit|\bpaternit|\bconged/,
    explanation: 'Indennità per congedo familiare/parentale prevista da legge o CCNL.',
  },
  {
    pattern: /\bbuon[oi]\s*past|\bticket\b|\bmensa\b/,
    explanation: 'Indennità sostitutiva di mensa o contributo buoni pasto (esente tasse entro soglia).',
  },
  {
    pattern: /\btrasfert|\bdiaria\b|\brimbors/,
    explanation: 'Rimborso spese documentato o indennità forfettaria per trasferta di lavoro.',
  },
  {
    pattern: /\bpremio\b|\buna\s*tantum\b|\bbonus\b|\bwelfare\b|\bfringe\b/,
    explanation: 'Compenso variabile, premio di risultato o benefit aziendale erogato nel mese.',
  },
  {
    pattern: /\besoner[oi]\s*contribut|\bsgrav|\bdecontrib/,
    explanation: 'Riduzione temporanea della trattenuta INPS a carico del lavoratore (aumenta il netto).',
  },
  {
    pattern: /\btrattamento\s*integrativo|\bex\s*bonus\s*renzi|\bl\.?\s*21\/2020/,
    explanation: 'Credito fiscale netto erogato in busta paga (fino a 100 €/mese per redditi entro soglia).',
  },
  {
    pattern: /\bivs\b|\bfpld\b|\bcontribut[oi]\s*inps|\britenut[ae]\s*previd|\binps\s*dip/,
    explanation: 'Contributi previdenziali INPS a carico lavoratore (~9,19%) che alimentano la tua pensione.',
  },
  {
    pattern: /\bfondo\s*est\b|\bmetasalute\b|\bquas\b|\bcassa\s*sanit|\bassistenza\s*sanit/,
    explanation: 'Contributo per l’assistenza sanitaria integrativa prevista dal CCNL.',
  },
  {
    pattern: /\bcometa\b|\bfon\.?te\b|\bfonchim\b|\bfondo\s*pensione|\bprevidenza\s*compl/,
    explanation: 'Versamento al Fondo Pensione complementare (TFR e/o contributo volontario deducibile).',
  },
  {
    pattern: /\baddizional[ei]\s*regional/,
    explanation: 'Rata mensile dell’imposta IRPEF destinata alla Regione di residenza (anno precedente).',
  },
  {
    pattern: /\baddizional[ei]\s*comunal/,
    explanation: 'Rata mensile (saldo o acconto) dell’imposta IRPEF destinata al Comune di residenza.',
  },
  {
    pattern: /\bconguaglio\b/,
    explanation: 'Ricalcolo annuale di fine anno/rapporto tra le imposte già pagate e quelle dovute sul totale.',
  },
  {
    pattern: /\birpef\b|\britenuta\s*fiscale\b/,
    explanation: 'Imposta sul reddito delle persone fisiche trattenuta dal datore come sostituto d’imposta.',
  },
  {
    pattern: /\bsindacal|\bquota\s*sind/,
    explanation: 'Trattenuta mensile volontaria destinata all’organizzazione sindacale scelta.',
  },
  {
    pattern: /\barrotondament/,
    explanation: 'Cent/euro di arrotondamento contabile riportato dal mese precedente o al mese successivo.',
  },
  {
    pattern: /\btfr\b|\btrattamento\s*fine\s*rapporto/,
    explanation: 'Quota accantonata per il Trattamento di Fine Rapporto (liquidazione) o contributo fondo.',
  },
];

export function explainPayslipLineItem(
  description: string,
  options?: { isDeduction?: boolean }
): string {
  const norm = description
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  for (const rule of LINE_ITEM_EXPLAINER_RULES) {
    if (rule.pattern.test(norm)) {
      return rule.explanation;
    }
  }

  return options?.isDeduction
    ? 'Trattenuta o ritenuta applicata nel mese sul lordo o sul netto (fiscale, previdenziale o contrattuale).'
    : 'Competenza positiva riconosciuta nel cedolino del mese (voce retributiva o indennità).';
}
