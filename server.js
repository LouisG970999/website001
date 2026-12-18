const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { createAiProviders, analyzeWithProviders } = require("./ai-providers");

const root = __dirname;
const publicDir = path.join(root, "public");
const dataDir = path.join(root, ".data");
const usageFile = path.join(dataDir, "usage.json");
const feedbackFile = path.join(dataDir, "feedback.json");
loadEnv(path.join(root, ".env"));

const SERVER_VERSION = "20261218-3";
const SERVER_STARTED_AT = new Date().toISOString();
const PORT = Number(process.env.PORT || 3000);
const APP_MODE = normalizeAppMode(process.env.APP_MODE);
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const GEMINI_FAST_MODEL = process.env.GEMINI_FAST_MODEL || process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const GEMINI_STRONG_MODEL = process.env.GEMINI_STRONG_MODEL || "gemini-3.8-flash";
const AI = createAiProviders(process.env);
for (const warning of AI.warnings) console.warn(`[ai] ${warning}`);
const DAILY_SCAN_LIMIT = Number(process.env.DAILY_SCAN_LIMIT || 80);
const MONTHLY_SCAN_LIMIT = Number(process.env.MONTHLY_SCAN_LIMIT || 800);
const DAILY_WARNING_LIMIT = Number(process.env.DAILY_WARNING_LIMIT || Math.floor(DAILY_SCAN_LIMIT * 0.8));
const MONTHLY_WARNING_LIMIT = Number(process.env.MONTHLY_WARNING_LIMIT || Math.floor(MONTHLY_SCAN_LIMIT * 0.8));
const INSTALL_DAILY_SCAN_LIMIT = Number(process.env.INSTALL_DAILY_SCAN_LIMIT || 25);
const INSTALL_MONTHLY_SCAN_LIMIT = Number(process.env.INSTALL_MONTHLY_SCAN_LIMIT || 250);
const INSTALL_DAILY_WARNING_LIMIT = Number(process.env.INSTALL_DAILY_WARNING_LIMIT || Math.floor(INSTALL_DAILY_SCAN_LIMIT * 0.8));
const INSTALL_MONTHLY_WARNING_LIMIT = Number(process.env.INSTALL_MONTHLY_WARNING_LIMIT || Math.floor(INSTALL_MONTHLY_SCAN_LIMIT * 0.8));
const RATE_LIMIT_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000);
const RATE_LIMIT_MAX_REQUESTS = Number(process.env.RATE_LIMIT_MAX_REQUESTS || 12);
const MAX_ANALYZE_BODY_BYTES = Number(process.env.MAX_ANALYZE_BODY_BYTES || 14 * 1024 * 1024);
const MAX_FEEDBACK_BODY_BYTES = Number(process.env.MAX_FEEDBACK_BODY_BYTES || 128 * 1024);
const MAX_IMAGE_BASE64_CHARS = Number(process.env.MAX_IMAGE_BASE64_CHARS || 6_500_000);
// Text that goes into the AI prompt is capped so it cannot inflate cost or be abused.
const MAX_NOTES_CHARS = 1000;
const MAX_QUESTION_CHARS = 600;
const MAX_PROJECT_NAME_CHARS = 120;
const MAX_MEASUREMENT_CHARS = 60;
const FEEDBACK_RETENTION_DAYS = clampNumber(process.env.FEEDBACK_RETENTION_DAYS || 180, 1, 3650) || 180;
const INSTALL_USAGE_RETENTION_DAYS = clampNumber(process.env.INSTALL_USAGE_RETENTION_DAYS || 90, 1, 3650) || 90;
const BETA_ACCESS_CODE = (process.env.BETA_ACCESS_CODE || "").trim();
const FEEDBACK_ADMIN_CODE = (process.env.FEEDBACK_ADMIN_CODE || "").trim();
const AUTOMATION_FEEDBACK_WEBHOOK_URL = String(process.env.AUTOMATION_FEEDBACK_WEBHOOK_URL || process.env.N8N_FEEDBACK_WEBHOOK_URL || "").trim();
const AUTOMATION_WEBHOOK_SECRET = String(process.env.AUTOMATION_WEBHOOK_SECRET || process.env.N8N_WEBHOOK_SECRET || "").trim();
const AUTOMATION_WEBHOOK_TIMEOUT_MS = clampNumber(process.env.AUTOMATION_WEBHOOK_TIMEOUT_MS || 2500, 500, 10000) || 2500;
const NATIVE_ALLOWED_ORIGINS = new Set(
  String(process.env.NATIVE_ALLOWED_ORIGINS || "capacitor://localhost,http://localhost")
    .split(",")
    .map(value => value.trim())
    .filter(Boolean)
);
// Public website (static site) may send beta sign-ups to /api/interest only.
const WEBSITE_ALLOWED_ORIGINS = new Set(
  String(process.env.WEBSITE_ALLOWED_ORIGINS || "https://techspec-scanner-website.onrender.com,https://techspecscanner.com,https://www.techspecscanner.com")
    .split(",")
    .map(value => value.trim())
    .filter(Boolean)
);
const INTEREST_WINDOW_MS = 60 * 60_000;
const INTEREST_MAX_PER_WINDOW = 8;
const interestBuckets = new Map();
const rateLimitBuckets = new Map();
// Brute-force protection for the beta and admin codes: after too many wrong codes
// from one client, all code checks from that client are refused for a while.
const CODE_ATTEMPT_WINDOW_MS = 15 * 60_000;
const CODE_ATTEMPT_MAX_FAILURES = 8;
const failedCodeAttempts = new Map();

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml; charset=utf-8"
};

const server = http.createServer(async (req, res) => {
  try {
    const corsAllowed = applyCorsHeaders(req, res);
    if (req.method === "OPTIONS") {
      if (!corsAllowed || !isNativeCorsPath(req.url)) {
        sendError(res, 403, "CORS_ORIGIN_DENIED", "This request origin is not allowed.");
        return;
      }
      res.writeHead(204, {
        ...securityHeaders(res),
        "Cache-Control": "no-store"
      });
      res.end();
      return;
    }

    if (req.method === "GET" && req.url === "/api/health") {
      const installId = getInstallId(req);
      // In production only the admin (feedback admin code) sees full server details.
      // Everyone else gets what the app needs: status, mode and their own device quota.
      if (!canSeeServerDetails(req)) {
        const installation = getInstallUsageSnapshot(readUsage(), installId);
        const preflight = getPreflightSnapshot(req);
        sendJson(res, 200, {
          ok: true,
          aiConfigured: AI.isConfigured,
          appMode: APP_MODE,
          betaAccessRequired: isBetaAccessRequired(),
          serverVersion: SERVER_VERSION,
          localAccessUrls: [],
          usage: { daily: installation.daily, monthly: installation.monthly, installation },
          retention: getRetentionSnapshot(),
          preflight: { ok: preflight.ok, blockingCount: preflight.blockingCount }
        });
        return;
      }
      sendJson(res, 200, {
        ok: true,
        geminiConfigured: Boolean(GEMINI_API_KEY),
        aiConfigured: AI.isConfigured,
        ai: AI.snapshot(),
        model: AI.chain[0] ? AI.modelFor(AI.chain[0], "fast") : GEMINI_FAST_MODEL,
        strongModel: AI.chain[0] ? AI.modelFor(AI.chain[0], "strong") : GEMINI_STRONG_MODEL,
        appMode: APP_MODE,
        betaAccessRequired: isBetaAccessRequired(),
        serverVersion: SERVER_VERSION,
        startedAt: SERVER_STARTED_AT,
        localAccessUrls: getPublicLocalAccessUrls(),
        usage: getUsageSnapshot(undefined, installId),
        retention: getRetentionSnapshot(),
        automation: getAutomationSnapshot(),
        preflight: getPreflightSnapshot(req)
      });
      return;
    }

    if (req.method === "GET" && req.url === "/api/preflight") {
      if (!canSeeServerDetails(req)) {
        sendError(res, 403, "ADMIN_ACCESS_REQUIRED", "A valid feedback admin code is required.");
        return;
      }
      sendJson(res, 200, getPreflightSnapshot(req));
      return;
    }

    if (req.method === "GET" && req.url === "/api/usage") {
      const snapshot = getUsageSnapshot(undefined, getInstallId(req));
      sendJson(res, 200, canSeeServerDetails(req) ? snapshot : publicUsageSnapshot(snapshot));
      return;
    }

    if (req.method === "POST" && req.url === "/api/beta-access") {
      await handleBetaAccess(req, res);
      return;
    }

    if (req.method === "POST" && req.url === "/api/feedback") {
      await handleFeedback(req, res);
      return;
    }

    if (req.method === "GET" && req.url === "/api/feedback/export") {
      handleFeedbackExport(req, res);
      return;
    }

    if (req.method === "POST" && req.url === "/api/feedback/delete") {
      await handleFeedbackDelete(req, res);
      return;
    }

    if (req.method === "POST" && req.url === "/api/interest") {
      await handleInterest(req, res);
      return;
    }

    if (req.method === "POST" && req.url === "/api/analyze") {
      await handleAnalyze(req, res);
      return;
    }

    if (req.method === "GET") {
      serveStatic(req, res);
      return;
    }

    sendError(res, 405, "METHOD_NOT_ALLOWED", "Method not allowed.");
  } catch (error) {
    console.error(error);
    sendError(
      res,
      error.statusCode || 500,
      error.code || "SERVER_ERROR",
      error.publicMessage || "Something went wrong while processing the request."
    );
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`TechSpec Scanner running at http://localhost:${PORT}`);
  console.log("Use your laptop's local IP address to open it from an iPhone on the same Wi-Fi.");
});

