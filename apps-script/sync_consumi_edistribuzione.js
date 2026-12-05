/**
 * my-home — Lettura automatica CONSUMI GIORNALIERI kWh da Gmail (Google Apps Script 24/7)
 * File: apps-script/sync_consumi_edistribuzione.js
 *
 * COSA FA QUESTO SCRIPT:
 * - Controlla la sola INBOX di Gmail ogni 30 minuti (SYNC_INTERVAL_MINUTES = 30), 24/7 a PC spento.
 * - Verifica ad ogni esecuzione che entrambi i trigger del progetto (`syncMyHomeGmail24x7` e
 *   `checkMyHomeRemindersDaily`) siano attivi e coerenti, rigenerandoli automaticamente se mancanti.
 * - Legge ESCLUSIVAMENTE le email dei consumi elettrici giornalieri di e-distribuzione:
 *     • Oggetto: "Dettaglio curve di carico"
 *     • Mittenti: notifichemailped@enel.com, e-distribuzione.it, e-distribuzione.com
 *     • Allegati: file .csv o .zip con i quarti d'ora/ore (calcola F1, F2, F3, totale kWh e picco kW)
 * - Salva i nuovi consumi giornalieri su Firebase Firestore (collection `energyReadings`).
 * - Sposta nel Cestino SOLO le email "Dettaglio curve di carico" già importate con successo.
 *
 * CONTINUITÀ GARANTITA 24/7 (DOPPIO MOTORE):
 * - Promemoria scadenze casa & auto: `notifiche_promemoria_giornaliere.js` (~08:30 Europe/Rome) +
 *   failover automatico su GitHub Actions (`scripts/check_reminders_daily.py`) con lock anti-duplicato.
 * - Bollette Luce / Acqua / TARI + kWh backup + tariffe: `scripts/sync_gmail_consumi_e_bollette.py`
 *   e `scripts/check_octopus_tariff.py` su GitHub Actions ogni 30 minuti.
 *
 * Come attivarlo una sola volta su https://script.google.com :
 * 1. Collega il progetto GCP numero 902318210670 (Impostazioni progetto -> Cambia progetto)
 *    e/o imposta la proprietà script permanente `FIREBASE_SERVICE_ACCOUNT`.
 * 2. Verifica che `appsscript.json` includa Gmail, Datastore, ScriptApp, ExternalRequest e SendMail.
 * 3. Seleziona `attivaTuttoAutomatico` (o `attivaControlloAutomatico`) e clicca Esegui.
 */

const FIREBASE_PROJECT_ID = 'gen-lang-client-0721850501';
const FIRESTORE_DATABASE_ID = 'ai-studio-30a168e3-8158-474f-b9f2-f717d7220314';
const GCP_PROJECT_NUMBER = '902318210670';
const SYNC_INTERVAL_MINUTES = 30; // Valori supportati da Apps Script: 5, 10, 15, 30, 60 (30 min protegge la quota giornaliera)
const DEFAULT_TARIFF_EUR_PER_KWH = 0.1595;
const HANDLER_FN_NAME = 'syncMyHomeGmail24x7';
const REMINDER_HANDLER_FN_NAME = 'checkMyHomeRemindersDaily';
const TRIGGERS_LAYOUT_VERSION = 2;
const TRIGGERS_HEALTH_PROP_KEY = 'TRIGGERS_HEALTH_STATE_V2';
const CACHE_OWNER_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_TARIFF_TTL_MS = 6 * 60 * 60 * 1000;
const CACHE_LATEST_DATE_TTL_MS = 12 * 60 * 60 * 1000;

const FIRESTORE_DOCS_BASE =
  'https://firestore.googleapis.com/v1/projects/' +
  FIREBASE_PROJECT_ID +
  '/databases/' +
  FIRESTORE_DATABASE_ID +
  '/documents';

/**
 * Ripristina e mantiene sempre attivi e non duplicati i trigger del progetto:
 * - syncMyHomeGmail24x7 (ogni 30 minuti)
 * - checkMyHomeRemindersDaily (ogni giorno alle ~08:30 Europe/Rome)
 */
