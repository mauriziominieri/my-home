/**
 * my-home — Notifiche Giornaliere Promemoria & Manutenzione Auto (Google Apps Script 24/7)
 * File: apps-script/notifiche_promemoria_giornaliere.js
 *
 * COSA FA QUESTO SCRIPT:
 * - Viene eseguito 1 volta al giorno su Google Apps Script tramite trigger su `checkMyHomeRemindersDaily` (~08:30 Europe/Rome).
 * - LEGGE LIVE da Firestore (`gen-lang-client-0721850501`) tutti i promemoria (`__promemoria__`),
 *   i km/capacità batteria auto (`__macchina__`) e i canali salvati (`rem_notify_config`).
 * - Qualsiasi modifica fatta nell'app (es. anticipo avviso, durata, completamento, rinnovo)
 *   si riflette AUTOMATICAMENTE senza dover modificare questo script.
 * - Invia avvisi via Email e WhatsApp (CallMeBot) per le scadenze imminenti o scadute.
 * - Usa il lock giornaliero condiviso `lastDailyReminderRunDate` su `rem_notify_config` in modo
 *   da coordinarsi senza duplicati con il failover cloud su GitHub Actions (`scripts/check_reminders_daily.py`).
 * - Ad ogni esecuzione verifica e ripristina automaticamente i trigger del progetto.
 *
 * ALTRI SCRIPT DEL PROGETTO:
 * - Consumi kWh ogni 30 min (`Dettaglio curve di carico`): `apps-script/sync_consumi_edistribuzione.js`
 * - Failover garantito promemoria giornalieri su GitHub Actions: `scripts/check_reminders_daily.py`
 * - Consumi kWh + Bollette Luce/Acqua/TARI multi-formato ogni 30 min: `scripts/sync_gmail_consumi_e_bollette.py`
 * - Confronto tariffe luce fornitori vs Octopus 2027: `scripts/check_octopus_tariff.py`
 *
 * Configurazione su https://script.google.com -> Impostazioni progetto:
 * 1) Proprietà script:
 *    - FIREBASE_SERVICE_ACCOUNT = (consigliato per token Firestore permanente mai in scadenza)
 *    - CALLMEBOT_PHONE          = il tuo numero con prefisso (es. 393XXXXXXXXX)
 *    - CALLMEBOT_API_KEY        = la tua apikey ricevuta da CallMeBot
 *    - REMINDERS_EMAIL_TO       = (opzionale) email destinatario
 * 2) File manifest `appsscript.json` ("oauthScopes"):
 *    - "https://www.googleapis.com/auth/gmail.modify"
 *    - "https://www.googleapis.com/auth/datastore"
 *    - "https://www.googleapis.com/auth/userinfo.email"
 *    - "https://www.googleapis.com/auth/script.external_request"
 *    - "https://www.googleapis.com/auth/script.scriptapp"
 *    - "https://www.googleapis.com/auth/script.send_mail"
 */

/**
 * Funzione consigliata "1-click" su script.google.com: attiva/ripara ENTRAMBI i trigger
 * (Gmail kWh ogni 30 min + Promemoria ogni giorno alle ~08:30 Europe/Rome) e verifica tutto.
 */
function attivaTuttoAutomatico() {
  if (typeof ensureAllMyHomeTriggersHealthy_ === 'function') {
    ensureAllMyHomeTriggersHealthy_(true);
  } else {
    ensureReminderTriggerLocal_(true);
  }
  if (typeof syncMyHomeGmail24x7 === 'function') {
    try {
      syncMyHomeGmail24x7();
    } catch (syncErr) {
      Logger.log('Errore durante test iniziale syncMyHomeGmail24x7: ' + syncErr);
    }
  }
  runDailyRemindersCore_(false);
}

/**
 * Esegui QUESTA funzione una sola volta su script.google.com per creare il trigger
 * giornaliero (ogni mattina ~08:30 Europe/Rome) ed eseguire subito un controllo sicuro (senza duplicati).
 */
function attivaPromemoriaGiornalieri() {
  if (typeof ensureAllMyHomeTriggersHealthy_ === 'function') {
    ensureAllMyHomeTriggersHealthy_(true);
  } else {
    ensureReminderTriggerLocal_(true);
  }
  Logger.log('Trigger giornaliero attivato/riparato per checkMyHomeRemindersDaily (08:30 Europe/Rome).');
  runDailyRemindersCore_(false);
}

/**
 * Esecuzione manuale forzata per testare l'invio oggi anche se già eseguito oggi.
 */
function testPromemoriaOggiForzato() {
  runDailyRemindersCore_(true);
}

function ensureReminderTriggerLocal_(forceRebuild) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    var triggers = ScriptApp.getProjectTriggers();
    var existing = [];
    for (var i = 0; i < triggers.length; i++) {
      if (triggers[i].getHandlerFunction() === 'checkMyHomeRemindersDaily') {
        existing.push(triggers[i]);
      }
    }
    if (!forceRebuild && existing.length === 1) return;
    for (var j = 0; j < existing.length; j++) {
      ScriptApp.deleteTrigger(existing[j]);
    }
    var builder = ScriptApp.newTrigger('checkMyHomeRemindersDaily')
      .timeBased()
      .everyDays(1)
      .atHour(8)
      .nearMinute(30);
    if (typeof builder.inTimezone === 'function') {
      builder.inTimezone('Europe/Rome');
    }
    builder.create();
  } finally {
    lock.releaseLock();
  }
}

