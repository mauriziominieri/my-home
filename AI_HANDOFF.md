# my-home — Istruzioni Tecniche & Documento di Contesto AI

> **Ultimo aggiornamento:** `02/12/2026` (`Collega a promemoria da Documenti + Riordino Solo Schede Espandibili`: aggiunto in `DocumentsView.tsx` / `DocumentsMobileView.tsx` il selettore ricercabile **Promemoria collegato** (`Collega a un promemoria` / `Cambia` / `Scollega`) nel modale/sheet di creazione e modifica, oltre all'azione rapida `Collega a promemoria` su card desktop e action sheet smartphone; esteso `buildSyncPlanFromDocument` in `src/utils/crossModuleSync.ts` con `explicitReminderLinkChange` per collegare, cambiare o scollegare in modo pulito `linkedReminderId` / `sourceDocId` / `quietanzaDocId` senza riassociazioni involontarie)
> **REGOLA OBBLIGATORIA PER OGNI AI (Claude, ChatGPT, Gemini, Codex, Cursor, Copilot, ecc.):**
> 1. **LEGGI QUESTO FILE PRIMA DI MODIFICARE QUALSIASI CODICE:** qui trovi architettura, regole Firestore, vincoli Vite/PWA/Render e mappa aggiornata di tutti i file, così eviti errori e regressioni.
> 2. **AGGIORNA SEMPRE QUESTO DOCUMENTO QUANDO OPPORTUNO:** ogni volta che aggiungi, rimuovi o modifichi in modo significativo funzionalità, flussi utente, componenti, collezioni/regole Firestore, endpoint `server.ts`, variabili d'ambiente o dipendenze, **aggiorna `AI_HANDOFF.md`** (data, sezione coinvolta e nuovi file/comportamenti) prima di concludere il lavoro, così le altre AI che interverranno dopo avranno sempre il contesto esatto e aggiornato.

---

## 1. Regole Fondamentali (LEGGERE PRIMA DI TOCCARE QUALSIASI FILE)

1. **PROTOCOLLO DI PASSAGGIO DI CONSEGNE TRA AI (`AI_HANDOFF.md` + `AGENTS.md`):**
   - `AI_HANDOFF.md` **non si aggiorna da solo**: va mantenuto aggiornato da chiunque (umano o AI) apporti modifiche rilevanti al progetto.
   - `src/components/InfoGuideView.tsx` importa `AI_HANDOFF.md?raw` per renderlo consultabile e scaricabile anche dentro l'app nella sezione **Info Utili**.
   - Se cambi schema dati, permessi condivisi, UI mobile, Service Worker o endpoint backend, aggiorna le sezioni corrispondenti qui sotto (e in `firebase-blueprint.json` / `firestore.rules` quando tocchi Firestore).

2. **ZERO CREDITI AI SU CONSUMI & BOLLETTE PDF STANDARD:**
   - **NON leggere mai** eventuali file binari o PDF in `public/assets/` (protetti in `.aiignore`).
   - Il parsing dei CSV/ZIP e-distribuzione (`src/utils/edistribuzioneCsv.ts`) e delle bollette PDF Edison / Octopus / Acegas Acqua / TARI (`src/utils/billImporter.ts`) è **100% locale e deterministico** nel browser (`pdfjs-dist`, `jszip`, regex), a **0 crediti AI**.
   - **Smart Import & Zero-AI Documenti Sensibili:** `DocumentsView.tsx` prova sempre prima `extractPdfTextFromBytes` + `parseBillText` in locale (`0` chiamate server/AI), e verifica `classifySensitiveDocumentLocally` / `isSensitiveDocumentCandidate` (`src/utils/vaultCrypto.ts`) per classificare **100% in locale nel browser** carte d'identità, passaporti, patenti, CUD/CU, cedolini/statini paga, ISEE, 730, giacenze medie, certificati ANPR ed estratti conto (mai inviati a Gemini `/api/documents/classify`). Invoca `POST /api/documents/classify` (`server.ts`, autenticato con Firebase ID Token Bearer) solo per documenti generici o scansioni non sensibili.
   - L'estrazione dettagli prodotto e manuali da link passa da `server.ts` (`/api/researches/inspect`, `/api/researches/fetch-document`, `/api/documents/inspect-link`, `/api/articles/search`, `/api/articles/manual`).

3. **PROGETTO FIREBASE UNIFICATO (`gen-lang-client-0721850501`):**
   - `src/firebase.ts` usa **un solo progetto Firebase principale** letto da `firebase-applet-config.json`:
     - `projectId`: `gen-lang-client-0721850501`
     - `firestoreDatabaseId`: `ai-studio-30a168e3-8158-474f-b9f2-f717d7220314`
     - Qui risiedono **Auth Google + Gmail OAuth (`connectGmailAccount()`) + tutti i dati Firestore + Vault PDF (con supporto opzionale backend S3/Backblaze B2)**.
   - `getLegacyMigrationFirebase()` in `src/firebase.ts` mantiene un'app lazy secondaria esclusivamente per la migrazione one-click dal vecchio database gestito (`spiritual-bearing-sq7xb`) via `src/utils/legacyMigration.ts`.
   - **VIETATO:** rimuovere `oAuthClientId` da `firebase-applet-config.json` o modificare `firestore.rules` senza aver verificato le autorizzazioni di deploy del progetto (`npx eslint firestore.rules`). In `src/firebase.ts` usa sempre i wrapper tracciati (`guardedSetDoc`, `guardedDeleteDoc`, `guardedWriteBatch`, `trackedGetDoc`, `trackedGetDocs`, `trackedOnSnapshot`).

4. **MODALITÀ TEST BROWSER & QUOTA FIRESTORE (`src/firebase.ts`, `SettingsView.tsx`):**
   - L'app supporta la **Modalità Test Browser (`firestoreWritesDisabled`)**: quando attiva, tutte le scritture/eliminazioni dati (prodotti, bollette, domotica, documenti, spesa, macchina, promemoria, Vinted, Vault) vengono simulate in locale con **0 scritture Firestore** e messe in coda (`localStorage`) con anteprima diff/dettagli e flush batch su conferma (`SimulatedOpsQueueList.tsx`).
   - È presente auto-flush automatico al reset giornaliero della quota Firestore (`00:00 PT / 09:00 IT`).
   - Le preferenze utente (`src/utils/appSettings.ts`, salvate in `users/{uid}/homeArticles/app_settings_state`) bypassano intenzionalmente il blocco Test Mode solo quando un valore cambia davvero (`1` scrittura Firestore, `0` letture).
   - Il tracker giornaliero in `src/firebase.ts` (`myhome_firestore_daily_usage_v1`, storico 30 giorni in `SettingsView.tsx` + `GET /api/firestore/quota` con eventuale `GCP_MONITORING_SERVICE_ACCOUNT`) registra scritture, eliminazioni, scritture impostazioni, letture reali (esclusa cache offline Firestore) e operazioni risparmiate in Modalità Test rispetto ai limiti gratuiti Spark (`20.000` scritture+eliminazioni/giorno, `50.000` letture/giorno).

5. **PWA, SERVICE WORKER, VITE 8 & BUILD RENDER:**
   - **Vite 8 + `vite-plugin-pwa`:** in `vite.config.ts` mantenere `devOptions.enabled: false`. In sviluppo con Vite 8 e HMR disabilitato (`DISABLE_HMR=true`, `K_SERVICE`, `APP_URL`), `registerDevSW()` lancerebbe `SendBeforeConnectError: send was called before connect`. In build di produzione (`npm run build`), `VitePWA` genera comunque il Service Worker completo con `workbox.importScripts: ['push-sw.js']`.
   - **Dipendenze di build su Render (`NODE_ENV=production`):** `vite`, `vite-plugin-pwa`, `@vitejs/plugin-react`, `@tailwindcss/vite`, `tailwindcss`, `tsx`, `web-push`, `@types/web-push` devono restare in `dependencies` (non in `devDependencies`) in `package.json`, altrimenti `vite build` su Render fallisce.
   - **Icone App / PWA (`public/`):** `icon.svg`, `apple-touch-icon.png` (180×180 opaca), `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png` (safe-zone) usano il logo volpe + iniziali `MM` su sfondo `#020617` (`public/assets/aistudio/` contiene il sorgente caricato).

6. **LINGUA, TEMA & VINCOLI UI / AMBIENTE:**
   - L'interfaccia è interamente in **italiano**, supporta **Dark Mode** (predefinita) e **Light Mode** + 5 palette accento dinamiche CSS (`sky`, `amber`, `emerald`, `teal`, `indigo` in `src/index.css` via variabili `--brand-*`), più densità compatta/normale e sidebar espandibile.
    - **UX Mobile iOS / Android, Safe Area Notch & Gerarchia Z-Index:** evitare selezione testo accidentale sulle card touch (`select-none` / `-webkit-touch-callout: none` preservando input/textarea), usare feedback aptico (`src/utils/haptics.ts`, Android `navigator.vibrate` + fallback iOS Taptic Engine tramite `<input type="checkbox" switch>`), modali bottom-sheet swipeable (`src/components/SwipeableSheet.tsx` con `.safe-sheet-backdrop` in `src/index.css` e adattamento `window.visualViewport` sopra la tastiera virtuale su smartphone) e rispettare sempre `env(safe-area-inset-top)` + `max-h-[min(...,100%)]` su `DocumentPreviewModal.tsx`, lightbox e modali fullscreen così i pulsanti superiori restino sempre cliccabili sotto il Notch/Dynamic Island iPhone. Il riordino trascinabile / long-press con persistenza locale (`useReorderableSections.ts` + `SectionDragOverlay.tsx`) va applicato **solo alle schede realmente richiudibili/espandibili** (`Documenti` desktop/mobile, le 4 sezioni raggruppate di `Bollette`, le stanze raggruppate di `Prodotti` e le 4 schede analisi di `Consumi`), evitando sempre di rendere spostabili banner, KPI, form o pannelli fissi nelle altre viste. Gerarchia `z-index` mobile: `z-[70]`/`z-[75]` dock inferiori (`GroceryMobileView`, `DocumentsMobileView`), `z-[80]` `SwipeableSheet` picker locali, `z-[85]`–`z-[90]` modali condivisi (`DocumentsView`, `ShareSheetModal`, `PdfItalianTrimModal`, `RecurringDocumentsSection`, `RemindersView`, `GroceryView`), `z-[92]` overlay riordino sezioni (`SectionDragOverlay`), `z-[95]` anteprima fullscreen e backdrop sidebar `App.tsx`, `z-[96]` pannello sidebar mobile `App.tsx`.
   - **NON usare** `window.alert`, `window.confirm` o `window.open` (usa modali React custom o link/ancore `<a target="_blank" rel="noreferrer">`, es. `openVaultFileInNewTab`).
   - **NON cancellare** funzionalità esistenti né sostituire dati reali con dati finti.

---

## 2. Identità Casa, Utenze & Stack Tecnico

- **Repository GitHub:** `mauriziominieri/my-home`
- **URL Produzione (GitHub Pages):** `https://mauriziominieri.github.io/my-home/`
- **Backend Render (`render.yaml`):** `my-home-backend` (`startCommand: npx tsx server.ts`, health check `/api/health`)
- **Proprietario principale:** `mauminieri@gmail.com` (`appMeta/owner` memorizza dinamicamente l'`ownerUid` su `gen-lang-client-0721850501`).
- **Partner autorizzati Spesa condivisa (`appMeta/spesaAccess` + `DEFAULT_SPESA_PARTNER_EMAILS`):** `dellangeloroberta@gmail.com`, più eventuali email aggiunte dinamicamente dall'owner nella UI Sync della Spesa.
- **POD Luce:** `IT001E11251419` (6,0 kW impegnati; tariffa di riferimento Octopus Fissa 24M `0,1595 €/kWh` o config personalizzata in `homeConfig`).
- **Impianto Clima:** Pompa di calore / centrale **Ariston NET** + termostati di zona **Rehau Nea Smart 2.0** (zone: `salone`, `roberta`, `bagno1`, `matrimoniale`, `bagno2`, `maurizio`) + **VMC**.
- **Accoppiamento Riquadro Oggi ↔ Banner Autopilot (`src/App.tsx`):** modificare, aggiungere, incollare o eliminare sessioni NeaSmart nella data di oggi (`todayIso`) aggiorna automaticamente e atomicamente anche `CLIMATE_AUTOPILOT_DOC_ID` (`climate_autopilot_state`), mantenendo allineati il banner *Impianto Acceso* e la copia automatica giornaliera.
- **Veicolo principale:** Fiat Panda targa **`EA218ES`**.
- **Supermercati confrontati nella Spesa:** `IN'S`, `MD`, `CONAD`.
- **Stack:** React 19, TypeScript, Vite 8 (`base: '/my-home/'` quando `GITHUB_PAGES=true`), Express (`server.ts`, porta `3000`), `@google/genai` (solo server-side), Recharts, Lucide Icons, Firebase v13, `pdfjs-dist`, `pdf-lib`, `jszip`, `web-push`, `vite-plugin-pwa`.

---

## 3. Spesa 2.0 Condivisa, Sync Real-Time & Notifiche Push (`GroceryView` + `spesaPush`)

1. **Modello Accesso Condiviso (`App.tsx`, `firestore.rules`):**
   - `spesaOwnerUid` punta sempre all'house owner (`activeUid || publicOwnerUid` per l'owner; `publicOwnerUid` per i partner autorizzati e i visitatori in sola lettura).
   - `canEditSpesa` abilita lettura e scrittura live su catalogo (`__spesa__`), lista attiva (`grocery_shopping_list_state`) e iscrizioni push (`spesa_push_subscriptions_state`) sia all'owner sia ai partner autorizzati (`isSpesaPartnerForUser()` in `firestore.rules`).
   - Anche senza login (`readOnly`), i dispositivi leggono il catalogo `__spesa__` e `grocery_shopping_list_state` in tempo reale dal listener pubblico `publicOwnerUid`.
2. **Sync Automatica Cross-Device (`GroceryView.tsx`, `carGroceryStore.ts`):**
   - Spunte "Da comprare", voci rapide (`quickItems`), statistiche acquisti (`purchaseCounts`, `lastBoughtAt`), modifiche/aggiunte catalogo e svuotamento lista aggiornano subito lo stato locale (`localStorage`) con latenza 0 e sincronizzano automaticamente verso Firestore in modalità debounced (accorpando tocchi consecutivi in `1` operazione DB, con flush immediato su `visibilitychange` / `pagehide` e banner Undo/alert remoto).
   - `grocery_shopping_list_state` salva anche `lastEvent` (`SpesaCloudEvent`: attore, `deviceId`, azione, riepilogo, timestamp) per mostrare alert in-app sugli altri dispositivi connessi e alimentare le notifiche push.
3. **Notifiche Web Push in Background (`public/push-sw.js`, `src/utils/spesaPush.ts`, `server.ts`):**
   - `public/push-sw.js` è importato nel Service Worker di `VitePWA` (`workbox.importScripts: ['push-sw.js']`) e gestisce gli eventi `push` e `notificationclick` aprendo direttamente `#spesa`.
   - Le iscrizioni Web Push dei dispositivi autorizzati sono salvate in `users/{spesaOwnerUid}/homeArticles/spesa_push_subscriptions_state` (`room: '__spesa_push__'`).
   - `server.ts` espone `GET /api/spesa/push/vapid-key` e `POST /api/spesa/push/notify` (verifica Firebase ID Token + invio tramite `web-push` escludendo il `deviceId` mittente + cleanup endpoint scaduti `404`/`410`). Su Render configurare `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `VAPID_SUBJECT` per mantenere stabili le chiavi tra riavvii.

---

## 4. Flusso Consumi, Bollette, Promemoria & Automazioni

1. **Google Apps Script 24/7 (`apps-script/sync_consumi_edistribuzione.js` + `apps-script/notifiche_promemoria_giornaliere.js`):**
   - `sync_consumi_edistribuzione.js` (`syncMyHomeGmail24x7`) controlla ogni 10 minuti la INBOX Gmail per le curve di carico kWh **e-distribuzione** (`notifichemailped@enel.com` / `e-distribuzione`, oggetto `"Dettaglio curve di carico"`), salva `energyReadings` su Firestore e sposta nel Cestino solo quelle email già importate.
   - `notifiche_promemoria_giornaliere.js` (`checkMyHomeRemindersDaily`) controlla 1 volta al giorno i promemoria (`__promemoria__`), le scadenze auto (`__macchina__`) e le attività giornaliere su Firestore inviando Email + WhatsApp.
2. **Sync Gmail Consumi & Bollette via GitHub Actions (`scripts/sync_gmail_consumi_e_bollette.py`, ogni 10 min via `.github/workflows/sync-gmail-consumi-bollette-tariffe.yml`):**
   - Oltre alle curve di carico e-distribuzione (cestinate dopo il salvataggio), scansiona la INBOX ogni 10 minuti per bollette **Luce** (Edison, Octopus, Enel, Plenitude, ENGIE), **Acqua** (AcegasApsAmga) e **TARI** in qualsiasi formato allegato (`.pdf`, `.zip`, `.csv`, `.xml` FatturaPA, `.txt`, `.html` o corpo email), **senza mai cestinare le email delle bollette**, archivia il PDF nel Vault e invia notifica immediata **Email + WhatsApp** per ogni nuova bolletta importata.
3. **Lettura nell'App React (`src/App.tsx`):**
   - Quando l'utente è autenticato (`user?.uid`), sottoscrive in tempo reale con `trackedOnSnapshot` tutte le subcollection sotto `users/{uid}/...` e `appMeta/octopusTariff`, salvando i dati in cache `localStorage` per consultazione offline/sloggata.
   - Supporta la migrazione one-click dal vecchio database (`spiritual-bearing-sq7xb`) via `src/utils/legacyMigration.ts`.
4. **Sync Gmail Istantaneo dal Browser (`src/utils/gmailSync.ts`):**
   - Pulsante **"Collega Gmail"** / **"Sincronizza Gmail"** visibile da loggati: scansiona la sola **INBOX** (mai Cestino/Spam) per estrarre bollette PDF **Edison/Octopus Luce**, **Acegas Acqua**, **TARI** e curve e-distribuzione, archiviando i PDF nel Vault Firestore e lasciando intatte in INBOX le email delle bollette.
5. **Monitoraggio Tariffe (`scripts/check_octopus_tariff.py`):**
   - Confronta i fornitori esterni con l'offerta Octopus Fissa 24M (attiva dal 2027, 0,1595 €/kWh + 6 €/mese), salva su `appMeta/octopusTariff` (letto in `BillsView.tsx`) e invia Email + WhatsApp se un fornitore batte l'offerta di almeno 5 €/anno.

---

## 5. Schema Firestore & Architettura `homeArticles` / `vaultFiles`

Tutte le subcollection principali sotto `users/{userId}/` e metadati globali:
- `appMeta/owner`, `appMeta/octopusTariff`, `appMeta/spesaAccess` (lista `partnerEmails` autorizzate alla Spesa condivisa)
- `energyReadings/{day_YYYYMMDD}` (`ownerId`, `date`, `f1Kwh`..`f3Kwh`, `totalKwh`, `peakKw`, `estimatedCostEur`, `source`, `notes?`, `createdAt`)
- `homeConfig/main`
- `climateLogs/{logId}` (`auto_YYYYMMDD` per Autopilot Clima, `log_YYYYMMDD_*` per inserimenti manuali) + `vmcDays/{vmc_YYYYMMDD}`
- `electricityBills/{billId}`, `waterBills/{billId}`, `tariBills/{billId}`, `gsePayments/{paymentId}`
- `homeArticles/{articleId}`: collezione condivisa usata tramite `room` di sistema speciali:
  - `__macchina__` -> Profilo Fiat Panda `EA218ES` (`car_profile_ea218es`), polizza (`car_policy_ea218es`) e storico interventi (`src/utils/carGroceryStore.ts`)
  - `__spesa__` -> Catalogo prodotti/prezzi/foto `IN'S` / `MD` / `CONAD` + stato lista condivisa `grocery_shopping_list_state` (`src/utils/carGroceryStore.ts`)
  - `__spesa_push__` -> Iscrizioni Web Push autorizzate per notifiche Spesa (`spesa_push_subscriptions_state`, protetto per owner + partner)
  - `__spesa_meta__` -> Room di supporto retrocompatibile per metadati spesa (`dbCleanup.ts`)
  - `__documenti__` -> Archivio documenti casa, configurazione portali periodici (`doc_recurring_config_state`, `src/utils/recurringDocuments.ts`), configurazione E2EE Zero-Knowledge (`doc_vault_e2ee_config`, salt + Master Key wrapped con Passphrase e Recovery Key + chiave pubblica ECDH P-256 `sealPublicKeyJwk` e chiave privata wrapped `sealWrappedPrivateKey` per Sealed-Box, mai la password o chiave privata in chiaro) + documenti collegati via `referenceCode` (`RES:...`, `AUTO:...`, `REC:cedolino:maurizio|roberta`) (`src/utils/documentVault.ts`, mascheramento `ENC:1` nei metadati sensibili).
  - `__promemoria__` -> Promemoria casa/scadenze e configurazione notifiche (`reminders_config_state`, `src/utils/remindersStore.ts`)
  - `__vinted__` -> Vendite e annunci Vinted (`src/utils/vintedStore.ts`)
  - `__clima_auto__` -> Stato attivo/spento e combinazione di Autopilot Clima (`climate_autopilot_state`, `src/utils/climateAutopilot.ts`)
  - `__app_settings__` -> Preferenze tema/accento/UI/Test Mode sincronizzate su cloud (`app_settings_state`, `src/utils/appSettings.ts`)
  - `__telemetria__` -> Telemetria browser/utilizzo Firestore sincronizzata (`src/utils/telemetrySync.ts`, `POST /api/firestore/telemetry`)
  - `__migrazione__` -> Marker completamento migrazione dal vecchio DB (`db_migration_gen_lang_done`)
- `productResearches/{researchId}` -> Prodotti e ricerche casa con varianti colore/taglia, foto e documenti collegati (`ResearchesView.tsx`)
- `vaultFiles/{fileKey}` e `vaultFileChunks/{fileKey}_chunk_{i}`:
  - Archiviazione binaria cross-device su Firestore in chunk Base64 (`<= 6 MB` per file, chunk da `600_000` caratteri) + cache locale IndexedDB (`myhome_vault_files_v1`, contenente solo ciphertext `MHE1`/`MHE2` per file cifrati) + supporto opzionale storage S3 / Backblaze B2 (`S3_*` in `server.ts` `/api/vault/*`). Per i file protetti E2EE (`encrypted: true`), i metadati cloud vengono mascherati come `documento-protetto.enc` / `application/octet-stream` e decifrati esclusivamente in RAM nel browser tramite Web Crypto AES-256-GCM; i nuovi caricamenti a Vault bloccato usano `MHE2` Sealed-Box (chiave pubblica ECDH P-256 + chiave effimera per file), mentre apertura/download/decifratura richiedono sempre lo sblocco della Master Key.

---

## 6. Mappa Completa File, Componenti & Backend

- **Entry & Configurazione:**
  - `src/App.tsx`: auth Google + Gmail, sottoscrizioni Firestore tracciate con cache locale, permessi condivisi Spesa (`spesaOwnerUid`, `canEditSpesa`), Web Push Spesa, migrazione legacy DB, accoppiamento bidirezionale NeaSmart oggi ↔ Autopilot Clima, coda Test Mode, navigazione 12 sezioni (`panoramica`, `consumi`, `domotica`, `bollette`, `ricerche`, `documenti`, `macchina`, `promemoria`, `vinted`, `spesa`, `info`, `impostazioni`).
  - `vite.config.ts`: plugin React, Tailwind v4, `VitePWA` (`devOptions.enabled: false`, `workbox.importScripts: ['push-sw.js']`, asset icone `public/`), `copy-unbundled-src-assets`.
  - `server.ts`: server Express porta `3000` (dev con `vite.middlewares`, prod serve `dist/`) + API:
    - `GET /api/health`
    - `POST /api/articles/search`, `POST /api/articles/manual`
    - `POST /api/researches/inspect`, `POST /api/researches/fetch-document`
    - `POST /api/documents/inspect-link`, `POST /api/documents/classify` (protetto con `verifyFirebaseIdToken`)
    - `POST /api/download-ticket` (protetto con `verifyFirebaseIdToken`, mai usato per file cifrati E2EE), `GET /api/download-ticket/:id` (eliminazione immediata su `res.on('finish')`)
    - `POST /api/firestore/telemetry`, `GET /api/firestore/quota`
    - `GET /api/vault/status`, `POST /api/vault/upload`, `GET /api/vault/file/:key`, `DELETE /api/vault/file/:key`, `POST /api/vault/delete-batch`
    - `POST /api/whatsapp/callmebot`
    - `GET /api/spesa/push/vapid-key`, `POST /api/spesa/push/notify`
- **Viste & Componenti (`src/components/`):**
  - `OverviewView.tsx` (`panoramica`): KPI annuali, grafico mensile, riepilogo FV/GSE e stato impianto in layout fisso.
  - `EnergyDatabaseView.tsx` (`consumi`): `ClimateAutopilotCard.tsx` fisso in alto + 4 schede analisi richiudibili e riordinabili (`myhome_energy_section_order_v1`: mappa/calendario annuale 12×31, classifica combinazioni NeaSmart, accensioni mensili, dettaglio giornaliero con copia/incolla e selezione multipla).
  - `DomoticsView.tsx` (`domotica`): impostazioni Ariston NET / Rehau Nea Smart 2.0, tariffa €/kWh, POD, storico clima e `ClimateAutopilotCard` in layout fisso.
  - `BillsView.tsx` (`bollette`): vista **Elenco / Griglia**, bollette Luce (+ contratto Octopus), Acqua, TARI, bonifici GSE, monitor tariffe mercato; azioni allegati complete (`Apri`, `Scarica`, `Condividi`, `Elimina`), import PDF locale (`BillImportModal.tsx`), `ShareSheetModal.tsx`; nella vista raggruppata `Tutte`, le 4 schede utenza (`Luce`, `Acqua`, `TARI`, `Bonifici GSE`) sono richiudibili/espandibili (`myhome_bills_collapsed_sections_v1`), includono il pulsante `"Solo"` / `"Solo questa sezione"` per isolare la singola utenza e restano riordinabili (`myhome_bills_grouped_order_v1`).
  - `ResearchesView.tsx` (`ricerche`, sezione **Prodotti**): gestione prodotti casa da URL (`inspect` + varianti colore/taglia con foto dedicate, stanze, prezzi online e pagati, documenti/manuali collegati, vista Elenco/Griglia); banner **Assicurazione Extra Family**, scheda aggiunta/aggiornamento rapido da link e contenitore catalogo restano fissi, mentre le stanze raggruppate sono schede richiudibili/espandibili (`myhome_researches_collapsed_rooms_v1`) con filtro `"Solo"` / `"Solo questa stanza"` e riordino (`myhome_researches_rooms_order_v1`).
  - `DocumentsView.tsx` + `DocumentsMobileView.tsx` (`documenti`): repository unificato di tutti i documenti dell'app (`DocumentPreviewModal.tsx`, `PdfItalianTrimModal.tsx`, `VaultLockModal.tsx`, `ShareSheetModal.tsx`), vista mobile dedicata minimal thumb-first (dock inferiore compatto a riga singola con ricerca + pulsante sezione attiva che apre il bottom-sheet completo di tutte le 6 sezioni/categorie/anni/prodotti + `+`, tutte le sezioni richiudibili/espandibili e riordinabili tramite pressione prolungata sull'intestazione con ordine salvato in `myhome_docs_mobile_section_order_v1` e `myhome_docs_desktop_section_order_v1`, header/ordinamento puliti, target touch `>= 44px`, metadati scadenza unboxed e card con long-press aptico + azioni `Auto` e `In Promemoria`); collegamento manuale diretto ai promemoria tramite selettore ricercabile **Promemoria collegato** (`Collega a un promemoria` / `Cambia` / `Scollega`) nella modale creazione/modifica, pulsante rapido campanella su righe/card desktop e voce `Collega a promemoria` / `Cambia / scollega promemoria` nell'action sheet smartphone (`explicitReminderLinkChange` in `crossModuleSync.ts` per evitare riassociazioni automatiche allo scollegamento); download su iPhone/iPad via `triggerFileDownload` (`navigator.share({ files })` sincrono con pre-warm su action sheet/edit sheet + prompt `IOS_PENDING_DOWNLOAD_EVENT` in `App.tsx` se il gesture token asincrono scade, e export ZIP via `triggerFileDownload`), condivisione WhatsApp/Email/ShareSheet centrata esclusivamente sul PDF/file originale senza testi riepilogo inutili (`ShareSheetModal.tsx`), nomi file sempre mostrati in forma leggibile tramite `resolveDocumentDisplayFileName` (mai `documento-protetto.enc` in UI), e modale/bottom-sheet **Modifica dettagli / file** mobile-first (`SwipeableSheet` con File Hero Card, switch `role="switch"` al posto delle vecchie checkbox, date `<input type="date">` native e `<textarea>` note); protezione Zero-Knowledge **E2EE AES-256-GCM** con **sblocco biometric-first Face ID / Touch ID** (`enrollVaultBiometrics`, `unlockVaultWithBiometrics`, `canPromptVaultBiometricsNow`, storage locale cifrato in `myhome_vault_biometrics_v1`, fallback immediato alla passphrase solo se biometria non configurata/annullata/fallita; bloccare il Vault azzera la chiave Master/AES in RAM mentre sbloccarlo verifica l'identità e ripristina temporaneamente la decifratura in RAM) più cifratura asimmetrica **Sealed-Box `MHE2`** (`sealPublicKeyJwk` + `canEncryptVaultFilesNow` + upgrade automatico silenzioso al primo sblocco per i Vault v1 via `upgradeActiveVaultConfigWithSealKey`) per cifrare e inserire nuovi cedolini/documenti sensibili anche a Vault bloccato senza chiedere lo sblocco; import automatico/link con bypass AI locale per file sensibili + classificazione AI per altri file, estrazione strutturata `carData` con `parseCarDocumentText`, sync verso `Macchina` e `Promemoria` (escludendo i certificati anagrafici ANPR e i documenti privi di scadenza reale), e sezione **Periodici** (`RecurringDocumentsSection.tsx`, con layout mobile piatto `embeddedInSection` privo di bordi concentrici su smartphone) per ISEE, giacenze medie Poste/banche, cedolini, CU/CUD, 730 e certificati ANPR (`defaultExpiryPolicy: 'none'`). Per i **Cedolini / Buste Paga** (`parsePayslipDocumentText`, `detectPayslipHolderFromText`, `getCedolinoHolder`, `isCedolinoDocument`, `resolveCedolinoHolderConfigs`, `extractMonthAndYearFromDoc` in `src/utils/recurringDocuments.ts`), ogni PDF caricato (da `Periodici → Cedolini` con tasto per persona, `+ Nuovo Documento` con selettore `Intestatario` o `Importa smart`) riconosce in locale a 0-AI sia il periodo di competenza sia l'intestatario (**Maurizio** `MNRMRZ` vs **Roberta** `DLLRRT`, mascherando eventuali menzioni di coniuge/familiari a carico), intitola automaticamente (`Cedolino Febbraio 2026 · Maurizio`), applica come fallback l'azienda configurata per la singola persona (`cedolino_maurizio` / `cedolino_roberta`), salva con `REC:cedolino:maurizio` / `REC:cedolino:roberta` e posiziona i cedolini separati per persona (**Maurizio** | **Roberta**) divisi per **Anno** ed ordinati dal **più recente al meno recente** all'interno di ciascun anno (supportando anche date numeriche e Tredicesima/Quattordicesima con titolo prioritario sul nome file), con righe mobile compatte prive di troncature, filtro per intestatario, configurazione **Personalizza** indipendente per persona (azienda/ente, bottone + URL portale principale, secondo bottone/URL e guida *Dove cliccare* dedicati) e cifratura E2EE obbligatoria senza scadenza, riduzione "Solo IT" o collegamento ai prodotti.
  - `CarView.tsx` (`macchina`): scheda Fiat Panda `EA218ES` con vista interattiva `Panda3DViewer.tsx` (`three`, vernice **Giallo Ginestra** `#f0be18`, pannello controlli chiuso di default con soli pulsanti selezione componenti/apertura/luci/vista, targhe `EA 218 ES` ad alta leggibilità, vano motore ribassato senza compenetrazioni nel cofano e anelli 3D sulle parti cliccabili), parser polizza ConTe.it + Carta di Circolazione EU + Certificato di Revisione + Bollo (`src/utils/carInsuranceParser.ts` + fallback Gemini Vision `/api/documents/classify` autenticato su foto o PDF scansionati), garanzie attive con card toggle custom, scadenze e manutenzioni collegate bidirezionalmente a `Promemoria` (inclusi km residui) e `Documenti` in layout fisso.
  - `RemindersView.tsx` + `RemindersMobileView.tsx` + `ReminderAttachmentsPanel.tsx` (`promemoria`): scadenze/ricorrenze casa con vista mobile dedicata (senza bottom-bar a 4 filtri perché sostituita dal menu `Filtra promemoria`, senza banner giallo riepilogo giornaliero e senza riordino sezioni su desktop/mobile), bottom-sheet swipeable iOS, pannello mobile **Quando avvisare** a griglia bilanciata, etichetta `"Nessun avviso"` al posto di `"Solo barra vita"`, modale contestuale al modello/categoria (con campo **Targa auto** `vehiclePlate` editabile e precompilato da `carProfile.plate` della pagina Macchina su tutti i modelli/promemoria auto, preset `Batteria auto` con capacità automatica al `100%` e note vuote), **conferme `SwipeableSheet` dedicate (`pendingConfirmAction`)** prima di ogni azione critica (`rinnova`/`sostituisco`, `completa`/`ferma ripetizione`/`riapri`, `fatto oggi`, `rimanda +1h`, `scollega quietanza`/`documento`), **card promemoria e allegati ridisegnate (`ReminderAttachmentsPanel.tsx` + `PendingAttachmentCard`)** in tutte le viste (elenco compatto, griglia desktop, card smartphone e modale modifica: toggle richiudibile `Allegati (N)` invariato nello stile, `Allega file`/`Allega quietanza`, `+ Link` / `Link (N)`, schede allegato con tile icona `40×40`/`44×44`, metadati inline `·`-separati, pulsanti primari `Apri`/`Scarica` separati da quelli secondari `Sostituisci`/`Scollega`/`Elimina`, e nomi file reali via `resolveDocumentDisplayFileName`), **link URL personalizzati (`links?: ReminderLink[]` su `HomeReminderRecord`)** salvati nel JSON `manualExtractText` via `remindersStore.ts` (`normalizeReminderLinkUrl`, `sanitizeReminderLinks`, `formatReminderLinkDisplay` con validazione `http:`/`https:`), gestibili dal form creazione/modifica, dalle card e dallo sheet rapido `+ Link`; preservazione completa dei legami `sourceDocId`/`sourceCarDeadlineKey`/`sourceCarLogId`/`quietanzaDocId`/`paidPriceEur`/`bankName`/`vehiclePlate` in `remindersStore.ts` (`articleToReminder`, `REMINDER_PRESETS` con 30 modelli in 9 gruppi auto/casa/acquisti + `Restituzione Amazon (2 anni)`, `REMINDER_PRESET_GROUPS`, `getAvailableReminderPresets`, `getFeaturedReminderPresets`, `getReminderRenewButtonMeta`, `getLinkedDocumentsForReminder`, `isCarInsuranceReminder`) e sincronizzazione bidirezionale in tempo reale con `Macchina` e `Documenti`, inclusa pulizia automatica su eliminazione in `App.tsx`.
  - `VintedView.tsx` (`vinted`): gestione vendite e annunci Vinted in layout fisso.
  - `GroceryView.tsx` + `GroceryMobileView.tsx` (`spesa`): Spesa 2.0 con confronto `IN'S` / `MD` / `CONAD`, smart search (`grocerySmartSearch.ts`), icone SVG custom (`GroceryProductArt.tsx`), foto prodotti (`GroceryPhotoLightbox.tsx`, `groceryPhoto.ts`), sync real-time multi-dispositivo, attori/partner autorizzati e Web Push in layout fisso.
  - `SettingsView.tsx` (`impostazioni`): Modalità Test Browser (`SimulatedOpsQueueList.tsx`), Quota Giornaliera Firestore & Storico 30 giorni, telemetria, pulizia DB (`dbCleanup.ts`), tema Dark/Light, 5 colori accento, densità, sidebar, pagina iniziale, Gmail e backup JSON in layout fisso.
  - `InfoGuideView.tsx` (`info`): guide pratiche Nea Smart 2.0, Ariston NET, VMC, e-distribuzione e visualizzazione/download di `AI_HANDOFF.md` con fisarmoniche interne per singole schede guida.
  - Componenti trasversali: `SwipeableSheet.tsx`, `SectionDragOverlay.tsx`, `PWAInstallPrompt.tsx`, `AccessUnlockBanner.tsx`, `AddReadingModal.tsx`, `ErrorBoundary.tsx`, `SortableHeader.tsx`, `VaultCloudNotice.tsx`, `VaultLockModal.tsx`.