function ensureAllMyHomeTriggersHealthy_(forceRebuild) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) {
    return;
  }
  try {
    var props = PropertiesService.getScriptProperties();
    var triggers = ScriptApp.getProjectTriggers();
    var gmailTriggers = [];
    var reminderTriggers = [];

    for (var i = 0; i < triggers.length; i++) {
      var fnName = triggers[i].getHandlerFunction();
      if (fnName === HANDLER_FN_NAME) {
        gmailTriggers.push(triggers[i]);
      } else if (fnName === REMINDER_HANDLER_FN_NAME) {
        reminderTriggers.push(triggers[i]);
      }
    }

    var savedState = null;
    try {
      var rawState = props.getProperty(TRIGGERS_HEALTH_PROP_KEY);
      if (rawState) savedState = JSON.parse(rawState);
    } catch (e) {
      savedState = null;
    }

    var needsGmailRebuild =
      Boolean(forceRebuild) ||
      gmailTriggers.length !== 1 ||
      !savedState ||
      savedState.version !== TRIGGERS_LAYOUT_VERSION ||
      savedState.intervalMin !== SYNC_INTERVAL_MINUTES;

    var needsReminderRebuild =
      Boolean(forceRebuild) || reminderTriggers.length !== 1;

    if (needsGmailRebuild) {
      for (var g = 0; g < gmailTriggers.length; g++) {
        ScriptApp.deleteTrigger(gmailTriggers[g]);
      }
      var gmailBuilder = ScriptApp.newTrigger(HANDLER_FN_NAME).timeBased();
      if (SYNC_INTERVAL_MINUTES === 60) {
        gmailBuilder.everyHours(1).create();
      } else {
        var allowed = [5, 10, 15, 30];
        var mins = allowed.indexOf(SYNC_INTERVAL_MINUTES) !== -1 ? SYNC_INTERVAL_MINUTES : 30;
        gmailBuilder.everyMinutes(mins).create();
      }
      Logger.log(
        'Trigger Gmail sync (ri)creato: ' +
          HANDLER_FN_NAME +
          ' ogni ' +
          SYNC_INTERVAL_MINUTES +
          ' minuti.'
      );
    }

    if (needsReminderRebuild) {
      for (var r = 0; r < reminderTriggers.length; r++) {
        ScriptApp.deleteTrigger(reminderTriggers[r]);
      }
      var remBuilder = ScriptApp.newTrigger(REMINDER_HANDLER_FN_NAME)
        .timeBased()
        .everyDays(1)
        .atHour(8)
        .nearMinute(30);
      if (typeof remBuilder.inTimezone === 'function') {
        remBuilder.inTimezone('Europe/Rome');
      }
      remBuilder.create();
      Logger.log(
        'Trigger giornaliero promemoria (ri)creato: ' +
          REMINDER_HANDLER_FN_NAME +
          ' (~08:30 Europe/Rome).'
      );
    }

    if (needsGmailRebuild || needsReminderRebuild || !savedState) {
      props.setProperty(
        TRIGGERS_HEALTH_PROP_KEY,
        JSON.stringify({
          version: TRIGGERS_LAYOUT_VERSION,
          intervalMin: SYNC_INTERVAL_MINUTES,
          lastRepairedAt: Date.now()
        })
      );
    }
  } finally {
    lock.releaseLock();
  }
}

/**
 * Esegui QUESTA funzione una sola volta per installare e verificare il controllo automatico 24/7.
 */
function attivaControlloAutomatico() {
  ensureAllMyHomeTriggersHealthy_(true);
  Logger.log(
    'Trigger 24/7 attivati: ' +
      HANDLER_FN_NAME +
      ' (ogni ' +
      SYNC_INTERVAL_MINUTES +
      ' min) + ' +
      REMINDER_HANDLER_FN_NAME +
      ' (08:30 Europe/Rome).'
  );
  syncMyHomeGmail24x7();
}

/**
 * Disattiva il controllo automatico su Google Apps Script.
 */
function disattivaControlloAutomatico() {
  var triggers = ScriptApp.getProjectTriggers();
  var removed = 0;
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === HANDLER_FN_NAME) {
      ScriptApp.deleteTrigger(triggers[i]);
      removed++;
    }
  }
  Logger.log('Rimossi ' + removed + ' trigger automatici Gmail.');
}

/**
 * Funzione principale eseguita automaticamente ogni 30 minuti da Google.
 * Controlla PRIMA i trigger attivi (auto-riparazione), poi Gmail INBOX.
 */