function checkMyHomeRemindersDaily() {
  try {
    if (typeof ensureAllMyHomeTriggersHealthy_ === 'function') {
      ensureAllMyHomeTriggersHealthy_(false);
    } else {
      ensureReminderTriggerLocal_(false);
    }
  } catch (triggerErr) {
    Logger.log('Nota verifica salute trigger promemoria: ' + triggerErr);
  }
  runDailyRemindersCore_(false);
}

function runDailyRemindersCore_(forceRun) {
  var runLock = LockService.getScriptLock();
  if (!runLock.tryLock(20000)) {
    Logger.log('Altra esecuzione promemoria già in corso: salto questo giro.');
    return;
  }

  try {
    var FIREBASE_PROJECT_ID = 'gen-lang-client-0721850501';
    var FIRESTORE_DB_ID = 'ai-studio-30a168e3-8158-474f-b9f2-f717d7220314';
    var BASE_DOCS_URL =
      'https://firestore.googleapis.com/v1/projects/' +
      FIREBASE_PROJECT_ID +
      '/databases/' +
      FIRESTORE_DB_ID +
      '/documents';

    var props = PropertiesService.getScriptProperties();
    if (!ensureExternalRequestAuthorized_(props)) {
      return;
    }
    var oauthToken = getRemindersFirestoreToken_(props);

    var ownerUid = (
      props.getProperty('FIREBASE_OWNER_UID') ||
      props.getProperty('OWNER_UID') ||
      'UnFRruOuLTMCgy8ftX8AQEw8I4K3'
    ).trim();
    if (!ownerUid) {
      var metaResp = UrlFetchApp.fetch(BASE_DOCS_URL + '/appMeta/owner', {
        headers: { Authorization: 'Bearer ' + oauthToken },
        muteHttpExceptions: true
      });
      if (metaResp.getResponseCode() >= 200 && metaResp.getResponseCode() < 300) {
        var metaJson = JSON.parse(metaResp.getContentText() || '{}');
        ownerUid =
          (metaJson.fields && metaJson.fields.ownerUid && metaJson.fields.ownerUid.stringValue) || '';
      }
    }
    if (!ownerUid) {
      throw new Error('Impossibile determinare FIREBASE_OWNER_UID da appMeta/owner.');
    }

    var queryUrl = BASE_DOCS_URL + '/users/' + encodeURIComponent(ownerUid) + ':runQuery';
    var queryPayload = {
      structuredQuery: {
        from: [{ collectionId: 'homeArticles' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'room' },
            op: 'IN',
            value: {
              arrayValue: {
                values: [{ stringValue: '__promemoria__' }, { stringValue: '__macchina__' }]
              }
            }
          }
        }
      }
    };

    var queryResp = UrlFetchApp.fetch(queryUrl, {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + oauthToken },
      payload: JSON.stringify(queryPayload),
      muteHttpExceptions: true
    });

    var qCode = queryResp.getResponseCode();
    if (qCode < 200 || qCode >= 300) {
      throw new Error(
        'Errore lettura Firestore HTTP ' +
          qCode +
          '. Verifica che il progetto GCP sia 902318210670 (o imposta FIREBASE_SERVICE_ACCOUNT) e che appsscript.json abbia lo scope datastore. Dettagli: ' +
          queryResp.getContentText()
      );
    }

    var rows = JSON.parse(queryResp.getContentText() || '[]');
    var liveReminders = [];
    var firestoreEmail = '';
    var firestorePhone = '';
    var firestoreCallmebotKey = '';
    var notifyConfigDocName =
      BASE_DOCS_URL + '/users/' + encodeURIComponent(ownerUid) + '/homeArticles/rem_notify_config';
    var notifyConfigExists = false;
    var notifyConfigObj = {};
    var carCurrentKm = 0;
    var carBatteryCapacityPct = null;

    rows.forEach(function (row) {
      var doc = row && row.document;
      if (!doc || !doc.fields) return;
      var parts = String(doc.name || '').split('/');
      var docId = parts[parts.length - 1] || '';
      var fields = doc.fields;
      var room = (fields.room && fields.room.stringValue) || '';
      var specs = (fields.specs && fields.specs.stringValue) || '';
      var rawJson = (fields.manualExtractText && fields.manualExtractText.stringValue) || '';

      if (docId === 'rem_notify_config') {
        notifyConfigExists = true;
        if (doc.name) notifyConfigDocName = toFirestoreDocUrl_(doc.name);
        try {
          var cfg = JSON.parse(rawJson || '{}');
          if (cfg && typeof cfg === 'object') notifyConfigObj = cfg;
          if (cfg.defaultEmail) firestoreEmail = String(cfg.defaultEmail).trim();
          if (cfg.whatsappPhone) firestorePhone = String(cfg.whatsappPhone).replace(/[^\d]/g, '');
          if (cfg.callmebotApiKey) firestoreCallmebotKey = String(cfg.callmebotApiKey).trim();
        } catch (e) {}
        return;
      }

      if (room === '__macchina__') {
        var kmMatch = specs.match(/(?:^|\|)KM:(\d+)/);
        if (kmMatch) {
          var kmVal = Number(kmMatch[1]);
          if (kmVal > carCurrentKm) carCurrentKm = kmVal;
        }
        if (docId === 'car_profile_ea218es' && rawJson) {
          try {
            var carExtra = JSON.parse(rawJson);
            if (typeof carExtra.batteryCapacityPct === 'number') {
              carBatteryCapacityPct = carExtra.batteryCapacityPct;
            }
          } catch (e) {}
        }
        return;
      }

      if (room === '__promemoria__') {
        var parsed = null;
        try {
          parsed = rawJson ? JSON.parse(rawJson) : null;
        } catch (e) {
          parsed = null;
        }
        if (parsed && typeof parsed === 'object') {
          if (!parsed.title && fields.name && fields.name.stringValue) {
            parsed.title = fields.name.stringValue;
          }
          if (isNonDeadlineDocumentReminder_(parsed)) {
            Logger.log(
              'Ignorato documento non scadenzario in __promemoria__: "' +
                (parsed.title || docId) +
                '"'
            );
            return;
          }
          liveReminders.push({
            docName: doc.name,
            data: parsed
          });
        }
      }
    });

    var todayIso = Utilities.formatDate(new Date(), 'Europe/Rome', 'yyyy-MM-dd');
    var todayParts = todayIso.split('-');
    var todayUtc = Date.UTC(Number(todayParts[0]), Number(todayParts[1]) - 1, Number(todayParts[2]));

    if (!forceRun && notifyConfigObj.lastDailyReminderRunDate === todayIso) {
      Logger.log(
        'Promemoria giornalieri già eseguiti oggi (' +
          todayIso +
          ') da ' +
          (notifyConfigObj.lastDailyReminderSource || 'altro motore') +
          ': uscita pulita senza duplicati.'
      );
      return;
    }

    var sessionEmail = '';
    try {
      sessionEmail = (Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail() || '').trim();
    } catch (e) {}

    var EMAIL_TO = (props.getProperty('REMINDERS_EMAIL_TO') || firestoreEmail || sessionEmail || '').trim();
    var WA_PHONE = (props.getProperty('CALLMEBOT_PHONE') || firestorePhone || '').replace(/[^\d]/g, '');
    var CALLMEBOT_KEY = (props.getProperty('CALLMEBOT_API_KEY') || firestoreCallmebotKey || '').trim();

    Logger.log(
      'Promemoria letti da Firestore: ' +
        liveReminders.length +
        ' | todayIso=' +
        todayIso +
        ' | emailConfig=' +
        (EMAIL_TO ? 'OK' : 'ASSENTE') +
        ' | waPhone=' +
        (WA_PHONE ? 'OK' : 'ASSENTE') +
        ' | callmebotKey=' +
        (CALLMEBOT_KEY ? 'OK' : 'ASSENTE')
    );

    var emailAlerts = [];
    var whatsappAlerts = [];
    var alertedEmailEntries = [];
    var alertedWaEntries = [];

    liveReminders.forEach(function (entry) {
      var r = entry.data;
      if (!r || r.completed || r.notifyEnabled === false) {
        if (r && r.title) Logger.log('Saltato "' + r.title + '": completed=' + Boolean(r.completed) + ', notifyEnabled=' + r.notifyEnabled);
        return;
      }
      if (!forceRun && r.lastNotifiedDate === todayIso) {
        Logger.log('Saltato "' + r.title + '": già notificato oggi (' + todayIso + ').');
        return;
      }

      if (r.isQuick) {
        var quickDueIso =
          normalizeIso_(r.customEndDate) ||
          normalizeIso_(r.alertStartDate) ||
          normalizeIso_(r.startDate) ||
          todayIso;
        var quickLeadDays = r.repeatDaily
          ? Math.max(0, Number(r.leadDays) || 0)
          : Math.max(1, Number(r.leadDays) || 0);
        var quickStartIso = r.repeatDaily
          ? normalizeIso_(r.alertStartDate) || quickDueIso
          : addDurationToIso_(quickDueIso, 0, -(Number(r.leadMonths) || 0), -quickLeadDays);
        if (todayIso < quickStartIso) {
          Logger.log('Saltato promemoria rapido "' + r.title + '": avviso dal ' + quickStartIso);
          return;
        }
        var quickDueParts = quickDueIso.split('-');
        var quickDueUtc = Date.UTC(Number(quickDueParts[0]), Number(quickDueParts[1]) - 1, Number(quickDueParts[2]));
        var quickDiffDays = Math.round((quickDueUtc - todayUtc) / 86400000);
        var quickStatus = r.repeatDaily
          ? 'ogni giorno'
          : quickDiffDays < 0
            ? 'SCADUTO da ' + Math.abs(quickDiffDays) + ' gg'
            : quickDiffDays === 0
              ? 'SCADE OGGI'
              : quickDiffDays === 1
                ? 'SCADE DOMANI'
                : 'tra ' + quickDiffDays + ' gg';
        var quickTimeNote = r.dueTime ? ' ore ' + r.dueTime : '';
        var quickNotesPart = r.notes ? ' — ' + r.notes : '';
        var quickLine =
          '• [' + quickStatus + '] ' +
          r.title +
          ' (' +
          quickDueIso +
          quickTimeNote +
          ')' +
          quickNotesPart;
        if (r.notifyEmail !== false) {
          emailAlerts.push(quickLine);
          alertedEmailEntries.push(entry);
        }
        if (r.notifyWhatsapp === true) {
          whatsappAlerts.push(quickLine);
          alertedWaEntries.push(entry);
        }
        return;
      }

      var startIso = normalizeIso_(r.startDate) || todayIso;
      var dueIso =
        normalizeIso_(r.customEndDate) ||
        addDurationToIso_(startIso, Number(r.durationYears) || 0, Number(r.durationMonths) || 0, Number(r.durationDays) || 0);
      var rawLeadMonths = Math.max(0, Number(r.leadMonths) || 0);
      var rawLeadDays = Math.max(0, Number(r.leadDays) || 0);
      var effectiveLeadDays = rawLeadMonths === 0 && rawLeadDays === 0 ? 1 : rawLeadDays;
      var warningStartIso = addDurationToIso_(
        dueIso,
        0,
        -rawLeadMonths,
        -effectiveLeadDays
      );

      var dueParts = dueIso.split('-');
      var dueUtc = Date.UTC(Number(dueParts[0]), Number(dueParts[1]) - 1, Number(dueParts[2]));
      var diffDays = Math.round((dueUtc - todayUtc) / 86400000);

      var isKmWarning = false;
      var isKmOverdue = false;
      var kmNote = '';
      if (r.trackKm && Number(r.intervalKm) > 0 && carCurrentKm > 0) {
        var baseKm = typeof r.startKm === 'number' ? r.startKm : carCurrentKm;
        var kmElapsed = Math.max(0, Math.round(carCurrentKm - baseKm));
        var kmRemaining = Math.round(Number(r.intervalKm) - kmElapsed);
        var kmPct = (kmElapsed / Number(r.intervalKm)) * 100;
        isKmOverdue = kmRemaining <= 0;
        isKmWarning = kmPct >= 85 || kmRemaining <= 1500;
        kmNote = ' · ' + kmElapsed + '/' + r.intervalKm + ' km';
      }

      var isOverdue = diffDays < 0 || isKmOverdue;
      var isInWarningWindow = todayIso >= warningStartIso || isKmWarning || isOverdue;
      Logger.log(
        'Check "' +
          r.title +
          '": due=' +
          dueIso +
          ', warningStart=' +
          warningStartIso +
          ', diffDays=' +
          diffDays +
          ', inWindow=' +
          isInWarningWindow +
          ', notifyEmail=' +
          (r.notifyEmail !== false) +
          ', notifyWhatsapp=' +
          (r.notifyWhatsapp === true)
      );
      if (!isInWarningWindow) return;

      var capPct =
        typeof r.capacityPct === 'number'
          ? r.capacityPct
          : /batteria/i.test(String(r.title || '')) && carBatteryCapacityPct !== null
            ? carBatteryCapacityPct
            : null;
      var capNote = capPct !== null ? ' · Capacità: ' + capPct + '%' : '';

      var statusLabel =
        diffDays < 0
          ? 'SCADUTO da ' + Math.abs(diffDays) + ' gg'
          : diffDays === 0
            ? 'SCADE OGGI'
            : 'mancano ' + diffDays + ' gg';
      var line = '• ' + r.title + ' — ' + dueIso + ' (' + statusLabel + ')' + kmNote + capNote;

      if (r.notifyEmail !== false) {
        emailAlerts.push(line);
        alertedEmailEntries.push(entry);
      }
      if (r.notifyWhatsapp === true) {
        whatsappAlerts.push(line);
        alertedWaEntries.push(entry);
      }
    });

    var whatsappFailureWarning = '';
    var whatsappStatusUpdate = null;
    var waSentOk = false;
    var emailSentOk = false;

    if (whatsappAlerts.length > 0) {
      if (!WA_PHONE || !CALLMEBOT_KEY) {
        Logger.log('Avviso WhatsApp NON inviato: CALLMEBOT_PHONE o CALLMEBOT_API_KEY mancanti.');
        whatsappFailureWarning =
          'WhatsApp non inviato: numero o API Key CallMeBot mancanti (configurali in Canali Avviso o Proprietà script).';
        whatsappStatusUpdate = {
          status: 'error',
          httpCode: 0,
          message: whatsappFailureWarning
        };
      } else {
        try {
          var waBody =
            '*My Home — Promemoria (' +
            todayIso +
            ')*\n\n' +
            whatsappAlerts.join('\n') +
            '\n\nhttps://mauriziominieri.github.io/my-home/';
          if (waBody.length > 1400) {
            waBody = waBody.slice(0, 1397) + '...';
          }
          var waUrl =
            'https://api.callmebot.com/whatsapp.php?phone=' +
            encodeURIComponent(WA_PHONE) +
            '&text=' +
            encodeURIComponent(waBody) +
            '&apikey=' +
            encodeURIComponent(CALLMEBOT_KEY);
          var resp = UrlFetchApp.fetch(waUrl, { muteHttpExceptions: true });
          var code = resp.getResponseCode();
          var respText = resp.getContentText() || '';
          Logger.log('Risposta CallMeBot HTTP ' + code + ': ' + respText);

          var isPaused =
            code === 208 ||
            /account\s+is\s*(?:<b>)?\s*paused|send\s+the\s+word\s*["'<>b]*\s*resume/i.test(respText);
          var isErr =
            !isPaused &&
            (code < 200 ||
              code >= 300 ||
              /apikey\s+is\s+invalid|phone\s+number\s+is\s+not\s+valid|not\s+activated|cannot\s+send/i.test(respText));

          if (isPaused) {
            var urlMatch = respText.match(/https:\/\/wa\.me\/[^\s"'<>]+/i);
            var phoneMatch = respText.match(/to\s+your\s+bot\s*\(?\s*(\+[\d\s]{6,22})\s*\)?/i);
            var resumeUrl = urlMatch ? urlMatch[0] : 'https://wa.me/34644992698?text=Resume';
            var resumePhone = phoneMatch ? phoneMatch[1].trim() : '+34 644 99 26 98';
            var pauseMsg =
              'Account CallMeBot in pausa (HTTP ' +
              code +
              '). Invia "resume" al bot WhatsApp (' +
              resumePhone +
              ') e verifica da My Home.';
            whatsappFailureWarning =
              'ATTENZIONE WHATSAPP IN PAUSA (HTTP ' +
              code +
              '): CallMeBot richiede di inviare "resume" al bot ' +
              resumePhone +
              ' -> ' +
              resumeUrl;
            whatsappStatusUpdate = {
              status: 'paused',
              httpCode: code,
              message: pauseMsg,
              resumeUrl: resumeUrl,
              resumePhone: resumePhone
            };
          } else if (isErr) {
            var cleanErr = respText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180);
            var errMsg = 'Errore CallMeBot HTTP ' + code + (cleanErr ? ': ' + cleanErr : '.');
            whatsappFailureWarning = 'ATTENZIONE WHATSAPP NON INVIATO (' + errMsg + ')';
            whatsappStatusUpdate = {
              status: 'error',
              httpCode: code,
              message: errMsg
            };
          } else {
            waSentOk = true;
            whatsappStatusUpdate = {
              status: 'ok',
              httpCode: code,
              message: 'Bot WhatsApp CallMeBot attivo.'
            };
          }
        } catch (waEx) {
          var netErrMsg = 'Errore rete CallMeBot: ' + String(waEx).slice(0, 180);
          Logger.log(netErrMsg);
          whatsappFailureWarning = 'ATTENZIONE WHATSAPP NON INVIATO (' + netErrMsg + ')';
          whatsappStatusUpdate = {
            status: 'error',
            httpCode: 0,
            message: netErrMsg
          };
        }
      }
    } else {
      Logger.log('Nessun promemoria in finestra di avviso per WhatsApp oggi.');
    }

    if (emailAlerts.length > 0 || whatsappFailureWarning) {
      if (!EMAIL_TO) {
        Logger.log('Avviso Email NON inviato: REMINDERS_EMAIL_TO e email Firestore assenti.');
      } else {
        var emailSections = [];
        if (emailAlerts.length > 0) {
          emailSections.push('Promemoria giornalieri My Home (' + todayIso + '):\n\n' + emailAlerts.join('\n'));
        }
        if (whatsappFailureWarning) {
          emailSections.push('⚠️ ' + whatsappFailureWarning);
        }
        emailSections.push('Apri https://mauriziominieri.github.io/my-home/ per gestire o verificare lo stato WhatsApp.');
        var emailSubject =
          emailAlerts.length > 0
            ? '[My Home] ' + emailAlerts.length + ' scadenze in corso' + (whatsappFailureWarning ? ' (WhatsApp in pausa)' : '')
            : '[My Home] Azione richiesta: bot WhatsApp CallMeBot da riattivare';
        MailApp.sendEmail(EMAIL_TO, emailSubject, emailSections.join('\n\n'));
        emailSentOk = true;
        Logger.log('Email promemoria inviata con successo (' + emailAlerts.length + ' voci).');
      }
    } else {
      Logger.log('Nessun promemoria in finestra di avviso per Email oggi.');
    }

    // Registra il completamento giornaliero su rem_notify_config (lock anti-duplicato + stato bot WhatsApp)
    var sentCount = (emailSentOk ? emailAlerts.length : 0) + (waSentOk ? whatsappAlerts.length : 0);
    saveReminderRunStateToFirestore_(
      notifyConfigDocName,
      notifyConfigExists,
      ownerUid,
      notifyConfigObj,
      oauthToken,
      {
        runDate: todayIso,
        source: forceRun ? 'apps-script-manual' : 'apps-script',
        sentCount: sentCount,
        defaultEmail: EMAIL_TO,
        whatsappPhone: WA_PHONE,
        whatsappInfo: whatsappStatusUpdate
      }
    );

    // Aggiorna lastNotifiedDate sui promemoria effettivamente notificati oggi
    var notifiedMap = {};
    if (emailSentOk) {
      alertedEmailEntries.forEach(function (entry) {
        if (entry.docName) notifiedMap[entry.docName] = entry;
      });
    }
    if (waSentOk) {
      alertedWaEntries.forEach(function (entry) {
        if (entry.docName) notifiedMap[entry.docName] = entry;
      });
    }
    Object.keys(notifiedMap).forEach(function (docName) {
      markReminderNotifiedToday_(docName, notifiedMap[docName].data, todayIso, oauthToken);
    });
  } finally {
    runLock.releaseLock();
  }
}

