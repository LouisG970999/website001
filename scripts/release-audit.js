const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const metadata = readJson("release-metadata.json");
const manifest = readJson("public/manifest.webmanifest");
const packageJson = readJson("package.json");
const remoteEnabled = process.argv.includes("--remote");
const strictEnabled = process.argv.includes("--strict");
const results = [];

run()
  .then(() => {
    printReport();
    const failures = results.filter(result => result.level === "FAIL");
    const warnings = results.filter(result => result.level === "WARN");
    if (failures.length || (strictEnabled && warnings.length)) process.exitCode = 1;
  })
  .catch(error => {
    console.error(`Release audit crashed: ${error.message || error}`);
    process.exitCode = 1;
  });

async function run() {
  checkRequiredFiles();
  checkReleaseIdentity();
  checkManifest();
  checkAppStoreIcon();
  checkBuildVersions();
  checkPublicContent();
  checkRetentionPolicy();
  checkExportSafety();
  checkSupportDiagnostics();
  checkNativePrivacyManifest();
  checkThirdPartyNotices();
  checkSecrets();
  checkReleasePlanning();
  checkDeveloperEnrollmentPlanning();
  checkReleaseReadiness();
  if (remoteEnabled) await checkRemoteRelease();
}

function checkRequiredFiles() {
  const required = [
    "server.js",
    "public/index.html",
    "public/app.js",
    "public/styles.css",
    "public/manifest.webmanifest",
    "public/icons/icon-1024.png",
    "public/support/index.html",
    "public/support/privacy.html",
    "public/support/privacy-choices.html",
    "public/support/terms.html",
    "public/support/legal.html",
    "public/support/notices.html",
    "docs/release/release-roadmap.md",
    "docs/release/beta-freeze-checklist.md",
    "docs/release/apple-developer-enrollment.md",
    "docs/release/publisher-identity-decision.md",
    "docs/release/app-store-connect-setup.md",
    "docs/release/app-store-connect-field-packet.md",
    "docs/release/app-store-listing-draft.md",
    "docs/release/app-store-privacy-worksheet.md",
    "docs/ios/ios-packaging-handoff.md",
    "docs/ios/ios-privacy-manifest-handoff.md",
    "docs/legal/third-party-inventory.md",
    "docs/release/testflight-submission-packet.md",
    "native/package.json",
    "native/capacitor.config.json",
    "native/privacy-declaration.json",
    "native/PrivacyInfo.xcprivacy",
    "native/scripts/prepare-web-assets.js",
    "native/scripts/generate-privacy-manifest.js",
    "native/scripts/native-audit.js",
    "native/ios-info.plist.fragment.xml",
    "native/MAC_HANDOFF.md",
    "docs/release/app-store-screenshot-plan.md"
  ];
  const missing = required.filter(relativePath => !fs.existsSync(path.join(root, relativePath)));
  add(missing.length ? "FAIL" : "PASS", "Required release files", missing.length ? `Missing: ${missing.join(", ")}` : `${required.length} required files found.`);
}

function checkReleaseIdentity() {
  const app = metadata.app || {};
  const contact = metadata.contact || {};
  const urls = metadata.urls || {};
  add(app.name === "TechSpec Scanner" ? "PASS" : "FAIL", "App name", app.name || "Missing app name.");
  add((app.name || "").length <= 30 ? "PASS" : "FAIL", "App name length", `${(app.name || "").length}/30 characters.`);
  add(Boolean(app.subtitle) && app.subtitle.length <= 30 ? "PASS" : "FAIL", "App subtitle length", `${(app.subtitle || "").length}/30 characters.`);
  add(Boolean(app.promotionalText) && app.promotionalText.length <= 170 ? "PASS" : "FAIL", "Promotional text length", `${(app.promotionalText || "").length}/170 characters.`);
  add(Boolean(app.keywords) && Buffer.byteLength(app.keywords, "utf8") <= 100 ? "PASS" : "FAIL", "Keyword length", `${Buffer.byteLength(app.keywords || "", "utf8")}/100 bytes.`);
  add(/^[a-z][a-z0-9]*(\.[a-z0-9-]+)+$/i.test(app.bundleIdentifier || "") ? "PASS" : "FAIL", "Bundle identifier", app.bundleIdentifier || "Missing bundle identifier.");
  add(/^\d+\.\d+\.\d+$/.test(app.marketingVersion || "") ? "PASS" : "FAIL", "Marketing version", app.marketingVersion || "Missing marketing version.");
  add(/^\d+$/.test(app.buildNumber || "") ? "PASS" : "FAIL", "Build number", app.buildNumber || "Missing build number.");
  add(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact.supportEmail || "") ? "PASS" : "FAIL", "Support email", contact.supportEmail || "Missing support email.");

  for (const [key, value] of Object.entries(urls)) {
    add(isHttpsUrl(value) ? "PASS" : "FAIL", `HTTPS URL: ${key}`, value || "Missing URL.");
  }
}