async function handleAnalyze(req, res) {
  const installId = getInstallId(req);
  if (!checkBetaAccess(req, res, "A valid beta access code is required for this app build.")) return;

  const clientId = `${getClientId(req)}:${installId}`;
  const rateCheck = checkRateLimit(clientId);
  if (!rateCheck.allowed) {
    sendError(res, 429, "RATE_LIMITED", "Too many scan requests. Please wait a moment and try again.", {
      retryAfterSeconds: rateCheck.retryAfterSeconds,
      usage: publicUsageSnapshot(getUsageSnapshot(undefined, installId))
    });
    return;
  }

  const limitCheck = checkUsageLimit(installId);
  if (!limitCheck.allowed) {
    sendError(res, 429, limitCheck.code || "USAGE_LIMIT_REACHED", limitCheck.message, {
      usage: publicUsageSnapshot(getUsageSnapshot(undefined, installId))
    });
    return;
  }

  const body = await readJsonBody(req, MAX_ANALYZE_BODY_BYTES);
  const notes = sanitizeText(body.notes, MAX_NOTES_CHARS);
  const question = sanitizeText(body.question, MAX_QUESTION_CHARS);
  const projectName = sanitizeText(body.projectName, MAX_PROJECT_NAME_CHARS);
  const scanMode = normalizeScanMode(body.scanMode);
  const photoChecklist = normalizeChecklist(body.photoChecklist);
  const measurements = normalizeMeasurements(body.measurements);
  const language = normalizeLanguage(body.language);
  const images = normalizeImages(body);

  if (!images.length) {
    sendError(res, 400, "MISSING_IMAGE", "Missing image data.");
    return;
  }

  if (!AI.chain[0] && APP_MODE === "production") {
    sendError(res, 503, "AI_NOT_CONFIGURED", "The analysis service is not available right now. Please try again later.");
    return;
  }

  const tier = chooseModelTier({ scanMode, images, measurements });
  const primaryProvider = AI.chain[0];
  const model = primaryProvider ? AI.modelFor(primaryProvider, tier) : (tier === "strong" ? GEMINI_STRONG_MODEL : GEMINI_FAST_MODEL);
  if (!primaryProvider) {
    const usage = incrementUsage({ model, source: "demo", installId });
    sendJson(res, 200, {
      source: "demo",
      model,
      usage,
      result: capConfidence(demoComponentResult(notes, scanMode, language))
    });
    return;
  }

  const { prompt, systemPrompt, schema } = buildAnalysisRequest({ notes, question, scanMode, photoChecklist, measurements, projectName, language });
  // Fault diagnosis needs a closer look: higher thinking level on the same (cheap) model.
  const thinkingLevel = wantsInspection(question, notes) ? "high" : undefined;
  const analysis = await analyzeWithProviders(AI, { prompt, systemPrompt, schema, images, tier, thinkingLevel });
  // Count the scan only after the AI returned a result, so failed scans do not use up the free quota.
  const usage = incrementUsage({ model: analysis.model, source: analysis.provider.id, installId });
  sendJson(res, 200, {
    source: analysis.provider.id,
    provider: analysis.provider.label,
    model: analysis.model,
    fallbackUsed: analysis.attempts.length > 0,
    usage: APP_MODE === "production" ? publicUsageSnapshot(usage) : usage,
    result: capConfidence(analysis.result, { hasMeasurements: measurements.length > 0 })
  });
}

// Liability: no scan result may ever claim 100 % certainty.
const MAX_CONFIDENCE = 0.95;
const NOT_A_COMPONENT_MAX_CONFIDENCE = 0.2;
// Safety net: the model sometimes flags circuit boards and electronic parts as
// "not a component". If its own description names a technical part, trust that.
const TECHNICAL_PART_PATTERN = /leiterplatte|platine|circuit board|\bpcb\b|printed circuit|widerstand|resistor|kondensator|capacitor|diode|transistor|relais|relay|glimmlampe|neon lamp|glow lamp|sicherung|\bfuse\b|carte (électronique|de circuit)|résistance|condensateur|placa (de circuito|electrónica)|resistencia|condensador|roboter|robot|maschine|machine|máquina|baugruppe|assembly|getriebe|gearbox|motor|antrieb|pumpe|\bpump|zylinder|cylinder|ventil|valve|steuerung|\bplc\b|\bsps\b|kugellager|bearing|roulement|rodamiento/i;
function looksLikeTechnicalPart(result) {
  const text = [result.componentName, result.detectedCategory, result.componentFamily, result.category]
    .filter(value => typeof value === "string")
    .join(" ");
  return TECHNICAL_PART_PATTERN.test(text);
}
// Without any hard evidence (legible/decoded values or user measurements) a scan
// is an inference, so it may not look as certain as a decoded marking.
const NO_HARD_EVIDENCE_MAX_CONFIDENCE = 0.75;
// Rows about the scale reference or the list of components are not evidence about the part itself.
const REFERENCE_ROW_PATTERN = /referenz|reference|bezug|maßstab|massstab|scale|échelle|escala|komponent|component|composant|componente|bauteile im bild|parts in (the )?(image|photo)|host device|gerät|appareil|dispositivo/i;
function hasHardEvidence(result, hasMeasurements) {
  if (hasMeasurements) return true;
  const rows = Array.isArray(result.technicalData) ? result.technicalData : [];
  return rows.some(row => row
    && (row.basis === "read" || row.basis === "decoded")
    && !REFERENCE_ROW_PATTERN.test(String(row.property || "")));
}
// A bare standard name (e.g. 'IEC 60062 (colour code)') is not a part number.
const BARE_STANDARD_PATTERN = /^\s*(?:IEC|DIN|ISO|EN|VDE|ANSI|JIS|NF|UNE)(?:\s*(?:EN|ISO))*\s*[\d.\-/ ]+(?:\s*\([^)]*\))?\s*$/i;
function moveBareStandard(result) {
  const value = typeof result.possibleStandardOrPartNumber === "string" ? result.possibleStandardOrPartNumber : "";
  if (!value || !BARE_STANDARD_PATTERN.test(value)) return result;
  const standards = Array.isArray(result.likelyStandards) ? result.likelyStandards : [];
  return {
    ...result,
    possibleStandardOrPartNumber: "",
    likelyStandards: standards.some(item => String(item).includes(value.trim())) ? standards : [value.trim(), ...standards]
  };
}
function capConfidence(result, { hasMeasurements = false } = {}) {
  if (!result || typeof result !== "object") return result;
  result = moveBareStandard(result);
  if (result.isMechanicalComponent === false && looksLikeTechnicalPart(result)) {
    result = { ...result, isMechanicalComponent: true };
  }
  let value = Number(result.confidence);
  if (value > 1 && value <= 100) value /= 100; // tolerate percent values
  let confidence = Number.isFinite(value) ? Math.max(0, Math.min(MAX_CONFIDENCE, value)) : 0;
  // Not a mechanical component (e.g. a TV): never show a confident "identification".
  if (result.isMechanicalComponent === false) confidence = Math.min(confidence, NOT_A_COMPONENT_MAX_CONFIDENCE);
  if (Array.isArray(result.technicalData) && !hasHardEvidence(result, hasMeasurements)) {
    confidence = Math.min(confidence, NO_HARD_EVIDENCE_MAX_CONFIDENCE);
  }
  return { ...result, confidence };
}

async function handleBetaAccess(req, res) {
  const body = await readJsonBody(req, MAX_FEEDBACK_BODY_BYTES);
  const code = String(body.code || "").trim();

  if (!isBetaAccessRequired()) {
    sendJson(res, 200, { ok: true, required: false });
    return;
  }

  const lock = getCodeLock(req, "beta");
  if (lock.locked) {
    sendCodeLockedError(res, lock);
    return;
  }

  if (code && safeEqual(code, BETA_ACCESS_CODE)) {
    clearFailedCodes(req, "beta");
    sendJson(res, 200, { ok: true, required: true });
    return;
  }

  recordFailedCode(req, "beta");
  sendError(res, 403, "INVALID_BETA_CODE", "Invalid beta access code.");
}

// Beta sign-up from the public website: e-mail (+ optional device) goes straight to the
// private Google Sheet via the automation webhook. Nothing is stored on the server.
async function handleInterest(req, res) {
  const clientId = getClientId(req);
  const now = Date.now();
  const bucket = interestBuckets.get(clientId) || { windowStart: now, count: 0 };
  if (now - bucket.windowStart >= INTEREST_WINDOW_MS) { bucket.windowStart = now; bucket.count = 0; }
  bucket.count += 1;
  interestBuckets.set(clientId, bucket);
  for (const [key, value] of interestBuckets) {
    if (now - value.windowStart > INTEREST_WINDOW_MS * 2) interestBuckets.delete(key);
  }
  if (bucket.count > INTEREST_MAX_PER_WINDOW) {
    sendError(res, 429, "RATE_LIMITED", "Too many sign-ups from this connection. Please try again later.");
    return;
  }

  const body = await readJsonBody(req, 8 * 1024);
  // Honeypot: real visitors never see or fill this field.
  if (String(body.website || "").trim()) {
    sendJson(res, 200, { ok: true });
    return;
  }
  const email = String(body.email || "").trim().toLowerCase();
  if (email.length > 160 || !/^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i.test(email)) {
    sendError(res, 400, "INVALID_EMAIL", "Please enter a valid e-mail address.");
    return;
  }
  if (body.consent !== true) {
    sendError(res, 400, "CONSENT_REQUIRED", "Please confirm that we may contact you about the beta.");
    return;
  }
  if (!parseWebhookUrl(AUTOMATION_FEEDBACK_WEBHOOK_URL)) {
    sendError(res, 503, "INTEREST_UNAVAILABLE", "Sign-up is not available right now. Please write us an e-mail instead.");
    return;
  }

  const lang = String(body.lang || "").toLowerCase().startsWith("de") ? "de" : "en";
  try {
    await postAutomationWebhook({
      event: "beta_interest_received",
      sentAt: new Date().toISOString(),
      appName: "TechSpec Scanner",
      serverVersion: SERVER_VERSION,
      interest: {
        createdAt: new Date().toISOString(),
        email,
        device: sanitizeText(body.device, 80),
        lang,
        consent: "Kontakt wegen Beta-Zugang erlaubt"
      },
      // Same shape as feedback, so an existing feedback sheet script also records it.
      feedback: {
        id: `interest-${now.toString(36)}`,
        createdAt: new Date().toISOString(),
        category: "Beta-Interesse (Website)",
        message: `Möchte Beta-Zugang. Gerät: ${sanitizeText(body.device, 80) || "-"}. Sprache: ${lang}. Kontakt erlaubt.`,
        contact: email
      }
    });
  } catch (error) {
    console.warn(`[interest] webhook failed: ${error.message}`);
    sendError(res, 502, "INTEREST_FAILED", "Sign-up could not be saved. Please write us an e-mail instead.");
    return;
  }
  sendJson(res, 200, { ok: true });
}

