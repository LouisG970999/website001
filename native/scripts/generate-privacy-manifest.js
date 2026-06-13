const fs = require("fs");
const path = require("path");

const nativeRoot = path.join(__dirname, "..");
const declarationPath = path.join(nativeRoot, "privacy-declaration.json");
const outputPath = path.join(nativeRoot, "PrivacyInfo.xcprivacy");
const declaration = JSON.parse(fs.readFileSync(declarationPath, "utf8"));

validateDeclaration(declaration);

const collectedData = declaration.collectedDataTypes
  .map(entry => `    <dict>
      <key>NSPrivacyCollectedDataType</key>
      <string>${escapeXml(entry.type)}</string>
      <key>NSPrivacyCollectedDataTypeLinked</key>
      <${entry.linked ? "true" : "false"}/>
      <key>NSPrivacyCollectedDataTypeTracking</key>
      <${entry.tracking ? "true" : "false"}/>
      <key>NSPrivacyCollectedDataTypePurposes</key>
      <array>
${entry.purposes.map(purpose => `        <string>${escapeXml(purpose)}</string>`).join("\n")}
      </array>
    </dict>`)
  .join("\n");

const accessedApis = declaration.accessedApiTypes
  .map(entry => `    <dict>
      <key>NSPrivacyAccessedAPIType</key>
      <string>${escapeXml(entry.type)}</string>
      <key>NSPrivacyAccessedAPITypeReasons</key>
      <array>
${entry.reasons.map(reason => `        <string>${escapeXml(reason)}</string>`).join("\n")}
      </array>
    </dict>`)
  .join("\n");

const manifest = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>NSPrivacyTracking</key>
  <${declaration.tracking ? "true" : "false"}/>
  <key>NSPrivacyTrackingDomains</key>
  <array>
${declaration.trackingDomains.map(domain => `    <string>${escapeXml(domain)}</string>`).join("\n")}
  </array>
  <key>NSPrivacyCollectedDataTypes</key>
  <array>
${collectedData}
  </array>
  <key>NSPrivacyAccessedAPITypes</key>
  <array>
${accessedApis}
  </array>
</dict>
</plist>
`;

fs.writeFileSync(outputPath, manifest, "utf8");
console.log(`Generated ${outputPath}`);

function validateDeclaration(value) {
  if (value.tracking !== false) {
    throw new Error("TechSpec Scanner currently expects tracking=false.");
  }
  if (!Array.isArray(value.trackingDomains) || value.trackingDomains.length) {
    throw new Error("Tracking domains must remain empty unless tracking is intentionally added.");
  }
  if (!Array.isArray(value.accessedApiTypes) || !Array.isArray(value.collectedDataTypes)) {
    throw new Error("Privacy declaration arrays are missing.");
  }
  for (const entry of value.collectedDataTypes) {
    if (!/^NSPrivacyCollectedDataType[A-Za-z]+$/.test(entry.type || "")) {
      throw new Error(`Invalid collected data type: ${entry.type || "missing"}`);
    }
    if (typeof entry.linked !== "boolean" || typeof entry.tracking !== "boolean") {
      throw new Error(`Privacy flags are missing for ${entry.type}.`);
    }
    if (!Array.isArray(entry.purposes) || !entry.purposes.length) {
      throw new Error(`At least one purpose is required for ${entry.type}.`);
    }
  }
  for (const entry of value.accessedApiTypes) {
    if (!entry.type || !Array.isArray(entry.reasons) || !entry.reasons.length) {
      throw new Error("Every required-reason API entry needs a type and at least one approved reason.");
    }
  }
}

function escapeXml(value) {
  return String(value).replace(/[<>&'"]/g, character => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    "'": "&apos;",
    '"': "&quot;"
  })[character]);
}