function checkManifest() {
  add(manifest.name === metadata.app.name ? "PASS" : "FAIL", "Manifest app name", manifest.name || "Missing manifest name.");
  add(manifest.display === "standalone" ? "PASS" : "FAIL", "Standalone display", `display=${manifest.display || "missing"}`);
  add(manifest.scope === "/" ? "PASS" : "FAIL", "Manifest scope", `scope=${manifest.scope || "missing"}`);
  const iconSizes = new Set((manifest.icons || []).map(icon => icon.sizes));
  add(iconSizes.has("192x192") && iconSizes.has("512x512") && iconSizes.has("1024x1024") ? "PASS" : "FAIL", "Manifest icon set", Array.from(iconSizes).join(", ") || "No icons.");
}

function checkAppStoreIcon() {
  const iconPath = path.join(root, "public", "icons", "icon-1024.png");
  if (!fs.existsSync(iconPath)) {
    add("FAIL", "App Store icon", "icon-1024.png is missing.");
    return;
  }
  const png = fs.readFileSync(iconPath);
  const validSignature = png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (!validSignature || png.length < 26) {
    add("FAIL", "App Store icon", "The 1024 icon is not a valid PNG.");
    return;
  }
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  const colorType = png[25];
  const hasAlphaChannel = colorType === 4 || colorType === 6;
  add(width === 1024 && height === 1024 ? "PASS" : "FAIL", "App Store icon dimensions", `${width}x${height}`);
  add(!hasAlphaChannel ? "PASS" : "FAIL", "App Store icon transparency", hasAlphaChannel ? `PNG color type ${colorType} contains alpha.` : `PNG color type ${colorType} has no alpha channel.`);
}