function syncMyHomeGmail24x7() {
  try {
    ensureAllMyHomeTriggersHealthy_(false);
  } catch (triggerErr) {
    Logger.log('Nota verifica salute trigger: ' + triggerErr);
  }

  var runLock = LockService.getScriptLock();
  if (!runLock.tryLock(15000)) {
    Logger.log('Altra esecuzione syncMyHomeGmail24x7 già in corso: salto questo giro.');
    return;
  }

  try {
    // 1) Scansiona SOLO la INBOX (mai Cestino/Spam) prima di qualunque chiamata Firestore
    var query =
      'in:inbox -in:trash -in:spam (from:notifichemailped@enel.com OR from:e-distribuzione.it OR from:e-distribuzione.com OR subject:"Dettaglio curve di carico")';
    var threads = GmailApp.search(query, 0, 20);
    if (!threads || threads.length === 0) {
      Logger.log('INBOX controllata: nessuna nuova email e-distribuzione (0 letture Firestore).');
      return;
    }

    // 2) Estrai i CSV/ZIP prima di interrogare Firestore
    var parsedEntries = [];
    var messagesToTrash = [];

    for (var t = 0; t < threads.length; t++) {
      var msgs = threads[t].getMessages();
      for (var m = 0; m < msgs.length; m++) {
        var msg = msgs[m];
        if (!msg.isInInbox() || msg.isInTrash()) continue;

        var attachments = msg.getAttachments({ includeInlineImages: false, includeAttachments: true });
        if (!attachments || attachments.length === 0) continue;

        var msgReadings = [];
        for (var a = 0; a < attachments.length; a++) {
          var att = attachments[a];
          var name = (att.getName() || '').toLowerCase();
          try {
            if (name.endsWith('.csv')) {
              var csvText = att.getDataAsString('UTF-8');
              msgReadings = msgReadings.concat(parseEDistribuzioneCsv_(csvText));
            } else if (name.endsWith('.zip')) {
              var unzipped = Utilities.unzip(att.copyBlob());
              for (var z = 0; z < unzipped.length; z++) {
                var entryName = (unzipped[z].getName() || '').toLowerCase();
                if (entryName.endsWith('.csv')) {
                  msgReadings = msgReadings.concat(
                    parseEDistribuzioneCsv_(unzipped[z].getDataAsString('UTF-8'))
                  );
                }
              }
            }
          } catch (err) {
            Logger.log('Allegato ignorato (' + name + '): ' + err);
          }
        }

        if (msgReadings.length > 0) {
          parsedEntries = parsedEntries.concat(msgReadings);
          messagesToTrash.push(msg);
        }
      }
    }

    if (parsedEntries.length === 0) {
      Logger.log('Email trovate ma nessun allegato CSV valido (0 letture Firestore).');
      return;
    }

    // 3) Solo ora che ci sono letture valide da importare interroghiamo/scriviamo Firestore (usando cache locale ScriptProperties)
    var token = getFirestoreAccessToken_();
    var ownerUid = resolveOwnerUid_(token);
    var tariff = resolveTariff_(token, ownerUid);
    var latestDbDate = resolveLatestReadingDate_(token, ownerUid);

    var readingsByDate = {};
    var skippedExisting = 0;
    for (var r = 0; r < parsedEntries.length; r++) {
      var item = parsedEntries[r];
      if (latestDbDate && item.date <= latestDbDate) {
        skippedExisting++;
        continue;
      }
      readingsByDate[item.date] = item;
    }

    var dates = Object.keys(readingsByDate).sort();
    if (dates.length > 0) {
      var docs = [];
      for (var i = 0; i < dates.length; i++) {
        docs.push(readingsByDate[dates[i]]);
      }
      writeReadingsBatch_(token, ownerUid, tariff, docs);
      cachePropertyValue_('CACHED_LATEST_READING_DATE_V1', dates[dates.length - 1]);
      Logger.log('Salvate ' + docs.length + ' nuove giornate su Firestore.');
    } else if (skippedExisting > 0) {
      Logger.log(
        'Nessun nuovo consumo dopo il ' +
          latestDbDate +
          ' (ignorate ' +
          skippedExisting +
          ' righe già presenti).'
      );
    }

    // Sposta nel Cestino solo le email CSV/ZIP e-distribuzione già elaborate (le bollette restano sempre in INBOX)
    for (var k = 0; k < messagesToTrash.length; k++) {
      messagesToTrash[k].moveToTrash();
    }
  } finally {
    runLock.releaseLock();
  }
}

