"""
my-home — Sync automatico Gmail INBOX 24/7 -> Firebase Firestore
(Eseguito ogni 30 minuti tramite GitHub Actions: .github/workflows/sync-gmail-consumi-bollette-tariffe.yml)

COSA FA QUESTO SCRIPT:
1. CONSUMI GIORNALIERI kWh (e-distribuzione):
   - Cerca in INBOX le email "Dettaglio curve di carico" (mittenti: notifichemailped@enel.com,
     e-distribuzione.it, e-distribuzione.com) con allegati .csv o .zip.
   - Calcola le fasce ARERA (F1, F2, F3), totale kWh e picco kW e salva i giorni mancanti
     su Firestore (`energyReadings`).
   - Sposta nel Cestino SOLO le email "Dettaglio curve di carico" già salvate.

2. BOLLETTE LUCE, ACQUA E TARI (MULTI-FORMATO):
   - Cerca in INBOX le email di bollette:
       • Luce (Edison Energia da fatturazione.edison@intesa.it / edisonenergia.it, anche PDF non dettagliato;
         Octopus Energy dal 2027, più Enel, Plenitude, ENGIE, Sorgenia)
       • Acqua (AcegasApsAmga / Servizio Idrico)
       • TARI / Tassa Rifiuti (AcegasApsAmga / Comune)
   - Supporta QUALSIASI formato inviino i fornitori:
       • Allegati PDF originali (inclusi dentro archivi .zip)
       • Allegati CSV / TSV, XML (FatturaPA), TXT, JSON, HTML (anche dentro .zip)
       • Testo/HTML del corpo email se il fornitore non allega file
     Se la bolletta arriva in formato non-PDF (es. CSV/XML/TXT/email), genera comunque
     un PDF riepilogativo leggibile e lo archivia nel Vault Firestore (`vaultFiles`), così
     risulta subito apribile e scaricabile nella sezione Bollette dell'app.
   - Le email delle bollette NON vengono MAI spostate nel Cestino.

3. AVVISI IMMEDIATI EMAIL + WHATSAPP:
   - Ogni volta che viene importata almeno una NUOVA bolletta (Luce, Acqua o TARI),
     invia subito una notifica riepilogativa sia via Email (Gmail SMTP) sia su WhatsApp
     (CallMeBot, usando i secrets CALLMEBOT_PHONE / CALLMEBOT_API_KEY o la config in app).

4. CONVIENE LASCIARLO ATTIVO INSIEME A `apps-script/sync_consumi_edistribuzione.js`? SÌ (consigliato):
   - Nessun conflitto né duplicati sui consumi kWh: entrambi controllano le sole date più
     recenti dell'ultima già salvata su `energyReadings`; il primo che legge l'email dalla
     INBOX salva i dati e la sposta nel Cestino, mentre l'altro non trova nulla (0 scritture).
   - Lasciarli entrambi attivi offre doppia sicurezza sui consumi giornalieri (Apps Script
     è più puntuale ogni 10 min e non usa App Password IMAP, mentre questo script su GitHub
     Actions gira ogni 30 min come backup kWh ed è indispensabile per bollette, Vault PDF e avvisi;
     su repository GitHub pubblico i minuti di GitHub Actions sono gratuiti e illimitati).
"""

import base64
import csv
import email
import gzip
import hashlib
import hmac
import html as html_lib
import imaplib
import io
import json
import os
import re
import smtplib
import sys
import textwrap
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from datetime import datetime, timezone
from email.header import decode_header
from email.message import EmailMessage
from email.utils import parsedate_to_datetime
from typing import Any, Dict, List, Optional, Tuple

POD_CODE = os.environ.get("POD_CODE", "IT001E11251419")
TARIFF_EUR_PER_KWH = float(os.environ.get("TARIFF_EUR_PER_KWH", "0.24"))

IT_MONTHS_SHORT: Dict[str, str] = {
    "GEN": "01", "GENNAIO": "01",
    "FEB": "02", "FEBBRAIO": "02",
    "MAR": "03", "MARZO": "03",
    "APR": "04", "APRILE": "04",
    "MAG": "05", "MAGGIO": "05",
    "GIU": "06", "GIUGNO": "06",
    "LUG": "07", "LUGLIO": "07",
    "AGO": "08", "AGOSTO": "08",
    "SET": "09", "SETT": "09", "SETTEMBRE": "09",
    "OTT": "10", "OTTOBRE": "10",
    "NOV": "11", "NOVEMBRE": "11",
    "DIC": "12", "DICEMBRE": "12",
}

IT_MONTHS_DISPLAY = [
    "Gen", "Feb", "Mar", "Apr", "Mag", "Giu",
    "Lug", "Ago", "Set", "Ott", "Nov", "Dic",
]


def is_valid_pdf_bytes(raw: Optional[bytes]) -> bool:
    """Verifica che il payload inizi con l'intestazione binaria reale %PDF- (scarta HTML/testo/altro)."""
    if not raw or len(raw) < 8:
        return False
    return raw.lstrip().startswith(b"%PDF-")


def decode_mime_header(raw_val: Optional[str]) -> str:
    if not raw_val:
        return ""
    parts: List[str] = []
    for chunk, charset in decode_header(raw_val):
        if isinstance(chunk, bytes):
            enc = charset or "utf-8"
            try:
                parts.append(chunk.decode(enc, errors="replace"))
            except LookupError:
                parts.append(chunk.decode("utf-8", errors="replace"))
        else:
            parts.append(str(chunk))
    return "".join(parts).strip()


def decode_text_bytes(raw: bytes) -> str:
    for enc in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            continue
    return raw.decode("utf-8", errors="replace")


def clean_html_to_text(raw_html: str) -> str:
    txt = re.sub(r"<script[^>]*>.*?</script>", " ", raw_html, flags=re.IGNORECASE | re.DOTALL)
    txt = re.sub(r"<style[^>]*>.*?</style>", " ", txt, flags=re.IGNORECASE | re.DOTALL)
    txt = re.sub(r"<(?:br|p|div|tr|li|h\d)[^>]*>", "\n", txt, flags=re.IGNORECASE)
    txt = re.sub(r"<[^>]+>", " ", txt)
    txt = html_lib.unescape(txt)
    lines = [re.sub(r"[ \t]+", " ", ln).strip() for ln in txt.splitlines()]
    return "\n".join(ln for ln in lines if ln)


def extract_xml_text(raw_xml: str) -> str:
    """Estrae campi leggibili da XML generici e da FatturaPA elettronica."""
    # Rimuove eventuali byte non XML (es. busta .p7m semplice) prima della prima '<'
    first_lt = raw_xml.find("<")
    last_gt = raw_xml.rfind(">")
    candidate = raw_xml[first_lt : last_gt + 1] if first_lt != -1 and last_gt > first_lt else raw_xml
    try:
        root = ET.fromstring(candidate)
    except ET.ParseError:
        stripped = re.sub(r"<[^>]+>", " ", candidate)
        return re.sub(r"\s+", " ", html_lib.unescape(stripped)).strip()

    lines: List[str] = []
    for elem in root.iter():
        tag = elem.tag.split("}")[-1]
        val = (elem.text or "").strip()
        if not val:
            continue
        low_tag = tag.lower()
        if low_tag in (
            "numero",
            "data",
            "importototaledocumento",
            "denominazione",
            "descrizione",
            "quantita",
            "unitamisura",
            "prezzototale",
            "datascadenzapagamento",
            "datainizioperiodo",
            "datafineperiodo",
            "importopagamento",
            "causale",
        ):
            lines.append(f"{tag}: {val}")
        else:
            lines.append(val)
    return "\n".join(lines)


def build_summary_pdf_bytes(title: str, lines: List[str]) -> bytes:
    """
    Genera un PDF valido (%PDF-1.4) leggibile da qualsiasi viewer e da pypdf/pdfjs,
    usato quando il fornitore invia una bolletta in formato non-PDF (CSV/XML/TXT/Email).
    """

    def _pdf_safe(s: str) -> str:
        s = (
            s.replace("€", "EUR")
            .replace("–", "-")
            .replace("—", "-")
            .replace("’", "'")
            .replace("‘", "'")
            .replace("“", '"')
            .replace("”", '"')
            .replace("³", "3")
        )
        encoded = s.encode("cp1252", errors="replace").decode("cp1252", errors="replace")
        return encoded.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")

    wrapped: List[str] = []
    for ln in lines:
        clean_ln = re.sub(r"\s+", " ", str(ln or "")).strip()
        if not clean_ln:
            wrapped.append("")
            continue
        wrapped.extend(textwrap.wrap(clean_ln, width=88, break_long_words=True, break_on_hyphens=False))

    lines_per_page = 46
    pages_lines: List[List[str]] = [
        wrapped[i : i + lines_per_page] for i in range(0, max(1, len(wrapped)), lines_per_page)
    ]

    # Oggetti PDF: 1=Catalog, 2=Pages, 3=Font, poi per ogni pagina (Page + Content)
    objects: List[bytes] = []
    objects.append(b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n")
    page_ids = [4 + idx * 2 for idx in range(len(pages_lines))]
    kids_str = " ".join(f"{pid} 0 R" for pid in page_ids)
    objects.append(f"2 0 obj\n<< /Type /Pages /Kids [{kids_str}] /Count {len(page_ids)} >>\nendobj\n".encode("ascii"))
    objects.append(b"3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n")

    for p_idx, p_lines in enumerate(pages_lines):
        page_obj_id = 4 + p_idx * 2
        content_obj_id = page_obj_id + 1
        stream_cmds: List[str] = ["BT", "/F1 13 Tf", "42 795 Td"]
        if p_idx == 0:
            stream_cmds.append(f"({_pdf_safe(title[:90])}) Tj")
            stream_cmds.append("0 -22 Td")
            stream_cmds.append("/F1 9.5 Tf")
        else:
            stream_cmds.append("/F1 9.5 Tf")
            stream_cmds.append(f"({_pdf_safe(title[:70])} (pag. {p_idx + 1})) Tj")
            stream_cmds.append("0 -20 Td")

        for ln in p_lines:
            stream_cmds.append(f"({_pdf_safe(ln)}) Tj")
            stream_cmds.append("0 -15 Td")
        stream_cmds.append("ET")
        stream_bytes = "\n".join(stream_cmds).encode("cp1252", errors="replace")

        objects.append(
            f"{page_obj_id} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] "
            f"/Resources << /Font << /F1 3 0 R >> >> /Contents {content_obj_id} 0 R >>\nendobj\n".encode("ascii")
        )
        objects.append(
            f"{content_obj_id} 0 obj\n<< /Length {len(stream_bytes)} >>\nstream\n".encode("ascii")
            + stream_bytes
            + b"\nendstream\nendobj\n"
        )

    out = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets: List[int] = [0]
    for obj in objects:
        offsets.append(len(out))
        out.extend(obj)

    xref_pos = len(out)
    out.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    out.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    out.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii")
    )
    return bytes(out)


def parse_it_float(raw: Optional[str]) -> float:
    if not raw:
        return 0.0
    cleaned = str(raw).strip().replace('"', "").replace("€", "").replace(" ", "")
    if "," in cleaned and "." in cleaned:
        if cleaned.rfind(",") > cleaned.rfind("."):
            cleaned = cleaned.replace(".", "").replace(",", ".")
        else:
            cleaned = cleaned.replace(",", "")
    elif "," in cleaned:
        cleaned = cleaned.replace(",", ".")
    try:
        val = float(cleaned)
        return val if val >= 0 else 0.0
    except ValueError:
        return 0.0


def normalize_bill_identity(value: str) -> str:
    return re.sub(r"[^a-z0-9]", "", str(value or "").lower())


def normalize_date(raw: Optional[str], prefer_mdy: bool = False) -> Optional[str]:
    if not raw:
        return None
    cleaned = raw.strip().replace('"', "").split(" ")[0]
    today = datetime.now(timezone.utc).date()

    def _valid_iso(y: int, m: int, d: int) -> Optional[str]:
        try:
            dt = datetime(y, m, d).date()
            if dt <= today:
                return dt.strftime("%Y-%m-%d")
        except ValueError:
            pass
        return None

    m = re.match(r"^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$", cleaned)
    if m:
        return _valid_iso(int(m.group(1)), int(m.group(2)), int(m.group(3)))
    m = re.match(r"^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$", cleaned)
    if m:
        p1, p2, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
        if prefer_mdy:
            return _valid_iso(y, p1, p2) or _valid_iso(y, p2, p1)
        return _valid_iso(y, p2, p1) or _valid_iso(y, p1, p2)
    m = re.match(r"^(\d{4})(\d{2})(\d{2})$", cleaned)
    if m:
        return _valid_iso(int(m.group(1)), int(m.group(2)), int(m.group(3)))
    return None


def get_arera_band(iso_date: str, hour: int) -> str:
    """Calcola fascia ARERA (F1, F2, F3) in base al giorno della settimana e all'ora (0-23)."""
    dt = datetime.strptime(iso_date, "%Y-%m-%d")
    weekday = dt.weekday()  # 0=Lun .. 5=Sab, 6=Dom
    if weekday == 6:
        return "F3"
    if weekday == 5:
        return "F2" if 7 <= hour < 23 else "F3"
    if 8 <= hour < 19:
        return "F1"
    if (7 <= hour < 8) or (19 <= hour < 23):
        return "F2"
    return "F3"


