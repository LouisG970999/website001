const fs = require("fs");
const path = require("path");

const nativeRoot = path.join(__dirname, "..");
const repositoryRoot = path.join(nativeRoot, "..");
const metadata = readJson(path.join(repositoryRoot, "release-metadata.json"));
const config = readJson(path.join(nativeRoot, "capacitor.config.json"));
const packageJson = readJson(path.join(nativeRoot, "package.json"));
const serverText = fs.readFileSync(path.join(repositoryRoot, "server.js"), "utf8");
const outputDirectory = path.join(nativeRoot, "www");
const privacyDeclaration = readJson(path.join(nativeRoot, "privacy-declaration.json"));
const privacyManifest = fs.readFileSync(path.join(nativeRoot, "PrivacyInfo.xcprivacy"), "utf8");
const declaredPrivacyTypes = privacyDeclaration.collectedDataTypes.map(entry => entry.type).sort();
const manifestPrivacyTypes = Array.from(
  privacyManifest.matchAll(/<key>NSPrivacyCollectedDataType<\/key>\s*<string>([^<]+)<\/string>/g),
  match => match[1]
).sort();
const failures = [];

check(config.appId === metadata.app.bundleIdentifier, "Capacitor appId matches release metadata.");
check(config.appName === metadata.app.name, "Capacitor appName matches release metadata.");
check(config.webDir === "www", "Capacitor webDir is www.");
check(packageJson.private === true, "Native package is private.");
check(/^https:\/\//i.test(metadata.urls.publicBaseUrl), "Native backend URL uses HTTPS.");
check(serverText.includes("capacitor://localhost"), "Backend allows the standard Capacitor iOS origin.");
check(serverText.includes('req.method === "OPTIONS"'), "Backend handles native CORS preflight requests.");
check(privacyDeclaration.tracking === false, "Native privacy declaration disables tracking.");
check(Array.isArray(privacyDeclaration.trackingDomains) && privacyDeclaration.trackingDomains.length === 0, "Native privacy declaration has no tracking domains.");
check(/<key>NSPrivacyTracking<\/key>\s*<false\/>/.test(privacyManifest), "PrivacyInfo.xcprivacy declares no tracking.");
check(JSON.stringify(declaredPrivacyTypes) === JSON.stringify(manifestPrivacyTypes), "Generated privacy manifest matches the machine-readable declaration.");
check(privacyManifest.includes("NSPrivacyCollectedDataTypeDeviceID"), "Privacy manifest declares the anonymous installation identifier.");
check(privacyManifest.includes("NSPrivacyCollectedDataTypeProductInteraction"), "Privacy manifest declares scan usage interaction data.");
check(privacyManifest.includes("NSPrivacyCollectedDataTypeEmailAddress"), "Privacy manifest declares optional support email.");
check(privacyManifest.includes("NSPrivacyCollectedDataTypeCustomerSupport"), "Privacy manifest declares optional support feedback.");
check(!privacyManifest.includes("NSPrivacyCollectedDataTypePurposeThirdPartyAdvertising"), "Privacy manifest declares no third-party advertising purpose.");
check(/<key>NSPrivacyAccessedAPITypes<\/key>\s*<array>\s*<\/array>/.test(privacyManifest), "App source currently declares no required-reason API use.");

if (fs.existsSync(outputDirectory)) {
  const indexHtml = fs.readFileSync(path.join(outputDirectory, "index.html"), "utf8");
  const runtimeScript = fs.readFileSync(path.join(outputDirectory, "native-runtime.js"), "utf8");
  check(indexHtml.includes("./native-runtime.js"), "Prepared app loads native runtime configuration.");
  check(!indexHtml.includes('rel="manifest"'), "Prepared app does not load the PWA manifest.");
  check(!fs.existsSync(path.join(outputDirectory, "sw.js")), "Prepared app excludes the web service worker.");
  check(runtimeScript.includes(metadata.urls.publicBaseUrl), "Prepared runtime targets the configured hosted backend.");
} else {
  console.log("[INFO] native/www is not generated. Run npm run native:prepare first.");
}

if (failures.length) {
  console.error(`\nNative audit failed: ${failures.length} issue(s).`);
  process.exitCode = 1;
} else {
  console.log("\nNative audit passed.");
}

function check(condition, message) {
  console.log(`[${condition ? "PASS" : "FAIL"}] ${message}`);
  if (!condition) failures.push(message);
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}