function getFirestoreAccessToken_() {
  var props = PropertiesService.getScriptProperties();
  var saRaw = props.getProperty('FIREBASE_SERVICE_ACCOUNT');
  if (saRaw && saRaw.trim()) {
    try {
      var cached = CacheService.getScriptCache().get('FS_SA_ACCESS_TOKEN_V1');
      if (cached) return cached;
    } catch (e) {}
    var fresh = getServiceAccountAccessToken_(JSON.parse(saRaw));
    try {
      CacheService.getScriptCache().put('FS_SA_ACCESS_TOKEN_V1', fresh, 2700);
    } catch (e) {}
    return fresh;
  }
  return ScriptApp.getOAuthToken();
}

function getServiceAccountAccessToken_(sa) {
  var now = Math.floor(Date.now() / 1000);
  var header = Utilities.base64EncodeWebSafe(
    JSON.stringify({ alg: 'RS256', typ: 'JWT' })
  ).replace(/=+$/, '');
  var claim = Utilities.base64EncodeWebSafe(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/datastore',
      aud: 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    })
  ).replace(/=+$/, '');
  var sigBytes = Utilities.computeRsaSha256Signature(header + '.' + claim, sa.private_key);
  var sig = Utilities.base64EncodeWebSafe(sigBytes).replace(/=+$/, '');
  var jwt = header + '.' + claim + '.' + sig;

  var res = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', {
    method: 'post',
    payload: {
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    },
    muteHttpExceptions: true,
  });
  var json = JSON.parse(res.getContentText() || '{}');
  if (!json.access_token) {
    throw new Error('Errore token Service Account: ' + res.getContentText());
  }
  return json.access_token;
}

function firestoreRequest_(method, url, token, payload) {
  var opts = {
    method: method,
    headers: {
      Authorization: 'Bearer ' + token,
    },
    muteHttpExceptions: true,
  };
  if (payload !== undefined && payload !== null) {
    opts.contentType = 'application/json';
    opts.payload = JSON.stringify(payload);
  }
  var res = UrlFetchApp.fetch(url, opts);
  var code = res.getResponseCode();
  var body = res.getContentText();
  if (code >= 200 && code < 300) {
    return body ? JSON.parse(body) : {};
  }
  if (code === 404) return null;
  if (code === 403 && body.indexOf('has not been used in project') !== -1) {
    throw new Error(
      'Collega questo script al progetto GCP numero ' +
        GCP_PROJECT_NUMBER +
        ' (Impostazioni progetto -> Progetto Google Cloud Platform -> Cambia progetto -> ' +
        GCP_PROJECT_NUMBER +
        ') oppure imposta FIREBASE_SERVICE_ACCOUNT nelle Proprietà script.'
    );
  }
  throw new Error('Firestore HTTP ' + code + ': ' + body.slice(0, 300));
}

function readCachedProperty_(key, maxAgeMs) {
  try {
    var raw = PropertiesService.getScriptProperties().getProperty(key);
    if (!raw) return null;
    var parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.ts !== 'number') return null;
    if (Date.now() - parsed.ts > maxAgeMs) return null;
    return parsed.value !== undefined ? parsed.value : null;
  } catch (e) {
    return null;
  }
}

function cachePropertyValue_(key, value) {
  try {
    PropertiesService.getScriptProperties().setProperty(
      key,
      JSON.stringify({ ts: Date.now(), value: value })
    );
  } catch (e) {}
}

function resolveOwnerUid_(token) {
  var customUid = PropertiesService.getScriptProperties().getProperty('OWNER_UID');
  if (customUid && customUid.trim()) return customUid.trim();

  var cachedUid = readCachedProperty_('CACHED_OWNER_UID_V1', CACHE_OWNER_TTL_MS);
  if (cachedUid && typeof cachedUid === 'string') return cachedUid;

  var meta = firestoreRequest_('get', FIRESTORE_DOCS_BASE + '/appMeta/owner', token);
  if (meta && meta.fields && meta.fields.ownerUid && meta.fields.ownerUid.stringValue) {
    var uid = meta.fields.ownerUid.stringValue;
    cachePropertyValue_('CACHED_OWNER_UID_V1', uid);
    return uid;
  }
  throw new Error(
    'appMeta/owner non trovato su Firestore: accedi almeno una volta all’app web con il tuo account Google.'
  );
}

