const fs = require("fs");
const path = require("path");

const nativeRoot = path.join(__dirname, "..");
const repositoryRoot = path.join(nativeRoot, "..");
const sourceDirectory = path.join(repositoryRoot, "public");
const outputDirectory = path.join(nativeRoot, "www");
const metadata = JSON.parse(fs.readFileSync(path.join(repositoryRoot, "release-metadata.json"), "utf8"));
const publicBaseUrl = String(metadata.urls?.publicBaseUrl || "").replace(/\/+$/, "");

if (!/^https:\/\//i.test(publicBaseUrl)) {
  throw new Error("release-metadata.json must contain an HTTPS urls.publicBaseUrl.");
}

fs.rmSync(outputDirectory, { recursive: true, force: true });
fs.cpSync(sourceDirectory, outputDirectory, { recursive: true });

for (const disposable of ["sw.js", "manifest.webmanifest", "robots.txt"]) {
  fs.rmSync(path.join(outputDirectory, disposable), { force: true });
}

const indexPath = path.join(outputDirectory, "index.html");
let indexHtml = fs.readFileSync(indexPath, "utf8");
indexHtml = indexHtml
  .replace(/\s*<link rel="manifest"[^>]*>\s*/i, "\n")
  .replace(/(href=["'])\/support\//g, `$1${publicBaseUrl}/support/`)
  .replace(/((?:href|src)=["'])\/(?!\/)/g, "$1./")
  .replace(
    /(\s*<script src="\.\/app\.js[^"]*"><\/script>)/,
    `\n    <script src="./native-runtime.js"></script>\n    <script src="./native-storage.js"></script>$1`
  );
fs.writeFileSync(indexPath, indexHtml, "utf8");

const runtimeScript = `window.TechSpecRuntime = Object.freeze(${JSON.stringify({
  native: true,
  apiBaseUrl: publicBaseUrl,
  publicBaseUrl
}, null, 2)});\n`;
fs.writeFileSync(path.join(outputDirectory, "native-runtime.js"), runtimeScript, "utf8");
// Backs up the app's local data into Capacitor Preferences (see native/native-storage.js).
fs.copyFileSync(path.join(nativeRoot, "native-storage.js"), path.join(outputDirectory, "native-storage.js"));

console.log(`Prepared native web assets in ${outputDirectory}`);
console.log(`Backend: ${publicBaseUrl}`);