function toFirestoreDocUrl_(docName) {
  if (!docName) return '';
  var s = String(docName).trim();
  if (s.indexOf('https://') === 0) return s;
  if (s.indexOf('http://') === 0) return 'https://' + s.slice(7);
  return 'https://firestore.googleapis.com/v1/' + s.replace(/^\/+/, '');
}

function isNonDeadlineDocumentReminder_(r) {
  if (!r || r.isQuick || r.sourceCarDeadlineKey) return false;
  var title = String(r.title || '').trim();
  var notes = String(r.notes || '').trim();
  var hay = (title + ' ' + notes).toLowerCase();
  var isAutoCreated = /creato da documento:/i.test(notes) || Boolean(r.sourceDocId);
  var isAnprHay =
    /\b(?:certificat[oi]\s+anagrafic[oi]|stato\s*di\s*famiglia|certificato\s*(?:di\s*)?residenza|certificato\s*contestuale)\b|\banpr\b/i.test(
      hay
    );
  var isExactAutoAnprTitle = /^certificato\s+anagrafic[oi]\s+anpr(?:\s+20\d{2})?$/i.test(title);
  if ((isAutoCreated && isAnprHay) || isExactAutoAnprTitle) return true;
  if (
    isAutoCreated &&
    /\b(?:cedolino|busta\s*paga|buste\s*paga|prospetto\s*paga|statino\s*paga)\b/i.test(hay)
  ) {
    return true;
  }
  return false;
}