function resolveTariff_(token, ownerUid) {
  var cachedTariff = readCachedProperty_('CACHED_TARIFF_V1', CACHE_TARIFF_TTL_MS);
  if (typeof cachedTariff === 'number' && isFinite(cachedTariff) && cachedTariff >= 0.05 && cachedTariff <= 2.0) {
    return cachedTariff;
  }

  var cfg = firestoreRequest_(
    'get',
    FIRESTORE_DOCS_BASE + '/users/' + encodeURIComponent(ownerUid) + '/homeConfig/main',
    token
  );
  if (cfg && cfg.fields && cfg.fields.tariffEurPerKwh) {
    var raw =
      cfg.fields.tariffEurPerKwh.doubleValue !== undefined
        ? Number(cfg.fields.tariffEurPerKwh.doubleValue)
        : Number(cfg.fields.tariffEurPerKwh.integerValue);
    if (isFinite(raw) && raw >= 0.05 && raw <= 2.0) {
      cachePropertyValue_('CACHED_TARIFF_V1', raw);
      return raw;
    }
  }
  return DEFAULT_TARIFF_EUR_PER_KWH;
}

function resolveLatestReadingDate_(token, ownerUid) {
  var cachedDate = readCachedProperty_('CACHED_LATEST_READING_DATE_V1', CACHE_LATEST_DATE_TTL_MS);
  if (typeof cachedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(cachedDate)) {
    return cachedDate;
  }

  var rows = firestoreRequest_(
    'post',
    FIRESTORE_DOCS_BASE + '/users/' + encodeURIComponent(ownerUid) + ':runQuery',
    token,
    {
      structuredQuery: {
        from: [{ collectionId: 'energyReadings' }],
        orderBy: [{ field: { fieldPath: 'date' }, direction: 'DESCENDING' }],
        limit: 1,
      },
    }
  );
  if (rows && rows.length > 0 && rows[0].document && rows[0].document.fields && rows[0].document.fields.date) {
    var d = rows[0].document.fields.date.stringValue || null;
    if (d) cachePropertyValue_('CACHED_LATEST_READING_DATE_V1', d);
    return d;
  }
  return null;
}

function writeReadingsBatch_(token, ownerUid, tariff, items) {
  var docPrefix =
    'projects/' +
    FIREBASE_PROJECT_ID +
    '/databases/' +
    FIRESTORE_DATABASE_ID +
    '/documents/users/' +
    ownerUid +
    '/energyReadings/';

  for (var start = 0; start < items.length; start += 250) {
    var chunk = items.slice(start, start + 250);
    var writes = [];
    for (var i = 0; i < chunk.length; i++) {
      var r = chunk[i];
      var docId = 'day_' + r.date.replace(/-/g, '');
      var estCost = Math.round(r.totalKwh * tariff * 100) / 100;
      writes.push({
        update: {
          name: docPrefix + docId,
          fields: {
            ownerId: { stringValue: ownerUid },
            date: { stringValue: r.date },
            f1Kwh: { doubleValue: r.f1Kwh },
            f2Kwh: { doubleValue: r.f2Kwh },
            f3Kwh: { doubleValue: r.f3Kwh },
            totalKwh: { doubleValue: r.totalKwh },
            peakKw: { doubleValue: r.peakKw },
            estimatedCostEur: { doubleValue: estCost },
            source: { stringValue: 'e-distribuzione-api' },
          },
        },
        updateTransforms: [
          {
            fieldPath: 'createdAt',
            setToServerValue: 'REQUEST_TIME',
          },
        ],
      });
    }
    firestoreRequest_('post', FIRESTORE_DOCS_BASE + ':commit', token, { writes: writes });
  }
}

function parseItFloat_(raw) {
  if (!raw) return 0;
  var cleaned = String(raw).trim().replace(/"/g, '').replace(/\s+/g, '').replace(',', '.');
  var val = Number(cleaned);
  return isFinite(val) && val >= 0 ? val : 0;
}

function normalizeDate_(raw, preferMdy) {
  if (!raw) return null;
  var cleaned = String(raw).trim().replace(/"/g, '').split(' ')[0];
  var todayIso = Utilities.formatDate(new Date(), 'Europe/Rome', 'yyyy-MM-dd');

  function validIso(y, m, d) {
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    var dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
      return null;
    }
    var iso =
      String(y) +
      '-' +
      (m < 10 ? '0' + m : String(m)) +
      '-' +
      (d < 10 ? '0' + d : String(d));
    return iso <= todayIso ? iso : null;
  }

  var m = cleaned.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (m) return validIso(Number(m[1]), Number(m[2]), Number(m[3]));

  m = cleaned.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (m) {
    var p1 = Number(m[1]);
    var p2 = Number(m[2]);
    var y = Number(m[3]);
    return preferMdy
      ? validIso(y, p1, p2) || validIso(y, p2, p1)
      : validIso(y, p2, p1) || validIso(y, p1, p2);
  }

  m = cleaned.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m) return validIso(Number(m[1]), Number(m[2]), Number(m[3]));

  return null;
}