- **Hooks & Utilities (`src/hooks/`, `src/utils/`):**
  - `src/hooks/usePWAInstall.ts`, `src/hooks/useVaultCryptoState.ts`, `src/hooks/useReorderableSections.ts`
  - `src/utils/apiBase.ts`, `appSettings.ts`, `billImporter.ts`, `billNaming.ts`, `carGroceryStore.ts`, `carInsuranceParser.ts`, `clientCatalogInspect.ts`, `climateAutopilot.ts`, `climateTime.ts`, `crossModuleSync.ts`, `dbCleanup.ts`, `documentVault.ts`, `edistribuzioneCsv.ts`, `gmailSync.ts`, `groceryPhoto.ts`, `grocerySmartSearch.ts`, `haptics.ts`, `legacyMigration.ts`, `pdfItalianExtractor.ts`, `recurringDocuments.ts`, `remindersStore.ts`, `researchDiff.ts`, `researchHelpers.ts`, `spesaPush.ts`, `telemetrySync.ts`, `vaultCrypto.ts`, `vintedStore.ts`, `waterBillRepair.ts`.
- **Script, Push SW & Workflow:**
  - `public/push-sw.js` + icone PWA `public/icon.svg`, `public/apple-touch-icon.png`, `public/pwa-192x192.png`, `public/pwa-512x512.png`, `public/pwa-maskable-512x512.png`.
  - `render.yaml` & `.env.example` (env: `GEMINI_API_KEY`, `APP_URL`, `GCP_MONITORING_SERVICE_ACCOUNT`, `S3_*`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`).
  - `apps-script/`: `sync_consumi_edistribuzione.js`, `notifiche_promemoria_giornaliere.js`, `.clasp.json`, `.claspignore`, `README.md`.
  - `scripts/`: `sync_gmail_consumi_e_bollette.py`, `check_octopus_tariff.py`.
  - `.github/workflows/`: `deploy-pages.yml`, `deploy-render.yml`, `deploy-apps-script.yml`, `deploy-firestore-rules.yml`, `sync-gmail-consumi-bollette-tariffe.yml`.

---

## 7. Comandi di Verifica & Sviluppo

```bash
npm run dev                  # Avvia server Express + Vite su http://0.0.0.0:3000
npm run lint                 # Controllo TypeScript completo (tsc --noEmit)
npm run build                # Build produzione Vite in dist/ (verifica anche VitePWA + push-sw.js)
GITHUB_PAGES=true npm run build  # Build per GitHub Pages con base /my-home/
npx eslint firestore.rules   # Verifica sintassi e sicurezza di firestore.rules
```