function saveReminderRunStateToFirestore_(docUrl, docExists, ownerUid, currentCfg, oauthToken, state) {
  try {
    var normalizedDocUrl = toFirestoreDocUrl_(docUrl);
    if (!normalizedDocUrl || !oauthToken) return;
    var nextCfg = {};
    if (currentCfg && typeof currentCfg === 'object') {
      for (var k in currentCfg) {
        if (Object.prototype.hasOwnProperty.call(currentCfg, k)) {
          nextCfg[k] = currentCfg[k];
        }
      }
    }

    if (!nextCfg.defaultEmail && state.defaultEmail) nextCfg.defaultEmail = state.defaultEmail;
    if (!nextCfg.whatsappPhone && state.whatsappPhone) nextCfg.whatsappPhone = state.whatsappPhone;

    nextCfg.lastDailyReminderRunDate = state.runDate;
    nextCfg.lastDailyReminderRunAt = Date.now();
    nextCfg.lastDailyReminderSource = state.source || 'apps-script';
    nextCfg.lastDailyReminderSentCount = typeof state.sentCount === 'number' ? state.sentCount : 0;

    if (state.whatsappInfo) {
      var info = state.whatsappInfo;
      nextCfg.whatsappBotStatus = info.status;
      nextCfg.whatsappBotStatusMessage = String(info.message || '').slice(0, 300);
      nextCfg.whatsappBotLastCheckedAt = Date.now();
      if (info.status === 'ok') {
        delete nextCfg.whatsappBotResumeUrl;
        delete nextCfg.whatsappBotResumePhone;
        delete nextCfg.whatsappBotLastErrorHttp;
      } else {
        if (info.resumeUrl) nextCfg.whatsappBotResumeUrl = info.resumeUrl;
        if (info.resumePhone) nextCfg.whatsappBotResumePhone = info.resumePhone;
        if (typeof info.httpCode === 'number') nextCfg.whatsappBotLastErrorHttp = info.httpCode;
      }
    }

    var serialized = JSON.stringify(nextCfg).slice(0, 12000);
    if (docExists) {
      var patchUrl = normalizedDocUrl + '?updateMask.fieldPaths=manualExtractText';
      var patchResp = UrlFetchApp.fetch(patchUrl, {
        method: 'patch',
        contentType: 'application/json',
        headers: { Authorization: 'Bearer ' + oauthToken },
        payload: JSON.stringify({
          fields: {
            manualExtractText: { stringValue: serialized }
          }
        }),
        muteHttpExceptions: true
      });
      var patchCode = patchResp.getResponseCode();
      if (patchCode >= 200 && patchCode < 300) {
        Logger.log('Stato giornaliero promemoria salvato su Firestore (HTTP ' + patchCode + ').');
      } else {
        Logger.log(
          'Errore salvataggio stato giornaliero su Firestore (HTTP ' +
            patchCode +
            '): ' +
            String(patchResp.getContentText() || '').slice(0, 300)
        );
      }
    } else {
      var parentCollectionUrl = normalizedDocUrl.replace(/\/rem_notify_config$/, '');
      var createUrl = parentCollectionUrl + '?documentId=rem_notify_config';
      var commitResp = UrlFetchApp.fetch(createUrl, {
        method: 'post',
        contentType: 'application/json',
        headers: { Authorization: 'Bearer ' + oauthToken },
        payload: JSON.stringify({
          fields: {
            ownerId: { stringValue: ownerUid },
            name: { stringValue: 'Configurazione Notifiche Promemoria' },
            brand: { stringValue: 'Sistema' },
            model: { stringValue: 'Notifiche' },
            category: { stringValue: 'altro' },
            room: { stringValue: '__promemoria__' },
            familyWarranty: { booleanValue: Boolean(nextCfg.autoEmailOnOpen) },
            specs: {
              stringValue: (
                'MAIL:' +
                String(nextCfg.defaultEmail || '').slice(0, 80) +
                '|WA:' +
                String(nextCfg.whatsappPhone || '').slice(0, 24)
              ).slice(0, 240)
            },
            manualExtractText: { stringValue: serialized },
            createdAt: { timestampValue: new Date().toISOString() }
          }
        }),
        muteHttpExceptions: true
      });
      var commitCode = commitResp.getResponseCode();
      if (commitCode >= 200 && commitCode < 300) {
        Logger.log('Creato rem_notify_config su Firestore (HTTP ' + commitCode + ').');
      } else {
        Logger.log(
          'Errore creazione rem_notify_config su Firestore (HTTP ' +
            commitCode +
            '): ' +
            String(commitResp.getContentText() || '').slice(0, 300)
        );
      }
    }
  } catch (err) {
    Logger.log('Errore salvataggio stato giornaliero su Firestore: ' + err);
  }
}