function getAreraBand_(isoDate, hour) {
  var parts = isoDate.split('-');
  var dt = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  var weekday = dt.getUTCDay(); // 0=Dom, 6=Sab
  if (weekday === 0) return 'F3';
  if (weekday === 6) return hour >= 7 && hour < 23 ? 'F2' : 'F3';
  if (hour >= 8 && hour < 19) return 'F1';
  if ((hour >= 7 && hour < 8) || (hour >= 19 && hour < 23)) return 'F2';
  return 'F3';
}

function parseEDistribuzioneCsv_(text) {
  var clean = String(text || '').replace(/^\uFEFF/, '');
  var lines = clean
    .split(/\r?\n/)
    .map(function (ln) {
      return ln.trim();
    })
    .filter(Boolean);
  if (lines.length < 2) return [];

  var delimiter = lines[0].split(';').length >= lines[0].split(',').length ? ';' : ',';
  for (var li = 0; li < Math.min(10, lines.length); li++) {
    if (lines[li].split(';').length >= 11) {
      delimiter = ';';
      break;
    }
  }

  var rows = Utilities.parseCsv(lines.join('\n'), delimiter);
  var mdyVotes = 0;
  var dmyVotes = 0;
  for (var ri = 0; ri < rows.length; ri++) {
    for (var ci = 0; ci < Math.min(3, rows[ri].length); ci++) {
      var cell = String(rows[ri][ci] || '').trim().replace(/"/g, '').split(' ')[0];
      var dm = cell.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
      if (dm) {
        var a = Number(dm[1]);
        var b = Number(dm[2]);
        if (a > 12) dmyVotes++;
        else if (b > 12) mdyVotes++;
      }
    }
  }
  var preferMdy = mdyVotes > dmyVotes;

  var out = [];
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    if (!row || row.length < 2) continue;

    var dateIdx = -1;
    var iso = null;
    for (var c = 0; c < Math.min(3, row.length); c++) {
      var cand = normalizeDate_(row[c], preferMdy);
      if (cand) {
        dateIdx = c;
        iso = cand;
        break;
      }
    }
    if (!iso || dateIdx === -1) continue;

    var valueCells = row.slice(dateIdx + 1);
    if (valueCells.length >= 24) {
      var isHourly = valueCells.length < 48;
      var f1 = 0;
      var f2 = 0;
      var f3 = 0;
      var maxSlot = 0;
      var limit = Math.min(96, valueCells.length);

      for (var s = 0; s < limit; s++) {
        var val = parseItFloat_(valueCells[s]);
        if (val > maxSlot) maxSlot = val;
        var hour = isHourly ? s : Math.min(23, Math.floor(s / 4));
        var band = getAreraBand_(iso, hour);
        if (band === 'F1') f1 += val;
        else if (band === 'F2') f2 += val;
        else f3 += val;
      }

      f1 = Math.round(f1 * 100) / 100;
      f2 = Math.round(f2 * 100) / 100;
      f3 = Math.round(f3 * 100) / 100;
      var tot = Math.round((f1 + f2 + f3) * 100) / 100;
      var peakKw = Math.round(Math.min(6.0, isHourly ? maxSlot : maxSlot * 4.0) * 100) / 100;
      out.push({
        date: iso,
        f1Kwh: f1,
        f2Kwh: f2,
        f3Kwh: f3,
        totalKwh: tot,
        peakKw: peakKw,
      });
    } else {
      var nums = [];
      for (var v = 0; v < valueCells.length; v++) {
        if (String(valueCells[v] || '').trim()) {
          nums.push(parseItFloat_(valueCells[v]));
        }
      }
      if (nums.length === 0) continue;
      var cf1 = nums.length >= 3 ? Math.round(nums[0] * 100) / 100 : 0;
      var cf2 = nums.length >= 3 ? Math.round(nums[1] * 100) / 100 : 0;
      var cf3 = nums.length >= 3 ? Math.round(nums[2] * 100) / 100 : Math.round(nums[0] * 100) / 100;
      out.push({
        date: iso,
        f1Kwh: cf1,
        f2Kwh: cf2,
        f3Kwh: cf3,
        totalKwh: Math.round((cf1 + cf2 + cf3) * 100) / 100,
        peakKw: 0,
      });
    }
  }
  return out;
}
