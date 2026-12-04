import type { WorkPayslipLineKind } from '../types/home';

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
  testata: 'Parte Alta: Stipendio Base e Contratto',
  corpo: 'Soldi che Entrano, Escono e Buoni Pasto',
  fisco: 'Tasse, Pensione e Totali da Inizio Anno',
  tfr_ferie: 'Salvadanaio TFR, Vacanze e Permessi',
};

export const PAYSLIP_GLOSSARY_ENTRIES: PayslipGlossaryEntry[] = [
  // ── Parte Alta: Stipendio Base e Contratto ───────────────────────────────
  {
    id: 'paga_base',
    term: 'Minimo / Paga Base',
    aliases: ['Minimo contrattuale', 'Stipendio tabellare', 'MINIMO'],
    category: 'testata',
    shortMeaning: 'La parte fissa dello stipendio decisa per legge dal tuo contratto.',
    detail:
      'Immagina lo stipendio come una torta: il "Minimo" è la fetta più grande, uguale per tutti quelli che fanno il tuo stesso lavoro al tuo stesso livello. Quando i sindacati aggiornano il contratto nazionale, questa fetta cresce.',
  },
  {
    id: 'scatti',
    term: 'Scatti di Anzianità',
    aliases: ['Aumenti periodici di anzianità', 'SCATTI'],
    category: 'testata',
    shortMeaning: 'Un piccolo premio automatico che ricevi perché lavori lì da tanti anni.',
    detail:
      'Ogni 2 o 3 anni passati nella stessa azienda, la busta paga ti regala un aumento automatico chiamato "scatto". È un modo per premiare la tua fedeltà.',
  },
  {
    id: 'contingenza',
    term: 'Indennità di Contingenza',
    aliases: ['Ex scala mobile'],
    category: 'testata',
    shortMeaning: 'Una vecchia aggiunta fissa che oggi è quasi sempre già dentro il Minimo.',
    detail:
      'Tanti anni fa serviva ad aumentare gli stipendi quando aumentavano i prezzi al supermercato. Dal 1992 è rimasta fissa e in quasi tutte le buste paga moderne è già sommata dentro la Paga Base.',
  },
  {
    id: 'edr',
    term: 'E.D.R. (Elemento Distinto della Retribuzione)',
    aliases: ['Elemento distinto'],
    category: 'testata',
    shortMeaning: 'Un piccolo extra fisso di 10,33 € al mese uguale per molti lavoratori.',
    detail:
      'È una cifra piccola ma fissa (10,33 € per 13 mesi) nata nel 1992 per compensare il blocco dei vecchi aumenti automatici. Alcuni contratti la mostrano separata, altri la mettono già nel Minimo.',
  },
  {
    id: 'superminimo',
    term: 'Superminimo (Soldi extra concordati con te)',
    aliases: ['Superminimo individuale', 'Ad personam', 'SUPERM.'],
    category: 'testata',
    shortMeaning: 'Un extra in più che hai ottenuto trattando direttamente con l’azienda.',
    detail:
      'È un regalo personalizzato oltre la paga base. Attenzione alla differenza: se è "Assorbibile", quando sale la paga base l’azienda può ridurre un po’ questo extra lasciando uguale il totale. Se è "Non Assorbibile", resta tutto tuo per sempre.',
  },
  {
    id: 'terzo_elemento',
    term: 'Terzo Elemento / Altre Voci Fisse',
    aliases: ['Indennità di funzione', 'Indennità territoriale', 'EL.RETR.'],
    category: 'testata',
    shortMeaning: 'Soldi fissi in più legati alla tua città o a compiti speciali.',
    detail:
      'Alcuni lavori danno un piccolo extra ogni mese per responsabilità particolari (per esempio chi maneggia soldi o coordina altre persone) oppure per accordi validi nella tua regione.',
  },
  {
    id: 'rpd_docenti',
    term: 'R.P.D. (Retribuzione Professionale Docenti)',
    aliases: ['Retrib. Prof. Docenti', 'RPD Scuola'],
    category: 'testata',
    shortMeaning: 'Voce fissa mensile nello stipendio NoiPA degli insegnanti di ruolo e supplenti.',
    detail:
      'È una componente fissa dello stipendio dei docenti della scuola pubblica che cresce per fasce di anzianità (0-14 anni, 15-27 anni, 28+ anni) ed è pagata per 12 mensilità (esclusa la 13ª).',
  },
  {
    id: 'iis_ivc_noipa',
    term: 'I.I.S. & I.V.C. (Voci Fisse NoiPA / Scuola)',
    aliases: ['Indennità Integrativa Speciale', 'Vacanza Contrattuale'],
    category: 'testata',
    shortMeaning: 'Parti fisse dello stipendio statale e piccolo anticipo in attesa del nuovo contratto.',
    detail:
      'L’I.I.S. (Indennità Integrativa Speciale) è una parte storica fissa dello stipendio statale. L’I.V.C. (Indennità di Vacanza Contrattuale) è invece un piccolo aumento provvisorio pagato ogni mese finché non viene firmato il rinnovo del CCNL Istruzione e Ricerca.',
  },
  {
    id: 'ral',
    term: 'RAL (Lo Stipendio Lordo di Tutto l’Anno)',
    aliases: ['Retribuzione Annua Lorda', 'RAL annua'],
    category: 'testata',
    shortMeaning: 'La somma di tutto ciò che guadagni in un anno intero prima delle tasse.',
    detail:
      'Se vuoi confrontare due offerte di lavoro, guarda sempre la RAL: mette insieme tutti i mesi dell’anno (13 o 14 mensilità) prima di togliere tasse e INPS. Più la RAL è alta, più guadagni e più cresce la tua futura pensione.',
    formula: 'Stipendio Lordo Mensile × Numero di Mensilità (13 o 14)',
  },

  // ── Soldi che Entrano, Escono e Buoni Pasto ──────────────────────────────
  {
    id: 'totale_competenze',
    term: 'Totale Competenze (Il Lordo del Mese)',
    aliases: ['Retribuzione lorda', 'Totale spettanze'],
    category: 'corpo',
    shortMeaning: 'Tutto quello che hai guadagnato nel mese PRIMA di pagare tasse e pensione.',
    detail:
      'È la somma di stipendio fisso, festività, eventuali straordinari o premi. Non è ancora quello che entra sul conto in banca, perché prima vanno tolte le quote per la pensione e per le tasse.',
  },
  {
    id: 'netto_busta',
    term: 'Netto a Pagare (Quello che entra in Banca)',
    aliases: ['Netto del mese', 'Netto cedolino', 'Netto da pagare'],
    category: 'corpo',
    shortMeaning: 'I soldi veri che arrivano sul tuo conto corrente e puoi spendere.',
    detail:
      'È il risultato finale della busta paga: prendi tutto il lordo che hai guadagnato e togli quello che va allo Stato (tasse) e alla tua futura pensione (INPS). Quello che avanza arriva con il bonifico.',
    formula: 'Tutto quello che hai guadagnato (Competenze) − Tasse e Pensione (Trattenute)',
  },
  {
    id: 'buoni_pasto_rimborsi',
    term: 'Ticket / Buoni Pasto (Soldi extra per mangiare)',
    aliases: ['Ticket restaurant', 'TICKET PASTO E', 'Buoni pasto elettronici'],
    category: 'corpo',
    shortMeaning: 'Soldi extra caricati sulla tessera per fare la spesa o pranzare, senza tasse.',
    detail:
      'I buoni pasto elettronici non vengono sommati al bonifico in banca, ma sono soldi veri in più che puoi spendere al supermercato o al ristorante! Fino a 8 € al giorno sono completamente esenti da tasse: 147 € di ticket equivalgono a circa 210 € di stipendio lordo.',
  },
  {
    id: 'fondi_sanitari',
    term: 'Assicurazione Sanitaria (es. Metasalute / Fondo Est)',
    aliases: ['F.METASALUTE C/AZ.', 'Cassa sanitaria', 'Assistenza sanitaria integrativa'],
    category: 'corpo',
    shortMeaning: 'Un’assicurazione medica per visite e dentista, spesso pagata dall’azienda.',
    detail:
      'Quando leggi "C/AZ." (a carico azienda) vuol dire che quei soldi (es. 13 €) li mette l’azienda per pagarti l’assicurazione sanitaria e NON vengono tolti dal tuo stipendio!',
  },
  {
    id: 'straordinari',
    term: 'Straordinari e Lavoro di Notte o nei Festivi',
    aliases: ['Straordinario diurno', 'Notturno', 'Festivo', 'Festività'],
    category: 'corpo',
    shortMeaning: 'Ore lavorate in più o in giorni di festa, pagate più care del normale.',
    detail:
      'Se lavori oltre il tuo orario normale, di notte o durante una festa nazionale (come il 4 novembre o il 1° maggio), quelle ore valgono di più e aumentano il tuo stipendio del mese.',
  },
  {
    id: 'tredicesima_quattordicesima',
    term: '13ª (Tredicesima) e 14ª (Quattordicesima)',
    aliases: ['Mensilità aggiuntive', 'Gratifica natalizia'],
    category: 'corpo',
    shortMeaning: 'Stipendi extra a Natale (e a volte in estate) che metti da parte mese per mese.',
    detail:
      'Anche se l’anno ha 12 mesi, molti contratti dividono lo stipendio annuale in 13 o 14 buste paga. La 13ª matura 1/12 per ogni mese lavorato e arriva a dicembre: su questa mensilità aggiuntiva NON si applicano le detrazioni da lavoro dipendente (Art. 13 TUIR) né i buoni pasto, per cui le tasse IRPEF pesano di più e il netto è spesso più basso di un mese normale.',
  },
  {
    id: 'trattamento_integrativo',
    term: 'Sconti Extra sulle Tasse (Ulteriore Detrazione / Bonus)',
    aliases: ['ULT.DETRAZIONE MESE/PROGR', 'Trattamento integrativo', 'Bonus L.21'],
    category: 'corpo',
    shortMeaning: 'Uno sconto speciale sulle tasse che lascia più soldi netti nel tuo stipendio.',
    detail:
      'Lo Stato fa uno sconto extra sulle tasse a chi guadagna entro certe cifre. In busta paga lo trovi spesso come "Ulteriore Detrazione" o "Trattamento Integrativo": serve ad abbassare le tasse che dovresti pagare.',
  },
  {
    id: 'conguaglio_fiscale',
    term: 'Controllo Finale delle Tasse di Dicembre (Conguaglio)',
    aliases: ['Conguaglio a debito', 'Conguaglio a credito'],
    category: 'corpo',
    shortMeaning: 'A dicembre l’azienda ricontrolla tutte le tasse pagate nell’anno e pareggia i conti.',
    detail:
      'Durante l’anno le tasse si pagano un po’ alla volta mese per mese. A dicembre si fa il conto esatto su tutto l’anno: se hai pagato troppo te li ridanno indietro nello stipendio di dicembre, se hai pagato poco ne trattengono la differenza.',
  },
  {
    id: 'arrotondamento',
    term: 'Arrotondamenti (Mese Prima e Mese Dopo)',
    aliases: ['ARR.MESE PRECED.', 'ARROTONDAMENTO'],
    category: 'corpo',
    shortMeaning: 'Piccoli centesimi aggiunti o tolti per avere un totale bello tondo (senza spiccioli).',
    detail:
      'Per farti arrivare in banca un numero pulito (per esempio 1.972,00 € invece di 1.971,90 €), l’azienda aggiunge qualche centesimo questo mese e poi li recupera il mese dopo.',
  },
  {
    id: 'welfare_fringe_benefit',
    term: 'Premi, Welfare & Fringe Benefit (Regali Senza Tasse)',
    aliases: ['Buoni acquisto', 'Welfare aziendale', 'Fringe benefit'],
    category: 'corpo',
    shortMeaning: 'Bonus extra o buoni spesa/benzina pagati dall’azienda spesso esentasse.',
    detail:
      'Oltre ai buoni pasto, a volte l’azienda ti riconosce buoni shopping, rimborsi o crediti welfare (per palestra, bollette o scuola dei figli). Entro i limiti di legge non paghi tasse e arrivano pieni al 100%.',
  },
  {
    id: 'fis_accessori_scuola',
    term: 'Compensi Accessori Scuola (F.I.S., Ore Eccedenti, Esami)',
    aliases: ['Fondo d’Istituto', 'Funzioni Strumentali', 'Esame di Stato'],
    category: 'corpo',
    shortMeaning: 'Extra pagati ai docenti oltre l’orario di lezione per progetti, commissioni o sostituzioni.',
    detail:
      'Nel cedolino NoiPA arrivano di solito nei mesi primaverili/estivi o con cedolini dedicati: includono Fondo d’Istituto (FIS), ore eccedenti per sostituzioni, funzioni strumentali, tutoraggio ed esami di Stato.',
  },
  {
    id: 'carta_docente',
    term: 'Carta del Docente (Bonus 500 €/anno)',
    aliases: ['Bonus formazione docenti', '500 euro insegnanti'],
    category: 'corpo',
    shortMeaning: 'Bonus annuale da 500 € esentasse riservato ai docenti di ruolo per libri, PC e formazione.',
    detail:
      'Non passa sul cedolino NoiPA ma sul portale cartadeldocente.istruzione.it: spetta ai docenti di ruolo della scuola statale per acquistare libri, riviste, hardware, software, corsi di aggiornamento ed eventi culturali.',
  },

  // ── Tasse, Pensione e Totali da Inizio Anno ──────────────────────────────
  {
    id: 'imponibile_inps',
    term: 'Base per la Pensione (Imponibile Previdenziale / INPS)',
    aliases: ['Imponibile contributivo', 'Imp. Prev.', 'IMPONIBILE NON ARROTOND.'],
    category: 'fisco',
    shortMeaning: 'La cifra su cui si calcola quanto mettere da parte per la tua futura pensione.',
    detail:
      'Quasi tutto quello che guadagni nel mese (esclusi i buoni pasto e i rimborsi spese) viene usato come base per calcolare la quota da mandare all’INPS per la tua pensione futura.',
  },
  {
    id: 'inps_dipendente',
    term: 'Soldi per la Tua Pensione (INPS / F.A.P.)',
    aliases: ['CONTRIBUTO F.A.P. 9,19%', 'CONTRIBUTO F.A.P. 0,30%', 'IVS', 'FPLD'],
    category: 'fisco',
    shortMeaning: 'Circa 9,5 € ogni 100 € che vanno nel tuo salvadanaio della pensione INPS.',
    detail:
      'Ogni mese circa il 9,19% (più un piccolo 0,30% in certe aziende grandi) viene tolto dal tuo lordo e messo nel conto dell’INPS che ti pagherà la pensione quando smetterai di lavorare. L’azienda ne aggiunge un’altra fetta ancora più grande (circa il 23,8%) di tasca sua!',
  },
  {
    id: 'imponibile_irpef',
    term: 'Base per le Tasse (Imponibile Fiscale / IRPEF)',
    aliases: ['Imp. Fisc. mese', 'Imponibile fiscale'],
    category: 'fisco',
    shortMeaning: 'I soldi su cui paghi le tasse allo Stato (dopo aver già tolto i soldi per la pensione).',
    detail:
      'Non paghi tasse sui soldi che hai già versato per la pensione! Quindi prendi il tuo lordo, togli la quota pensione INPS, e sul risultato si calcolano le tasse.',
    formula: 'Lordo del mese − Quota Pensione INPS',
  },
  {
    id: 'irpef_lorda_detrazioni',
    term: 'Tassa Principale (IRPEF), Sconti (Detrazioni) e Imposta Netta',
    aliases: ['IMPOSTA NETTA (COD.1001)', 'Imp. lorda mese', 'Detraz. mese', 'Lav. dip.'],
    category: 'fisco',
    shortMeaning: 'La tassa allo Stato ridotta grazie allo sconto automatico per chi lavora.',
    detail:
      'Prima si calcola la tassa intera (IRPEF Lorda), poi lo Stato ti fa uno sconto perché sei un lavoratore dipendente (Detrazione Lavoro Dipendente, e altre eventuali detrazioni). La differenza è "Imposta Netta (Cod. 1001)", cioè la tassa vera che esce dal tuo stipendio.',
    formula: 'Imposta Netta = Tassa Intera − Sconto per Lavoratori',
  },
  {
    id: 'addizionali',
    term: 'Tasse per la Tua Regione e il Tuo Comune',
    aliases: ['ADDIZ. REGIONALE A.P.', 'ADDIZ. COMUNALE A.P.', 'AD.LE COMUNALE 30% A.C.'],
    category: 'fisco',
    shortMeaning: 'Piccole rate mensili per pagare i servizi della tua Regione e della tua Città.',
    detail:
      'Servono a pagare ospedali regionali, scuole, strade e servizi del Comune in cui abiti. Si pagano a piccole rate da gennaio a novembre: "A.P." vuol dire saldo sull’anno scorso, "A.C." (30%) è l’anticipo di quest’anno.',
  },
  {
    id: 'ytd',
    term: 'Totale Accumulato da Inizio Anno (Progressivi)',
    aliases: ['Progressivi', 'Imp. fisc. prog.', 'IMP.PREV. PR.', 'YTD'],
    category: 'fisco',
    shortMeaning: 'La somma di quanto hai guadagnato e pagato da gennaio fino a questo mese.',
    detail:
      'È come il contachilometri dell’anno: ti dice quanto stipendio lordo hai accumulato finora da gennaio e quante tasse e pensione hai già versato in totale quest’anno.',
  },
  {
    id: 'cud_certificazione_unica',
    term: 'CU / CUD (Il Riassunto Ufficiale di Fine Anno)',
    aliases: ['Certificazione Unica', 'CUD'],
    category: 'fisco',
    shortMeaning: 'Il documento di marzo che riassume tutto quello che hai guadagnato nell’anno prima.',
    detail:
      'Ogni anno entro marzo l’azienda ti consegna la Certificazione Unica (CU, prima chiamata CUD). È la pagella ufficiale di quanto hai guadagnato e di quante tasse hai già pagato: serve poi per il modello 730.',
  },
  {
    id: 'cu_punto_1_2',
    term: 'CU Punto 1 e Punto 2 (Imponibile Fiscale / Redditi di Lavoro)',
    aliases: ['Punto 1', 'Punto 2', 'Redditi lavoro dipendente', 'Cod. AI'],
    category: 'fisco',
    shortMeaning: 'Lo stipendio lordo su cui hai pagato le tasse IRPEF (già al netto dei contributi INPS).',
    detail:
      'Nella sezione "Dati Fiscali" della CU, il Punto 1 indica i redditi a tempo indeterminato e il Punto 2 quelli a tempo determinato. Attenzione: questa cifra è più bassa della RAL perché i contributi INPS per la pensione sono già stati tolti prima di calcolare le tasse.',
    formula: 'Punto 1 ≈ RAL (Punto 4 INPS) − Contributi INPS a tuo carico',
  },
  {
    id: 'cu_punto_4_inps',
    term: 'CU Punti 4–5 / 18–20 INPS (La Tua RAL Ufficiale & Pensione)',
    aliases: ['Punto 4', 'Punto 5 INPS', 'Punto 18', 'Punto 20', 'Imponibile previdenziale'],
    category: 'fisco',
    shortMeaning: 'La RAL vera certificata all’INPS (Punto 4 o 18) e i soldi messi da parte per la tua pensione.',
    detail:
      'Nella sezione "Dati Previdenziali INPS" della CU, il Punto 4 (lavoro privato) o Punto 18 (dipendenti pubblici NoiPA) riporta l’Imponibile Previdenziale: è la cifra più fedele alla tua RAL dell’anno. Il Punto 5/6 (o 20 nel pubblico) indica invece i contributi versati dal lavoratore.',
  },
  {
    id: 'cu_punto_21_ritenute',
    term: 'CU Punto 21 (Ritenute IRPEF Pagate allo Stato)',
    aliases: ['Punto 21', 'Ritenute IRPEF', 'Punto 375'],
    category: 'fisco',
    shortMeaning: 'Il totale delle tasse IRPEF già pagate durante tutto l’anno tramite le buste paga.',
    detail:
      'È la somma di tutta l’IRPEF netta che l’azienda ha trattenuto dai tuoi stipendi da gennaio a dicembre (conguaglio compreso). Quando fai il 730, il fisco parte proprio da questo numero per verificare se sei a credito o a debito.',
  },
  {
    id: 'cu_addizionali_22_26_27',
    term: 'CU Punti 22, 26 e 27 (Addizionali Regionali e Comunali)',
    aliases: ['Punto 22', 'Punto 26', 'Punto 27', 'Punto 29', 'Addizionale regionale', 'Addizionale comunale'],
    category: 'fisco',
    shortMeaning: 'Le tasse locali versate nell’anno alla tua Regione e al tuo Comune.',
    detail:
      'Il Punto 22 è l’addizionale dovuta alla Regione; i Punti 26 e 27 rappresentano acconto e saldo dell’addizionale comunale per lo stesso anno (mentre il Punto 29 è solo l’anticipo per l’anno successivo).',
  },
  {
    id: 'cu_detrazioni_361_374',
    term: 'CU Punti 361, 367 e 374 (Tassa Intera & Sconti Lavoro Dipendente)',
    aliases: ['Punto 361', 'Punto 367', 'Punto 374', 'Imposta lorda', 'Totale detrazioni'],
    category: 'fisco',
    shortMeaning: 'Quanto avresti pagato di IRPEF prima degli sconti (361) e quanto hai risparmiato grazie alle detrazioni (367/374).',
    detail:
      'Il Punto 361 mostra l’imposta lorda calcolata a scaglioni sul Punto 1; il Punto 367/374 indica lo sconto automatico da lavoro dipendente e carichi familiari. Sottraendo 374 da 361 ottieni l’imposta netta (Punto 375 / Punto 21).',
    formula: 'IRPEF Pagata (375) = IRPEF Lorda (361) − Detrazioni (374)',
  },
  {
    id: 'cu_tfr_806_813',
    term: 'CU Punti 806–813 (Salvadanaio TFR in Azienda o al Fondo)',
    aliases: ['Punto 806', 'Punto 809', 'Punto 811', 'Punto 813', 'Punto 920', 'TFR accantonato'],
    category: 'tfr_ferie',
    shortMeaning: 'Quanta liquidazione TFR hai accumulato finora in azienda o versato al fondo pensione.',
    detail:
      'I Punti 806–810 riepilogano il TFR accantonato presso il datore di lavoro o Fondo Tesoreria INPS. I Punti 811–813 indicano invece il TFR versato a un fondo di previdenza complementare (mentre il 920 è solo la piccola tassa sulla rivalutazione annua).',
  },
  {
    id: 'cu_benefit_441_474',
    term: 'CU Punti 441 e 474 (Assicurazione Sanitaria & Fringe Benefit)',
    aliases: ['Punto 441', 'Punto 474', 'Punto 475', 'Welfare CU', 'Metasalute CU'],
    category: 'corpo',
    shortMeaning: 'Contributi per cassa sanitaria (441) e buoni/welfare esenti da tasse (474) pagati nell’anno.',
    detail:
      'Il Punto 441 riepiloga i contributi di assistenza sanitaria non imponibili versati per te (es. Metasalute o Fondo Est). Il Punto 474/475 mostra il valore di eventuali fringe benefit o premi welfare esentasse ricevuti nell’anno.',
  },

  // ── Salvadanaio TFR, Vacanze e Permessi ──────────────────────────────────
  {
    id: 'tfr_mese_fondo',
    term: 'Liquidazione / Salvadanaio TFR o TFS',
    aliases: ['ACC.TFR MESE', 'TFR 12 AP', 'TFS Ex-INPDAP', 'Opera di Previdenza'],
    category: 'tfr_ferie',
    shortMeaning: 'Un salvadanaio dove metti da parte la liquidazione futura (~7% del lordo) o i versamenti statali INPS.',
    detail:
      'Nel settore privato cresce ogni mese nella ditta o nel Fondo Pensione (es. Cometa). Nella Pubblica Amministrazione e Scuola l’accantonamento resta presso INPS Gestione Dipendenti Pubblici (TFR / TFS Ex-INPDAP) oppure in Fondo Espero se aderisci alla previdenza complementare.',
    formula: 'Ogni mese maturi circa il 6,91% del tuo stipendio lordo',
  },
  {
    id: 'fondo_espero',
    term: 'Fondo Espero (Pensione Integrativa Scuola)',
    aliases: ['Previdenza complementare scuola', 'Fondo Scuola'],
    category: 'fisco',
    shortMeaning: 'Il fondo pensione ufficiale del personale della scuola statale con contributo extra dello Stato.',
    detail:
      'I docenti di ruolo possono destinare il TFR al Fondo Espero (o aderire tramite NoiPA): oltre al TFR, versando almeno l’1% volontario dallo stipendio, il Ministero aggiunge un altro +1% extra di contributo.',
  },
  {
    id: 'fondo_credito_noipa',
    term: 'Fondo Credito & Opera di Previdenza (Trattenute NoiPA)',
    aliases: ['Fondo Credito 0,35%', 'Ex-INPDAP', 'ENAM'],
    category: 'fisco',
    shortMeaning: 'Piccole trattenute previdenziali tipiche dei dipendenti pubblici statali.',
    detail:
      'Lo 0,35% per il Fondo Credito finanzia agevolazioni, mutui agevolati e borse di studio INPS ex-INPDAP per dipendenti pubblici; l’Opera di Previdenza alimenta invece la futura liquidazione statale (TFS/TFR).',
  },
  {
    id: 'ferie',
    term: 'Ferie (Giorni/Ore di Vacanza Pagata)',
    aliases: ['Ferie residue', 'A.prec.', 'Spett.', 'Godute', 'Saldo'],
    category: 'tfr_ferie',
    shortMeaning: 'I giorni di vacanza in cui resti a casa ma vieni pagato comunque come se lavorassi.',
    detail:
      'Nella tabellina in basso trovi 4 numeri semplicissimi: "Avanzate anno scorso" (A.prec.), "Maturate quest’anno" (Spett.), "Usate finora" (Godute) e "Rimaste da fare" (Saldo). Le ferie vanno usate per riposarti e non possono essere vendute finché lavori lì.',
    formula: 'Vacanze Rimaste = Avanzate Anno Scorso + Maturate Quest’Anno − Usate Finora',
  },
  {
    id: 'rol',
    term: 'Permessi Pagati (P.A.R. / ROL)',
    aliases: ['P.A.R.', 'ROL', 'Riduzione Orario di Lavoro', 'Permessi retribuiti'],
    category: 'tfr_ferie',
    shortMeaning: 'Ore libere pagate che puoi prendere anche per poche ore (es. visita o commissioni).',
    detail:
      'Nei contratti Metalmeccanici si chiamano "P.A.R.", in altri "ROL": funzionano come un borsellino di ore libere pagate. Se ti servono 2 ore per uscire prima o andare dal medico le prendi da qui; se dopo 2 anni avanzano, di solito te le pagano in busta.',
  },
  {
    id: 'ex_festivita',
    term: 'Ex-Festività (Permessi per Feste Eliminate)',
    aliases: ['EX-FEST.', 'Festività soppresse'],
    category: 'tfr_ferie',
    shortMeaning: 'Circa 32 ore di permesso extra all’anno al posto di 4 vecchie feste abolite.',
    detail:
      'Sono ore di permesso in più nate per sostituire alcune vecchie feste religiose o civili che oggi sono giorni lavorativi normali. Se non le usi durante l’anno, di solito te le pagano a fine anno.',
  },
  {
    id: 'banca_ore',
    term: 'Banca Ore (Salvadanaio delle Ore Extra)',
    aliases: ['Banca delle ore', 'Ore accantonate'],
    category: 'tfr_ferie',
    shortMeaning: 'Un salvadanaio dove metti le ore lavorate in più per trasformarle in riposo pagato.',
    detail:
      'Invece di farti pagare subito gli straordinari, puoi metterli da parte nella "Banca Ore" e usarli un altro giorno per uscire prima o stare a casa pagato.',
  },
];