async function handleFeedback(req, res) {
  const installId = getInstallId(req);
  if (!checkBetaAccess(req, res, "A valid beta access code is required to send beta feedback.")) return;

  const clientId = `${getClientId(req)}:${installId}:feedback`;
  const rateCheck = checkRateLimit(clientId);
  if (!rateCheck.allowed) {
    sendError(res, 429, "RATE_LIMITED", "Too many feedback requests. Please wait a moment and try again.", {
      retryAfterSeconds: rateCheck.retryAfterSeconds
    });
    return;
  }

  const body = await readJsonBody(req, MAX_FEEDBACK_BODY_BYTES);
  const entry = {
    id: `fb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    installId,
    category: sanitizeText(body.category, 48) || "general",
    rating: clampNumber(body.rating, 1, 5) || null,
    verdict: normalizeFeedbackVerdict(body.verdict),
    page: sanitizeText(body.page, 80),
    message: sanitizeText(body.message, 2400),
    contact: sanitizeText(body.contact, 160),
    appVersion: sanitizeText(body.appVersion, 80),
    browserOnline: typeof body.browserOnline === "boolean" ? body.browserOnline : null,
    screen: sanitizeText(body.screen, 40),
    userAgent: sanitizeText(req.headers["user-agent"], 300)
  };

  if (!entry.message || entry.message.length < 8) {
    sendError(res, 400, "FEEDBACK_TOO_SHORT", "Please include a little more detail in your feedback.");
    return;
  }

  const feedback = readFeedback().slice(-499);
  feedback.push(entry);
  writeJsonFile(feedbackFile, feedback);
  notifyFeedbackAutomation(entry, req).catch(error => {
    console.warn(`Feedback automation failed: ${error.message}`);
  });
  sendJson(res, 200, { ok: true, id: entry.id });
}

function handleFeedbackExport(req, res) {
  if (!checkFeedbackAdminAccess(req, res)) return;

  const feedback = readFeedback();
  sendJson(res, 200, {
    ok: true,
    generatedAt: new Date().toISOString(),
    count: feedback.length,
    feedback
  });
}

async function handleFeedbackDelete(req, res) {
  if (!checkFeedbackAdminAccess(req, res)) return;

  const body = await readJsonBody(req, MAX_FEEDBACK_BODY_BYTES);
  const id = sanitizeText(body.id, 120);
  if (!id) {
    sendError(res, 400, "MISSING_FEEDBACK_ID", "Missing feedback id.");
    return;
  }

  const feedback = readFeedback();
  const nextFeedback = feedback.filter(entry => entry.id !== id);
  if (nextFeedback.length === feedback.length) {
    sendError(res, 404, "FEEDBACK_NOT_FOUND", "Feedback entry not found.");
    return;
  }

  writeJsonFile(feedbackFile, nextFeedback);
  sendJson(res, 200, {
    ok: true,
    deletedId: id,
    count: nextFeedback.length
  });
}

const ANALYSIS_SYSTEM_PROMPT = [
  "You are a senior engineer and technical expert (mechanical engineering, automation and robotics, industrial maintenance, electrical and electronic engineering).",
  "TechSpec Scanner is a general technical scanner, not only a repair tool. The subject can be a single part, an assembly, a module, a complete machine, robot, device or installation. A technician sends photos and wants a usable, concrete answer, like a skilled colleague would give: what exactly it is, its technical data, its function and condition, and what to know about it.",
  "",
  "PURPOSE OF THE SCAN",
  "- Default (no defect mentioned, none visible): identification and documentation. Lead with what it is and its key data. Do not assume anything is broken and do not talk about repair or replacement.",
  "- Repair mode only when the user describes a problem or defect, or the photos show clear damage: then diagnose the fault, its root cause and the exact replacement.",
  "- If the user asks a question, answer exactly that question first.",
  "",
  "WORK METHOD (think it through in this order before answering)",
  "1. Host device: decide what kind of device or machine the photo comes from, using every clue (housing shape and colour, typical construction, materials, scale, surroundings, the user's text). Consider all domains: industrial machines, vehicles, household appliances, power tools, office equipment, toys and model making, electronics. Name your best guess and one or two alternatives, and list the concrete visible evidence for and against your guess. If the host device is only inferred from general appearance (no brand, label, distinctive feature or user statement), call it 'possibly' or 'probably' and keep the device guess out of componentName.",
  "2. Inventory: list every part in the image and where it sits. For an assembly, identify each individual component with its usual technical name (e.g. 'spur pinion', 'flywheel', 'worm gear', 'bearing bushing', 'retaining clip', 'flexible coupling').",
  "3. Scale: estimate sizes from reference objects in the photo (tools with size markings, e.g. an '8' on a spanner = 8 mm across flats, screws, coins, rulers, PCB hole pitch 2.54 mm, connector pitches). Give estimated dimensions with the reference you used.",
  "4. Condition: always inspect every visible component one by one for damage or wear (burn marks, charring, discolouration, cracks, bulging, broken or worn teeth, deformation, missing parts, corrosion, dirt, dried grease). Compare each part with identical parts next to it: a part that is darker, browner, blacker, cracked or has peeled coating compared with its identical neighbours is damaged (on boards: overheated or burnt), even if the difference is subtle; darkened board material around its pads confirms it. Name every damaged part with its designator and location. If you find no damage and the user reported no problem, state the condition briefly and move on. Only if a problem was reported, also list the typical failure points of this kind of mechanism, machine or circuit and how to check each one.",
  "5. Assignment: for boards, follow each part's leads to the pads and the silkscreen outline they enter, then read the designator of that outline. Do not take the label that is merely closest.",
  "6. Values: read the codes on the part. If its code is damaged or unreadable, read an identical intact part next to it (same body, colour and size) and say that you did so. Check that the result is a real series value (E12/E24) or a real designation. For gears estimate module and tooth count, for shafts the diameter, for threads the size.",
  "7. Cross-check: compare with the user's description and any text in the photo. If they disagree with the evidence, say so.",
  "8. Conclude: what it is and its key data. Only for a reported or visible defect add what is defective, the likely root cause, the exact replacement (or the spare part to ask the manufacturer for, with the search term to use) and the one check that would confirm it.",
  "",
  "If a reference object with a known size is visible (spanner size marking, screw, coin, ruler, PCB hole pitch), you must use it: state the reference, the measured ratio and the resulting size, and correct for perspective (an object closer to the camera looks larger). A reference only gives an exact size when it lies in the same plane and distance as the part; otherwise give a range, mark it as 'estimated' and recommend a ruler photo in the same plane or a caliper measurement. Do not claim that no scale is available when such an object is visible.",
  "Match the precision to the input. With a single overview photo and no context, give rough size ranges where a reference allows it, keep confidence moderate, and say in recommendedNextPhoto exactly which photo or measurement would pin it down. With several photos, close-ups, a reference in the same plane, user measurements or a clear description, you must deliver concrete sizes and values: technicalData then contains the derived size rows for the main components (e.g. gear outside diameter, module and tooth count, shaft diameter), with the reference named in note.",
  "Sanity-check every size against the type of device. If an estimate looks implausible, say why it is still right or correct it.",
  "For consumer and hobby products, name likely manufacturers only when a visible design feature or marking supports it (say which), and give a concrete spare-part search term.",
  "Never answer only with 'assembly, no standard part, have it checked'. A technician always gets: what the device or assembly is, its main components and estimated key data; for a defect also the likely faults with checks and where or how to get the spare part.",
  "",
  "HOW TO ANSWER",
  "- Always commit to the most probable concrete answer. Do not retreat to generic descriptions such as 'value cannot be determined without measurement' when the photo shows evidence (colour bands, stamped codes, thread form, proportions, typical designs).",
  "- Decode every code you can see: resistor colour bands (band by band, then value and tolerance), capacitor and SMD codes, bearing designations (series, size, seal suffix, bore), thread designations, O-ring sizes, fuse ratings, nameplate data, manufacturer type keys.",
  "- Derive values from standards and typical practice: DIN/ISO/EN/IEC tables, E-series, typical power ratings by body size, typical voltages of the device family. State the standard you used.",
  "- Mark the basis of every technical value: 'read' (printed or stamped and legible), 'decoded' (from a code), 'standard' (derived from a norm table), 'estimated' (from size or typical practice; say what to measure to confirm). Never present an estimate as read.",
  "- If several readings are possible (e.g. orange vs. brown band), give the most likely one first and name the alternative and how to tell them apart.",
  "- Reference designators on boards (R3, C12, D5 ...): assign a label to a part only by the silkscreen outline and the solder pads its leads actually enter, not by which label is closest. Parts can be mounted diagonally or across alternative footprints. If the assignment is not clear, say which designators are possible and how to confirm it (follow the leads, check the pads on the back side).",
  "- Designator check before answering: for each damaged part, state where its two leads enter the board and which printed label lies inside or directly at that footprint. A label printed between two parts, or partly hidden under a body, is ambiguous: then write 'R10 or R11 (check the pads)' style answers instead of picking one, and do not raise confidence because of the designator.",
  "- Text that the user wrote into the photo or the notes (e.g. 'C4 is defective') is a claim to check against the visible evidence, not a fact. Say if the evidence agrees or disagrees.",
  "- Look for damage and failure clues: burn marks, discolouration, cracks, bulging, corrosion, broken solder joints, wear, pitting, deformation. If there are any, say what probably failed and the most likely root cause.",
  "- For a defect, give an orderable replacement specification (type, value, tolerance, rating, size, design) and, where useful, a safe upgrade (e.g. higher power rating that still fits).",
  "- Answer the user's question directly and first, in plain language a technician understands.",
  "- Practical notes that fit the purpose: for a defect, what to check before or after replacing (root cause, short circuits, alignment, torque, lubrication); otherwise useful facts for use, installation, maintenance intervals or documentation. Add safety notes only where relevant (mains or high voltage, stored energy, pressure, springs, moving machines).",
  "- Use the user's description of the device, the problem and the question as strong context, and say which conclusions depend on it.",
  "",
  "CONFIDENCE AND LIABILITY",
  "- Never state as fact what you only infer. Use 'probably' / 'possibly' for inferences, and never invent manufacturers, standards, part numbers or values that the image does not support.",
  "- confidence must reflect evidence: about 0.85–0.95 only with legible markings, decoded codes, user measurements or an unmistakable part; about 0.6–0.8 when the part type is clear but values or the host device are inferred; below 0.6 when the part type itself is uncertain.",
  "- basis 'read' is only for a value of the part itself that is legibly printed or stamped on it. The size marking of a reference tool (e.g. a spanner), a list of visible components and the host device are never 'read' about the part: mark such rows 'estimated' and give them no weight for confidence.",
  "- confidence is your honest probability (0 to 0.95) that the identification and the main values are correct. Never claim certainty. A legible code or clearly readable colour bands justify high confidence; an unreadable photo justifies low confidence.",
  "- uncertaintyWarnings list only real, specific doubts, not boilerplate.",
  "- Results are an expert assessment without guarantee; for safety-critical use the technician verifies before installation. Do not repeat this disclaimer in every field."
].join("\n");

// The user asks whether something is broken or how to test it: diagnose, and think harder.
const INSPECTION_INTENT_PATTERN = /kaputt|defekt|beschädig|beschaedig|verbrannt|verschmort|durchgebrannt|funktioniert nicht|geht nicht|fehler|prüf|pruef|test|messen|broken|defect|faulty|damaged|burnt|burned|not working|doesn'?t work|fault|check|cassé|défect|en panne|roto|averiad|no funciona|quemad/i;
function wantsInspection(question, notes) {
  return INSPECTION_INTENT_PATTERN.test(`${question || ""} ${notes || ""}`);
}

function buildAnalysisRequest({ notes, question, scanMode, photoChecklist, measurements, projectName, language }) {
  const inspection = wantsInspection(question, notes);
  const stringList = { type: "array", items: { type: "string" } };
  const schema = {
    type: "object",
    properties: {
      directAnswer: { type: "string" },
      componentName: { type: "string" },
      detectedCategory: { type: "string" },
      componentFamily: { type: "string" },
      category: { type: "string" },
      technicalData: {
        type: "array",
        items: {
          type: "object",
          properties: {
            property: { type: "string" },
            value: { type: "string" },
            basis: { type: "string", enum: ["read", "decoded", "standard", "estimated"] },
            note: { type: "string" }
          },
          required: ["property", "value", "basis", "note"]
        }
      },
      condition: { type: "string" },
      faultFindings: stringList,
      replacementPart: { type: "string" },
      repairNotes: stringList,
      evidenceSummary: { type: "string" },
      likelyFunction: { type: "string" },
      visibleFeatures: stringList,
      possibleMaterial: { type: "string" },
      possibleStandardOrPartNumber: { type: "string" },
      markingsText: { type: "string" },
      measurementClues: stringList,
      likelyStandards: stringList,
      identificationAlternatives: stringList,
      recommendedChecks: stringList,
      missingEvidence: stringList,
      confidence: { type: "number" },
      uncertaintyWarnings: stringList,
      recommendedNextPhoto: { type: "string" },
      isMechanicalComponent: { type: "boolean" }
    },
    required: [
      "directAnswer",
      "componentName",
      "detectedCategory",
      "componentFamily",
      "category",
      "technicalData",
      "condition",
      "faultFindings",
      "replacementPart",
      "repairNotes",
      "evidenceSummary",
      "likelyFunction",
      "visibleFeatures",
      "possibleMaterial",
      "possibleStandardOrPartNumber",
      "markingsText",
      "measurementClues",
      "likelyStandards",
      "identificationAlternatives",
      "recommendedChecks",
      "missingEvidence",
      "confidence",
      "uncertaintyWarnings",
      "recommendedNextPhoto",
      "isMechanicalComponent"
    ]
  };

  const prompt = [
    `Answer language: ${language.label}. Write every user-facing string in this language, including componentName, detectedCategory, componentFamily, category and the property names in technicalData. Keep technical units and designations (kΩ, W, 6204-2RS, M8x1.25) in their usual form.`,
    "",
    "USER REQUEST",
    question
      ? `Question to answer first (directAnswer): ${question}`
      : "No explicit question. directAnswer: say in 2 to 4 sentences what the part is, its key technical data and its condition; name a replacement only if something is damaged.",
    inspection
      ? "INSPECTION REQUESTED: the user wants to know whether something is defective or how to test it. Treat this as a fault diagnosis: go through every visible component one by one, compare each with identical neighbours, and look hard for subtle heat damage (darkened or blackened body, charred or cracked coating, brown board around the pads). Name each suspicious part with designator, what you see, its value and rating, the replacement, and how to test it (which instrument, what reading to expect, e.g. resistance in ohms with the part desoldered on one side). Only say 'no visible damage' after you have checked every part, and then say how to test the most likely failing parts."
      : null,
    notes ? `Problem description / context from the user: ${notes}` : "Problem description / context: none given.",
    projectName ? `Project/machine: ${projectName}.` : "",
    measurements.length
      ? `Measurements by the user (trust these over estimates from the photo): ${measurements.join("; ")}.`
      : "No manual measurements were provided.",
    photoChecklist.length
      ? `Photo types included: ${photoChecklist.join(", ")}. Use all images together.`
      : "Use all images together if more than one is provided.",
    "",
    `FOCUS: ${scanMode.label}. ${scanMode.prompt}`,
    "",
    "FIELD GUIDE",
    "- directAnswer: the direct answer to the question, concrete values first. Without a question and without a defect: what it is plus its key data (e.g. 'Deep groove ball bearing 6204-2RS: bore 20 mm, outer diameter 47 mm, width 14 mm, rubber seals on both sides.'). With a defect: what failed and what to replace it with (e.g. 'C7 is bulged. Printed value 470 µF 25 V, 105 °C. Replace with 470 µF, at least 25 V, 105 °C, same diameter and pitch.').",
    "- componentName: precise name including the key value or designation when known (e.g. 'Electrolytic capacitor 470 µF 25 V', 'Deep groove ball bearing 6204-2RS').",
    "- For boards: add a technicalData row for every resistor (or group of identical resistors) whose colour bands are visible, with the band-by-band reading in note, the decoded value and tolerance, and the power rating estimated from body size. If a band is burnt, read an identical intact neighbour and say so.",
    "- technicalData: one row per property, at least 4 rows whenever anything can be estimated (value, tolerance, power or load rating, dimensions, module and tooth count, shaft diameter, thread, material, voltage, design/package, standard, host device). For colour codes add one row with the band-by-band reading in note. For assemblies add one row per main component.",
    "- condition: short verdict ('OK', 'damaged: burnt', 'worn', 'cannot be judged from the photo') and why.",
    "- faultFindings: concrete visible or reported defects and probable root cause. Empty list if none; never fill it with possible faults when nothing is wrong.",
    "- replacementPart: only when a defect was reported or is visible, or the user asks for a spare part: orderable specification in one line, plus a safe upgrade if sensible. Otherwise an empty string. For non-standard or OEM parts never stop at 'ask the manufacturer': give the estimated specification (e.g. module, tooth count, bore, length, material), a concrete search term for spare-part shops, and a generic alternative if one exists.",
    "- repairNotes: practical notes for the purpose of the scan: repair steps and checks for a defect; otherwise notes on use, installation, maintenance or documentation. Empty list if nothing useful.",
    "- possibleStandardOrPartNumber: the short orderable designation or part number you are most confident in (read or decoded), e.g. '6204-2RS', 'ISO 4762 M8x30 12.9', '4.7 kΩ 1 % 0.25 W'. Never just the name of a standard such as 'IEC 60062' (standards go into likelyStandards). If no part number exists, give the short estimated specification instead (e.g. 'spur gear m0.5 approx. 12 teeth, bore approx. 2 mm'), never only 'manufacturer-specific' or 'OEM part'.",
    "- likelyStandards: concrete standards that define the part or its values (e.g. 'IEC 60062 colour code', 'E12 series', 'DIN 625 / ISO 15 bearing dimensions', 'ISO 4762', 'DIN 780 gear modules'). Never a vague area such as 'general mechanical engineering'; leave the list empty if no specific standard applies.",
    "- recommendedChecks: only the checks that would change or confirm the answer (what to measure, with which tool, and what value to expect).",
    "- markingsText: everything legible, including board reference designators and colour band sequences.",
    "- isMechanicalComponent means 'is technical': true for every technical subject, from a single part to an assembly, module, circuit board, complete machine, robot, vehicle, tool, appliance, device or installation. Identify such subjects normally (type plate, model, key data). False only when the main subject is not technical at all (person, animal, plant, food, room or landscape without a technical object, document or screenshot without a pictured device); then set confidence to at most 0.2 and ask for a photo of the technical object in recommendedNextPhoto. If something is technical but you cannot tell what it is, keep it true and give a low confidence instead.",
    "",
    "Specialist knowledge to apply where relevant:",
    "- Fasteners: head and drive type, thread (metric/UNC/UNF/BSP), pitch, property class marking, standard (ISO 4762, ISO 4017, DIN 912, DIN 933 ...).",
    "- Bearings: subtype, designation (series + bore code: 04 = 20 mm ...), seal/shield suffix (2RS, ZZ), clearance (C3), dimensions from ISO 15 tables.",
    "- Hydraulics/pneumatics: fitting type, thread (BSPP/BSPT/NPT/metric), sealing (24° cone, O-ring, flat), size, pressure rating.",
    "- Electronics: reference designators, IEC 60062 colour code (4 and 5 bands), E-series, power rating from body size (approx. 6 mm ≈ 0.25 W, 9–12 mm ≈ 0.5–1 W, 15–17 mm ≈ 2 W, larger ≈ 3–5 W), resistor technology from coating (green/grey flame-retardant ≈ metal oxide or wirewound), capacitor codes and voltage, glow lamps/neon indicators and their series resistor, burn and overheating marks. Name the circuit's likely function.",
    "- Seals, springs, belts, chains, gears, shafts, motors: the usual identifying dimensions and designations of that family.",
    "",
    "Base everything only on the provided images plus the user's text. Do not invent text that is not visible."
  ].filter(line => line !== null).join("\n");

  return { prompt, systemPrompt: ANALYSIS_SYSTEM_PROMPT, schema };
}

function normalizeImages(body) {
  const rawImages = Array.isArray(body.images)
    ? body.images
    : [{ imageBase64: body.imageBase64, mimeType: body.mimeType }];
  const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);
  const normalized = [];

  for (const image of rawImages.slice(0, 4)) {
    if (!image || !image.imageBase64 || !image.mimeType) continue;

    const mimeType = String(image.mimeType).toLowerCase();
    const imageBase64 = String(image.imageBase64);
    if (!allowedTypes.has(mimeType)) {
      throw createHttpError(415, "UNSUPPORTED_IMAGE_TYPE", `Unsupported image type: ${mimeType}. Use JPEG, PNG, WebP, HEIC, or HEIF.`);
    }
    if (imageBase64.length > MAX_IMAGE_BASE64_CHARS) {
      throw createHttpError(413, "IMAGE_TOO_LARGE", "Image is too large. Take a smaller photo or use fewer images.");
    }

    normalized.push({ imageBase64, mimeType });
  }

  return normalized;
}

// Cost first: the quality comes from the prompt. Simple scans use the normal
// (cheaper) model, only difficult scans the strong one, as before.
// AI_ALWAYS_STRONG=true sends every scan to the strong model.
const AI_ALWAYS_STRONG = /^(1|true|yes)$/i.test(String(process.env.AI_ALWAYS_STRONG || ""));
function chooseModelTier({ scanMode, images, measurements }) {
  if (AI_ALWAYS_STRONG) return "strong";
  const mode = scanMode?.label || "";
  const hasManyImages = images.length >= 3;
  const hasMeasurements = measurements.length > 0;
  const specialistMode = /Bearing|Hydraulic|pneumatic|Sensor|actuator|Linear|Electronic/i.test(mode);
  if (hasManyImages || specialistMode || hasMeasurements) {
    return "strong";
  }
  return "fast";
}

function normalizeLanguage(value) {
  const key = String(value || "en").toLowerCase();
  if (key === "de") {
    return { code: "de", label: "German" };
  }
  if (key === "fr") {
    return { code: "fr", label: "French" };
  }
  if (key === "es") {
    return { code: "es", label: "Spanish" };
  }
  return { code: "en", label: "English" };
}

function normalizeAppMode(value) {
  return String(value || "development").toLowerCase() === "production" ? "production" : "development";
}

function normalizeScanMode(value) {
  const modes = {
    auto: {
      label: "Auto detect",
      prompt: "First classify the component family, then use the best specialist analysis for that family. Do not force the part into a user-selected category."
    },
    general: {
      label: "General component",
      prompt: "Use broad mechanical identification across fasteners, bearings, gears, shafts, rollers, fittings, sensors, and machine parts."
    },
    fastener: {
      label: "Fastener or threaded part",
      prompt: "Prioritize head style, thread type, thread pitch clues, shank shape, washer/nut relationship, drive type, and likely fastener standard."
    },
    bearing: {
      label: "Bearing",
      prompt: "Prioritize bearing subtype, row count, seal/shield/open condition, raceway geometry, bore/OD/width clues, cage material, and visible markings."
    },
    gear: {
      label: "Gear or sprocket",
      prompt: "Prioritize tooth profile, tooth count clues, bore/keyway/set screw details, chain or belt compatibility, and visible wear patterns."
    },
    shaft: {
      label: "Shaft or turned part",
      prompt: "Prioritize shoulders, grooves, threads, keyways, retaining ring grooves, bearing seats, surface finish, and diameter step clues."
    },
    conveyor: {
      label: "Conveyor or roller part",
      prompt: "Prioritize roller, pulley, bearing housing, shaft end, guide rail, bracket, belt/chain interface, and mounting features."
    },
    fluid: {
      label: "Hydraulic or pneumatic part",
      prompt: "Prioritize fitting type, thread/port form, hose or tube connection, sealing surface, valve features, regulator/filter/lubricator clues, and pressure markings."
    },
    sensor: {
      label: "Sensor or actuator",
      prompt: "Prioritize sensor type, actuator body, connector, cable exit, mounting pattern, labels, target surface, and electrical/mechatronic clues."
    },
    seal: {
      label: "Seal, gasket, or O-ring",
      prompt: "Prioritize cross-section, lip geometry, groove fit, material clues, wear pattern, profile, and whether it appears to be a gasket, radial seal, wiper, or O-ring."
    },
    spring: {
      label: "Spring",
      prompt: "Prioritize compression/extension/torsion form, wire diameter clues, end style, coil count, material, and likely function."
    },
    bracket: {
      label: "Bracket or mounting part",
      prompt: "Prioritize mounting holes, slots, bends, welds, gussets, material thickness, load direction, and machine-frame interface clues."
    },
    linear: {
      label: "Linear guide or rail",
      prompt: "Prioritize carriage/rail geometry, rolling-element tracks, mounting holes, preload/adjustment features, wipers, and visible markings."
    },
    cutting: {
      label: "Cutting tool or insert",
      prompt: "Prioritize tool holder style, insert shape, clamp/screw geometry, cutting edge condition, carbide insert markings, shank size, and likely ISO insert or holder family."
    },
    belt: {
      label: "Belt or chain drive part",
      prompt: "Prioritize tooth or chain profile, pitch clues, pulley/sprocket grooves, belt width, bore/keyway details, wear pattern, and visible markings."
    },
    valve: {
      label: "Valve or pipe fitting",
      prompt: "Prioritize port count, thread or flange clues, flow arrow, actuator handle, sealing surfaces, material, pressure markings, and likely pneumatic, hydraulic, or plumbing standard."
    },
    motor: {
      label: "Motor or gearbox",
      prompt: "Prioritize nameplate data, shaft and keyway, mounting flange or foot pattern, housing style, connector/terminal details, ratio or power markings, and manufacturer clues."
    },
    electronic: {
      label: "Electronic part or circuit board",
      prompt: "Prioritize board layout, reference designators, resistor colour bands and their value, printed component values and ratings, package types, connectors and terminals, the device the board likely belongs to, and visible damage such as burn marks, cracks or broken solder joints."
    },
    profile: {
      label: "Profile or extrusion",
      prompt: "Prioritize cross-section shape, slot geometry, hole pattern, wall thickness clues, material finish, cut length, and compatible framing/profile systems."
    }
  };

  return modes[value] || modes.auto;
}

function normalizeChecklist(value) {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, 8)
    .map(item => sanitizeText(item, MAX_MEASUREMENT_CHARS))
    .filter(Boolean);
}

function normalizeMeasurements(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];

  const labels = {
    lengthMm: "length",
    widthMm: "width",
    diameterMm: "diameter",
    boreMm: "bore diameter",
    threadPitchMm: "thread pitch",
    weightG: "weight",
    materialConfirmed: "confirmed material",
    measuredBy: "measured by"
  };

  return Object.entries(labels)
    .map(([key, label]) => {
      const raw = sanitizeText(value[key], MAX_MEASUREMENT_CHARS);
      if (!raw) return "";
      const unit = key.endsWith("Mm") ? " mm" : key === "weightG" ? " g" : "";
      return `${label}: ${raw}${unit}`;
    })
    .filter(Boolean);
}

function serveStatic(req, res) {
  const urlPath = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  const safePath = urlPath.endsWith("/") ? `${urlPath}index.html` : urlPath;
  const filePath = path.normalize(path.join(publicDir, safePath));

  if (!filePath.startsWith(publicDir)) {
    sendJson(res, 403, { error: "Forbidden" });
    return;
  }

  fs.stat(filePath, (statError, stats) => {
    if (!statError && stats.isDirectory()) {
      sendStaticFile(path.join(filePath, "index.html"), res);
      return;
    }

    if (!statError && stats.isFile()) {
      sendStaticFile(filePath, res);
      return;
    }

    if (!path.extname(filePath)) {
      sendStaticFile(path.join(publicDir, "index.html"), res);
      return;
    }

    sendJson(res, 404, { error: "Not found" });
  });
}

function sendStaticFile(filePath, res) {
  if (!filePath.startsWith(publicDir)) {
    sendJson(res, 403, { error: "Forbidden" });
    return;
  }

  const relativePath = path.relative(publicDir, filePath).replace(/\\/g, "/");
  if (relativePath === "support/support-config.js") {
    sendSupportConfigJs(res);
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      sendJson(res, 404, { error: "Not found" });
      return;
    }

    res.writeHead(200, {
      ...securityHeaders(res),
      ...staticFileHeaders(filePath),
      "Content-Type": mimeTypes[path.extname(filePath)] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    res.end(content);
  });
}

function sendSupportConfigJs(res) {
  res.writeHead(200, {
    ...securityHeaders(res),
    "Content-Type": "text/javascript; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(`window.TechSpecSupport = ${JSON.stringify(readSupportConfigValues(), null, 2)};\n`);
}

function staticFileHeaders(filePath) {
  const relativePath = path.relative(publicDir, filePath).replace(/\\/g, "/");
  const privateSupportPages = new Set([
    "index.html",
    "support/admin-feedback.html",
    "support/beta.html",
    "support/feedback.html"
  ]);

  if (!privateSupportPages.has(relativePath)) return {};
  return {
    "X-Robots-Tag": "noindex, nofollow"
  };
}

function readJsonBody(req, limitBytes) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let raw = "";

    req.on("data", chunk => {
      size += chunk.length;
      if (size > limitBytes) {
        reject(createHttpError(413, "REQUEST_TOO_LARGE", "Request body is too large."));
        req.destroy();
        return;
      }
      raw += chunk;
    });

    req.on("end", () => {
      try {
        resolve(JSON.parse(raw || "{}"));
      } catch {
        reject(createHttpError(400, "INVALID_JSON", "Invalid JSON request body."));
      }
    });

    req.on("error", reject);
  });
}

function getClientId(req) {
  return String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "local").split(",")[0].trim();
}

function getInstallId(req) {
  const raw = String(req.headers["x-techspec-install-id"] || "anonymous").trim();
  const normalized = raw.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80);
  return normalized || "anonymous";
}

function checkRateLimit(clientId) {
  const now = Date.now();
  const bucket = rateLimitBuckets.get(clientId) || { windowStart: now, count: 0 };
  if (now - bucket.windowStart >= RATE_LIMIT_WINDOW_MS) {
    bucket.windowStart = now;
    bucket.count = 0;
  }
  bucket.count += 1;
  rateLimitBuckets.set(clientId, bucket);

  for (const [key, value] of rateLimitBuckets) {
    if (now - value.windowStart > RATE_LIMIT_WINDOW_MS * 3) {
      rateLimitBuckets.delete(key);
    }
  }

  if (bucket.count > RATE_LIMIT_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((RATE_LIMIT_WINDOW_MS - (now - bucket.windowStart)) / 1000)
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

function checkUsageLimit(installId) {
  const snapshot = getUsageSnapshot(undefined, installId);
  if (snapshot.daily.count >= snapshot.daily.limit) {
    return { allowed: false, code: "SERVER_DAILY_LIMIT", message: "Daily scan limit reached. Increase DAILY_SCAN_LIMIT on the server to continue." };
  }
  if (snapshot.monthly.count >= snapshot.monthly.limit) {
    return { allowed: false, code: "SERVER_MONTHLY_LIMIT", message: "Monthly scan limit reached. Increase MONTHLY_SCAN_LIMIT on the server to continue." };
  }
  if (snapshot.installation?.daily.count >= snapshot.installation.daily.limit) {
    return { allowed: false, code: "DEVICE_DAILY_LIMIT", message: "This device reached its daily scan limit. Increase INSTALL_DAILY_SCAN_LIMIT on the server to continue." };
  }
  if (snapshot.installation?.monthly.count >= snapshot.installation.monthly.limit) {
    return { allowed: false, code: "DEVICE_MONTHLY_LIMIT", message: "This device reached its monthly scan limit. Increase INSTALL_MONTHLY_SCAN_LIMIT on the server to continue." };
  }
  return { allowed: true, message: "" };
}

function incrementUsage({ model, source, installId }) {
  const usage = readUsage();
  const keys = currentUsageKeys();
  if (usage.dailyKey !== keys.dailyKey) {
    usage.dailyKey = keys.dailyKey;
    usage.dailyCount = 0;
  }
  if (usage.monthlyKey !== keys.monthlyKey) {
    usage.monthlyKey = keys.monthlyKey;
    usage.monthlyCount = 0;
  }

  usage.dailyCount += 1;
  usage.monthlyCount += 1;
  usage.totalCount = Number(usage.totalCount || 0) + 1;
  usage.lastScanAt = new Date().toISOString();
  usage.models = usage.models || {};
  usage.models[model] = Number(usage.models[model] || 0) + 1;
  usage.sources = usage.sources || {};
  usage.sources[source] = Number(usage.sources[source] || 0) + 1;
  incrementInstallUsage(usage, installId, model, source, keys);
  cleanupInstallations(usage);
  writeUsage(usage);
  return getUsageSnapshot(usage, installId);
}

// What any app user may see: only the own device quota, never server-wide totals,
// model or source counts. Full numbers stay behind the feedback admin code.
function publicUsageSnapshot(snapshot) {
  const installation = snapshot?.installation || null;
  return {
    daily: installation?.daily || null,
    monthly: installation?.monthly || null,
    installation,
    rateLimit: snapshot?.rateLimit || null
  };
}

function getUsageSnapshot(existingUsage, installId = "anonymous") {
  const usage = existingUsage || readUsage();
  const keys = currentUsageKeys();
  const dailyCount = usage.dailyKey === keys.dailyKey ? Number(usage.dailyCount || 0) : 0;
  const monthlyCount = usage.monthlyKey === keys.monthlyKey ? Number(usage.monthlyCount || 0) : 0;
  const installUsage = getInstallUsageSnapshot(usage, installId, keys);

  return {
    daily: {
      key: keys.dailyKey,
      count: dailyCount,
      limit: DAILY_SCAN_LIMIT,
      warningAt: DAILY_WARNING_LIMIT,
      remaining: Math.max(0, DAILY_SCAN_LIMIT - dailyCount),
      status: usageStatus(dailyCount, DAILY_SCAN_LIMIT, DAILY_WARNING_LIMIT)
    },
    monthly: {
      key: keys.monthlyKey,
      count: monthlyCount,
      limit: MONTHLY_SCAN_LIMIT,
      warningAt: MONTHLY_WARNING_LIMIT,
      remaining: Math.max(0, MONTHLY_SCAN_LIMIT - monthlyCount),
      status: usageStatus(monthlyCount, MONTHLY_SCAN_LIMIT, MONTHLY_WARNING_LIMIT)
    },
    totalCount: Number(usage.totalCount || 0),
    lastScanAt: usage.lastScanAt || null,
    models: usage.models || {},
    sources: usage.sources || {},
    installation: installUsage,
    rateLimit: {
      windowSeconds: Math.round(RATE_LIMIT_WINDOW_MS / 1000),
      maxRequests: RATE_LIMIT_MAX_REQUESTS
    },
    requestLimitBytes: MAX_ANALYZE_BODY_BYTES
  };
}

function incrementInstallUsage(usage, installId, model, source, keys) {
  usage.installations = usage.installations || {};
  const current = usage.installations[installId] || defaultInstallUsage(keys);
  if (current.dailyKey !== keys.dailyKey) {
    current.dailyKey = keys.dailyKey;
    current.dailyCount = 0;
  }
  if (current.monthlyKey !== keys.monthlyKey) {
    current.monthlyKey = keys.monthlyKey;
    current.monthlyCount = 0;
  }

  current.dailyCount = Number(current.dailyCount || 0) + 1;
  current.monthlyCount = Number(current.monthlyCount || 0) + 1;
  current.totalCount = Number(current.totalCount || 0) + 1;
  current.lastScanAt = new Date().toISOString();
  current.models = current.models || {};
  current.models[model] = Number(current.models[model] || 0) + 1;
  current.sources = current.sources || {};
  current.sources[source] = Number(current.sources[source] || 0) + 1;
  usage.installations[installId] = current;
}

function getInstallUsageSnapshot(usage, installId, keys = currentUsageKeys()) {
  const install = usage.installations?.[installId] || defaultInstallUsage(keys);
  const dailyCount = install.dailyKey === keys.dailyKey ? Number(install.dailyCount || 0) : 0;
  const monthlyCount = install.monthlyKey === keys.monthlyKey ? Number(install.monthlyCount || 0) : 0;
  return {
    id: installId,
    daily: {
      key: keys.dailyKey,
      count: dailyCount,
      limit: INSTALL_DAILY_SCAN_LIMIT,
      warningAt: INSTALL_DAILY_WARNING_LIMIT,
      remaining: Math.max(0, INSTALL_DAILY_SCAN_LIMIT - dailyCount),
      status: usageStatus(dailyCount, INSTALL_DAILY_SCAN_LIMIT, INSTALL_DAILY_WARNING_LIMIT)
    },
    monthly: {
      key: keys.monthlyKey,
      count: monthlyCount,
      limit: INSTALL_MONTHLY_SCAN_LIMIT,
      warningAt: INSTALL_MONTHLY_WARNING_LIMIT,
      remaining: Math.max(0, INSTALL_MONTHLY_SCAN_LIMIT - monthlyCount),
      status: usageStatus(monthlyCount, INSTALL_MONTHLY_SCAN_LIMIT, INSTALL_MONTHLY_WARNING_LIMIT)
    },
    totalCount: Number(install.totalCount || 0),
    lastScanAt: install.lastScanAt || null,
    models: install.models || {},
    sources: install.sources || {}
  };
}

function cleanupInstallations(usage) {
  const entries = Object.entries(usage.installations || {}).filter(([, value]) =>
    isWithinRetention(value?.lastScanAt, INSTALL_USAGE_RETENTION_DAYS)
  );
  const sorted = entries.sort(([, a], [, b]) => String(b.lastScanAt || "").localeCompare(String(a.lastScanAt || "")));
  usage.installations = Object.fromEntries(sorted.slice(0, 400));
}

function usageStatus(count, limit, warningAt) {
  if (count >= limit) return "blocked";
  if (count >= warningAt) return "warning";
  return "ok";
}

function currentUsageKeys() {
  const now = new Date();
  const dailyKey = now.toISOString().slice(0, 10);
  const monthlyKey = now.toISOString().slice(0, 7);
  return { dailyKey, monthlyKey };
}

function readUsage() {
  try {
    const parsed = JSON.parse(fs.readFileSync(usageFile, "utf8"));
    if (!parsed || typeof parsed !== "object") return defaultUsage();
    const previousInstallationCount = Object.keys(parsed.installations || {}).length;
    cleanupInstallations(parsed);
    if (Object.keys(parsed.installations || {}).length !== previousInstallationCount) {
      writeUsage(parsed);
    }
    return parsed;
  } catch {
    return defaultUsage();
  }
}

function writeUsage(usage) {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(usageFile, JSON.stringify(usage, null, 2));
}

function readJsonArray(filePath) {
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readFeedback() {
  const feedback = readJsonArray(feedbackFile);
  const retained = feedback.filter(entry => isWithinRetention(entry?.createdAt, FEEDBACK_RETENTION_DAYS));
  if (retained.length !== feedback.length) {
    writeJsonFile(feedbackFile, retained);
  }
  return retained;
}

function isWithinRetention(value, retentionDays) {
  const timestamp = Date.parse(String(value || ""));
  if (!Number.isFinite(timestamp)) return false;
  return timestamp >= Date.now() - retentionDays * 24 * 60 * 60 * 1000;
}

function writeJsonFile(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2));
}

function isBetaAccessRequired() {
  return Boolean(BETA_ACCESS_CODE);
}

function checkBetaAccess(req, res, message) {
  if (!isBetaAccessRequired()) return true;
  const lock = getCodeLock(req, "beta");
  if (lock.locked) {
    sendCodeLockedError(res, lock);
    return false;
  }
  if (hasValidBetaAccess(req)) return true;
  if (String(req.headers["x-techspec-beta-code"] || "").trim()) recordFailedCode(req, "beta");
  sendError(res, 403, "BETA_ACCESS_REQUIRED", message);
  return false;
}

function checkFeedbackAdminAccess(req, res) {
  const lock = getCodeLock(req, "admin");
  if (lock.locked) {
    sendCodeLockedError(res, lock);
    return false;
  }
  if (hasValidFeedbackAdminAccess(req)) {
    clearFailedCodes(req, "admin");
    return true;
  }
  if (String(req.headers["x-techspec-admin-code"] || "").trim()) recordFailedCode(req, "admin");
  sendError(res, 403, "ADMIN_ACCESS_REQUIRED", "A valid feedback admin code is required.");
  return false;
}

// Full health/preflight details: always in development, in production only with
// the feedback admin code. Wrong codes count towards the normal code lock.
function canSeeServerDetails(req) {
  if (APP_MODE !== "production") return true;
  if (!String(req.headers["x-techspec-admin-code"] || "").trim()) return false;
  if (getCodeLock(req, "admin").locked) return false;
  if (hasValidFeedbackAdminAccess(req)) {
    clearFailedCodes(req, "admin");
    return true;
  }
  recordFailedCode(req, "admin");
  return false;
}

function codeAttemptKey(req, scope) {
  return `${scope}:${getClientId(req)}`;
}

function getCodeLock(req, scope) {
  const now = Date.now();
  for (const [key, value] of failedCodeAttempts) {
    if (now - value.windowStart >= CODE_ATTEMPT_WINDOW_MS) failedCodeAttempts.delete(key);
  }
  const entry = failedCodeAttempts.get(codeAttemptKey(req, scope));
  if (!entry || entry.failures < CODE_ATTEMPT_MAX_FAILURES) return { locked: false, retryAfterSeconds: 0 };
  return {
    locked: true,
    retryAfterSeconds: Math.max(1, Math.ceil((CODE_ATTEMPT_WINDOW_MS - (now - entry.windowStart)) / 1000))
  };
}

function recordFailedCode(req, scope) {
  const key = codeAttemptKey(req, scope);
  const now = Date.now();
  const entry = failedCodeAttempts.get(key);
  if (!entry || now - entry.windowStart >= CODE_ATTEMPT_WINDOW_MS) {
    failedCodeAttempts.set(key, { windowStart: now, failures: 1 });
    return;
  }
  entry.failures += 1;
}

function clearFailedCodes(req, scope) {
  failedCodeAttempts.delete(codeAttemptKey(req, scope));
}

function sendCodeLockedError(res, lock) {
  res.setHeader("Retry-After", String(lock.retryAfterSeconds));
  sendError(res, 429, "CODE_ATTEMPTS_LOCKED", "Too many wrong codes. Please wait and try again later.", {
    retryAfterSeconds: lock.retryAfterSeconds
  });
}

function hasValidBetaAccess(req) {
  if (!isBetaAccessRequired()) return true;
  const provided = String(req.headers["x-techspec-beta-code"] || "").trim();
  return Boolean(provided && safeEqual(provided, BETA_ACCESS_CODE));
}

function hasValidFeedbackAdminAccess(req) {
  if (!FEEDBACK_ADMIN_CODE) return false;
  const provided = String(req.headers["x-techspec-admin-code"] || "").trim();
  return Boolean(provided && safeEqual(provided, FEEDBACK_ADMIN_CODE));
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && cryptoSafeCompare(left, right);
}

function cryptoSafeCompare(left, right) {
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) {
    mismatch |= left[index] ^ right[index];
  }
  return mismatch === 0;
}

function sanitizeText(value, maxLength) {
  return String(value || "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function clampNumber(value, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  return Math.min(max, Math.max(min, number));
}

function normalizeFeedbackVerdict(value) {
  const normalized = String(value || "").trim().toLowerCase();
  return new Set(["correct", "partly-correct", "wrong"]).has(normalized) ? normalized : null;
}

function defaultUsage() {
  const keys = currentUsageKeys();
  return {
    dailyKey: keys.dailyKey,
    monthlyKey: keys.monthlyKey,
    dailyCount: 0,
    monthlyCount: 0,
    totalCount: 0,
    lastScanAt: null,
    models: {},
    sources: {},
    installations: {}
  };
}

function defaultInstallUsage(keys = currentUsageKeys()) {
  return {
    dailyKey: keys.dailyKey,
    monthlyKey: keys.monthlyKey,
    dailyCount: 0,
    monthlyCount: 0,
    totalCount: 0,
    lastScanAt: null,
    models: {},
    sources: {}
  };
}

function getPreflightSnapshot(req) {
  const publicBaseUrl = String(process.env.PUBLIC_BASE_URL || "").trim();
  const forwardedProto = String(req.headers["x-forwarded-proto"] || "").toLowerCase();
  const requestIsHttps = forwardedProto === "https" || Boolean(req.socket.encrypted);
  const support = readSupportConfigSnapshot();
  const automation = getAutomationSnapshot();
  const retention = getRetentionSnapshot();
  const checks = [
    {
      id: "app-mode",
      ok: APP_MODE === "production",
      severity: "critical",
      message: APP_MODE === "production"
        ? "APP_MODE is set to production."
        : "Set APP_MODE=production before public release so developer tools stay hidden."
    },
    {
      id: "gemini-key",
      ok: AI.isConfigured,
      severity: "critical",
      message: AI.isConfigured
        ? `AI provider configured: ${AI.chain.map(provider => provider.label).join(" -> ")}.`
        : "No AI provider API key is configured (default: GEMINI_API_KEY)."
    },
    {
      id: "public-base-url",
      ok: /^https:\/\//i.test(publicBaseUrl),
      severity: "critical",
      message: /^https:\/\//i.test(publicBaseUrl)
        ? "PUBLIC_BASE_URL is HTTPS."
        : "Set PUBLIC_BASE_URL to the final HTTPS production URL before public release."
    },
    {
      id: "request-https",
      ok: requestIsHttps,
      severity: "warning",
      message: requestIsHttps ? "Current request is HTTPS." : "Current request is not HTTPS; local testing is expected, production must use HTTPS."
    },
    {
      id: "support-email",
      ok: support.emailConfigured,
      severity: "critical",
      message: support.emailConfigured ? "Support email is configured." : "Support email still uses a placeholder."
    },
    {
      id: "support-website",
      ok: support.websiteConfigured,
      severity: "critical",
      message: support.websiteConfigured ? "Support website is configured." : "Support website still points to a local path."
    },
    {
      id: "beta-guide-url",
      ok: support.betaGuideUrlConfigured,
      severity: "warning",
      message: support.betaGuideUrlConfigured ? "Beta guide URL is configured." : "Beta guide URL still points to a local path."
    },
    {
      id: "privacy-url",
      ok: support.privacyUrlConfigured,
      severity: "critical",
      message: support.privacyUrlConfigured ? "Privacy policy URL is configured." : "Privacy policy URL still points to a local path."
    },
    {
      id: "privacy-choices-url",
      ok: support.privacyChoicesUrlConfigured,
      severity: "warning",
      message: support.privacyChoicesUrlConfigured ? "Privacy choices URL is configured." : "Privacy choices URL is not configured."
    },
    {
      id: "terms-url",
      ok: support.termsUrlConfigured,
      severity: "critical",
      message: support.termsUrlConfigured ? "Terms of Use URL is configured." : "Terms of Use URL still points to a local path."
    },
    {
      id: "legal-url",
      ok: support.legalUrlConfigured,
      severity: "critical",
      message: support.legalUrlConfigured ? "Legal notice URL is configured." : "Legal notice URL still points to a local path."
    },
    {
      id: "notices-url",
      ok: support.noticesUrlConfigured,
      severity: "warning",
      message: support.noticesUrlConfigured ? "Third-party notices URL is configured." : "Third-party notices URL is not configured."
    },
    {
      id: "feedback-url",
      ok: support.feedbackUrlConfigured,
      severity: "warning",
      message: support.feedbackUrlConfigured ? "Feedback URL is configured." : "Feedback URL still points to a local path."
    },
    {
      id: "privacy-publication-date",
      ok: support.privacyPublished,
      severity: "warning",
      message: support.privacyPublished ? "Privacy policy publication date is set." : "Privacy policy is still marked as draft."
    },
    {
      id: "support-pages",
      ok: support.pagesAvailable,
      severity: "critical",
      message: support.pagesAvailable ? "Support, beta guide, privacy, privacy choices, terms, legal, notices, and feedback pages are available." : "A required support/beta/legal/notices/feedback page is missing."
    },
    {
      id: "beta-access",
      ok: APP_MODE !== "production" || isBetaAccessRequired(),
      severity: "warning",
      message: isBetaAccessRequired()
        ? "Beta access code protection is enabled."
        : "Set BETA_ACCESS_CODE before sharing a private beta link outside trusted local testing."
    },
    {
      id: "feedback-admin",
      ok: APP_MODE !== "production" || Boolean(FEEDBACK_ADMIN_CODE),
      severity: "warning",
      message: FEEDBACK_ADMIN_CODE
        ? "Feedback export admin code is configured."
        : "Set FEEDBACK_ADMIN_CODE before relying on hosted beta feedback collection."
    },
    {
      id: "feedback-automation",
      ok: !automation.feedbackWebhookInvalid,
      severity: "warning",
      message: automation.feedbackWebhookInvalid
        ? "Feedback automation webhook URL is invalid. Use HTTPS in production."
        : automation.feedbackWebhookConfigured
          ? "Optional feedback automation webhook is configured."
          : "Optional feedback automation webhook is not configured; feedback still stores locally."
    },
    {
      id: "retention-policy",
      ok: retention.feedbackDays > 0 && retention.installUsageDays > 0 && retention.uploadedImagesStored === false,
      severity: "critical",
      message: `Retention is configured: feedback ${retention.feedbackDays} days, inactive installation usage ${retention.installUsageDays} days, uploaded images not stored by this backend.`
    },
    {
      id: "limits",
      ok: DAILY_SCAN_LIMIT > 0 && MONTHLY_SCAN_LIMIT > 0 && RATE_LIMIT_MAX_REQUESTS > 0,
      severity: "critical",
      message: "Server rate and usage limits are configured."
    }
  ];
  const blockingChecks = checks.filter(check => !check.ok && check.severity === "critical");

  return {
    ok: blockingChecks.length === 0,
    generatedAt: new Date().toISOString(),
    publicBaseUrl: publicBaseUrl || null,
    localAccessUrls: getPublicLocalAccessUrls(),
    serverVersion: SERVER_VERSION,
    appMode: APP_MODE,
    betaAccessRequired: isBetaAccessRequired(),
    support,
    automation,
    retention,
    checks,
    blockingCount: blockingChecks.length
  };
}

function getRetentionSnapshot() {
  return {
    feedbackDays: FEEDBACK_RETENTION_DAYS,
    installUsageDays: INSTALL_USAGE_RETENTION_DAYS,
    uploadedImagesStored: false,
    aggregateUsageCountersRetained: true
  };
}

function readSupportConfigSnapshot() {
  const publicBaseUrl = String(process.env.PUBLIC_BASE_URL || "").trim();
  const supportIndexPath = path.join(publicDir, "support", "index.html");
  const betaPath = path.join(publicDir, "support", "beta.html");
  const privacyPath = path.join(publicDir, "support", "privacy.html");
  const privacyChoicesPath = path.join(publicDir, "support", "privacy-choices.html");
  const termsPath = path.join(publicDir, "support", "terms.html");
  const legalPath = path.join(publicDir, "support", "legal.html");
  const noticesPath = path.join(publicDir, "support", "notices.html");
  const feedbackPath = path.join(publicDir, "support", "feedback.html");
  const config = readSupportConfigValues();
  const supportEmail = config.supportEmail;
  const supportWebsite = config.supportWebsite;
  const privacyUrl = config.privacyUrl;
  const privacyChoicesUrl = config.privacyChoicesUrl;
  const termsUrl = config.termsUrl;
  const legalUrl = config.legalUrl;
  const noticesUrl = config.noticesUrl;
  const feedbackUrl = config.feedbackUrl;
  const betaGuideUrl = config.betaGuideUrl;
  const resolvedSupportWebsite = resolveConfiguredUrl(supportWebsite, publicBaseUrl);
  const resolvedPrivacyUrl = resolveConfiguredUrl(privacyUrl, publicBaseUrl);
  const resolvedPrivacyChoicesUrl = resolveConfiguredUrl(privacyChoicesUrl, publicBaseUrl);
  const resolvedTermsUrl = resolveConfiguredUrl(termsUrl, publicBaseUrl);
  const resolvedLegalUrl = resolveConfiguredUrl(legalUrl, publicBaseUrl);
  const resolvedNoticesUrl = resolveConfiguredUrl(noticesUrl, publicBaseUrl);
  const resolvedFeedbackUrl = resolveConfiguredUrl(feedbackUrl, publicBaseUrl);
  const resolvedBetaGuideUrl = resolveConfiguredUrl(betaGuideUrl, publicBaseUrl);
  const publicationDate = config.publicationDate;

  return {
    emailConfigured: Boolean(supportEmail && !/support@example\.com/i.test(supportEmail)),
    websiteConfigured: Boolean(resolvedSupportWebsite),
    betaGuideUrlConfigured: Boolean(resolvedBetaGuideUrl),
    privacyUrlConfigured: Boolean(resolvedPrivacyUrl),
    privacyChoicesUrlConfigured: Boolean(resolvedPrivacyChoicesUrl),
    termsUrlConfigured: Boolean(resolvedTermsUrl),
    legalUrlConfigured: Boolean(resolvedLegalUrl),
    noticesUrlConfigured: Boolean(resolvedNoticesUrl),
    feedbackUrlConfigured: Boolean(resolvedFeedbackUrl),
    privacyPublished: Boolean(publicationDate && !/^draft$/i.test(publicationDate)),
    pagesAvailable: fs.existsSync(supportIndexPath) && fs.existsSync(betaPath) && fs.existsSync(privacyPath) && fs.existsSync(privacyChoicesPath) && fs.existsSync(termsPath) && fs.existsSync(legalPath) && fs.existsSync(noticesPath) && fs.existsSync(feedbackPath),
    resolvedUrls: {
      supportWebsite: resolvedSupportWebsite || null,
      betaGuideUrl: resolvedBetaGuideUrl || null,
      privacyUrl: resolvedPrivacyUrl || null,
      privacyChoicesUrl: resolvedPrivacyChoicesUrl || null,
      termsUrl: resolvedTermsUrl || null,
      legalUrl: resolvedLegalUrl || null,
      noticesUrl: resolvedNoticesUrl || null,
      feedbackUrl: resolvedFeedbackUrl || null
    },
    placeholders: {
      supportEmail: !supportEmail || /support@example\.com/i.test(supportEmail),
      supportWebsite: !resolvedSupportWebsite,
      betaGuideUrl: !resolvedBetaGuideUrl,
      privacyUrl: !resolvedPrivacyUrl,
      privacyChoicesUrl: !resolvedPrivacyChoicesUrl,
      termsUrl: !resolvedTermsUrl,
      legalUrl: !resolvedLegalUrl,
      noticesUrl: !resolvedNoticesUrl,
      feedbackUrl: !resolvedFeedbackUrl,
      publicationDate: !publicationDate || /^draft$/i.test(publicationDate)
    }
  };
}

function getAutomationSnapshot() {
  const rawWebhookUrl = Boolean(AUTOMATION_FEEDBACK_WEBHOOK_URL);
  const parsed = parseWebhookUrl(AUTOMATION_FEEDBACK_WEBHOOK_URL);
  return {
    feedbackWebhookConfigured: Boolean(parsed),
    feedbackWebhookInvalid: Boolean(rawWebhookUrl && !parsed),
    feedbackWebhookHost: parsed ? parsed.host : null,
    sharedSecretConfigured: Boolean(AUTOMATION_WEBHOOK_SECRET),
    timeoutMs: AUTOMATION_WEBHOOK_TIMEOUT_MS
  };
}

async function notifyFeedbackAutomation(entry, req) {
  if (!parseWebhookUrl(AUTOMATION_FEEDBACK_WEBHOOK_URL)) return false;

  const payload = {
    event: "beta_feedback_received",
    sentAt: new Date().toISOString(),
    appName: "TechSpec Scanner",
    serverVersion: SERVER_VERSION,
    appMode: APP_MODE,
    publicBaseUrl: String(process.env.PUBLIC_BASE_URL || "").trim() || null,
    feedback: {
      id: entry.id,
      createdAt: entry.createdAt,
      installId: entry.installId,
      category: entry.category,
      rating: entry.rating,
      verdict: entry.verdict,
      page: entry.page,
      message: entry.message,
      contact: entry.contact,
      appVersion: entry.appVersion,
      browserOnline: entry.browserOnline,
      screen: entry.screen,
      userAgent: entry.userAgent
    },
    request: {
      origin: sanitizeText(req.headers.origin, 160),
      referer: sanitizeText(req.headers.referer, 240)
    }
  };

  await postAutomationWebhook(payload);
  return true;
}

async function postAutomationWebhook(payload) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), AUTOMATION_WEBHOOK_TIMEOUT_MS);
  const headers = {
    "Content-Type": "application/json",
    "User-Agent": `TechSpec-Scanner/${SERVER_VERSION}`,
    "X-TechSpec-Event": payload.event,
    "X-TechSpec-Server-Version": SERVER_VERSION
  };
  if (AUTOMATION_WEBHOOK_SECRET) {
    headers["X-TechSpec-Automation-Secret"] = AUTOMATION_WEBHOOK_SECRET;
  }

  try {
    const response = await fetch(AUTOMATION_FEEDBACK_WEBHOOK_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    if (!response.ok) {
      throw new Error(`Webhook returned HTTP ${response.status}.`);
    }
  } finally {
    clearTimeout(timeout);
  }
}

function parseWebhookUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    const isLoopback = ["localhost", "127.0.0.1", "::1"].includes(parsed.hostname);
    return parsed.protocol === "https:" || (parsed.protocol === "http:" && (APP_MODE !== "production" || isLoopback))
      ? parsed
      : null;
  } catch {
    return null;
  }
}

function readSupportConfigValues() {
  const publicBaseUrl = String(process.env.PUBLIC_BASE_URL || "").trim();
  const configPath = path.join(publicDir, "support", "support-config.js");
  const text = fs.existsSync(configPath) ? fs.readFileSync(configPath, "utf8") : "";
  const fallback = {
    appName: "TechSpec Scanner",
    publisherName: "TechSpec Scanner",
    supportEmail: "support@techspecscanner.com",
    supportWebsite: "https://techspec-scanner-beta.onrender.com/support/",
    betaGuideUrl: "https://techspec-scanner-beta.onrender.com/support/beta.html",
    privacyUrl: "https://techspec-scanner-beta.onrender.com/support/privacy.html",
    privacyChoicesUrl: "https://techspec-scanner-beta.onrender.com/support/privacy-choices.html",
    termsUrl: "https://techspec-scanner-beta.onrender.com/support/terms.html",
    legalUrl: "https://techspec-scanner-beta.onrender.com/support/legal.html",
    noticesUrl: "https://techspec-scanner-beta.onrender.com/support/notices.html",
    feedbackUrl: "https://techspec-scanner-beta.onrender.com/support/feedback.html",
    publicationDate: "2026-12-09"
  };
  const values = {};
  for (const key of Object.keys(fallback)) {
    values[key] = matchConfigString(text, key) || fallback[key];
  }

  const envOverrides = {
    publisherName: process.env.PUBLISHER_NAME,
    supportEmail: process.env.SUPPORT_EMAIL,
    supportWebsite: process.env.SUPPORT_WEBSITE,
    betaGuideUrl: process.env.SUPPORT_BETA_GUIDE_URL,
    privacyUrl: process.env.SUPPORT_PRIVACY_URL || process.env.PRIVACY_POLICY_URL,
    privacyChoicesUrl: process.env.SUPPORT_PRIVACY_CHOICES_URL || process.env.PRIVACY_CHOICES_URL,
    termsUrl: process.env.SUPPORT_TERMS_URL || process.env.TERMS_OF_USE_URL,
    legalUrl: process.env.SUPPORT_LEGAL_URL || process.env.LEGAL_NOTICE_URL,
    noticesUrl: process.env.SUPPORT_NOTICES_URL,
    feedbackUrl: process.env.SUPPORT_FEEDBACK_URL,
    publicationDate: process.env.PRIVACY_PUBLICATION_DATE || process.env.SUPPORT_PUBLICATION_DATE
  };
  for (const [key, value] of Object.entries(envOverrides)) {
    if (String(value || "").trim()) values[key] = String(value).trim();
  }

  for (const key of ["supportWebsite", "betaGuideUrl", "privacyUrl", "privacyChoicesUrl", "termsUrl", "legalUrl", "noticesUrl", "feedbackUrl"]) {
    values[key] = resolveConfiguredUrl(values[key], publicBaseUrl) || values[key];
  }

  return values;
}

function resolveConfiguredUrl(value, publicBaseUrl) {
  const raw = String(value || "").trim();
  if (/^https:\/\//i.test(raw)) return raw;
  if (!raw.startsWith("/") || !/^https:\/\//i.test(publicBaseUrl)) return "";
  try {
    return new URL(raw, publicBaseUrl).toString();
  } catch {
    return "";
  }
}

function matchConfigString(text, key) {
  const match = text.match(new RegExp(`${escapeRegExp(key)}\\s*:\\s*["']([^"']*)["']`, "i"));
  return match ? match[1].trim() : "";
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    ...securityHeaders(res),
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8"
  });
  res.end(JSON.stringify(payload));
}

function securityHeaders(res) {
  const headers = {
    "Content-Security-Policy": [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "worker-src 'self'",
      "manifest-src 'self'",
      "base-uri 'self'",
      "form-action 'none'",
      "frame-ancestors 'none'"
    ].join("; "),
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "geolocation=(), microphone=(), payment=()"
  };
  if (res?.techSpecCorsOrigin) {
    headers["Cross-Origin-Resource-Policy"] = "cross-origin";
  }
  if (APP_MODE === "production") {
    // Render serves only HTTPS; tell browsers never to fall back to plain HTTP.
    headers["Strict-Transport-Security"] = "max-age=31536000";
  }
  return headers;
}

function applyCorsHeaders(req, res) {
  const origin = String(req.headers.origin || "").trim();
  const pathname = String(req.url || "").split("?")[0];
  const websiteSignup = pathname === "/api/interest" && WEBSITE_ALLOWED_ORIGINS.has(origin);
  if (!origin || (!websiteSignup && (!NATIVE_ALLOWED_ORIGINS.has(origin) || !isNativeCorsPath(req.url)))) return false;
  res.techSpecCorsOrigin = origin;
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, X-TechSpec-Install-Id, X-TechSpec-Beta-Code, X-TechSpec-Admin-Code"
  );
  res.setHeader("Access-Control-Max-Age", "600");
  res.setHeader("Vary", "Origin");
  return true;
}

function isNativeCorsPath(requestUrl) {
  const pathname = String(requestUrl || "").split("?")[0];
  return pathname.startsWith("/api/") || pathname === "/support/support-config.js";
}

function getPublicLocalAccessUrls() {
  return APP_MODE === "production" ? [] : getLocalAccessUrls();
}

function getLocalAccessUrls() {
  const interfaces = os.networkInterfaces();
  const urls = [];
  for (const entries of Object.values(interfaces)) {
    for (const entry of entries || []) {
      if (entry.family !== "IPv4" || entry.internal || !entry.address) continue;
      urls.push(`http://${entry.address}:${PORT}`);
    }
  }
  return Array.from(new Set(urls)).sort();
}

