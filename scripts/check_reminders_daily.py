"""
my-home — Failover Cloud Garantito Promemoria Giornalieri & Manutenzione Auto
File: scripts/check_reminders_daily.py
Eseguito su GitHub Actions (.github/workflows/sync-gmail-consumi-bollette-tariffe.yml)

COSA FA QUESTO SCRIPT:
- Garantisce la continuità al 100% di `checkMyHomeRemindersDaily()` anche se il trigger
  di Google Apps Script dovesse fermarsi temporaneamente o saltare una giornata.
- Prima delle 08:45 (ora italiana Europe/Rome) esce subito con 0 letture Firestore, lasciando
  priorità ad Apps Script (~08:30).
- Dalle 08:45 in poi controlla `lastDailyReminderRunDate` dentro `rem_notify_config`:
    • Se Apps Script (o un giro precedente) ha già eseguito oggi -> esce subito senza duplicati.
    • Se `lastDailyReminderRunDate != today_iso` (Apps Script in pausa/bloccato) -> esegue il
      controllo completo dei promemoria (`__promemoria__` + `__macchina__`), invia Email
      (Gmail SMTP) + WhatsApp (CallMeBot) e salva il lock giornaliero su `rem_notify_config`.
"""

import calendar
from datetime import date, datetime, timedelta, timezone
from email.message import EmailMessage
import json
import os
import re
import smtplib
import sys
import time
from typing import Any, Dict, List, Optional, Tuple
import urllib.error
import urllib.parse
import urllib.request

DEFAULT_OWNER_UID = "UnFRruOuLTMCgy8ftX8AQEw8I4K3"
DEFAULT_PROJECT_ID = "gen-lang-client-0721850501"
DEFAULT_DATABASE_ID = "ai-studio-30a168e3-8158-474f-b9f2-f717d7220314"


def _last_sunday_utc(year: int, month: int, hour_utc: int) -> datetime:
    last_day = calendar.monthrange(year, month)[1]
    dt = datetime(year, month, last_day, hour_utc, 0, 0, tzinfo=timezone.utc)
    # Python weekday(): Mon=0 .. Sun=6
    offset = (dt.weekday() - 6) % 7
    return dt - timedelta(days=offset)


def now_europe_rome() -> datetime:
    try:
        from zoneinfo import ZoneInfo

        return datetime.now(ZoneInfo("Europe/Rome"))
    except Exception:
        now_utc = datetime.now(timezone.utc)
        dst_start = _last_sunday_utc(now_utc.year, 3, 1)
        dst_end = _last_sunday_utc(now_utc.year, 10, 1)
        offset_hours = 2 if dst_start <= now_utc < dst_end else 1
        return now_utc.astimezone(timezone(timedelta(hours=offset_hours)))


def normalize_iso(raw: Any) -> str:
    if not raw:
        return ""
    s = str(raw).strip()
    m_iso = re.match(r"^(\d{4})-(\d{2})-(\d{2})$", s)
    if m_iso:
        return f"{m_iso.group(1)}-{m_iso.group(2)}-{m_iso.group(3)}"
    m_it = re.match(r"^(\d{1,2})/(\d{1,2})/(\d{4})$", s)
    if m_it:
        return f"{m_it.group(3)}-{m_it.group(2).zfill(2)}-{m_it.group(1).zfill(2)}"
    return ""


def add_duration_to_iso(iso: str, years: float = 0, months: float = 0, days: float = 0) -> str:
    parts = iso.split("-")
    yr, mo, dy = int(parts[0]), int(parts[1]), int(parts[2])
    total_months = round((years or 0) * 12 + (months or 0))
    if total_months != 0:
        zero_month = (mo - 1) + total_months
        yr += zero_month // 12
        mo = (zero_month % 12) + 1
        max_days = calendar.monthrange(yr, mo)[1]
        dy = min(dy, max_days)
    target = date(yr, mo, dy)
    if days:
        target = target + timedelta(days=round(days))
    return target.strftime("%Y-%m-%d")