function markReminderNotifiedToday_(docName, reminderObj, todayIso, oauthToken) {
  try {
    if (!docName || !reminderObj || !oauthToken) return;
    if (reminderObj.lastNotifiedDate === todayIso) return;
    var nextObj = {};
    for (var k in reminderObj) {
      if (Object.prototype.hasOwnProperty.call(reminderObj, k)) {
        nextObj[k] = reminderObj[k];
      }
    }
    nextObj.lastNotifiedDate = todayIso;
    var serialized = JSON.stringify(nextObj).slice(0, 12000);
    var docUrl = toFirestoreDocUrl_(docName);
    var markResp = UrlFetchApp.fetch(docUrl + '?updateMask.fieldPaths=manualExtractText', {
      method: 'patch',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + oauthToken },
      payload: JSON.stringify({
        fields: {
          manualExtractText: { stringValue: serialized }
        }
      }),
      muteHttpExceptions: true
    });
    var markCode = markResp.getResponseCode();
    if (markCode < 200 || markCode >= 300) {
      Logger.log(
        'Nota aggiornamento lastNotifiedDate (' +
          docName +
          ') HTTP ' +
          markCode +
          ': ' +
          String(markResp.getContentText() || '').slice(0, 200)
      );
    }
  } catch (err) {
    Logger.log('Nota aggiornamento lastNotifiedDate (' + docName + '): ' + err);
  }
}