function checkBuildVersions() {
  const serverText = readText("server.js");
  const appText = readText("public/app.js");
  const indexText = readText("public/index.html");
  const swText = readText("public/sw.js");
  const serverVersion = match(serverText, /SERVER_VERSION\s*=\s*"([^"]+)"/);
  const appVersion = match(appText, /appBuildVersion\s*=\s*"([^"]+)"/);
  const indexAppVersion = match(indexText, /app\.js\?v=([^"]+)/);
  const indexCssVersion = match(indexText, /styles\.css\?v=([^"]+)/);
  const swAppVersion = match(swText, /app\.js\?v=([^"]+)/);
  const versions = [serverVersion, appVersion, indexAppVersion, indexCssVersion, swAppVersion];
  add(versions.every(Boolean) && new Set(versions).size === 1 ? "PASS" : "FAIL", "Build version consistency", versions.map(value => value || "missing").join(" / "));
  add(packageJson.private === true ? "PASS" : "FAIL", "Private source package", `package.json private=${packageJson.private}`);
}

function checkPublicContent() {
  const publicFiles = listFiles(path.join(root, "public")).filter(file => /\.(html|js|webmanifest)$/i.test(file));
  const forbidden = [
    { label: "placeholder support email", pattern: /support@example\.com/i },
    { label: "draft publication marker", pattern: />\s*Draft\s*</i },
    { label: "production-domain placeholder", pattern: /your-production-domain\.example/i },
    { label: "outdated release instruction", pattern: /replace placeholder support email/i }
  ];
  const issues = [];
  for (const file of publicFiles) {
    const relativePath = path.relative(root, file).replace(/\\/g, "/");
    const text = fs.readFileSync(file, "utf8");
    for (const rule of forbidden) {
      if (rule.pattern.test(text)) issues.push(`${relativePath}: ${rule.label}`);
    }
  }
  add(issues.length ? "FAIL" : "PASS", "Public placeholder scan", issues.length ? issues.join("; ") : `${publicFiles.length} public text files checked.`);
}

function checkRetentionPolicy() {
  const serverText = readText("server.js");
  const privacyText = readText("public/support/privacy.html");
  const choicesText = readText("public/support/privacy-choices.html");
  const implementationReady =
    /FEEDBACK_RETENTION_DAYS\s*=/.test(serverText)
    && /INSTALL_USAGE_RETENTION_DAYS\s*=/.test(serverText)
    && /function readFeedback\(/.test(serverText)
    && /function cleanupInstallations\(/.test(serverText);
  const publicCopyReady =
    /180 days/i.test(privacyText)
    && /90 days of inactivity/i.test(privacyText)
    && /180 days/i.test(choicesText)
    && /90 days of inactivity/i.test(choicesText);
  add(implementationReady ? "PASS" : "FAIL", "Retention implementation", implementationReady ? "Feedback and inactive installation expiry are implemented." : "Retention implementation is incomplete.");
  add(publicCopyReady ? "PASS" : "FAIL", "Retention privacy copy", publicCopyReady ? "Public privacy pages state the configured retention periods." : "Public privacy pages do not match the configured retention periods.");
}

function checkExportSafety() {
  const appText = readText("public/app.js");
  const jsonReady =
    /function buildResultExportPayload\(/.test(appText)
    && /safety:\s*buildExportSafetyMetadata\(scan\)/.test(appText)
    && /humanVerificationRequired:\s*true/.test(appText)
    && /notForSoleSafetyCriticalUse:\s*true/.test(appText);
  const reportReady =
    /function reportSafetySection\(/.test(appText)
    && (appText.match(/\$\{reportSafetySection\(scan\)\}/g) || []).length >= 1
    && /reportSafetyTitle/.test(appText)
    && /reportChecksCompleted/.test(appText);
  add(jsonReady ? "PASS" : "FAIL", "JSON export safety metadata", jsonReady ? "Structured exports retain AI and human-verification metadata." : "JSON export safety metadata is incomplete.");
  add(reportReady ? "PASS" : "FAIL", "PDF report safety section", reportReady ? "Preview and printable reports include the verification warning section." : "Report safety wording is incomplete.");
}

function checkSupportDiagnostics() {
  const appText = readText("public/app.js");
  const indexText = readText("public/index.html");
  const diagnosticsReady =
    /function runDiagnostics\(/.test(appText)
    && /function recordRecentError\(/.test(appText)
    && /function buildProblemFeedbackUrl\(/.test(appText)
    && /function downloadSupportBundle\(/.test(appText)
    && /id="runDiagnosticsBtn"/.test(indexText)
    && /id="reportProblemBtn"/.test(indexText)
    && /id="lastErrorText"/.test(indexText);
  const safeHandoffReady =
    /--- Safe diagnostics ---/.test(appText)
    && /Latest problem:/.test(appText)
    && !/buildProblemFeedbackUrl[\s\S]{0,1800}getBetaAccessCode\(/.test(appText);
  add(diagnosticsReady ? "PASS" : "FAIL", "User support diagnostics", diagnosticsReady ? "Users can run checks, review the latest problem, and download a support bundle." : "The user diagnostics flow is incomplete.");
  add(safeHandoffReady ? "PASS" : "FAIL", "Safe problem-report handoff", safeHandoffReady ? "Problem reports include useful diagnostics without attaching the beta access code." : "The problem-report handoff may expose access credentials or lacks diagnostic context.");
}

function checkNativePrivacyManifest() {
  const declaration = readJson("native/privacy-declaration.json");
  const manifestText = readText("native/PrivacyInfo.xcprivacy");
  const declaredTypes = (declaration.collectedDataTypes || []).map(entry => entry.type).sort();
  const manifestTypes = Array.from(
    manifestText.matchAll(/<key>NSPrivacyCollectedDataType<\/key>\s*<string>([^<]+)<\/string>/g),
    match => match[1]
  ).sort();
  const expectedTypes = [
    "NSPrivacyCollectedDataTypeCustomerSupport",
    "NSPrivacyCollectedDataTypeDeviceID",
    "NSPrivacyCollectedDataTypeEmailAddress",
    "NSPrivacyCollectedDataTypeProductInteraction"
  ].sort();
  const trackingDisabled =
    declaration.tracking === false
    && Array.isArray(declaration.trackingDomains)
    && declaration.trackingDomains.length === 0
    && /<key>NSPrivacyTracking<\/key>\s*<false\/>/.test(manifestText);
  const typesReady =
    JSON.stringify(declaredTypes) === JSON.stringify(expectedTypes)
    && JSON.stringify(manifestTypes) === JSON.stringify(declaredTypes);
  add(trackingDisabled ? "PASS" : "FAIL", "Native privacy tracking declaration", trackingDisabled ? "Native privacy files consistently declare no tracking or tracking domains." : "Native privacy tracking declarations are inconsistent.");
  add(typesReady ? "PASS" : "FAIL", "Native collected-data declaration", typesReady ? "Native privacy manifest covers anonymous usage and optional support data." : "Native privacy data types do not match the approved declaration.");
}

function checkThirdPartyNotices() {
  const noticesText = readText("public/support/notices.html");
  const legalText = readText("public/support/legal.html");
  const nativePackage = readJson("native/package.json");
  const dependencies = Object.keys(nativePackage.dependencies || {});
  const capacitorCovered =
    dependencies.includes("@capacitor/core")
    && dependencies.includes("@capacitor/ios")
    && noticesText.includes("@capacitor/core")
    && noticesText.includes("@capacitor/ios")
    && noticesText.includes("MIT License")
    && noticesText.includes("Copyright (c) 2017-present Drifty Co.");
  const servicesCovered =
    /Google Gemini/i.test(noticesText)
    && /Render/i.test(noticesText)
    && /n8n/i.test(noticesText)
    && /Apple platform/i.test(noticesText);
  const linkedFromLegal =
    /href="\/support\/notices\.html"/.test(legalText)
    && /Third-Party Notices/.test(legalText);
  add(capacitorCovered ? "PASS" : "FAIL", "Bundled software notices", capacitorCovered ? "Capacitor packages and the official MIT notice are disclosed." : "Bundled Capacitor software is missing from the notices.");
  add(servicesCovered && linkedFromLegal ? "PASS" : "FAIL", "Third-party service inventory", servicesCovered && linkedFromLegal ? "Current service providers are listed and linked from the legal notice." : "Third-party service notices are incomplete or inaccessible.");
}

function checkSecrets() {
  const publicFiles = listFiles(path.join(root, "public")).filter(file => /\.(html|js|css|json|webmanifest)$/i.test(file));
  const patterns = [
    /AIza[0-9A-Za-z_-]{20,}/,
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    /ghp_[0-9A-Za-z]{30,}/,
    /github_pat_[0-9A-Za-z_]{30,}/
  ];
  const hits = [];
  for (const file of publicFiles) {
    const text = fs.readFileSync(file, "utf8");
    if (patterns.some(pattern => pattern.test(text))) hits.push(path.relative(root, file).replace(/\\/g, "/"));
  }
  add(hits.length ? "FAIL" : "PASS", "Frontend secret scan", hits.length ? `Potential secret in: ${hits.join(", ")}` : `${publicFiles.length} frontend files checked.`);
}

function checkReleasePlanning() {
  const planning = metadata.releasePlanning || {};
  const roadmapText = readText("docs/release/release-roadmap.md");
  const freezeText = readText("docs/release/beta-freeze-checklist.md");
  const appStoreConnectText = readText("docs/release/app-store-connect-setup.md");
  const fieldPacketText = readText("docs/release/app-store-connect-field-packet.md");
  const knownMilestones = new Set([
    "private-beta-freeze",
    "apple-developer-enrollment",
    "app-store-connect-record",
    "native-ios-build",
    "testflight-build",
    "app-store-submission"
  ]);
  const freezeReady =
    knownMilestones.has(planning.currentMilestone)
    && planning.featureFreezeStarted === true
    && /^\d{4}-\d{2}-\d{2}$/.test(planning.featureFreezeDate || "")
    && Array.isArray(planning.allowedDuringFreeze)
    && planning.allowedDuringFreeze.length >= 4
    && Array.isArray(planning.deferredUntilAfterTestFlight)
    && planning.deferredUntilAfterTestFlight.includes("accounts and paid plans");
  const roadmapReady =
    /Phase 1: Freeze The Beta/.test(roadmapText)
    && /Phase 2: App Store Connect Setup/.test(roadmapText)
    && /Phase 3: Native iOS Build/.test(roadmapText)
    && /Phase 4: TestFlight/.test(roadmapText)
    && /Phase 5: App Store Submission/.test(roadmapText);
  const freezeChecklistReady =
    /Allowed During Freeze/.test(freezeText)
    && /Not Allowed Unless It Fixes A Release Blocker/.test(freezeText)
    && /Tester Feedback Triage/.test(freezeText)
    && /Exit Criteria/.test(freezeText);
  const appStoreSetupReady =
    /Bundle ID: `com\.techspecscanner\.app`/.test(appStoreConnectText)
    && /App Privacy/.test(appStoreConnectText)
    && /TestFlight Information/.test(appStoreConnectText)
    && /Stop Conditions/.test(appStoreConnectText);
  const fieldPacketReady =
    /Platform\s*\|\s*iOS/.test(fieldPacketText)
    && /Bundle ID\s*\|\s*`com\.techspecscanner\.app`/.test(fieldPacketText)
    && /Privacy Policy URL\s*\|\s*`https:\/\/techspec-scanner-beta\.onrender\.com\/support\/privacy\.html`/.test(fieldPacketText)
    && /App Review Notes/.test(fieldPacketText)
    && /Privacy Data Types To Prepare/.test(fieldPacketText);
  add(freezeReady ? "PASS" : "FAIL", "Beta freeze metadata", freezeReady ? `Current milestone: ${planning.currentMilestone}; next: ${planning.nextMilestone}.` : "Release planning metadata is incomplete.");
  add(roadmapReady ? "PASS" : "FAIL", "Chronological release roadmap", roadmapReady ? "Roadmap covers freeze, App Store Connect, native build, TestFlight, and App Store submission." : "Release roadmap is missing one or more publication phases.");
  add(freezeChecklistReady ? "PASS" : "FAIL", "Beta freeze checklist", freezeChecklistReady ? "Freeze rules, feedback triage, and exit criteria are documented." : "Beta freeze checklist is incomplete.");
  add(appStoreSetupReady ? "PASS" : "FAIL", "App Store Connect setup guide", appStoreSetupReady ? "App Store Connect fields, privacy work, TestFlight info, and stop conditions are documented." : "App Store Connect setup guide is incomplete.");
  add(fieldPacketReady ? "PASS" : "FAIL", "App Store Connect field packet", fieldPacketReady ? "Copy-paste app record, review note, TestFlight, and privacy-prep fields are documented." : "App Store Connect field packet is incomplete.");
}

function checkDeveloperEnrollmentPlanning() {
  const enrollmentText = readText("docs/release/apple-developer-enrollment.md");
  const publisherText = readText("docs/release/publisher-identity-decision.md");
  const developer = metadata.appleDeveloperProgram || {};
  const publisher = metadata.publisher || {};
  const enrollmentGuideReady =
    /Individual Enrollment/.test(enrollmentText)
    && /Organization Enrollment/.test(enrollmentText)
    && /D-U-N-S Number/.test(enrollmentText)
    && /99 USD/.test(enrollmentText)
    && /two-factor authentication/i.test(enrollmentText);
  const publisherGuideReady =
    /Personal First Release/.test(publisherText)
    && /Organization First Release/.test(publisherText)
    && /App Store seller name/.test(publisherText)
    && /CC BY-NC-ND 4\.0/.test(publisherText);
  const metadataReady =
    Object.prototype.hasOwnProperty.call(developer, "membershipConfirmed")
    && Object.prototype.hasOwnProperty.call(developer, "enrollmentType")
    && Object.prototype.hasOwnProperty.call(publisher, "sellerNameConfirmed")
    && Object.prototype.hasOwnProperty.call(publisher, "enrollmentType");
  const validEnrollmentType = ["individual", "organization", "undecided"].includes(developer.enrollmentType)
    && publisher.enrollmentType === developer.enrollmentType;
  add(enrollmentGuideReady ? "PASS" : "FAIL", "Apple Developer enrollment guide", enrollmentGuideReady ? "Individual and organization enrollment requirements are documented." : "Apple Developer enrollment guide is incomplete.");
  add(publisherGuideReady ? "PASS" : "FAIL", "Publisher identity decision guide", publisherGuideReady ? "Publisher/seller-name choices and commercial rights guardrails are documented." : "Publisher identity guide is incomplete.");
  add(metadataReady ? "PASS" : "FAIL", "Developer enrollment metadata", metadataReady ? `membership=${developer.membershipConfirmed}; type=${developer.enrollmentType}; sellerConfirmed=${publisher.sellerNameConfirmed}` : "Developer/publisher metadata is incomplete.");
  add(validEnrollmentType ? "PASS" : "FAIL", "Developer enrollment type consistency", validEnrollmentType ? `Selected type: ${developer.enrollmentType}.` : "Developer and publisher enrollment types do not match.");
}

function checkReleaseReadiness() {
  const readiness = metadata.releaseReadiness || {};
  const pending = Object.entries(readiness).filter(([, complete]) => !complete).map(([key]) => key);
  add(pending.length ? "WARN" : "PASS", "Manual release readiness", pending.length ? `Pending: ${pending.join(", ")}` : "All manual release items confirmed.");
  add(metadata.publisher?.legalNameConfirmed ? "PASS" : "WARN", "Legal publisher identity", metadata.publisher?.legalNameConfirmed ? metadata.publisher.displayName : "Final legal publisher name is not confirmed.");
  add(metadata.releaseChannel === "private-beta" ? "WARN" : "PASS", "Release channel", `Current channel: ${metadata.releaseChannel}`);
}

async function checkRemoteRelease() {
  const baseUrl = String(metadata.urls?.publicBaseUrl || "").replace(/\/+$/, "");
  if (!baseUrl) {
    add("FAIL", "Remote release", "publicBaseUrl is missing.");
    return;
  }
  try {
    const healthResponse = await fetch(`${baseUrl}/api/health`, { headers: { "User-Agent": "TechSpec-Release-Audit/1.0" } });
    const health = await healthResponse.json();
    add(healthResponse.ok && health.ok ? "PASS" : "FAIL", "Remote health", `${healthResponse.status} server=${health.serverVersion || "unknown"}`);
    add(health.preflight?.blockingCount === 0 ? "PASS" : "FAIL", "Remote preflight", `blocking=${health.preflight?.blockingCount ?? "unknown"}`);
    add(Array.isArray(health.localAccessUrls) && health.localAccessUrls.length === 0 ? "PASS" : "FAIL", "Remote network privacy", `localAccessUrls=${JSON.stringify(health.localAccessUrls)}`);
    add(health.serverVersion === getLocalBuildVersion() ? "PASS" : "WARN", "Deployed build version", `local=${getLocalBuildVersion()} remote=${health.serverVersion || "unknown"}`);

    for (const [key, url] of Object.entries(metadata.urls || {})) {
      if (key === "publicBaseUrl") continue;
      const response = await fetch(url, { redirect: "follow" });
      add(response.ok ? "PASS" : "FAIL", `Remote page: ${key}`, `${response.status} ${url}`);
      if (key === "support") {
        add(response.headers.get("x-frame-options") === "DENY" ? "PASS" : "FAIL", "Remote anti-framing header", response.headers.get("x-frame-options") || "Missing X-Frame-Options.");
      }
    }
  } catch (error) {
    add("FAIL", "Remote release", error.message || String(error));
  }
}

function getLocalBuildVersion() {
  return match(readText("server.js"), /SERVER_VERSION\s*=\s*"([^"]+)"/);
}

function printReport() {
  const order = { FAIL: 0, WARN: 1, PASS: 2 };
  results.sort((a, b) => order[a.level] - order[b.level]);
  console.log("\nTechSpec Scanner release audit");
  console.log(`Mode: ${remoteEnabled ? "local + hosted" : "local"}${strictEnabled ? " (strict)" : ""}\n`);
  for (const result of results) {
    console.log(`[${result.level}] ${result.name}: ${result.detail}`);
  }
  const totals = {
    pass: results.filter(result => result.level === "PASS").length,
    warn: results.filter(result => result.level === "WARN").length,
    fail: results.filter(result => result.level === "FAIL").length
  };
  console.log(`\nSummary: ${totals.pass} passed, ${totals.warn} warnings, ${totals.fail} failed.`);
}

function add(level, name, detail) {
  results.push({ level, name, detail });
}

function readJson(relativePath) {
  return JSON.parse(readText(relativePath));
}

function readText(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

function listFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...listFiles(fullPath));
    else files.push(fullPath);
  }
  return files;
}

function isHttpsUrl(value) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function match(text, pattern) {
  return text.match(pattern)?.[1] || "";
}