def is_non_deadline_document_reminder(r: Optional[Dict[str, Any]]) -> bool:
    if not isinstance(r, dict) or r.get("isQuick") or r.get("sourceCarDeadlineKey"):
        return False
    title = str(r.get("title") or "").strip()
    notes = str(r.get("notes") or "").strip()
    hay = f"{title} {notes}".lower()
    is_auto_created = bool(re.search(r"creato da documento:", notes, re.I) or r.get("sourceDocId"))
    is_anpr_hay = bool(
        re.search(
            r"\b(?:certificat[oi]\s+anagrafic[oi]|stato\s*di\s*famiglia|certificato\s*(?:di\s*)?residenza|certificato\s*contestuale)\b|\banpr\b",
            hay,
            re.I,
        )
    )
    is_exact_auto_anpr_title = bool(
        re.match(r"^certificato\s+anagrafic[oi]\s+anpr(?:\s+20\d{2})?$", title, re.I)
    )
    if (is_auto_created and is_anpr_hay) or is_exact_auto_anpr_title:
        return True
    if is_auto_created and re.search(
        r"\b(?:cedolino|busta\s*paga|buste\s*paga|prospetto\s*paga|statino\s*paga)\b",
        hay,
        re.I,
    ):
        return True
    return False


def init_firestore_reminders_client() -> Tuple[Any, Any, str]:
    import firebase_admin
    from firebase_admin import credentials, firestore

    sa_raw = os.environ.get("FIREBASE_SERVICE_ACCOUNT", "").strip()
    if not sa_raw:
        raise RuntimeError(
            "Secret FIREBASE_SERVICE_ACCOUNT mancante: impossibile avviare il failover promemoria."
        )
    sa_dict = json.loads(sa_raw)
    if not firebase_admin._apps:
        cred = credentials.Certificate(sa_dict)
        firebase_admin.initialize_app(
            cred, {"projectId": sa_dict.get("project_id", DEFAULT_PROJECT_ID)}
        )

    db_id = os.environ.get("FIRESTORE_DATABASE_ID", DEFAULT_DATABASE_ID).strip()
    db_client = firestore.client(database_id=db_id)

    owner_uid = os.environ.get("OWNER_UID", "").strip() or os.environ.get("FIREBASE_OWNER_UID", "").strip()
    if not owner_uid:
        try:
            sync_snap = db_client.collection("appMeta").document("gmailSyncState").get()
            if sync_snap.exists:
                owner_uid = str((sync_snap.to_dict() or {}).get("ownerUid", "")).strip()
        except Exception:
            pass
    if not owner_uid:
        try:
            meta_snap = db_client.collection("appMeta").document("owner").get()
            if meta_snap.exists:
                owner_uid = str((meta_snap.to_dict() or {}).get("ownerUid", "")).strip()
        except Exception:
            pass
    if not owner_uid:
        owner_uid = DEFAULT_OWNER_UID

    return db_client, firestore, owner_uid