function ensureExternalRequestAuthorized_(props) {
  try {
    if (
      typeof ScriptApp === 'undefined' ||
      typeof ScriptApp.getAuthorizationInfo !== 'function' ||
      !ScriptApp.AuthMode ||
      !ScriptApp.AuthorizationStatus
    ) {
      return true;
    }
    var authInfo = ScriptApp.getAuthorizationInfo(ScriptApp.AuthMode.FULL);
    if (authInfo.getAuthorizationStatus() !== ScriptApp.AuthorizationStatus.REQUIRED) {
      return true;
    }
    var authUrl = '';
    try {
      authUrl = authInfo.getAuthorizationUrl() || '';
    } catch (e) {}
    var msg =
      'Autorizzazione mancante in Google Apps Script (scope richiesti in appsscript.json, incluso script.external_request). ' +
      'Apri script.google.com, esegui manualmente "attivaTuttoAutomatico" una volta e accetta i permessi.' +
      (authUrl ? ' Link autorizzazione: ' + authUrl : '');
    Logger.log(msg);
    notifyAuthIssueOncePerDay_(props, authUrl);
    throw new Error(msg);
  } catch (err) {
    if (String(err && err.message ? err.message : err).indexOf('Autorizzazione mancante in Google Apps Script') !== -1) {
      throw err;
    }
    Logger.log('Nota verifica autorizzazione Apps Script: ' + err);
    return true;
  }
}