def parse_csv_content(text: str) -> List[Dict[str, Any]]:
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    if len(lines) < 2:
        return []

    delimiter = ";" if lines[0].count(";") >= lines[0].count(",") else ","
    for ln in lines[:10]:
        if ln.count(";") >= 10:
            delimiter = ";"
            break

    results: List[Dict[str, Any]] = []
    reader = list(csv.reader(lines, delimiter=delimiter))

    mdy_votes = 0
    dmy_votes = 0
    for row in reader:
        for idx in range(min(3, len(row))):
            cleaned = row[idx].strip().replace('"', "").split(" ")[0]
            m = re.match(r"^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$", cleaned)
            if m:
                p1, p2 = int(m.group(1)), int(m.group(2))
                if p1 > 12:
                    dmy_votes += 1
                elif p2 > 12:
                    mdy_votes += 1
    prefer_mdy = mdy_votes > dmy_votes

    for row in reader:
        if len(row) < 2:
            continue

        date_idx = -1
        iso = None
        for idx in range(min(3, len(row))):
            cand = normalize_date(row[idx], prefer_mdy=prefer_mdy)
            if cand:
                date_idx = idx
                iso = cand
                break

        if not iso or date_idx == -1:
            continue

        value_cells = row[date_idx + 1 :]
        if len(value_cells) >= 24:
            is_hourly = len(value_cells) < 48
            f1 = 0.0
            f2 = 0.0
            f3 = 0.0
            max_slot = 0.0

            for slot_idx, cell in enumerate(value_cells[:96]):
                val = parse_it_float(cell)
                if val > max_slot:
                    max_slot = val
                hour = slot_idx if is_hourly else min(23, slot_idx // 4)
                band = get_arera_band(iso, hour)
                if band == "F1":
                    f1 += val
                elif band == "F2":
                    f2 += val
                else:
                    f3 += val

            f1 = round(f1, 2)
            f2 = round(f2, 2)
            f3 = round(f3, 2)
            tot = round(f1 + f2 + f3, 2)
            peak_kw = round(min(6.0, max_slot if is_hourly else max_slot * 4.0), 2)

            results.append(
                {
                    "date": iso,
                    "f1Kwh": f1,
                    "f2Kwh": f2,
                    "f3Kwh": f3,
                    "totalKwh": tot,
                    "peakKw": peak_kw,
                }
            )
        else:
            nums = [parse_it_float(c) for c in value_cells if c.strip()]
            if not nums:
                continue
            if len(nums) >= 3:
                f1, f2, f3 = round(nums[0], 2), round(nums[1], 2), round(nums[2], 2)
                tot = round(f1 + f2 + f3, 2)
            else:
                f1, f2, f3 = 0.0, 0.0, round(nums[0], 2)
                tot = f3
            results.append(
                {
                    "date": iso,
                    "f1Kwh": f1,
                    "f2Kwh": f2,
                    "f3Kwh": f3,
                    "totalKwh": tot,
                    "peakKw": 0.0,
                }
            )

    if not results:
        print(f"DEBUG prime 2 righe CSV non riconosciute: {lines[:2]}")

    return results


def open_gmail_inbox_imap() -> Optional[imaplib.IMAP4_SSL]:
    gmail_user = os.environ.get("GMAIL_USER", "").strip()
    gmail_pass = os.environ.get("GMAIL_APP_PASSWORD", "").strip().replace(" ", "")
    if not gmail_user or not gmail_pass:
        return None
    mail = imaplib.IMAP4_SSL("imap.gmail.com", timeout=30)
    mail.login(gmail_user, gmail_pass)
    return mail


def imap_search_union(
    mail: imaplib.IMAP4_SSL, queries: List[str], max_results: int = 25
) -> List[bytes]:
    """Esegue più query IMAP semplici in INBOX e restituisce gli ID univoci più recenti."""
    seen: set[bytes] = set()
    ordered: List[bytes] = []
    mail.select("INBOX")
    for q in queries:
        try:
            status, data = mail.search(None, q)
            if status != "OK" or not data or not data[0]:
                continue
            for mid in data[0].split()[-max_results:]:
                if mid not in seen:
                    seen.add(mid)
                    ordered.append(mid)
        except Exception as exc:
            print(f"Nota ricerca IMAP '{q}': {exc}")
    ordered.sort(key=lambda x: int(x) if x.isdigit() else 0)
    return ordered[-max_results:]


def parse_csv_messages(
    mail: imaplib.IMAP4_SSL, msg_ids: List[bytes]
) -> Dict[bytes, List[Dict[str, Any]]]:
    if not msg_ids:
        print("Nessuna email 'Dettaglio curve di carico' trovata nella INBOX.")
        return {}

    print(f"Trovate {len(msg_ids)} email di e-distribuzione / Enel.")
    readings_by_msg: Dict[bytes, List[Dict[str, Any]]] = {}

    for msg_id in msg_ids:
        _, msg_data = mail.fetch(msg_id, "(RFC822)")
        if not msg_data or not isinstance(msg_data[0], tuple):
            continue
        msg = email.message_from_bytes(msg_data[0][1])
        msg_readings: List[Dict[str, Any]] = []

        for part in msg.walk():
            if part.get_content_maintype() == "multipart":
                continue
            filename = decode_mime_header(part.get_filename()).strip().lower()
            if not filename:
                continue

            try:
                payload = part.get_payload(decode=True)
                if not payload:
                    continue

                if filename.endswith(".csv"):
                    print(f"Elaborazione allegato CSV consumi: {filename}")
                    msg_readings.extend(parse_csv_content(decode_text_bytes(payload)))
                elif filename.endswith(".zip"):
                    print(f"Elaborazione allegato ZIP consumi: {filename}")
                    with zipfile.ZipFile(io.BytesIO(payload)) as zf:
                        for name in zf.namelist():
                            if name.lower().endswith(".csv"):
                                msg_readings.extend(parse_csv_content(decode_text_bytes(zf.read(name))))
            except Exception as exc:
                print(f"Allegato CSV/ZIP '{filename}' ignorato senza errori: {exc}")
                continue

        if msg_readings:
            readings_by_msg[msg_id] = msg_readings

    return readings_by_msg


def delete_processed_emails(mail: Optional[imaplib.IMAP4_SSL], msg_ids: List[bytes]) -> None:
    if not mail:
        return
    try:
        if msg_ids:
            for msg_id in msg_ids:
                mail.store(msg_id, "+X-GM-LABELS", "\\Trash")
                mail.store(msg_id, "+FLAGS", "\\Deleted")
            mail.expunge()
            print(f"Eliminate {len(msg_ids)} email e-distribuzione elaborate dalla INBOX (spostate nel Cestino).")
    finally:
        try:
            mail.logout()
        except Exception:
            pass


def _extract_pdf_text_bytes(pdf_bytes: bytes, max_pages: int = 6) -> str:
    if not is_valid_pdf_bytes(pdf_bytes):
        return ""
    try:
        from pypdf import PdfReader
    except ImportError:
        return ""
    try:
        reader = PdfReader(io.BytesIO(pdf_bytes))
        return "\n".join((page.extract_text() or "") for page in reader.pages[:max_pages])
    except Exception:
        return ""


def _parse_text_source_entry(
    raw_bytes: bytes, raw_name: str, content_type: str
) -> Optional[Dict[str, Any]]:
    lower_name = (raw_name or "").lower()
    lower_ct = (content_type or "").lower()

    if lower_name.endswith(".pdf") or lower_ct == "application/pdf":
        if is_valid_pdf_bytes(raw_bytes):
            txt = _extract_pdf_text_bytes(raw_bytes)
            if txt.strip():
                return {
                    "format": "pdf",
                    "file_name": raw_name or "bolletta.pdf",
                    "text": txt,
                    "pdf_bytes": raw_bytes,
                }
        return None

    if lower_name.endswith((".xml", ".p7m")) or "xml" in lower_ct:
        xml_txt = extract_xml_text(decode_text_bytes(raw_bytes))
        if xml_txt.strip():
            return {
                "format": "xml",
                "file_name": raw_name or "fattura.xml",
                "text": xml_txt,
                "pdf_bytes": None,
            }
        return None

    if lower_name.endswith((".csv", ".tsv")) or lower_ct in ("text/csv", "application/csv"):
        csv_txt = decode_text_bytes(raw_bytes)
        if csv_txt.strip():
            return {
                "format": "csv",
                "file_name": raw_name or "bolletta.csv",
                "text": csv_txt,
                "pdf_bytes": None,
            }
        return None

    if lower_name.endswith(".json") or lower_ct == "application/json":
        json_txt = decode_text_bytes(raw_bytes)
        if json_txt.strip():
            return {
                "format": "json",
                "file_name": raw_name or "bolletta.json",
                "text": json_txt,
                "pdf_bytes": None,
            }
        return None

    if lower_name.endswith((".html", ".htm")) or lower_ct == "text/html":
        html_txt = clean_html_to_text(decode_text_bytes(raw_bytes))
        if html_txt.strip():
            return {
                "format": "html",
                "file_name": raw_name or "bolletta.html",
                "text": html_txt,
                "pdf_bytes": None,
            }
        return None

    if lower_name.endswith((".txt", ".log", ".eml")) or lower_ct.startswith("text/plain"):
        plain_txt = decode_text_bytes(raw_bytes)
        if plain_txt.strip():
            return {
                "format": "txt",
                "file_name": raw_name or "bolletta.txt",
                "text": plain_txt,
                "pdf_bytes": None,
            }
        return None

    return None


def collect_bill_sources_from_email(msg: email.message.Message) -> List[Dict[str, Any]]:
    """
    Estrae tutte le sorgenti leggibili da una email bolletta nell'ordine:
    1) Allegati PDF (anche dentro ZIP)
    2) Allegati CSV / XML / TXT / JSON / HTML (anche dentro ZIP)
    3) Corpo testo/HTML della email (fallback se non c'è alcun allegato utile)
    """
    pdf_sources: List[Dict[str, Any]] = []
    other_sources: List[Dict[str, Any]] = []
    plain_bodies: List[str] = []
    html_bodies: List[str] = []

    for part in msg.walk():
        if part.get_content_maintype() == "multipart":
            continue
        raw_name = decode_mime_header(part.get_filename()).strip()
        lower_name = raw_name.lower()
        ct = (part.get_content_type() or "").lower()
        disp = (part.get_content_disposition() or "").lower()

        try:
            payload = part.get_payload(decode=True)
        except Exception:
            payload = None
        if not payload:
            continue

        if lower_name.endswith(".zip") or ct == "application/zip":
            try:
                with zipfile.ZipFile(io.BytesIO(payload)) as zf:
                    for z_name in zf.namelist():
                        if z_name.endswith("/"):
                            continue
                        z_bytes = zf.read(z_name)
                        entry = _parse_text_source_entry(z_bytes, os.path.basename(z_name), "")
                        if entry:
                            if entry["format"] == "pdf":
                                pdf_sources.append(entry)
                            else:
                                other_sources.append(entry)
            except Exception as exc:
                print(f"ZIP bolletta ignorato ({raw_name}): {exc}")
            continue

        if raw_name or disp == "attachment" or ct == "application/pdf":
            entry = _parse_text_source_entry(payload, raw_name, ct)
            if entry:
                if entry["format"] == "pdf":
                    pdf_sources.append(entry)
                else:
                    other_sources.append(entry)
                continue

        if ct == "text/plain" and not raw_name:
            plain_bodies.append(decode_text_bytes(payload))
        elif ct == "text/html" and not raw_name:
            html_bodies.append(clean_html_to_text(decode_text_bytes(payload)))

    sources = pdf_sources + other_sources
    body_text = "\n".join(b.strip() for b in (plain_bodies or html_bodies) if b.strip())
    if body_text:
        sources.append(
            {
                "format": "email-body",
                "file_name": "corpo_email.txt",
                "text": body_text,
                "pdf_bytes": None,
            }
        )
    return sources


def is_contract_document(text: str, file_name: str, subject: str = "") -> bool:
    hay = f"{file_name}\n{subject}\n{text[:5000]}".lower()
    contract_signal = (
        "contratt" in file_name.lower()
        or bool(
            re.search(
                r"\b(proposta\s+di\s+contratto|contratto\s+di\s+fornitura|modulo\s+di\s+adesione)\b",
                hay,
            )
        )
    )
    bill_signal = bool(
        re.search(
            r"\b(bolletta|fattura|totale\s+da\s+pagare|importo\s+da\s+pagare|consumo\s+fatturato)\b",
            hay,
        )
    )
    return contract_signal and not bill_signal


def _is_plausible_billing_span(d1_iso: str, d2_iso: str) -> bool:
    try:
        dt1 = datetime.strptime(d1_iso, "%Y-%m-%d")
        dt2 = datetime.strptime(d2_iso, "%Y-%m-%d")
        diff_days = (dt2 - dt1).days
        return 20 <= diff_days <= 410
    except Exception:
        return False


def _parse_any_it_date_to_ymd(raw: str) -> Optional[Tuple[int, int, int]]:
    cleaned = re.sub(r"\s*([./-])\s*", r"\1", (raw or "").strip())
    m_dmy = re.match(r"^(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})$", cleaned)
    if m_dmy:
        d, mo = int(m_dmy.group(1)), int(m_dmy.group(2))
        y = int(m_dmy.group(3))
        if len(m_dmy.group(3)) == 2:
            y += 2000
        if 1 <= mo <= 12 and 1 <= d <= 31 and 2010 <= y <= 2099:
            return y, mo, d
    m_ymd = re.match(r"^(20\d{2})[./-](\d{1,2})[./-](\d{1,2})$", cleaned)
    if m_ymd:
        y, mo, d = int(m_ymd.group(1)), int(m_ymd.group(2)), int(m_ymd.group(3))
        if 1 <= mo <= 12 and 1 <= d <= 31 and 2010 <= y <= 2099:
            return y, mo, d
    return None


def _month_end_dt(yr: int, mo: int) -> datetime:
    if mo == 12:
        return datetime(yr, 12, 31)
    next_first = datetime(yr, mo + 1, 1)
    return datetime.fromordinal(next_first.toordinal() - 1)


def extract_sort_key_and_year(text: str, issue_date: str, kind: str = "") -> Tuple[int, str, str]:
    dm = re.match(r"^(\d{2})/(\d{2})/(\d{4})$", issue_date.strip())
    im = re.match(r"^(20\d{2})[-/](\d{2})[-/]\d{2}$", issue_date.strip())
    year = int(dm.group(3)) if dm else (int(im.group(1)) if im else datetime.now(timezone.utc).year)
    month = dm.group(2) if dm else (im.group(2) if im else datetime.now(timezone.utc).strftime("%m"))
    issue_dt: Optional[datetime] = None
    if dm:
        try:
            issue_dt = datetime(int(dm.group(3)), int(dm.group(2)), int(dm.group(1)))
        except ValueError:
            issue_dt = None
    elif im:
        try:
            issue_dt = datetime(int(im.group(1)), int(im.group(2)), int(issue_date.strip()[-2:]))
        except ValueError:
            issue_dt = None

    lines = [re.sub(r"\s+", " ", ln).strip() for ln in text.splitlines() if ln.strip()]

    explicit_label_re = re.compile(
        r"\b(?:periodo(?:\s+(?:di\s+)?(?:fatturazione|competenza|riferimento|consumi|erogazione|bolletta|addebito|stima))?|"
        r"periodo\s+fatturato|periodo\s+contabilizzato|periodo\s+addebitato|consumi\s+fatturati|"
        r"fattura\s+relativa\s+al\s+periodo|bolletta\s+relativa\s+al\s+periodo)\b",
        re.IGNORECASE,
    )
    est_water_re = re.compile(
        r"\b(?:consum[oi]\s+stimat[oi]|stima(?:\s+(?:dei\s+)?consumi)?|lettur[ae]\s+stimat[ae]|"
        r"fatturazion[ae]\s+stimat[ae]|stimat[oaie]|in\s+acconto|acconto\s+consumi)\b",
        re.IGNORECASE,
    )
    meas_water_re = re.compile(
        r"\b(?:consum[oi]\s+rilevat[oi]|consum[oi]\s+effettiv[oi]|lettur[ae]\s+rilevat[ae]|"
        r"lettur[ae]\s+effettiv[ae]|lettura\s+reale|consumo\s+reale|rilevat[oaie]|effettiv[oaie]|conguaglio|ricalcolo)\b",
        re.IGNORECASE,
    )
    service_label_re = re.compile(
        r"\b(?:servizio\s+idrico|acquedotto|fognatura|depurazione|quota\s+fissa|energia\s+attiva|"
        r"materia\s+energia|trasporto|consum[oi]|lettur[ae]|competenza|riferimento)\b",
        re.IGNORECASE,
    )
    noise_re = re.compile(
        r"\b(?:autolettura|comunicazione\s+lettura|prossima\s+(?:fattura|bolletta|lettura|rilevazione|emissione)|"
        r"passaggio\s+letturista|orario\s+sportello|sportello\s+aperto|rateizzazion|piano\s+di\s+rientro|"
        r"domiciliazione|mandato\s+sepa|sdd|delibera|arera|bonus\s+(?:sociale|idrico|elettrico)|agevolazion|"
        r"scaglione|fascia|deposito\s+cauzionale|stipul[ao]|attivazione|decorrenza|subentro|voltura|"
        r"andamento\s+(?:dei\s+)?consumi|storico\s+consumi|ultimi\s+12\s+mesi|consumo\s+annuo|media\s+consumi|"
        r"confronto\s+consumi|informativa|privacy|verifica\s+contatore|scadenza(?:\s+unica)?|pagare\s+entro)\b",
        re.IGNORECASE,
    )

    def _fmt_range(s_mm: int, s_yy: int, e_mm: int, e_yy: int) -> str:
        s_lbl = f"{IT_MONTHS_DISPLAY[s_mm - 1]} {s_yy}"
        e_lbl = f"{IT_MONTHS_DISPLAY[e_mm - 1]} {e_yy}"
        if s_lbl == e_lbl:
            return e_lbl
        if s_yy == e_yy:
            return f"{IT_MONTHS_DISPLAY[s_mm - 1]} – {e_lbl}"
        return f"{s_lbl} – {e_lbl}"

    def _temporal_check(end_dt: datetime, s_mm: int, e_mm: int, e_yy: int, has_explicit: bool) -> Tuple[bool, int]:
        if issue_dt is None:
            return True, 0
        days_after = (end_dt - issue_dt).days
        is_annual_same = s_mm == 1 and e_mm == 12 and issue_dt.year == e_yy
        if kind == "tari" or (is_annual_same and has_explicit):
            if days_after > 370:
                return False, 0
            return True, (25 if days_after >= -60 else 0)
        if days_after > 35:
            return False, 0
        if days_after >= -75:
            return True, 42
        if days_after >= -140:
            return True, 15
        if days_after >= -210:
            return True, -25
        return True, -70

    candidates: List[Dict[str, Any]] = []

    def _push(
        s_dt: datetime,
        e_dt: datetime,
        s_mm: int,
        s_yy: int,
        e_mm: int,
        e_yy: int,
        base_score: int,
        ctx: str,
        line_idx: int,
        is_summary: bool,
        is_service: bool,
    ) -> None:
        has_explicit = bool(explicit_label_re.search(ctx))
        has_noise = bool(noise_re.search(ctx)) and not has_explicit
        is_est = bool(est_water_re.search(ctx))
        is_meas = bool(meas_water_re.search(ctx))

        ok, t_bonus = _temporal_check(e_dt, s_mm, e_mm, e_yy, has_explicit)
        if not ok:
            return

        score = base_score + t_bonus
        if line_idx < 35:
            score += 25
        elif line_idx < 80:
            score += 10
        if has_noise:
            score -= 120
        if kind == "acqua":
            if is_est:
                score += 75
            if is_meas and not is_est:
                score -= 95
        span_days = (e_dt - s_dt).days
        if 20 <= span_days <= 165 and not has_explicit:
            score += 10

        candidates.append(
            {
                "year": e_yy,
                "sort_key": f"{e_yy}-{e_mm:02d}",
                "period": _fmt_range(s_mm, s_yy, e_mm, e_yy),
                "start_dt": s_dt,
                "end_dt": e_dt,
                "score": score,
                "is_summary": is_summary or (kind == "acqua" and is_est),
                "is_water_ok": is_service and not has_noise and (not is_meas or is_est),
            }
        )

    month_word = (
        r"(?:GEN(?:NAIO)?|FEB(?:BRAIO)?|MAR(?:ZO)?|APR(?:ILE)?|MAG(?:GIO)?|GIU(?:GNO)?|"
        r"LUG(?:LIO)?|AGO(?:STO)?|SET(?:TEMBRE|T)?|OTT(?:OBRE)?|NOV(?:EMBRE)?|DIC(?:EMBRE)?)"
    )
    two_yr_re = re.compile(
        rf"\b(?:dal?\s+)?(?:\d{{1,2}}\s+)?({month_word})\b\s+(20\d{{2}})\s*(?:al?|fino\s+al?|[-–/])\s*(?:\d{{1,2}}\s+)?\b({month_word})\b\s+(20\d{{2}})\b",
        re.IGNORECASE,
    )
    one_yr_re = re.compile(
        rf"\b(?:dal?\s+)?(?:\d{{1,2}}\s+)?({month_word})\b\s*(?:ad?|al|fino\s+al?|[-–/])\s*(?:\d{{1,2}}\s+)?\b({month_word})\b\s+(20\d{{2}})\b",
        re.IGNORECASE,
    )
    num_dr_re = re.compile(
        r"(?:dal|da)?\s*(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*(?:20)?\d{2})\s*(?:fino\s+al|al|a|-|–)\s*(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*(?:20)?\d{2})",
        re.IGNORECASE,
    )
    q_re = re.compile(
        r"\b([1-4]|primo|secondo|terzo|quarto)[°ºª]?\s*(trimestre|quadrimestre|bimestre|semestre)\s*(?:anno\s*)?(20\d{2})\b",
        re.IGNORECASE,
    )
    num_m_re = re.compile(
        r"(?:mese\s+di|competenza|periodo|riferimento)\s*[:.]?\s*(0?[1-9]|1[0-2])[./-](20\d{2})\b",
        re.IGNORECASE,
    )
    single_m_re = re.compile(
        rf"(?:mese\s+di|competenza|periodo|riferimento)\s*[:.]?\s*\b({month_word})\b\s+(20\d{{2}})\b",
        re.IGNORECASE,
    )

    for idx, ln in enumerate(lines):
        prev_ln = lines[idx - 1] if idx > 0 else ""
        ctx = f"{prev_ln} {ln}" if not re.search(r"\d{1,2}[./-]\d{1,2}[./-](?:20)?\d{2}", prev_ln) else ln
        is_exp = bool(explicit_label_re.search(ctx))
        is_srv = bool(service_label_re.search(ctx))

        for m in num_dr_re.finditer(ln):
            d1 = _parse_any_it_date_to_ymd(m.group(1))
            d2 = _parse_any_it_date_to_ymd(m.group(2))
            if d1 and d2 and _is_plausible_billing_span(f"{d1[0]:04d}-{d1[1]:02d}-{d1[2]:02d}", f"{d2[0]:04d}-{d2[1]:02d}-{d2[2]:02d}"):
                _push(
                    datetime(d1[0], d1[1], d1[2]),
                    datetime(d2[0], d2[1], d2[2]),
                    d1[1], d1[0], d2[1], d2[0],
                    135 if is_exp else (88 if is_srv else 42),
                    ctx, idx, is_exp, is_exp or is_srv,
                )

        for m in two_yr_re.finditer(ln):
            s_mm = int(IT_MONTHS_SHORT.get(m.group(1).upper(), month))
            s_yy = int(m.group(2))
            e_mm = int(IT_MONTHS_SHORT.get(m.group(3).upper(), month))
            e_yy = int(m.group(4))
            s_dt = datetime(s_yy, s_mm, 1)
            e_dt = _month_end_dt(e_yy, e_mm)
            if e_dt >= s_dt:
                _push(s_dt, e_dt, s_mm, s_yy, e_mm, e_yy, 132 if is_exp else (85 if is_srv else 62), ctx, idx, is_exp, is_exp or is_srv)

        for m in one_yr_re.finditer(ln):
            s_mm = int(IT_MONTHS_SHORT.get(m.group(1).upper(), month))
            e_mm = int(IT_MONTHS_SHORT.get(m.group(2).upper(), month))
            e_yy = int(m.group(3))
            s_yy = e_yy - 1 if s_mm > e_mm else e_yy
            s_dt = datetime(s_yy, s_mm, 1)
            e_dt = _month_end_dt(e_yy, e_mm)
            _push(s_dt, e_dt, s_mm, s_yy, e_mm, e_yy, 132 if is_exp else (85 if is_srv else 62), ctx, idx, is_exp, is_exp or is_srv)

        for m in q_re.finditer(ln):
            word_map = {"primo": 1, "secondo": 2, "terzo": 3, "quarto": 4}
            n = word_map.get(m.group(1).lower()) or int(m.group(1))
            unit = m.group(2).lower()
            q_year = int(m.group(3))
            span = 2 if unit == "bimestre" else (3 if unit == "trimestre" else (4 if unit == "quadrimestre" else 6))
            s_mm = min(12, max(1, (n - 1) * span + 1))
            e_mm = min(12, max(1, n * span))
            _push(datetime(q_year, s_mm, 1), _month_end_dt(q_year, e_mm), s_mm, q_year, e_mm, q_year, 120 if is_exp else 75, ctx, idx, is_exp, False)

        for m in num_m_re.finditer(ln):
            n_mm = int(m.group(1))
            n_yy = int(m.group(2))
            _push(datetime(n_yy, n_mm, 1), _month_end_dt(n_yy, n_mm), n_mm, n_yy, n_mm, n_yy, 45 if is_exp else 22, ctx, idx, False, False)

        for m in single_m_re.finditer(ln):
            s_mm = int(IT_MONTHS_SHORT.get(m.group(1).upper(), month))
            s_yy = int(m.group(2))
            _push(datetime(s_yy, s_mm, 1), _month_end_dt(s_yy, s_mm), s_mm, s_yy, s_mm, s_yy, 45 if is_exp else 22, ctx, idx, False, False)

    prev_re = re.compile(r"lettura\s+(?:precedente|iniziale)[^\n\r]{0,70}?(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*(?:20)?\d{2})", re.IGNORECASE)
    curr_re = re.compile(r"lettura\s+(?:attuale|finale|rilevata|stimata|nuova)[^\n\r]{0,70}?(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*(?:20)?\d{2})", re.IGNORECASE)
    for idx, ln in enumerate(lines):
        pm = prev_re.search(ln)
        if not pm:
            continue
        d1 = _parse_any_it_date_to_ymd(pm.group(1))
        if not d1:
            continue
        for j in range(idx, min(len(lines), idx + 18)):
            cm = curr_re.search(lines[j])
            if not cm:
                continue
            d2 = _parse_any_it_date_to_ymd(cm.group(1))
            if d2 and _is_plausible_billing_span(f"{d1[0]:04d}-{d1[1]:02d}-{d1[2]:02d}", f"{d2[0]:04d}-{d2[1]:02d}-{d2[2]:02d}"):
                pair_ctx = f"{ln} {lines[j]}"
                pair_est = bool(est_water_re.search(pair_ctx))
                pair_meas = bool(meas_water_re.search(pair_ctx))
                _push(
                    datetime(d1[0], d1[1], d1[2]),
                    datetime(d2[0], d2[1], d2[2]),
                    d1[1], d1[0], d2[1], d2[0],
                    115 if pair_est else (30 if pair_meas else 58),
                    pair_ctx, idx, pair_est, not pair_meas or pair_est,
                )

    has_tier_s = any(c["is_summary"] and c["score"] >= 120 for c in candidates)
    if kind == "acqua" and not has_tier_s:
        srv_ranges = [
            c for c in candidates
            if c["is_water_ok"] and c["score"] >= 40 and (issue_dt is None or (c["end_dt"] - issue_dt).days >= -160)
        ]
        if len(srv_ranges) >= 2:
            min_s = min(c["start_dt"] for c in srv_ranges)
            max_e = max(c["end_dt"] for c in srv_ranges)
            if 20 <= (max_e - min_s).days <= 195:
                merged_lbl = _fmt_range(min_s.month, min_s.year, max_e.month, max_e.year)
                if merged_lbl != srv_ranges[0]["period"]:
                    return max_e.year, f"{max_e.year}-{max_e.month:02d}", merged_lbl

    if candidates:
        candidates.sort(key=lambda c: (c["score"], c["end_dt"]), reverse=True)
        best = candidates[0]
        if best["score"] > 0:
            return best["year"], best["sort_key"], best["period"]

    if dm or im:
        m_idx = max(0, min(11, int(month) - 1))
        return year, f"{year}-{month}", f"{IT_MONTHS_DISPLAY[m_idx]} {year}"

    return year, f"{year}-{month}", f"{year}"


def detect_electricity_supplier(text: str, file_name: str, from_addr: str = "") -> Tuple[str, str]:
    hay = f"{from_addr}\n{file_name}\n{text[:4000]}".lower()
    if "octopus" in hay:
        return "Octopus Energy", "Octopus Fissa 24M"
    if "edison" in hay:
        return "Edison Energia", "EDISON DYNAMIC LUCE"
    if "enel" in hay:
        return "Enel Energia", "Offerta Enel Luce"
    if "plenitude" in hay or "eni " in hay:
        return "Eni Plenitude", "Fixa / Trend Luce"
    if "engie" in hay:
        return "ENGIE", "Energia PuntoFisso"
    if "sorgenia" in hay:
        return "Sorgenia", "Next Energy Luce"
    if "nen.it" in hay or " nen " in hay:
        return "NeN", "Luce Prezzo Bloccato"
    if "a2a" in hay:
        return "A2A Energia", "A2A Luce"
    if "hera" in hay:
        return "Hera Comm", "Hera Luce"
    if "acea" in hay:
        return "Acea Energia", "Acea Luce"
    if "illumia" in hay:
        return "Illumia", "Illumia Luce"
    return "Fornitore Luce", "Offerta Energia Elettrica"


def parse_structured_csv_bill_text(
    text: str, forced_kind: Optional[str] = None, file_name: str = ""
) -> Optional[Dict[str, Any]]:
    """Tenta il parsing di un CSV tabellare (es. fattura;data;periodo;kwh;totale) prima del fallback testuale."""
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    if len(lines) < 2:
        return None
    sep = ";" if lines[0].count(";") >= lines[0].count(",") else ","
    if sep not in lines[0]:
        return None
    try:
        rows = list(csv.reader(lines, delimiter=sep))
    except Exception:
        return None
    if len(rows) < 2:
        return None
    headers = [h.strip().lower().replace('"', "") for h in rows[0]]
    bill_cols = ("fattura", "invoice", "avviso", "totale", "total", "importo", "kwh", "mc", "m3", "tari")
    if not any(any(k in h for k in bill_cols) for h in headers):
        return None

    def _idx(keys: Tuple[str, ...]) -> int:
        for i, h in enumerate(headers):
            if any(k in h for k in keys):
                return i
        return -1

    i_inv = _idx(("fattura", "invoice", "avviso", "numero"))
    i_date = _idx(("data", "emissione", "date"))
    i_period = _idx(("periodo", "period"))
    i_supp = _idx(("fornitore", "supplier", "ente"))
    i_kwh = _idx(("kwh", "consumo"))
    i_mc = _idx(("mc", "m3", "m³", "metri"))
    i_tot = _idx(("totale", "total", "importo"))
    i_tv = _idx(("canone", "tv"))
    i_due = _idx(("scadenza", "due"))
    i_year = _idx(("anno", "year"))

    for cols in rows[1:]:
        if not any(c.strip() for c in cols):
            continue

        def _col(ix: int) -> str:
            return cols[ix].strip() if 0 <= ix < len(cols) else ""

        total_paid = round(parse_it_float(_col(i_tot)), 2) if i_tot >= 0 else 0.0
        if total_paid <= 0:
            continue
        issue_date = _col(i_date) or datetime.now(timezone.utc).strftime("%d/%m/%Y")
        period_val = _col(i_period)
        year, sort_key, derived_period = extract_sort_key_and_year(
            f"periodo {period_val}\n{' '.join(cols)}", issue_date, kind=forced_kind or "luce"
        )
        if i_year >= 0 and _col(i_year).isdigit():
            year = int(_col(i_year))

        if forced_kind == "tari":
            notice = _col(i_inv) or f"TARI_{year}_{int(total_paid * 100)}"
            return {
                "noticeNumber": notice[:50],
                "issueDate": issue_date[:20],
                "dueDate": (_col(i_due) or issue_date)[:20],
                "year": year,
                "period": (period_val or f"TARI {year} – Avviso CSV")[:80],
                "supplier": (_col(i_supp) or "AcegasApsAmga (TARI)")[:80],
                "totalPaid": total_paid,
                "paid": False,
                "source": "gmail-pdf",
                "note": f"Importata da CSV ({file_name})"[:240],
            }

        if forced_kind == "acqua":
            inv = _col(i_inv) or f"H2O_{year}_{int(total_paid * 100)}"
            return {
                "invoiceNumber": inv[:40],
                "issueDate": issue_date[:20],
                "year": year,
                "period": (period_val or derived_period)[:80],
                "cubicMeters": round(parse_it_float(_col(i_mc)), 1) if i_mc >= 0 else 0.0,
                "fixedCostEur": 0.0,
                "totalPaid": total_paid,
                "note": f"Importata da CSV ({file_name})"[:240],
            }

        canone_tv = round(parse_it_float(_col(i_tv)), 2) if i_tv >= 0 else 0.0
        kwh = int(round(parse_it_float(_col(i_kwh)))) if i_kwh >= 0 else 0
        electricity_only = round(max(0.0, total_paid - canone_tv), 2)
        supplier = _col(i_supp) or detect_electricity_supplier(" ".join(cols), file_name)[0]
        inv = _col(i_inv) or f"IMP_{year}_{int(total_paid * 100)}"
        return {
            "invoiceNumber": inv[:40],
            "issueDate": issue_date[:20],
            "sortKey": sort_key[:16],
            "year": year,
            "period": (period_val or derived_period)[:80],
            "supplier": supplier[:80],
            "offerName": "Importata CSV",
            "kwh": kwh,
            "punText": "—",
            "variableCostPerKwh": round(electricity_only / kwh, 3) if kwh > 0 and electricity_only > 0 else 0.16,
            "canoneTv": canone_tv,
            "electricityOnly": electricity_only,
            "totalPaid": total_paid,
            "note": f"Importata da CSV ({file_name})"[:240],
        }
    return None


def parse_edison_text(
    text: str, file_name: str = "", msg_date: str = ""
) -> Optional[Dict[str, Any]]:
    if not text.strip():
        return None

    inv_m = re.search(
        r"(?:Bolletta|Fattura)\s+(?:n\.?|N°|numero)?\s*[:#]?\s*([A-Z0-9/_-]{4,35})\s+del\s+(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*(?:20)?\d{2})",
        text,
        re.IGNORECASE,
    )
    if not inv_m:
        inv_m = re.search(
            r"(?:N°|Numero)\s+(?:Bolletta|Fattura)\s*[:#]?\s*([A-Z0-9/_-]{4,35})\s+del\s+(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*(?:20)?\d{2})",
            text,
            re.IGNORECASE,
        )

    invoice_number = (
        inv_m.group(1).strip()
        if inv_m and re.search(r"\d", inv_m.group(1))
        else _extract_doc_number(text, ("bolletta", "fattura", "documento", r"codice\s+fattura"))
    )
    raw_inv_date = _normalize_it_date_token(inv_m.group(2)) if inv_m else None
    issue_date = raw_inv_date or _extract_issue_date(text, file_name, msg_date)

    period_m = re.search(
        r"Periodo(?:\s+di\s+(?:fatturazione|competenza|riferimento))?\s*[:\-]?\s*([A-Z]{3,10}\s+\d{4}\s*[-–]\s*[A-Z]{3,10}\s+\d{4})",
        text,
        re.IGNORECASE,
    )
    fallback_year, fallback_sort_key, fallback_period = extract_sort_key_and_year(
        text, issue_date, kind="luce"
    )
    raw_period = period_m.group(1).strip() if period_m else ""

    end_m = re.search(r"[-–]\s*([A-Z]{3,10})\s+(\d{4})", raw_period, re.IGNORECASE)
    if end_m:
        year = int(end_m.group(2))
        mm = IT_MONTHS_SHORT.get(end_m.group(1).upper()[:3], fallback_sort_key.split("-")[1] if "-" in fallback_sort_key else "01")
        sort_key = f"{year}-{mm}"
        period_out = raw_period.title().replace(" - ", " – ")[:80]
    else:
        year = fallback_year
        sort_key = fallback_sort_key
        period_out = fallback_period[:80]

    # Totale da pagare (supporta sia bolletta dettagliata che bolletta sintetica / non dettagliata)
    tot_patterns = (
        r"TOTALE\s+(?:COMPLESSIVO\s+)?DA\s+PAGARE\s*[:€\s\n]*(?:€|EUR)?\s*([\d]{1,4}(?:\.\d{3})*(?:,\d{2})|\d{1,5}[.,]\d{2})",
        r"(?:IMPORTO\s+(?:TOTALE\s+)?DA\s+PAGARE|TOTALE\s+FATTURA|TOTALE\s+BOLLETTA)\s*[:€\s\n]*(?:€|EUR)?\s*([\d]{1,4}(?:\.\d{3})*(?:,\d{2})|\d{1,5}[.,]\d{2})",
        r"(?:totale\s+da\s+pagare|importo\s+da\s+pagare|totale\s+bolletta|totale\s+fattura)[^\n\r]{0,35}?(?:€|EUR)\s*([\d.,]+)",
        r"(?:totale\s+da\s+pagare|importo\s+da\s+pagare|totale\s+bolletta|totale\s+fattura)[^\n\r]{0,35}?([\d.,]+)\s*(?:€|EUR)",
    )
    total_paid = 0.0
    for pat in tot_patterns:
        m = re.search(pat, text, re.IGNORECASE)
        if m:
            cand = round(parse_it_float(m.group(1)), 2)
            if 0 < cand < 20000:
                total_paid = cand
                break

    if total_paid <= 0:
        return None

    # kWh (prima pattern dettagliato Edison, poi pattern da bolletta sintetica/non dettagliata)
    kwh_patterns = (
        r"(\d+(?:\.\d+)?)\s*kWh\s+0,\d+\s*€/kWh",
        r"TOTALI\s+(\d+(?:\.\d+)?)\s*kWh",
        r"(?:consumo\s+(?:fatturato|totale|rilevato|stimato|nel\s+periodo)|energia\s+(?:attiva\s+)?fatturata|totale\s+kwh|quantit[aà]\s+fatturata)[^\n\r]{0,35}?([\d]{1,5}(?:[.,]\d+)?)\s*kWh",
        r"\b([\d]{1,5}(?:\.\d{3})*(?:,\d+)?)\s*kWh\b",
    )
    kwh = 0
    for pat in kwh_patterns:
        m = re.search(pat, text, re.IGNORECASE)
        if m:
            cand = int(round(parse_it_float(m.group(1))))
            if 0 < cand < 50000:
                kwh = cand
                break

    var_m = re.search(r"\d+\s*kWh\s+(0,\d+)\s*€/kWh", text)
    var_net = parse_it_float(var_m.group(1)) if var_m else 0.0

    tv_m = re.search(
        r"Canone(?:\s+di\s+abbonamento)?(?:\s+alla)?\s*(?:televisione|TV|RAI)[^\n\r]{0,70}?([\d]{1,3}[.,]\d{2})\s*€?",
        text,
        re.IGNORECASE,
    )
    canone_tv = round(parse_it_float(tv_m.group(1)), 2) if tv_m else 0.0

    elec_m = re.search(
        r"TOTALE\s+BOLLETTA\s*[:€\s]*(?:€|EUR)?\s*([\d]{1,4}(?:\.\d{3})*,\d{2}|[\d.,]+)\s*€?",
        text,
        re.IGNORECASE,
    )
    elec_cand = round(parse_it_float(elec_m.group(1)), 2) if elec_m else 0.0
    electricity_only = (
        elec_cand
        if 0 < elec_cand <= total_paid + 0.05
        else round(max(0.0, total_paid - canone_tv), 2)
    )

    if var_net > 0:
        variable_cost_incl_vat = round((var_net + 0.0227) * 1.10, 3)
    else:
        explicit_var_m = re.search(r"(0[.,]\d{3,5})\s*€\s*/\s*kWh", text, re.IGNORECASE)
        if explicit_var_m:
            variable_cost_incl_vat = round(parse_it_float(explicit_var_m.group(1)), 3)
        elif kwh > 0 and electricity_only > 0:
            variable_cost_incl_vat = round(electricity_only / kwh, 3)
        else:
            variable_cost_incl_vat = 0.0

    puns = re.findall(r"\d{2}/\d{4}\s+(0,\d{4,6})", text)
    pun_vals = [f"{parse_it_float(p):.3f}".replace(".", ",") for p in puns[:2]]
    pun_text = f"{' / '.join(pun_vals)} €" if pun_vals else "—"

    offer_m = re.search(r"(?:Nome\s+Offerta|Offerta)\s*[:\-]\s*([^\n]{3,80})", text, re.IGNORECASE)
    offer_name = offer_m.group(1).strip() if offer_m else "EDISON DYNAMIC LUCE"

    if not invoice_number:
        invoice_number = f"EDISON_{sort_key.replace('-', '')}_{int(round(total_paid * 100))}"

    return {
        "invoiceNumber": invoice_number[:40],
        "issueDate": issue_date[:20],
        "sortKey": sort_key,
        "year": year,
        "period": period_out,
        "supplier": "Edison Energia",
        "offerName": offer_name[:100],
        "kwh": kwh,
        "punText": pun_text[:60],
        "variableCostPerKwh": variable_cost_incl_vat,
        "canoneTv": canone_tv,
        "electricityOnly": electricity_only,
        "totalPaid": total_paid,
    }


def _extract_doc_number(text: str, extra_labels: Tuple[str, ...]) -> str:
    patterns = [
        rf"(?:{'|'.join(extra_labels)})(?:\s+[a-z0-9]{{2,14}}){{0,3}}\s*(?:n\.?|numero|n°)\s*[:#]?\s*([A-Z0-9/_-]{{4,35}})",
        rf"(?:{'|'.join(extra_labels)})\s*(?:elettronica)?\s*[:#]?\s*([A-Z0-9/_-]{{4,35}})",
        r"\b(?:n°|numero(?:\s+(?:avviso|fattura|documento))?)\s*[:#.]?\s*([A-Z0-9/_-]{4,35})",
        r"(?:^|\n)\s*Numero\s*[:#]\s*([A-Z0-9/_-]{4,35})",
    ]
    for pat in patterns:
        for m in re.finditer(pat, text, re.IGNORECASE):
            cand = m.group(1).strip()
            if re.search(r"\d", cand) and not re.match(r"^(20\d{2}|\d{2}/\d{2}/\d{4})$", cand):
                return cand
    return ""


def _normalize_it_date_token(raw: str) -> Optional[str]:
    s = re.sub(r"\s*([./-])\s*", r"\1", (raw or "").strip())
    m_dmy = re.match(r"^(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})$", s)
    if m_dmy:
        d, mo, y = int(m_dmy.group(1)), int(m_dmy.group(2)), int(m_dmy.group(3))
        if len(m_dmy.group(3)) == 2:
            y += 2000
        if 1 <= mo <= 12 and 1 <= d <= 31 and 2010 <= y <= 2099:
            return f"{d:02d}/{mo:02d}/{y}"
    m_ymd = re.match(r"^(20\d{2})[./-](\d{1,2})[./-](\d{1,2})$", s)
    if m_ymd:
        y, mo, d = int(m_ymd.group(1)), int(m_ymd.group(2)), int(m_ymd.group(3))
        if 1 <= mo <= 12 and 1 <= d <= 31 and 2010 <= y <= 2099:
            return f"{d:02d}/{mo:02d}/{y}"
    m_txt = re.match(
        r"^(\d{1,2})\s+(gen(?:naio)?|feb(?:braio)?|mar(?:zo)?|apr(?:ile)?|mag(?:gio)?|giu(?:gno)?|"
        r"lug(?:lio)?|ago(?:sto)?|set(?:tembre|t)?|ott(?:obre)?|nov(?:embre)?|dic(?:embre)?)\s+(20\d{2})$",
        s,
        re.IGNORECASE,
    )
    if m_txt:
        d = int(m_txt.group(1))
        mo_str = IT_MONTHS_SHORT.get(m_txt.group(2).upper())
        y = int(m_txt.group(3))
        if mo_str and 1 <= d <= 31:
            return f"{d:02d}/{mo_str}/{y}"
    return None


def _extract_issue_date(text: str, file_name: str = "", msg_date: str = "") -> str:
    issue_m = re.search(
        r"(?:data\s+(?:di\s+)?emissione|data\s+fattura|data\s+documento|data\s+bolletta|emess[ao]\s+il|del)\s*[:.]?\s*"
        r"(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*(?:20)?\d{2}|\d{1,2}\s+(?:gen(?:naio)?|feb(?:braio)?|mar(?:zo)?|apr(?:ile)?|mag(?:gio)?|giu(?:gno)?|lug(?:lio)?|ago(?:sto)?|set(?:tembre|t)?|ott(?:obre)?|nov(?:embre)?|dic(?:embre)?)\s+20\d{2})",
        text,
        re.IGNORECASE,
    )
    if issue_m:
        norm = _normalize_it_date_token(issue_m.group(1))
        if norm:
            return norm
    iso_m = re.search(r"(?:^|\n|\b)Data\s*[:#]\s*(20\d{2})-(\d{2})-(\d{2})\b", text, re.IGNORECASE)
    if iso_m:
        return f"{iso_m.group(3)}/{iso_m.group(2)}/{iso_m.group(1)}"
    filtered_dates_txt = "\n".join(
        ln
        for ln in text.splitlines()
        if not re.search(r"\b(scadenz|autolettura|prossima\s+(?:fattura|bolletta)|attivazione|stipulato|nascita)\b", ln, re.IGNORECASE)
    )
    all_dates = re.findall(r"\b(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*(?:20)?\d{2})\b", filtered_dates_txt or text)
    for raw_d in all_dates:
        norm = _normalize_it_date_token(raw_d)
        if norm:
            return norm
    all_iso = re.findall(r"\b(20\d{2})-(\d{2})-(\d{2})\b", text)
    if all_iso:
        return f"{all_iso[0][2]}/{all_iso[0][1]}/{all_iso[0][0]}"
    if file_name:
        fn_ymd = re.search(r"(?:^|[^0-9])(20\d{2})[-_.](\d{2})[-_.](\d{2})(?:[^0-9]|$)", file_name)
        if fn_ymd:
            return f"{fn_ymd.group(3)}/{fn_ymd.group(2)}/{fn_ymd.group(1)}"
        fn_dmy = re.search(r"(?:^|[^0-9])(\d{2})[-_.](\d{2})[-_.](20\d{2})(?:[^0-9]|$)", file_name)
        if fn_dmy:
            return f"{fn_dmy.group(1)}/{fn_dmy.group(2)}/{fn_dmy.group(3)}"
    if msg_date:
        try:
            dt = parsedate_to_datetime(msg_date)
            if dt:
                return dt.strftime("%d/%m/%Y")
        except Exception:
            pass
    return datetime.now(timezone.utc).strftime("%d/%m/%Y")


def parse_electricity_bill_text(
    text: str,
    file_name: str,
    source_format: str,
    msg_subject: str = "",
    msg_from: str = "",
    msg_date: str = "",
) -> Optional[Dict[str, Any]]:
    combined = f"{msg_subject}\n{text}".strip()
    if not combined:
        return None
    if is_contract_document(combined, file_name, msg_subject):
        return None

    low = f"{msg_from}\n{msg_subject}\n{file_name}\n{text[:4000]}".lower()
    if "Dettaglio curve di carico".lower() in low or "fornutait" in low:
        return None
    if ("tari" in low or "tassa rifiuti" in low or "servizio idrico" in low or "acquedotto" in low) and "kwh" not in low:
        return None

    # Richiede almeno un chiaro segnale luce (fornitore elettrico oppure kWh / POD / energia elettrica)
    elec_markers = (
        "edison", "octopus", "enel energia", "plenitude", "engie", "sorgenia",
        "a2a energia", "hera comm", "acea energia", "illumia",
        "kwh", "it001e", "energia elettrica", "servizio elettrico", "canone tv", "fornitura luce",
    )
    if not any(m in low for m in elec_markers):
        return None

    if source_format == "csv":
        csv_parsed = parse_structured_csv_bill_text(text, forced_kind="luce", file_name=file_name)
        if csv_parsed:
            return csv_parsed

    if "edison" in low:
        edison = parse_edison_text(text, file_name=file_name, msg_date=msg_date)
        if edison:
            if source_format != "pdf":
                edison["note"] = f"Importata da {source_format.upper()} ({file_name})"[:240]
            return edison

    supplier, default_offer = detect_electricity_supplier(combined, file_name, msg_from)
    invoice_number = _extract_doc_number(combined, ("fattura", "bolletta", "documento", r"codice\s+fattura"))
    issue_date = _extract_issue_date(combined, file_name, msg_date)

    tot_patterns = (
        r"(?:totale\s+da\s+pagare|importo\s+totale\s+da\s+pagare|totale\s+fattura|importo\s+fattura|totale\s+addebito|ImportoTotaleDocumento)\s*[:€\s\n]*([\d.,]+)",
        r"totale\s*[:€\s\n]+([\d]{1,4}[.,]\d{2})\s*€?",
        r"€\s*([\d]{1,4}[.,]\d{2})",
    )
    total_paid = 0.0
    for pat in tot_patterns:
        m = re.search(pat, combined, re.IGNORECASE)
        if m:
            cand = round(parse_it_float(m.group(1)), 2)
            if 0 < cand < 20000:
                total_paid = cand
                break

    kwh_patterns = (
        r"(?:energia\s+fatturata|consumo\s+totale|consumo\s+fatturato|totale\s+kwh|energia\s+attiva)\s*[:\s]*([\d.,]+)\s*kWh",
        r"([\d]{1,5}(?:[.,]\d+)?)\s*kWh\b",
    )
    kwh = 0
    for pat in kwh_patterns:
        m = re.search(pat, combined, re.IGNORECASE)
        if m:
            cand = int(round(parse_it_float(m.group(1))))
            if 0 < cand < 50000:
                kwh = cand
                break

    # Scarta email promozionali/informative senza alcun importo né consumo + numero fattura
    if total_paid <= 0:
        return None
    if not invoice_number and kwh <= 0:
        return None

    year, sort_key, period = extract_sort_key_and_year(combined, issue_date, kind="luce")
    if not invoice_number:
        supp_tag = normalize_bill_identity(supplier)[:6].upper() or "LUCE"
        invoice_number = f"{supp_tag}_{sort_key.replace('-', '')}_{int(round(total_paid * 100))}"

    tv_m = re.search(
        r"canone(?:\s+di\s+abbonamento)?(?:\s+alla)?\s*(?:tv|rai|televisione)[^\n\r]{0,60}?([\d]{1,3}[.,]\d{2})\s*€?",
        combined,
        re.IGNORECASE,
    )
    canone_tv = round(parse_it_float(tv_m.group(1)), 2) if tv_m else 0.0
    electricity_only = round(max(0.0, total_paid - canone_tv), 2)

    var_m = re.search(r"(0[.,]\d{3,5})\s*€\s*/\s*kWh", combined, re.IGNORECASE)
    if var_m:
        variable_cost = round(parse_it_float(var_m.group(1)), 3)
    elif kwh > 0 and electricity_only > 0:
        variable_cost = round(electricity_only / kwh, 3)
    else:
        variable_cost = 0.16

    pun_m = re.search(r"\bPUN\b[^\n]{0,30}(0[.,]\d{3,5})", combined, re.IGNORECASE)
    pun_text = f"{parse_it_float(pun_m.group(1)):.3f}".replace(".", ",") + " €" if pun_m else ("Fissa" if "fiss" in low else "—")

    offer_m = re.search(r"(?:nome\s+offerta|offerta|tariffa)\s*[:\-]\s*([^\n]{3,60})", combined, re.IGNORECASE)
    offer_name = offer_m.group(1).strip()[:100] if offer_m else default_offer

    note = f"Importata da {source_format.upper()} ({file_name})"
    if msg_date:
        note += f" · {msg_date[:16]}"

    return {
        "invoiceNumber": invoice_number[:40],
        "issueDate": issue_date[:20],
        "sortKey": sort_key[:16],
        "year": year,
        "period": period[:80],
        "supplier": supplier[:80],
        "offerName": offer_name[:100],
        "kwh": kwh,
        "punText": pun_text[:60],
        "variableCostPerKwh": variable_cost,
        "canoneTv": canone_tv,
        "electricityOnly": electricity_only,
        "totalPaid": total_paid,
        "note": note[:240],
    }


def _extract_tari_total_amount(text: str) -> float:
    lines = [re.sub(r"\s+", " ", ln).strip() for ln in text.splitlines() if ln.strip()]
    excluded_re = re.compile(
        r"\b(?:bollo|marca\s+da\s+bollo|imposta\s+di\s+bollo|spese\s+(?:di\s+)?(?:spedizione|postali|notifica|incasso)|"
        r"arrotondament|quota\s+fissa|quota\s+variabile|1[°ºª]?\s*rata|2[°ºª]?\s*rata|rata\s+[1-4])\b",
        re.IGNORECASE,
    )
    tier1_re = re.compile(
        r"\b(?:TOTALE\s+(?:COMPLESSIVO\s+)?DA\s+PAGARE|IMPORTO\s+(?:TOTALE\s+)?DA\s+PAGARE|TOTALE\s+AVVISO|TOTALE\s+DOVUTO|ImportoTotaleDocumento)\b",
        re.IGNORECASE,
    )

    def _find_amounts(seg: str, allow_bare_int: bool) -> List[Tuple[int, float]]:
        cands: List[Tuple[int, float]] = []
        for pat, bonus, is_int in (
            (r"(?:€|EUR)\s*(\d{1,4}(?:\.\d{3})*(?:,\d{1,2})?|\d{1,4}(?:\.\d{2})?)(?!\d)", 45, False),
            (r"(\d{1,4}(?:\.\d{3})*,\d{2})(?:\s*(?:€|EUR))?(?!\d)", 35, False),
            (r"(\d{1,4}(?:\.\d{3})*)\s*(?:€|EUR)\b", 32, False),
        ):
            for m in re.finditer(pat, seg, re.IGNORECASE):
                val = round(parse_it_float(m.group(1)), 2)
                if 0 < val < 50000:
                    cands.append((bonus, val))
        if allow_bare_int and not cands:
            for m in re.finditer(r"\b(\d{1,5})\b", seg):
                val = float(int(m.group(1)))
                if 2015 <= val <= 2099:
                    continue
                before = seg[max(0, m.start() - 24):m.start()].lower()
                after = seg[m.end():min(len(seg), m.end() + 24)].lower()
                if re.search(r"\b(?:pag\.?|pagina|rate|rata|n\.?|n°|codice|avviso|componenti)\s*[:.]?\s*$", before):
                    continue
                if re.match(r"^\s*(?:rate|rata|componenti|occupanti|mq|m2|gg|giorni|%)\b", after):
                    continue
                if 0 < val < 50000:
                    cands.append((8, val))
        return cands

    tier1_cands: List[Tuple[int, float]] = []
    for i, ln in enumerate(lines):
        m = tier1_re.search(ln)
        if not m:
            continue
        after = ln[m.end():]
        c = _find_amounts(after, True) or _find_amounts(ln, True)
        if not c and i + 1 < len(lines) and not excluded_re.search(lines[i + 1]):
            c = _find_amounts(lines[i + 1], True)
        rata_pen = -15 if re.search(r"\b(?:rata\s+[1-4]|1[°ºª]?\s*rata|2[°ºª]?\s*rata)\b", f"{lines[i-1] if i>0 else ''} {ln}", re.IGNORECASE) else 0
        for score, val in c:
            tier1_cands.append((score + rata_pen, val))

    if tier1_cands:
        tier1_cands.sort(key=lambda x: (x[0], x[1]), reverse=True)
        return tier1_cands[0][1]

    for pat in (
        r"(?:Importo\s+totale|Totale\s+documento|Totale|Importo)\s*[:\s]*€?\s*(\d{1,4}(?:\.\d{3})*,\d{2})\s*€?",
        r"(?:€|EUR)\s*(\d{1,4}(?:\.\d{3})*,\d{2})",
    ):
        for ln in lines:
            if excluded_re.search(ln):
                continue
            m = re.search(pat, ln, re.IGNORECASE)
            if m:
                cand = round(parse_it_float(m.group(1)), 2)
                if 3 <= cand < 50000:
                    return cand
    return 0.0


def parse_tari_bill_text(
    text: str,
    file_name: str,
    source_format: str,
    msg_subject: str = "",
    msg_date: str = "",
) -> Optional[Dict[str, Any]]:
    combined = f"{msg_subject}\n{text}".strip()
    if not combined:
        return None
    low = f"{file_name}\n{combined[:5000]}".lower()
    if not any(k in low for k in ("tari", "tassa rifiuti", "tassa sui rifiuti", "tributo rifiuti")):
        return None

    if source_format == "csv":
        csv_parsed = parse_structured_csv_bill_text(text, forced_kind="tari", file_name=file_name)
        if csv_parsed:
            return csv_parsed

    notice_number = _extract_doc_number(combined, (r"avviso(?:\s+di\s+pagamento)?", "documento", r"codice\s+avviso"))

    issue_date = _extract_issue_date(combined, file_name, msg_date)
    due_m = re.search(r"(?:scadenza(?:\s+unica)?|entro\s+il|pagare\s+entro\s+il)\s*[:.]?\s*(\d{2}/\d{2}/\d{4})", combined, re.IGNORECASE)
    all_dates = re.findall(r"\b(\d{2}/\d{2}/\d{4})\b", combined)
    due_date = due_m.group(1) if due_m else (all_dates[-1] if all_dates else issue_date)

    p_year, _, derived_period = extract_sort_key_and_year(combined, issue_date, kind="tari")

    year_m = re.search(r"TARI\s+(20\d{2})", combined, re.IGNORECASE) or re.search(
        r"Anno(?:\s+d['’]imposta)?\s*[:.]?\s*(20\d{2})", combined, re.IGNORECASE
    )
    if year_m:
        year = int(year_m.group(1))
    elif "–" in derived_period and p_year >= 2015:
        year = p_year
    elif "/" in due_date:
        year = int(due_date.split("/")[-1])
    else:
        year = datetime.now(timezone.utc).year

    total_paid = _extract_tari_total_amount(combined)

    if total_paid <= 0 and not notice_number:
        return None
    if not notice_number:
        clean_due = due_date.replace("/", "")
        notice_number = f"TARI_{year}_{clean_due or int(total_paid * 100)}"

    rata_m = re.search(r"(Rata\s+\d+|Unica\s+Soluzione|Saldo|Acconto)", combined, re.IGNORECASE)
    rata_label = rata_m.group(1).title() if rata_m else "Avviso di pagamento"
    period_label = derived_period if "–" in derived_period else f"TARI {year} – {rata_label}"
    supplier = (
        "AcegasApsAmga (TARI)"
        if "acegas" in low
        else ("Comune di Padova (TARI)" if "comune di padova" in low else "Ente / TARI")
    )
    note = f"Importata da {source_format.upper()} ({file_name})"
    if msg_date:
        note += f" · {msg_date[:16]}"

    return {
        "noticeNumber": notice_number[:50],
        "issueDate": issue_date[:20],
        "dueDate": due_date[:20],
        "year": year,
        "period": period_label[:80],
        "supplier": supplier[:80],
        "totalPaid": total_paid,
        "paid": False,
        "source": "gmail-pdf",
        "note": note[:240],
    }


def parse_water_bill_text(
    text: str,
    file_name: str,
    source_format: str,
    msg_subject: str = "",
    msg_date: str = "",
) -> Optional[Dict[str, Any]]:
    combined = f"{msg_subject}\n{text}".strip()
    if not combined:
        return None
    low = f"{file_name}\n{combined[:5000]}".lower()
    if "tari" in low or "tassa rifiuti" in low:
        return None
    if not any(k in low for k in ("servizio idrico", "acquedotto", "fognatura", "depurazione", "metri cubi", "m³", " mc", "bolletta acqua")):
        return None

    if source_format == "csv":
        csv_parsed = parse_structured_csv_bill_text(text, forced_kind="acqua", file_name=file_name)
        if csv_parsed:
            return csv_parsed

    invoice_number = _extract_doc_number(combined, ("fattura", "bolletta", "documento"))
    issue_date = _extract_issue_date(combined, file_name, msg_date)
    year, _, derived_period = extract_sort_key_and_year(combined, issue_date, kind="acqua")

    tot_m = re.search(
        r"(?:TOTALE\s+DA\s+PAGARE|TOTALE\s+FATTURA|TOTALE\s+BOLLETTA|IMPORTO\s+TOTALE|ImportoTotaleDocumento)\s*[:€\s]*([\d.,]+)",
        combined,
        re.IGNORECASE,
    )
    if not tot_m:
        tot_m = re.search(r"€\s*([\d]{1,4}[.,]\d{2})", combined)
    total_paid = round(parse_it_float(tot_m.group(1)), 2) if tot_m else 0.0
    if total_paid <= 0:
        return None

    water_rate_line = re.compile(
        r"\b(fascia|scaglione|agevolat[ao]|fino\s+a|oltre\s+\d|pro[\s-]?capite|tariffa|prezzo|corrispettivo|aliquota|minimo\s+contrattuale|componenti)\b|€\s*/\s*(?:mc|m3|m³)",
        re.IGNORECASE,
    )
    est_mc_re = re.compile(
        r"(?:consum[oi]\s+stimat[oi]|stima(?:\s+(?:dei\s+)?consumi)?|lettur[ae]\s+stimat[ae]|fatturazion[ae]\s+stimat[ae]|consumo\s+in\s+acconto|mc\s+stimati|m[³3]\s+stimati)\s*[:=]?\s*([\d.,]+)(?![./-]\d)\s*(?:m³|m3|mc|metri\s+cubi)?\b",
        re.IGNORECASE,
    )
    neutral_mc_re = re.compile(
        r"(?:consumo\s+fatturato|consumi\s+fatturati|consumo\s+totale|totale\s+consum[oi]|totale\s+mc|mc\s+fatturati|m[³3]\s+fatturati|acqua\s+fatturata|consumo\s+nel\s+periodo)\s*[:=]?\s*([\d.,]+)(?![./-]\d)\s*(?:m³|m3|mc|metri\s+cubi)?\b",
        re.IGNORECASE,
    )
    meas_mc_re = re.compile(
        r"(?:consum[oi]\s+(?:effettiv[oi]|rilevat[oi])|lettur[ae]\s+(?:effettiv[ae]|rilevat[ae])|differenza\s+letture)\s*[:=]?\s*([\d.,]+)(?![./-]\d)\s*(?:m³|m3|mc|metri\s+cubi)?\b",
        re.IGNORECASE,
    )
    unit_mc_re = re.compile(r"\b(\d+(?:[.,]\d+)?)\s*(?:mc|m3|m³|metri\s+cubi)\b", re.IGNORECASE)
    cubic_meters = 0.0
    non_tier_lines = [ln.strip() for ln in combined.splitlines() if ln.strip() and not water_rate_line.search(ln)]
    is_meas_line_re = re.compile(r"\b(?:rilevat[oaie]|effettiv[oaie]|conguaglio|storico|annuo|media)\b", re.IGNORECASE)
    is_est_line_re = re.compile(r"\b(?:stimat[oaie]|stima|acconto)\b", re.IGNORECASE)

    # 1. Explicit estimated cubic meters first (acqua bills follow consumo stimato)
    for idx, ln in enumerate(non_tier_lines):
        m = est_mc_re.search(ln)
        if m:
            cand = round(parse_it_float(m.group(1)), 1)
            if 0 < cand < 10000:
                cubic_meters = cand
                break
        if is_est_line_re.search(ln) or (idx > 0 and is_est_line_re.search(non_tier_lines[idx - 1])):
            u = unit_mc_re.search(ln)
            if u:
                cand = round(parse_it_float(u.group(1)), 1)
                if 0 < cand < 10000:
                    cubic_meters = cand
                    break
    # 2. Neutral billed cubic meters on non-measured lines
    if cubic_meters <= 0:
        for ln in non_tier_lines:
            if is_meas_line_re.search(ln):
                continue
            m = neutral_mc_re.search(ln)
            if m:
                cand = round(parse_it_float(m.group(1)), 1)
                if 0 < cand < 10000:
                    cubic_meters = cand
                    break
    # 3. Any explicit unit m³/mc on non-measured lines
    if cubic_meters <= 0:
        for ln in non_tier_lines:
            if is_meas_line_re.search(ln):
                continue
            m = unit_mc_re.search(ln)
            if m:
                cand = round(parse_it_float(m.group(1)), 1)
                if 0 < cand < 10000:
                    cubic_meters = cand
                    break
    # 4. Measured consumption only as last resort
    if cubic_meters <= 0:
        for ln in non_tier_lines:
            m = meas_mc_re.search(ln) or unit_mc_re.search(ln)
            if m:
                cand = round(parse_it_float(m.group(1)), 1)
                if 0 < cand < 10000:
                    cubic_meters = cand
                    break

    if not invoice_number:
        invoice_number = f"H2O_{year}_{issue_date.replace('/', '')}_{int(total_paid * 100)}"
    invoice_number = invoice_number[:40]

    note = f"Importata da {source_format.upper()} ({file_name})"
    if msg_date:
        note += f" · {msg_date[:16]}"

    return {
        "invoiceNumber": invoice_number,
        "issueDate": issue_date[:20],
        "year": year,
        "period": derived_period[:80],
        "cubicMeters": cubic_meters,
        "fixedCostEur": 0.0,
        "totalPaid": total_paid,
        "note": note[:240],
    }


def _materialize_bill_pdf(
    source: Dict[str, Any],
    kind_label: str,
    summary_lines: List[str],
    fallback_pdf_name: str,
) -> Tuple[bytes, str]:
    """Restituisce il PDF originale se disponibile, altrimenti genera un PDF riepilogativo dal file/email."""
    if source.get("pdf_bytes") and is_valid_pdf_bytes(source["pdf_bytes"]):
        return source["pdf_bytes"], str(source.get("file_name") or fallback_pdf_name)

    excerpt_lines = [ln.strip() for ln in str(source.get("text", "")).splitlines() if ln.strip()][:35]
    all_lines = summary_lines + ["", "--- ESTRATTO TESTO ORIGINALE ---"] + excerpt_lines
    pdf_bytes = build_summary_pdf_bytes(f"MY HOME - {kind_label.upper()}", all_lines)
    base_name = re.sub(r"\.[^.]+$", "", str(source.get("file_name") or fallback_pdf_name))
    return pdf_bytes, f"{base_name}_riepilogo.pdf"


def _peek_email_headers(
    mail: imaplib.IMAP4_SSL, msg_ids: List[bytes]
) -> List[Tuple[bytes, str, str, str]]:
    """Fetch only MESSAGE-ID, SUBJECT and FROM without downloading body/PDF attachments."""
    results: List[Tuple[bytes, str, str, str]] = []
    for mid in msg_ids:
        try:
            status, hdr_data = mail.fetch(
                mid, "(BODY.PEEK[HEADER.FIELDS (MESSAGE-ID SUBJECT FROM)])"
            )
            if status != "OK" or not hdr_data or not isinstance(hdr_data[0], tuple):
                continue
            hdr_msg = email.message_from_bytes(hdr_data[0][1])
            message_id = (hdr_msg.get("Message-ID") or "").strip()[:240]
            subj = decode_mime_header(hdr_msg.get("Subject"))
            frm = decode_mime_header(hdr_msg.get("From"))
            results.append((mid, message_id, subj, frm))
        except Exception as exc:
            print(f"Avviso lettura header email: {exc}")
    return results


def discover_inbox_candidates(
    mail: Optional[imaplib.IMAP4_SSL],
) -> Dict[str, List[Tuple[bytes, str, str, str]]]:
    if not mail:
        return {"csv": [], "elec": [], "water": [], "tari": []}

    csv_ids = imap_search_union(
        mail,
        [
            'FROM "notifichemailped@enel.com"',
            'FROM "e-distribuzione.it"',
            'FROM "e-distribuzione.com"',
            'SUBJECT "curve di carico"',
        ],
        max_results=20,
    )
    elec_ids = imap_search_union(
        mail,
        [
            'FROM "fatturazione.edison@intesa.it"',
            'FROM "edisonenergia.it"',
            'FROM "octopusenergy.it"',
            'FROM "enel.com"',
            'FROM "eniplenitude.com"',
            'FROM "engie.it"',
            'FROM "sorgenia.it"',
            'SUBJECT "Fattura Edison"',
            'SUBJECT "Bolletta Edison"',
            'SUBJECT "Octopus"',
            'SUBJECT "bolletta"',
            'SUBJECT "fattura luce"',
        ],
        max_results=20,
    )
    water_ids = imap_search_union(
        mail,
        [
            'FROM "acegasapsamga.it"',
            'SUBJECT "servizio idrico"',
            'SUBJECT "bolletta acqua"',
            'SUBJECT "fattura acqua"',
        ],
        max_results=20,
    )
    tari_ids = imap_search_union(
        mail,
        [
            'FROM "tassa_rifiuti@acegasapsamga.it"',
            'SUBJECT "TARI"',
            'SUBJECT "tassa rifiuti"',
            'SUBJECT "Avviso di pagamento"',
        ],
        max_results=20,
    )

    return {
        "csv": _peek_email_headers(mail, csv_ids),
        "elec": _peek_email_headers(mail, elec_ids),
        "water": _peek_email_headers(mail, water_ids),
        "tari": _peek_email_headers(mail, tari_ids),
    }


def extract_bills_from_candidates(
    mail: Optional[imaplib.IMAP4_SSL],
    candidates: Dict[str, List[Tuple[bytes, str, str, str]]],
    seen_message_ids: set[str],
) -> Tuple[
    List[Tuple[Dict[str, Any], bytes, str, str]],
    List[Tuple[Dict[str, Any], bytes, str, str]],
    List[Tuple[Dict[str, Any], bytes, str, str]],
]:
    if not mail:
        return [], [], []

    elec_items: List[Tuple[Dict[str, Any], bytes, str, str]] = []
    water_items: List[Tuple[Dict[str, Any], bytes, str, str]] = []
    tari_items: List[Tuple[Dict[str, Any], bytes, str, str]] = []

    elec_candidates = [
        item
        for item in candidates.get("elec", [])
        if (not item[1] or item[1] not in seen_message_ids)
        and "curve di carico" not in item[2].lower()
        and "notifichemailped@enel.com" not in item[3].lower()
    ]
    print(f"Email nuove candidate bolletta Luce in INBOX: {len(elec_candidates)} (su {len(candidates.get('elec', []))} totali)")
    for mid, message_id, _, _ in elec_candidates:
        try:
            _, msg_data = mail.fetch(mid, "(RFC822)")
            if not msg_data or not isinstance(msg_data[0], tuple):
                continue
            msg = email.message_from_bytes(msg_data[0][1])
            subj = decode_mime_header(msg.get("Subject"))
            frm = decode_mime_header(msg.get("From"))
            mdate = decode_mime_header(msg.get("Date"))

            for src in collect_bill_sources_from_email(msg):
                parsed = parse_electricity_bill_text(
                    src["text"], src["file_name"], src["format"], subj, frm, mdate
                )
                if parsed:
                    pdf_bytes, out_name = _materialize_bill_pdf(
                        src,
                        "Bolletta Luce",
                        [
                            f"Fornitore: {parsed['supplier']} ({parsed['offerName']})",
                            f"Fattura n.: {parsed['invoiceNumber']} del {parsed['issueDate']}",
                            f"Periodo: {parsed['period']}",
                            f"Consumo: {parsed['kwh']} kWh | Totale: {parsed['totalPaid']:.2f} EUR",
                            f"Sorgente: {src['format'].upper()} ({src['file_name']})",
                            f"Email: {subj} | Da: {frm}",
                        ],
                        "bolletta_luce.pdf",
                    )
                    elec_items.append((parsed, pdf_bytes, out_name, message_id))
                    break
        except Exception as exc:
            print(f"Email Luce ignorata senza errori: {exc}")

    water_candidates = [
        item
        for item in candidates.get("water", [])
        if (not item[1] or item[1] not in seen_message_ids)
        and "tari" not in item[2].lower()
        and "rifiuti" not in item[2].lower()
    ]
    print(f"Email nuove candidate bolletta Acqua in INBOX: {len(water_candidates)} (su {len(candidates.get('water', []))} totali)")
    for mid, message_id, _, _ in water_candidates:
        try:
            _, msg_data = mail.fetch(mid, "(RFC822)")
            if not msg_data or not isinstance(msg_data[0], tuple):
                continue
            msg = email.message_from_bytes(msg_data[0][1])
            subj = decode_mime_header(msg.get("Subject"))
            frm = decode_mime_header(msg.get("From"))
            mdate = decode_mime_header(msg.get("Date"))

            for src in collect_bill_sources_from_email(msg):
                parsed = parse_water_bill_text(src["text"], src["file_name"], src["format"], subj, mdate)
                if parsed:
                    pdf_bytes, out_name = _materialize_bill_pdf(
                        src,
                        "Bolletta Acqua",
                        [
                            f"Fattura n.: {parsed['invoiceNumber']} del {parsed['issueDate']}",
                            f"Periodo: {parsed['period']}",
                            f"Consumo: {parsed['cubicMeters']:.1f} mc | Totale: {parsed['totalPaid']:.2f} EUR",
                            f"Sorgente: {src['format'].upper()} ({src['file_name']})",
                            f"Email: {subj} | Da: {frm}",
                        ],
                        "bolletta_acqua.pdf",
                    )
                    water_items.append((parsed, pdf_bytes, out_name, message_id))
                    break
        except Exception as exc:
            print(f"Email Acqua ignorata senza errori: {exc}")

    tari_candidates = [
        item
        for item in candidates.get("tari", [])
        if not item[1] or item[1] not in seen_message_ids
    ]
    print(f"Email nuove candidate avvisi TARI in INBOX: {len(tari_candidates)} (su {len(candidates.get('tari', []))} totali)")
    for mid, message_id, _, _ in tari_candidates:
        try:
            _, msg_data = mail.fetch(mid, "(RFC822)")
            if not msg_data or not isinstance(msg_data[0], tuple):
                continue
            msg = email.message_from_bytes(msg_data[0][1])
            subj = decode_mime_header(msg.get("Subject"))
            frm = decode_mime_header(msg.get("From"))
            mdate = decode_mime_header(msg.get("Date"))

            for src in collect_bill_sources_from_email(msg):
                parsed = parse_tari_bill_text(src["text"], src["file_name"], src["format"], subj, mdate)
                if parsed:
                    pdf_bytes, out_name = _materialize_bill_pdf(
                        src,
                        "Avviso TARI",
                        [
                            f"Ente: {parsed['supplier']}",
                            f"Avviso n.: {parsed['noticeNumber']} del {parsed['issueDate']}",
                            f"Scadenza: {parsed['dueDate']} | Periodo: {parsed['period']}",
                            f"Totale: {parsed['totalPaid']:.2f} EUR",
                            f"Sorgente: {src['format'].upper()} ({src['file_name']})",
                            f"Email: {subj} | Da: {frm}",
                        ],
                        "avviso_tari.pdf",
                    )
                    tari_items.append((parsed, pdf_bytes, out_name, message_id))
                    break
        except Exception as exc:
            print(f"Email TARI ignorata senza errori: {exc}")

    return elec_items, water_items, tari_items


def init_firestore_admin() -> Tuple[Any, Any, str, Dict[str, Any]]:
    import firebase_admin
    from firebase_admin import auth as fb_auth
    from firebase_admin import credentials, firestore

    sa_raw = os.environ.get("FIREBASE_SERVICE_ACCOUNT", "").strip()
    if not sa_raw:
        raise RuntimeError(
            "Secret FIREBASE_SERVICE_ACCOUNT mancante su GitHub. "
            "Scarica la chiave privata JSON da Firebase Console -> gen-lang-client-0721850501 -> Service account."
        )
    sa_dict = json.loads(sa_raw)
    if not firebase_admin._apps:
        cred = credentials.Certificate(sa_dict)
        firebase_admin.initialize_app(cred, {"projectId": sa_dict.get("project_id", "gen-lang-client-0721850501")})

    db_id = os.environ.get(
        "FIRESTORE_DATABASE_ID",
        "ai-studio-30a168e3-8158-474f-b9f2-f717d7220314",
    ).strip()
    db_client = firestore.client(database_id=db_id)

    sync_state: Dict[str, Any] = {}
    try:
        state_snap = db_client.collection("appMeta").document("gmailSyncState").get()
        if state_snap.exists:
            sync_state = dict(state_snap.to_dict() or {})
    except Exception as exc:
        print(f"Nota lettura appMeta/gmailSyncState: {exc}")

    owner_uid = (
        os.environ.get("OWNER_UID", "").strip()
        or str(sync_state.get("ownerUid", "")).strip()
    )
    if not owner_uid:
        meta_snap = db_client.collection("appMeta").document("owner").get()
        if meta_snap.exists:
            owner_uid = str((meta_snap.to_dict() or {}).get("ownerUid", "")).strip()

    if not owner_uid:
        owner_email = os.environ.get("OWNER_EMAIL", "mauminieri@gmail.com").strip()
        try:
            user_rec = fb_auth.get_user_by_email(owner_email)
            owner_uid = user_rec.uid
            db_client.collection("appMeta").document("owner").set(
                {"ownerUid": owner_uid, "updatedAt": firestore.SERVER_TIMESTAMP}
            )
            print(f"Risolto e salvato ownerUid automatico per {owner_email}: {owner_uid}")
        except Exception as exc:
            raise RuntimeError(
                f"Impossibile determinare ownerUid su gen-lang-client-0721850501 "
                f"(accedi almeno una volta in app con {owner_email}): {exc}"
            ) from exc

    return db_client, firestore, owner_uid, sync_state


def _get_external_storage_backend() -> Optional[str]:
    if (
        os.environ.get("S3_ENDPOINT", "").strip()
        and os.environ.get("S3_BUCKET", "").strip()
        and os.environ.get("S3_ACCESS_KEY_ID", "").strip()
        and os.environ.get("S3_SECRET_ACCESS_KEY", "").strip()
    ):
        return "s3"
    return None


def _upload_binary_to_s3(object_key: str, data: bytes, mime_type: str) -> None:
    endpoint = os.environ.get("S3_ENDPOINT", "").strip().rstrip("/")
    if endpoint and not re.match(r"^https?://", endpoint, re.IGNORECASE):
        endpoint = f"https://{endpoint}"
    region = os.environ.get("S3_REGION", "").strip() or "auto"
    bucket = os.environ.get("S3_BUCKET", "").strip()
    access_key = os.environ.get("S3_ACCESS_KEY_ID", "").strip()
    secret_key = os.environ.get("S3_SECRET_ACCESS_KEY", "").strip()

    parsed = urllib.parse.urlparse(endpoint)
    host = parsed.netloc
    hostname = (parsed.hostname or "").lower()
    b2_match = re.match(r"^s3\.([a-z0-9-]+)\.backblazeb2\.com$", hostname)
    if b2_match and (not region or region.lower() == "auto"):
        region = b2_match.group(1)

    base_path = parsed.path.rstrip("/")
    canonical_uri = (
        f"{base_path}/{urllib.parse.quote(bucket, safe='')}/"
        f"{urllib.parse.quote(object_key, safe='/')}"
    )
    if not canonical_uri.startswith("/"):
        canonical_uri = "/" + canonical_uri

    now = datetime.now(timezone.utc)
    amz_date = now.strftime("%Y%m%dT%H%M%SZ")
    date_stamp = now.strftime("%Y%m%d")
    payload_hash = hashlib.sha256(data).hexdigest()

    canonical_headers = (
        f"content-type:{mime_type}\n"
        f"host:{host}\n"
        f"x-amz-content-sha256:{payload_hash}\n"
        f"x-amz-date:{amz_date}\n"
    )
    signed_headers = "content-type;host;x-amz-content-sha256;x-amz-date"
    canonical_request = "\n".join(
        ["PUT", canonical_uri, "", canonical_headers, signed_headers, payload_hash]
    )
    credential_scope = f"{date_stamp}/{region}/s3/aws4_request"
    string_to_sign = "\n".join(
        [
            "AWS4-HMAC-SHA256",
            amz_date,
            credential_scope,
            hashlib.sha256(canonical_request.encode("utf-8")).hexdigest(),
        ]
    )

    def _sign(key: bytes, msg: str) -> bytes:
        return hmac.new(key, msg.encode("utf-8"), hashlib.sha256).digest()

    k_date = _sign(("AWS4" + secret_key).encode("utf-8"), date_stamp)
    k_region = _sign(k_date, region)
    k_service = _sign(k_region, "s3")
    k_signing = _sign(k_service, "aws4_request")
    signature = hmac.new(k_signing, string_to_sign.encode("utf-8"), hashlib.sha256).hexdigest()

    auth_header = (
        f"AWS4-HMAC-SHA256 Credential={access_key}/{credential_scope}, "
        f"SignedHeaders={signed_headers}, Signature={signature}"
    )

    url = f"{parsed.scheme}://{host}{canonical_uri}"
    req = urllib.request.Request(
        url,
        data=data,
        method="PUT",
        headers={
            "Content-Type": mime_type,
            "Host": host,
            "x-amz-content-sha256": payload_hash,
            "x-amz-date": amz_date,
            "Authorization": auth_header,
        },
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        if resp.status < 200 or resp.status >= 300:
            raise RuntimeError(f"S3 upload HTTP {resp.status}")


def save_pdf_to_vault_firestore(
    db_client: Any,
    fb_firestore: Any,
    owner_uid: str,
    file_key: str,
    file_name: str,
    pdf_bytes: bytes,
) -> bool:
    clean_key = re.sub(r"[^a-zA-Z0-9_-]", "_", file_key)[:80] or "file_unknown"
    ext_backend = _get_external_storage_backend()
    max_allowed = 12_000_000 if ext_backend else 6_000_000
    if not pdf_bytes or len(pdf_bytes) > max_allowed:
        print(f"PDF {clean_key} saltato ({len(pdf_bytes)} bytes > limite {max_allowed}).")
        return False

    user_ref = db_client.collection("users").document(owner_uid)
    files_col = user_ref.collection("vaultFiles")
    chunks_col = user_ref.collection("vaultFileChunks")

    if ext_backend == "s3":
        try:
            object_key = f"users/{owner_uid}/{clean_key}"
            _upload_binary_to_s3(object_key, pdf_bytes, "application/pdf")

            files_col.document(clean_key).set(
                {
                    "ownerId": owner_uid,
                    "fileKey": clean_key,
                    "fileName": file_name.strip()[:140] or "bolletta.pdf",
                    "mimeType": "application/pdf",
                    "size": len(pdf_bytes),
                    "chunkCount": 0,
                    "storageBackend": ext_backend,
                    "updatedAt": fb_firestore.SERVER_TIMESTAMP,
                }
            )
            print(
                f"Archiviato PDF su Storage dedicato ({ext_backend.upper()}) + 1 doc metadati Firestore: "
                f"{clean_key} ({len(pdf_bytes)} bytes, 0 chunk Base64)"
            )
            return True
        except Exception as exc:
            print(f"Avviso upload storage esterno ({ext_backend}) fallito, fallback su Firestore compresso: {exc}")

    CHUNK_CHAR_SIZE = 600_000
    compressed_bytes = gzip.compress(pdf_bytes, compresslevel=9)
    if len(compressed_bytes) + 3 < len(pdf_bytes):
        payload_b64 = "GZ:" + base64.b64encode(compressed_bytes).decode("ascii")
    else:
        payload_b64 = base64.b64encode(pdf_bytes).decode("ascii")

    chunks = [payload_b64[i : i + CHUNK_CHAR_SIZE] for i in range(0, len(payload_b64), CHUNK_CHAR_SIZE)]
    if not chunks or len(chunks) > 16:
        return False

    meta_snap = files_col.document(clean_key).get()
    prev_chunks = int((meta_snap.to_dict() or {}).get("chunkCount", 0)) if meta_snap.exists else 0

    for start in range(0, len(chunks), 4):
        batch = db_client.batch()
        for offset, chunk_data in enumerate(chunks[start : start + 4]):
            idx = start + offset
            chunk_id = f"{clean_key}_chunk_{idx}"
            batch.set(
                chunks_col.document(chunk_id),
                {
                    "ownerId": owner_uid,
                    "fileKey": clean_key,
                    "chunkIndex": idx,
                    "data": chunk_data,
                    "createdAt": fb_firestore.SERVER_TIMESTAMP,
                },
            )
        batch.commit()

    final_batch = db_client.batch()
    final_batch.set(
        files_col.document(clean_key),
        {
            "ownerId": owner_uid,
            "fileKey": clean_key,
            "fileName": file_name.strip()[:140] or "bolletta.pdf",
            "mimeType": "application/pdf",
            "size": len(pdf_bytes),
            "chunkCount": len(chunks),
            "storageBackend": "firestore",
            "updatedAt": fb_firestore.SERVER_TIMESTAMP,
        },
    )
    for surplus in range(len(chunks), prev_chunks):
        final_batch.delete(chunks_col.document(f"{clean_key}_chunk_{surplus}"))
    final_batch.commit()
    print(f"Archiviato PDF su Firestore Vault: {clean_key} ({len(pdf_bytes)} bytes, {len(chunks)} chunk)")
    return True


def _resolve_notify_channels(db_client: Any, owner_id: str) -> Tuple[str, str, str]:
    email_to = os.environ.get("REMINDERS_EMAIL_TO", "").strip()
    phone = re.sub(r"[^\d]", "", os.environ.get("CALLMEBOT_PHONE", "").strip())
    api_key = os.environ.get("CALLMEBOT_API_KEY", "").strip()
    if not email_to or not phone or not api_key:
        try:
            snap = (
                db_client.collection("users")
                .document(owner_id)
                .collection("homeArticles")
                .document("rem_notify_config")
                .get()
            )
            if snap.exists:
                cfg = json.loads(str((snap.to_dict() or {}).get("manualExtractText", "") or "{}"))
                if not email_to and cfg.get("defaultEmail"):
                    email_to = str(cfg["defaultEmail"]).strip()
                if not phone and cfg.get("whatsappPhone"):
                    phone = re.sub(r"[^\d]", "", str(cfg["whatsappPhone"]).strip())
                if not api_key and cfg.get("callmebotApiKey"):
                    api_key = str(cfg["callmebotApiKey"]).strip()
        except Exception as exc:
            print(f"Nota lettura canali notifica da Firestore: {exc}")
    if not email_to:
        email_to = os.environ.get("GMAIL_USER", "").strip()
    return email_to, phone, api_key


def _persist_whatsapp_bot_status(
    db_client: Any,
    owner_id: str,
    status: str,
    http_code: int,
    message: str,
    resume_url: str = "",
    resume_phone: str = "",
) -> None:
    if db_client is None or not owner_id:
        return
    try:
        doc_ref = (
            db_client.collection("users")
            .document(owner_id)
            .collection("homeArticles")
            .document("rem_notify_config")
        )
        snap = doc_ref.get()
        if not snap.exists:
            return
        cfg = json.loads(str((snap.to_dict() or {}).get("manualExtractText", "") or "{}"))
        if not isinstance(cfg, dict):
            cfg = {}
        cfg["whatsappBotStatus"] = status
        cfg["whatsappBotStatusMessage"] = message[:300]
        cfg["whatsappBotLastCheckedAt"] = int(time.time() * 1000)
        if status == "ok":
            cfg.pop("whatsappBotResumeUrl", None)
            cfg.pop("whatsappBotResumePhone", None)
            cfg.pop("whatsappBotLastErrorHttp", None)
        else:
            cfg["whatsappBotLastErrorHttp"] = http_code
            if resume_url:
                cfg["whatsappBotResumeUrl"] = resume_url[:200]
            if resume_phone:
                cfg["whatsappBotResumePhone"] = resume_phone[:40]
        doc_ref.update({"manualExtractText": json.dumps(cfg, ensure_ascii=False)[:12000]})
    except Exception as exc:
        print(f"Nota salvataggio stato CallMeBot su Firestore: {exc}")


def notify_newly_imported_bills(
    db_client: Any,
    owner_id: str,
    imported_bills: List[Dict[str, str]],
) -> None:
    if not imported_bills:
        return

    email_to, phone, callmebot_key = _resolve_notify_channels(db_client, owner_id)
    gmail_user = os.environ.get("GMAIL_USER", "").strip()
    gmail_pass = os.environ.get("GMAIL_APP_PASSWORD", "").strip().replace(" ", "")

    lines_plain = [f"- [{b['kind']}] {b['summary']}" for b in imported_bills]

    if email_to and gmail_user and gmail_pass:
        try:
            msg = EmailMessage()
            msg["Subject"] = (
                f"[My Home] {len(imported_bills)} nuova bolletta importata automaticamente"
                if len(imported_bills) == 1
                else f"[My Home] {len(imported_bills)} nuove bollette importate automaticamente"
            )
            msg["From"] = gmail_user
            msg["To"] = email_to
            msg.set_content(
                "Ciao Maurizio,\n\n"
                "My Home ha rilevato e importato automaticamente nella sezione Bollette:\n\n"
                + "\n".join(lines_plain)
                + "\n\nApri l'app per verificare tutti i dettagli e il PDF:\n"
                + "https://mauriziominieri.github.io/my-home/\n"
            )
            with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=20) as smtp:
                smtp.login(gmail_user, gmail_pass)
                smtp.send_message(msg)
            print(f"Email di notifica nuove bollette inviata a {email_to}.")
        except Exception as exc:
            print(f"Avviso invio Email nuove bollette fallito: {exc}")

    if phone and callmebot_key:
        try:
            wa_body = (
                f"*My Home — Nuove bollette importate ({len(imported_bills)})*\n\n"
                + "\n".join(lines_plain)
                + "\n\nhttps://mauriziominieri.github.io/my-home/"
            )
            if len(wa_body) > 1400:
                wa_body = wa_body[:1397] + "..."
            wa_url = (
                "https://api.callmebot.com/whatsapp.php?phone="
                + urllib.parse.quote(phone, safe="")
                + "&text="
                + urllib.parse.quote(wa_body, safe="")
                + "&apikey="
                + urllib.parse.quote(callmebot_key, safe="")
            )
            req = urllib.request.Request(wa_url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=20) as resp:
                status = getattr(resp, "status", 200)
                body_text = resp.read().decode("utf-8", errors="replace")
                is_paused = status == 208 or bool(
                    re.search(r"account\s+is\s*(?:<b>)?\s*paused|send\s+the\s+word.*resume", body_text, re.I)
                )
                if is_paused:
                    url_m = re.search(r"https://wa\.me/[^\s\"'<>]+", body_text, re.I)
                    phone_m = re.search(r"to\s+your\s+bot\s*\(?\s*(\+[\d\s]{6,22})\s*\)?", body_text, re.I)
                    resume_url = url_m.group(0) if url_m else "https://wa.me/34644992698?text=Resume"
                    resume_phone = phone_m.group(1).strip() if phone_m else "+34 644 99 26 98"
                    msg = f"Account CallMeBot in pausa (HTTP {status}). Invia 'resume' a {resume_phone}."
                    print(f"Avviso CallMeBot in pausa (HTTP {status}): {resume_url}")
                    _persist_whatsapp_bot_status(
                        db_client, owner_id, "paused", status, msg, resume_url, resume_phone
                    )
                elif 200 <= status < 300:
                    print("Notifica WhatsApp nuove bollette inviata con successo.")
                    _persist_whatsapp_bot_status(
                        db_client, owner_id, "ok", status, "Bot WhatsApp CallMeBot attivo."
                    )
                else:
                    msg = f"Errore CallMeBot HTTP {status} su notifica bollette."
                    print(msg)
                    _persist_whatsapp_bot_status(db_client, owner_id, "error", status, msg)
        except Exception as exc:
            print(f"Avviso invio WhatsApp nuove bollette fallito: {exc}")
            _persist_whatsapp_bot_status(
                db_client, owner_id, "error", 0, f"Errore invio WhatsApp: {exc}"
            )
    else:
        print("Notifica WhatsApp saltata: CALLMEBOT_API_KEY o CALLMEBOT_PHONE non configurati.")


def _strip_leading_zeros_if_numeric(value: str) -> str:
    if value.isdigit():
        return value.lstrip("0") or "0"
    return value


def _is_synthetic_bill_id(value: str) -> bool:
    return bool(re.match(r"^(?:tari|luce|imp|h2o|acqua|edison)(?:_|$)", str(value or "").strip(), re.I))


def _canonical_elec_supplier_key(raw: str) -> str:
    s = str(raw or "").lower().strip()
    if not s:
        return "generic"
    for key in ("edison", "octopus", "enel", "engie", "sorgenia", "a2a", "hera", "acea", "illumia"):
        if key in s:
            return key
    if "plenitude" in s or re.search(r"\beni\b", s):
        return "plenitude"
    if re.search(r"\bnen\b", s):
        return "nen"
    norm = normalize_bill_identity(s)
    if not norm or norm in ("fornitoreluce", "luce", "energia"):
        return "generic"
    return norm


def _is_contract_like_elec_bill(data: Dict[str, Any]) -> bool:
    hay = f"{data.get('invoiceNumber', '')} {data.get('offerName', '')} {data.get('period', '')}".lower()
    return bool(re.search(r"\bcontratto\b", hay))


def _normalize_date_identity(raw: str) -> str:
    parsed = _parse_any_it_date_to_ymd(str(raw or "").strip())
    if parsed:
        y, mo, d = parsed
        return f"{y:04d}{mo:02d}{d:02d}"
    return ""


def _extract_month_range_parts(raw: str, fallback_year: Optional[int] = None) -> Optional[Dict[str, Any]]:
    source = str(raw or "").strip()
    if not source:
        return None

    m_num_dr = re.search(
        r"(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*(?:20)?\d{2})\s*(?:fino\s+al|al|a|[-–—/])\s*(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*(?:20)?\d{2})",
        source,
        re.IGNORECASE,
    )
    if m_num_dr:
        d1 = _parse_any_it_date_to_ymd(m_num_dr.group(1))
        d2 = _parse_any_it_date_to_ymd(m_num_dr.group(2))
        if d1 and d2:
            y1, m1, _ = d1
            y2, m2, _ = d2
            is_multi = (y1 != y2) or (m1 != m2)
            key = f"{m1:02d}-{m2:02d}-{y2:04d}" if is_multi else f"{m2:02d}-{y2:04d}"
            return {"start_mm": f"{m1:02d}", "end_mm": f"{m2:02d}", "end_year": f"{y2:04d}", "is_multi": is_multi, "key": key}

    m_iso = re.search(
        r"\b(20\d{2})[-/](0?[1-9]|1[0-2])\s*(?:[-–—/,]|al?|e)\s*(20\d{2})[-/](0?[1-9]|1[0-2])\b",
        source,
        re.IGNORECASE,
    )
    if m_iso:
        y1, m1, y2, m2 = m_iso.group(1), int(m_iso.group(2)), m_iso.group(3), int(m_iso.group(4))
        is_multi = (y1 != y2) or (m1 != m2)
        key = f"{m1:02d}-{m2:02d}-{y2}" if is_multi else f"{m2:02d}-{y2}"
        return {"start_mm": f"{m1:02d}", "end_mm": f"{m2:02d}", "end_year": y2, "is_multi": is_multi, "key": key}

    m_mmyy = re.search(
        r"\b(0?[1-9]|1[0-2])/(20\d{2})\s*(?:[-–—/,]|al?|e)\s*(0?[1-9]|1[0-2])/(20\d{2})\b",
        source,
        re.IGNORECASE,
    )
    if m_mmyy:
        m1, y1, m2, y2 = int(m_mmyy.group(1)), m_mmyy.group(2), int(m_mmyy.group(3)), m_mmyy.group(4)
        is_multi = (y1 != y2) or (m1 != m2)
        key = f"{m1:02d}-{m2:02d}-{y2}" if is_multi else f"{m2:02d}-{y2}"
        return {"start_mm": f"{m1:02d}", "end_mm": f"{m2:02d}", "end_year": y2, "is_multi": is_multi, "key": key}

    clean = source.upper()
    clean = re.sub(r"['’](\d{2})\b", r" 20\1", clean)
    clean = re.sub(r"([A-Z])(\d{4})\b", r"\1 \2", clean)
    month_matches = [
        IT_MONTHS_SHORT.get(tok, "")
        for tok in re.findall(
            r"\b(GENNAIO|FEBBRAIO|MARZO|APRILE|MAGGIO|GIUGNO|LUGLIO|AGOSTO|SETTEMBRE|OTTOBRE|NOVEMBRE|DICEMBRE|GEN|FEB|MAR|APR|MAG|GIU|LUG|AGO|SETT|SET|OTT|NOV|DIC)\b",
            clean,
        )
        if IT_MONTHS_SHORT.get(tok)
    ]
    year_matches = re.findall(r"\b(20\d{2})\b", clean)
    end_year = year_matches[-1] if year_matches else (str(fallback_year) if fallback_year and fallback_year >= 2000 else "")
    if len(month_matches) >= 2 and end_year:
        s_mm, e_mm = month_matches[0], month_matches[-1]
        s_yr = year_matches[0] if len(year_matches) >= 2 else end_year
        is_multi = (s_yr != end_year) or (s_mm != e_mm)
        key = f"{s_mm}-{e_mm}-{end_year}" if is_multi else f"{e_mm}-{end_year}"
        return {"start_mm": s_mm, "end_mm": e_mm, "end_year": end_year, "is_multi": is_multi, "key": key}
    if len(month_matches) == 1 and end_year:
        return {"start_mm": month_matches[0], "end_mm": month_matches[0], "end_year": end_year, "is_multi": False, "key": f"{month_matches[0]}-{end_year}"}
    return None


def _normalize_period_identity(raw: str, fallback_year: Optional[int] = None, fallback_sort_key: str = "") -> str:
    parts = _extract_month_range_parts(raw, fallback_year)
    if parts:
        return str(parts["key"])
    sk = str(fallback_sort_key or "").strip()
    if re.match(r"^\d{4}-\d{2}$", sk):
        return sk
    norm = normalize_bill_identity(raw)
    if norm:
        return norm
    return str(fallback_year) if fallback_year and fallback_year >= 2000 else ""


def _build_bill_identity_keys(kind: str, data: Dict[str, Any]) -> set[str]:
    keys: set[str] = set()
    try:
        year_val = int(data.get("year") or 0) or None
    except Exception:
        year_val = None
    try:
        total_val = float(data.get("totalPaid") or 0.0)
    except Exception:
        total_val = 0.0
    tot_str = f"{total_val:.2f}"
    issue_norm = _normalize_date_identity(str(data.get("issueDate", "")))
    raw_period = str(data.get("period", ""))
    range_parts = _extract_month_range_parts(raw_period, year_val)

    if kind == "luce":
        supplier = normalize_bill_identity(str(data.get("supplier", ""))) or "luce"
        supplier_canon = _canonical_elec_supplier_key(str(data.get("supplier", "")))
        is_contract = _is_contract_like_elec_bill(data)
        raw_inv = str(data.get("invoiceNumber", "")).strip()
        inv = normalize_bill_identity(raw_inv)
        inv_nz = _strip_leading_zeros_if_numeric(inv)
        synthetic = (not raw_inv) or _is_synthetic_bill_id(raw_inv)
        if inv:
            keys.add(f"luce:invoice:{supplier}:{inv}")
            keys.add(f"luce:invoice:{supplier_canon}:{inv}")
            if inv_nz != inv:
                keys.add(f"luce:invoice:{supplier}:{inv_nz}")
                keys.add(f"luce:invoice:{supplier_canon}:{inv_nz}")
            if not synthetic and len(inv) >= 4:
                keys.add(f"luce:invnum:{inv}")
                if len(inv_nz) >= 4:
                    keys.add(f"luce:invnum:{inv_nz}")
        period_norm = _normalize_period_identity(raw_period, year_val, str(data.get("sortKey", "")))
        try:
            kwh_val = float(data.get("kwh") or 0.0)
        except Exception:
            kwh_val = 0.0
        if issue_norm and kwh_val > 0 and total_val > 0:
            keys.add(f"luce:date_kwh_tot:{issue_norm}:{int(round(kwh_val))}:{tot_str}")
        if period_norm and kwh_val > 0 and total_val > 0:
            keys.add(f"luce:period_kwh_tot:{period_norm}:{int(round(kwh_val))}:{tot_str}")
        if not is_contract:
            if period_norm and total_val > 0:
                keys.add(f"luce:period_tot:{period_norm}:{tot_str}")
            if issue_norm and total_val > 0:
                keys.add(f"luce:date_tot:{issue_norm}:{tot_str}")
            if range_parts and range_parts["is_multi"]:
                keys.add(f"luce:range:{supplier_canon}:{range_parts['key']}")
                keys.add(f"luce:range_any:{range_parts['key']}")
    elif kind == "acqua":
        raw_inv = str(data.get("invoiceNumber", "")).strip()
        inv = normalize_bill_identity(raw_inv)
        inv_nz = _strip_leading_zeros_if_numeric(inv)
        if inv:
            keys.add(f"acqua:invoice:{inv}")
            if inv_nz != inv and len(inv_nz) >= 4:
                keys.add(f"acqua:invoice:{inv_nz}")
        period_norm = _normalize_period_identity(raw_period, year_val)
        try:
            mc_val = float(data.get("cubicMeters") or 0.0)
        except Exception:
            mc_val = 0.0
        if issue_norm and mc_val > 0 and total_val > 0:
            keys.add(f"acqua:date_mc_tot:{issue_norm}:{mc_val:.2f}:{tot_str}")
        if period_norm and mc_val > 0 and total_val > 0:
            keys.add(f"acqua:period_mc_tot:{period_norm}:{mc_val:.2f}:{tot_str}")
        if period_norm and total_val > 0:
            keys.add(f"acqua:period_tot:{period_norm}:{tot_str}")
        if issue_norm and total_val > 0:
            keys.add(f"acqua:date_tot:{issue_norm}:{tot_str}")
        if range_parts and range_parts["is_multi"]:
            keys.add(f"acqua:range:{range_parts['key']}")
    else:
        supplier = normalize_bill_identity(str(data.get("supplier", ""))) or "tari"
        raw_notice = str(data.get("noticeNumber", "")).strip()
        notice = normalize_bill_identity(raw_notice)
        notice_nz = _strip_leading_zeros_if_numeric(notice)
        synthetic = (not raw_notice) or _is_synthetic_bill_id(raw_notice)
        if notice:
            keys.add(f"tari:notice:{supplier}:{notice}")
            if notice_nz != notice:
                keys.add(f"tari:notice:{supplier}:{notice_nz}")
            if not synthetic and len(notice) >= 4:
                keys.add(f"tari:notnum:{notice}")
                if len(notice_nz) >= 4:
                    keys.add(f"tari:notnum:{notice_nz}")
        due_norm = _normalize_date_identity(str(data.get("dueDate", "")))
        period_norm = _normalize_period_identity(raw_period, year_val)
        if due_norm and period_norm and total_val > 0:
            keys.add(f"tari:due_period_tot:{due_norm}:{period_norm}:{tot_str}")
        if due_norm and issue_norm and total_val > 0:
            keys.add(f"tari:due_issue_tot:{due_norm}:{issue_norm}:{tot_str}")
        if due_norm and total_val > 0:
            keys.add(f"tari:due_tot:{due_norm}:{tot_str}")
        if period_norm and total_val > 0 and not re.match(r"^\d{4}$", period_norm):
            keys.add(f"tari:period_tot:{period_norm}:{tot_str}")

    return keys


def _load_existing_bill_keys(col_ref: Any, id_field: str, kind: str) -> Tuple[set[str], set[str]]:
    keys: set[str] = set()
    doc_ids: set[str] = set()
    try:
        for doc in col_ref.stream():
            doc_ids.add(doc.id)
            data = doc.to_dict() or {}
            raw_id = str(data.get(id_field, "")).strip()
            pdf_key = str(data.get("pdfFileKey", "")).strip()
            if raw_id:
                keys.add(normalize_bill_identity(raw_id))
            if pdf_key:
                keys.add(pdf_key)
            keys.update(_build_bill_identity_keys(kind, data))
    except Exception as exc:
        print(f"Avviso controllo bollette esistenti ({id_field}): {exc}")
    return keys, doc_ids


def main() -> None:
    mail = open_gmail_inbox_imap()
    if not mail:
        print("Controllo Gmail terminato: credenziali IMAP assenti (0 operazioni Firestore).")
        return

    try:
        candidates = discover_inbox_candidates(mail)
        csv_headers = candidates.get("csv", [])
        bill_headers = (
            candidates.get("elec", [])
            + candidates.get("water", [])
            + candidates.get("tari", [])
        )

        if not csv_headers and not bill_headers:
            print("Gmail INBOX: nessun CSV e nessuna bolletta candidata -> 0 letture e 0 scritture Firestore.")
            try:
                mail.logout()
            except Exception:
                pass
            return

        db_client, fb_firestore, owner_id, sync_state = init_firestore_admin()
        seen_bill_msg_ids = set(
            str(m).strip()
            for m in (sync_state.get("processedBillMessageIds") or [])
            if str(m).strip()
        )

        unseen_bills = [
            item
            for item in bill_headers
            if not item[1] or item[1] not in seen_bill_msg_ids
        ]

        if not csv_headers and not unseen_bills:
            print(
                f"Gmail INBOX: {len(bill_headers)} bollette in INBOX già verificate via Message-ID "
                "(1 lettura appMeta/gmailSyncState, 0 download PDF/query Firestore)."
            )
            try:
                mail.logout()
            except Exception:
                pass
            return

        readings_by_msg = (
            parse_csv_messages(mail, [item[0] for item in csv_headers])
            if csv_headers
            else {}
        )
        elec_items, water_items, tari_items = extract_bills_from_candidates(
            mail, candidates, seen_bill_msg_ids
        )

        tariff = TARIFF_EUR_PER_KWH
        cached_tariff = sync_state.get("tariffEurPerKwh")
        if isinstance(cached_tariff, (int, float)) and 0.05 <= float(cached_tariff) <= 2.0:
            tariff = float(cached_tariff)
        else:
            try:
                cfg_snap = (
                    db_client.collection("users")
                    .document(owner_id)
                    .collection("homeConfig")
                    .document("main")
                    .get()
                )
                if cfg_snap.exists:
                    raw_tariff = float((cfg_snap.to_dict() or {}).get("tariffEurPerKwh", tariff))
                    if 0.05 <= raw_tariff <= 2.0:
                        tariff = raw_tariff
            except Exception:
                pass

        newly_imported_bills: List[Dict[str, str]] = []
        verified_msgs_to_delete: List[bytes] = []
        user_ref = db_client.collection("users").document(owner_id)

        # 1. Consumi e-distribuzione -> Firestore energyReadings (usa ultima data memorizzata se disponibile)
        readings_col = user_ref.collection("energyReadings")
        latest_db_date: Optional[str] = None
        if readings_by_msg:
            cached_latest = str(sync_state.get("latestReadingDate", "")).strip()
            if re.match(r"^\d{4}-\d{2}-\d{2}$", cached_latest):
                latest_db_date = cached_latest
            else:
                try:
                    latest_docs = list(
                        readings_col.order_by("date", direction=fb_firestore.Query.DESCENDING)
                        .limit(1)
                        .stream()
                    )
                    if latest_docs:
                        raw_latest = str((latest_docs[0].to_dict() or {}).get("date", "")).strip()
                        if re.match(r"^\d{4}-\d{2}-\d{2}$", raw_latest):
                            latest_db_date = raw_latest
                except Exception as exc:
                    print(f"Avviso controllo ultima data consumi su Firestore: {exc}")
            if latest_db_date:
                print(
                    f"Consumi già presenti su Firestore fino al {latest_db_date}: "
                    "verranno inseriti solo i consumi successivi."
                )

        pending_readings_by_date: Dict[str, Dict[str, Any]] = {}
        skipped_existing_count = 0
        for msg_id, msg_readings in readings_by_msg.items():
            valid_items = [
                r for r in msg_readings if re.match(r"^\d{4}-\d{2}-\d{2}$", str(r.get("date", "")))
            ]
            if not valid_items:
                continue
            for r in valid_items:
                date_str = str(r["date"])
                if latest_db_date and date_str <= latest_db_date:
                    skipped_existing_count += 1
                    continue
                pending_readings_by_date[date_str] = r
            verified_msgs_to_delete.append(msg_id)

        new_latest_reading_date = latest_db_date or ""
        if pending_readings_by_date:
            sorted_dates = sorted(pending_readings_by_date.keys())
            new_latest_reading_date = max(new_latest_reading_date, sorted_dates[-1])
            items_to_save = [pending_readings_by_date[d] for d in sorted_dates]
            for i in range(0, len(items_to_save), 350):
                batch = db_client.batch()
                for r in items_to_save[i : i + 350]:
                    date_str = str(r["date"])
                    total_kwh = round(float(r.get("totalKwh", 0.0)), 2)
                    doc_id = f"day_{date_str.replace('-', '')}"
                    batch.set(
                        readings_col.document(doc_id),
                        {
                            "ownerId": owner_id,
                            "date": date_str,
                            "f1Kwh": round(float(r.get("f1Kwh", 0.0)), 2),
                            "f2Kwh": round(float(r.get("f2Kwh", 0.0)), 2),
                            "f3Kwh": round(float(r.get("f3Kwh", 0.0)), 2),
                            "totalKwh": total_kwh,
                            "peakKw": round(float(r.get("peakKw", 0.0)), 2),
                            "estimatedCostEur": round(total_kwh * tariff, 2),
                            "source": "e-distribuzione-api",
                            "createdAt": fb_firestore.SERVER_TIMESTAMP,
                        },
                    )
                batch.commit()
            print(f"Salvate {len(items_to_save)} nuove giornate consumi su Firestore.")
        elif skipped_existing_count > 0 and latest_db_date:
            print(
                f"Nessun nuovo consumo dopo il {latest_db_date} "
                f"(ignorate {skipped_existing_count} righe già presenti: 0 scritture Firestore)."
            )

        vault_files_col = user_ref.collection("vaultFiles")
        processed_msg_ids_list = [
            str(m).strip() for m in (sync_state.get("processedBillMessageIds") or []) if str(m).strip()
        ]
        state_dirty = (
            str(sync_state.get("ownerUid", "")).strip() != owner_id
            or sync_state.get("tariffEurPerKwh") != tariff
            or (new_latest_reading_date and new_latest_reading_date != sync_state.get("latestReadingDate"))
        )

        def _remember_msg_id(mid_str: str) -> None:
            nonlocal state_dirty
            if mid_str and mid_str not in seen_bill_msg_ids:
                seen_bill_msg_ids.add(mid_str)
                processed_msg_ids_list.append(mid_str)
                state_dirty = True

        # 2. Bollette Luce -> Firestore electricityBills + Vault PDF
        if elec_items:
            elec_col = user_ref.collection("electricityBills")
            existing_elec, existing_elec_ids = _load_existing_bill_keys(elec_col, "invoiceNumber", "luce")
            for b, pdf_bytes, file_name, message_id in elec_items:
                inv = str(b.get("invoiceNumber", "")).strip()
                if not inv:
                    continue
                slug = re.sub(r"[^a-zA-Z0-9_-]", "", inv) or f"L_{int(b.get('totalPaid', 0) * 100)}"
                supplier_slug = normalize_bill_identity(str(b.get("supplier", "luce")))[:12] or "luce"
                doc_prefix = "edison" if "edison" in supplier_slug else supplier_slug
                doc_id = f"{doc_prefix}_{slug}"
                file_key = f"bill_elec_{slug}"
                b_keys = _build_bill_identity_keys("luce", b)

                if (
                    normalize_bill_identity(inv) in existing_elec
                    or file_key in existing_elec
                    or doc_id in existing_elec_ids
                    or f"manual_elec_{slug}" in existing_elec_ids
                    or f"edison_{slug}" in existing_elec_ids
                    or any(k in existing_elec for k in b_keys)
                    or (elec_col.document(doc_id).get().exists and vault_files_col.document(file_key).get().exists)
                ):
                    print(f"Bolletta Luce {inv} ({b.get('period', '')}) già presente su Firestore: salto e memorizzo Message-ID.")
                    _remember_msg_id(message_id)
                    continue

                if not save_pdf_to_vault_firestore(db_client, fb_firestore, owner_id, file_key, file_name, pdf_bytes):
                    continue

                payload: Dict[str, Any] = {
                    "ownerId": owner_id,
                    "invoiceNumber": inv[:40],
                    "pdfFileKey": file_key,
                    "issueDate": str(b.get("issueDate", ""))[:20],
                    "sortKey": str(b.get("sortKey", ""))[:16],
                    "year": int(b.get("year", datetime.now(timezone.utc).year)),
                    "period": str(b.get("period", ""))[:80],
                    "supplier": str(b.get("supplier", "Fornitore Luce"))[:80],
                    "offerName": str(b.get("offerName", "Tariffa Luce"))[:100],
                    "kwh": int(b.get("kwh", 0)),
                    "punText": str(b.get("punText", "—"))[:60],
                    "variableCostPerKwh": float(b.get("variableCostPerKwh", 0.0)),
                    "canoneTv": float(b.get("canoneTv", 0.0)),
                    "electricityOnly": float(b.get("electricityOnly", 0.0)),
                    "totalPaid": float(b.get("totalPaid", 0.0)),
                    "createdAt": fb_firestore.SERVER_TIMESTAMP,
                }
                if b.get("note"):
                    payload["note"] = str(b["note"])[:240]
                elec_col.document(doc_id).set(payload)
                existing_elec.add(normalize_bill_identity(inv))
                existing_elec.add(file_key)
                existing_elec.update(b_keys)
                existing_elec_ids.add(doc_id)
                _remember_msg_id(message_id)
                newly_imported_bills.append(
                    {
                        "kind": "Bolletta Luce",
                        "summary": f"{payload['supplier']} · Fatt. {inv} ({payload['period']}) — {payload['kwh']} kWh · € {payload['totalPaid']:.2f}",
                    }
                )
                print(f"Bolletta Luce {inv} salvata su Firestore (email conservata in INBOX).")

        # 3. Bollette Acqua -> Firestore waterBills + Vault PDF
        if water_items:
            water_col = user_ref.collection("waterBills")
            existing_water, existing_water_ids = _load_existing_bill_keys(water_col, "invoiceNumber", "acqua")
            for w, pdf_bytes, file_name, message_id in water_items:
                inv = str(w.get("invoiceNumber", "")).strip()
                if not inv:
                    continue
                slug = re.sub(r"[^a-zA-Z0-9_-]", "", inv) or f"W_{int(w.get('totalPaid', 0) * 100)}"
                doc_id = f"acegas_{slug}"
                file_key = f"bill_water_{slug}"
                w_keys = _build_bill_identity_keys("acqua", w)

                if (
                    normalize_bill_identity(inv) in existing_water
                    or file_key in existing_water
                    or doc_id in existing_water_ids
                    or f"manual_water_{slug}" in existing_water_ids
                    or any(k in existing_water for k in w_keys)
                    or (water_col.document(doc_id).get().exists and vault_files_col.document(file_key).get().exists)
                ):
                    print(f"Bolletta Acqua {inv} ({w.get('period', '')}) già presente su Firestore: salto e memorizzo Message-ID.")
                    _remember_msg_id(message_id)
                    continue

                if not save_pdf_to_vault_firestore(db_client, fb_firestore, owner_id, file_key, file_name, pdf_bytes):
                    continue

                water_col.document(doc_id).set(
                    {
                        "ownerId": owner_id,
                        "invoiceNumber": inv[:40],
                        "pdfFileKey": file_key,
                        "issueDate": str(w.get("issueDate", ""))[:20],
                        "year": int(w.get("year", datetime.now(timezone.utc).year)),
                        "period": str(w.get("period", ""))[:80],
                        "cubicMeters": float(w.get("cubicMeters", 0.0)),
                        "fixedCostEur": float(w.get("fixedCostEur", 0.0)),
                        "totalPaid": float(w.get("totalPaid", 0.0)),
                        "note": str(w.get("note", ""))[:240],
                        "createdAt": fb_firestore.SERVER_TIMESTAMP,
                    }
                )
                existing_water.add(normalize_bill_identity(inv))
                existing_water.add(file_key)
                existing_water.update(w_keys)
                existing_water_ids.add(doc_id)
                _remember_msg_id(message_id)
                newly_imported_bills.append(
                    {
                        "kind": "Bolletta Acqua",
                        "summary": f"AcegasApsAmga · Fatt. {inv} ({w['period']}) — {float(w.get('cubicMeters', 0.0)):.1f} mc · € {float(w.get('totalPaid', 0.0)):.2f}",
                    }
                )
                print(f"Bolletta Acqua {inv} salvata su Firestore (email conservata in INBOX).")

        # 4. Avvisi TARI -> Firestore tariBills + Vault PDF
        if tari_items:
            tari_col = user_ref.collection("tariBills")
            existing_tari, existing_tari_ids = _load_existing_bill_keys(tari_col, "noticeNumber", "tari")
            for t, pdf_bytes, file_name, message_id in tari_items:
                notice = str(t.get("noticeNumber", "")).strip()
                if not notice:
                    continue
                slug = re.sub(r"[^a-zA-Z0-9_-]", "", notice) or f"T_{int(t.get('totalPaid', 0) * 100)}"
                doc_id = f"tari_{slug}"
                file_key = f"bill_tari_{slug}"
                t_keys = _build_bill_identity_keys("tari", t)

                if (
                    normalize_bill_identity(notice) in existing_tari
                    or file_key in existing_tari
                    or doc_id in existing_tari_ids
                    or any(k in existing_tari for k in t_keys)
                    or (tari_col.document(doc_id).get().exists and vault_files_col.document(file_key).get().exists)
                ):
                    print(f"Avviso TARI {notice} ({t.get('period', '')}) già presente su Firestore: salto e memorizzo Message-ID.")
                    _remember_msg_id(message_id)
                    continue

                if not save_pdf_to_vault_firestore(db_client, fb_firestore, owner_id, file_key, file_name, pdf_bytes):
                    continue

                tari_col.document(doc_id).set(
                    {
                        "ownerId": owner_id,
                        "noticeNumber": notice[:50],
                        "pdfFileKey": file_key,
                        "issueDate": str(t.get("issueDate", "—"))[:20],
                        "dueDate": str(t.get("dueDate", "—"))[:20],
                        "year": int(t.get("year", datetime.now(timezone.utc).year)),
                        "period": str(t.get("period", ""))[:80],
                        "supplier": str(t.get("supplier", "AcegasApsAmga (TARI)"))[:80],
                        "totalPaid": float(t.get("totalPaid", 0.0)),
                        "paid": bool(t.get("paid", False)),
                        "source": "gmail-pdf",
                        "note": str(t.get("note", ""))[:240],
                        "createdAt": fb_firestore.SERVER_TIMESTAMP,
                    }
                )
                existing_tari.add(normalize_bill_identity(notice))
                existing_tari.add(file_key)
                existing_tari.update(t_keys)
                existing_tari_ids.add(doc_id)
                _remember_msg_id(message_id)
                newly_imported_bills.append(
                    {
                        "kind": "TARI",
                        "summary": f"{t['supplier']} · Avviso {notice} (scad. {t['dueDate']}) — € {float(t.get('totalPaid', 0.0)):.2f}",
                    }
                )
                print(f"Avviso TARI {notice} salvato su Firestore (email conservata in INBOX).")

        # Memorizza anche eventuali Message-ID scartati perché duplicati o non-bolletta per evitare ri-scansioni future
        for item in unseen_bills:
            _remember_msg_id(item[1])

        if state_dirty:
            db_client.collection("appMeta").document("gmailSyncState").set(
                {
                    "ownerUid": owner_id,
                    "tariffEurPerKwh": tariff,
                    "latestReadingDate": new_latest_reading_date,
                    "processedBillMessageIds": processed_msg_ids_list[-120:],
                    "updatedAt": fb_firestore.SERVER_TIMESTAMP,
                }
            )

        # 5. Invia avviso Email + WhatsApp SOLO per le nuove bollette appena importate
        if newly_imported_bills:
            notify_newly_imported_bills(db_client, owner_id, newly_imported_bills)

        # 6. Sposta nel Cestino solo le email CSV e-distribuzione salvate (le bollette restano SEMPRE in INBOX)
        if verified_msgs_to_delete:
            delete_processed_emails(mail, list(set(verified_msgs_to_delete)))
        else:
            print("Nessuna email CSV e-distribuzione da spostare (le bollette restano sempre in INBOX).")
            if mail:
                try:
                    mail.logout()
                except Exception:
                    pass
    except Exception:
        if mail:
            try:
                mail.logout()
            except Exception:
                pass
        raise


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"Errore sync Gmail e-distribuzione e bollette: {exc}", file=sys.stderr)
        sys.exit(1)