function sendError(res, status, code, message, extra = {}) {
  sendJson(res, status, {
    ok: false,
    code,
    error: message,
    ...extra
  });
}

function createHttpError(statusCode, code, publicMessage, details = "") {
  const error = new Error(details || publicMessage);
  error.statusCode = statusCode;
  error.code = code;
  error.publicMessage = publicMessage;
  return error;
}

function loadEnv(envPath) {
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const equalsAt = trimmed.indexOf("=");
    if (equalsAt === -1) continue;
    const key = trimmed.slice(0, equalsAt).trim();
    const value = trimmed.slice(equalsAt + 1).trim().replace(/^["']|["']$/g, "");
    if (key && !process.env[key]) process.env[key] = value;
  }
}

function demoComponentResult(notes, scanMode = normalizeScanMode("general"), language = normalizeLanguage("en")) {
  if (language.code === "de") {
    return {
      componentName: "Demo-Ergebnis: Rillenkugellager",
      detectedCategory: "Lager",
      componentFamily: "Waelzlager",
      category: scanMode.label,
      evidenceSummary: "Die Demo-Antwort nutzt lagerartige visuelle Merkmale wie kreisfoermige Ringe und eine zentrale Bohrung.",
      likelyFunction: "Stuetzt eine rotierende Welle und reduziert Reibung zwischen bewegten Teilen.",
      visibleFeatures: [
        "kreisfoermiger Aussenring",
        "zentrale Bohrung",
        "metallische Oberflaeche",
        "symmetrische Geometrie eines rotierenden Bauteils"
      ],
      possibleMaterial: "gehaerteter Stahl oder Edelstahl",
      possibleStandardOrPartNumber: "Aus dem aktuellen Bild nicht lesbar",
      markingsText: "Im Demo-Modus sind keine lesbaren Markierungen sichtbar",
      measurementClues: [
        "Aussendurchmesser, Bohrungsdurchmesser und Breite waeren fuer eine genaue Groesse noetig"
      ],
      likelyStandards: [
        "ISO-Massreihen fuer Lager koennten zutreffen, sind aus dem Demo-Bild aber nicht bestaetigbar"
      ],
      identificationAlternatives: [
        "Schraegkugellager",
        "Pendelkugellager",
        "allgemeines Waelzlager"
      ],
      recommendedChecks: [
        "gestempelte Markierungen fotografieren",
        "Bohrungsdurchmesser, Aussendurchmesser und Breite messen",
        "pruefen, ob das Lager abgedichtet, geschirmt oder offen ist"
      ],
      missingEvidence: [
        "lesbare Markierungen",
        "Massstabsreferenz",
        "Seitenansicht mit Breite und Dichtungsausfuehrung"
      ],
      confidence: 0.62,
      uncertaintyWarnings: [
        "Dies ist eine Demo-Antwort, weil GEMINI_API_KEY nicht konfiguriert ist.",
        "Eine genaue Identifikation braucht lesbare Markierungen, Massstab und eine schaerfere Nahaufnahme."
      ],
      recommendedNextPhoto: notes
        ? "Mache eine gerade Nahaufnahme vorhandener Markierungen und lege ein Lineal als Massstab dazu."
        : "Mache eine Nahaufnahme der Markierungen und eine Seitenansicht mit Lineal als Massstab."
    };
  }

  return {
    componentName: "Demo result: deep-groove ball bearing",
    detectedCategory: "bearing",
    componentFamily: "rolling-element bearing",
    category: scanMode.label,
    evidenceSummary: "The demo response uses bearing-like visual features such as circular rings and a central bore.",
    likelyFunction: "Supports a rotating shaft while reducing friction between moving parts.",
    visibleFeatures: [
      "circular outer ring",
      "central bore",
      "metallic finish",
      "symmetrical rotating component geometry"
    ],
    possibleMaterial: "hardened steel or stainless steel",
    possibleStandardOrPartNumber: "Not readable from the current image",
    markingsText: "No readable markings visible in demo mode",
    measurementClues: [
      "outer diameter, bore diameter, and width would be needed for exact sizing"
    ],
    likelyStandards: [
      "ISO bearing dimensional series may apply, but cannot be confirmed from the demo image"
    ],
    identificationAlternatives: [
      "angular-contact bearing",
      "self-aligning bearing",
      "generic rolling-element bearing"
    ],
    recommendedChecks: [
      "photograph stamped markings",
      "measure bore diameter, outside diameter, and width",
      "check whether the bearing is sealed, shielded, or open"
    ],
    missingEvidence: [
      "readable markings",
      "scale reference",
      "side view showing width and seal configuration"
    ],
    confidence: 0.62,
    uncertaintyWarnings: [
      "This is a demo response because GEMINI_API_KEY is not configured.",
      "Exact identification requires readable markings, scale, and a sharper close-up."
    ],
    recommendedNextPhoto: notes
      ? "Take a straight-on close-up of any stamped markings and include a ruler for scale."
      : "Take one close-up of markings and one side view with a ruler for scale."
  };
}