function notifyAuthIssueOncePerDay_(props, authUrl) {
  try {
    var todayRome = Utilities.formatDate(new Date(), 'Europe/Rome', 'yyyy-MM-dd');
    if (props.getProperty('AUTH_ALERT_LAST_DATE') === todayRome) {
      return;
    }
    var recipient = (props.getProperty('REMINDERS_EMAIL_TO') || '').trim();
    if (!recipient) {
      try {
        recipient = (Session.getEffectiveUser().getEmail() || '').trim();
      } catch (e) {}
    }
    if (!recipient) return;
    MailApp.sendEmail(
      recipient,
      '[my-home] Autorizzazione Google Apps Script richiesta',
      'Il trigger giornaliero dei promemoria non dispone ancora dell\'autorizzazione per UrlFetchApp (script.external_request).\n\n' +
        'Per risolvere definitivamente:\n' +
        '1. Apri https://script.google.com e verifica che in appsscript.json sia presente "https://www.googleapis.com/auth/script.external_request".\n' +
        '2. Seleziona la funzione "attivaTuttoAutomatico" e clicca "Esegui".\n' +
        '3. Nella schermata Google accetta tutti i permessi richiesti.\n' +
        (authUrl ? '\nLink diretto autorizzazione:\n' + authUrl + '\n' : '')
    );
    props.setProperty('AUTH_ALERT_LAST_DATE', todayRome);
  } catch (mailErr) {
    Logger.log('Nota invio email avviso autorizzazione: ' + mailErr);
  }
}

