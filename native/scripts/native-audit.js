const fs = require("fs");
const path = require("path");

const nativeRoot = path.join(__dirname, "..");
const repositoryRoot = path.join(nativeRoot, "..");
const metadata = readJson(path.join(repositoryRoot, "release-metadata.json"));
const config = readJson(path.join(nativeRoot, "capacitor.config.json"));
const packageJson = readJson(path.join(nativeRoot, "package.json"));
const serverText = fs.readFileSync(path.join(repositoryRoot, "server.js"), "utf8");
const outputDirectory = path.join(nativeRoot, "www");
const failures = [];

check(config.appId === metadata.app.bundleIdentifier, "Capacitor appId matches release metadata.");
check(config.appName === metadata.app.name, "Capacitor appName matches release metadata.");
check(config.webDir === "www", "Capacitor webDir is www.");
check(packageJson.private === true, "Native package is private.");
check(/^https:\/\//i.test(metadata.urls.publicBaseUrl), "Native backend URL uses HTTPS.");
check(serverText.includes("capacitor://localhost"), "Backend allows the standard Capacitor iOS origin.");
check(serverText.includes('req.method === "OPTIONS"'), "Backend handles native CORS preflight requests.");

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