def send_callmebot_whatsapp(phone: str, api_key: str, text_body: str) -> Dict[str, Any]:
    wa_url = (
        "https://api.callmebot.com/whatsapp.php?phone="
        + urllib.parse.quote(phone, safe="")
        + "&text="
        + urllib.parse.quote(text_body, safe="")
        + "&apikey="
        + urllib.parse.quote(api_key, safe="")
    )
    req = urllib.request.Request(wa_url, headers={"User-Agent": "Mozilla/5.0"})
    code = 0
    resp_text = ""
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            code = int(getattr(resp, "status", 200))
            resp_text = resp.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as err:
        code = int(err.code)
        try:
            resp_text = err.read().decode("utf-8", errors="replace")
        except Exception:
            resp_text = str(err)
    except Exception as exc:
        err_msg = f"Errore rete CallMeBot: {str(exc)[:180]}"
        return {
            "ok": False,
            "warning": f"ATTENZIONE WHATSAPP NON INVIATO ({err_msg})",
            "status_info": {"status": "error", "httpCode": 0, "message": err_msg},
        }

    print(f"Risposta CallMeBot HTTP {code}: {resp_text[:240]}")

    is_paused = code == 208 or bool(
        re.search(r"account\s+is\s*(?:<b>)?\s*paused|send\s+the\s+word\s*[\"'<>b]*\s*resume", resp_text, re.I)
    )
    is_err = (not is_paused) and (
        code < 200
        or code >= 300
        or bool(
            re.search(
                r"apikey\s+is\s+invalid|phone\s+number\s+is\s+not\s+valid|not\s+activated|cannot\s+send",
                resp_text,
                re.I,
            )
        )
    )

    if is_paused:
        url_m = re.search(r"https://wa\.me/[^\s\"'<>]+", resp_text, re.I)
        phone_m = re.search(r"to\s+your\s+bot\s*\(?\s*(\+[\d\s]{6,22})\s*\)?", resp_text, re.I)
        resume_url = url_m.group(0) if url_m else "https://wa.me/34644992698?text=Resume"
        resume_phone = phone_m.group(1).strip() if phone_m else "+34 644 99 26 98"
        pause_msg = (
            f"Account CallMeBot in pausa (HTTP {code}). "
            f'Invia "resume" al bot WhatsApp ({resume_phone}) e verifica da My Home.'
        )
        return {
            "ok": False,
            "warning": (
                f"ATTENZIONE WHATSAPP IN PAUSA (HTTP {code}): "
                f'CallMeBot richiede di inviare "resume" al bot {resume_phone} -> {resume_url}'
            ),
            "status_info": {
                "status": "paused",
                "httpCode": code,
                "message": pause_msg,
                "resumeUrl": resume_url,
                "resumePhone": resume_phone,
            },
        }

    if is_err:
        clean_err = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", resp_text)).strip()[:180]
        err_msg = f"Errore CallMeBot HTTP {code}" + (f": {clean_err}" if clean_err else ".")
        return {
            "ok": False,
            "warning": f"ATTENZIONE WHATSAPP NON INVIATO ({err_msg})",
            "status_info": {"status": "error", "httpCode": code, "message": err_msg},
        }

    return {
        "ok": True,
        "warning": "",
        "status_info": {
            "status": "ok",
            "httpCode": code,
            "message": "Bot WhatsApp CallMeBot attivo.",
        },
    }


def send_gmail_smtp_email(email_to: str, subject: str, body: str) -> bool:
    gmail_user = os.environ.get("GMAIL_USER", "").strip()
    gmail_pass = os.environ.get("GMAIL_APP_PASSWORD", "").strip().replace(" ", "")
    if not email_to or not gmail_user or not gmail_pass:
        print("Avviso Email NON inviato: GMAIL_USER / GMAIL_APP_PASSWORD o destinatario mancanti.")
        return False

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = gmail_user
    msg["To"] = email_to
    msg.set_content(body)
    with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=25) as smtp:
        smtp.login(gmail_user, gmail_pass)
        smtp.send_message(msg)
    return True


