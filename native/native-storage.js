// TechSpec Scanner - native storage backup (iOS app only, not used on the web).
//
// The app keeps history, library, projects and settings in localStorage. Inside the
// iOS app, WKWebView storage can be cleared by the system when the device is low on
// space. This script mirrors the app's own keys into Capacitor Preferences
// (UserDefaults), which iOS does not purge, and restores them on start if the
// WebView storage was emptied.
(function () {
  "use strict";

  var BACKUP_KEY = "techspec-local-backup-v1";
  var KEY_PATTERN = /^(component-scanner-|techspec-)/;
  var SAVE_DELAY_MS = 800;
  var RESTORE_FLAG = "techspec-native-restore-done";

  var capacitor = window.Capacitor;
  if (!capacitor || typeof capacitor.registerPlugin !== "function") return;
  if (typeof capacitor.isNativePlatform === "function" && !capacitor.isNativePlatform()) return;

  var preferences;
  try {
    preferences = capacitor.registerPlugin("Preferences");
  } catch (error) {
    return;
  }

  function ownKeys() {
    var keys = [];
    for (var index = 0; index < localStorage.length; index += 1) {
      var key = localStorage.key(index);
      if (key && KEY_PATTERN.test(key)) keys.push(key);
    }
    return keys;
  }

  var saveTimer = null;
  var restoreChecked = false; // no backup is written before the restore check is done
  var backupPending = false;
  function scheduleBackup() {
    if (!restoreChecked) { backupPending = true; return; }
    if (saveTimer) window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(function () {
      saveTimer = null;
      var snapshot = {};
      ownKeys().forEach(function (key) { snapshot[key] = localStorage.getItem(key); });
      preferences.set({ key: BACKUP_KEY, value: JSON.stringify(snapshot) }).catch(function () {});
    }, SAVE_DELAY_MS);
  }

  // Mirror every change the app makes to its own keys.
  var originalSetItem = Storage.prototype.setItem;
  var originalRemoveItem = Storage.prototype.removeItem;
  var originalClear = Storage.prototype.clear;
  Storage.prototype.setItem = function (key, value) {
    var result = originalSetItem.apply(this, arguments);
    if (this === window.localStorage && KEY_PATTERN.test(String(key))) scheduleBackup();
    return result;
  };
  Storage.prototype.removeItem = function (key) {
    var result = originalRemoveItem.apply(this, arguments);
    if (this === window.localStorage && KEY_PATTERN.test(String(key))) scheduleBackup();
    return result;
  };
  Storage.prototype.clear = function () {
    var result = originalClear.apply(this, arguments);
    if (this === window.localStorage) scheduleBackup();
    return result;
  };

  // Restore keys that are in the backup but missing from WebView storage
  // (e.g. iOS cleared it). Existing values are never overwritten.
  function finishCheck() {
    restoreChecked = true;
    if (backupPending || ownKeys().length) scheduleBackup();
  }

  preferences.get({ key: BACKUP_KEY }).then(function (stored) {
    var snapshot = null;
    try { snapshot = stored && stored.value ? JSON.parse(stored.value) : null; } catch (error) { snapshot = null; }
    var missing = snapshot && typeof snapshot === "object"
      ? Object.keys(snapshot).filter(function (key) {
        return KEY_PATTERN.test(key) && typeof snapshot[key] === "string" && localStorage.getItem(key) === null;
      })
      : [];

    if (!missing.length || sessionStorage.getItem(RESTORE_FLAG)) {
      finishCheck();
      return;
    }
    missing.forEach(function (key) { originalSetItem.call(localStorage, key, snapshot[key]); });
    sessionStorage.setItem(RESTORE_FLAG, "1"); // reload at most once per app start
    window.location.reload();
  }).catch(finishCheck);
})();
