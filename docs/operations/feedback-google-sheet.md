# Beta-Feedback in ein Google Sheet sichern

Die Beta läuft auf Render Free **ohne festen Speicher**. `.data/feedback.json` geht bei jedem
Einschlafen (15 Min. ohne Aufruf) und bei jedem Deploy verloren. Deshalb schickt der Server jedes
Feedback sofort per Webhook (`AUTOMATION_FEEDBACK_WEBHOOK_URL`) in ein privates Google Sheet.

## Einrichtung (ca. 5 Minuten, kostenlos)

1. Neues Google Sheet anlegen, z. B. „TechSpec Beta-Feedback“.
2. **Erweiterungen → Apps Script**, den Inhalt von `Code.gs` durch das Skript unten ersetzen, speichern.
3. **Projekteinstellungen (Zahnrad) → Skripteigenschaften → Eigenschaft hinzufügen:**
   Name `WEBHOOK_KEY`, Wert = ein langes Zufallswort (z. B. 32 Zeichen). Nirgends sonst speichern außer bei Render.
4. **Bereitstellen → Neue Bereitstellung → Typ „Web-App“**: Ausführen als *Ich*, Zugriff *Jeder*. Bereitstellen,
   Zugriff erlauben, die **Web-App-URL** (`https://script.google.com/macros/s/…/exec`) kopieren.
5. Im Editor die Funktion `setup` einmal ausführen (legt Kopfzeile und den täglichen 180-Tage-Löschjob an).
6. Render → `techspec-scanner-beta` → Environment:
   `AUTOMATION_FEEDBACK_WEBHOOK_URL` = `<Web-App-URL>?key=<WEBHOOK_KEY>` → Save (löst Neustart aus).
   Außerdem `AUTOMATION_WEBHOOK_TIMEOUT_MS` = `10000` (Apps Script braucht oft länger als 2,5 s).
   Optional `PRIVACY_PUBLICATION_DATE` = `2026-12-10` (neue Datenschutzerklärung).
7. Prüfen: `https://techspec-scanner-beta.onrender.com/api/health` → `automation.feedbackWebhookConfigured: true`.
   Dann in der Beta ein Test-Feedback senden; es muss als neue Zeile im Sheet erscheinen.

Hinweis: Apps Script kann keine HTTP-Header lesen, deshalb steht der Schlüssel in der URL statt in
`AUTOMATION_WEBHOOK_SECRET`. Die URL ist nur bei Render gespeichert; `/api/health` zeigt nur den Host.

## Skript

```javascript
const SHEET_NAME = "Feedback";
const RETENTION_DAYS = 180;
const INTEREST_SHEET = "Interessenten";
const INTEREST_HEADERS = ["Empfangen", "E-Mail", "Gerät", "Sprache", "Einwilligung", "Angeschrieben am"];
const HEADERS = ["Empfangen", "Erstellt", "ID", "Kategorie", "Bewertung", "Urteil", "Seite",
  "Nachricht", "Kontakt", "App-Version", "Bildschirm", "Install-ID", "User-Agent"];

function doPost(e) {
  const key = PropertiesService.getScriptProperties().getProperty("WEBHOOK_KEY");
  if (!key || !e || !e.parameter || e.parameter.key !== key) {
    return ContentService.createTextOutput("forbidden");
  }
  const data = JSON.parse(e.postData.contents || "{}");
  const f = data.feedback || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (data.event === "beta_interest_received" && data.interest) {
      const i = data.interest;
      interestSheet_().appendRow([new Date(), i.email || "", i.device || "", i.lang || "", i.consent || "", ""]);
      return ContentService.createTextOutput("ok");
    }
    sheet_().appendRow([new Date(), f.createdAt || "", f.id || "", f.category || "", f.rating || "",
      f.verdict || "", f.page || "", f.message || "", f.contact || "", f.appVersion || "",
      typeof f.screen === "object" ? JSON.stringify(f.screen) : (f.screen || ""),
      f.installId || "", f.userAgent || ""]);
  } finally {
    lock.releaseLock();
  }
  return ContentService.createTextOutput("ok");
}

function setup() {
  sheet_();
  ScriptApp.getProjectTriggers().forEach(t => {
    if (t.getHandlerFunction() === "deleteOld") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("deleteOld").timeBased().everyDays(1).atHour(3).create();
}

function deleteOld() {
  [sheet_(), interestSheet_()].forEach(deleteOldIn_);
}

function deleteOldIn_(sh) {
  const cutoff = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
  const rows = sh.getDataRange().getValues();
  for (let i = rows.length - 1; i >= 1; i--) {
    const t = rows[i][0] instanceof Date ? rows[i][0].getTime() : Date.parse(rows[i][0]);
    if (t && t < cutoff) sh.deleteRow(i + 1);
  }
}

function interestSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(INTEREST_SHEET) || ss.insertSheet(INTEREST_SHEET);
  if (sh.getLastRow() === 0) sh.appendRow(INTEREST_HEADERS);
  return sh;
}

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) sh.appendRow(HEADERS);
  return sh;
}
```

## Beta-Interessenten von der Website (ab 17.12.2026)

Die Seite „Beta testen“ der Website hat ein Eintragefeld. Der Server (`POST /api/interest`) prüft
E-Mail und Häkchen und schickt die Anmeldung über denselben Webhook ins Sheet. Auf dem Server wird
nichts gespeichert. Erlaubte Website-Adressen: `WEBSITE_ALLOWED_ORIGINS` (Standard: die Render-Website
und techspecscanner.com mit/ohne www). Pro Verbindung max. 8 Anmeldungen pro Stunde, dazu ein
unsichtbares Fallenfeld gegen Bots.

- **Mit dem aktuellen Skript oben** landen Anmeldungen im eigenen Tab „Interessenten“
  (Spalten: Empfangen, E-Mail, Gerät, Sprache, Einwilligung, Angeschrieben am). Nach dem Einfügen des
  neuen Skripts: **Bereitstellen → Bereitstellungen verwalten → Bearbeiten → Version „Neue Version“**,
  damit die gleiche Web-App-URL den neuen Code nutzt. Danach `setup` einmal ausführen.
- **Mit dem alten Skript** landen sie trotzdem im Tab „Feedback“ (Kategorie „Beta-Interesse (Website)“,
  E-Mail in der Spalte „Kontakt“). Es geht also nichts verloren.
- Ist kein Webhook eingerichtet, zeigt die Website „Bitte schreib uns stattdessen eine E-Mail“.
- Löschung: Einträge nach 180 Tagen automatisch (Datenschutzerklärung). Auf Wunsch sofort von Hand löschen.