def main() -> None:
    force_run = os.environ.get("FORCE_REMINDERS", "").strip().lower() in ("1", "true", "yes")
    now_rome = now_europe_rome()
    today_iso = now_rome.strftime("%Y-%m-%d")

    if not force_run and (now_rome.hour, now_rome.minute) < (8, 45):
        print(
            f"Ora locale {now_rome.strftime('%H:%M')} Europe/Rome (< 08:45): "
            "attendo la finestra primaria di Google Apps Script (~08:30). 0 letture Firestore."
        )
        return

    db_client, fb_firestore, owner_uid = init_firestore_reminders_client()
    user_ref = db_client.collection("users").document(owner_uid)
    articles_col = user_ref.collection("homeArticles")
    cfg_ref = articles_col.document("rem_notify_config")

    # 1) Controllo veloce anti-duplicato su rem_notify_config (1 sola lettura Firestore)
    cfg_snap = cfg_ref.get()
    cfg_exists = cfg_snap.exists
    cfg_obj: Dict[str, Any] = {}
    if cfg_exists:
        raw_cfg = str((cfg_snap.to_dict() or {}).get("manualExtractText", "") or "{}")
        try:
            parsed_cfg = json.loads(raw_cfg)
            if isinstance(parsed_cfg, dict):
                cfg_obj = parsed_cfg
        except Exception:
            cfg_obj = {}

    if not force_run and cfg_obj.get("lastDailyReminderRunDate") == today_iso:
        src = cfg_obj.get("lastDailyReminderSource") or "motore primario"
        print(
            f"Promemoria giornalieri già eseguiti oggi ({today_iso}) da '{src}': "
            "nessuna notifica duplicata (1 lettura Firestore)."
        )
        return

    print(
        f"Failover promemoria attivo alle {now_rome.strftime('%H:%M')} Europe/Rome ({today_iso}): "
        "carico promemoria e dati auto da Firestore..."
    )

    from google.cloud.firestore_v1.base_query import FieldFilter

    docs = list(
        articles_col.where(
            filter=FieldFilter("room", "in", ["__promemoria__", "__macchina__"])
        ).stream()
    )

    live_reminders: List[Tuple[Any, Dict[str, Any]]] = []
    firestore_email = ""
    firestore_phone = ""
    firestore_callmebot_key = ""
    car_current_km = 0
    car_battery_capacity_pct: Optional[float] = None

    for snap in docs:
        doc_id = snap.id
        fields = snap.to_dict() or {}
        room = str(fields.get("room", "") or "")
        specs = str(fields.get("specs", "") or "")
        raw_json = str(fields.get("manualExtractText", "") or "")

        if doc_id == "rem_notify_config":
            cfg_exists = True
            try:
                parsed_cfg = json.loads(raw_json or "{}")
                if isinstance(parsed_cfg, dict):
                    cfg_obj = parsed_cfg
                if cfg_obj.get("defaultEmail"):
                    firestore_email = str(cfg_obj["defaultEmail"]).strip()
                if cfg_obj.get("whatsappPhone"):
                    firestore_phone = re.sub(r"[^\d]", "", str(cfg_obj["whatsappPhone"]))
                if cfg_obj.get("callmebotApiKey"):
                    firestore_callmebot_key = str(cfg_obj["callmebotApiKey"]).strip()
            except Exception:
                pass
            continue

        if room == "__macchina__":
            km_match = re.search(r"(?:^|\|)KM:(\d+)", specs)
            if km_match:
                km_val = int(km_match.group(1))
                if km_val > car_current_km:
                    car_current_km = km_val
            if doc_id == "car_profile_ea218es" and raw_json:
                try:
                    car_extra = json.loads(raw_json)
                    if isinstance(car_extra.get("batteryCapacityPct"), (int, float)):
                        car_battery_capacity_pct = float(car_extra["batteryCapacityPct"])
                except Exception:
                    pass
            continue

        if room == "__promemoria__":
            try:
                parsed_rem = json.loads(raw_json) if raw_json else None
            except Exception:
                parsed_rem = None
            if isinstance(parsed_rem, dict):
                if not parsed_rem.get("title") and fields.get("name"):
                    parsed_rem["title"] = str(fields["name"])
                if is_non_deadline_document_reminder(parsed_rem):
                    print(
                        f'Ignorato documento non scadenzario in __promemoria__: "{parsed_rem.get("title", doc_id)}"'
                    )
                    continue
                live_reminders.append((snap.reference, parsed_rem))

    if not force_run and cfg_obj.get("lastDailyReminderRunDate") == today_iso:
        print(f"Promemoria già completati in parallelo per {today_iso}: uscita senza duplicati.")
        return

    email_to = (
        os.environ.get("REMINDERS_EMAIL_TO", "").strip()
        or firestore_email
        or os.environ.get("GMAIL_USER", "").strip()
    ).strip()
    wa_phone = re.sub(
        r"[^\d]",
        "",
        os.environ.get("CALLMEBOT_PHONE", "").strip() or firestore_phone,
    )
    callmebot_key = (
        os.environ.get("CALLMEBOT_API_KEY", "").strip() or firestore_callmebot_key
    ).strip()

    today_date = datetime.strptime(today_iso, "%Y-%m-%d").date()

    email_alerts: List[str] = []
    whatsapp_alerts: List[str] = []
    alerted_email_refs: List[Tuple[Any, Dict[str, Any]]] = []
    alerted_wa_refs: List[Tuple[Any, Dict[str, Any]]] = []

    for doc_ref, r in live_reminders:
        if r.get("completed") or r.get("notifyEnabled") is False:
            continue
        if not force_run and r.get("lastNotifiedDate") == today_iso:
            continue

        title = str(r.get("title", "Promemoria") or "Promemoria")
        if r.get("isQuick"):
            quick_due_iso = (
                normalize_iso(r.get("customEndDate"))
                or normalize_iso(r.get("alertStartDate"))
                or normalize_iso(r.get("startDate"))
                or today_iso
            )
            is_repeat_daily = bool(r.get("repeatDaily"))
            quick_lead_days = (
                max(0, int(r.get("leadDays") or 0))
                if is_repeat_daily
                else max(1, int(r.get("leadDays") or 0))
            )
            quick_start_iso = (
                normalize_iso(r.get("alertStartDate")) or quick_due_iso
                if is_repeat_daily
                else add_duration_to_iso(
                    quick_due_iso, 0, -float(r.get("leadMonths") or 0), -float(quick_lead_days)
                )
            )
            if today_iso < quick_start_iso:
                continue
            quick_due_date = datetime.strptime(quick_due_iso, "%Y-%m-%d").date()
            quick_diff_days = (quick_due_date - today_date).days
            if is_repeat_daily:
                quick_status = "ogni giorno"
            elif quick_diff_days < 0:
                quick_status = f"SCADUTO da {abs(quick_diff_days)} gg"
            elif quick_diff_days == 0:
                quick_status = "SCADE OGGI"
            elif quick_diff_days == 1:
                quick_status = "SCADE DOMANI"
            else:
                quick_status = f"tra {quick_diff_days} gg"
            due_time = str(r.get("dueTime") or "").strip()
            quick_time_note = f" ore {due_time}" if due_time else ""
            notes = str(r.get("notes") or "").strip()
            quick_notes_part = f" — {notes}" if notes else ""
            quick_line = (
                f"• [{quick_status}] {title} ({quick_due_iso}{quick_time_note})"
                f"{quick_notes_part}"
            )
            if r.get("notifyEmail") is not False:
                email_alerts.append(quick_line)
                alerted_email_refs.append((doc_ref, r))
            if r.get("notifyWhatsapp") is True:
                whatsapp_alerts.append(quick_line)
                alerted_wa_refs.append((doc_ref, r))
            continue

        start_iso = normalize_iso(r.get("startDate")) or today_iso
        due_iso = normalize_iso(r.get("customEndDate")) or add_duration_to_iso(
            start_iso,
            float(r.get("durationYears") or 0),
            float(r.get("durationMonths") or 0),
            float(r.get("durationDays") or 0),
        )
        raw_lead_months = max(0.0, float(r.get("leadMonths") or 0))
        raw_lead_days = max(0.0, float(r.get("leadDays") or 0))
        effective_lead_days = 1.0 if raw_lead_months == 0.0 and raw_lead_days == 0.0 else raw_lead_days
        warning_start_iso = add_duration_to_iso(
            due_iso,
            0,
            -raw_lead_months,
            -effective_lead_days,
        )

        due_date = datetime.strptime(due_iso, "%Y-%m-%d").date()
        diff_days = (due_date - today_date).days

        is_km_warning = False
        is_km_overdue = False
        km_note = ""
        interval_km = float(r.get("intervalKm") or 0)
        if r.get("trackKm") and interval_km > 0 and car_current_km > 0:
            raw_start_km = r.get("startKm")
            base_km = float(raw_start_km) if isinstance(raw_start_km, (int, float)) else float(car_current_km)
            km_elapsed = max(0, round(car_current_km - base_km))
            km_remaining = round(interval_km - km_elapsed)
            km_pct = (km_elapsed / interval_km) * 100.0
            is_km_overdue = km_remaining <= 0
            is_km_warning = km_pct >= 85.0 or km_remaining <= 1500
            km_note = f" · {km_elapsed}/{int(interval_km)} km"

        is_overdue = diff_days < 0 or is_km_overdue
        is_in_window = today_iso >= warning_start_iso or is_km_warning or is_overdue
        if not is_in_window:
            continue

        cap_pct = (
            r.get("capacityPct")
            if isinstance(r.get("capacityPct"), (int, float))
            else (
                car_battery_capacity_pct
                if re.search(r"batteria", title, re.I) and car_battery_capacity_pct is not None
                else None
            )
        )
        cap_note = f" · Capacità: {cap_pct:g}%" if cap_pct is not None else ""

        if diff_days < 0:
            status_label = f"SCADUTO da {abs(diff_days)} gg"
        elif diff_days == 0:
            status_label = "SCADE OGGI"
        else:
            status_label = f"mancano {diff_days} gg"

        line = f"• {title} — {due_iso} ({status_label}){km_note}{cap_note}"
        if r.get("notifyEmail") is not False:
            email_alerts.append(line)
            alerted_email_refs.append((doc_ref, r))
        if r.get("notifyWhatsapp") is True:
            whatsapp_alerts.append(line)
            alerted_wa_refs.append((doc_ref, r))

    whatsapp_warning = ""
    whatsapp_status_info: Optional[Dict[str, Any]] = None
    wa_sent_ok = False
    email_sent_ok = False

    if whatsapp_alerts:
        if not wa_phone or not callmebot_key:
            whatsapp_warning = (
                "WhatsApp non inviato: numero o API Key CallMeBot mancanti "
                "(configurali in Canali Avviso o Secrets GitHub)."
            )
            whatsapp_status_info = {
                "status": "error",
                "httpCode": 0,
                "message": whatsapp_warning,
            }
        else:
            wa_body = (
                f"*My Home — Promemoria ({today_iso})*\n\n"
                + "\n".join(whatsapp_alerts)
                + "\n\nhttps://mauriziominieri.github.io/my-home/"
            )
            if len(wa_body) > 1400:
                wa_body = wa_body[:1397] + "..."
            wa_res = send_callmebot_whatsapp(wa_phone, callmebot_key, wa_body)
            wa_sent_ok = bool(wa_res.get("ok"))
            whatsapp_warning = str(wa_res.get("warning") or "")
            whatsapp_status_info = wa_res.get("status_info")
    else:
        print("Nessun promemoria in finestra di avviso per WhatsApp oggi.")

    if email_alerts or whatsapp_warning:
        sections: List[str] = []
        if email_alerts:
            sections.append(
                f"Promemoria giornalieri My Home ({today_iso}):\n\n" + "\n".join(email_alerts)
            )
        if whatsapp_warning:
            sections.append(f"⚠️ {whatsapp_warning}")
        sections.append(
            "Apri https://mauriziominieri.github.io/my-home/ per gestire o verificare lo stato WhatsApp."
        )
        subject = (
            f"[My Home] {len(email_alerts)} scadenze in corso"
            + (" (WhatsApp in pausa)" if whatsapp_warning else "")
            if email_alerts
            else "[My Home] Azione richiesta: bot WhatsApp CallMeBot da riattivare"
        )
        try:
            email_sent_ok = send_gmail_smtp_email(email_to, subject, "\n\n".join(sections))
            if email_sent_ok:
                print(f"Email promemoria inviata via failover SMTP a {email_to} ({len(email_alerts)} voci).")
        except Exception as mail_exc:
            print(f"Errore invio Email failover promemoria: {mail_exc}")
    else:
        print("Nessun promemoria in finestra di avviso per Email oggi.")

    # Aggiorna rem_notify_config con il lock giornaliero condiviso
    next_cfg = dict(cfg_obj)
    if not next_cfg.get("defaultEmail") and email_to:
        next_cfg["defaultEmail"] = email_to
    if not next_cfg.get("whatsappPhone") and wa_phone:
        next_cfg["whatsappPhone"] = wa_phone

    sent_count = (len(email_alerts) if email_sent_ok else 0) + (
        len(whatsapp_alerts) if wa_sent_ok else 0
    )
    next_cfg["lastDailyReminderRunDate"] = today_iso
    next_cfg["lastDailyReminderRunAt"] = int(time.time() * 1000)
    next_cfg["lastDailyReminderSource"] = (
        "github-actions-manual" if force_run else "github-actions-failover"
    )
    next_cfg["lastDailyReminderSentCount"] = sent_count

    if whatsapp_status_info:
        next_cfg["whatsappBotStatus"] = whatsapp_status_info["status"]
        next_cfg["whatsappBotStatusMessage"] = str(whatsapp_status_info.get("message", ""))[:300]
        next_cfg["whatsappBotLastCheckedAt"] = int(time.time() * 1000)
        if whatsapp_status_info["status"] == "ok":
            next_cfg.pop("whatsappBotResumeUrl", None)
            next_cfg.pop("whatsappBotResumePhone", None)
            next_cfg.pop("whatsappBotLastErrorHttp", None)
        else:
            next_cfg["whatsappBotLastErrorHttp"] = int(whatsapp_status_info.get("httpCode", 0))
            if whatsapp_status_info.get("resumeUrl"):
                next_cfg["whatsappBotResumeUrl"] = str(whatsapp_status_info["resumeUrl"])[:200]
            if whatsapp_status_info.get("resumePhone"):
                next_cfg["whatsappBotResumePhone"] = str(whatsapp_status_info["resumePhone"])[:40]

    serialized_cfg = json.dumps(next_cfg, ensure_ascii=False)[:12000]
    if cfg_exists:
        cfg_ref.update({"manualExtractText": serialized_cfg})
    else:
        cfg_ref.set(
            {
                "ownerId": owner_uid,
                "name": "Configurazione Notifiche Promemoria",
                "brand": "Sistema",
                "model": "Notifiche",
                "category": "altro",
                "room": "__promemoria__",
                "familyWarranty": bool(next_cfg.get("autoEmailOnOpen", False)),
                "specs": (
                    f"MAIL:{str(next_cfg.get('defaultEmail', ''))[:80]}"
                    f"|WA:{str(next_cfg.get('whatsappPhone', ''))[:24]}"
                )[:240],
                "manualExtractText": serialized_cfg,
                "createdAt": fb_firestore.SERVER_TIMESTAMP,
            }
        )

    # Aggiorna lastNotifiedDate sui promemoria effettivamente notificati oggi
    notified_by_path: Dict[str, Tuple[Any, Dict[str, Any]]] = {}
    if email_sent_ok:
        for doc_ref, rem in alerted_email_refs:
            notified_by_path[doc_ref.path] = (doc_ref, rem)
    if wa_sent_ok:
        for doc_ref, rem in alerted_wa_refs:
            notified_by_path[doc_ref.path] = (doc_ref, rem)

    for doc_ref, rem in notified_by_path.values():
        if rem.get("lastNotifiedDate") == today_iso:
            continue
        try:
            updated_rem = dict(rem)
            updated_rem["lastNotifiedDate"] = today_iso
            doc_ref.update({"manualExtractText": json.dumps(updated_rem, ensure_ascii=False)[:12000]})
        except Exception as exc:
            print(f"Nota aggiornamento lastNotifiedDate ({doc_ref.id}): {exc}")

    print(
        f"Controllo promemoria completato ({today_iso}): "
        f"email={len(email_alerts) if email_sent_ok else 0}, "
        f"whatsapp={len(whatsapp_alerts) if wa_sent_ok else 0}."
    )


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"Errore failover promemoria giornalieri: {exc}", file=sys.stderr)
        sys.exit(1)
