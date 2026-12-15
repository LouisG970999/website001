# TechSpec Scanner Native iOS Handoff

This folder is deliberately separate from the hosted beta. Work here does not change the Render service unless changes to the shared `public/` source are committed and deployed.

## What This Project Does

- Packages the app interface inside the iOS application.
- Sends API requests to the hosted HTTPS backend.
- Uses the backend's narrow Capacitor-origin allowlist for API requests.
- Keeps Gemini keys and server secrets out of the iOS bundle.
- Opens public support, privacy, terms, legal, and feedback pages on the hosted service.
- Disables the PWA service worker inside the native package.

## Windows Preparation

From the repository root:

```powershell
npm run native:prepare
npm run native:audit
```

The generated `native/www/` folder is intentionally ignored by Git because it can always be rebuilt.

## First Mac Setup

Install the current stable Node.js release and Xcode. Then run:

```bash
cd native
npm install
npm run ios:add
```

Add the permission keys from `ios-info.plist.fragment.xml` to `ios/App/App/Info.plist`.

Add `PrivacyInfo.xcprivacy` to the Xcode `App` target and confirm its target membership. Follow `../docs/ios/ios-privacy-manifest-handoff.md`, then review Xcode's generated privacy report before archiving.

Open the project:

```bash
npm run ios:open
```

In Xcode:

1. Select the App target.
2. Choose the correct Apple Developer team.
3. Confirm bundle identifier `com.techspecscanner.app`.
4. Set version `1.0.0` and build `1`.
5. Add the final app icon assets.
6. Run on a physical iPhone.

## Local Data Backup

`native-storage.js` is added to the native build only. It mirrors the app's local data (history, library, projects, settings) into Capacitor Preferences (`@capacitor/preferences`, iOS UserDefaults) and restores it if iOS clears the WebView storage. `npm install` and `npx cap sync ios` install the plugin; no Xcode change is needed. The plugin ships its own privacy manifest for UserDefaults; check it in Xcode's privacy report.

## Updating The Native App

After frontend changes:

```bash
cd native
npm run ios:sync
```

Do not place `GEMINI_API_KEY`, beta admin codes, Render credentials, or webhook secrets anywhere in this folder.

The hosted backend should keep:

```text
NATIVE_ALLOWED_ORIGINS=capacitor://localhost,http://localhost
```

## Before TestFlight

- Replace the beta Render URL with the final production HTTPS domain in `release-metadata.json`.
- Run the root and native audits.
- Test camera capture, photo selection, exports, navigation, legal links, offline handling, and backend wake-up delays.
- Complete the physical-device and accessibility matrix in the release documentation.
- Confirm the Xcode privacy report, `PrivacyInfo.xcprivacy`, App Store Connect answers, and public privacy policy agree.
