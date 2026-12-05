# Google Apps Script (`apps-script/`) — Cosa contiene e continuità 24/7

Questa cartella contiene gli script di **Google Apps Script** deployati automaticamente su `script.google.com` (`1Xv8LKzCxqu2n05njAGj9iMZLEETUD-uyUkaSkzThum6FmOStyTFiq5kh`) tramite GitHub Actions (`.github/workflows/deploy-apps-script.yml`) usando `@google/clasp`.

## Architettura sempre attiva (doppio motore senza duplicati)

1. **`sync_consumi_edistribuzione.js` — Consumi giornalieri kWh (`Dettaglio curve di carico`)**
   - Funzione principale: `syncMyHomeGmail24x7()` (ogni **30 minuti** per proteggere la quota giornaliera).
   - Legge dalla INBOX di Gmail le email **Dettaglio curve di carico** inviate da `notifichemailped@enel.com` / `e-distribuzione.it` / `e-distribuzione.com` (allegati `.csv` o `.zip`), salva su Firestore (`energyReadings`) e **sposta nel Cestino solo quelle email già elaborate**.
   - Auto-ripara automaticamente eventuali trigger mancanti o obsoleti (incluso il trigger giornaliero dei promemoria).

2. **`notifiche_promemoria_giornaliere.js` — Promemoria scadenze & manutenzione auto**
   - Funzione principale: `checkMyHomeRemindersDaily()` (trigger giornaliero alle **~08:30 Europe/Rome**).
   - Legge in tempo reale da Firestore i promemoria (`__promemoria__`), i km e la batteria dell'auto (`__macchina__`) e invia avvisi via **Email** e **WhatsApp (CallMeBot)**.
   - Registra `lastDailyReminderRunDate` su `rem_notify_config`: se Google Apps Script dovesse bloccarsi o saltare la mattina, **GitHub Actions (`scripts/check_reminders_daily.py`)** interviene automaticamente dopo le **08:45** usando i Secrets permanenti (`FIREBASE_SERVICE_ACCOUNT`, `GMAIL_APP_PASSWORD`, `CALLMEBOT_*`), garantendo **zero interruzioni e zero invii duplicati**.

## Setup una tantum su `script.google.com`

1. **Abilita Google Apps Script API** su <https://script.google.com/home/usersettings>.
2. **Secret GitHub per il deploy automatico:** salva il contenuto di `~/.clasprc.json` nel secret `CLASPRC_JSON`.
3. **Proprietà script su `script.google.com` → Impostazioni progetto → Proprietà script:**
   - `FIREBASE_SERVICE_ACCOUNT` *(consigliato)*: incolla lo stesso JSON del secret GitHub per usare JWT permanente verso Firestore (senza mai dipendere dal refresh OAuth utente o dal link GCP).
   - `CALLMEBOT_PHONE`: numero con prefisso (es. `393XXXXXXXXX`)
   - `CALLMEBOT_API_KEY`: apikey CallMeBot
   - `REMINDERS_EMAIL_TO` *(opzionale se già salvata in app)*: la tua email
4. **Avvio 1-click:** seleziona **`attivaTuttoAutomatico`** su `script.google.com` ed esegui una volta (accetta i permessi). Da quel momento i due trigger si auto-verificano e GitHub Actions copre qualsiasi eventuale pausa di Apps Script.