function getRemindersFirestoreToken_(props) {
  var saRaw = props.getProperty('FIREBASE_SERVICE_ACCOUNT');
  if (saRaw && saRaw.trim()) {
    try {
      var cached = CacheService.getScriptCache().get('FS_SA_ACCESS_TOKEN_REM_V1');
      if (cached) return cached;
    } catch (e) {}
    var sa = JSON.parse(saRaw);
    var now = Math.floor(Date.now() / 1000);
    var header = Utilities.base64EncodeWebSafe(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).replace(/=+$/, '');
    var claim = Utilities.base64EncodeWebSafe(
      JSON.stringify({
        iss: sa.client_email,
        scope: 'https://www.googleapis.com/auth/datastore',
        aud: 'https://oauth2.googleapis.com/token',
        exp: now + 3600,
        iat: now
      })
    ).replace(/=+$/, '');
    var sigBytes = Utilities.computeRsaSha256Signature(header + '.' + claim, sa.private_key);
    var sig = Utilities.base64EncodeWebSafe(sigBytes).replace(/=+$/, '');
    var res;
    try {
      res = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', {
        method: 'post',
        payload: {
          grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
          assertion: header + '.' + claim + '.' + sig
        },
        muteHttpExceptions: true
      });
    } catch (fetchErr) {
      var fetchMsg = String(fetchErr && fetchErr.message ? fetchErr.message : fetchErr);
      if (fetchMsg.indexOf('script.external_request') !== -1 || fetchMsg.indexOf('UrlFetchApp') !== -1) {
        notifyAuthIssueOncePerDay_(props, '');
        throw new Error(
          'Autorizzazione mancante per UrlFetchApp (script.external_request). ' +
            'Apri script.google.com, verifica che appsscript.json contenga "https://www.googleapis.com/auth/script.external_request", ' +
            'esegui manualmente "attivaTuttoAutomatico" una volta e accetta i permessi.'
        );
      }
      throw fetchErr;
    }
    var json = JSON.parse(res.getContentText() || '{}');
    if (json.access_token) {
      try {
        CacheService.getScriptCache().put('FS_SA_ACCESS_TOKEN_REM_V1', json.access_token, 2700);
      } catch (e) {}
      return json.access_token;
    }
    throw new Error('Errore token Service Account: ' + res.getContentText());
  }
  return ScriptApp.getOAuthToken();
}

function normalizeIso_(raw) {
  if (!raw) return '';
  var s = String(raw).trim();
  var mIso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (mIso) return mIso[1] + '-' + mIso[2] + '-' + mIso[3];
  var mIt = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (mIt) {
    var dd = mIt[1].length < 2 ? '0' + mIt[1] : mIt[1];
    var mm = mIt[2].length < 2 ? '0' + mIt[2] : mIt[2];
    return mIt[3] + '-' + mm + '-' + dd;
  }
  return '';
}

function addDurationToIso_(iso, years, months, days) {
  var p = iso.split('-');
  var dt = new Date(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2])));
  var totalMonths = Math.round((years || 0) * 12 + (months || 0));
  if (totalMonths !== 0) {
    var origDay = dt.getUTCDate();
    dt.setUTCDate(1);
    dt.setUTCMonth(dt.getUTCMonth() + totalMonths);
    var maxDays = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate();
    dt.setUTCDate(Math.min(origDay, maxDays));
  }
  if (days) {
    dt.setUTCDate(dt.getUTCDate() + Math.round(days));
  }
  var y = dt.getUTCFullYear();
  var m = String(dt.getUTCMonth() + 1);
  if (m.length < 2) m = '0' + m;
  var d = String(dt.getUTCDate());
  if (d.length < 2) d = '0' + d;
  return y + '-' + m + '-' + d;
}