const LINE_ITEM_EXPLAINER_RULES: Array<{ pattern: RegExp; explanation: string }> = [
  {
    pattern: /\bticket\s*past|\bbuon[oi]\s*past|\bmensa\b/,
    explanation:
      'Soldi caricati sulla tessera per pranzare o fare la spesa. NON vengono tolti dallo stipendio e fino a 8 € al giorno sono esenti da tasse!',
  },
  {
    pattern: /\bf\.?\s*metasalute|\bmetasalute\b|\bfondo\s*est\b|\bquas\b|\bcassa\s*sanit|\bassistenza\s*sanit/,
    explanation:
      'Assicurazione medica per visite ed esami: quando c’è scritto "C/AZ." paga tutto l’azienda e non ti toglie niente dallo stipendio.',
  },
  {
    pattern: /\bf\.?\s*a\.?\s*p\.?\b.*9[,.]19|\bcontribut[oi]\s*f\.?a\.?p|\bivs\b|\bfpld\b|\bcontribut[oi]\s*inps|\britenut[ae]\s*previd|\binps\s*dip/,
    explanation:
      'Soldi messi da parte per la tua futura pensione all’INPS (circa il 9,19% del tuo stipendio lordo).',
  },
  {
    pattern: /\bf\.?\s*a\.?\s*p\.?\b.*0[,.]30|\bfis\b|\bcigs\b/,
    explanation:
      'Piccolissimo contributo obbligatorio (0,30%) per il fondo che protegge i lavoratori se l’azienda attraversa periodi difficili.',
  },
  {
    pattern: /\bdet\.?\s*ne\s*5%|\brinnovi\s*ccnl\b/,
    explanation:
      'Piccola tassa super agevolata (solo il 5% invece delle tasse normali!) applicata sugli aumenti del rinnovo del tuo contratto.',
  },
  {
    pattern: /\bimposta\s*netta\b|\bcod\.?\s*1001\b|\birpef\b|\britenuta\s*fiscale\b/,
    explanation:
      'La tassa principale sullo stipendio pagata allo Stato (IRPEF), già ridotta grazie agli sconti per chi lavora.',
  },
  {
    pattern: /\bad\.?\s*le\s*comunal.*a\.?c\.?|\baddizional[ei]\s*comunal.*a\.?c\.?|\bacconto\s*comunal/,
    explanation:
      'Piccolo anticipo delle tasse per il tuo Comune di residenza (il 30% diviso in rate mensili).',
  },
  {
    pattern: /\baddiz\.?\s*comunal|\baddizional[ei]\s*comunal/,
    explanation:
      'Piccola rata mensile di tasse destinata al Comune dove vivi (per strade, scuole e servizi della tua città).',
  },
  {
    pattern: /\baddiz\.?\s*regional|\baddizional[ei]\s*regional/,
    explanation:
      'Piccola rata mensile di tasse destinata alla tua Regione (serve soprattutto per ospedali e trasporti regionali).',
  },
  {
    pattern: /\bimponibile\s*non\s*arrotond/,
    explanation:
      'Solo un numero di promemoria (totale esatto prima dell’arrotondamento): non aggiunge e non toglie soldi.',
  },
  {
    pattern: /\bult\.?\s*detrazione|\bulteriore\s*detrazione\b|\btrattamento\s*integrativo|\bex\s*bonus\s*renzi|\bl\.?\s*21\/2020/,
    explanation:
      'Sconto extra sulle tasse riconosciuto dallo Stato: serve ad abbassare le tasse che paghi e lasciarti più netto in tasca.',
  },
  {
    pattern: /\barr\.?\s*mese\s*preced/,
    explanation:
      'Pochi centesimi di arrotondamento recuperati dal mese scorso, così lo stipendio resta sempre preciso al centesimo.',
  },
  {
    pattern: /\barrotondament/,
    explanation:
      'Pochi centesimi aggiunti o tolti per avere uno stipendio netto bello tondo (es. senza gli spiccioli finali).',
  },
  {
    pattern: /\bfestivit[aà]\b.*t\.?f\.?r\.?|\bfestivit[aà]\b/,
    explanation:
      'Soldi in più pagati per una festa nazionale del mese (che vale anche per far crescere il tuo salvadanaio TFR).',
  },
  {
    pattern: /\bpaga\s*base\b|\bminimo\s*tabellare\b|\bminimo\s*contrattuale\b|\bminimo\b/,
    explanation: 'Stipendio base minimo deciso dal tuo contratto nazionale per il tuo livello.',
  },
  {
    pattern: /\bcontingenza\b/,
    explanation: 'Piccola parte fissa storica dello stipendio che ormai resta sempre uguale.',
  },
  {
    pattern: /\bsuperminimo\s*assorbibile\b/,
    explanation:
      'Extra concordato sopra il minimo: se sale il contratto nazionale, questo extra può ridursi lasciando invariato il totale.',
  },
  {
    pattern: /\bsuperminimo\s*non\s*assorbibile\b/,
    explanation:
      'Extra concordato sopra il minimo che resta tuo per sempre e si somma a ogni aumento futuro.',
  },
  {
    pattern: /\bsuperminimo\b|\bad\s*personam\b/,
    explanation: 'Soldi extra in più concordati personalmente con l’azienda oltre la paga base.',
  },
  {
    pattern: /\bscatt[oi]\b|\banzianit/,
    explanation: 'Premio automatico mensile perché lavori in azienda da diversi anni.',
  },
  {
    pattern: /\be\.?\s*d\.?\s*r\.?\b|\belemento\s*distinto/,
    explanation: 'Piccolo extra fisso mensile di 10,33 € previsto da un vecchio accordo nazionale.',
  },
  {
    pattern: /\bterzo\s*elemento\b/,
    explanation: 'Piccola aggiunta fissa prevista da accordi della tua zona o azienda.',
  },
  {
    pattern: /^stipendio\b|\bretribuz(?:ione)?\s*ordinari|\bore\s*ordinari|\bstipendio\s*mensile\b|\blavorat[oe]\b/,
    explanation: 'La tua paga normale per le giornate o ore lavorate in questo mese.',
  },
  {
    pattern: /\bstraordinari|\blavoro\s*supplementare\b|\bmaggioraz/,
    explanation: 'Ore lavorate in più (o di notte/festa) pagate di più rispetto alle ore normali.',
  },
  {
    pattern: /\btredicesim|\b13[\s°ª^]*(?:ma\s+|esim[ao]\s+)?mens|\b13(?:ma|esim[ao])\b|\bgratifica\s+natalizia\b/,
    explanation:
      'La "Tredicesima" (13ª mensilità / gratifica natalizia), maturata 1/12 per ogni mese lavorato nell’anno. A differenza dello stipendio normale non gode delle detrazioni da lavoro dipendente.',
  },
  {
    pattern: /\bquattordicesim|\b14[\s°ª^]*(?:ma\s+|esim[ao]\s+)?mens|\b14(?:ma|esim[ao])\b/,
    explanation: 'La "Quattordicesima", cioè lo stipendio extra estivo previsto dal contratto.',
  },
  {
    pattern: /\bex[\s\-]*festivit/,
    explanation: 'Ore di permesso extra pagate che sostituiscono vecchie feste del calendario.',
  },
  {
    pattern: /\bferie\b/,
    explanation: 'Giorni di vacanza pagata usati questo mese (o pagati in soldi se avanzati).',
  },
  {
    pattern: /\bp\.?\s*a\.?\s*r\.?\b|\br\.?\s*o\.?\s*l\.?\b|\briduzione\s*orario/,
    explanation: 'Ore di permesso pagato prese dal tuo borsellino ore libere (P.A.R. o ROL).',
  },
  {
    pattern: /\bmalattia\b/,
    explanation: 'Soldi pagati mentre eri malato a casa (tra INPS e azienda non perdi lo stipendio).',
  },
  {
    pattern: /\binfortun|\binail\b/,
    explanation: 'Stipendio pagato durante l’assenza per un infortunio sul lavoro.',
  },
  {
    pattern: /\bmaternit|\bpaternit|\bconged/,
    explanation: 'Soldi pagati mentre eri in permesso per famiglia o figli.',
  },
  {
    pattern: /\btrasfert|\bdiaria\b|\brimbors/,
    explanation: 'Soldi che l’azienda ti ridà indietro per spese di viaggio, pranzo o lavoro fuori sede.',
  },
  {
    pattern: /\bpremio\b|\buna\s*tantum\b|\bbonus\b|\bwelfare\b|\bfringe\b/,
    explanation: 'Un premio speciale o bonus in più guadagnato questo mese.',
  },
  {
    pattern: /\besoner[oi]\s*contribut|\bsgrav|\bdecontrib/,
    explanation: 'Sconto sui contributi INPS: tolgono meno soldi per la pensione e ti arrivano più soldi in banca!',
  },
  {
    pattern: /\bespero\b|\bperseo\s*sirio\b|\bcometa\b|\bfon\.?te\b|\bfonchim\b|\bfondo\s*pensione|\bprevidenza\s*compl/,
    explanation: 'Soldi versati nel fondo pensione (es. Fondo Espero per la scuola o Fondo Cometa) per costruire una seconda pensione.',
  },
  {
    pattern: /\br\.?\s*p\.?\s*d\.?\b|\bretrib(?:uzione)?\.?\s*prof(?:essionale)?\.?\s*docent/,
    explanation: 'Retribuzione Professionale Docenti: voce fissa mensile prevista dal CCNL Istruzione e Ricerca per i docenti della scuola.',
  },
  {
    pattern: /\bi\.?\s*i\.?\s*s\.?\b|\bindennit[aà]\s*integrativa\s*speciale\b/,
    explanation: 'Indennità Integrativa Speciale: componente fissa dello stipendio statale NoiPA.',
  },
  {
    pattern: /\bi\.?\s*v\.?\s*c\.?\b|\bvacanza\s*contrattuale\b/,
    explanation: 'Indennità di Vacanza Contrattuale: piccolo anticipo mensile sullo stipendio in attesa del rinnovo del contratto scuola.',
  },
  {
    pattern: /\bfondo\s*credito\b|\bcassa\s*unica\s*credito\b/,
    explanation: 'Piccolo contributo statale (0,35%) per accedere a mutui, prestiti agevolati e borse di studio INPS ex-INPDAP.',
  },
  {
    pattern: /\bopera\s*(?:di\s*)?previdenza\b|\bex[\s\-]*inpdap\b|\bex[\s\-]*enam\b|\bt\.?\s*f\.?\s*s\.?\b/,
    explanation: 'Quota previdenziale pubblica (ex-INPDAP / ENAM) che alimenta la tua pensione statale e la liquidazione TFS/TFR.',
  },
  {
    pattern: /\bf\.?\s*i\.?\s*s\.?\b|\bfondo\s*(?:d['’]?\s*)?istituto\b|\bore\s*eccedenti\b|\bfunzion[ei]\s*strumental|\besame\s*(?:di\s*)?stato\b|\bcompensi\s*accessori\b/,
    explanation: 'Compenso accessorio scuola (FIS, ore eccedenti, funzioni strumentali o esami) per attività aggiuntive oltre l’orario di cattedra.',
  },
  {
    pattern: /\bconguaglio\b/,
    explanation: 'Conto finale delle tasse di fine anno: pareggia se avevi pagato troppo o troppo poco.',
  },
  {
    pattern: /\bsindacal|\bquota\s*sind/,
    explanation: 'Piccola quota volontaria per iscriversi al sindacato.',
  },
  {
    pattern: /\btfr\b|\btrattamento\s*fine\s*rapporto/,
    explanation: 'Quota accantonata per il tuo salvadanaio TFR (la liquidazione che avrai in futuro).',
  },
  {
    pattern: /\bbanca\s*ore\b|\bore\s*accantonat/,
    explanation: 'Ore lavorate in più messe da parte nel salvadanaio Banca Ore per trasformarle in riposi pagati.',
  },
  {
    pattern: /\bcig[os]?\b|\bcassa\s*integraz/,
    explanation: 'Soldi pagati dallo Stato quando in azienda c’è una pausa o riduzione temporanea del lavoro.',
  },
  {
    pattern: /\bcuneo\b|\bl\.?\s*207\b|\bsomma\s+integrativa|\bindennit[aà]\s+art\.?\s*1\b/,
    explanation: 'Bonus o sconto extra dello Stato sulle tasse per lasciarti più soldi netti in tasca.',
  },
  {
    pattern: /\bcral\b|\bquota\s+assoc/,
    explanation: 'Piccola quota per il circolo ricreativo o convenzioni aziendali.',
  },
  {
    pattern: /\bcessione\b|\bprestito\b|\bquinto\b/,
    explanation: 'Rata mensile di un prestito trattenuta direttamente dalla busta paga.',
  },
  {
    pattern: /\b104\b|\bl\.?\s*104\b|\briposo\s*compens/,
    explanation: 'Ore di permesso o riposo pagato previste dalla legge per assistere te stesso o un familiare.',
  },
];

export function explainPayslipLineItem(
  description: string,
  options?: { isDeduction?: boolean; kind?: WorkPayslipLineKind }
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

  if (options?.kind === 'ticket') {
    return 'Buoni pasto extra per pranzare o fare la spesa: non entrano nel bonifico ma sono soldi veri senza tasse!';
  }
  if (options?.kind === 'informativa') {
    return 'Numero informativo o contributo pagato dall’azienda: NON toglie soldi dal tuo stipendio netto.';
  }

  return options?.isDeduction
    ? 'Soldi tolti dal lordo questo mese (per tasse, pensione o contributi del contratto).'
    : 'Soldi in più riconosciuti nella tua busta paga questo mese.';
}
