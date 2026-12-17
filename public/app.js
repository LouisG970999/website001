const historyKey = "component-scanner-history-v1";
const databaseKey = "component-scanner-known-parts-v1";
const projectKey = "component-scanner-projects-v1";
const selectedProjectKey = "component-scanner-selected-project-v1";
const languageKey = "component-scanner-language-v1";
const themeKey = "component-scanner-theme-v1";
const screenshotModeKey = "component-scanner-screenshot-mode-v1";
const testLogKey = "component-scanner-test-log-v1";
const readinessKey = "component-scanner-readiness-v1";
const installIdKey = "component-scanner-install-id-v1";
const safetyAckKey = "component-scanner-safety-ack-v1";
// Bump when the Terms of Use change materially: users must accept again.
const TERMS_VERSION = "2026-12-15"; // 15.12.: explicit consent to sending data to the named AI services (App Store 5.1.2(i))
const WEBSITE_BASE_URL = "https://techspec-scanner-website.onrender.com";
const TERMS_URLS = { de: `${WEBSITE_BASE_URL}/de/nutzungsbedingungen.html`, en: `${WEBSITE_BASE_URL}/terms.html` };
const betaAccessCodeKey = "techspec-beta-access-code-v1";
const recentErrorKey = "techspec-recent-error-v1";
const appBuildVersion = "20261217-10";
const runtimeConfig = window.TechSpecRuntime && typeof window.TechSpecRuntime === "object"
  ? window.TechSpecRuntime
  : {};
const isNativeRuntime = runtimeConfig.native === true;
const backendBaseUrl = String(runtimeConfig.apiBaseUrl || "").replace(/\/+$/, "");
const publicBaseUrl = String(runtimeConfig.publicBaseUrl || backendBaseUrl).replace(/\/+$/, "");
const maxHistoryItems = 8;
// Saved scans keep only a small preview image (see createStoredThumbnail).
const storedPreviewMaxSide = 480;
const storedPreviewQuality = 0.72;
const oversizedStoredPreviewChars = 150_000;
const storedPreviewMap = new Map();
const maxDatabaseMatches = 4;
const maxTestLogItems = 200;
const minimumUsefulImageSide = 900;
let loadingHelpTimer = null;

function resolveBackendUrl(pathname) {
  return backendBaseUrl ? `${backendBaseUrl}${pathname}` : pathname;
}

function resolvePublicUrl(pathname) {
  return publicBaseUrl ? `${publicBaseUrl}${pathname}` : pathname;
}

const slotOrder = ["overview", "markings", "side", "scale"];
const slotChecklistMap = {
  overview: "overview photo",
  markings: "markings close-up",
  side: "side view",
  scale: "scale or ruler reference"
};

const measurementPresetMap = {
  auto: ["lengthMm", "widthMm", "diameterMm", "materialConfirmed"],
  general: ["lengthMm", "widthMm", "diameterMm", "materialConfirmed"],
  fastener: ["lengthMm", "diameterMm", "threadPitchMm", "materialConfirmed"],
  bearing: ["diameterMm", "boreMm", "widthMm", "materialConfirmed"],
  gear: ["diameterMm", "boreMm", "widthMm", "materialConfirmed"],
  shaft: ["lengthMm", "diameterMm", "materialConfirmed"],
  conveyor: ["lengthMm", "widthMm", "diameterMm", "materialConfirmed"],
  fluid: ["diameterMm", "threadPitchMm", "materialConfirmed"],
  sensor: ["lengthMm", "diameterMm", "materialConfirmed"],
  seal: ["diameterMm", "boreMm", "widthMm", "materialConfirmed"],
  spring: ["lengthMm", "diameterMm", "materialConfirmed"],
  bracket: ["lengthMm", "widthMm", "materialConfirmed"],
  linear: ["lengthMm", "widthMm", "materialConfirmed"],
  cutting: ["lengthMm", "widthMm", "diameterMm", "materialConfirmed"],
  belt: ["lengthMm", "widthMm", "diameterMm", "materialConfirmed"],
  valve: ["diameterMm", "threadPitchMm", "materialConfirmed"],
  motor: ["lengthMm", "widthMm", "diameterMm", "materialConfirmed"],
  electronic: ["lengthMm", "widthMm"],
  profile: ["lengthMm", "widthMm", "materialConfirmed"]
};

const measurementPresetText = {
  auto: "Useful basics: length, width, diameter, and confirmed material.",
  general: "Useful basics: length, width, diameter, and confirmed material.",
  fastener: "For fasteners, measure length, outside diameter, and thread pitch.",
  bearing: "For bearings, measure outside diameter, bore, and width.",
  gear: "For gears or pulleys, measure outside diameter, bore, and width.",
  shaft: "For shafts, measure length, diameter, and material if known.",
  conveyor: "For conveyor parts, measure roller or part diameter, width, and length.",
  fluid: "For fluid parts, measure port diameter, thread pitch, and material.",
  sensor: "For sensors, measure body length, diameter, and housing material.",
  seal: "For seals, measure outside diameter, inside diameter, and width.",
  spring: "For springs, measure free length, outside diameter, and material if known.",
  bracket: "For brackets, measure length, width, thickness if visible, and material.",
  linear: "For linear guides, measure rail length, width, and material if known.",
  cutting: "For cutting tools, capture insert geometry, holder size, markings, and cutting edge detail.",
  belt: "For belt or chain drives, capture tooth/chain profile, pitch clues, width, and pulley or sprocket markings.",
  valve: "For valves and fittings, capture port size, thread, flow arrow, material, and stamped codes.",
  motor: "For motors or gearboxes, capture the nameplate, shaft, mounting face, and connector details.",
  electronic: "For circuit boards, photograph the printed labels (R1, C3 ...) and colour bands up close and note which device the board comes from.",
  profile: "For profiles or extrusions, capture the cross-section, length, hole pattern, and material."
};

const measurementPresetTextDe = {
  auto: "Sinnvolle Basiswerte: Länge, Breite, Durchmesser und bestätigtes Material.",
  general: "Sinnvolle Basiswerte: Länge, Breite, Durchmesser und bestätigtes Material.",
  fastener: "Bei Schrauben: Länge, Außendurchmesser und Gewindesteigung messen.",
  bearing: "Bei Lagern: Außendurchmesser, Bohrung und Breite messen.",
  gear: "Bei Zahnrädern oder Scheiben: Außendurchmesser, Bohrung und Breite messen.",
  shaft: "Bei Wellen: Länge, Durchmesser und Material messen, falls bekannt.",
  conveyor: "Bei Förderteilen: Rollen- oder Teiledurchmesser, Breite und Länge messen.",
  fluid: "Bei Fluidteilen: Anschlussdurchmesser, Gewindesteigung und Material messen.",
  sensor: "Bei Sensoren: Gehäuselänge, Durchmesser und Material messen.",
  seal: "Bei Dichtungen: Außen-, Innendurchmesser und Breite messen.",
  spring: "Bei Federn: freie Länge, Außendurchmesser und Material messen.",
  bracket: "Bei Haltern: Länge, Breite, sichtbare Dicke und Material messen.",
  linear: "Bei Linearführungen: Schienenlänge, Breite und Material messen, falls bekannt.",
  cutting: "Bei Zerspanungswerkzeugen: Plattengeometrie, Haltergröße, Markierungen und Schneidkante erfassen.",
  belt: "Bei Riemen- oder Kettenantrieben: Zahn-/Kettenprofil, Teilungshinweise, Breite und Markierungen erfassen.",
  valve: "Bei Ventilen und Fittings: Anschlussgröße, Gewinde, Flusspfeil, Material und Codes erfassen.",
  motor: "Bei Motoren oder Getrieben: Typenschild, Welle, Montagefläche und Anschlüsse erfassen.",
  electronic: "Bei Platinen: Bestückungsdruck (R1, C3 …) und Farbringe nah fotografieren und notieren, aus welchem Gerät die Platine stammt.",
  profile: "Bei Profilen: Querschnitt, Länge, Lochbild und Material erfassen."
};

const measurementPresetTextFr = {
  auto: "Bases utiles : longueur, largeur, diamètre et matériau confirmé.",
  general: "Bases utiles : longueur, largeur, diamètre et matériau confirmé.",
  fastener: "Pour les fixations, mesurez longueur, diamètre extérieur et pas de filetage.",
  bearing: "Pour les roulements, mesurez diamètre extérieur, alésage et largeur.",
  gear: "Pour engrenages ou poulies, mesurez diamètre extérieur, alésage et largeur.",
  shaft: "Pour les arbres, mesurez longueur, diamètre et matériau si connu.",
  conveyor: "Pour convoyeurs, mesurez diamètre, largeur et longueur du galet ou de la pièce.",
  fluid: "Pour éléments fluides, mesurez diamètre de port, pas de filetage et matériau.",
  sensor: "Pour capteurs, mesurez longueur du boîtier, diamètre et matériau.",
  seal: "Pour joints, mesurez diamètre extérieur, intérieur et largeur.",
  spring: "Pour ressorts, mesurez longueur libre, diamètre extérieur et matériau si connu.",
  bracket: "Pour supports, mesurez longueur, largeur, épaisseur visible et matériau.",
  linear: "Pour guidages linéaires, mesurez longueur du rail, largeur et matériau si connu.",
  cutting: "Pour outils de coupe, capturez géométrie de plaquette, taille du porte-outil, marquages et arête.",
  belt: "Pour transmissions, capturez profil dent/chaîne, pas, largeur et marquages.",
  valve: "Pour vannes et raccords, capturez taille de port, filetage, flèche de flux, matériau et codes.",
  motor: "Pour moteurs ou réducteurs, capturez plaque signalétique, arbre, face de montage et connecteurs.",
  electronic: "Pour les cartes électroniques, photographiez de près les repères (R1, C3 …) et les anneaux de couleur, et notez l’appareil d’origine.",
  profile: "Pour profilés, capturez section, longueur, motif de trous et matériau."
};

const measurementPresetTextEs = {
  auto: "Básicos útiles: longitud, anchura, diámetro y material confirmado.",
  general: "Básicos útiles: longitud, anchura, diámetro y material confirmado.",
  fastener: "Para fijaciones, mide longitud, diámetro exterior y paso de rosca.",
  bearing: "Para rodamientos, mide diámetro exterior, agujero y anchura.",
  gear: "Para engranajes o poleas, mide diámetro exterior, agujero y anchura.",
  shaft: "Para ejes, mide longitud, diámetro y material si se conoce.",
  conveyor: "Para piezas de transportador, mide diámetro, anchura y longitud.",
  fluid: "Para piezas fluídicas, mide diámetro de puerto, paso de rosca y material.",
  sensor: "Para sensores, mide longitud del cuerpo, diámetro y material.",
  seal: "Para sellos, mide diámetro exterior, interior y anchura.",
  spring: "Para resortes, mide longitud libre, diámetro exterior y material si se conoce.",
  bracket: "Para soportes, mide longitud, anchura, espesor visible y material.",
  linear: "Para guías lineales, mide longitud del raíl, anchura y material si se conoce.",
  cutting: "Para herramientas de corte, captura geometría del inserto, tamaño del soporte, marcas y filo.",
  belt: "Para transmisiones, captura perfil de diente/cadena, paso, anchura y marcas.",
  valve: "Para válvulas y racores, captura tamaño de puerto, rosca, flecha de flujo, material y códigos.",
  motor: "Para motores o reductores, captura placa, eje, cara de montaje y conectores.",
  electronic: "En placas electrónicas, fotografía de cerca las referencias (R1, C3 …) y los anillos de color, y anota de qué aparato procede.",
  profile: "Para perfiles, captura sección, longitud, patrón de agujeros y material."
};

const measurementLabelText = {
  en: {
    lengthMm: "Length mm",
    widthMm: "Width mm",
    diameterMm: "Diameter mm",
    boreMm: "Bore mm",
    threadPitchMm: "Thread pitch mm",
    weightG: "Weight g",
    materialConfirmed: "Material confirmed",
    measuredBy: "Measured by"
  },
  de: {
    lengthMm: "Länge mm",
    widthMm: "Breite mm",
    diameterMm: "Durchmesser mm",
    boreMm: "Bohrung mm",
    threadPitchMm: "Gewindesteigung mm",
    weightG: "Gewicht g",
    materialConfirmed: "Material bestätigt",
    measuredBy: "Gemessen von"
  },
  fr: {
    lengthMm: "Longueur mm",
    widthMm: "Largeur mm",
    diameterMm: "Diamètre mm",
    boreMm: "Alésage mm",
    threadPitchMm: "Pas de filetage mm",
    weightG: "Poids g",
    materialConfirmed: "Matériau confirmé",
    measuredBy: "Mesuré par"
  },
  es: {
    lengthMm: "Longitud mm",
    widthMm: "Anchura mm",
    diameterMm: "Diámetro mm",
    boreMm: "Agujero mm",
    threadPitchMm: "Paso de rosca mm",
    weightG: "Peso g",
    materialConfirmed: "Material confirmado",
    measuredBy: "Medido por"
  }
};

const translations = {
  en: {
    factStandardsOne: "1 standard",
    factChecksOne: "1 check",
    scanHeroLine1: "Scan a",
    scanHeroLine2: "part.",
    scanHeroText: "One overview photo is enough. More photos make the result more precise.",
    scanStepsCount: "{count} of 4 photos",
    scanStepsMissing: "overview missing",
    scanStepsReady: "ready to analyze",
    slotRequired: "Required",
    slotOptional: "optional",
    slotDone: "✓ Added",
    resultBack: "Back",
    jumpOverview: "Overview",
    jumpMeasure: "Sizes",
    jumpStandards: "Standards",
    jumpChecks: "Checks",
    jumpSave: "Save",
    factPartNumber: "Part no.",
    factChecks: "{count} checks",
    factStandards: "{count} standards",
    noReportsText: "After your first scan you will find it here and can share it as a PDF.",
    noKnownPartsText: "Confirmed parts land here and are recognized in your next scans.",
    startFirstScan: "Start a scan",
    appName: "TechSpec Scanner",
    appSubtitle: "Identify mechanical parts from an iPhone camera photo.",
    navScan: "Scan",
    navLibrary: "Parts",
    navReports: "History",
    navTesting: "Testing",
    navSettings: "Settings",
    guidedScan: "Guided scan",
    guidedScanHelp: "Add the views that are available. Overview is enough to start.",
    slotOverview: "Overview",
    slotOverviewHelp: "Whole component",
    slotMarkings: "Markings",
    slotMarkingsHelp: "Text, code, logo",
    slotSide: "Side",
    slotSideHelp: "Profile and width",
    slotScale: "With ruler",
    slotScaleHelp: "For real sizes",
    cameraButton: "Take photo",
    pasteHelp: "Tip: copy an image, click a scan slot, then press Ctrl+V to paste it here.",
    aiFocus: "AI focus",
    modeAuto: "Auto detect",
    modeGeneral: "General component",
    modeFastener: "Bolt / screw / nut",
    modeBearing: "Bearing",
    modeGear: "Gear / sprocket / pulley",
    modeShaft: "Shaft / coupling",
    modeConveyor: "Conveyor / roller part",
    modeFluid: "Hydraulic / pneumatic part",
    modeSensor: "Sensor / actuator",
    modeSeal: "Seal / gasket / O-ring",
    modeSpring: "Spring",
    modeBracket: "Bracket / mounting part",
    modeLinear: "Linear guide / rail",
    modeCutting: "Cutting tool / insert",
    modeBelt: "Belt / chain drive",
    modeValve: "Valve / fitting",
    modeMotor: "Motor / gearbox",
    modeElectronic: "Electronics / circuit board",
    modeProfile: "Profile / extrusion",
    project: "Project",
    newProjectName: "New project name",
    add: "Add",
    optionalScanDetails: "More details (optional)",
    measurements: "Measurements",
    photoChecklist: "Photo checklist",
    measureMaterialPlaceholder: "e.g. steel",
    measureMeasuredByPlaceholder: "name",
    contextNotes: "Problem and background",
    contextNotesPlaceholder: "Example: board from an electric fence tester, R10 got hot, device no longer works...",
    questionLabel: "What do you want to know?",
    photoViewerOpen: "View photo large",
    photoViewerClose: "Close",
    photoViewerHint: "Tap the photo to zoom 1:1",
    photoReplace: "Replace",
    photoRemove: "Remove",
    photoRemoveAll: "Remove all photos",
    photosTooMany: "Only {count} photos per scan; extra photos were skipped.",
    questionPlaceholder: "Example: What is broken, and which part with which value do I need to replace?",
    directAnswer: "Answer",
    technicalData: "Technical data",
    conditionTitle: "Condition",
    replacementPart: "Replacement part",
    repairNotes: "Notes",
    basisRead: "read",
    basisDecoded: "decoded",
    basisStandard: "per standard",
    basisEstimated: "estimated",
    analyzeComponent: "Analyze component",
    loadDemoScan: "Load screenshot demo",
    clearDemoScan: "Clear screenshot demo",
    demoScanLoaded: "Screenshot demo loaded.",
    demoScanCleared: "Screenshot demo cleared.",
    betaAccessPrompt: "Enter the beta access code to use AI scans.",
    betaAccessInvalid: "Invalid beta access code.",
    errorCodeLocked: "Too many wrong codes. Please wait about 15 minutes and try again.",
    storageFullWarning: "Device storage is full. Older saved scans were removed so this one could be saved.",
    storageSaveFailed: "This scan could not be saved on this device because storage is full. Delete older scans or library entries.",
    betaAccessRequired: "A beta access code is required before scanning.",
    firstScanGuideTitle: "Best first scan",
    firstScanGuideHelp: "Start with one sharp overview, then add markings and a ruler if they exist.",
    firstScanGuideOne: "Fill the overview slot.",
    firstScanGuideTwo: "Add markings or labels.",
    firstScanGuideThree: "Add a scale for dimensions.",
    knownParts: "Known parts",
    recentScans: "Recent scans",
    clear: "Clear",
    readyFirstScan: "Ready for first scan",
    readyFirstScanHelp: "After analysis, the result appears here with confidence, visible clues, and the next best photo to take.",
    inspectingImage: "Inspecting image...",
    loadingColdStartHelp: "Still working. The hosted beta can need a little longer after being inactive.",
    confidence: "confidence",
    confidenceExplanation: "Confidence explanation",
    confidenceHigh: "Strong identification. Still verify dimensions, markings, and fit before use.",
    confidenceMedium: "Useful identification, but one or more important clues should be checked.",
    confidenceLow: "Treat this as a starting point only. More photos or measurements are needed.",
    confidenceReasonGemini: "Analyzed with AI from your submitted scan.",
    confidenceNotComponent: "No technical component was recognized in this photo. Take a close photo of a single part.",
    confidenceReasonDemo: "Demo result, not a live AI analysis.",
    confidenceReasonFeatures: "Visible features were found.",
    confidenceReasonWarnings: "Uncertainty warnings are present.",
    confidenceReasonMissingEvidence: "Some evidence is missing.",
    confidenceReasonMeasurements: "Manual measurements are attached.",
    noGuarantee: "AI assessment based on your photos, without guarantee. Briefly double-check before installing.",
    copyResult: "Copy",
    shareResult: "Share",
    exportPdf: "PDF report",
    resultFeedback: "Send scan feedback",
    resultFeedbackTitle: "Help improve this result",
    resultFeedbackHelp: "Tell us if the identification was correct, confusing, or missing an important clue.",
    downloadJson: "Download JSON",
    editResult: "Edit result",
    saveEdits: "Save edits",
    saveKnownPart: "Save known part",
    reviewSave: "Review & save",
    reviewSaveHelp: "Verify, correct, add notes, and save to the library.",
    moreActions: "More actions",
    moreActionsHelp: "Developer and structured export options.",
    verification: "Verification",
    unverified: "Unverified",
    needsMeasurement: "Needs measurement",
    verified: "Verified",
    verificationChecklist: "Verification checklist",
    verificationChecklistHelp: "Confirm the evidence before saving the part as known.",
    verifyMarkings: "Markings checked",
    verifyDimensions: "Dimensions checked",
    verifyMaterial: "Material checked",
    verifyPartNumber: "Part number checked",
    correctResult: "Correct result",
    correctName: "Correct name",
    correctCategory: "Correct category",
    correctPartNumber: "Confirmed part number",
    correctMaterial: "Confirmed material",
    correctNamePlaceholder: "e.g. Indexable milling cutter",
    correctCategoryPlaceholder: "e.g. Cutting tool",
    correctPartNumberPlaceholder: "e.g. manufacturer code",
    correctMaterialPlaceholder: "e.g. carbide / steel",
    applyCorrection: "Apply correction",
    correctionApplied: "Correction applied.",
    evaluationTitle: "Scan evaluation",
    evaluationHelp: "Use real-world checks to track where the scanner performs well or needs tuning.",
    evaluationVerdict: "Result quality",
    evaluationNotEvaluated: "Not evaluated",
    evaluationCorrect: "Correct",
    evaluationPartly: "Partly correct",
    evaluationWrong: "Wrong",
    evaluationCorrectName: "True component name",
    evaluationCorrectNamePlaceholder: "e.g. M8 hex bolt",
    evaluationReasons: "Reason tags",
    reasonBadLighting: "Bad lighting",
    reasonBlurry: "Blurry photo",
    reasonMarkings: "Unreadable markings",
    reasonScale: "Missing scale",
    reasonAngle: "Wrong angle",
    reasonSimilarPart: "Similar part confused",
    evaluationNotes: "Evaluation notes",
    evaluationNotesPlaceholder: "What was right, wrong, or unclear?",
    saveEvaluation: "Save evaluation",
    evaluationSaved: "Evaluation saved.",
    chooseEvaluation: "Choose an evaluation first.",
    technicianNotes: "Technician notes",
    technicianNotesPlaceholder: "Add manual notes, measurements, confirmed part number, or correction...",
    possibleMatches: "Possible database matches",
    possibleMatchesHelp: "Based on saved known parts in this browser.",
    likelyFunction: "Likely function",
    material: "Material",
    partNumber: "Part number",
    markings: "Markings",
    detectedFamily: "Detected family",
    componentFamily: "Component family",
    nextPhoto: "Next photo",
    evidenceSummary: "In short",
    visibleFeatures: "Visible features",
    measurementClues: "Measurement clues",
    likelyStandards: "Likely standards",
    alternatives: "Alternatives",
    recommendedChecks: "Recommended checks",
    uncertainty: "Uncertainty",
    missingEvidence: "Missing evidence",
    libraryTitle: "My parts",
    libraryHelp: "Verified parts you saved.",
    exportLibrary: "Export library",
    importLibrary: "Import library",
    reportsTitle: "History",
    reportsHelp: "Your recent scans, ready as PDF.",
    clearHistory: "Clear history",
    testingTitle: "Testing",
    testingHelp: "Track scan accuracy from real components and export the test log for later improvement work.",
    exportTestLog: "Export test log",
    exportTestCsv: "Export CSV",
    clearTestLog: "Clear test log",
    testTotal: "Tests",
    testCorrect: "Correct",
    testPartly: "Partly correct",
    testWrong: "Wrong",
    testAccuracy: "Strict accuracy",
    noTestLog: "No evaluated scans yet. Run a scan, mark it correct, partly correct, or wrong, then save the evaluation.",
    reportsEvaluationSummary: "{total} evaluated scans: {correct} correct, {partly} partly correct, {wrong} wrong.",
    predicted: "Predicted",
    trueName: "True",
    open: "Open",
    load: "Load",
    edit: "Edit",
    use: "Use",
    delete: "Delete",
    itemDeleted: "Item deleted.",
    confirmDeleteItem: "Delete \"{name}\" from this device?",
    cannotDeleteDefaultProject: "The General project cannot be deleted.",
    reportPreviewTitle: "Report preview",
    reportPreviewHelp: "Review the report, then print or save it as a PDF.",
    backToApp: "Back to app",
    done: "Done",
    reportPreviewTip: "Print opens a system dialog. When it closes, the app returns to the scan page.",
    printSavePdf: "Print / Save PDF",
    returnedFromPrint: "Returned to the app after the print dialog closed.",
    settingsTitle: "Settings",
    settingsHelp: "Language, projects, data, and help.",
    backend: "Backend",
    checkBackend: "Check backend",
    settingsGroupUsage: "Usage & connection",
    settingsGroupUsageHelp: "Daily scan allowance and backend status.",
    settingsGroupData: "Data",
    settingsGroupDataHelp: "Backup and local data on this device.",
    settingsGroupSupport: "Help & legal",
    settingsGroupSupportHelp: "Help, privacy, installation, and AI safety information.",
    settingsGroupDeveloper: "Developer & release",
    settingsGroupDeveloperHelp: "Publishing preparation tools hidden from production users.",
    settingsGroupProjects: "Projects",
    settingsGroupProjectsHelp: "Organize scans by machine, assembly, or test setup.",
    usageTitle: "Usage limits",
    freeScansToday: "Free scans remaining today",
    freeScansNotChecked: "Check backend to see today's remaining scans.",
    freeScansRemaining: "{remaining} of {limit}",
    freeScansUnlimited: "Available",
    usageNotChecked: "Not checked yet.",
    usageDaily: "Daily",
    usageMonthly: "Monthly",
    usageServerDaily: "Server daily",
    usageServerMonthly: "Server monthly",
    usageDeviceDaily: "Device daily",
    usageDeviceMonthly: "Device monthly",
    installIdLabel: "Install ID",
    usageOk: "Usage is within the configured limits.",
    usageWarning: "Usage is close to the configured limit.",
    usageBlocked: "Usage limit reached. Scans are blocked until the limit resets or the server limit is raised.",
    usageLastScan: "Last scan: {value}",
    localData: "Local data",
    dataManagementTitle: "Data management",
    dataManagementHelp: "Export or restore a full local backup. Page-specific delete actions stay on their own pages.",
    exportBackup: "Save backup",
    importBackup: "Load backup",
    backupExported: "Backup exported.",
    backupImported: "Backup imported.",
    backupImportFailed: "Could not import that backup file.",
    clearReadiness: "Clear readiness checklist",
    clearPreferences: "Reset settings",
    clearAllLocalData: "Delete all data on this device",
    dataCleared: "Local data updated.",
    confirmClearAllLocalData: "Clear all local app data on this device? This cannot be undone unless you exported a backup.",
    confirmClearHistory: "Clear all scan history on this device?",
    confirmClearKnownParts: "Clear all known parts saved on this device?",
    confirmClearTestLog: "Clear the complete test log on this device?",
    confirmClearReadiness: "Clear the release readiness checklist?",
    confirmResetPreferences: "Reset language, theme, and local preferences?",
    languageTitle: "Language",
    languageHelp: "Choose the interface and AI result language.",
    themeTitle: "Appearance",
    themeHelp: "Choose a calmer light view or a darker workshop-style view.",
    themeLight: "Light",
    themeDark: "Dark",
    themeWorkshop: "High contrast",
    screenshotModeTitle: "Screenshot mode",
    screenshotModeHelp: "Hide local testing details for App Store screenshots.",
    screenshotModeToggle: "Hide local diagnostics",
    installTitle: "Install",
    installHelp: "On iPhone, open this page in Safari, tap Share, then Add to Home Screen.",
    supportTitle: "Support & privacy",
    supportHelp: "Open support and privacy information inside the app.",
    supportPage: "Help & contact",
    privacyPolicy: "Privacy policy",
    termsOfUse: "Terms of use",
    legalNotice: "Legal notice",
    safetyEyebrow: "Before scanning",
    safetyTitle: "AI and privacy acknowledgement",
    safetyIntro: "TechSpec Scanner is an AI-assisted tool. Review these points before using it with real components.",
    safetyAi: "AI results can be incomplete or incorrect and must be verified with measurements, markings, manufacturer documentation, and engineering judgment.",
    safetyPrivacy: "Photos and scan details are only sent when you start a scan. They go through our server to an external AI service for analysis: Google Gemini, and only if Gemini is unavailable, OpenAI, Anthropic (Claude) or OpenRouter.",
    safetyNoSoleUse: "Do not use the result as the sole basis for safety-critical, purchasing, repair, or design decisions.",
    safetySecrets: "Do not submit API keys, passwords, private documents, or unrelated personal data.",
    safetyAgree: "I agree that my photos and scan details are sent to these AI services for analysis. I accept the Terms of Use and understand that AI results are non-binding suggestions that I will verify myself before any use.",
    safetyTermsLink: "Read the Terms of Use",
    safetyAccept: "Acknowledge",
    safetySettingsTitle: "AI notice",
    safetyAckMissing: "Not acknowledged on this device yet.",
    safetyAckDone: "Acknowledged on {date}.",
    reviewSafety: "Review notice",
    resetAcknowledgement: "Reset AI notice",
    safetyReset: "Safety acknowledgement reset on this device.",
    supportAppHelp: "Help and contact information for TechSpec Scanner.",
    backToSettings: "Back to settings",
    supportContact: "Contact",
    supportContactHelp: "For help, feedback, or privacy questions, use the support contact configured for the public support page.",
    supportPrivacyHelp: "How photos, notes, feedback, and local app data are handled.",
    privacyChoices: "Data choices",
    privacyChoicesHelp: "Delete local records, export data, and request help with stored feedback.",
    termsHelp: "Usage rules, AI disclaimer, and user responsibilities.",
    legalHelp: "Publisher, licensing, Creative Commons documentation, and third-party notices.",
    betaFeedback: "Beta feedback",
    betaFeedbackHelp: "Send structured feedback about wrong results, bugs, confusing screens, or feature wishes.",
    betaGuide: "Beta guide",
    betaGuideHelp: "A short checklist for testers so feedback is focused and useful.",
    openPublicSupport: "Open public support page",
    supportIncludeTitle: "When contacting support",
    supportIncludeVersion: "Include your app version.",
    supportIncludeDevice: "Include your device model.",
    supportIncludeIssue: "Describe whether the issue happened during scanning, analysis, report export, or installation.",
    supportIncludeSecret: "Do not send private API keys, passwords, or unrelated personal documents.",
    aiDisclaimerTitle: "AI result disclaimer",
    aiDisclaimerText: "AI results can be incomplete or incorrect. Verify with physical measurements, markings, manufacturer documentation, and engineering judgment before use.",
    privacyAppHelp: "Summary of the current privacy behavior for the local-first scanner.",
    privacyDataTitle: "Data processed",
    privacyDataPhotos: "Component photos you choose to submit for analysis.",
    privacyDataNotes: "Notes, measurements, projects, corrections, and evaluation labels you enter.",
    privacyDataUsage: "Anonymous install ID, usage counters, and server-side scan limits.",
    privacyDataLocal: "Local app settings, scan history, known parts, and testing entries stored in this browser.",
    privacyAiTitle: "AI processing",
    privacyAiText: "When AI analysis is enabled, submitted component images and scan context are sent through the backend to an AI provider for processing: normally Google Gemini, or a fallback provider (OpenAI, Anthropic Claude or OpenRouter) if Gemini is unavailable.",
    privacyLocalTitle: "Local-first storage",
    privacyLocalText: "Scan history, known parts, projects, test logs, language, and theme remain in local browser storage unless you export or delete them.",
    privacyFullTitle: "Full public policy",
    privacyFullText: "The public privacy page is still available for publishing and App Store review.",
    openPublicPrivacy: "Open public privacy page",
    appStoreTitle: "App Store readiness",
    appStoreHelp: "Items to prepare before a real release.",
    readinessProgress: "{done} / {total} ready",
    readinessProgressHelp: "Release preparation progress",
    readyPrivacy: "Privacy policy and data handling text",
    readySupport: "Support URL and contact email",
    readyScreenshots: "App Store screenshots",
    readyCosts: "Usage limits and billing alerts",
    readyReview: "AI disclaimer and manual verification wording",
    publishingPackTitle: "Publishing pack",
    publishingPackHelp: "Generate review notes, privacy summary, store listing copy, and a release checklist from the current app state.",
    releaseBlockersChecking: "Checking release blockers...",
    releaseBlockersReady: "No obvious release blockers detected.",
    releaseBlockersFound: "{count} release blocker(s) need attention.",
    releaseBlockerReadiness: "Readiness checklist is not complete.",
    releaseBlockerBackend: "Production backend status has not been verified.",
    releaseBlockerAppMode: "APP_MODE is still development. Production release should hide developer tools.",
    releaseBlockerPublicBaseUrl: "Production PUBLIC_BASE_URL is not set to a final HTTPS URL.",
    releaseBlockerLocalUrl: "Current access URL is local or non-HTTPS. Public release needs HTTPS production URLs.",
    releaseBlockerSupportEmail: "Support email still uses a placeholder.",
    releaseBlockerSupportWebsite: "Support website still points to a local path.",
    releaseBlockerPrivacyUrl: "Privacy policy URL still points to a local path.",
    releaseBlockerTermsUrl: "Terms of Use URL still points to a local path.",
    releaseBlockerPrivacyDraft: "Privacy policy is still marked as draft.",
    releaseBlockerSupportPages: "Support or privacy page is missing.",
    preflightTitle: "Backend preflight",
    preflightHelp: "Server-side release checks from /api/preflight.",
    preflightUnknown: "Run backend check to load preflight results.",
    preflightPassed: "Passed",
    preflightWarning: "Warning",
    preflightCritical: "Critical",
    preflightCheckAppMode: "Production app mode",
    preflightCheckGeminiKey: "Gemini API key",
    preflightCheckPublicBaseUrl: "Production HTTPS URL",
    preflightCheckRequestHttps: "Current HTTPS request",
    preflightCheckSupportEmail: "Support email",
    preflightCheckSupportWebsite: "Support website",
    preflightCheckBetaGuideUrl: "Beta guide URL",
    preflightCheckPrivacyUrl: "Privacy policy URL",
    preflightCheckTermsUrl: "Terms of Use URL",
    preflightCheckLegalUrl: "Legal notice URL",
    preflightCheckFeedbackUrl: "Feedback URL",
    preflightCheckPrivacyPublicationDate: "Privacy publication date",
    preflightCheckSupportPages: "Support pages",
    preflightCheckBetaAccess: "Beta access",
    preflightCheckFeedbackAdmin: "Feedback admin access",
    preflightCheckFeedbackAutomation: "Feedback automation",
    preflightCheckLimits: "Usage and rate limits",
    reviewNotesTitle: "Review notes",
    reviewNotesHelp: "Short App Store reviewer context.",
    privacySummaryTitle: "Privacy summary",
    privacySummaryHelp: "Data handling points to align with privacy labels.",
    releaseChecklistTitle: "Release checklist",
    releaseChecklistHelp: "Exportable launch tasks for final submission.",
    storeListingTitle: "Store listing",
    storeListingHelp: "Draft App Store text for the product page.",
    productionEnvTitle: "Production env",
    productionEnvHelp: "Safe backend variable template without secrets.",
    supportConfigTitle: "Support config",
    supportConfigHelp: "Template for public support, privacy, and terms URLs.",
    copyReviewNotes: "Copy review notes",
    copyPrivacySummary: "Copy privacy summary",
    copyStoreListing: "Copy store listing",
    copyProductionEnv: "Copy env template",
    copySupportConfig: "Copy support config",
    downloadReleaseChecklist: "Download release checklist",
    reviewNotesCopied: "Review notes copied.",
    privacySummaryCopied: "Privacy summary copied.",
    storeListingCopied: "Store listing copied.",
    productionEnvCopied: "Production environment template copied.",
    supportConfigCopied: "Support config template copied.",
    releaseChecklistDownloaded: "Release checklist downloaded.",
    projectsTitle: "Projects",
    projectsHelp: "Group scans by machine, assembly, or test setup.",
    projectName: "Project name",
    addProject: "Add project",
    qualityNeedsPhoto: "Needs photo",
    qualityNeedsPhotoText: "Add an overview photo to start the scan.",
    qualityReady: "Ready",
    qualityReadyText: "The scan can run now. More evidence will improve the result.",
    qualityNeedsSharper: "Needs sharper photo",
    qualityNeedsSharperText: "At least one photo is below {size}px on its longest side. Retake it closer or use the original photo for better AI results.",
    qualityStrong: "Strong scan",
    qualityStrongText: "Good evidence captured. One more detail view may help.",
    qualityExcellent: "Excellent scan",
    qualityExcellentText: "This has the key evidence the AI needs.",
    qualitySharpness: "Sharp photo",
    captureGuideTitle: "Tips for good photos",
    captureGuideLight: "Use bright, even light.",
    captureGuideBackground: "Place the part on a plain background.",
    captureGuideMarkings: "Take a sharp close-up of markings.",
    captureGuideScale: "Add a ruler or known reference when size matters.",
    noImagePaste: "Clipboard does not contain an image.",
    pastedImage: "Image pasted into {slot}.",
    imageOptimized: "Optimized: {width}x{height}, {size}",
    pasteFailed: "Could not paste that image.",
    chooseImage: "Please choose an image file.",
    imageReadFailed: "Could not read the selected image.",
    imageLoadFailed: "Could not load the selected image.",
    errorHeicBrowser: "This browser cannot open iPhone HEIC photos. Open the app on the iPhone, or save the photo as JPEG first (iPhone: Settings > Camera > Formats > Most Compatible).",
    analysisFailed: "Analysis failed.",
    errorServerOffline: "The server is not reachable. Check your internet connection. If the app was unused for a while, the server may be waking up: wait about 30 seconds and try again.",
    errorRequestTooLarge: "The photo upload is too large. Use fewer photos or retake smaller images.",
    errorImageTooLarge: "One image is too large. Retake it at a lower resolution or use fewer images.",
    errorUnsupportedImage: "This image format is not supported for analysis. Use JPEG, PNG, WebP, HEIC, or HEIF.",
    errorMissingImage: "No image was received by the server. Add or retake a photo and try again.",
    errorRateLimited: "Too many scan requests in a short time. Wait a moment and try again.",
    errorUsageLimit: "The scan limit has been reached. You can see your remaining scans in Settings.",
    errorGeminiAuth: "The analysis service is not available right now. Please try again later.",
    errorGeminiQuota: "The analysis service is busy right now. Please try again in a few minutes.",
    errorGeminiNetwork: "The analysis service could not be reached. Please try again shortly.",
    errorGeminiServer: "The analysis service had a temporary problem. Please try again shortly.",
    errorGeminiResponse: "The analysis result was incomplete. Retake the photo or try again.",
    errorInvalidRequest: "The scan request was invalid. Refresh the app and try again.",
    copied: "Result copied.",
    copyBlocked: "Could not copy the result. Your browser may block clipboard access.",
    shareUnavailable: "Sharing is not available here. Result copied instead.",
    shareFailed: "Could not open sharing. Result copied instead.",
    pdfBlocked: "The browser blocked the PDF report window. Allow pop-ups for this page and try again.",
    editsSaved: "Edits saved in this result.",
    knownPartSaved: "Known part saved locally.",
    libraryImported: "Library imported.",
    libraryImportFailed: "Could not import that library file.",
    backendChecking: "Checking...",
    backendOnline: "Online. Mode: {appMode}. Gemini key: {keyStatus}. Fast model: {model}. Strong model: {strongModel}. Server: {serverVersion}.",
    backendMissing: "missing",
    backendConfigured: "configured",
    backendUnhealthy: "Backend responded, but did not report healthy status.",
    backendOffline: "Backend is not reachable.",
    diagnosticsTitle: "App diagnostics",
    diagnosticsHelp: "Useful details for support and iPhone testing.",
    diagnosticsVersion: "Version",
    diagnosticsInstallMode: "Install mode",
    diagnosticsServiceWorker: "Offline cache",
    diagnosticsNetwork: "Network",
    diagnosticsOverall: "Overall status",
    diagnosticsLastError: "Latest problem",
    diagnosticsPhoneUrl: "iPhone URL",
    diagnosticsInstalled: "Home Screen / standalone",
    diagnosticsBrowser: "Browser tab",
    diagnosticsSwReady: "Ready",
    diagnosticsSwInstalling: "Installing",
    diagnosticsSwUnsupported: "Not supported",
    diagnosticsOnline: "Online",
    diagnosticsOffline: "Offline",
    diagnosticsHealthy: "Ready",
    diagnosticsAttention: "Needs attention",
    diagnosticsNoError: "No recent problems",
    diagnosticsNeverChecked: "Run checks to confirm",
    runDiagnostics: "Run checks",
    diagnosticsRunning: "Checking app and server...",
    diagnosticsComplete: "Diagnostics complete.",
    reportProblem: "Report a problem",
    copyDiagnostics: "Copy diagnostics",
    copyPhoneUrl: "Copy iPhone URL",
    downloadSupportBundle: "Download support bundle",
    diagnosticsCopied: "Diagnostics copied.",
    phoneUrlCopied: "iPhone URL copied.",
    supportBundleDownloaded: "Support bundle downloaded.",
    phoneUrlUnavailable: "Check backend first",
    storageStatus: "{projects} projects, {scans} recent scans, {parts} known parts, {tests} test entries stored locally in this browser.",
    noReports: "No scans yet",
    noKnownParts: "No parts saved yet",
    noDetails: "No details returned.",
    unknownComponent: "Unknown component",
    uncategorized: "Uncategorized",
    unknown: "Unknown",
    notVisible: "Not visible",
    notEnoughEvidence: "Not enough visual evidence.",
    noReadableMarkings: "No readable markings reported.",
    noEvidenceSummary: "No evidence summary returned.",
    sharperPhoto: "Take a sharper close-up from another angle.",
    reportGenerated: "Generated by TechSpec Scanner. AI results should be verified with physical measurements, markings, and engineering documentation before use.",
    reportSafetyTitle: "AI-assisted result - verification required",
    reportSafetyText: "Do not use this result as the sole basis for safety-critical, purchasing, repair, or design decisions.",
    reportChecksCompleted: "{done} of {total} verification checks completed",
    reportTitle: "Component report",
    reportPhotos: "Photo",
    reportKeyFacts: "Key facts",
    reportAnalysis: "Analysis details",
    reportCautionTitle: "Uncertainty and missing evidence",
    reportScanId: "Scan ID",
    reportSource: "Source",
    reportLevelHigh: "High",
    reportLevelMedium: "Medium",
    reportLevelLow: "Low",
    settingsGroupGeneral: "General",
    settingsGroupGeneralHelp: "Language, appearance, and today's free scans.",
    settingsGroupTechnical: "Technical details",
    settingsGroupTechnicalHelp: "Connection, diagnostics, and usage limits for support.",
    projectStats: "{scans} scans · {parts} known parts",
    projectCreated: "Created {date}",
    projectGeneral: "General",
    noPartNumber: "No part number"
  },
  de: {
    factStandardsOne: "1 Norm",
    factChecksOne: "1 Prüfung",
    scanHeroLine1: "Bauteil",
    scanHeroLine2: "scannen.",
    scanHeroText: "Ein Übersichtsfoto reicht. Mehr Fotos machen das Ergebnis genauer.",
    scanStepsCount: "{count} von 4 Fotos",
    scanStepsMissing: "Übersicht fehlt",
    scanStepsReady: "bereit zum Analysieren",
    slotRequired: "Pflicht",
    slotOptional: "optional",
    slotDone: "✓ Foto da",
    resultBack: "Zurück",
    jumpOverview: "Überblick",
    jumpMeasure: "Maße",
    jumpStandards: "Normen",
    jumpChecks: "Prüfen",
    jumpSave: "Speichern",
    factPartNumber: "Teilenr.",
    factChecks: "{count} Prüfungen",
    factStandards: "{count} Normen",
    noReportsText: "Nach deinem ersten Scan findest du ihn hier und kannst ihn als PDF teilen.",
    noKnownPartsText: "Bestätigte Teile landen hier und werden bei den nächsten Scans wiedererkannt.",
    startFirstScan: "Scan starten",
    appName: "TechSpec Scanner",
    appSubtitle: "Mechanische Bauteile anhand eines iPhone-Kamerafotos identifizieren.",
    navScan: "Scan",
    navLibrary: "Teile",
    navReports: "Verlauf",
    navTesting: "Tests",
    navSettings: "Einstellungen",
    guidedScan: "Geführter Scan",
    guidedScanHelp: "Füge die verfügbaren Ansichten hinzu. Eine Übersicht reicht zum Starten.",
    slotOverview: "Übersicht",
    slotOverviewHelp: "Ganzes Bauteil",
    slotMarkings: "Beschriftung",
    slotMarkingsHelp: "Text, Code, Logo",
    slotSide: "Seite",
    slotSideHelp: "Profil und Breite",
    slotScale: "Mit Lineal",
    slotScaleHelp: "Für echte Maße",
    cameraButton: "Foto aufnehmen",
    pasteHelp: "Tipp: Bild kopieren, Scan-Feld anklicken und mit Strg+V einfügen.",
    aiFocus: "KI-Fokus",
    modeAuto: "Automatisch erkennen",
    modeGeneral: "Allgemeines Bauteil",
    modeFastener: "Schraube / Mutter / Gewinde",
    modeBearing: "Lager",
    modeGear: "Zahnrad / Kettenrad / Riemenscheibe",
    modeShaft: "Welle / Kupplung",
    modeConveyor: "Fördertechnik / Rolle",
    modeFluid: "Hydraulik / Pneumatik",
    modeSensor: "Sensor / Aktor",
    modeSeal: "Dichtung / O-Ring",
    modeSpring: "Feder",
    modeBracket: "Halter / Befestigungsteil",
    modeLinear: "Linearführung / Schiene",
    modeCutting: "Zerspanungswerkzeug / Wendeplatte",
    modeBelt: "Riemen- / Kettenantrieb",
    modeValve: "Ventil / Fitting",
    modeMotor: "Motor / Getriebe",
    modeElectronic: "Elektronik / Platine",
    modeProfile: "Profil / Strangpressprofil",
    project: "Projekt",
    newProjectName: "Neuer Projektname",
    add: "Hinzufügen",
    optionalScanDetails: "Mehr Angaben (optional)",
    measurements: "Messwerte",
    photoChecklist: "Foto-Checkliste",
    measureMaterialPlaceholder: "z. B. Stahl",
    measureMeasuredByPlaceholder: "Name",
    contextNotes: "Problem und Hintergrund",
    contextNotesPlaceholder: "Beispiel: Platine aus einem Weidezauntester, R10 wurde heiß, Gerät geht nicht mehr...",
    questionLabel: "Was willst du wissen?",
    photoViewerOpen: "Foto groß ansehen",
    photoViewerClose: "Schließen",
    photoViewerHint: "Foto antippen für 1:1-Zoom",
    photoReplace: "Ersetzen",
    photoRemove: "Entfernen",
    photoRemoveAll: "Alle Fotos entfernen",
    photosTooMany: "Pro Scan gehen {count} Fotos, weitere wurden übersprungen.",
    questionPlaceholder: "Beispiel: Was ist kaputt und welches Teil mit welchem Wert muss ich tauschen?",
    directAnswer: "Antwort",
    technicalData: "Technische Daten",
    conditionTitle: "Zustand",
    replacementPart: "Ersatzteil",
    repairNotes: "Hinweise",
    basisRead: "abgelesen",
    basisDecoded: "dekodiert",
    basisStandard: "laut Norm",
    basisEstimated: "geschätzt",
    analyzeComponent: "Bauteil analysieren",
    loadDemoScan: "Screenshot-Demo laden",
    clearDemoScan: "Screenshot-Demo leeren",
    demoScanLoaded: "Screenshot-Demo geladen.",
    demoScanCleared: "Screenshot-Demo geleert.",
    betaAccessPrompt: "Beta-Zugangscode eingeben, um KI-Scans zu nutzen.",
    betaAccessInvalid: "Ungültiger Beta-Zugangscode.",
    errorCodeLocked: "Zu viele falsche Codes. Bitte etwa 15 Minuten warten und erneut versuchen.",
    storageFullWarning: "Der Gerätespeicher ist voll. Ältere gespeicherte Scans wurden entfernt, damit dieser gespeichert werden konnte.",
    storageSaveFailed: "Dieser Scan konnte auf dem Gerät nicht gespeichert werden, weil der Speicher voll ist. Lösche ältere Scans oder Bibliothekseinträge.",
    betaAccessRequired: "Vor dem Scannen ist ein Beta-Zugangscode erforderlich.",
    firstScanGuideTitle: "Bester erster Scan",
    firstScanGuideHelp: "Starte mit einer scharfen Übersicht, danach Markierungen und Lineal ergänzen, falls vorhanden.",
    firstScanGuideOne: "Übersichtsfeld fuellen.",
    firstScanGuideTwo: "Markierungen oder Labels ergänzen.",
    firstScanGuideThree: "Maßstab für Abmessungen ergänzen.",
    knownParts: "Bekannte Teile",
    recentScans: "Letzte Scans",
    clear: "Leeren",
    readyFirstScan: "Bereit für den ersten Scan",
    readyFirstScanHelp: "Nach der Analyse erscheint hier das Ergebnis mit Sicherheit, sichtbaren Hinweisen und dem nächsten Foto.",
    inspectingImage: "Bild wird geprüft...",
    loadingColdStartHelp: "Läuft noch. Die gehostete Beta kann nach Inaktivität etwas länger brauchen.",
    confidence: "Sicherheit",
    confidenceExplanation: "Sicherheit erklärt",
    confidenceHigh: "Starke Erkennung. Maße, Markierungen und Passung trotzdem vor Verwendung prüfen.",
    confidenceMedium: "Nützliche Erkennung, aber ein oder mehrere wichtige Hinweise sollten geprüft werden.",
    confidenceLow: "Nur als Ausgangspunkt verwenden. Mehr Fotos oder Messwerte sind nötig.",
    confidenceReasonGemini: "Mit KI anhand deines Scans analysiert.",
    confidenceNotComponent: "Auf diesem Foto wurde kein technisches Bauteil erkannt. Fotografiere ein einzelnes Bauteil aus der Nähe.",
    confidenceReasonDemo: "Demo-Ergebnis, keine Live-KI-Analyse.",
    confidenceReasonFeatures: "Sichtbare Merkmale wurden gefunden.",
    confidenceReasonWarnings: "Unsicherheitswarnungen sind vorhanden.",
    confidenceReasonMissingEvidence: "Einige Hinweise fehlen.",
    confidenceReasonMeasurements: "Manuelle Messwerte sind angehängt.",
    noGuarantee: "KI-Einschätzung anhand deiner Fotos, ohne Garantie. Vor dem Einbau kurz gegenprüfen.",
    copyResult: "Kopieren",
    shareResult: "Teilen",
    exportPdf: "PDF-Bericht",
    resultFeedback: "Scan-Feedback senden",
    resultFeedbackTitle: "Hilf, dieses Ergebnis zu verbessern",
    resultFeedbackHelp: "Sag uns, ob die Identifikation korrekt, verwirrend oder ohne wichtigen Hinweis war.",
    downloadJson: "JSON herunterladen",
    editResult: "Ergebnis bearbeiten",
    saveEdits: "Änderungen speichern",
    saveKnownPart: "Bekanntes Teil speichern",
    reviewSave: "Prüfen & speichern",
    reviewSaveHelp: "Verifizieren, korrigieren, Notizen ergänzen und in der Bibliothek speichern.",
    moreActions: "Weitere Aktionen",
    moreActionsHelp: "Entwickler- und strukturierte Exportoptionen.",
    verification: "Prüfung",
    unverified: "Ungeprüft",
    needsMeasurement: "Messung nötig",
    verified: "Geprüft",
    verificationChecklist: "Prüf-Checkliste",
    verificationChecklistHelp: "Bestätige die Hinweise, bevor du das Teil als bekannt speicherst.",
    verifyMarkings: "Markierungen geprüft",
    verifyDimensions: "Maße geprüft",
    verifyMaterial: "Material geprüft",
    verifyPartNumber: "Teilenummer geprüft",
    correctResult: "Ergebnis korrigieren",
    correctName: "Korrekter Name",
    correctCategory: "Korrekte Kategorie",
    correctPartNumber: "Bestätigte Teilenummer",
    correctMaterial: "Bestätigtes Material",
    correctNamePlaceholder: "z. B. Fräswerkzeug mit Wendeschneidplatten",
    correctCategoryPlaceholder: "z. B. Zerspanungswerkzeug",
    correctPartNumberPlaceholder: "z. B. Herstellercode",
    correctMaterialPlaceholder: "z. B. Hartmetall / Stahl",
    applyCorrection: "Korrektur anwenden",
    correctionApplied: "Korrektur angewendet.",
    evaluationTitle: "Scan-Bewertung",
    evaluationHelp: "Nutze echte Prüfungen, um zu sehen, wo der Scanner gut ist oder nachjustiert werden muss.",
    evaluationVerdict: "Ergebnisqualität",
    evaluationNotEvaluated: "Nicht bewertet",
    evaluationCorrect: "Richtig",
    evaluationPartly: "Teilweise richtig",
    evaluationWrong: "Falsch",
    evaluationCorrectName: "Tatsächlicher Bauteilname",
    evaluationCorrectNamePlaceholder: "z. B. M8-Sechskantschraube",
    evaluationReasons: "Grund-Tags",
    reasonBadLighting: "Schlechtes Licht",
    reasonBlurry: "Unscharfes Foto",
    reasonMarkings: "Markierungen unlesbar",
    reasonScale: "Maßstab fehlt",
    reasonAngle: "Falscher Winkel",
    reasonSimilarPart: "Ähnliches Teil verwechselt",
    evaluationNotes: "Bewertungsnotizen",
    evaluationNotesPlaceholder: "Was war richtig, falsch oder unklar?",
    saveEvaluation: "Bewertung speichern",
    evaluationSaved: "Bewertung gespeichert.",
    chooseEvaluation: "Wähle zuerst eine Bewertung aus.",
    technicianNotes: "Technikernotizen",
    technicianNotesPlaceholder: "Manuelle Notizen, Messwerte, bestätigte Teilenummer oder Korrektur ergänzen...",
    possibleMatches: "Mögliche Datenbanktreffer",
    possibleMatchesHelp: "Basierend auf lokal gespeicherten bekannten Teilen.",
    likelyFunction: "Wahrscheinliche Funktion",
    material: "Material",
    partNumber: "Teilenummer",
    markings: "Markierungen",
    detectedFamily: "Erkannte Familie",
    componentFamily: "Bauteilfamilie",
    nextPhoto: "Nächstes Foto",
    evidenceSummary: "Kurz erklärt",
    visibleFeatures: "Sichtbare Merkmale",
    measurementClues: "Messhinweise",
    likelyStandards: "Mögliche Normen",
    alternatives: "Alternativen",
    recommendedChecks: "Empfohlene Prüfungen",
    uncertainty: "Unsicherheit",
    missingEvidence: "Fehlende Hinweise",
    libraryTitle: "Meine Teile",
    libraryHelp: "Geprüfte Teile, die du gespeichert hast.",
    exportLibrary: "Bibliothek exportieren",
    importLibrary: "Bibliothek importieren",
    reportsTitle: "Verlauf",
    reportsHelp: "Deine letzten Scans, jederzeit als PDF.",
    clearHistory: "Verlauf leeren",
    testingTitle: "Tests",
    testingHelp: "Erfasse die Scan-Genauigkeit mit echten Bauteilen und exportiere das Testprotokoll für spätere Verbesserungen.",
    exportTestLog: "Testprotokoll exportieren",
    exportTestCsv: "CSV exportieren",
    clearTestLog: "Testprotokoll leeren",
    testTotal: "Tests",
    testCorrect: "Richtig",
    testPartly: "Teilweise richtig",
    testWrong: "Falsch",
    testAccuracy: "Strikte Genauigkeit",
    noTestLog: "Noch keine bewerteten Scans. Führe einen Scan aus, markiere ihn als richtig, teilweise richtig oder falsch und speichere die Bewertung.",
    reportsEvaluationSummary: "{total} bewertete Scans: {correct} richtig, {partly} teilweise richtig, {wrong} falsch.",
    predicted: "Erkannt",
    trueName: "Tatsächlich",
    open: "Öffnen",
    load: "Laden",
    edit: "Bearbeiten",
    use: "Nutzen",
    delete: "Löschen",
    itemDeleted: "Eintrag gelöscht.",
    confirmDeleteItem: "\"{name}\" von diesem Gerät löschen?",
    cannotDeleteDefaultProject: "Das Projekt General kann nicht gelöscht werden.",
    reportPreviewTitle: "Berichtsvorschau",
    reportPreviewHelp: "Prüfe den Bericht und drucke oder speichere ihn danach als PDF.",
    backToApp: "Zurück zur App",
    done: "Fertig",
    reportPreviewTip: "Drucken öffnet einen Systemdialog. Wenn er geschlossen wird, kehrt die App zur Scan-Seite zurück.",
    printSavePdf: "Drucken / PDF speichern",
    returnedFromPrint: "Nach dem Schliessen des Druckdialogs zur App zurückgekehrt.",
    settingsTitle: "Einstellungen",
    settingsHelp: "Sprache, Projekte, Daten und Hilfe.",
    backend: "Backend",
    checkBackend: "Backend prüfen",
    settingsGroupUsage: "Nutzung & Verbindung",
    settingsGroupUsageHelp: "Tägliches Scan-Kontingent und Backend-Status.",
    settingsGroupData: "Daten",
    settingsGroupDataHelp: "Backup und lokale Daten auf diesem Gerät.",
    settingsGroupSupport: "Hilfe & Rechtliches",
    settingsGroupSupportHelp: "Hilfe, Datenschutz, Installation und KI-Sicherheit.",
    settingsGroupDeveloper: "Entwicklung & Release",
    settingsGroupDeveloperHelp: "Publishing-Werkzeuge, die in Produktion ausgeblendet werden.",
    settingsGroupProjects: "Projekte",
    settingsGroupProjectsHelp: "Scans nach Maschine, Baugruppe oder Testaufbau ordnen.",
    usageTitle: "Nutzungslimits",
    freeScansToday: "Freie Scans heute",
    freeScansNotChecked: "Backend prüfen, um die heute verbleibenden Scans zu sehen.",
    freeScansRemaining: "{remaining} von {limit}",
    freeScansUnlimited: "Verfügbar",
    usageNotChecked: "Noch nicht geprüft.",
    usageDaily: "Täglich",
    usageMonthly: "Monatlich",
    usageServerDaily: "Server täglich",
    usageServerMonthly: "Server monatlich",
    usageDeviceDaily: "Gerät täglich",
    usageDeviceMonthly: "Gerät monatlich",
    installIdLabel: "Installations-ID",
    usageOk: "Nutzung liegt innerhalb der konfigurierten Limits.",
    usageWarning: "Nutzung ist nahe am konfigurierten Limit.",
    usageBlocked: "Nutzungslimit erreicht. Scans sind blockiert, bis das Limit zurückgesetzt oder am Server erhöht wird.",
    usageLastScan: "Letzter Scan: {value}",
    localData: "Lokale Daten",
    dataManagementTitle: "Datenverwaltung",
    dataManagementHelp: "Vollständiges lokales Backup exportieren oder wiederherstellen. Seitenspezifische Löschaktionen bleiben auf den jeweiligen Seiten.",
    exportBackup: "Backup sichern",
    importBackup: "Backup laden",
    backupExported: "Backup exportiert.",
    backupImported: "Backup importiert.",
    backupImportFailed: "Diese Backup-Datei konnte nicht importiert werden.",
    clearReadiness: "Checkliste löschen",
    clearPreferences: "Einstellungen zurücksetzen",
    clearAllLocalData: "Alle Daten auf diesem Gerät löschen",
    dataCleared: "Lokale Daten aktualisiert.",
    confirmClearAllLocalData: "Alle lokalen App-Daten auf diesem Gerät löschen? Das kann ohne exportiertes Backup nicht rückgängig gemacht werden.",
    confirmClearHistory: "Den gesamten Scanverlauf auf diesem Gerät löschen?",
    confirmClearKnownParts: "Alle bekannten Teile auf diesem Gerät löschen?",
    confirmClearTestLog: "Das komplette Testprotokoll auf diesem Gerät löschen?",
    confirmClearReadiness: "Die Release-Readiness-Checkliste löschen?",
    confirmResetPreferences: "Sprache, Darstellung und lokale Einstellungen zurücksetzen?",
    languageTitle: "Sprache",
    languageHelp: "Sprache für Oberfläche und KI-Ergebnis wählen.",
    themeTitle: "Darstellung",
    themeHelp: "Wähle eine ruhige helle Ansicht oder eine dunklere Werkstatt-Ansicht.",
    themeLight: "Hell",
    themeDark: "Dunkel",
    themeWorkshop: "Hoher Kontrast",
    screenshotModeTitle: "Screenshot-Modus",
    screenshotModeHelp: "Lokale Testdetails für App-Store-Screenshots ausblenden.",
    screenshotModeToggle: "Lokale Diagnose ausblenden",
    installTitle: "Installieren",
    installHelp: "Auf dem iPhone diese Seite in Safari öffnen, Teilen antippen und dann Zum Home-Bildschirm wählen.",
    supportTitle: "Support & Datenschutz",
    supportHelp: "Öffne Support- und Datenschutzinformationen direkt in der App.",
    supportPage: "Hilfe & Kontakt",
    privacyPolicy: "Datenschutz",
    termsOfUse: "Nutzungsbedingungen",
    legalNotice: "Impressum",
    safetyEyebrow: "Vor dem Scannen",
    safetyTitle: "KI- und Datenschutzbestätigung",
    safetyIntro: "TechSpec Scanner ist ein KI-gestütztes Werkzeug. Prüfe diese Punkte, bevor du es mit echten Bauteilen nutzt.",
    safetyAi: "KI-Ergebnisse können unvollständig oder falsch sein und müssen mit Messwerten, Markierungen, Herstellerdokumentation und technischem Urteil geprüft werden.",
    safetyPrivacy: "Fotos und Scanangaben werden erst gesendet, wenn du einen Scan startest. Sie gehen über unseren Server zur Analyse an einen externen KI-Dienst: Google Gemini, und nur wenn Gemini nicht erreichbar ist, an OpenAI, Anthropic (Claude) oder OpenRouter.",
    safetyNoSoleUse: "Nutze das Ergebnis nicht als alleinige Grundlage für sicherheitskritische Entscheidungen, Einkauf, Reparatur oder Konstruktion.",
    safetySecrets: "Keine API-Schlüssel, Passwörter, privaten Dokumente oder fremden personenbezogenen Daten einreichen.",
    safetyAgree: "Ich willige ein, dass meine Fotos und Scanangaben zur Analyse an diese KI-Dienste gesendet werden. Ich akzeptiere die Nutzungsbedingungen. Mir ist klar, dass KI-Ergebnisse unverbindliche Vorschläge sind, und ich prüfe sie vor jeder Verwendung selbst.",
    safetyTermsLink: "Nutzungsbedingungen lesen",
    safetyAccept: "Bestätigen",
    safetySettingsTitle: "KI-Hinweis",
    safetyAckMissing: "Auf diesem Gerät noch nicht bestätigt.",
    safetyAckDone: "Bestätigt am {date}.",
    reviewSafety: "Hinweis ansehen",
    resetAcknowledgement: "KI-Hinweis zurücksetzen",
    safetyReset: "Sicherheitsbestätigung auf diesem Gerät zurückgesetzt.",
    supportAppHelp: "Hilfe und Kontaktinformationen für TechSpec Scanner.",
    backToSettings: "Zurück zu Einstellungen",
    supportContact: "Kontakt",
    supportContactHelp: "Für Hilfe, Feedback oder Datenschutzfragen nutze den Supportkontakt der öffentlichen Supportseite.",
    supportPrivacyHelp: "Wie Fotos, Notizen, Feedback und lokale App-Daten verarbeitet werden.",
    privacyChoices: "Datenoptionen",
    privacyChoicesHelp: "Lokale Daten löschen, Daten exportieren und Hilfe zu gespeichertem Feedback anfordern.",
    termsHelp: "Nutzungsregeln, KI-Hinweis und Verantwortung der Nutzer.",
    legalHelp: "Herausgeber, Lizenzierung, Creative-Commons-Dokumentation und Drittanbieterhinweise.",
    betaFeedback: "Beta-Feedback",
    betaFeedbackHelp: "Sende strukturiertes Feedback zu falschen Ergebnissen, Fehlern, unklaren Ansichten oder Funktionswünschen.",
    betaGuide: "Beta-Anleitung",
    betaGuideHelp: "Eine kurze Checkliste für Tester, damit Feedback gezielt und nützlich ist.",
    openPublicSupport: "Öffentliche Supportseite öffnen",
    supportIncludeTitle: "Bei Supportanfragen",
    supportIncludeVersion: "App-Version angeben.",
    supportIncludeDevice: "Gerätemodell angeben.",
    supportIncludeIssue: "Beschreiben, ob das Problem beim Scannen, Analysieren, Berichtsexport oder Installieren passiert ist.",
    supportIncludeSecret: "Keine privaten API-Schlüssel, Passwörter oder fremde persönliche Dokumente senden.",
    aiDisclaimerTitle: "KI-Hinweis",
    aiDisclaimerText: "KI-Ergebnisse können unvollständig oder falsch sein. Vor Verwendung mit Messwerten, Markierungen, Herstellerdokumentation und technischem Urteil prüfen.",
    privacyAppHelp: "Zusammenfassung des aktuellen Datenschutzverhaltens für den lokal ausgerichteten Scanner.",
    privacyDataTitle: "Verarbeitete Daten",
    privacyDataPhotos: "Bauteilfotos, die du zur Analyse einreichst.",
    privacyDataNotes: "Notizen, Messwerte, Projekte, Korrekturen und Bewertungslabels, die du eingibst.",
    privacyDataUsage: "Anonyme Installations-ID, Nutzungszähler und serverseitige Scanlimits.",
    privacyDataLocal: "Lokale App-Einstellungen, Scanverlauf, bekannte Teile und Testeinträge in diesem Browser.",
    privacyAiTitle: "KI-Verarbeitung",
    privacyAiText: "Wenn KI-Analyse aktiviert ist, werden eingereichte Bauteilbilder und Scankontext über das Backend an einen KI-Anbieter gesendet: normalerweise Google Gemini, bei dessen Ausfall ersatzweise OpenAI, Anthropic Claude oder OpenRouter.",
    privacyLocalTitle: "Lokale Speicherung",
    privacyLocalText: "Scanverlauf, bekannte Teile, Projekte, Testlogs, Sprache und Darstellung bleiben im lokalen Browserspeicher, sofern du sie nicht exportierst oder löschst.",
    privacyFullTitle: "Vollständige öffentliche Richtlinie",
    privacyFullText: "Die öffentliche Datenschutzseite bleibt für Veröffentlichung und App-Store-Prüfung verfügbar.",
    openPublicPrivacy: "Öffentliche Datenschutzseite öffnen",
    appStoreTitle: "App-Store-Vorbereitung",
    appStoreHelp: "Punkte, die vor einem echten Release vorbereitet werden sollten.",
    readinessProgress: "{done} / {total} bereit",
    readinessProgressHelp: "Fortschritt der Release-Vorbereitung",
    readyPrivacy: "Datenschutzrichtlinie und Datenverarbeitungstext",
    readySupport: "Support-URL und Kontakt-E-Mail",
    readyScreenshots: "App-Store-Screenshots",
    readyCosts: "Nutzungslimits und Abrechnungswarnungen",
    readyReview: "KI-Hinweis und manuelle Prüfung klar formulieren",
    publishingPackTitle: "Publishing-Paket",
    publishingPackHelp: "Review-Notizen, Datenschutz-Zusammenfassung, Store-Text und Release-Checkliste aus dem aktuellen App-Status erstellen.",
    releaseBlockersChecking: "Release-Blocker werden geprüft...",
    releaseBlockersReady: "Keine offensichtlichen Release-Blocker erkannt.",
    releaseBlockersFound: "{count} Release-Blocker müssen geprüft werden.",
    releaseBlockerReadiness: "Die Readiness-Checkliste ist nicht vollständig.",
    releaseBlockerBackend: "Produktions-Backend-Status wurde noch nicht geprüft.",
    releaseBlockerAppMode: "APP_MODE ist noch development. Für den Release sollten Entwicklerwerkzeuge ausgeblendet sein.",
    releaseBlockerPublicBaseUrl: "Produktionswert PUBLIC_BASE_URL ist nicht auf eine finale HTTPS-URL gesetzt.",
    releaseBlockerLocalUrl: "Aktuelle Zugriffs-URL ist lokal oder nicht HTTPS. Für den Release braucht es öffentliche HTTPS-URLs.",
    releaseBlockerSupportEmail: "Support-E-Mail nutzt noch einen Platzhalter.",
    releaseBlockerSupportWebsite: "Support-Webseite zeigt noch auf einen lokalen Pfad.",
    releaseBlockerPrivacyUrl: "Datenschutz-URL zeigt noch auf einen lokalen Pfad.",
    releaseBlockerTermsUrl: "Nutzungsbedingungen-URL zeigt noch auf einen lokalen Pfad.",
    releaseBlockerPrivacyDraft: "Datenschutzrichtlinie ist noch als Entwurf markiert.",
    releaseBlockerSupportPages: "Support- oder Datenschutzseite fehlt.",
    preflightTitle: "Backend-Preflight",
    preflightHelp: "Serverseitige Release-Prüfungen aus /api/preflight.",
    preflightUnknown: "Backend prüfen, um Preflight-Ergebnisse zu laden.",
    preflightPassed: "Bestanden",
    preflightWarning: "Warnung",
    preflightCritical: "Kritisch",
    preflightCheckAppMode: "Produktionsmodus",
    preflightCheckGeminiKey: "Gemini-API-Schlüssel",
    preflightCheckPublicBaseUrl: "Produktions-HTTPS-URL",
    preflightCheckRequestHttps: "Aktuelle HTTPS-Anfrage",
    preflightCheckSupportEmail: "Support-E-Mail",
    preflightCheckSupportWebsite: "Support-Webseite",
    preflightCheckBetaGuideUrl: "Beta-Anleitungs-URL",
    preflightCheckPrivacyUrl: "Datenschutz-URL",
    preflightCheckTermsUrl: "Nutzungsbedingungen-URL",
    preflightCheckLegalUrl: "Rechtliche-Hinweise-URL",
    preflightCheckFeedbackUrl: "Feedback-URL",
    preflightCheckPrivacyPublicationDate: "Datenschutz-Veröffentlichungsdatum",
    preflightCheckSupportPages: "Support-Seiten",
    preflightCheckBetaAccess: "Beta-Zugang",
    preflightCheckFeedbackAdmin: "Feedback-Admin-Zugang",
    preflightCheckFeedbackAutomation: "Feedback-Automatisierung",
    preflightCheckLimits: "Nutzungs- und Ratenlimits",
    reviewNotesTitle: "Review-Notizen",
    reviewNotesHelp: "Kurzer Kontext für App-Store-Prüfer.",
    privacySummaryTitle: "Datenschutz-Zusammenfassung",
    privacySummaryHelp: "Datenverarbeitungspunkte passend zu Datenschutzlabels.",
    releaseChecklistTitle: "Release-Checkliste",
    releaseChecklistHelp: "Exportierbare Launch-Aufgaben für die finale Einreichung.",
    storeListingTitle: "Store-Text",
    storeListingHelp: "Entwurf für den App-Store-Produkteintrag.",
    productionEnvTitle: "Produktions-Env",
    productionEnvHelp: "Sichere Backend-Variablenvorlage ohne echte Secrets.",
    supportConfigTitle: "Support-Konfig",
    supportConfigHelp: "Vorlage für öffentliche Support-, Datenschutz- und Nutzungsbedingungen-URLs.",
    copyReviewNotes: "Review-Notizen kopieren",
    copyPrivacySummary: "Datenschutz-Zusammenfassung kopieren",
    copyStoreListing: "Store-Text kopieren",
    copyProductionEnv: "Env-Vorlage kopieren",
    copySupportConfig: "Support-Konfig kopieren",
    downloadReleaseChecklist: "Release-Checkliste herunterladen",
    reviewNotesCopied: "Review-Notizen kopiert.",
    privacySummaryCopied: "Datenschutz-Zusammenfassung kopiert.",
    storeListingCopied: "Store-Text kopiert.",
    productionEnvCopied: "Produktions-Env-Vorlage kopiert.",
    supportConfigCopied: "Support-Konfig-Vorlage kopiert.",
    releaseChecklistDownloaded: "Release-Checkliste heruntergeladen.",
    projectsTitle: "Projekte",
    projectsHelp: "Scans nach Maschine, Baugruppe oder Testaufbau gruppieren.",
    projectName: "Projektname",
    addProject: "Projekt hinzufügen",
    qualityNeedsPhoto: "Foto benötigt",
    qualityNeedsPhotoText: "Füge eine Übersicht hinzu, um den Scan zu starten.",
    qualityReady: "Bereit",
    qualityReadyText: "Der Scan kann laufen. Mehr Hinweise verbessern das Ergebnis.",
    qualityNeedsSharper: "Schärferes Foto nötig",
    qualityNeedsSharperText: "Mindestens ein Foto liegt unter {size}px an der längsten Seite. Näher neu aufnehmen oder das Originalfoto nutzen.",
    qualityStrong: "Starker Scan",
    qualityStrongText: "Gute Hinweise erfasst. Eine weitere Detailansicht kann helfen.",
    qualityExcellent: "Sehr guter Scan",
    qualityExcellentText: "Die wichtigsten Hinweise für die KI sind vorhanden.",
    qualitySharpness: "Scharfes Foto",
    captureGuideTitle: "Tipps für gute Fotos",
    captureGuideLight: "Nutze helles, gleichmäßiges Licht.",
    captureGuideBackground: "Lege das Teil auf einen ruhigen Hintergrund.",
    captureGuideMarkings: "Fotografiere Markierungen scharf aus der Nähe.",
    captureGuideScale: "Füge ein Lineal oder eine bekannte Referenz hinzu, wenn Maße wichtig sind.",
    noImagePaste: "In der Zwischenablage ist kein Bild.",
    pastedImage: "Bild in {slot} eingefügt.",
    imageOptimized: "Optimiert: {width}x{height}, {size}",
    pasteFailed: "Dieses Bild konnte nicht eingefügt werden.",
    chooseImage: "Bitte eine Bilddatei auswählen.",
    imageReadFailed: "Das ausgewählte Bild konnte nicht gelesen werden.",
    imageLoadFailed: "Das ausgewählte Bild konnte nicht geladen werden.",
    errorHeicBrowser: "Dieser Browser kann iPhone-Fotos im HEIC-Format nicht öffnen. Öffne die App direkt am iPhone oder speichere das Foto vorher als JPEG (iPhone: Einstellungen > Kamera > Formate > Maximale Kompatibilität).",
    analysisFailed: "Analyse fehlgeschlagen.",
    errorServerOffline: "Der Server ist nicht erreichbar. Prüfe deine Internetverbindung. Wurde die App länger nicht benutzt, wacht der Server gerade auf: etwa 30 Sekunden warten und erneut versuchen.",
    errorRequestTooLarge: "Der Foto-Upload ist zu groß. Nutze weniger Fotos oder kleinere Bilder.",
    errorImageTooLarge: "Ein Bild ist zu groß. Nimm es mit geringerer Auflösung neu auf oder nutze weniger Bilder.",
    errorUnsupportedImage: "Dieses Bildformat wird für die Analyse nicht unterstützt. Nutze JPEG, PNG, WebP, HEIC oder HEIF.",
    errorMissingImage: "Beim Server ist kein Bild angekommen. Füge ein Foto hinzu oder nimm es neu auf.",
    errorRateLimited: "Zu viele Scan-Anfragen in kurzer Zeit. Warte kurz und versuche es erneut.",
    errorUsageLimit: "Das Scanlimit ist erreicht. Deine restlichen Scans siehst du in den Einstellungen.",
    errorGeminiAuth: "Die Analyse ist gerade nicht verfügbar. Bitte später erneut versuchen.",
    errorGeminiQuota: "Die Analyse ist gerade ausgelastet. Bitte in ein paar Minuten erneut versuchen.",
    errorGeminiNetwork: "Die Analyse war nicht erreichbar. Bitte gleich erneut versuchen.",
    errorGeminiServer: "Bei der Analyse gab es ein kurzes Problem. Bitte gleich erneut versuchen.",
    errorGeminiResponse: "Das Analyseergebnis war unvollständig. Foto neu aufnehmen oder erneut versuchen.",
    errorInvalidRequest: "Die Scan-Anfrage war ungültig. App neu laden und erneut versuchen.",
    copied: "Ergebnis kopiert.",
    copyBlocked: "Ergebnis konnte nicht kopiert werden. Der Browser blockiert eventuell die Zwischenablage.",
    shareUnavailable: "Teilen ist hier nicht verfügbar. Ergebnis wurde stattdessen kopiert.",
    shareFailed: "Teilen konnte nicht geöffnet werden. Ergebnis wurde stattdessen kopiert.",
    pdfBlocked: "Der Browser hat das PDF-Fenster blockiert. Pop-ups für diese Seite erlauben und erneut versuchen.",
    editsSaved: "Änderungen in diesem Ergebnis gespeichert.",
    knownPartSaved: "Bekanntes Teil lokal gespeichert.",
    libraryImported: "Bibliothek importiert.",
    libraryImportFailed: "Diese Bibliotheksdatei konnte nicht importiert werden.",
    backendChecking: "Prüfe...",
    backendOnline: "Online. Modus: {appMode}. Gemini-Schlüssel: {keyStatus}. Schnelles Modell: {model}. Starkes Modell: {strongModel}. Server: {serverVersion}.",
    backendMissing: "fehlt",
    backendConfigured: "konfiguriert",
    backendUnhealthy: "Backend antwortet, meldet aber keinen gesunden Status.",
    backendOffline: "Backend ist nicht erreichbar.",
    diagnosticsTitle: "App-Diagnose",
    diagnosticsHelp: "Nützliche Details für Support und iPhone-Tests.",
    diagnosticsVersion: "Version",
    diagnosticsInstallMode: "Installationsmodus",
    diagnosticsServiceWorker: "Offline-Cache",
    diagnosticsNetwork: "Netzwerk",
    diagnosticsOverall: "Gesamtstatus",
    diagnosticsLastError: "Letztes Problem",
    diagnosticsPhoneUrl: "iPhone-URL",
    diagnosticsInstalled: "Home-Bildschirm / Standalone",
    diagnosticsBrowser: "Browser-Tab",
    diagnosticsSwReady: "Bereit",
    diagnosticsSwInstalling: "Wird installiert",
    diagnosticsSwUnsupported: "Nicht unterstützt",
    diagnosticsOnline: "Online",
    diagnosticsOffline: "Offline",
    diagnosticsHealthy: "Bereit",
    diagnosticsAttention: "Prüfung erforderlich",
    diagnosticsNoError: "Keine aktuellen Probleme",
    diagnosticsNeverChecked: "Checks zur Bestätigung starten",
    runDiagnostics: "Checks starten",
    diagnosticsRunning: "App und Server werden geprüft...",
    diagnosticsComplete: "Diagnose abgeschlossen.",
    reportProblem: "Problem melden",
    copyDiagnostics: "Diagnose kopieren",
    copyPhoneUrl: "iPhone-URL kopieren",
    downloadSupportBundle: "Support-Bundle herunterladen",
    diagnosticsCopied: "Diagnose kopiert.",
    phoneUrlCopied: "iPhone-URL kopiert.",
    supportBundleDownloaded: "Support-Bundle heruntergeladen.",
    phoneUrlUnavailable: "Zuerst Backend prüfen",
    storageStatus: "{projects} Projekte, {scans} letzte Scans, {parts} bekannte Teile, {tests} Testeinträge lokal in diesem Browser gespeichert.",
    noReports: "Noch keine Scans",
    noKnownParts: "Noch keine Teile gespeichert",
    noDetails: "Keine Details erhalten.",
    unknownComponent: "Unbekanntes Bauteil",
    uncategorized: "Nicht kategorisiert",
    unknown: "Unbekannt",
    notVisible: "Nicht sichtbar",
    notEnoughEvidence: "Nicht genug visuelle Hinweise.",
    noReadableMarkings: "Keine lesbaren Markierungen gemeldet.",
    noEvidenceSummary: "Keine Hinweiszusammenfassung erhalten.",
    sharperPhoto: "Mache eine schärfere Nahaufnahme aus einem anderen Winkel.",
    reportGenerated: "Erstellt mit TechSpec Scanner. KI-Ergebnisse sollten vor der Verwendung mit Messwerten, Markierungen und technischer Dokumentation geprüft werden.",
    reportSafetyTitle: "KI-gestütztes Ergebnis - Prüfung erforderlich",
    reportSafetyText: "Dieses Ergebnis darf nicht als alleinige Grundlage für sicherheitskritische, Einkaufs-, Reparatur- oder Konstruktionsentscheidungen verwendet werden.",
    reportChecksCompleted: "{done} von {total} Prüfpunkten abgeschlossen",
    reportTitle: "Bauteilbericht",
    reportPhotos: "Foto",
    reportKeyFacts: "Eckdaten",
    reportAnalysis: "Analyse im Detail",
    reportCautionTitle: "Unsicherheit und fehlende Hinweise",
    reportScanId: "Scan-ID",
    reportSource: "Quelle",
    reportLevelHigh: "Hoch",
    reportLevelMedium: "Mittel",
    reportLevelLow: "Niedrig",
    settingsGroupGeneral: "Allgemein",
    settingsGroupGeneralHelp: "Sprache, Darstellung und freie Scans für heute.",
    settingsGroupTechnical: "Technische Details",
    settingsGroupTechnicalHelp: "Verbindung, Diagnose und Nutzungslimits für den Support.",
    projectStats: "{scans} Scans · {parts} bekannte Teile",
    projectCreated: "Erstellt am {date}",
    projectGeneral: "Allgemein",
    noPartNumber: "Keine Teilenummer"
  }
};

translations.fr = {
  ...translations.en,
  factStandardsOne: "1 norme",
  factChecksOne: "1 contrôle",
  captureGuideTitle: "Conseils pour de bonnes photos",
  scanHeroLine1: "Scanner",
  scanHeroLine2: "une pièce.",
  scanHeroText: "Une photo d’ensemble suffit. Plus de photos, plus de précision.",
  scanStepsCount: "{count} sur 4 photos",
  scanStepsMissing: "vue d’ensemble manquante",
  scanStepsReady: "prêt pour l’analyse",
  slotRequired: "Requis",
  slotOptional: "facultatif",
  slotDone: "✓ Ajoutée",
  resultBack: "Retour",
  jumpOverview: "Aperçu",
  jumpMeasure: "Cotes",
  jumpStandards: "Normes",
  jumpChecks: "Contrôles",
  jumpSave: "Enregistrer",
  factPartNumber: "Réf.",
  factChecks: "{count} contrôles",
  factStandards: "{count} normes",
  noReportsText: "Après votre premier scan, vous le retrouverez ici et pourrez le partager en PDF.",
  noKnownPartsText: "Les pièces confirmées arrivent ici et sont reconnues lors des prochains scans.",
  startFirstScan: "Lancer un scan",
  appName: "TechSpec Scanner",
  appSubtitle: "Identifier des pièces mécaniques à partir d'une photo iPhone.",
  navScan: "Scan",
  navLibrary: "Pièces",
  navReports: "Historique",
  navTesting: "Tests",
  navSettings: "Réglages",
  guidedScan: "Scan guide",
  guidedScanHelp: "Ajoutez les vues disponibles. Une vue d'ensemble suffit pour commencer.",
  slotOverview: "Vue générale",
  slotOverviewHelp: "Pièce complète",
  slotMarkings: "Marquages",
  slotMarkingsHelp: "Texte, code, logo",
  slotSide: "Côté",
  slotSideHelp: "Profil et largeur",
  slotScale: "Avec règle",
  slotScaleHelp: "Pour les vraies cotes",
  cameraButton: "Prendre une photo",
  pasteHelp: "Astuce : copiez une image, cliquez sur un emplacement, puis appuyez sur Ctrl+V.",
  aiFocus: "Focus IA",
  modeAuto: "Détection automatique",
  modeGeneral: "Composant général",
  modeFastener: "Boulon / vis / écrou",
  modeBearing: "Roulement",
  modeGear: "Engrenage / pignon / poulie",
  modeShaft: "Arbre / accouplement",
  modeConveyor: "Convoyeur / galet",
  modeFluid: "Hydraulique / pneumatique",
  modeSensor: "Capteur / actionneur",
  modeSeal: "Joint / joint torique",
  modeSpring: "Ressort",
  modeBracket: "Support / pièce de fixation",
  modeLinear: "Guidage linéaire / rail",
  modeCutting: "Outil de coupe / plaquette",
  modeBelt: "Transmission courroie / chaîne",
  modeValve: "Vanne / raccord",
  modeMotor: "Moteur / réducteur",
  modeElectronic: "Électronique / carte",
  modeProfile: "Profile / extrusion",
  project: "Projet",
  newProjectName: "Nouveau nom de projet",
  add: "Ajouter",
  optionalScanDetails: "Plus de détails (facultatif)",
  measurements: "Mesures",
  photoChecklist: "Checklist photo",
  measureMaterialPlaceholder: "p. ex. acier",
  measureMeasuredByPlaceholder: "nom",
  contextNotes: "Problème et contexte",
  contextNotesPlaceholder: "Exemple : carte d’un testeur de clôture électrique, R10 a chauffé, l’appareil ne marche plus...",
  questionLabel: "Que voulez-vous savoir ?",
  photoViewerOpen: "Voir la photo en grand",
  photoViewerClose: "Fermer",
  photoViewerHint: "Touchez la photo pour zoomer 1:1",
  photoReplace: "Remplacer",
  photoRemove: "Retirer",
  photoRemoveAll: "Retirer toutes les photos",
  photosTooMany: "{count} photos maximum par scan ; les autres ont été ignorées.",
  questionPlaceholder: "Exemple : qu’est-ce qui est défectueux et quelle pièce de quelle valeur dois-je remplacer ?",
  directAnswer: "Réponse",
  technicalData: "Données techniques",
  conditionTitle: "État",
  replacementPart: "Pièce de rechange",
  repairNotes: "Remarques",
  basisRead: "lu",
  basisDecoded: "décodé",
  basisStandard: "selon norme",
  basisEstimated: "estimé",
  loadDemoScan: "Charger la démo capture",
  clearDemoScan: "Effacer la démo capture",
  demoScanLoaded: "Démo de capture chargée.",
  demoScanCleared: "Démo de capture effacée.",
  betaAccessPrompt: "Entrez le code bêta pour utiliser les scans IA.",
  betaAccessInvalid: "Code bêta invalide.",
  errorCodeLocked: "Trop de codes erronés. Veuillez patienter environ 15 minutes puis réessayer.",
  storageFullWarning: "Le stockage de l'appareil est plein. Des scans plus anciens ont été supprimés pour enregistrer celui-ci.",
  storageSaveFailed: "Ce scan n'a pas pu être enregistré car le stockage est plein. Supprimez d'anciens scans ou entrées de la bibliothèque.",
  betaAccessRequired: "Un code bêta est requis avant le scan.",
  firstScanGuideTitle: "Meilleur premier scan",
  firstScanGuideHelp: "Commencez par une vue générale nette, puis ajoutez marquages et règle si disponibles.",
  firstScanGuideOne: "Remplir la vue générale.",
  firstScanGuideTwo: "Ajouter marquages ou étiquettes.",
  firstScanGuideThree: "Ajouter une échelle pour les dimensions.",
  knownParts: "Pièces connues",
  recentScans: "Scans récents",
  clear: "Effacer",
  readyFirstScan: "Prêt pour le premier scan",
  readyFirstScanHelp: "Après analyse, le résultat apparaît ici avec confiance, indices visibles et prochaine photo utile.",
  inspectingImage: "Inspection de l'image...",
  loadingColdStartHelp: "Analyse toujours en cours. La bêta hébergée peut prendre un peu plus de temps après une période d'inactivité.",
  languageTitle: "Langue",
  languageHelp: "Choisir la langue de l'interface et du résultat IA.",
  themeTitle: "Apparence",
  themeHelp: "Choisir un affichage clair, sombre ou atelier.",
  themeLight: "Clair",
  themeDark: "Sombre",
  themeWorkshop: "Contraste élevé",
  analyzeComponent: "Analyser le composant",
  confidence: "confiance",
  confidenceExplanation: "Explication de confiance",
  confidenceHigh: "Identification forte. Vérifiez quand même les dimensions, les marquages et l'ajustement avant utilisation.",
  confidenceMedium: "Identification utile, mais certains indices importants doivent être vérifiés.",
  confidenceLow: "À traiter comme point de départ. Des photos ou mesures supplémentaires sont nécessaires.",
  confidenceReasonGemini: "Analyse par IA à partir du scan envoyé.",
  confidenceNotComponent: "Aucun composant technique n'a été reconnu sur cette photo. Photographiez une seule pièce de près.",
  confidenceReasonDemo: "Résultat de démo, pas une analyse IA en direct.",
  confidenceReasonFeatures: "Des caractéristiques visibles ont été trouvées.",
  confidenceReasonWarnings: "Des avertissements d'incertitude sont présents.",
  confidenceReasonMissingEvidence: "Certaines preuves manquent.",
  confidenceReasonMeasurements: "Des mesures manuelles sont jointes.",
  noGuarantee: "Évaluation IA basée sur vos photos, sans garantie. Vérifiez rapidement avant le montage.",
  copyResult: "Copier",
  shareResult: "Partager",
  exportPdf: "Rapport PDF",
  resultFeedback: "Envoyer un retour scan",
  resultFeedbackTitle: "Aidez à améliorer ce résultat",
  resultFeedbackHelp: "Dites-nous si l'identification était correcte, confuse ou si un indice important manquait.",
  downloadJson: "Télécharger JSON",
  editResult: "Modifier le résultat",
  saveEdits: "Enregistrer les modifications",
  saveKnownPart: "Enregistrer comme pièce connue",
  reviewSave: "Vérifier et enregistrer",
  reviewSaveHelp: "Vérifier, corriger, ajouter des notes et enregistrer dans la bibliothèque.",
  moreActions: "Plus d'actions",
  moreActionsHelp: "Options développeur et export structuré.",
  verification: "Vérification",
  unverified: "Non vérifié",
  needsMeasurement: "Mesure nécessaire",
  verified: "Vérifié",
  verificationChecklist: "Liste de vérification",
  verificationChecklistHelp: "Confirmez les preuves avant d'enregistrer la pièce comme connue.",
  verifyMarkings: "Marquages vérifiés",
  verifyDimensions: "Dimensions vérifiées",
  verifyMaterial: "Matériau vérifié",
  verifyPartNumber: "Référence vérifiée",
  correctResult: "Corriger le résultat",
  correctName: "Nom correct",
  correctCategory: "Catégorie correcte",
  correctPartNumber: "Référence confirmée",
  correctMaterial: "Matériau confirmé",
  correctNamePlaceholder: "p. ex. fraise à plaquettes",
  correctCategoryPlaceholder: "p. ex. outil de coupe",
  correctPartNumberPlaceholder: "p. ex. code fabricant",
  correctMaterialPlaceholder: "p. ex. carbure / acier",
  applyCorrection: "Appliquer la correction",
  correctionApplied: "Correction appliquée.",
  evaluationTitle: "Évaluation du scan",
  evaluationHelp: "Utilisez des contrôles réels pour suivre les points forts et faibles du scanner.",
  evaluationVerdict: "Qualité du résultat",
  evaluationNotEvaluated: "Non évalué",
  evaluationCorrect: "Correct",
  evaluationPartly: "Partiellement correct",
  evaluationWrong: "Faux",
  evaluationCorrectName: "Nom réel du composant",
  evaluationCorrectNamePlaceholder: "p. ex. boulon hexagonal M8",
  evaluationReasons: "Tags de raison",
  reasonBadLighting: "Mauvais éclairage",
  reasonBlurry: "Photo floue",
  reasonMarkings: "Marquages illisibles",
  reasonScale: "Échelle manquante",
  reasonAngle: "Mauvais angle",
  reasonSimilarPart: "Pièce similaire confondue",
  evaluationNotes: "Notes d'évaluation",
  evaluationNotesPlaceholder: "Qu'est-ce qui était juste, faux ou peu clair ?",
  saveEvaluation: "Enregistrer l'évaluation",
  evaluationSaved: "Évaluation enregistrée.",
  chooseEvaluation: "Choisissez d'abord une évaluation.",
  technicianNotes: "Notes technicien",
  technicianNotesPlaceholder: "Ajouter notes, mesures, référence confirmée ou correction...",
  possibleMatches: "Correspondances possibles",
  possibleMatchesHelp: "Basées sur les pièces connues enregistrées localement.",
  likelyFunction: "Fonction probable",
  material: "Matériau",
  partNumber: "Référence",
  markings: "Marquages",
  detectedFamily: "Famille détectée",
  componentFamily: "Famille du composant",
  nextPhoto: "Prochaine photo",
  evidenceSummary: "En bref",
  visibleFeatures: "Caractéristiques visibles",
  measurementClues: "Indices de mesure",
  likelyStandards: "Normes probables",
  alternatives: "Alternatives",
  recommendedChecks: "Contrôles recommandés",
  uncertainty: "Incertitude",
  missingEvidence: "Preuves manquantes",
  libraryTitle: "Mes pièces",
  libraryHelp: "Pièces vérifiées que vous avez enregistrées.",
  exportLibrary: "Exporter la bibliothèque",
  importLibrary: "Importer la bibliothèque",
  reportsTitle: "Historique",
  reportsHelp: "Vos derniers scans, prêts en PDF.",
  clearHistory: "Effacer l'historique",
  testingTitle: "Tests",
  testingHelp: "Suivre la précision des scans avec de vraies pièces et exporter le journal de test.",
  exportTestLog: "Exporter le journal",
  exportTestCsv: "Exporter CSV",
  clearTestLog: "Effacer le journal",
  testTotal: "Tests",
  testCorrect: "Corrects",
  testPartly: "Partiels",
  testWrong: "Faux",
  testAccuracy: "Précision stricte",
  noTestLog: "Aucun scan évalué pour l'instant.",
  reportsEvaluationSummary: "{total} scans évalués : {correct} corrects, {partly} partiels, {wrong} faux.",
  predicted: "Prévu",
  trueName: "Réel",
  open: "Ouvrir",
  load: "Charger",
  edit: "Modifier",
  use: "Utiliser",
  delete: "Supprimer",
  itemDeleted: "Élément supprimé.",
  confirmDeleteItem: "Supprimer \"{name}\" de cet appareil ?",
  cannotDeleteDefaultProject: "Le projet Général ne peut pas être supprimé.",
  reportPreviewTitle: "Aperçu du rapport",
  reportPreviewHelp: "Vérifiez le rapport, puis imprimez ou enregistrez-le en PDF.",
  backToApp: "Retour à l'app",
  done: "Terminé",
  reportPreviewTip: "L'impression ouvre une fenêtre système. Quand elle se ferme, l'app revient au scan.",
  printSavePdf: "Imprimer / enregistrer PDF",
  returnedFromPrint: "Retour à l'app après fermeture de la fenêtre d'impression.",
  settingsTitle: "Réglages",
  settingsHelp: "Langue, projets, données et aide.",
  backend: "Backend",
  checkBackend: "Vérifier le backend",
  settingsGroupUsage: "Utilisation et connexion",
  settingsGroupUsageHelp: "Quota de scans quotidien et état du backend.",
  settingsGroupData: "Données et préférences",
  settingsGroupDataHelp: "Sauvegarde et données locales.",
  settingsGroupSupport: "Aide et mentions légales",
  settingsGroupSupportHelp: "Aide, confidentialité, installation et sécurité IA.",
  settingsGroupDeveloper: "Développement et release",
  settingsGroupDeveloperHelp: "Outils de publication masqués aux utilisateurs en production.",
  settingsGroupProjects: "Projets",
  settingsGroupProjectsHelp: "Organiser les scans par machine, assemblage ou banc d'essai.",
  usageTitle: "Limites d'utilisation",
  freeScansToday: "Scans gratuits restants aujourd'hui",
  freeScansNotChecked: "Vérifiez le backend pour voir les scans restants aujourd'hui.",
  freeScansRemaining: "{remaining} sur {limit}",
  freeScansUnlimited: "Disponible",
  usageNotChecked: "Pas encore vérifié.",
  usageDaily: "Quotidien",
  usageMonthly: "Mensuel",
  usageServerDaily: "Serveur quotidien",
  usageServerMonthly: "Serveur mensuel",
  usageDeviceDaily: "Appareil quotidien",
  usageDeviceMonthly: "Appareil mensuel",
  installIdLabel: "ID d'installation",
  usageOk: "L'utilisation est dans les limites configurées.",
  usageWarning: "L'utilisation approche la limite configurée.",
  usageBlocked: "Limite atteinte. Les scans sont bloqués jusqu'à réinitialisation ou augmentation de la limite.",
  usageLastScan: "Dernier scan : {value}",
  localData: "Données locales",
  dataManagementTitle: "Gestion des données",
  dataManagementHelp: "Exporter ou restaurer une sauvegarde locale complète. Les suppressions par page restent sur leur page.",
  exportBackup: "Enregistrer la sauvegarde",
  importBackup: "Charger la sauvegarde",
  backupExported: "Sauvegarde exportée.",
  backupImported: "Sauvegarde importée.",
  backupImportFailed: "Impossible d'importer cette sauvegarde.",
  clearReadiness: "Effacer la checklist",
  clearPreferences: "Réinitialiser les réglages",
  clearAllLocalData: "Supprimer toutes les données de cet appareil",
  dataCleared: "Données locales mises à jour.",
  confirmClearAllLocalData: "Effacer toutes les données locales de cet appareil ? Cette action est irréversible sans sauvegarde.",
  confirmClearHistory: "Effacer tout l'historique des scans sur cet appareil ?",
  confirmClearKnownParts: "Effacer toutes les pièces connues sur cet appareil ?",
  confirmClearTestLog: "Effacer tout le journal de test sur cet appareil ?",
  confirmClearReadiness: "Effacer la checklist de préparation release ?",
  confirmResetPreferences: "Réinitialiser langue, apparence et préférences locales ?",
  supportPage: "Aide et contact",
  privacyPolicy: "Confidentialité",
  termsOfUse: "Conditions d’utilisation",
  legalNotice: "Mentions légales",
  screenshotModeTitle: "Mode capture",
  screenshotModeHelp: "Masquer les détails de test locaux pour les captures App Store.",
  screenshotModeToggle: "Masquer les diagnostics locaux",
  installTitle: "Installation",
  installHelp: "Sur iPhone, ouvrez cette page dans Safari, touchez Partager puis Ajouter à l'écran d'accueil.",
  supportTitle: "Support et confidentialité",
  supportHelp: "Ouvrir les informations de support et confidentialité dans l'app.",
  safetyEyebrow: "Avant le scan",
  safetyTitle: "Validation IA et confidentialité",
  safetyIntro: "TechSpec Scanner est un outil assisté par IA. Vérifiez ces points avant de l'utiliser avec de vraies pièces.",
  safetyAi: "Les résultats IA peuvent être incomplets ou incorrects et doivent être vérifiés avec mesures, marquages, documentation fabricant et jugement technique.",
  safetyPrivacy: "Les photos et les détails du scan ne sont envoyés que lorsque vous lancez un scan. Ils passent par notre serveur vers un service d'IA externe pour analyse : Google Gemini et, uniquement si Gemini est indisponible, OpenAI, Anthropic (Claude) ou OpenRouter.",
  safetyNoSoleUse: "N'utilisez pas le résultat comme seule base pour des décisions critiques, achat, réparation ou conception.",
  safetySecrets: "Ne soumettez pas de clés API, mots de passe, documents privés ou données personnelles non liées.",
  safetyAgree: "J'accepte que mes photos et les détails du scan soient envoyés à ces services d'IA pour analyse. J'accepte les conditions d'utilisation. Les résultats IA sont des suggestions non contraignantes et je les vérifierai moi-même avant toute utilisation.",
  safetyTermsLink: "Lire les conditions d'utilisation (anglais)",
  safetyAccept: "Valider",
  safetySettingsTitle: "Avis sur l’IA",
  safetyAckMissing: "Pas encore validé sur cet appareil.",
  safetyAckDone: "Validé le {date}.",
  reviewSafety: "Voir l'avis",
  resetAcknowledgement: "Réinitialiser l’avis IA",
  safetyReset: "Validation de sécurité réinitialisée sur cet appareil.",
  supportAppHelp: "Aide et contact pour TechSpec Scanner.",
  backToSettings: "Retour aux réglages",
  supportContact: "Contact",
  supportContactHelp: "Pour aide, retour ou questions de confidentialité, utilisez le contact configuré sur la page support publique.",
  supportPrivacyHelp: "Comment les photos, notes, retours et données locales de l'app sont traités.",
  privacyChoices: "Choix des données",
  privacyChoicesHelp: "Supprimez les données locales, exportez-les et demandez de l'aide pour les retours stockés.",
  termsHelp: "Règles d'utilisation, avertissement IA et responsabilités utilisateur.",
  legalHelp: "Éditeur, licences, documentation Creative Commons et avis tiers.",
  betaFeedback: "Feedback bêta",
  betaFeedbackHelp: "Envoyez un retour structuré sur résultats faux, bugs, écrans confus ou idées.",
  betaGuide: "Guide bêta",
  betaGuideHelp: "Checklist courte pour rendre les retours plus utiles.",
  openPublicSupport: "Ouvrir la page support publique",
  supportIncludeTitle: "Pour contacter le support",
  supportIncludeVersion: "Incluez la version de l'app.",
  supportIncludeDevice: "Incluez le modèle de l'appareil.",
  supportIncludeIssue: "Précisez si le problème vient du scan, de l'analyse, de l'export rapport ou de l'installation.",
  supportIncludeSecret: "N'envoyez pas de clés API, mots de passe ou documents personnels non liés.",
  aiDisclaimerTitle: "Avertissement résultat IA",
  aiDisclaimerText: "Les résultats IA peuvent être incomplets ou incorrects. Vérifiez avec mesures physiques, marquages, documentation fabricant et jugement technique.",
  privacyAppHelp: "Résumé du comportement actuel de confidentialité du scanner local-first.",
  privacyDataTitle: "Données traitées",
  privacyDataPhotos: "Photos de composants que vous choisissez d'envoyer pour analyse.",
  privacyDataNotes: "Notes, mesures, projets, corrections et étiquettes d'évaluation saisies.",
  privacyDataUsage: "ID d'installation anonyme, compteurs d'utilisation et limites serveur.",
  privacyDataLocal: "Réglages locaux, historique, pièces connues et tests stockés dans ce navigateur.",
  privacyAiTitle: "Traitement IA",
  privacyAiText: "Quand l'analyse IA est activée, les images et le contexte sont envoyés via le backend à un fournisseur d'IA : normalement Google Gemini, sinon OpenAI, Anthropic Claude ou OpenRouter.",
  privacyLocalTitle: "Stockage local-first",
  privacyLocalText: "Historique, pièces connues, projets, journaux de test, langue et thème restent dans le stockage local sauf export ou suppression.",
  privacyFullTitle: "Politique publique complète",
  privacyFullText: "La page publique de confidentialité reste disponible pour la publication et la revue App Store.",
  openPublicPrivacy: "Ouvrir la confidentialité publique",
  appStoreTitle: "Préparation App Store",
  appStoreHelp: "Éléments à préparer avant une vraie publication.",
  readinessProgress: "{done} / {total} prêts",
  readinessProgressHelp: "Progression de préparation release",
  readyPrivacy: "Politique de confidentialité et texte de données",
  readySupport: "URL support et e-mail de contact",
  readyScreenshots: "Captures App Store",
  readyCosts: "Limites d'utilisation et alertes de facturation",
  readyReview: "Avertissement IA et vérification manuelle",
  publishingPackTitle: "Pack de publication",
  publishingPackHelp: "Générer notes de revue, résumé confidentialité, texte Store et checklist release.",
  releaseBlockersChecking: "Vérification des blocages release...",
  releaseBlockersReady: "Aucun blocage release évident détecté.",
  releaseBlockersFound: "{count} blocage(s) release à traiter.",
  releaseBlockerReadiness: "La checklist de préparation n'est pas complète.",
  releaseBlockerBackend: "Le backend production n'a pas encore été vérifié.",
  releaseBlockerAppMode: "APP_MODE est encore en development. La production doit masquer les outils développeur.",
  releaseBlockerPublicBaseUrl: "PUBLIC_BASE_URL de production n'est pas une URL HTTPS finale.",
  releaseBlockerLocalUrl: "L'URL actuelle est locale ou non HTTPS. La release publique exige HTTPS.",
  releaseBlockerSupportEmail: "L'e-mail support utilise encore un placeholder.",
  releaseBlockerSupportWebsite: "Le site support pointe encore vers un chemin local.",
  releaseBlockerPrivacyUrl: "L'URL confidentialité pointe encore vers un chemin local.",
  releaseBlockerTermsUrl: "L'URL des conditions pointe encore vers un chemin local.",
  releaseBlockerPrivacyDraft: "La politique de confidentialité est encore en brouillon.",
  releaseBlockerSupportPages: "Une page support, confidentialité ou conditions manque.",
  preflightTitle: "Preflight backend",
  preflightHelp: "Contrôles release serveur depuis /api/preflight.",
  preflightUnknown: "Vérifier le backend pour charger les résultats preflight.",
  preflightPassed: "Validé",
  preflightWarning: "Avertissement",
  preflightCritical: "Critique",
  preflightCheckAppMode: "Mode production",
  preflightCheckGeminiKey: "Clé API Gemini",
  preflightCheckPublicBaseUrl: "URL HTTPS production",
  preflightCheckRequestHttps: "Requête HTTPS actuelle",
  preflightCheckSupportEmail: "E-mail support",
  preflightCheckSupportWebsite: "Site support",
  preflightCheckBetaGuideUrl: "URL guide bêta",
  preflightCheckPrivacyUrl: "URL confidentialité",
  preflightCheckTermsUrl: "URL conditions",
  preflightCheckLegalUrl: "URL mentions légales",
  preflightCheckFeedbackUrl: "URL feedback",
  preflightCheckPrivacyPublicationDate: "Date publication confidentialité",
  preflightCheckSupportPages: "Pages support",
  preflightCheckBetaAccess: "Accès bêta",
  preflightCheckFeedbackAdmin: "Accès admin feedback",
  preflightCheckFeedbackAutomation: "Automatisation feedback",
  preflightCheckLimits: "Limites d'utilisation et débit",
  reviewNotesTitle: "Notes de revue",
  reviewNotesHelp: "Court contexte pour les reviewers App Store.",
  privacySummaryTitle: "Résumé confidentialité",
  privacySummaryHelp: "Points de traitement des données pour les labels de confidentialité.",
  releaseChecklistTitle: "Checklist release",
  releaseChecklistHelp: "Tâches de lancement exportables pour la soumission finale.",
  storeListingTitle: "Texte Store",
  storeListingHelp: "Brouillon de fiche App Store.",
  productionEnvTitle: "Env production",
  productionEnvHelp: "Modèle de variables backend sans secrets réels.",
  supportConfigTitle: "Config support",
  supportConfigHelp: "Modèle pour URLs publiques support, confidentialité et conditions.",
  copyReviewNotes: "Copier notes revue",
  copyPrivacySummary: "Copier résumé confidentialité",
  copyStoreListing: "Copier texte Store",
  copyProductionEnv: "Copier modèle env",
  copySupportConfig: "Copier config support",
  downloadReleaseChecklist: "Télécharger checklist release",
  reviewNotesCopied: "Notes de revue copiées.",
  privacySummaryCopied: "Résumé confidentialité copié.",
  storeListingCopied: "Texte Store copié.",
  productionEnvCopied: "Modèle env production copié.",
  supportConfigCopied: "Modèle config support copié.",
  releaseChecklistDownloaded: "Checklist release téléchargée.",
  projectsTitle: "Projets",
  projectsHelp: "Regrouper les scans par machine, assemblage ou banc d'essai.",
  projectName: "Nom du projet",
  addProject: "Ajouter projet",
  diagnosticsTitle: "Diagnostics app",
  diagnosticsHelp: "Détails utiles pour support et tests iPhone.",
  diagnosticsVersion: "Version",
  diagnosticsInstallMode: "Mode d'installation",
  diagnosticsServiceWorker: "Cache hors ligne",
  diagnosticsNetwork: "Réseau",
  diagnosticsOverall: "État général",
  diagnosticsLastError: "Dernier problème",
  diagnosticsPhoneUrl: "URL iPhone",
  diagnosticsInstalled: "Écran d'accueil / standalone",
  diagnosticsBrowser: "Onglet navigateur",
  diagnosticsSwReady: "Prêt",
  diagnosticsSwInstalling: "Installation",
  diagnosticsSwUnsupported: "Non supporte",
  diagnosticsOnline: "En ligne",
  diagnosticsOffline: "Hors ligne",
  diagnosticsHealthy: "Prêt",
  diagnosticsAttention: "Attention requise",
  diagnosticsNoError: "Aucun problème récent",
  diagnosticsNeverChecked: "Lancer les contrôles",
  runDiagnostics: "Lancer les contrôles",
  diagnosticsRunning: "Vérification de l'app et du serveur...",
  diagnosticsComplete: "Diagnostic terminé.",
  reportProblem: "Signaler un problème",
  copyDiagnostics: "Copier diagnostics",
  copyPhoneUrl: "Copier URL iPhone",
  downloadSupportBundle: "Télécharger bundle support",
  diagnosticsCopied: "Diagnostics copies.",
  phoneUrlCopied: "URL iPhone copiée.",
  supportBundleDownloaded: "Bundle support téléchargé.",
  phoneUrlUnavailable: "Vérifier d'abord le backend",
  storageStatus: "{projects} projets, {scans} scans récents, {parts} pièces connues, {tests} tests stockés localement.",
  noReports: "Aucun scan pour l’instant",
  noKnownParts: "Aucune pièce enregistrée",
  noDetails: "Aucun détail reçu.",
  unknownComponent: "Composant inconnu",
  uncategorized: "Non catégorise",
  unknown: "Inconnu",
  notVisible: "Non visible",
  notEnoughEvidence: "Pas assez de preuves visuelles.",
  noReadableMarkings: "Aucun marquage lisible signalé.",
  noEvidenceSummary: "Aucun résumé des preuves reçu.",
  sharperPhoto: "Prenez une photo rapprochée plus nette sous un autre angle.",
  backendChecking: "Vérification...",
  backendOnline: "En ligne. Mode : {appMode}. Clé Gemini : {keyStatus}. Modèle rapide : {model}. Modèle fort : {strongModel}. Serveur : {serverVersion}.",
  backendMissing: "manquante",
  backendConfigured: "configurée",
  backendUnhealthy: "Le backend répond, mais ne signale pas un état sain.",
  backendOffline: "Backend inaccessible.",
  reportGenerated: "Généré par TechSpec Scanner. Les résultats IA doivent être vérifiés avec mesures, marquages et documentation technique avant utilisation.",
  reportSafetyTitle: "Résultat assisté par IA - vérification requise",
  reportSafetyText: "N'utilisez pas ce résultat comme seule base pour des décisions critiques de sécurité, d'achat, de réparation ou de conception.",
  reportChecksCompleted: "{done} contrôles terminés sur {total}",
  reportTitle: "Rapport de composant",
  reportPhotos: "Photo",
  reportKeyFacts: "Données clés",
  reportAnalysis: "Analyse détaillée",
  reportCautionTitle: "Incertitudes et indices manquants",
  reportScanId: "ID du scan",
  reportSource: "Source",
  reportLevelHigh: "Élevée",
  reportLevelMedium: "Moyenne",
  reportLevelLow: "Faible",
  settingsGroupGeneral: "Général",
  settingsGroupGeneralHelp: "Langue, apparence et scans gratuits du jour.",
  settingsGroupTechnical: "Détails techniques",
  settingsGroupTechnicalHelp: "Connexion, diagnostic et limites d'utilisation pour le support.",
  chooseImage: "Veuillez choisir un fichier image.",
  imageReadFailed: "Impossible de lire l'image sélectionnée.",
  imageLoadFailed: "Impossible de charger l'image sélectionnée.",
  errorHeicBrowser: "Ce navigateur ne peut pas ouvrir les photos iPhone au format HEIC. Ouvrez l'app sur l'iPhone ou enregistrez d'abord la photo en JPEG (iPhone : Réglages > Appareil photo > Formats > Le plus compatible).",
  analysisFailed: "L'analyse a échoué.",
  errorServerOffline: "Le serveur n'est pas joignable. Vérifiez votre connexion Internet. Si l'app n'a pas été utilisée depuis un moment, le serveur est peut-être en train de redémarrer : attendez environ 30 secondes et réessayez.",
  errorRequestTooLarge: "L'envoi des photos est trop volumineux. Utilisez moins de photos ou reprenez des images plus petites.",
  errorImageTooLarge: "Une image est trop grande. Reprenez-la en plus basse résolution ou utilisez moins d'images.",
  errorUnsupportedImage: "Ce format d'image n'est pas pris en charge. Utilisez JPEG, PNG, WebP, HEIC ou HEIF.",
  errorMissingImage: "Le serveur n'a reçu aucune image. Ajoutez ou reprenez une photo et réessayez.",
  errorRateLimited: "Trop de scans en peu de temps. Patientez un instant puis réessayez.",
  errorUsageLimit: "La limite de scans est atteinte. Vos scans restants sont indiqués dans les réglages.",
  errorGeminiAuth: "L'analyse n'est pas disponible pour le moment. Veuillez réessayer plus tard.",
  errorGeminiQuota: "L'analyse est très sollicitée en ce moment. Réessayez dans quelques minutes.",
  errorGeminiNetwork: "Le service d'analyse n'a pas pu être joint. Réessayez dans un instant.",
  errorGeminiServer: "Le service d'analyse a rencontré un problème temporaire. Réessayez dans un instant.",
  errorGeminiResponse: "Le résultat de l'analyse est incomplet. Reprenez la photo ou réessayez.",
  errorInvalidRequest: "La demande de scan n'est pas valide. Rechargez l'app et réessayez."
};

translations.es = {
  ...translations.en,
  factStandardsOne: "1 norma",
  factChecksOne: "1 comprobación",
  captureGuideTitle: "Consejos para buenas fotos",
  scanHeroLine1: "Escanear",
  scanHeroLine2: "una pieza.",
  scanHeroText: "Basta una foto general. Más fotos dan un resultado más preciso.",
  scanStepsCount: "{count} de 4 fotos",
  scanStepsMissing: "falta la vista general",
  scanStepsReady: "listo para analizar",
  slotRequired: "Necesaria",
  slotOptional: "opcional",
  slotDone: "✓ Lista",
  resultBack: "Volver",
  jumpOverview: "Resumen",
  jumpMeasure: "Medidas",
  jumpStandards: "Normas",
  jumpChecks: "Comprobar",
  jumpSave: "Guardar",
  factPartNumber: "Ref.",
  factChecks: "{count} comprobaciones",
  factStandards: "{count} normas",
  noReportsText: "Tras tu primer escaneo lo encontrarás aquí y podrás compartirlo en PDF.",
  noKnownPartsText: "Las piezas confirmadas llegan aquí y se reconocen en los próximos escaneos.",
  startFirstScan: "Empezar un escaneo",
  appName: "TechSpec Scanner",
  appSubtitle: "Identifica componentes mecánicos desde una foto del iPhone.",
  navScan: "Escanear",
  navLibrary: "Piezas",
  navReports: "Historial",
  navTesting: "Pruebas",
  navSettings: "Ajustes",
  guidedScan: "Escaneo guiado",
  guidedScanHelp: "Añade las vistas disponibles. Una vista general basta para empezar.",
  slotOverview: "Vista general",
  slotOverviewHelp: "Componente completo",
  slotMarkings: "Marcas",
  slotMarkingsHelp: "Texto, código, logo",
  slotSide: "Lateral",
  slotSideHelp: "Perfil y anchura",
  slotScale: "Con regla",
  slotScaleHelp: "Para medidas reales",
  cameraButton: "Tomar foto",
  pasteHelp: "Consejo: copia una imagen, pulsa un espacio de scan y presiona Ctrl+V.",
  aiFocus: "Enfoque IA",
  modeAuto: "Detectar automáticamente",
  modeGeneral: "Componente general",
  modeFastener: "Perno / tornillo / tuerca",
  modeBearing: "Rodamiento",
  modeGear: "Engranaje / piñón / polea",
  modeShaft: "Eje / acoplamiento",
  modeConveyor: "Transportador / rodillo",
  modeFluid: "Hidráulico / neumático",
  modeSensor: "Sensor / actuador",
  modeSeal: "Sello / junta / O-ring",
  modeSpring: "Resorte",
  modeBracket: "Soporte / pieza de montaje",
  modeLinear: "Guía lineal / raíl",
  modeCutting: "Herramienta de corte / inserto",
  modeBelt: "Transmisión correa / cadena",
  modeValve: "Válvula / racor",
  modeMotor: "Motor / reductor",
  modeElectronic: "Electrónica / placa",
  modeProfile: "Perfil / extrusión",
  project: "Proyecto",
  newProjectName: "Nuevo nombre de proyecto",
  add: "Añadir",
  optionalScanDetails: "Más datos (opcional)",
  measurements: "Medidas",
  photoChecklist: "Checklist de fotos",
  measureMaterialPlaceholder: "p. ej. acero",
  measureMeasuredByPlaceholder: "nombre",
  contextNotes: "Problema y contexto",
  contextNotesPlaceholder: "Ejemplo: placa de un comprobador de cerca eléctrica, R10 se calentó, el aparato ya no funciona...",
  questionLabel: "¿Qué quieres saber?",
  photoViewerOpen: "Ver foto en grande",
  photoViewerClose: "Cerrar",
  photoViewerHint: "Toca la foto para ampliar 1:1",
  photoReplace: "Reemplazar",
  photoRemove: "Quitar",
  photoRemoveAll: "Quitar todas las fotos",
  photosTooMany: "Máximo {count} fotos por scan; las demás se omitieron.",
  questionPlaceholder: "Ejemplo: ¿qué está roto y qué pieza con qué valor debo cambiar?",
  directAnswer: "Respuesta",
  technicalData: "Datos técnicos",
  conditionTitle: "Estado",
  replacementPart: "Repuesto",
  repairNotes: "Notas",
  basisRead: "leído",
  basisDecoded: "decodificado",
  basisStandard: "según norma",
  basisEstimated: "estimado",
  loadDemoScan: "Cargar demo de captura",
  clearDemoScan: "Borrar demo de captura",
  demoScanLoaded: "Demo de captura cargada.",
  demoScanCleared: "Demo de captura borrada.",
  betaAccessPrompt: "Introduce el código beta para usar scans IA.",
  betaAccessInvalid: "Código beta no válido.",
  errorCodeLocked: "Demasiados códigos incorrectos. Espera unos 15 minutos y vuelve a intentarlo.",
  storageFullWarning: "El almacenamiento del dispositivo está lleno. Se eliminaron escaneos antiguos para guardar este.",
  storageSaveFailed: "No se pudo guardar este escaneo porque el almacenamiento está lleno. Elimina escaneos antiguos o entradas de la biblioteca.",
  betaAccessRequired: "Se requiere código beta antes de escanear.",
  firstScanGuideTitle: "Mejor primer scan",
  firstScanGuideHelp: "Empieza con una vista general nítida y luego añade marcas y regla si existen.",
  firstScanGuideOne: "Rellenar vista general.",
  firstScanGuideTwo: "Añadir marcas o etiquetas.",
  firstScanGuideThree: "Añadir escala para dimensiones.",
  knownParts: "Piezas conocidas",
  recentScans: "Scans recientes",
  clear: "Borrar",
  readyFirstScan: "Listo para el primer scan",
  readyFirstScanHelp: "Después del análisis, el resultado aparece aquí con confianza, pistas visibles y la siguiente foto recomendada.",
  inspectingImage: "Inspeccionando imagen...",
  loadingColdStartHelp: "Sigue trabajando. La beta alojada puede tardar un poco más después de estar inactiva.",
  languageTitle: "Idioma",
  languageHelp: "Elige el idioma de la interfaz y del resultado de IA.",
  themeTitle: "Apariencia",
  themeHelp: "Elige vista clara, oscura o taller.",
  themeLight: "Claro",
  themeDark: "Oscuro",
  themeWorkshop: "Alto contraste",
  analyzeComponent: "Analizar componente",
  confidence: "confianza",
  confidenceExplanation: "Explicación de confianza",
  confidenceHigh: "Identificación fuerte. Verifica dimensiones, marcas y ajuste antes de usar.",
  confidenceMedium: "Identificación útil, pero algunos indicios importantes deben revisarse.",
  confidenceLow: "Úsalo solo como punto de partida. Se necesitan más fotos o medidas.",
  confidenceReasonGemini: "Analizado con IA a partir del scan enviado.",
  confidenceNotComponent: "No se ha reconocido ningún componente técnico en esta foto. Fotografía una sola pieza de cerca.",
  confidenceReasonDemo: "Resultado de demo, no es análisis IA en vivo.",
  confidenceReasonFeatures: "Se encontraron características visibles.",
  confidenceReasonWarnings: "Hay advertencias de incertidumbre.",
  confidenceReasonMissingEvidence: "Faltan algunas evidencias.",
  confidenceReasonMeasurements: "Hay medidas manuales adjuntas.",
  noGuarantee: "Evaluación IA basada en tus fotos, sin garantía. Comprueba brevemente antes del montaje.",
  copyResult: "Copiar",
  shareResult: "Compartir",
  exportPdf: "Informe PDF",
  resultFeedback: "Enviar feedback del scan",
  resultFeedbackTitle: "Ayuda a mejorar este resultado",
  resultFeedbackHelp: "Dinos si la identificación fue correcta, confusa o si falto una pista importante.",
  downloadJson: "Descargar JSON",
  editResult: "Editar resultado",
  saveEdits: "Guardar cambios",
  saveKnownPart: "Guardar pieza conocida",
  reviewSave: "Revisar y guardar",
  reviewSaveHelp: "Verificar, corregir, añadir notas y guardar en la biblioteca.",
  moreActions: "Más acciones",
  moreActionsHelp: "Opciones de desarrollo y exportación estructurada.",
  verification: "Verificación",
  unverified: "No verificado",
  needsMeasurement: "Necesita medición",
  verified: "Verificado",
  verificationChecklist: "Lista de verificación",
  verificationChecklistHelp: "Confirma la evidencia antes de guardar la pieza como conocida.",
  verifyMarkings: "Marcas verificadas",
  verifyDimensions: "Dimensiones verificadas",
  verifyMaterial: "Material verificado",
  verifyPartNumber: "Referencia verificada",
  correctResult: "Corregir resultado",
  correctName: "Nombre correcto",
  correctCategory: "Categoría correcta",
  correctPartNumber: "Referencia confirmada",
  correctMaterial: "Material confirmado",
  correctNamePlaceholder: "p. ej. fresa con insertos",
  correctCategoryPlaceholder: "p. ej. herramienta de corte",
  correctPartNumberPlaceholder: "p. ej. código fabricante",
  correctMaterialPlaceholder: "p. ej. carburo / acero",
  applyCorrection: "Aplicar corrección",
  correctionApplied: "Corrección aplicada.",
  evaluationTitle: "Evaluación del scan",
  evaluationHelp: "Usa comprobaciones reales para seguir donde el scanner funciona bien o necesita ajustes.",
  evaluationVerdict: "Calidad del resultado",
  evaluationNotEvaluated: "No evaluado",
  evaluationCorrect: "Correcto",
  evaluationPartly: "Parcialmente correcto",
  evaluationWrong: "Incorrecto",
  evaluationCorrectName: "Nombre real del componente",
  evaluationCorrectNamePlaceholder: "p. ej. perno hexagonal M8",
  evaluationReasons: "Etiquetas de motivo",
  reasonBadLighting: "Mala iluminación",
  reasonBlurry: "Foto borrosa",
  reasonMarkings: "Marcas ilegibles",
  reasonScale: "Falta escala",
  reasonAngle: "Ángulo incorrecto",
  reasonSimilarPart: "Confundido con pieza similar",
  evaluationNotes: "Notas de evaluación",
  evaluationNotesPlaceholder: "¿Qué fue correcto, incorrecto o poco claro?",
  saveEvaluation: "Guardar evaluación",
  evaluationSaved: "Evaluación guardada.",
  chooseEvaluation: "Elige primero una evaluación.",
  technicianNotes: "Notas técnicas",
  technicianNotesPlaceholder: "Añade notas, medidas, referencia confirmada o corrección...",
  possibleMatches: "Coincidencias posibles",
  possibleMatchesHelp: "Basado en piezas conocidas guardadas localmente.",
  likelyFunction: "Función probable",
  material: "Material",
  partNumber: "Referencia",
  markings: "Marcas",
  detectedFamily: "Familia detectada",
  componentFamily: "Familia del componente",
  nextPhoto: "Siguiente foto",
  evidenceSummary: "En resumen",
  visibleFeatures: "Características visibles",
  measurementClues: "Pistas de medida",
  likelyStandards: "Normas probables",
  alternatives: "Alternativas",
  recommendedChecks: "Comprobaciones recomendadas",
  uncertainty: "Incertidumbre",
  missingEvidence: "Evidencia faltante",
  libraryTitle: "Mis piezas",
  libraryHelp: "Piezas verificadas que guardaste.",
  exportLibrary: "Exportar biblioteca",
  importLibrary: "Importar biblioteca",
  reportsTitle: "Historial",
  reportsHelp: "Tus últimos escaneos, listos en PDF.",
  clearHistory: "Borrar historial",
  testingTitle: "Pruebas",
  testingHelp: "Registra la precisión de scans con piezas reales y exporta el log de pruebas.",
  exportTestLog: "Exportar log",
  exportTestCsv: "Exportar CSV",
  clearTestLog: "Borrar log de pruebas",
  testTotal: "Pruebas",
  testCorrect: "Correctas",
  testPartly: "Parciales",
  testWrong: "Incorrectas",
  testAccuracy: "Precisión estricta",
  noTestLog: "Aún no hay scans evaluados.",
  reportsEvaluationSummary: "{total} scans evaluados: {correct} correctos, {partly} parciales, {wrong} incorrectos.",
  predicted: "Predicho",
  trueName: "Real",
  open: "Abrir",
  load: "Cargar",
  edit: "Editar",
  use: "Usar",
  delete: "Eliminar",
  itemDeleted: "Elemento eliminado.",
  confirmDeleteItem: "¿Eliminar \"{name}\" de este dispositivo?",
  cannotDeleteDefaultProject: "El proyecto General no se puede eliminar.",
  reportPreviewTitle: "Vista previa del informe",
  reportPreviewHelp: "Revisa el informe y luego imprime o guárdalo como PDF.",
  backToApp: "Volver a la app",
  done: "Listo",
  reportPreviewTip: "Imprimir abre un diálogo del sistema. Al cerrarlo, la app vuelve al scan.",
  printSavePdf: "Imprimir / guardar PDF",
  returnedFromPrint: "Regresaste a la app después de cerrar el diálogo de impresión.",
  settingsTitle: "Ajustes",
  settingsHelp: "Idioma, proyectos, datos y ayuda.",
  backend: "Backend",
  checkBackend: "Verificar backend",
  settingsGroupUsage: "Uso y conexión",
  settingsGroupUsageHelp: "Cupo diario de scans y estado del backend.",
  settingsGroupData: "Datos y preferencias",
  settingsGroupDataHelp: "Copias y datos locales.",
  settingsGroupSupport: "Ayuda y legal",
  settingsGroupSupportHelp: "Ayuda, privacidad, instalación y seguridad IA.",
  settingsGroupDeveloper: "Desarrollo y release",
  settingsGroupDeveloperHelp: "Herramientas de publicación ocultas para usuarios en producción.",
  settingsGroupProjects: "Proyectos",
  settingsGroupProjectsHelp: "Organiza scans por máquina, conjunto o banco de prueba.",
  usageTitle: "Límites de uso",
  freeScansToday: "Scans gratis restantes hoy",
  freeScansNotChecked: "Verifica el backend para ver los scans restantes de hoy.",
  freeScansRemaining: "{remaining} de {limit}",
  freeScansUnlimited: "Disponible",
  usageNotChecked: "Aún no verificado.",
  usageDaily: "Diario",
  usageMonthly: "Mensual",
  usageServerDaily: "Servidor diario",
  usageServerMonthly: "Servidor mensual",
  usageDeviceDaily: "Dispositivo diario",
  usageDeviceMonthly: "Dispositivo mensual",
  installIdLabel: "ID de instalación",
  usageOk: "El uso está dentro de los límites configurados.",
  usageWarning: "El uso está cerca del límite configurado.",
  usageBlocked: "Límite alcanzado. Los scans están bloqueados hasta reiniciar o aumentar el límite.",
  usageLastScan: "Último scan: {value}",
  localData: "Datos locales",
  dataManagementTitle: "Gestión de datos",
  dataManagementHelp: "Exportar o restaurar una copia local completa. Las acciones por página quedan en sus páginas.",
  exportBackup: "Guardar copia",
  importBackup: "Cargar copia",
  backupExported: "Copia exportada.",
  backupImported: "Copia importada.",
  backupImportFailed: "No se pudo importar esa copia.",
  clearReadiness: "Borrar checklist",
  clearPreferences: "Restablecer ajustes",
  clearAllLocalData: "Borrar todos los datos de este dispositivo",
  dataCleared: "Datos locales actualizados.",
  confirmClearAllLocalData: "¿Borrar todos los datos locales de este dispositivo? No se puede deshacer sin copia exportada.",
  confirmClearHistory: "¿Borrar todo el historial de scans en este dispositivo?",
  confirmClearKnownParts: "¿Borrar todas las piezas conocidas de este dispositivo?",
  confirmClearTestLog: "¿Borrar todo el log de pruebas de este dispositivo?",
  confirmClearReadiness: "¿Borrar la checklist de preparación release?",
  confirmResetPreferences: "¿Restablecer idioma, apariencia y preferencias locales?",
  supportPage: "Ayuda y contacto",
  privacyPolicy: "Privacidad",
  termsOfUse: "Condiciones de uso",
  legalNotice: "Aviso legal",
  screenshotModeTitle: "Modo captura",
  screenshotModeHelp: "Oculta detalles locales de prueba para capturas App Store.",
  screenshotModeToggle: "Ocultar diagnósticos locales",
  installTitle: "Instalar",
  installHelp: "En iPhone, abre esta página en Safari, toca Compartir y luego Añadir a pantalla de inicio.",
  supportTitle: "Soporte y privacidad",
  supportHelp: "Abre información de soporte y privacidad dentro de la app.",
  safetyEyebrow: "Antes de escanear",
  safetyTitle: "Confirmación de IA y privacidad",
  safetyIntro: "TechSpec Scanner es una herramienta asistida por IA. Revisa estos puntos antes de usarla con componentes reales.",
  safetyAi: "Los resultados de IA pueden ser incompletos o incorrectos y deben verificarse con medidas, marcas, documentación del fabricante y criterio técnico.",
  safetyPrivacy: "Las fotos y los datos del escaneo solo se envían cuando inicias un escaneo. Pasan por nuestro servidor a un servicio de IA externo para su análisis: Google Gemini y, solo si Gemini no está disponible, OpenAI, Anthropic (Claude) u OpenRouter.",
  safetyNoSoleUse: "No uses el resultado como única base para decisiones críticas, compra, reparación o diseño.",
  safetySecrets: "No envíes claves API, contraseñas, documentos privados o datos personales no relacionados.",
  safetyAgree: "Acepto que mis fotos y los datos del escaneo se envíen a estos servicios de IA para su análisis. Acepto las condiciones de uso. Los resultados de IA son sugerencias no vinculantes y los verificaré yo mismo antes de cualquier uso.",
  safetyTermsLink: "Leer las condiciones de uso (inglés)",
  safetyAccept: "Confirmar",
  safetySettingsTitle: "Aviso de IA",
  safetyAckMissing: "Aún no confirmado en este dispositivo.",
  safetyAckDone: "Confirmado el {date}.",
  reviewSafety: "Ver aviso",
  resetAcknowledgement: "Restablecer aviso de IA",
  safetyReset: "Confirmación de seguridad restablecida en este dispositivo.",
  supportAppHelp: "Ayuda e información de contacto para TechSpec Scanner.",
  backToSettings: "Volver a ajustes",
  supportContact: "Contacto",
  supportContactHelp: "Para ayuda, comentarios o privacidad, usa el contacto configurado en la página pública de soporte.",
  supportPrivacyHelp: "Cómo se manejan fotos, notas, feedback y datos locales de la app.",
  privacyChoices: "Opciones de datos",
  privacyChoicesHelp: "Elimina datos locales, exporta registros y solicita ayuda con feedback almacenado.",
  termsHelp: "Reglas de uso, aviso de IA y responsabilidades del usuario.",
  legalHelp: "Editor, licencias, documentación Creative Commons y avisos de terceros.",
  betaFeedback: "Feedback beta",
  betaFeedbackHelp: "Envía feedback estructurado sobre resultados erróneos, errores, pantallas confusas o ideas.",
  betaGuide: "Guía beta",
  betaGuideHelp: "Checklist breve para que el feedback sea claro y útil.",
  openPublicSupport: "Abrir soporte público",
  supportIncludeTitle: "Al contactar soporte",
  supportIncludeVersion: "Incluye la versión de la app.",
  supportIncludeDevice: "Incluye el modelo del dispositivo.",
  supportIncludeIssue: "Describe si el problema ocurrió al escanear, analizar, exportar informe o instalar.",
  supportIncludeSecret: "No envíes claves API, contraseñas ni documentos personales no relacionados.",
  aiDisclaimerTitle: "Aviso de resultado IA",
  aiDisclaimerText: "Los resultados de IA pueden ser incompletos o incorrectos. Verifica con medidas físicas, marcas, documentación del fabricante y criterio técnico.",
  privacyAppHelp: "Resumen del comportamiento actual de privacidad del scanner local-first.",
  privacyDataTitle: "Datos procesados",
  privacyDataPhotos: "Fotos de componentes que eliges enviar para análisis.",
  privacyDataNotes: "Notas, medidas, proyectos, correcciones y etiquetas de evaluación que introduces.",
  privacyDataUsage: "ID anónimo de instalación, contadores de uso y límites del servidor.",
  privacyDataLocal: "Ajustes locales, historial, piezas conocidas y pruebas guardadas en este navegador.",
  privacyAiTitle: "Procesamiento IA",
  privacyAiText: "Cuando el análisis IA está activo, las imágenes y el contexto se envían vía backend a un proveedor de IA: normalmente Google Gemini, o bien OpenAI, Anthropic Claude u OpenRouter.",
  privacyLocalTitle: "Almacenamiento local-first",
  privacyLocalText: "Historial, piezas conocidas, proyectos, logs, idioma y tema permanecen en almacenamiento local salvo exportación o borrado.",
  privacyFullTitle: "Política pública completa",
  privacyFullText: "La página pública de privacidad sigue disponible para publicación y revisión App Store.",
  openPublicPrivacy: "Abrir privacidad pública",
  appStoreTitle: "Preparación App Store",
  appStoreHelp: "Elementos a preparar antes de una publicación real.",
  readinessProgress: "{done} / {total} listos",
  readinessProgressHelp: "Progreso de preparación release",
  readyPrivacy: "Política de privacidad y texto de datos",
  readySupport: "URL de soporte y e-mail de contacto",
  readyScreenshots: "Capturas App Store",
  readyCosts: "Límites de uso y alertas de costes",
  readyReview: "Aviso IA y verificación manual",
  publishingPackTitle: "Pack de publicación",
  publishingPackHelp: "Genera notas de revisión, resumen de privacidad, texto Store y checklist release.",
  releaseBlockersChecking: "Comprobando bloqueos release...",
  releaseBlockersReady: "No se detectaron bloqueos evidentes.",
  releaseBlockersFound: "{count} bloqueo(s) release requieren atención.",
  releaseBlockerReadiness: "La checklist de preparación no está completa.",
  releaseBlockerBackend: "El backend de producción aún no fue verificado.",
  releaseBlockerAppMode: "APP_MODE sigue en development. Producción debe ocultar herramientas de desarrollo.",
  releaseBlockerPublicBaseUrl: "PUBLIC_BASE_URL de producción no es una URL HTTPS final.",
  releaseBlockerLocalUrl: "La URL actual es local o no HTTPS. La release pública necesita HTTPS.",
  releaseBlockerSupportEmail: "El e-mail de soporte aún usa placeholder.",
  releaseBlockerSupportWebsite: "El sitio de soporte aún apunta a una ruta local.",
  releaseBlockerPrivacyUrl: "La URL de privacidad aún apunta a una ruta local.",
  releaseBlockerTermsUrl: "La URL de términos aún apunta a una ruta local.",
  releaseBlockerPrivacyDraft: "La política de privacidad aún está como borrador.",
  releaseBlockerSupportPages: "Falta página de soporte, privacidad o términos.",
  preflightTitle: "Preflight backend",
  preflightHelp: "Comprobaciones release del servidor desde /api/preflight.",
  preflightUnknown: "Verifica el backend para cargar resultados preflight.",
  preflightPassed: "Aprobado",
  preflightWarning: "Advertencia",
  preflightCritical: "Crítico",
  preflightCheckAppMode: "Modo producción",
  preflightCheckGeminiKey: "Clave API Gemini",
  preflightCheckPublicBaseUrl: "URL HTTPS producción",
  preflightCheckRequestHttps: "Solicitud HTTPS actual",
  preflightCheckSupportEmail: "E-mail soporte",
  preflightCheckSupportWebsite: "Sitio soporte",
  preflightCheckBetaGuideUrl: "URL guía beta",
  preflightCheckPrivacyUrl: "URL privacidad",
  preflightCheckTermsUrl: "URL términos",
  preflightCheckLegalUrl: "URL aviso legal",
  preflightCheckFeedbackUrl: "URL feedback",
  preflightCheckPrivacyPublicationDate: "Fecha publicación privacidad",
  preflightCheckSupportPages: "Páginas soporte",
  preflightCheckBetaAccess: "Acceso beta",
  preflightCheckFeedbackAdmin: "Acceso admin feedback",
  preflightCheckFeedbackAutomation: "Automatización feedback",
  preflightCheckLimits: "Límites de uso y tasa",
  reviewNotesTitle: "Notas de revisión",
  reviewNotesHelp: "Contexto breve para revisores App Store.",
  privacySummaryTitle: "Resumen privacidad",
  privacySummaryHelp: "Puntos de datos para etiquetas de privacidad.",
  releaseChecklistTitle: "Checklist release",
  releaseChecklistHelp: "Tareas exportables para la entrega final.",
  storeListingTitle: "Texto Store",
  storeListingHelp: "Borrador para la ficha App Store.",
  productionEnvTitle: "Env producción",
  productionEnvHelp: "Plantilla segura de variables backend sin secretos.",
  supportConfigTitle: "Config soporte",
  supportConfigHelp: "Plantilla para URLs públicas de soporte, privacidad y términos.",
  copyReviewNotes: "Copiar notas revisión",
  copyPrivacySummary: "Copiar resumen privacidad",
  copyStoreListing: "Copiar texto Store",
  copyProductionEnv: "Copiar plantilla env",
  copySupportConfig: "Copiar config soporte",
  downloadReleaseChecklist: "Descargar checklist release",
  reviewNotesCopied: "Notas de revisión copiadas.",
  privacySummaryCopied: "Resumen de privacidad copiado.",
  storeListingCopied: "Texto Store copiado.",
  productionEnvCopied: "Plantilla env producción copiada.",
  supportConfigCopied: "Plantilla config soporte copiada.",
  releaseChecklistDownloaded: "Checklist release descargada.",
  projectsTitle: "Proyectos",
  projectsHelp: "Agrupa scans por máquina, conjunto o banco de prueba.",
  projectName: "Nombre del proyecto",
  addProject: "Añadir proyecto",
  diagnosticsTitle: "Diagnósticos app",
  diagnosticsHelp: "Detalles útiles para soporte y pruebas iPhone.",
  diagnosticsVersion: "Versión",
  diagnosticsInstallMode: "Modo instalación",
  diagnosticsServiceWorker: "Cache offline",
  diagnosticsNetwork: "Red",
  diagnosticsOverall: "Estado general",
  diagnosticsLastError: "Último problema",
  diagnosticsPhoneUrl: "URL iPhone",
  diagnosticsInstalled: "Pantalla de inicio / standalone",
  diagnosticsBrowser: "Pestaña navegador",
  diagnosticsSwReady: "Listo",
  diagnosticsSwInstalling: "Instalando",
  diagnosticsSwUnsupported: "No soportado",
  diagnosticsOnline: "En línea",
  diagnosticsOffline: "Sin conexión",
  diagnosticsHealthy: "Listo",
  diagnosticsAttention: "Necesita atención",
  diagnosticsNoError: "Sin problemas recientes",
  diagnosticsNeverChecked: "Ejecuta las comprobaciones",
  runDiagnostics: "Ejecutar comprobaciones",
  diagnosticsRunning: "Comprobando app y servidor...",
  diagnosticsComplete: "Diagnóstico completado.",
  reportProblem: "Informar de un problema",
  copyDiagnostics: "Copiar diagnósticos",
  copyPhoneUrl: "Copiar URL iPhone",
  downloadSupportBundle: "Descargar bundle soporte",
  diagnosticsCopied: "Diagnósticos copiados.",
  phoneUrlCopied: "URL iPhone copiada.",
  supportBundleDownloaded: "Bundle soporte descargado.",
  phoneUrlUnavailable: "Verifica primero backend",
  storageStatus: "{projects} proyectos, {scans} scans recientes, {parts} piezas conocidas, {tests} pruebas guardadas localmente.",
  noReports: "Aún no hay escaneos",
  noKnownParts: "Aún no hay piezas guardadas",
  noDetails: "No se recibieron detalles.",
  unknownComponent: "Componente desconocido",
  uncategorized: "Sin categoría",
  unknown: "Desconocido",
  notVisible: "No visible",
  notEnoughEvidence: "No hay suficiente evidencia visual.",
  noReadableMarkings: "No se informaron marcas legibles.",
  noEvidenceSummary: "No se recibió resumen de evidencia.",
  sharperPhoto: "Toma una foto más nítida desde otro ángulo.",
  backendChecking: "Verificando...",
  backendOnline: "En línea. Modo: {appMode}. Clave Gemini: {keyStatus}. Modelo rápido: {model}. Modelo fuerte: {strongModel}. Servidor: {serverVersion}.",
  backendMissing: "falta",
  backendConfigured: "configurada",
  backendUnhealthy: "El backend responde, pero no indica estado sano.",
  backendOffline: "Backend no disponible.",
  reportGenerated: "Generado por TechSpec Scanner. Los resultados IA deben verificarse con medidas, marcas y documentación técnica antes de usarlos.",
  reportSafetyTitle: "Resultado asistido por IA - verificación necesaria",
  reportSafetyText: "No uses este resultado como única base para decisiones críticas de seguridad, compra, reparación o diseño.",
  reportChecksCompleted: "{done} de {total} comprobaciones completadas",
  reportTitle: "Informe del componente",
  reportPhotos: "Foto",
  reportKeyFacts: "Datos clave",
  reportAnalysis: "Análisis detallado",
  reportCautionTitle: "Incertidumbre y evidencia faltante",
  reportScanId: "ID de escaneo",
  reportSource: "Fuente",
  reportLevelHigh: "Alta",
  reportLevelMedium: "Media",
  reportLevelLow: "Baja",
  settingsGroupGeneral: "General",
  settingsGroupGeneralHelp: "Idioma, apariencia y escaneos gratuitos de hoy.",
  settingsGroupTechnical: "Detalles técnicos",
  settingsGroupTechnicalHelp: "Conexión, diagnóstico y límites de uso para soporte.",
  chooseImage: "Elige un archivo de imagen.",
  imageReadFailed: "No se pudo leer la imagen seleccionada.",
  imageLoadFailed: "No se pudo cargar la imagen seleccionada.",
  errorHeicBrowser: "Este navegador no puede abrir fotos de iPhone en formato HEIC. Abre la app en el iPhone o guarda antes la foto como JPEG (iPhone: Ajustes > Cámara > Formatos > Más compatible).",
  analysisFailed: "El análisis ha fallado.",
  errorServerOffline: "No se puede conectar con el servidor. Comprueba tu conexión a Internet. Si la app no se ha usado durante un tiempo, el servidor puede estar arrancando: espera unos 30 segundos y vuelve a intentarlo.",
  errorRequestTooLarge: "El envío de fotos es demasiado grande. Usa menos fotos o toma imágenes más pequeñas.",
  errorImageTooLarge: "Una imagen es demasiado grande. Tómala con menor resolución o usa menos imágenes.",
  errorUnsupportedImage: "Este formato de imagen no es compatible. Usa JPEG, PNG, WebP, HEIC o HEIF.",
  errorMissingImage: "El servidor no ha recibido ninguna imagen. Añade o repite una foto y vuelve a intentarlo.",
  errorRateLimited: "Demasiados escaneos en poco tiempo. Espera un momento y vuelve a intentarlo.",
  errorUsageLimit: "Se ha alcanzado el límite de escaneos. Puedes ver los escaneos restantes en Ajustes.",
  errorGeminiAuth: "El análisis no está disponible en este momento. Vuelve a intentarlo más tarde.",
  errorGeminiQuota: "El análisis está saturado en este momento. Vuelve a intentarlo en unos minutos.",
  errorGeminiNetwork: "No se pudo conectar con el servicio de análisis. Vuelve a intentarlo en un momento.",
  errorGeminiServer: "El servicio de análisis tuvo un problema temporal. Vuelve a intentarlo en un momento.",
  errorGeminiResponse: "El resultado del análisis está incompleto. Repite la foto o vuelve a intentarlo.",
  errorInvalidRequest: "La solicitud de escaneo no es válida. Recarga la app y vuelve a intentarlo."
};

const elements = {
  appSplash: document.querySelector("#appSplash"),
  toastBox: document.querySelector("#toastBox"),
  safetyDialog: document.querySelector("#safetyDialog"),
  safetyAgreeInput: document.querySelector("#safetyAgreeInput"),
  safetyTermsLink: document.querySelector("#safetyTermsLink"),
  acceptSafetyBtn: document.querySelector("#acceptSafetyBtn"),
  reviewPrivacyFromSafetyBtn: document.querySelector("#reviewPrivacyFromSafetyBtn"),
  navButtons: Array.from(document.querySelectorAll(".nav-btn")),
  pages: Array.from(document.querySelectorAll(".app-page")),
  slotInputs: Array.from(document.querySelectorAll(".slot-input")),
  slotCards: Array.from(document.querySelectorAll("[data-slot-card]")),
  previewWrap: document.querySelector("#previewWrap"),
  previewGrid: document.querySelector("#previewGrid"),
  notes: document.querySelector("#notes"),
  question: document.querySelector("#question"),
  analyzeBtn: document.querySelector("#analyzeBtn"),
  demoScanBtn: document.querySelector("#demoScanBtn"),
  scanMode: document.querySelector("#scanMode"),
  projectSelect: document.querySelector("#projectSelect"),
  newProjectName: document.querySelector("#newProjectName"),
  addProjectBtn: document.querySelector("#addProjectBtn"),
  measurementInputs: Array.from(document.querySelectorAll("[data-measure]")),
  measurementLabels: Array.from(document.querySelectorAll("[data-measure-label]")),
  measurementHint: document.querySelector("#measurementHint"),
  checklistInputs: Array.from(document.querySelectorAll(".advanced-scan-panel .checklist-field .checklist-options input[type='checkbox']")),
  scanQualityLabel: document.querySelector("#scanQualityLabel"),
  scanQualityText: document.querySelector("#scanQualityText"),
  scanQualityList: document.querySelector("#scanQualityList"),
  emptyState: document.querySelector("#emptyState"),
  loadingState: document.querySelector("#loadingState"),
  loadingHelp: document.querySelector("#loadingHelp"),
  resultCard: document.querySelector("#resultCard"),
  errorBox: document.querySelector("#errorBox"),
  copyResultBtn: document.querySelector("#copyResultBtn"),
  shareResultBtn: document.querySelector("#shareResultBtn"),
  exportPdfBtn: document.querySelector("#exportPdfBtn"),
  resultFeedbackBtn: document.querySelector("#resultFeedbackBtn"),
  downloadResultBtn: document.querySelector("#downloadResultBtn"),
  editResultBtn: document.querySelector("#editResultBtn"),
  saveEditsBtn: document.querySelector("#saveEditsBtn"),
  saveKnownPartBtn: document.querySelector("#saveKnownPartBtn"),
  verificationStatus: document.querySelector("#verificationStatus"),
  verificationInputs: Array.from(document.querySelectorAll("[data-verify]")),
  correctName: document.querySelector("#correctName"),
  correctCategory: document.querySelector("#correctCategory"),
  correctPartNumber: document.querySelector("#correctPartNumber"),
  correctMaterial: document.querySelector("#correctMaterial"),
  applyCorrectionBtn: document.querySelector("#applyCorrectionBtn"),
  evaluationVerdict: document.querySelector("#evaluationVerdict"),
  evaluationCorrectName: document.querySelector("#evaluationCorrectName"),
  evaluationReasonInputs: Array.from(document.querySelectorAll("[data-eval-reason]")),
  evaluationNotes: document.querySelector("#evaluationNotes"),
  saveEvaluationBtn: document.querySelector("#saveEvaluationBtn"),
  resultNotes: document.querySelector("#resultNotes"),
  resultSource: document.querySelector("#resultSource"),
  componentName: document.querySelector("#componentName"),
  category: document.querySelector("#category"),
  confidenceValue: document.querySelector("#confidenceValue"),
  confidencePanel: document.querySelector("#confidencePanel"),
  confidenceLabel: document.querySelector("#confidenceLabel"),
  confidenceText: document.querySelector("#confidenceText"),
  confidenceReasons: document.querySelector("#confidenceReasons"),
  likelyFunction: document.querySelector("#likelyFunction"),
  possibleMaterial: document.querySelector("#possibleMaterial"),
  partNumber: document.querySelector("#partNumber"),
  markingsText: document.querySelector("#markingsText"),
  componentFamily: document.querySelector("#componentFamily"),
  evidenceSummary: document.querySelector("#evidenceSummary"),
  nextPhoto: document.querySelector("#nextPhoto"),
  featuresList: document.querySelector("#featuresList"),
  measurementList: document.querySelector("#measurementList"),
  standardsList: document.querySelector("#standardsList"),
  alternativesList: document.querySelector("#alternativesList"),
  checksList: document.querySelector("#checksList"),
  warningsList: document.querySelector("#warningsList"),
  missingList: document.querySelector("#missingList"),
  matchesPanel: document.querySelector("#matchesPanel"),
  matchesList: document.querySelector("#matchesList"),
  databasePanel: document.querySelector("#databasePanel"),
  databaseList: document.querySelector("#databaseList"),
  clearDatabaseBtn: document.querySelector("#clearDatabaseBtn"),
  exportDatabaseBtn: document.querySelector("#exportDatabaseBtn"),
  importDatabaseInput: document.querySelector("#importDatabaseInput"),
  libraryList: document.querySelector("#libraryList"),
  historyPanel: document.querySelector("#historyPanel"),
  historyList: document.querySelector("#historyList"),
  clearHistoryBtn: document.querySelector("#clearHistoryBtn"),
  clearReportsBtn: document.querySelector("#clearReportsBtn"),
  reportsList: document.querySelector("#reportsList"),
  reportsEvaluationSummary: document.querySelector("#reportsEvaluationSummary"),
  reportPreview: document.querySelector("#reportPreview"),
  backFromReportBtn: document.querySelector("#backFromReportBtn"),
  reportDoneBtn: document.querySelector("#reportDoneBtn"),
  printReportBtn: document.querySelector("#printReportBtn"),
  openSupportInfoBtn: document.querySelector("#openSupportInfoBtn"),
  openPrivacyInfoBtn: document.querySelector("#openPrivacyInfoBtn"),
  backFromSupportBtn: document.querySelector("#backFromSupportBtn"),
  backFromPrivacyBtn: document.querySelector("#backFromPrivacyBtn"),
  exportTestLogBtn: document.querySelector("#exportTestLogBtn"),
  exportTestCsvBtn: document.querySelector("#exportTestCsvBtn"),
  clearTestLogBtn: document.querySelector("#clearTestLogBtn"),
  testTotal: document.querySelector("#testTotal"),
  testCorrect: document.querySelector("#testCorrect"),
  testPartly: document.querySelector("#testPartly"),
  testWrong: document.querySelector("#testWrong"),
  testAccuracy: document.querySelector("#testAccuracy"),
  testLogList: document.querySelector("#testLogList"),
  projectPageName: document.querySelector("#projectPageName"),
  projectPageAddBtn: document.querySelector("#projectPageAddBtn"),
  projectList: document.querySelector("#projectList"),
  backendStatus: document.querySelector("#backendStatus"),
  checkBackendBtn: document.querySelector("#checkBackendBtn"),
  appVersionText: document.querySelector("#appVersionText"),
  installModeText: document.querySelector("#installModeText"),
  serviceWorkerText: document.querySelector("#serviceWorkerText"),
  networkStatusText: document.querySelector("#networkStatusText"),
  diagnosticsOverallText: document.querySelector("#diagnosticsOverallText"),
  lastErrorText: document.querySelector("#lastErrorText"),
  phoneUrlText: document.querySelector("#phoneUrlText"),
  runDiagnosticsBtn: document.querySelector("#runDiagnosticsBtn"),
  reportProblemBtn: document.querySelector("#reportProblemBtn"),
  copyDiagnosticsBtn: document.querySelector("#copyDiagnosticsBtn"),
  copyPhoneUrlBtn: document.querySelector("#copyPhoneUrlBtn"),
  downloadSupportBundleBtn: document.querySelector("#downloadSupportBundleBtn"),
  diagnosticsStatus: document.querySelector("#diagnosticsStatus"),
  usageStatus: document.querySelector("#usageStatus"),
  freeScansRemainingText: document.querySelector("#freeScansRemainingText"),
  freeScansRemainingHelp: document.querySelector("#freeScansRemainingHelp"),
  installIdText: document.querySelector("#installIdText"),
  dailyUsageText: document.querySelector("#dailyUsageText"),
  dailyUsageBar: document.querySelector("#dailyUsageBar"),
  monthlyUsageText: document.querySelector("#monthlyUsageText"),
  monthlyUsageBar: document.querySelector("#monthlyUsageBar"),
  deviceDailyUsageText: document.querySelector("#deviceDailyUsageText"),
  deviceDailyUsageBar: document.querySelector("#deviceDailyUsageBar"),
  deviceMonthlyUsageText: document.querySelector("#deviceMonthlyUsageText"),
  deviceMonthlyUsageBar: document.querySelector("#deviceMonthlyUsageBar"),
  readinessInputs: Array.from(document.querySelectorAll("[data-readiness]")),
  readinessSummary: document.querySelector("#readinessSummary"),
  readinessProgressBar: document.querySelector("#readinessProgressBar"),
  releaseBlockerPanel: document.querySelector("#releaseBlockerPanel"),
  releaseBlockerSummary: document.querySelector("#releaseBlockerSummary"),
  releaseBlockerList: document.querySelector("#releaseBlockerList"),
  preflightPanel: document.querySelector("#preflightPanel"),
  preflightList: document.querySelector("#preflightList"),
  copyReviewNotesBtn: document.querySelector("#copyReviewNotesBtn"),
  copyPrivacySummaryBtn: document.querySelector("#copyPrivacySummaryBtn"),
  copyStoreListingBtn: document.querySelector("#copyStoreListingBtn"),
  copyProductionEnvBtn: document.querySelector("#copyProductionEnvBtn"),
  copySupportConfigBtn: document.querySelector("#copySupportConfigBtn"),
  downloadReleaseChecklistBtn: document.querySelector("#downloadReleaseChecklistBtn"),
  exportAllDataBtn: document.querySelector("#exportAllDataBtn"),
  importAllDataInput: document.querySelector("#importAllDataInput"),
  clearReadinessDataBtn: document.querySelector("#clearReadinessDataBtn"),
  clearPreferencesDataBtn: document.querySelector("#clearPreferencesDataBtn"),
  clearAllLocalDataBtn: document.querySelector("#clearAllLocalDataBtn"),
  safetyAckStatus: document.querySelector("#safetyAckStatus"),
  reviewSafetyBtn: document.querySelector("#reviewSafetyBtn"),
  resetSafetyAckBtn: document.querySelector("#resetSafetyAckBtn"),
  storageStatus: document.querySelector("#storageStatus"),
  languageSelect: document.querySelector("#languageSelect"),
  themeSelect: document.querySelector("#themeSelect"),
  screenshotModeToggle: document.querySelector("#screenshotModeToggle")
};

let preparedImages = [];
let latestResult = null;
let editMode = false;
let editingKnownPartId = null;
let screenshotDemoActive = false;
let activePasteSlot = null;
let safetyPrivacyReviewActive = false;
let reportPrintPending = false;
let focusBeforeSafetyDialog = null;
let latestHealth = null;
// Start in production mode so a sleeping or unreachable backend never reveals developer tools.
let latestAppMode = "production";
let supportConfigText = "";

hideAppSplashWhenReady();
registerServiceWorker();
ensureDefaultProject();
if (elements.languageSelect) {
  elements.languageSelect.value = getLanguage();
}
if (elements.themeSelect) {
  elements.themeSelect.value = getTheme();
}
if (elements.screenshotModeToggle) {
  elements.screenshotModeToggle.checked = getScreenshotMode();
}
applyTheme();
applyAppMode();
applyScreenshotMode();
applyLanguage();
renderProjects();
renderHistory();
renderDatabase();
renderReports();
renderTestLog();
renderStorageStatus();
renderReadiness();
renderSafetyAckStatus();
renderInstallId();
renderAppDiagnostics();
updateReleaseBlockers();
updateMeasurementPreset();
updateScanQuality();
showInitialPageFromUrl();
showSafetyDialogIfNeeded();
checkBackend();
compactStoredPreviews().then(() => {
  renderHistory();
  renderDatabase();
  renderTestLog();
  renderStorageStatus();
}).catch(() => {});

for (const button of elements.navButtons) {
  button.addEventListener("click", () => showPage(button.dataset.page));
}

for (const input of elements.slotInputs) {
  input.addEventListener("change", async event => {
    const files = Array.from(event.target.files || []);
    const slot = event.target.dataset.slot;
    clearError();
    event.target.value = "";
    if (!files.length) return;
    await addImageFiles(files, slot);
  });
}

// Several photos at once: the first goes into the chosen slot, the rest into free slots.
async function addImageFiles(files, startSlot) {
  const images = files.filter(file => file.type.startsWith("image/") || isHeicFile(file));
  if (!images.length) {
    showError(t("chooseImage"));
    return;
  }
  const targets = [startSlot];
  const used = new Set(preparedImages.map(image => image.slot));
  used.add(startSlot);
  for (const slot of slotOrder) {
    if (targets.length >= images.length) break;
    if (!used.has(slot)) {
      targets.push(slot);
      used.add(slot);
    }
  }
  if (images.length > targets.length) showToast(t("photosTooMany", { count: slotOrder.length }));
  for (let index = 0; index < targets.length; index += 1) {
    try {
      await addImageFile(images[index], targets[index], getSlotLabel(targets[index]));
    } catch (error) {
      showError(error.message);
    }
  }
}

function removeImage(slot) {
  preparedImages = preparedImages.filter(image => image.slot !== slot);
  const card = elements.slotCards.find(item => item.dataset.slotCard === slot);
  if (card) card.classList.remove("is-complete");
  const checkbox = elements.checklistInputs.find(input => input.value === slotChecklistMap[slot]);
  if (checkbox) checkbox.checked = false;
  if (activePasteSlot === slot) activePasteSlot = null;
  renderPreviews(preparedImages);
  elements.analyzeBtn.disabled = preparedImages.length === 0;
  updateScanQuality();
}

function removeAllImages() {
  preparedImages = [];
  activePasteSlot = null;
  resetPhotoInputs();
  renderPreviews(preparedImages);
  elements.analyzeBtn.disabled = true;
  updateScanQuality();
}

const cameraInput = document.querySelector("#cameraInput");
document.querySelector("#cameraBtn")?.addEventListener("click", () => cameraInput?.click());
cameraInput?.addEventListener("change", async event => {
  const files = Array.from(event.target.files || []);
  event.target.value = "";
  clearError();
  if (!files.length) return;
  const used = new Set(preparedImages.map(image => image.slot));
  const slot = (activePasteSlot && !used.has(activePasteSlot) ? activePasteSlot : null)
    || slotOrder.find(item => !used.has(item))
    || slotOrder[slotOrder.length - 1];
  await addImageFiles(files, slot);
});

function replaceImage(slot) {
  const input = elements.slotInputs.find(item => item.dataset.slot === slot);
  activePasteSlot = slot;
  if (input) input.click();
}

for (const card of elements.slotCards) {
  const slot = card.dataset.slotCard;
  card.addEventListener("focus", () => {
    activePasteSlot = slot;
  });
  card.addEventListener("pointerdown", () => {
    activePasteSlot = slot;
  });
  card.addEventListener("paste", handlePaste);
}

document.addEventListener("paste", handlePaste);

elements.scanMode.addEventListener("change", updateMeasurementPreset);
if (elements.languageSelect) {
  elements.languageSelect.addEventListener("change", () => {
    localStorage.setItem(languageKey, elements.languageSelect.value);
    applyLanguage();
  });
}
if (elements.themeSelect) {
  elements.themeSelect.addEventListener("change", () => {
    localStorage.setItem(themeKey, elements.themeSelect.value);
    applyTheme();
  });
}
if (elements.screenshotModeToggle) {
  elements.screenshotModeToggle.addEventListener("change", () => {
    localStorage.setItem(screenshotModeKey, elements.screenshotModeToggle.checked ? "1" : "0");
    applyScreenshotMode();
    renderInstallId();
    renderAppDiagnostics();
    renderUsage(latestHealth?.usage);
  });
}
elements.notes.addEventListener("input", updateScanQuality);
for (const input of elements.measurementInputs) {
  input.addEventListener("input", updateScanQuality);
}
for (const input of elements.checklistInputs) {
  input.addEventListener("change", updateScanQuality);
}

elements.analyzeBtn.addEventListener("click", async () => {
  if (!preparedImages.length) return;
  if (!hasSafetyAcknowledgement()) {
    showSafetyDialog({ force: true });
    return;
  }

  setLoading(true);
  clearError();
  setEditMode(false);

  try {
    const betaAccessReady = await ensureBetaAccess();
    if (!betaAccessReady) {
      // ensureBetaAccess already shows a specific message for wrong or locked codes.
      if (elements.errorBox.classList.contains("is-hidden")) showError(t("betaAccessRequired"));
      return;
    }

    const response = await fetch(resolveBackendUrl("/api/analyze"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-TechSpec-Install-Id": getInstallId(),
        "X-TechSpec-Beta-Code": getBetaAccessCode()
      },
      body: JSON.stringify({
        images: preparedImages.map(({ imageBase64, mimeType }) => ({ imageBase64, mimeType })),
        scanMode: getScanMode(),
        photoChecklist: getPhotoChecklist(),
        projectName: getSelectedProjectName(),
        measurements: getMeasurements(),
        language: getLanguage(),
        notes: elements.notes.value.trim(),
        question: elements.question.value.trim()
      })
    });

    const payload = await readApiPayload(response);
    if (!response.ok) {
      const requestError = new Error(apiErrorMessage(payload, response.status));
      requestError.techspecContext = {
        scope: "analysis",
        code: payload.code || "ANALYSIS_REQUEST_FAILED",
        status: response.status
      };
      throw requestError;
    }
    if (payload.usage) {
      renderUsage(payload.usage);
    }

    const meta = {
      projectId: elements.projectSelect.value,
      projectName: getSelectedProjectName(),
      measurements: getMeasurements()
    };
    renderResult(payload.result, payload.source, preparedImages.map(image => image.previewUrl), meta);
    saveHistory(payload.result, payload.source, preparedImages[0]?.previewUrl, { ...meta, scanId: latestResult.scanId });
  } catch (error) {
    const message = error instanceof TypeError ? t("errorServerOffline") : error.message || t("analysisFailed");
    showError(message, error.techspecContext || {
      scope: "analysis",
      code: error instanceof TypeError ? "NETWORK_ERROR" : error.name || "ANALYSIS_ERROR"
    });
  } finally {
    setLoading(false);
  }
});

elements.demoScanBtn.addEventListener("click", loadScreenshotDemo);

elements.clearHistoryBtn.addEventListener("click", () => {
  if (!window.confirm(t("confirmClearHistory"))) return;
  localStorage.removeItem(historyKey);
  renderHistory();
});

elements.clearDatabaseBtn.addEventListener("click", () => {
  if (!window.confirm(t("confirmClearKnownParts"))) return;
  localStorage.removeItem(databaseKey);
  renderDatabase();
  renderMatches();
  renderStorageStatus();
});

elements.exportDatabaseBtn.addEventListener("click", () => {
  const payload = {
    exportedAt: new Date().toISOString(),
    version: 1,
    projects: getProjects(),
    knownParts: getDatabase()
  };
  downloadJson(payload, "techspec-scanner-library.json");
});

elements.importDatabaseInput.addEventListener("change", async event => {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    const payload = JSON.parse(await file.text());
    const incomingParts = Array.isArray(payload.knownParts) ? payload.knownParts : Array.isArray(payload) ? payload : [];
    const incomingProjects = Array.isArray(payload.projects) ? payload.projects : [];
    const mergedParts = [...incomingParts, ...getDatabase()].slice(0, 120);
    const mergedProjects = mergeProjects(getProjects(), incomingProjects);
    localStorage.setItem(databaseKey, JSON.stringify(mergedParts));
    localStorage.setItem(projectKey, JSON.stringify(mergedProjects));
    renderProjects();
    renderDatabase();
    renderMatches();
    renderStorageStatus();
    showToast(t("libraryImported"));
  } catch {
    showError(t("libraryImportFailed"));
  } finally {
    event.target.value = "";
  }
});

elements.clearReportsBtn.addEventListener("click", () => {
  if (!window.confirm(t("confirmClearHistory"))) return;
  localStorage.removeItem(historyKey);
  renderHistory();
  renderReports();
  renderStorageStatus();
});

elements.addProjectBtn.addEventListener("click", () => addProjectFromInput(elements.newProjectName));
elements.projectPageAddBtn.addEventListener("click", () => addProjectFromInput(elements.projectPageName));
elements.projectSelect.addEventListener("change", () => {
  localStorage.setItem(selectedProjectKey, elements.projectSelect.value);
  renderProjects();
});

elements.checkBackendBtn.addEventListener("click", checkBackend);
elements.runDiagnosticsBtn.addEventListener("click", runDiagnostics);
elements.reportProblemBtn.addEventListener("click", () => {
  window.location.href = buildProblemFeedbackUrl();
});
elements.copyDiagnosticsBtn.addEventListener("click", copyDiagnostics);
elements.copyPhoneUrlBtn.addEventListener("click", copyPhoneUrl);
elements.downloadSupportBundleBtn.addEventListener("click", downloadSupportBundle);
elements.copyReviewNotesBtn.addEventListener("click", () => copyPublishingText(buildReviewNotesText(), t("reviewNotesCopied")));
elements.copyPrivacySummaryBtn.addEventListener("click", () => copyPublishingText(buildPrivacySummaryText(), t("privacySummaryCopied")));
elements.copyStoreListingBtn.addEventListener("click", () => copyPublishingText(buildStoreListingText(), t("storeListingCopied")));
elements.copyProductionEnvBtn.addEventListener("click", () => copyPublishingText(buildProductionEnvTemplate(), t("productionEnvCopied")));
elements.copySupportConfigBtn.addEventListener("click", () => copyPublishingText(buildSupportConfigTemplate(), t("supportConfigCopied")));
elements.downloadReleaseChecklistBtn.addEventListener("click", () => {
  downloadText(buildReleaseChecklistText(), `techspec-release-checklist-${dateStamp()}.md`, "text/markdown;charset=utf-8");
  showToast(t("releaseChecklistDownloaded"));
});

window.addEventListener("online", renderAppDiagnostics);
window.addEventListener("offline", renderAppDiagnostics);
window.addEventListener("error", event => {
  recordRecentError(event.message || "Unexpected app error.", {
    scope: "runtime",
    code: event.error?.name || "WINDOW_ERROR"
  });
});
window.addEventListener("unhandledrejection", event => {
  const reason = event.reason;
  recordRecentError(reason?.message || "Unexpected background error.", {
    scope: "background",
    code: reason?.name || "UNHANDLED_REJECTION"
  });
});

elements.copyResultBtn.addEventListener("click", async () => {
  if (!latestResult) return;
  syncResultFromUi();

  const text = formatResultText(latestResult.result, latestResult.source);
  try {
    await navigator.clipboard.writeText(text);
    showToast(t("copied"));
  } catch {
    showError(t("copyBlocked"));
  }
});

elements.shareResultBtn.addEventListener("click", async () => {
  if (!latestResult) return;
  syncResultFromUi();

  const text = formatResultText(latestResult.result, latestResult.source);
  const title = latestResult.result?.componentName || "TechSpec Scanner result";
  if (navigator.share) {
    try {
      await navigator.share({
        title,
        text
      });
      return;
    } catch (error) {
      if (error?.name === "AbortError") return;
      await copyTextFallback(text, t("shareFailed"));
      return;
    }
  }

  await copyTextFallback(text, t("shareUnavailable"));
});

elements.downloadResultBtn.addEventListener("click", () => {
  if (!latestResult) return;
  syncResultFromUi();

  const payload = buildResultExportPayload(latestResult);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const name = latestResult.result?.componentName || "component-scan";
  link.href = url;
  link.download = `${slugify(name)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
});

elements.exportPdfBtn.addEventListener("click", () => {
  if (!latestResult) return;
  syncResultFromUi();
  showReportPreview(latestResult);
});

elements.resultFeedbackBtn.addEventListener("click", () => {
  if (!latestResult) return;
  syncResultFromUi();
  window.location.href = buildResultFeedbackUrl();
});

elements.backFromReportBtn?.addEventListener("click", returnFromReportPreview);
elements.reportDoneBtn.addEventListener("click", returnFromReportPreview);
elements.printReportBtn.addEventListener("click", () => {
  reportPrintPending = true;
  window.print();
});
elements.openSupportInfoBtn.addEventListener("click", () => showPage("support-app"));
elements.openPrivacyInfoBtn.addEventListener("click", () => showPage("privacy-app"));
elements.backFromSupportBtn.addEventListener("click", () => showPage("settings"));
elements.backFromPrivacyBtn.addEventListener("click", () => {
  if (safetyPrivacyReviewActive && !hasSafetyAcknowledgement()) {
    safetyPrivacyReviewActive = false;
    showPage("scan");
    showSafetyDialog({ force: true });
    return;
  }
  showPage("settings");
});

elements.editResultBtn.addEventListener("click", () => {
  setEditMode(true);
});

elements.saveEditsBtn.addEventListener("click", () => {
  syncResultFromUi();
  setEditMode(false);
  renderMatches();
  showToast(t("editsSaved"));
});

elements.saveKnownPartBtn.addEventListener("click", () => {
  if (!latestResult) return;
  syncResultFromUi();
  saveKnownPart();
});

elements.applyCorrectionBtn.addEventListener("click", () => {
  if (!latestResult) return;
  applyCorrection();
});

elements.saveEvaluationBtn.addEventListener("click", () => {
  if (!latestResult) return;
  saveEvaluation();
});

elements.exportTestLogBtn.addEventListener("click", () => {
  downloadJson({
    exportedAt: new Date().toISOString(),
    version: 1,
    testLog: getTestLog()
  }, "techspec-scanner-test-log.json");
});

elements.exportTestCsvBtn.addEventListener("click", () => {
  downloadText(buildTestLogCsv(getTestLog()), "techspec-scanner-test-log.csv", "text/csv;charset=utf-8");
});

elements.clearTestLogBtn.addEventListener("click", () => {
  if (!window.confirm(t("confirmClearTestLog"))) return;
  localStorage.removeItem(testLogKey);
  renderTestLog();
  renderStorageStatus();
});

for (const input of elements.verificationInputs) {
  input.addEventListener("change", syncVerificationStatus);
}

for (const input of elements.readinessInputs) {
  input.addEventListener("change", saveReadiness);
}

document.addEventListener("keydown", handleSafetyDialogKeydown);

window.addEventListener("afterprint", () => {
  if (!reportPrintPending) return;
  reportPrintPending = false;
  returnFromReportPreview({ showMessage: true });
});

window.addEventListener("focus", () => {
  if (!reportPrintPending || !document.body.classList.contains("is-report-preview")) return;
  window.setTimeout(() => {
    if (!reportPrintPending) return;
    reportPrintPending = false;
    returnFromReportPreview({ showMessage: true });
  }, 500);
});

elements.safetyAgreeInput.addEventListener("change", () => {
  elements.acceptSafetyBtn.disabled = !elements.safetyAgreeInput.checked;
});

elements.acceptSafetyBtn.addEventListener("click", () => {
  acceptSafetyAcknowledgement();
});

elements.reviewPrivacyFromSafetyBtn.addEventListener("click", () => {
  safetyPrivacyReviewActive = true;
  hideSafetyDialog();
  showPage("privacy-app");
});

elements.reviewSafetyBtn.addEventListener("click", () => {
  showSafetyDialog({ force: true });
});

elements.resetSafetyAckBtn.addEventListener("click", () => {
  localStorage.removeItem(safetyAckKey);
  renderSafetyAckStatus();
  showToast(t("safetyReset"));
  showSafetyDialog({ force: true });
});

elements.exportAllDataBtn.addEventListener("click", () => {
  exportAllLocalData();
});

elements.importAllDataInput.addEventListener("change", async event => {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    const payload = JSON.parse(await file.text());
    importAllLocalData(payload);
    showToast(t("backupImported"));
  } catch {
    showError(t("backupImportFailed"));
  } finally {
    event.target.value = "";
  }
});

elements.clearReadinessDataBtn.addEventListener("click", () => {
  if (!window.confirm(t("confirmClearReadiness"))) return;
  localStorage.removeItem(readinessKey);
  refreshLocalDataViews();
  showToast(t("dataCleared"));
});

elements.clearPreferencesDataBtn.addEventListener("click", () => {
  if (!window.confirm(t("confirmResetPreferences"))) return;
  localStorage.removeItem(languageKey);
  localStorage.removeItem(themeKey);
  localStorage.removeItem(screenshotModeKey);
  elements.languageSelect.value = getLanguage();
  elements.themeSelect.value = getTheme();
  elements.screenshotModeToggle.checked = getScreenshotMode();
  applyTheme();
  applyScreenshotMode();
  applyLanguage();
  refreshLocalDataViews();
  showToast(t("dataCleared"));
});

elements.clearAllLocalDataBtn.addEventListener("click", () => {
  if (!window.confirm(t("confirmClearAllLocalData"))) return;
  clearAllLocalData();
  refreshLocalDataViews();
  showSafetyDialog({ force: true });
  showToast(t("dataCleared"));
});

function hideAppSplashWhenReady() {
  const startedAt = performance.now();
  window.addEventListener("load", () => {
    const remaining = Math.max(0, 650 - (performance.now() - startedAt));
    window.setTimeout(() => {
      elements.appSplash?.classList.add("is-hidden");
    }, remaining);
  });
}

function registerServiceWorker() {
  if (isNativeRuntime) return;
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").then(() => {
      renderAppDiagnostics();
    }).catch(() => {
      // Non-critical during local testing.
    });
  });
  navigator.serviceWorker.ready.then(renderAppDiagnostics).catch(() => {});
}

function showSafetyDialogIfNeeded() {
  if (hasSafetyAcknowledgement()) return;
  window.setTimeout(() => {
    showSafetyDialog();
  }, 760);
}

function showInitialPageFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const requested = (params.get("page") || window.location.hash.replace(/^#/, "")).trim();
  const allowedPages = new Set(elements.navButtons.map(button => button.dataset.page).filter(Boolean));
  if (allowedPages.has(requested)) {
    showPage(requested);
  }
}

function hasSafetyAcknowledgement() {
  try {
    const value = JSON.parse(localStorage.getItem(safetyAckKey) || "null");
    return Boolean(value?.acceptedAt) && value?.termsVersion === TERMS_VERSION;
  } catch {
    return false;
  }
}

function getSafetyAcknowledgement() {
  try {
    const value = JSON.parse(localStorage.getItem(safetyAckKey) || "null");
    return value && typeof value === "object" ? value : null;
  } catch {
    return null;
  }
}

function showSafetyDialog({ force = false } = {}) {
  if (!force && hasSafetyAcknowledgement()) return;
  focusBeforeSafetyDialog = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  elements.safetyAgreeInput.checked = false;
  elements.acceptSafetyBtn.disabled = true;
  elements.safetyDialog.classList.remove("is-hidden");
  window.setTimeout(() => elements.safetyAgreeInput.focus(), 0);
}

function hideSafetyDialog({ restoreFocus = true } = {}) {
  elements.safetyDialog.classList.add("is-hidden");
  if (restoreFocus && focusBeforeSafetyDialog && document.contains(focusBeforeSafetyDialog)) {
    focusBeforeSafetyDialog.focus();
  }
  focusBeforeSafetyDialog = null;
}

function acceptSafetyAcknowledgement() {
  if (!elements.safetyAgreeInput.checked) return;
  localStorage.setItem(safetyAckKey, JSON.stringify({
    acceptedAt: new Date().toISOString(),
    version: 2,
    termsVersion: TERMS_VERSION,
    language: getLanguage()
  }));
  hideSafetyDialog();
  renderSafetyAckStatus();
}

function handleSafetyDialogKeydown(event) {
  if (elements.safetyDialog.classList.contains("is-hidden")) return;

  if (event.key === "Escape") {
    if (hasSafetyAcknowledgement()) {
      hideSafetyDialog();
    }
    event.preventDefault();
    return;
  }

  if (event.key !== "Tab") return;
  const focusable = getSafetyDialogFocusable();
  if (!focusable.length) return;

  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    last.focus();
    event.preventDefault();
  } else if (!event.shiftKey && document.activeElement === last) {
    first.focus();
    event.preventDefault();
  }
}

function getSafetyDialogFocusable() {
  return Array.from(elements.safetyDialog.querySelectorAll("button, input, select, textarea, a[href], [tabindex]:not([tabindex='-1'])"))
    .filter(element => !element.disabled && element.offsetParent !== null);
}

function renderSafetyAckStatus() {
  if (!elements.safetyAckStatus) return;
  const acknowledgement = getSafetyAcknowledgement();
  if (!acknowledgement?.acceptedAt) {
    elements.safetyAckStatus.textContent = t("safetyAckMissing");
    elements.safetyAckStatus.dataset.status = "missing";
    return;
  }

  const formattedDate = new Intl.DateTimeFormat(getLanguage(), {
    year: "numeric",
    month: "short",
    day: "numeric"
  }).format(new Date(acknowledgement.acceptedAt));
  elements.safetyAckStatus.textContent = t("safetyAckDone", { date: formattedDate });
  elements.safetyAckStatus.dataset.status = "accepted";
}

function getLanguage() {
  const value = localStorage.getItem(languageKey) || getDeviceLanguage();
  return translations[value] ? value : "en";
}

function getDeviceLanguage() {
  const preferred = Array.isArray(navigator.languages) && navigator.languages.length ? navigator.languages : [navigator.language || "en"];
  for (const tag of preferred) {
    const code = String(tag || "").slice(0, 2).toLowerCase();
    if (translations[code]) return code;
  }
  return "en";
}

function formatDateTime(value, options = { dateStyle: "medium", timeStyle: "short" }) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return t("unknown");
  try {
    return date.toLocaleString(getLanguage(), options);
  } catch {
    return date.toLocaleString();
  }
}

function projectLabel(name) {
  return !name || name === "General" ? t("projectGeneral") : name;
}

function revealOnSmallScreen(element) {
  if (!element || !window.matchMedia("(max-width: 820px)").matches) return;
  window.setTimeout(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }, 60);
}

function getTheme() {
  const value = localStorage.getItem(themeKey) || "dark";
  return ["light", "dark", "workshop"].includes(value) ? value : "dark";
}

function getAppMode() {
  return latestAppMode === "production" ? "production" : "development";
}

function getScreenshotMode() {
  return localStorage.getItem(screenshotModeKey) === "1";
}

function applyScreenshotMode() {
  document.body.classList.toggle("screenshot-mode", getScreenshotMode());
}

function applyAppMode() {
  document.body.classList.toggle("production-mode", getAppMode() === "production");
  if (getAppMode() === "production" && document.querySelector(".app-page.is-active.dev-only")) {
    showPage("scan");
  }
}

function getInstallId() {
  let value = localStorage.getItem(installIdKey);
  if (!value) {
    const random = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    value = `ts-${random}`.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80);
    localStorage.setItem(installIdKey, value);
  }
  return value;
}

function getBetaAccessCode() {
  return localStorage.getItem(betaAccessCodeKey) || "";
}

async function ensureBetaAccess() {
  if (!latestHealth) {
    await checkBackend();
  }
  if (!latestHealth?.betaAccessRequired) return true;

  const existing = getBetaAccessCode();
  if (existing) {
    const existingStatus = await validateBetaAccess(existing);
    if (existingStatus === "ok") return true;
    if (existingStatus === "locked") {
      showError(t("errorCodeLocked"));
      return false;
    }
  }

  const entered = window.prompt(t("betaAccessPrompt"));
  if (!entered) return false;
  const code = entered.trim();
  const status = await validateBetaAccess(code);
  if (status === "ok") {
    localStorage.setItem(betaAccessCodeKey, code);
    return true;
  }

  if (status === "locked") {
    showError(t("errorCodeLocked"));
    return false;
  }
  localStorage.removeItem(betaAccessCodeKey);
  showError(t("betaAccessInvalid"));
  return false;
}

// Returns "ok", "locked" (too many wrong codes) or "invalid".
async function validateBetaAccess(code) {
  if (!code) return "invalid";
  try {
    const response = await fetch(resolveBackendUrl("/api/beta-access"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-TechSpec-Install-Id": getInstallId()
      },
      body: JSON.stringify({ code })
    });
    const payload = await response.json().catch(() => ({}));
    if (response.status === 429 && payload.code === "CODE_ATTEMPTS_LOCKED") return "locked";
    return response.ok && payload.ok ? "ok" : "invalid";
  } catch {
    return "invalid";
  }
}

function renderInstallId() {
  if (elements.installIdText) {
    elements.installIdText.textContent = getScreenshotMode() ? "hidden-for-screenshot" : getInstallId();
  }
}

function renderAppDiagnostics() {
  if (elements.appVersionText) {
    elements.appVersionText.textContent = `${appBuildVersion} (${getAppMode()})`;
  }
  if (elements.installModeText) {
    elements.installModeText.textContent = isStandaloneMode() ? t("diagnosticsInstalled") : t("diagnosticsBrowser");
  }
  if (elements.serviceWorkerText) {
    elements.serviceWorkerText.textContent = getServiceWorkerStatus();
  }
  if (elements.networkStatusText) {
    elements.networkStatusText.textContent = navigator.onLine ? t("diagnosticsOnline") : t("diagnosticsOffline");
    elements.networkStatusText.dataset.status = navigator.onLine ? "ok" : "blocked";
  }
  const recentError = getRecentError();
  if (elements.lastErrorText) {
    elements.lastErrorText.textContent = recentError
      ? `${recentError.message} (${formatDiagnosticTime(recentError.createdAt)})`
      : t("diagnosticsNoError");
    elements.lastErrorText.dataset.status = recentError ? "blocked" : "ok";
  }
  if (elements.diagnosticsOverallText) {
    const checked = Boolean(latestHealth);
    const healthy = navigator.onLine && latestHealth?.ok === true;
    elements.diagnosticsOverallText.textContent = !checked
      ? t("diagnosticsNeverChecked")
      : healthy
        ? t("diagnosticsHealthy")
        : t("diagnosticsAttention");
    elements.diagnosticsOverallText.dataset.status = healthy ? "ok" : "blocked";
  }
  if (elements.phoneUrlText) {
    elements.phoneUrlText.textContent = getScreenshotMode() ? "Hidden for screenshot" : getPreferredLocalAccessUrl() || t("phoneUrlUnavailable");
  }
}

async function runDiagnostics() {
  if (elements.runDiagnosticsBtn) elements.runDiagnosticsBtn.disabled = true;
  if (elements.diagnosticsStatus) elements.diagnosticsStatus.textContent = t("diagnosticsRunning");
  try {
    await checkBackend();
    renderAppDiagnostics();
    if (elements.diagnosticsStatus) elements.diagnosticsStatus.textContent = t("diagnosticsComplete");
  } finally {
    if (elements.runDiagnosticsBtn) elements.runDiagnosticsBtn.disabled = false;
  }
}

function formatDiagnosticTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? t("unknown") : formatDateTime(date);
}

function getRecentError() {
  try {
    const value = JSON.parse(localStorage.getItem(recentErrorKey) || "null");
    if (!value || typeof value !== "object") return null;
    const age = Date.now() - new Date(value.createdAt).getTime();
    if (!Number.isFinite(age) || age > 7 * 24 * 60 * 60 * 1000) {
      localStorage.removeItem(recentErrorKey);
      return null;
    }
    return value;
  } catch {
    return null;
  }
}

function recordRecentError(message, context = {}) {
  const safeContext = {
    scope: String(context.scope || "app").slice(0, 60),
    code: String(context.code || "").slice(0, 80),
    status: Number(context.status || 0) || null
  };
  const entry = {
    createdAt: new Date().toISOString(),
    message: String(message || t("analysisFailed")).slice(0, 500),
    ...safeContext
  };
  try {
    localStorage.setItem(recentErrorKey, JSON.stringify(entry));
  } catch {
    // Diagnostics are best effort and must never block the app.
  }
  renderAppDiagnostics();
  return entry;
}

function isStandaloneMode() {
  return window.matchMedia?.("(display-mode: standalone)")?.matches || window.navigator.standalone === true;
}

function getServiceWorkerStatus() {
  if (!("serviceWorker" in navigator)) return t("diagnosticsSwUnsupported");
  return navigator.serviceWorker.controller ? t("diagnosticsSwReady") : t("diagnosticsSwInstalling");
}

async function copyDiagnostics() {
  const text = buildDiagnosticsText();
  try {
    await navigator.clipboard.writeText(text);
    if (elements.diagnosticsStatus) {
      elements.diagnosticsStatus.textContent = t("diagnosticsCopied");
    }
  } catch {
    if (elements.diagnosticsStatus) {
      elements.diagnosticsStatus.textContent = t("copyBlocked");
    }
  }
}

async function copyPhoneUrl() {
  const url = getPreferredLocalAccessUrl();
  if (!url) {
    if (elements.diagnosticsStatus) {
      elements.diagnosticsStatus.textContent = t("phoneUrlUnavailable");
    }
    return;
  }

  try {
    await navigator.clipboard.writeText(url);
    if (elements.diagnosticsStatus) {
      elements.diagnosticsStatus.textContent = t("phoneUrlCopied");
    }
    showToast(t("phoneUrlCopied"));
  } catch {
    if (elements.diagnosticsStatus) {
      elements.diagnosticsStatus.textContent = t("copyBlocked");
    }
  }
}

function getPreferredLocalAccessUrl() {
  const urls = Array.isArray(latestHealth?.localAccessUrls) ? latestHealth.localAccessUrls : [];
  return urls[0] || "";
}

async function updateReleaseBlockers() {
  if (!elements.releaseBlockerList || !elements.releaseBlockerSummary) return;
  if (!supportConfigText) {
    try {
      const response = await fetch(resolvePublicUrl("/support/support-config.js"), { cache: "no-store" });
      supportConfigText = response.ok ? await response.text() : "unavailable";
    } catch {
      supportConfigText = "unavailable";
    }
  }
  renderReleaseBlockers();
}

function renderReleaseBlockers() {
  if (!elements.releaseBlockerList || !elements.releaseBlockerSummary) return;
  const blockers = getReleaseBlockers();
  elements.releaseBlockerList.replaceChildren();
  elements.releaseBlockerPanel?.classList.toggle("is-clear", blockers.length === 0);
  elements.releaseBlockerPanel?.classList.toggle("is-blocked", blockers.length > 0);
  elements.releaseBlockerSummary.textContent = blockers.length
    ? t("releaseBlockersFound", { count: blockers.length })
    : t("releaseBlockersReady");

  for (const blocker of blockers) {
    const item = document.createElement("li");
    item.textContent = blocker;
    elements.releaseBlockerList.appendChild(item);
  }
  renderPreflightChecks();
}

function getReleaseBlockers() {
  const blockers = [];
  const readiness = getReadiness();
  const preflightChecks = new Map((latestHealth?.preflight?.checks || []).map(check => [check.id, check]));
  if (elements.readinessInputs.some(input => !readiness[input.dataset.readiness])) {
    blockers.push(t("releaseBlockerReadiness"));
  }
  if (!latestHealth?.ok) {
    blockers.push(t("releaseBlockerBackend"));
  }
  if (preflightChecks.get("public-base-url")?.ok === false) {
    blockers.push(t("releaseBlockerPublicBaseUrl"));
  }
  if (preflightChecks.get("app-mode")?.ok === false) {
    blockers.push(t("releaseBlockerAppMode"));
  }
  const accessUrl = getPreferredLocalAccessUrl() || window.location.href;
  if (!/^https:\/\//i.test(accessUrl)) {
    blockers.push(t("releaseBlockerLocalUrl"));
  }
  if (/support@example\.com/i.test(supportConfigText)) {
    blockers.push(t("releaseBlockerSupportEmail"));
  }
  if (/supportWebsite:\s*["']\/support\/["']/i.test(supportConfigText)) {
    blockers.push(t("releaseBlockerSupportWebsite"));
  }
  if (latestHealth?.preflight?.support?.placeholders?.privacyUrl || /privacyUrl:\s*["']\/support\/privacy\.html["']/i.test(supportConfigText)) {
    blockers.push(t("releaseBlockerPrivacyUrl"));
  }
  if (latestHealth?.preflight?.support?.placeholders?.termsUrl || /termsUrl:\s*["']\/support\/terms\.html["']/i.test(supportConfigText)) {
    blockers.push(t("releaseBlockerTermsUrl"));
  }
  if (/publicationDate:\s*["']Draft["']/i.test(supportConfigText)) {
    blockers.push(t("releaseBlockerPrivacyDraft"));
  }
  if (preflightChecks.get("support-pages")?.ok === false) {
    blockers.push(t("releaseBlockerSupportPages"));
  }
  return blockers;
}

function renderPreflightChecks() {
  if (!elements.preflightList) return;
  const checks = latestHealth?.preflight?.checks;
  elements.preflightList.replaceChildren();
  elements.preflightPanel?.classList.toggle("is-empty", !Array.isArray(checks) || checks.length === 0);

  if (!Array.isArray(checks) || !checks.length) {
    const empty = document.createElement("p");
    empty.className = "preflight-empty";
    empty.textContent = t("preflightUnknown");
    elements.preflightList.appendChild(empty);
    return;
  }

  for (const check of checks) {
    const row = document.createElement("div");
    const status = check.ok ? "passed" : check.severity === "warning" ? "warning" : "critical";
    row.className = "preflight-row";
    row.dataset.status = status;
    row.innerHTML = `
      <span>${escapeHtml(preflightCheckLabel(check.id, check.message))}</span>
      <strong>${escapeHtml(t(status === "passed" ? "preflightPassed" : status === "warning" ? "preflightWarning" : "preflightCritical"))}</strong>
      <small>${escapeHtml(check.message || "")}</small>
    `;
    elements.preflightList.appendChild(row);
  }
}

function preflightCheckLabel(id, fallback = "") {
  const keys = {
    "app-mode": "preflightCheckAppMode",
    "gemini-key": "preflightCheckGeminiKey",
    "public-base-url": "preflightCheckPublicBaseUrl",
    "request-https": "preflightCheckRequestHttps",
    "support-email": "preflightCheckSupportEmail",
    "support-website": "preflightCheckSupportWebsite",
    "beta-guide-url": "preflightCheckBetaGuideUrl",
    "privacy-url": "preflightCheckPrivacyUrl",
    "terms-url": "preflightCheckTermsUrl",
    "legal-url": "preflightCheckLegalUrl",
    "feedback-url": "preflightCheckFeedbackUrl",
    "privacy-publication-date": "preflightCheckPrivacyPublicationDate",
    "support-pages": "preflightCheckSupportPages",
    "beta-access": "preflightCheckBetaAccess",
    "feedback-admin": "preflightCheckFeedbackAdmin",
    "feedback-automation": "preflightCheckFeedbackAutomation",
    limits: "preflightCheckLimits"
  };
  return keys[id] ? t(keys[id]) : fallback || id || t("unknown");
}

function buildDiagnosticsText() {
  const phoneUrl = getPreferredLocalAccessUrl();
  const recentError = getRecentError();
  const lines = [
    "TechSpec Scanner diagnostics",
    `Version: ${appBuildVersion}`,
    `Language: ${getLanguage()}`,
    `Theme: ${getTheme()}`,
    `Install mode: ${isStandaloneMode() ? "standalone" : "browser"}`,
    `Service worker: ${getServiceWorkerStatus()}`,
    `Network: ${navigator.onLine ? "online" : "offline"}`,
    `iPhone URL: ${phoneUrl || "unknown"}`,
    `URL: ${window.location.href}`,
    `Install ID: ${getInstallId()}`,
    `Backend: ${elements.backendStatus?.textContent || ""}`,
    `Usage: ${elements.usageStatus?.textContent || ""}`,
    `User agent: ${navigator.userAgent}`,
    `Latest problem: ${recentError ? `${recentError.message} [${recentError.code || "no-code"}] at ${recentError.createdAt}` : "none"}`
  ];
  return lines.join("\n");
}

function buildProblemFeedbackUrl() {
  const recentError = getRecentError();
  const params = new URLSearchParams({
    category: "bug",
    page: "app diagnostics",
    message: [
      "What happened?",
      "",
      "--- Safe diagnostics ---",
      `App version: ${appBuildVersion}`,
      `Install mode: ${isStandaloneMode() ? "standalone" : "browser"}`,
      `Network: ${navigator.onLine ? "online" : "offline"}`,
      `Service worker: ${getServiceWorkerStatus()}`,
      `Backend reachable: ${latestHealth?.ok === true ? "yes" : "no or not checked"}`,
      `Server version: ${latestHealth?.serverVersion || "unknown"}`,
      `Latest problem: ${recentError?.message || "none recorded"}`,
      `Error code: ${recentError?.code || "none"}`,
      `Error status: ${recentError?.status || "none"}`,
      `Error time: ${recentError?.createdAt || "none"}`
    ].join("\n")
  });
  return `${resolvePublicUrl("/support/feedback.html")}?${params.toString()}`;
}

function downloadSupportBundle() {
  const recentError = getRecentError();
  const payload = {
    app: "TechSpec Scanner",
    type: "support-bundle",
    exportedAt: new Date().toISOString(),
    appBuildVersion,
    diagnostics: {
      language: getLanguage(),
      theme: getTheme(),
      installMode: isStandaloneMode() ? "standalone" : "browser",
      serviceWorker: getServiceWorkerStatus(),
      online: navigator.onLine,
      currentUrl: window.location.href,
      preferredLocalAccessUrl: getPreferredLocalAccessUrl() || null,
      installId: getInstallId(),
      userAgent: navigator.userAgent,
      latestProblem: recentError
    },
    backend: latestHealth ? {
      ok: Boolean(latestHealth.ok),
      geminiConfigured: Boolean(latestHealth.aiConfigured ?? latestHealth.geminiConfigured),
      model: latestHealth.model,
      strongModel: latestHealth.strongModel,
      serverVersion: latestHealth.serverVersion,
      startedAt: latestHealth.startedAt,
      localAccessUrls: latestHealth.localAccessUrls || [],
      usage: latestHealth.usage || null,
      preflight: latestHealth.preflight || null,
      rateLimit: latestHealth.rateLimit || null,
      requestLimitBytes: latestHealth.requestLimitBytes || null
    } : null,
    localCounts: {
      projects: getProjects().length,
      scans: getHistory().length,
      knownParts: getDatabase().length,
      testEntries: getTestLog().length
    },
    readiness: getReadiness(),
    releaseBlockers: getReleaseBlockers()
  };
  downloadJson(payload, `techspec-support-bundle-${dateStamp()}.json`);
  showToast(t("supportBundleDownloaded"));
}

async function copyPublishingText(text, message) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(message);
  } catch {
    showError(t("copyBlocked"));
  }
}

async function copyTextFallback(text, message) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(message);
  } catch {
    showError(t("copyBlocked"));
  }
}

function buildReviewNotesText() {
  const usageText = elements.usageStatus?.textContent || t("usageNotChecked");
  return [
    "TechSpec Scanner - App Review Notes",
    "",
    "Purpose:",
    "TechSpec Scanner is an AI-assisted tool for identifying mechanical and industrial components from user-submitted photos.",
    "",
    "AI behavior:",
    "- The app sends selected component photos and scan context to a backend, which calls Google Gemini.",
    "- Results are suggestions and are shown with confidence, visible evidence, missing evidence, recommended checks, and uncertainty warnings.",
    "- The app repeatedly states that AI results must be verified with measurements, markings, manufacturer documentation, and engineering judgment.",
    "",
    "Safety scope:",
    "- The app is not intended as the sole basis for safety-critical, purchasing, repair, or design decisions.",
    "- The first-run acknowledgement requires the user to accept this before scanning.",
    "",
    "Data and API key handling:",
    "- The Gemini API key is stored only on the backend, not in frontend code.",
    "- Local scan history, known parts, projects, preferences, and test logs are stored in browser local storage unless exported or deleted by the user.",
    "- Usage limits and request size limits are enforced by the backend.",
    "",
    `Current app build: ${appBuildVersion}`,
    `Current backend status: ${elements.backendStatus?.textContent || t("backendOffline")}`,
    `Usage status: ${usageText}`,
    `Local test URL: ${getPreferredLocalAccessUrl() || window.location.origin}`,
    "",
    "Reviewer path:",
    "1. Open the app.",
    "2. Review and accept the AI/privacy acknowledgement.",
    "3. Add or take a component photo on the Scan page.",
    "4. Run Analyze component.",
    "5. Review result evidence, uncertainty, recommended checks, export/report features, and local data controls in Settings.",
    "",
    "Beta/TestFlight access:",
    "- If beta access protection is enabled, use the beta code provided in the review notes or TestFlight instructions.",
    "- Feedback can be submitted from the result screen or /support/feedback.html.",
    "- Owner-only feedback export/deletion is protected by FEEDBACK_ADMIN_CODE and is not required for testers."
  ].join("\n");
}

function buildPrivacySummaryText() {
  return [
    "TechSpec Scanner - Privacy Summary",
    "",
    "Data processed:",
    "- Component photos selected by the user for analysis.",
    "- Optional context notes, measurements, projects, corrections, verification labels, and evaluation notes entered by the user.",
    "- Anonymous install ID and usage counters for rate limiting, cost control, diagnostics, and abuse prevention.",
    "- Beta feedback messages and optional contact email when the feedback form is submitted.",
    "- Local app settings, scan history, known parts, test logs, language, theme, and readiness checklist data stored in this browser.",
    "- Screenshot mode preference, when enabled, hides local testing details in the interface for App Store screenshots.",
    "",
    "AI processing:",
    "- When analysis is used, submitted images and scan context are sent to the backend and then to Google Gemini for processing.",
    "- The Gemini API key is kept on the backend and is not embedded in the frontend.",
    "",
    "Storage:",
    "- Scan history, known parts, projects, and preferences are stored locally in the browser unless exported or deleted.",
    "- Full local backup export/import and local deletion controls are available in Settings.",
    "",
    "Potential App Store privacy label areas to verify before submission:",
    "- User Content: photos and text entered for scan analysis.",
    "- Identifiers: anonymous install ID if retained in production.",
    "- Usage Data: scan counts, request limits, and diagnostic usage counters.",
    "- Diagnostics: app/server version and error context if support diagnostics are collected.",
    "",
    "Not currently included unless added later:",
    "- Accounts, cloud sync, advertising tracking, contacts, location, payment data, or third-party analytics SDKs."
  ].join("\n");
}

function buildTestFlightText() {
  return [
    "TechSpec Scanner - TestFlight Submission Text",
    "",
    "Beta description:",
    "TechSpec Scanner is an AI-assisted tool for documenting and identifying mechanical components from photos. Testers can scan parts, review suggested identification details, export reports, and send feedback about accuracy, usability, and unclear results.",
    "",
    "What to test:",
    "Please scan 2-3 mechanical components, including one easy part and one difficult or poorly marked part. Check whether the component name, material clues, confidence, visible features, uncertainty, and recommended next photo are understandable. Send feedback from the result screen or beta feedback page.",
    "",
    "Beta access:",
    "Use the current private beta code. Do not publish the code publicly.",
    "",
    "Feedback:",
    `${latestHealth?.preflight?.publicBaseUrl || window.location.origin}/support/feedback.html`,
    "",
    "Review notes:",
    "The app sends user-selected mechanical component photos and context to a backend service. The backend stores the Gemini API key as an environment variable and forwards scan requests to Google Gemini. The frontend does not contain the API key. AI results are suggestions only and the app tells users to verify with measurements, markings, manufacturer documentation, and engineering judgment."
  ].join("\n");
}

function buildStoreListingText() {
  return [
    "TechSpec Scanner - App Store Listing",
    "",
    "Name:",
    "TechSpec Scanner",
    "",
    "Subtitle:",
    "AI component identification",
    "",
    "Promotional text:",
    "Scan mechanical components, review AI-assisted evidence, add technician notes, and export structured reports.",
    "",
    "Short description:",
    "TechSpec Scanner helps technicians and makers identify mechanical and industrial components from photos. Capture guided views, add measurements or context, review visible evidence and uncertainty, save known parts locally, and export reports for documentation.",
    "",
    "Key features:",
    "- Guided scan slots for overview, markings, side view, and scale reference.",
    "- AI-assisted component identification through a backend-protected Gemini API key.",
    "- Confidence, visible features, missing evidence, alternatives, and recommended verification checks.",
    "- Technician notes, manual corrections, local known-parts library, and scan evaluation log.",
    "- PDF, JSON, CSV, and local backup exports.",
    "- English/German interface with French/Spanish AI-language scaffolding, light/dark/workshop appearance, and local-first records.",
    "",
    "Important disclaimer:",
    "AI results can be incomplete or incorrect. Verify results with measurements, markings, manufacturer documentation, and engineering judgment before using them for safety-critical, purchasing, repair, or design decisions.",
    "",
    "Suggested keywords:",
    "mechanical,scanner,parts,components,maintenance,engineering,workshop,bearing,fastener,inspection,documentation,AI",
    "",
    "Support URL:",
    latestHealth?.preflight?.publicBaseUrl ? `${latestHealth.preflight.publicBaseUrl}/support/` : "Replace with final HTTPS support URL.",
    "",
    "Privacy URL:",
    latestHealth?.preflight?.publicBaseUrl ? `${latestHealth.preflight.publicBaseUrl}/support/privacy.html` : "Replace with final HTTPS privacy policy URL.",
    "",
    "Beta guide URL:",
    latestHealth?.preflight?.publicBaseUrl ? `${latestHealth.preflight.publicBaseUrl}/support/beta.html` : "Replace with final HTTPS beta guide URL."
  ].join("\n");
}

function buildProductionEnvTemplate() {
  const publicBaseUrl = latestHealth?.preflight?.publicBaseUrl || window.location.origin;
  return [
    "# TechSpec Scanner production backend environment",
    "# Do not paste real secrets into frontend files or public repositories.",
    "",
    "PORT=3000",
    "APP_MODE=production",
    `PUBLIC_BASE_URL=${publicBaseUrl}`,
    "SUPPORT_EMAIL=support@techspecscanner.com",
    `SUPPORT_WEBSITE=${publicBaseUrl}/support/`,
    `SUPPORT_BETA_GUIDE_URL=${publicBaseUrl}/support/beta.html`,
    `SUPPORT_PRIVACY_URL=${publicBaseUrl}/support/privacy.html`,
    `SUPPORT_PRIVACY_CHOICES_URL=${publicBaseUrl}/support/privacy-choices.html`,
    `SUPPORT_TERMS_URL=${publicBaseUrl}/support/terms.html`,
    `SUPPORT_LEGAL_URL=${publicBaseUrl}/support/legal.html`,
    `SUPPORT_NOTICES_URL=${publicBaseUrl}/support/notices.html`,
    `SUPPORT_FEEDBACK_URL=${publicBaseUrl}/support/feedback.html`,
    "PUBLISHER_NAME=TechSpec Scanner",
    "PRIVACY_PUBLICATION_DATE=2026-06-07",
    "GEMINI_API_KEY=replace_with_production_secret_in_host_dashboard",
    "BETA_ACCESS_CODE=private_beta_code_if_beta_is_enabled",
    "FEEDBACK_ADMIN_CODE=private_owner_only_feedback_code",
    "GEMINI_FAST_MODEL=gemini-3.5-flash-lite",
    "GEMINI_STRONG_MODEL=gemini-3.8-flash",
    "DAILY_SCAN_LIMIT=500",
    "MONTHLY_SCAN_LIMIT=10000",
    "DAILY_WARNING_LIMIT=400",
    "MONTHLY_WARNING_LIMIT=8000",
    "INSTALL_DAILY_SCAN_LIMIT=25",
    "INSTALL_MONTHLY_SCAN_LIMIT=250",
    "INSTALL_DAILY_WARNING_LIMIT=20",
    "INSTALL_MONTHLY_WARNING_LIMIT=200",
    "RATE_LIMIT_WINDOW_MS=60000",
    "RATE_LIMIT_MAX_REQUESTS=12",
    "MAX_ANALYZE_BODY_BYTES=14680064",
    "MAX_IMAGE_BASE64_CHARS=6500000",
    "AUTOMATION_FEEDBACK_WEBHOOK_URL=",
    "AUTOMATION_WEBHOOK_SECRET=",
    "AUTOMATION_WEBHOOK_TIMEOUT_MS=2500"
  ].join("\n");
}

function buildSupportConfigTemplate() {
  const publicBaseUrl = latestHealth?.preflight?.publicBaseUrl || window.location.origin;
  const today = new Date().toISOString().slice(0, 10);
  return [
    "window.TechSpecSupport = {",
    '  appName: "TechSpec Scanner",',
    '  publisherName: "TechSpec Scanner",',
    '  supportEmail: "support@techspecscanner.com",',
    `  supportWebsite: "${publicBaseUrl}/support/",`,
    `  betaGuideUrl: "${publicBaseUrl}/support/beta.html",`,
    `  privacyUrl: "${publicBaseUrl}/support/privacy.html",`,
    `  privacyChoicesUrl: "${publicBaseUrl}/support/privacy-choices.html",`,
    `  termsUrl: "${publicBaseUrl}/support/terms.html",`,
    `  legalUrl: "${publicBaseUrl}/support/legal.html",`,
    `  noticesUrl: "${publicBaseUrl}/support/notices.html",`,
    `  feedbackUrl: "${publicBaseUrl}/support/feedback.html",`,
    `  publicationDate: "${today}"`,
    "};"
  ].join("\n");
}

function buildReleaseChecklistText() {
  const readiness = getReadiness();
  const readinessLines = elements.readinessInputs.map(input => {
    const label = input.nextElementSibling?.textContent || input.dataset.readiness;
    return `- [${readiness[input.dataset.readiness] ? "x" : " "}] ${label}`;
  });
  const blockers = getReleaseBlockers();
  const blockerLines = blockers.length
    ? blockers.map(blocker => `- [ ] ${blocker}`)
    : ["- [x] No obvious release blockers detected in the local checklist."];
  return [
    "# TechSpec Scanner Release Checklist",
    "",
    `Generated: ${new Date().toLocaleString()}`,
    `App build: ${appBuildVersion}`,
    `Backend: ${elements.backendStatus?.textContent || t("backendOffline")}`,
    `Testing URL: ${getPreferredLocalAccessUrl() || window.location.origin}`,
    `Release blockers: ${blockers.length}`,
    "",
    "## Current Release Blockers",
    ...blockerLines,
    "",
    "## Readiness",
    ...readinessLines,
    "",
    "## Required Before Public Submission",
    "- [x] Support email is configured.",
    "- [x] Support, privacy, data choices, terms, and legal pages are published over HTTPS.",
    "- [x] Hosted support metadata is configured.",
    "- [ ] Confirm final publisher/business name.",
    "- [ ] Confirm App Store privacy labels match actual production behavior.",
    "- [ ] Confirm Google Cloud billing alerts and Gemini quotas are active.",
    "- [ ] Confirm API key restrictions and key rotation process.",
    "- [ ] Confirm FEEDBACK_ADMIN_CODE is configured and owner-only.",
    "- [ ] Export and review beta feedback before App Store submission.",
    "- [ ] Confirm individual feedback deletion works for deletion requests.",
    "- [ ] Confirm Terms of Use if paid plans, accounts, or subscriptions are added.",
    "- [ ] Capture final App Store screenshots from the production build.",
    "- [ ] Test scanning, report export, backup export/import, local deletion, language switch, and light/dark/workshop appearance on iPhone.",
    "- [ ] Verify all AI disclaimers and acknowledgement flow on a fresh install.",
    "",
    "## Production Backend",
    "- [x] Backend is deployed to an HTTPS host.",
    "- [x] Gemini API key is stored as a server-side secret.",
    "- [x] Request body limits, rate limits, and daily/monthly limits are enabled.",
    "- [ ] Confirm production monitoring and billing alerts.",
    "- [ ] Test Gemini auth, quota, network, server, and invalid image error paths.",
    "",
    "## TestFlight Draft",
    buildTestFlightText(),
    "",
    "## App Store Review Notes",
    buildReviewNotesText()
  ].join("\n");
}

function exportAllLocalData() {
  const payload = {
    app: "TechSpec Scanner",
    type: "local-backup",
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      history: getHistory(),
      knownParts: getDatabase(),
      projects: getProjects(),
      selectedProjectId: localStorage.getItem(selectedProjectKey) || "general",
      testLog: getTestLog(),
      readiness: getReadiness(),
      language: getLanguage(),
      theme: getTheme(),
      screenshotMode: getScreenshotMode(),
      installId: getInstallId(),
      safetyAcknowledgement: getSafetyAcknowledgement()
    }
  };
  downloadJson(payload, `techspec-scanner-backup-${dateStamp()}.json`);
  showToast(t("backupExported"));
}

function importAllLocalData(payload) {
  if (!payload || payload.type !== "local-backup" || !payload.data || typeof payload.data !== "object") {
    throw new Error("Invalid backup.");
  }

  const data = payload.data;
  localStorage.setItem(historyKey, JSON.stringify(Array.isArray(data.history) ? data.history.slice(0, maxHistoryItems) : []));
  localStorage.setItem(databaseKey, JSON.stringify(Array.isArray(data.knownParts) ? data.knownParts.slice(0, 120) : []));
  const projects = normalizeImportedProjects(data.projects);
  localStorage.setItem(projectKey, JSON.stringify(projects));
  const selectedProject = projects.some(project => project.id === data.selectedProjectId) ? data.selectedProjectId : projects[0].id;
  localStorage.setItem(selectedProjectKey, selectedProject);
  localStorage.setItem(testLogKey, JSON.stringify(Array.isArray(data.testLog) ? data.testLog.slice(0, maxTestLogItems) : []));
  localStorage.setItem(readinessKey, JSON.stringify(data.readiness && typeof data.readiness === "object" ? data.readiness : {}));

  if (translations[data.language]) {
    localStorage.setItem(languageKey, data.language);
  }
  if (["dark", "light", "workshop"].includes(data.theme)) {
    localStorage.setItem(themeKey, data.theme);
  }
  localStorage.setItem(screenshotModeKey, data.screenshotMode ? "1" : "0");
  if (typeof data.installId === "string" && data.installId.startsWith("ts-")) {
    localStorage.setItem(installIdKey, data.installId.slice(0, 80));
  }
  if (data.safetyAcknowledgement?.acceptedAt) {
    localStorage.setItem(safetyAckKey, JSON.stringify(data.safetyAcknowledgement));
  } else {
    localStorage.removeItem(safetyAckKey);
  }

  elements.languageSelect.value = getLanguage();
  elements.themeSelect.value = getTheme();
  elements.screenshotModeToggle.checked = getScreenshotMode();
  applyTheme();
  applyScreenshotMode();
  applyLanguage();
  refreshLocalDataViews();
}

function normalizeImportedProjects(value) {
  const incoming = Array.isArray(value) ? value : [];
  const cleaned = incoming
    .filter(project => project && typeof project === "object" && typeof project.id === "string" && typeof project.name === "string")
    .map(project => ({
      id: project.id.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80) || createProjectId(project.name),
      name: project.name.trim().slice(0, 80) || "Project",
      createdAt: project.createdAt || new Date().toISOString()
    }));

  if (!cleaned.some(project => project.id === "general")) {
    cleaned.unshift({ id: "general", name: "General", createdAt: new Date().toISOString() });
  }

  const seen = new Set();
  return cleaned.filter(project => {
    if (seen.has(project.id)) return false;
    seen.add(project.id);
    return true;
  }).slice(0, 80);
}

function clearAllLocalData() {
  for (const key of [
    historyKey,
    databaseKey,
    projectKey,
    selectedProjectKey,
    testLogKey,
    readinessKey,
    languageKey,
    themeKey,
    screenshotModeKey,
    installIdKey,
    safetyAckKey
  ]) {
    localStorage.removeItem(key);
  }
  ensureDefaultProject();
  elements.languageSelect.value = getLanguage();
  elements.themeSelect.value = getTheme();
  elements.screenshotModeToggle.checked = getScreenshotMode();
  applyTheme();
  applyScreenshotMode();
  applyLanguage();
  renderInstallId();
}

function resetProjects() {
  localStorage.removeItem(projectKey);
  localStorage.removeItem(selectedProjectKey);
  ensureDefaultProject();
}

function refreshLocalDataViews() {
  renderProjects();
  renderHistory();
  renderDatabase();
  renderReports();
  renderTestLog();
  renderReadiness();
  renderStorageStatus();
  renderSafetyAckStatus();
  renderInstallId();
  renderAppDiagnostics();
  updateReleaseBlockers();
  renderMatches();
}

function applyTheme() {
  const theme = getTheme();
  document.documentElement.dataset.theme = theme;
  const themeColors = {
    light: "#f4f5f2",
    dark: "#050b16",
    workshop: "#000000"
  };
  document.querySelector("meta[name='theme-color']")?.setAttribute("content", themeColors[theme] || themeColors.light);
}

function t(key, replacements = {}) {
  const dictionary = translations[getLanguage()] || translations.en;
  let value = dictionary[key] || translations.en[key] || key;
  for (const [name, replacement] of Object.entries(replacements)) {
    value = value.replaceAll(`{${name}}`, String(replacement));
  }
  return value;
}

function applyLanguage() {
  document.documentElement.lang = getLanguage();
  for (const element of document.querySelectorAll("[data-i18n]")) {
    element.textContent = t(element.dataset.i18n);
  }
  if (elements.safetyTermsLink) {
    elements.safetyTermsLink.href = TERMS_URLS[getLanguage()] || TERMS_URLS.en;
  }
  for (const element of document.querySelectorAll("[data-i18n-placeholder]")) {
    element.placeholder = t(element.dataset.i18nPlaceholder);
  }
  for (const element of document.querySelectorAll("[data-i18n-label]")) {
    const textNode = Array.from(element.childNodes).find(node => node.nodeType === Node.TEXT_NODE);
    if (textNode) {
      textNode.textContent = t(element.dataset.i18nLabel);
    }
  }
  updateMeasurementPreset();
  updateScanQuality();
  updateDemoScanButton();
  paintResult();
  renderProjects();
  renderHistory();
  renderDatabase();
  renderReports();
  renderTestLog();
  renderStorageStatus();
  renderSafetyAckStatus();
  renderAppDiagnostics();
  renderUsage(latestHealth?.usage);
  updateReleaseBlockers();
}

function getScanMode() {
  return elements.scanMode.value || "auto";
}

function getPhotoChecklist() {
  return elements.checklistInputs
    .filter(input => input.checked)
    .map(input => input.value);
}

async function readApiPayload(response) {
  try {
    return await response.json();
  } catch {
    return {
      code: "INVALID_SERVER_RESPONSE",
      error: response.ok ? "" : "Server returned a non-JSON response."
    };
  }
}

function apiErrorMessage(payload = {}, status = 0) {
  const code = payload.code || "";
  const codeMap = {
    RATE_LIMITED: "errorRateLimited",
    SERVER_DAILY_LIMIT: "errorUsageLimit",
    SERVER_MONTHLY_LIMIT: "errorUsageLimit",
    DEVICE_DAILY_LIMIT: "errorUsageLimit",
    DEVICE_MONTHLY_LIMIT: "errorUsageLimit",
    USAGE_LIMIT_REACHED: "errorUsageLimit",
    REQUEST_TOO_LARGE: "errorRequestTooLarge",
    IMAGE_TOO_LARGE: "errorImageTooLarge",
    UNSUPPORTED_IMAGE_TYPE: "errorUnsupportedImage",
    MISSING_IMAGE: "errorMissingImage",
    INVALID_JSON: "errorInvalidRequest",
    CODE_ATTEMPTS_LOCKED: "errorCodeLocked",
    GEMINI_AUTH: "errorGeminiAuth",
    GEMINI_QUOTA_OR_RATE_LIMIT: "errorGeminiQuota",
    GEMINI_NETWORK: "errorGeminiNetwork",
    GEMINI_SERVER_ERROR: "errorGeminiServer",
    GEMINI_TIMEOUT: "errorGeminiServer",
    GEMINI_EMPTY_RESPONSE: "errorGeminiResponse",
    GEMINI_INVALID_JSON: "errorGeminiResponse",
    GEMINI_BAD_REQUEST: "errorInvalidRequest"
  };
  if (codeMap[code]) return t(codeMap[code]);
  if (status === 413) return t("errorRequestTooLarge");
  if (status === 429) return t("errorRateLimited");
  if (code.startsWith("GEMINI_") || code === "AI_NOT_CONFIGURED") return t("errorGeminiAuth");
  if (status >= 500) return t("errorGeminiServer");
  return payload.error || t("analysisFailed");
}

function getMeasurements() {
  const values = {};
  for (const input of elements.measurementInputs) {
    const value = input.value.trim();
    if (value) values[input.dataset.measure] = value;
  }
  return values;
}

function updateMeasurementPreset() {
  const mode = getScanMode();
  const suggested = new Set(measurementPresetMap[mode] || measurementPresetMap.auto);
  const hintsByLanguage = {
    en: measurementPresetText,
    de: measurementPresetTextDe,
    fr: measurementPresetTextFr,
    es: measurementPresetTextEs
  };
  const hints = hintsByLanguage[getLanguage()] || measurementPresetText;
  const labels = measurementLabelText[getLanguage()] || measurementLabelText.en;

  for (const label of elements.measurementLabels) {
    label.classList.toggle("is-suggested", suggested.has(label.dataset.measureLabel));
    const textNode = Array.from(label.childNodes).find(node => node.nodeType === Node.TEXT_NODE);
    if (textNode && labels[label.dataset.measureLabel]) {
      textNode.textContent = labels[label.dataset.measureLabel];
    }
  }

  if (elements.measurementHint) {
    elements.measurementHint.textContent = hints[mode] || hints.auto;
  }
}

function updateScanQuality() {
  if (!elements.scanQualityList) return;

  const slots = new Set(preparedImages.map(image => image.slot));
  const measurements = getMeasurements();
  const checklist = new Set(getPhotoChecklist());
  const hasLowResolutionImage = preparedImages.some(image => Math.max(image.width || 0, image.height || 0) < minimumUsefulImageSide);
  const checks = [
    {
      label: t("slotOverview"),
      ok: slots.has("overview") || checklist.has("overview photo")
    },
    {
      label: t("slotMarkings"),
      ok: slots.has("markings") || checklist.has("markings close-up") || elements.notes.value.trim().length > 8
    },
    {
      label: t("slotScale"),
      ok: slots.has("scale") || checklist.has("scale or ruler reference") || Object.keys(measurements).length > 0
    },
    {
      label: t("slotSide"),
      ok: slots.has("side") || checklist.has("side view") || preparedImages.length > 1
    },
    {
      label: t("qualitySharpness"),
      ok: preparedImages.length > 0 && !hasLowResolutionImage
    }
  ];
  const completed = checks.filter(check => check.ok).length;
  renderScanSteps(slots, hasLowResolutionImage);

  elements.scanQualityList.replaceChildren();
  for (const check of checks) {
    const item = document.createElement("span");
    item.className = check.ok ? "is-done" : "";
    item.textContent = check.label;
    elements.scanQualityList.appendChild(item);
  }

  if (!preparedImages.length) {
    elements.scanQualityLabel.textContent = t("qualityNeedsPhoto");
    elements.scanQualityText.textContent = t("qualityNeedsPhotoText");
  } else if (hasLowResolutionImage) {
    elements.scanQualityLabel.textContent = t("qualityNeedsSharper");
    elements.scanQualityText.textContent = t("qualityNeedsSharperText", { size: minimumUsefulImageSide });
  } else if (completed <= 2) {
    elements.scanQualityLabel.textContent = t("qualityReady");
    elements.scanQualityText.textContent = t("qualityReadyText");
  } else if (completed <= 4) {
    elements.scanQualityLabel.textContent = t("qualityStrong");
    elements.scanQualityText.textContent = t("qualityStrongText");
  } else {
    elements.scanQualityLabel.textContent = t("qualityExcellent");
    elements.scanQualityText.textContent = t("qualityExcellentText");
  }
}

function renderScanSteps(slots, hasLowResolutionImage) {
  const label = document.querySelector("#scanStepsLabel");
  if (!label) return;
  const count = ["overview", "markings", "side", "scale"].filter(slot => slots.has(slot)).length;
  document.querySelectorAll(".scan-steps span").forEach((step, index) => step.classList.toggle("is-on", index < count));
  const status = !slots.has("overview")
    ? t("scanStepsMissing")
    : hasLowResolutionImage
      ? t("qualityNeedsSharper")
      : t("scanStepsReady");
  label.replaceChildren();
  const strong = document.createElement("b");
  strong.textContent = t("scanStepsCount", { count });
  label.append(strong, ` · ${status}`);
}

function getSelectedProjectName() {
  const project = getProjects().find(item => item.id === elements.projectSelect.value);
  return project?.name || "General";
}

function checkPhotoType(slot) {
  const value = slotChecklistMap[slot];
  const checkbox = elements.checklistInputs.find(input => input.value === value);
  if (checkbox) checkbox.checked = true;
}

function markSlotComplete(slot) {
  const card = elements.slotCards.find(item => item.dataset.slotCard === slot);
  if (card) card.classList.add("is-complete");
}

function resetPhotoInputs() {
  for (const input of elements.slotInputs) {
    input.value = "";
  }
  for (const card of elements.slotCards) {
    card.classList.remove("is-complete");
  }
  for (const checkbox of elements.checklistInputs) {
    checkbox.checked = false;
  }
}

function isHeicFile(file) {
  return /hei[cf]/i.test(file?.type || "") || /\.hei[cf]$/i.test(file?.name || "");
}

async function addImageFile(file, slot, label) {
  const heic = isHeicFile(file);
  if (!file.type.startsWith("image/") && !heic) {
    throw new Error(t("chooseImage"));
  }

  if (screenshotDemoActive) {
    screenshotDemoActive = false;
    updateDemoScanButton();
  }

  let prepared;
  const card = elements.slotCards.find(item => item.dataset.slotCard === slot);
  card?.classList.add("is-preparing");
  card?.setAttribute("aria-busy", "true");
  try {
    prepared = await prepareImage(file, slot, label);
  } catch (error) {
    // Most desktop browsers (e.g. Chrome on Windows) cannot open iPhone HEIC photos.
    if (heic) throw new Error(t("errorHeicBrowser"));
    throw error;
  } finally {
    card?.classList.remove("is-preparing");
    card?.removeAttribute("aria-busy");
  }
  preparedImages = preparedImages.filter(image => image.slot !== slot);
  preparedImages.push(prepared);
  preparedImages.sort((a, b) => slotOrder.indexOf(a.slot) - slotOrder.indexOf(b.slot));
  markSlotComplete(slot);
  checkPhotoType(slot);
  renderPreviews(preparedImages);
  elements.analyzeBtn.disabled = preparedImages.length === 0;
  updateScanQuality();
}

async function handlePaste(event) {
  const items = Array.from(event.clipboardData?.items || []);
  const files = Array.from(event.clipboardData?.files || []);
  const imageItem = items.find(item => item.type.startsWith("image/"));
  const clipboardFile = files.find(file => file.type.startsWith("image/"));
  if (!imageItem && !clipboardFile) return;

  event.preventDefault();
  event.stopPropagation();
  clearError();

  const file = clipboardFile || imageItem.getAsFile();
  if (!file) {
    showError(t("noImagePaste"));
    return;
  }

  const slot = choosePasteSlot();
  activePasteSlot = null;
  try {
    await addImageFile(file, slot, getSlotLabel(slot));
    showToast(t("pastedImage", { slot: getSlotLabel(slot) }));
  } catch (error) {
    showError(error.message || t("pasteFailed"));
  }
}

function choosePasteSlot() {
  if (activePasteSlot && slotOrder.includes(activePasteSlot)) return activePasteSlot;
  const used = new Set(preparedImages.map(image => image.slot));
  return slotOrder.find(slot => !used.has(slot)) || "overview";
}

function getSlotLabel(slot) {
  const labels = {
    overview: t("slotOverview"),
    markings: t("slotMarkings"),
    side: t("slotSide"),
    scale: t("slotScale")
  };
  return labels[slot] || slot;
}

// Saved scans keep only a small preview image. Full-size photos (often 300 KB+ each)
// quickly filled the ~5 MB browser storage, after which saving silently failed.

function createStoredThumbnail(sourceCanvas) {
  const scale = Math.min(1, storedPreviewMaxSide / Math.max(sourceCanvas.width, sourceCanvas.height));
  const thumbCanvas = document.createElement("canvas");
  thumbCanvas.width = Math.max(1, Math.round(sourceCanvas.width * scale));
  thumbCanvas.height = Math.max(1, Math.round(sourceCanvas.height * scale));
  thumbCanvas.getContext("2d").drawImage(sourceCanvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
  return thumbCanvas.toDataURL("image/jpeg", storedPreviewQuality);
}

function toStoredPreview(previewUrl) {
  if (!previewUrl) return "";
  return storedPreviewMap.get(previewUrl) || previewUrl;
}

// Writes a newest-first list to localStorage. If storage is full it first drops
// oversized old previews, then the oldest entries, and never throws.
// Returns "saved", "trimmed" or "failed".
function writeStoredList(key, items) {
  const tryWrite = list => {
    try {
      localStorage.setItem(key, JSON.stringify(list));
      return true;
    } catch {
      return false;
    }
  };

  if (tryWrite(items)) return "saved";

  let list = items.map((item, index) => index > 0 && typeof item?.previewUrl === "string" && item.previewUrl.length > oversizedStoredPreviewChars
    ? { ...item, previewUrl: "" }
    : item);
  if (tryWrite(list)) return "trimmed";

  while (list.length > 1) {
    list = list.slice(0, -1);
    if (tryWrite(list)) return "trimmed";
  }

  if (list.length === 1 && list[0]?.previewUrl && tryWrite([{ ...list[0], previewUrl: "" }])) return "trimmed";
  return "failed";
}

// Shrinks full-size previews that older app versions saved, so existing data frees up storage.
async function compactStoredPreviews() {
  for (const key of [historyKey, databaseKey, testLogKey]) {
    let items;
    try {
      items = JSON.parse(localStorage.getItem(key) || "[]");
    } catch {
      continue;
    }
    if (!Array.isArray(items)) continue;
    let changed = false;
    for (const item of items) {
      if (typeof item?.previewUrl !== "string" || item.previewUrl.length <= oversizedStoredPreviewChars) continue;
      try {
        const image = await loadImage(item.previewUrl);
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        canvas.getContext("2d").drawImage(image, 0, 0);
        item.previewUrl = createStoredThumbnail(canvas);
      } catch {
        item.previewUrl = "";
      }
      changed = true;
    }
    if (changed) writeStoredList(key, items);
  }
}

function reportStoredListResult(status) {
  if (status === "trimmed") showToast(t("storageFullWarning"));
  if (status === "failed") showError(t("storageSaveFailed"));
}

async function decodeImageForCanvas(file) {
  // createImageBitmap decodes off the main thread on most phones, so big camera
  // photos no longer freeze the page. Fall back to an <img> with an object URL.
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close?.() };
    } catch {
      // HEIC or older browsers: use the fallback below.
    }
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await loadImage(objectUrl);
    return { source: image, width: image.naturalWidth || image.width, height: image.naturalHeight || image.height, release: () => URL.revokeObjectURL(objectUrl) };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

function canvasToJpegDataUrl(canvas, quality) {
  if (typeof canvas.toBlob !== "function") return Promise.resolve(canvas.toDataURL("image/jpeg", quality));
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (!blob) {
        resolve(canvas.toDataURL("image/jpeg", quality));
        return;
      }
      readFileAsDataUrl(blob).then(resolve, reject);
    }, "image/jpeg", quality);
  });
}

const nextFrame = () => new Promise(resolve => window.setTimeout(resolve, 0));

async function prepareImage(file, slot, slotLabel) {
  const decoded = await decodeImageForCanvas(file);

  // Higher resolution so the AI can read colour bands and small stamped text.
  const maxSide = slot === "markings" ? 2560 : 2048;
  const scale = Math.min(1, maxSide / Math.max(decoded.width, decoded.height));
  const width = Math.max(1, Math.round(decoded.width * scale));
  const height = Math.max(1, Math.round(decoded.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");
  context.drawImage(decoded.source, 0, 0, width, height);
  decoded.release();
  await nextFrame();

  const outputMimeType = "image/jpeg";
  const targetChars = slot === "markings" ? 3_000_000 : 2_400_000;
  let quality = slot === "markings" ? 0.88 : 0.84;
  let compressed = await canvasToJpegDataUrl(canvas, quality);
  while (compressed.length > targetChars && quality > 0.64) {
    quality = Math.max(0.64, quality - 0.1);
    compressed = await canvasToJpegDataUrl(canvas, quality);
  }

  const thumbUrl = createStoredThumbnail(canvas);
  storedPreviewMap.set(compressed, thumbUrl);

  return {
    slot,
    slotLabel,
    fileName: file.name || `${slotLabel} photo`,
    thumbUrl,
    mimeType: outputMimeType,
    imageBase64: compressed.split(",")[1],
    previewUrl: compressed,
    width,
    height,
    originalBytes: file.size || 0,
    compressedBytes: dataUrlByteLength(compressed),
    quality: Number(quality.toFixed(2))
  };
}

function renderSlotPhotos(images) {
  for (const card of elements.slotCards) {
    const image = images.find(item => item.slot === card.dataset.slotCard);
    card.querySelector(".slot-remove")?.remove();
    if (image?.previewUrl) {
      card.style.setProperty("--slot-photo", `url("${image.previewUrl}")`);
      card.classList.add("has-photo");
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "slot-remove";
      remove.setAttribute("aria-label", t("photoRemove"));
      remove.title = t("photoRemove");
      remove.textContent = "×";
      remove.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        removeImage(card.dataset.slotCard);
      });
      card.appendChild(remove);
    } else {
      card.style.removeProperty("--slot-photo");
      card.classList.remove("has-photo");
    }
  }
}

function renderPreviews(images) {
  renderSlotPhotos(images);
  elements.previewGrid.replaceChildren();
  if (!images.length) {
    elements.previewWrap.classList.add("is-hidden");
    return;
  }

  for (const image of images) {
    const item = document.createElement("figure");
    const img = document.createElement("img");
    const caption = document.createElement("figcaption");
    const title = document.createElement("strong");
    const details = document.createElement("small");
    img.src = image.previewUrl;
    img.alt = `${image.slotLabel} component photo`;
    img.classList.add("is-zoomable");
    img.title = t("photoViewerOpen");
    img.addEventListener("click", () => openPhotoViewer(image.previewUrl, image.slotLabel));
    title.textContent = image.slotLabel;
    details.textContent = t("imageOptimized", {
      width: image.width || "?",
      height: image.height || "?",
      size: formatBytes(image.compressedBytes || 0)
    });
    caption.append(title, details);
    const actions = document.createElement("div");
    actions.className = "preview-actions";
    const replace = document.createElement("button");
    replace.type = "button";
    replace.className = "preview-action";
    replace.textContent = t("photoReplace");
    replace.addEventListener("click", () => replaceImage(image.slot));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "preview-action is-danger";
    remove.textContent = t("photoRemove");
    remove.addEventListener("click", () => removeImage(image.slot));
    actions.append(replace, remove);
    item.append(img, caption, actions);
    elements.previewGrid.appendChild(item);
  }

  elements.previewWrap.classList.remove("is-hidden");
}

document.querySelector("#removeAllPhotosBtn")?.addEventListener("click", removeAllImages);

// Full-screen photo view: tap to toggle 1:1 zoom, Esc / button / backdrop closes.
function openPhotoViewer(url, caption = "") {
  if (!url) return;
  closePhotoViewer();
  const overlay = document.createElement("div");
  overlay.id = "photoViewer";
  overlay.className = "photo-viewer";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  const close = document.createElement("button");
  close.type = "button";
  close.className = "photo-viewer-close";
  close.setAttribute("aria-label", t("photoViewerClose"));
  close.textContent = "×";
  const stage = document.createElement("div");
  stage.className = "photo-viewer-stage";
  const img = document.createElement("img");
  img.src = url;
  img.alt = caption;
  stage.appendChild(img);
  const hint = document.createElement("p");
  hint.className = "photo-viewer-hint";
  hint.textContent = [caption, t("photoViewerHint")].filter(Boolean).join(" · ");
  overlay.append(close, stage, hint);
  img.addEventListener("click", event => {
    event.stopPropagation();
    overlay.classList.toggle("is-zoomed");
  });
  close.addEventListener("click", closePhotoViewer);
  overlay.addEventListener("click", event => {
    if (event.target === overlay || event.target === stage) closePhotoViewer();
  });
  document.addEventListener("keydown", photoViewerKeydown);
  document.body.appendChild(overlay);
  document.body.classList.add("has-photo-viewer");
  close.focus();
}

function closePhotoViewer() {
  document.querySelector("#photoViewer")?.remove();
  document.body.classList.remove("has-photo-viewer");
  document.removeEventListener("keydown", photoViewerKeydown);
}

function photoViewerKeydown(event) {
  if (event.key === "Escape") closePhotoViewer();
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error(t("imageReadFailed")));
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(t("imageLoadFailed")));
    image.src = src;
  });
}

function dataUrlByteLength(value) {
  const base64 = String(value || "").split(",")[1] || "";
  return Math.round((base64.length * 3) / 4);
}

function formatBytes(bytes) {
  const value = Number(bytes || 0);
  if (value >= 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  if (value >= 1024) return `${Math.round(value / 1024)} KB`;
  return `${value} B`;
}

function loadScreenshotDemo() {
  clearError();
  if (screenshotDemoActive) {
    clearScreenshotDemo();
    return;
  }

  resetPhotoInputs();
  const previewUrl = createDemoComponentImage();
  preparedImages = [{
    slot: "overview",
    slotLabel: getSlotLabel("overview"),
    mimeType: "image/png",
    imageBase64: previewUrl.split(",")[1],
    previewUrl,
    width: 1200,
    height: 820,
    originalBytes: dataUrlByteLength(previewUrl),
    compressedBytes: dataUrlByteLength(previewUrl),
    quality: 1
  }];
  markSlotComplete("overview");
  checkPhotoType("overview");
  elements.notes.value = getLanguage() === "de"
    ? "Demo für App-Store-Screenshots: Lagergehäuse einer Förderanlage, Markierungen und Maße müssen in der Praxis geprüft werden."
    : "Demo for App Store screenshots: conveyor bearing housing, markings and dimensions must be verified in real use.";
  elements.scanMode.value = "bearing";
  updateMeasurementPreset();
  renderPreviews(preparedImages);
  elements.analyzeBtn.disabled = false;
  updateScanQuality();
  renderResult(buildScreenshotDemoResult(), "demo", [previewUrl], {
    scanId: "TS-DEMO-SCREENSHOT",
    projectId: "general",
    projectName: "Demo",
    verificationStatus: "needs-measurement",
    technicianNotes: getLanguage() === "de"
      ? "Demo-Datensatz für Screenshots. Nicht als reale Identifikation verwenden."
      : "Demo record for screenshots. Do not use as a real identification."
  });
  screenshotDemoActive = true;
  updateDemoScanButton();
  showToast(t("demoScanLoaded"));
}

function clearScreenshotDemo() {
  clearError();
  preparedImages = [];
  latestResult = null;
  editingKnownPartId = null;
  screenshotDemoActive = false;
  elements.notes.value = "";
  elements.question.value = "";
  elements.scanMode.value = "auto";
  resetPhotoInputs();
  fillVerificationChecklist({});
  fillCorrectionFields({});
  fillEvaluation(null);
  fillMeasurements({});
  elements.verificationStatus.value = "unverified";
  elements.resultNotes.value = "";
  updateMeasurementPreset();
  renderPreviews(preparedImages);
  elements.analyzeBtn.disabled = true;
  elements.loadingState.classList.add("is-hidden");
  elements.resultCard.classList.add("is-hidden");
  elements.emptyState.classList.remove("is-hidden");
  elements.matchesPanel.classList.add("is-hidden");
  exitResultView();
  setEditMode(false);
  updateScanQuality();
  updateDemoScanButton();
  showToast(t("demoScanCleared"));
}

function updateDemoScanButton() {
  if (!elements.demoScanBtn) return;
  const key = screenshotDemoActive ? "clearDemoScan" : "loadDemoScan";
  elements.demoScanBtn.dataset.i18n = key;
  elements.demoScanBtn.textContent = t(key);
}

function buildScreenshotDemoResult() {
  if (getLanguage() === "de") {
    return {
      componentName: "Stehlagergehäuse mit Einsatzlager",
      detectedCategory: "Lagerbaugruppe",
      componentFamily: "Gehäuselager",
      category: "Bearing assembly",
      evidenceSummary: "Die Bauform zeigt ein geteiltes Gehäuse mit zentraler Wellenbohrung, Befestigungsflächen und sichtbarem Einsatzlager. Exakte Teilenummer und Größe sind ohne lesbare Markierung und Messwerte nicht sicher bestimmbar.",
      likelyFunction: "Führt und stützt eine rotierende Welle in einer Förder- oder Maschinenbaugruppe.",
      visibleFeatures: ["Gehäuseform mit Montageflächen", "Zentrale Lagerbohrung", "Angedeutete Schraubpunkte", "Technische Demo-Grafik statt reales Foto"],
      possibleMaterial: "Wahrscheinlich Grauguss oder Stahlguss für das Gehäuse, Lagerstahl für das Einsatzlager.",
      possibleStandardOrPartNumber: "Nicht aus der Demo-Grafik bestimmbar.",
      markingsText: "Keine lesbaren Markierungen sichtbar.",
      measurementClues: ["Außendurchmesser, Bohrung und Gehäusebreite messen", "Lochabstand der Befestigung prüfen", "Wellen- und Lagerkennzeichnung ablesen"],
      likelyStandards: ["UC/UCP-Gehäuselagerfamilie möglich, aber nicht bestätigt"],
      identificationAlternatives: ["Flanschlager oder Sonderlagergehäuse, falls Montageflächen anders ausgeführt sind"],
      recommendedChecks: ["Nahaufnahme der Markierung aufnehmen", "Bohrung und Lochabstand messen", "Herstellerdokumentation vergleichen"],
      missingEvidence: ["Reales Foto", "Lesbare Markierung", "Maße", "Herstellerangabe"],
      confidence: 0.72,
      uncertaintyWarnings: ["Demo-Datensatz für Screenshots", "Keine exakte Teilenummer ohne reale Markierungen"],
      recommendedNextPhoto: "Scharfe Nahaufnahme der seitlichen Markierung und ein Foto mit Lineal aufnehmen."
    };
  }

  return {
    componentName: "Pillow block bearing housing",
    detectedCategory: "Bearing assembly",
    componentFamily: "Mounted bearing",
    category: "Bearing assembly",
    evidenceSummary: "The shape suggests a mounted bearing housing with a central shaft bore, base mounting surfaces, and an insert bearing. Exact part number and size cannot be confirmed without readable markings and measurements.",
    likelyFunction: "Supports and locates a rotating shaft in a conveyor or machine assembly.",
    visibleFeatures: ["Housing form with mounting base", "Central bearing bore", "Suggested bolt mounting points", "Technical demo graphic rather than a real photo"],
    possibleMaterial: "Likely cast iron or cast steel housing with bearing steel insert.",
    possibleStandardOrPartNumber: "Not discernible from the demo graphic.",
    markingsText: "No readable markings visible.",
    measurementClues: ["Measure bore, housing width, and mounting-hole spacing", "Check shaft diameter", "Read bearing and housing markings"],
    likelyStandards: ["UC/UCP mounted bearing family possible, not confirmed"],
    identificationAlternatives: ["Flange bearing or custom bearing housing if mounting surfaces differ"],
    recommendedChecks: ["Take a close-up of markings", "Measure bore and mounting-hole spacing", "Compare with manufacturer documentation"],
    missingEvidence: ["Real photo", "Readable marking", "Dimensions", "Manufacturer information"],
    confidence: 0.72,
    uncertaintyWarnings: ["Demo record for screenshots", "No exact part number without real markings"],
    recommendedNextPhoto: "Take a sharp close-up of side markings and one photo with a ruler."
  };
}

function createDemoComponentImage() {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 820;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, 1200, 820);
  gradient.addColorStop(0, "#eef7ff");
  gradient.addColorStop(1, "#dbeafe");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#102033";
  ctx.font = "700 42px Arial";
  ctx.fillText("TechSpec Scanner Demo", 58, 82);
  ctx.fillStyle = "#5a6b7d";
  ctx.font = "24px Arial";
  ctx.fillText("Mounted bearing housing - screenshot sample", 58, 120);

  ctx.save();
  ctx.translate(600, 430);
  ctx.fillStyle = "#7d8fa4";
  ctx.strokeStyle = "#26384c";
  ctx.lineWidth = 14;
  roundRect(ctx, -360, 80, 720, 135, 28);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#9aa9b8";
  roundRect(ctx, -245, -165, 490, 325, 80);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 128, 0, Math.PI * 2);
  ctx.fillStyle = "#d8e2ec";
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 64, 0, Math.PI * 2);
  ctx.fillStyle = "#f8fbff";
  ctx.fill();
  ctx.stroke();

  for (const x of [-250, 250]) {
    ctx.beginPath();
    ctx.arc(x, 148, 38, 0, Math.PI * 2);
    ctx.fillStyle = "#eef7ff";
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = "#1d4ed8";
  ctx.font = "700 24px Arial";
  ctx.fillText("Visible clues", 58, 650);
  ctx.fillStyle = "#26384c";
  ctx.font = "22px Arial";
  ["central bore", "mounting base", "bearing housing geometry", "dimensions still required"].forEach((text, index) => {
    ctx.fillText(`- ${text}`, 58, 690 + index * 30);
  });

  return canvas.toDataURL("image/png");
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function renderResult(result, source, previewUrls = [], meta = {}) {
  latestResult = {
    result: normalizeResult(result),
    source,
    previewUrls,
    scanId: meta.scanId || createScanId(),
    projectId: meta.projectId || elements.projectSelect.value,
    projectName: meta.projectName || getSelectedProjectName(),
    measurements: meta.measurements || {},
    verificationChecklist: meta.verificationChecklist || {},
    verificationStatus: meta.verificationStatus || "unverified",
    technicianNotes: meta.technicianNotes || "",
    evaluation: meta.evaluation || null
  };
  editingKnownPartId = meta.knownPartId || null;
  elements.verificationStatus.value = meta.verificationStatus || "unverified";
  elements.resultNotes.value = meta.technicianNotes || "";
  fillVerificationChecklist(latestResult.verificationChecklist);
  fillCorrectionFields(latestResult.result);
  fillEvaluation(latestResult.evaluation);
  fillMeasurements(latestResult.measurements);
  updateScanQuality();
  if (latestResult.projectId && Array.from(elements.projectSelect.options).some(option => option.value === latestResult.projectId)) {
    elements.projectSelect.value = latestResult.projectId;
    localStorage.setItem(selectedProjectKey, latestResult.projectId);
  }

  elements.emptyState.classList.add("is-hidden");
  elements.resultCard.classList.remove("is-hidden");
  elements.resultSource.textContent = aiSourceLabel(source);
  setEditMode(false);
  paintResult();
  renderMatches();
  enterResultView({ hasResult: true });
}

function paintResult() {
  if (!latestResult) return;
  const result = latestResult.result;
  elements.componentName.textContent = result.componentName || t("unknownComponent");
  elements.category.textContent = result.detectedCategory || result.category || t("uncategorized");
  const confidence = scanConfidence(result.confidence);
  elements.confidenceValue.textContent = `${Math.round(confidence * 100)}%`;
  elements.confidenceValue.parentElement.classList.toggle("is-low", confidence < 0.55);
  elements.confidenceValue.parentElement.classList.toggle("is-medium", confidence >= 0.55 && confidence < 0.78);
  elements.confidenceValue.parentElement.classList.toggle("is-high", confidence >= 0.78);
  elements.likelyFunction.textContent = result.likelyFunction || t("notEnoughEvidence");
  elements.possibleMaterial.textContent = result.possibleMaterial || t("unknown");
  elements.partNumber.textContent = result.possibleStandardOrPartNumber || t("notVisible");
  elements.markingsText.textContent = result.markingsText || t("noReadableMarkings");
  elements.componentFamily.textContent = result.componentFamily || result.category || t("unknown");
  elements.evidenceSummary.textContent = result.evidenceSummary || t("noEvidenceSummary");
  elements.nextPhoto.textContent = result.recommendedNextPhoto || t("sharperPhoto");
  renderConfidenceExplanation(result);

  renderList(elements.featuresList, result.visibleFeatures);
  renderList(elements.measurementList, result.measurementClues);
  renderList(elements.standardsList, result.likelyStandards);
  renderList(elements.alternativesList, result.identificationAlternatives);
  renderList(elements.checksList, result.recommendedChecks);
  renderList(elements.warningsList, result.uncertaintyWarnings);
  renderList(elements.missingList, result.missingEvidence);
  paintExpertSections(result);
  paintResultTop(result, confidence);
}

function paintResultTop(result, confidence) {
  const name = document.querySelector("#resultTopName");
  if (!name) return;
  const percent = Math.round(confidence * 100);
  name.textContent = elements.componentName.textContent;
  name.classList.toggle("is-long", name.textContent.length > 38);
  document.querySelector("#resultTopCategory").textContent = elements.category.textContent;
  document.querySelector("#resultRingValue").textContent = `${percent}%`;
  const ring = document.querySelector("#resultRing");
  ring.style.setProperty("--value", String(percent));
  ring.classList.toggle("is-low", confidence < 0.55);
  const top = document.querySelector("#resultTop");
  const photo = toArray(latestResult?.previewUrls).find(url => typeof url === "string" && url);
  if (top) {
    top.dataset.photo = photo || "";
    if (!top.dataset.viewerBound) {
      top.dataset.viewerBound = "1";
      top.addEventListener("click", event => {
        if (!top.dataset.photo || event.target.closest("button, a, input, select, textarea")) return;
        openPhotoViewer(top.dataset.photo, document.querySelector("#resultTopName")?.textContent || "");
      });
    }
    top.classList.toggle("has-photo", Boolean(photo));
    if (photo) top.style.setProperty("--result-photo", `url("${photo.replace(/"/g, "%22")}")`);
    else top.style.removeProperty("--result-photo");
  }
  const time = document.querySelector("#resultTime");
  if (time) {
    const scan = getHistory().find(item => item.scanId === latestResult?.scanId);
    const date = scan?.createdAt ? new Date(scan.createdAt) : new Date();
    time.textContent = date.toLocaleTimeString(getLanguage(), { hour: "2-digit", minute: "2-digit" });
  }
  const facts = [];
  const partNumber = String(result.possibleStandardOrPartNumber || "").trim();
  if (partNumber && partNumber.length <= 24) facts.push([t("factPartNumber"), partNumber]);
  const checks = toArray(result.recommendedChecks).length;
  if (checks) facts.push(["", t(checks === 1 ? "factChecksOne" : "factChecks", { count: checks })]);
  const standards = toArray(result.likelyStandards).length;
  if (standards) facts.push(["", t(standards === 1 ? "factStandardsOne" : "factStandards", { count: standards })]);
  const container = document.querySelector("#resultFacts");
  container.replaceChildren();
  for (const [label, value] of facts) {
    const chip = document.createElement("span");
    if (label) chip.append(`${label} `);
    const strong = document.createElement("b");
    strong.textContent = value;
    chip.append(strong);
    container.appendChild(chip);
  }
}

function enterResultView({ hasResult }) {
  document.body.classList.add("is-result-view");
  document.body.classList.toggle("has-result", Boolean(hasResult));
  document.querySelectorAll("#resultJump [data-jump]").forEach((button, index) => button.classList.toggle("is-active", index === 0));
  if (window.matchMedia("(max-width: 820px)").matches) {
    window.scrollTo({ top: 0, behavior: "auto" });
  } else if (hasResult) {
    revealOnSmallScreen(elements.resultCard);
  }
}

function exitResultView() {
  document.body.classList.remove("is-result-view", "has-result");
  window.scrollTo({ top: 0, behavior: "auto" });
}

function jumpToResultSection(targetId, button) {
  const target = document.getElementById(targetId);
  if (!target) return;
  if (target.tagName === "DETAILS") target.open = true;
  document.querySelectorAll("#resultJump [data-jump]").forEach(item => item.classList.toggle("is-active", item === button));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const offset = (document.querySelector("#resultJump")?.offsetHeight || 0) + 12;
  const top = target === elements.resultCard ? 0 : target.getBoundingClientRect().top + window.scrollY - offset;
  window.scrollTo({ top, behavior: reduceMotion ? "auto" : "smooth" });
}

document.querySelector("#resultBackBtn")?.addEventListener("click", exitResultView);
document.querySelector("#resultJump")?.addEventListener("click", event => {
  const button = event.target.closest("[data-jump]");
  if (button) jumpToResultSection(button.dataset.jump, button);
});
document.addEventListener("click", event => {
  const button = event.target.closest("[data-goto-page]");
  if (button) showPage(button.dataset.gotoPage);
});

function emptyStateMarkup(titleKey, textKey, icon) {
  return `<div class="empty-row empty-state-card">
    <span class="empty-icon" aria-hidden="true"><svg class="ui-icon" viewBox="0 0 24 24">${icon}</svg></span>
    <strong>${escapeHtml(t(titleKey))}</strong>
    <span>${escapeHtml(t(textKey))}</span>
    <button class="primary-btn" type="button" data-goto-page="scan">${escapeHtml(t("startFirstScan"))}</button>
  </div>`;
}

function renderConfidenceExplanation(result) {
  if (!elements.confidencePanel || !elements.confidenceLabel || !elements.confidenceText || !elements.confidenceReasons) return;
  const confidence = scanConfidence(result.confidence);
  const reasonKeys = [];
  elements.confidenceLabel.textContent = t("confidenceExplanation");
  elements.confidenceText.textContent = result.isMechanicalComponent === false
    ? t("confidenceNotComponent")
    : confidence >= 0.78
    ? t("confidenceHigh")
    : confidence >= 0.55
      ? t("confidenceMedium")
      : t("confidenceLow");

  reasonKeys.push(isAiSource(latestResult?.source) ? "confidenceReasonGemini" : "confidenceReasonDemo");
  if (toArray(result.visibleFeatures).length) reasonKeys.push("confidenceReasonFeatures");
  if (Object.keys(getMeasurementsWithFallback(latestResult?.measurements || {})).length) reasonKeys.push("confidenceReasonMeasurements");
  if (toArray(result.uncertaintyWarnings).length) reasonKeys.push("confidenceReasonWarnings");
  if (toArray(result.missingEvidence).length) reasonKeys.push("confidenceReasonMissingEvidence");

  elements.confidenceReasons.replaceChildren();
  for (const key of [...new Set(reasonKeys)]) {
    const item = document.createElement("li");
    item.textContent = t(key);
    elements.confidenceReasons.appendChild(item);
  }
}

function normalizeResult(result) {
  return {
    componentName: result.componentName || "",
    detectedCategory: result.detectedCategory || result.category || "",
    componentFamily: result.componentFamily || "",
    category: result.category || "",
    evidenceSummary: result.evidenceSummary || "",
    likelyFunction: result.likelyFunction || "",
    possibleMaterial: result.possibleMaterial || "",
    possibleStandardOrPartNumber: result.possibleStandardOrPartNumber || "",
    markingsText: result.markingsText || "",
    recommendedNextPhoto: result.recommendedNextPhoto || "",
    confidence: scanConfidence(result.confidence),
    visibleFeatures: toArray(result.visibleFeatures),
    measurementClues: toArray(result.measurementClues),
    likelyStandards: toArray(result.likelyStandards),
    identificationAlternatives: toArray(result.identificationAlternatives),
    recommendedChecks: toArray(result.recommendedChecks),
    uncertaintyWarnings: toArray(result.uncertaintyWarnings),
    missingEvidence: toArray(result.missingEvidence),
    isMechanicalComponent: result.isMechanicalComponent !== false,
    directAnswer: result.directAnswer || "",
    technicalData: normalizeTechnicalData(result.technicalData),
    condition: result.condition || "",
    faultFindings: toArray(result.faultFindings),
    replacementPart: result.replacementPart || "",
    repairNotes: toArray(result.repairNotes)
  };
}

function normalizeTechnicalData(rows) {
  if (!Array.isArray(rows)) return [];
  return rows
    .filter(row => row && typeof row === "object" && String(row.property || "").trim() && String(row.value || "").trim())
    .map(row => ({
      property: String(row.property).trim(),
      value: String(row.value).trim(),
      basis: ["read", "decoded", "standard", "estimated"].includes(row.basis) ? row.basis : "estimated",
      note: String(row.note || "").trim()
    }));
}

function basisLabel(basis) {
  return t({ read: "basisRead", decoded: "basisDecoded", standard: "basisStandard", estimated: "basisEstimated" }[basis] || "basisEstimated");
}

function paintExpertSections(result) {
  const answer = document.querySelector("#directAnswer");
  if (!answer) return;
  answer.textContent = result.directAnswer || "";
  document.querySelector("#answerSection").classList.toggle("is-hidden", !result.directAnswer);

  const table = document.querySelector("#techDataTable");
  table.replaceChildren();
  for (const row of toArray(result.technicalData)) {
    const tr = document.createElement("tr");
    const th = document.createElement("th");
    th.textContent = row.property;
    const td = document.createElement("td");
    const value = document.createElement("b");
    value.textContent = row.value;
    const tag = document.createElement("span");
    tag.className = `basis-tag is-${row.basis}`;
    tag.textContent = basisLabel(row.basis);
    td.append(value, " ", tag);
    if (row.note) {
      const note = document.createElement("small");
      note.textContent = row.note;
      td.append(note);
    }
    tr.append(th, td);
    table.appendChild(tr);
  }
  document.querySelector("#techDataSection").classList.toggle("is-hidden", !toArray(result.technicalData).length);

  document.querySelector("#conditionText").textContent = result.condition || "";
  const faultList = document.querySelector("#faultList");
  renderList(faultList, result.faultFindings);
  faultList.classList.toggle("is-hidden", !toArray(result.faultFindings).length);
  document.querySelector("#replacementPart").textContent = result.replacementPart || "";
  document.querySelector("#replacementRow").classList.toggle("is-hidden", !result.replacementPart);
  document.querySelector("#conditionSection").classList.toggle(
    "is-hidden",
    !result.condition && !toArray(result.faultFindings).length && !result.replacementPart
  );

  renderList(document.querySelector("#repairList"), result.repairNotes);
  document.querySelector("#repairSection").classList.toggle("is-hidden", !toArray(result.repairNotes).length);
}

function toArray(value) {
  return Array.isArray(value) ? value.filter(Boolean) : [];
}

function setEditMode(isEditing) {
  editMode = isEditing;
  elements.resultCard.classList.toggle("is-editing", isEditing);
  elements.editResultBtn.classList.toggle("is-hidden", isEditing);
  elements.saveEditsBtn.classList.toggle("is-hidden", !isEditing);

  for (const element of editableTextElements()) {
    element.contentEditable = String(isEditing);
  }
  for (const list of editableLists()) {
    for (const item of Array.from(list.children)) {
      item.contentEditable = String(isEditing);
    }
  }
}

function editableTextElements() {
  return [
    elements.componentName,
    elements.category,
    elements.likelyFunction,
    elements.possibleMaterial,
    elements.partNumber,
    elements.markingsText,
    elements.componentFamily,
    elements.evidenceSummary,
    elements.nextPhoto
  ];
}

function editableLists() {
  return [
    elements.featuresList,
    elements.measurementList,
    elements.standardsList,
    elements.alternativesList,
    elements.checksList,
    elements.warningsList,
    elements.missingList
  ];
}

function syncResultFromUi() {
  if (!latestResult) return;
  latestResult.measurements = getMeasurementsWithFallback(latestResult.measurements);
  latestResult.verificationChecklist = getVerificationChecklist();
  latestResult.verificationStatus = elements.verificationStatus.value;
  latestResult.technicianNotes = elements.resultNotes.value.trim();
  latestResult.projectId = elements.projectSelect.value;
  latestResult.projectName = getSelectedProjectName();
  latestResult.evaluation = getEvaluationFromUi();

  latestResult.result = {
    ...latestResult.result,
    componentName: readText(elements.componentName),
    detectedCategory: readText(elements.category),
    category: readText(elements.category),
    likelyFunction: readText(elements.likelyFunction),
    possibleMaterial: readText(elements.possibleMaterial),
    possibleStandardOrPartNumber: readText(elements.partNumber),
    markingsText: readText(elements.markingsText),
    componentFamily: readText(elements.componentFamily),
    evidenceSummary: readText(elements.evidenceSummary),
    recommendedNextPhoto: readText(elements.nextPhoto),
    visibleFeatures: readList(elements.featuresList),
    measurementClues: readList(elements.measurementList),
    likelyStandards: readList(elements.standardsList),
    identificationAlternatives: readList(elements.alternativesList),
    recommendedChecks: readList(elements.checksList),
    uncertaintyWarnings: readList(elements.warningsList),
    missingEvidence: readList(elements.missingList)
  };
}

function getEvaluationFromUi() {
  return {
    verdict: elements.evaluationVerdict.value,
    correctName: elements.evaluationCorrectName.value.trim(),
    reasons: elements.evaluationReasonInputs
      .filter(input => input.checked)
      .map(input => input.dataset.evalReason),
    notes: elements.evaluationNotes.value.trim()
  };
}

function getMeasurementsWithFallback(fallback = {}) {
  const current = getMeasurements();
  return Object.keys(current).length ? current : fallback;
}

function fillMeasurements(measurements = {}) {
  for (const input of elements.measurementInputs) {
    input.value = measurements[input.dataset.measure] || "";
  }
}

function fillVerificationChecklist(checklist = {}) {
  for (const input of elements.verificationInputs) {
    input.checked = Boolean(checklist[input.dataset.verify]);
  }
}

function getVerificationChecklist() {
  const checklist = {};
  for (const input of elements.verificationInputs) {
    checklist[input.dataset.verify] = input.checked;
  }
  return checklist;
}

function syncVerificationStatus() {
  const checklist = getVerificationChecklist();
  const completed = Object.values(checklist).filter(Boolean).length;
  if (completed === elements.verificationInputs.length && completed > 0) {
    elements.verificationStatus.value = "verified";
  } else if (completed > 0 && elements.verificationStatus.value === "unverified") {
    elements.verificationStatus.value = "needs-measurement";
  }
}

function fillCorrectionFields(result = {}) {
  elements.correctName.value = result.componentName || "";
  elements.correctCategory.value = result.detectedCategory || result.category || "";
  elements.correctPartNumber.value = result.possibleStandardOrPartNumber || "";
  elements.correctMaterial.value = result.possibleMaterial || "";
}

function fillEvaluation(evaluation = {}) {
  elements.evaluationVerdict.value = evaluation?.verdict || "";
  elements.evaluationCorrectName.value = evaluation?.correctName || "";
  for (const input of elements.evaluationReasonInputs) {
    input.checked = Array.isArray(evaluation?.reasons) && evaluation.reasons.includes(input.dataset.evalReason);
  }
  elements.evaluationNotes.value = evaluation?.notes || "";
}

function applyCorrection() {
  const name = elements.correctName.value.trim();
  const category = elements.correctCategory.value.trim();
  const partNumber = elements.correctPartNumber.value.trim();
  const material = elements.correctMaterial.value.trim();

  if (name) {
    latestResult.result.componentName = name;
  }
  if (category) {
    latestResult.result.detectedCategory = category;
    latestResult.result.category = category;
  }
  if (partNumber) {
    latestResult.result.possibleStandardOrPartNumber = partNumber;
  }
  if (material) {
    latestResult.result.possibleMaterial = material;
  }

  const noteParts = [];
  if (name) noteParts.push(`${t("correctName")}: ${name}`);
  if (category) noteParts.push(`${t("correctCategory")}: ${category}`);
  if (partNumber) noteParts.push(`${t("correctPartNumber")}: ${partNumber}`);
  if (material) noteParts.push(`${t("correctMaterial")}: ${material}`);
  if (noteParts.length) {
    const existing = elements.resultNotes.value.trim();
    elements.resultNotes.value = [existing, noteParts.join("; ")].filter(Boolean).join("\n");
  }

  paintResult();
  renderMatches();
  showToast(t("correctionApplied"));
}

function readText(element) {
  return element.textContent.trim();
}

function readList(list) {
  return Array.from(list.children)
    .map(item => item.textContent.trim())
    .filter(Boolean);
}

function renderList(target, items) {
  target.replaceChildren();
  const values = Array.isArray(items) && items.length ? items : [t("noDetails")];

  for (const item of values) {
    const li = document.createElement("li");
    li.textContent = item;
    li.contentEditable = String(editMode);
    target.appendChild(li);
  }
}

function isAiSource(source) {
  return Boolean(source) && source !== "demo";
}

function aiSourceLabel(source) {
  const labels = { gemini: "Gemini", openai: "OpenAI", anthropic: "Claude", openrouter: "OpenRouter", custom: "AI" };
  if (!isAiSource(source)) return "Demo";
  return labels[source] || "AI";
}

function formatResultText(result, source) {
  const safety = buildExportSafetyMetadata(latestResult);
  return [
    `Scan ID: ${latestResult?.scanId || "Not assigned"}`,
    `Source: ${source}`,
    `Project: ${latestResult?.projectName || "General"}`,
    `Verification: ${elements.verificationStatus.value}`,
    `Component: ${result.componentName || "Unknown"}`,
    `Detected category: ${result.detectedCategory || result.category || "Uncategorized"}`,
    `Component family: ${result.componentFamily || "Unknown"}`,
    `Confidence: ${Math.round(scanConfidence(result.confidence) * 100)}%`,
    "",
    `Technician notes: ${elements.resultNotes.value.trim() || "None"}`,
    `Measurements: ${formatMeasurementsText(latestResult?.measurements || {})}`,
    "",
    `Answer: ${result.directAnswer || "Not provided"}`,
    formatTextList("Technical data", toArray(result.technicalData).map(row => `${row.property}: ${row.value} (${basisLabel(row.basis)})${row.note ? ` - ${row.note}` : ""}`)),
    `Condition: ${result.condition || "Not provided"}`,
    toArray(result.faultFindings).length ? formatTextList("Fault findings", result.faultFindings) : "Fault findings: None",
    result.replacementPart ? `Replacement part: ${result.replacementPart}` : null,
    toArray(result.repairNotes).length ? formatTextList("Notes", result.repairNotes) : null,
    "",
    `Evidence: ${result.evidenceSummary || "Not provided"}`,
    `Likely function: ${result.likelyFunction || "Not provided"}`,
    `Material: ${result.possibleMaterial || "Unknown"}`,
    `Part number: ${result.possibleStandardOrPartNumber || "Not visible"}`,
    `Markings: ${result.markingsText || "No readable markings reported"}`,
    "",
    formatTextList("Visible features", result.visibleFeatures),
    formatTextList("Measurement clues", result.measurementClues),
    formatTextList("Likely standards", result.likelyStandards),
    formatTextList("Alternatives", result.identificationAlternatives),
    formatTextList("Recommended checks", result.recommendedChecks),
    formatTextList("Uncertainty", result.uncertaintyWarnings),
    formatTextList("Missing evidence", result.missingEvidence),
    "",
    `Next photo: ${result.recommendedNextPhoto || "Not provided"}`,
    "",
    `AI disclaimer: ${safety.disclaimer}`,
    `Human verification required: ${safety.humanVerificationRequired ? "Yes" : "No"}`,
    `Not for sole safety-critical use: ${safety.notForSoleSafetyCriticalUse ? "Yes" : "No"}`
  ].filter(line => line !== null).join("\n");
}

function buildResultFeedbackUrl() {
  const result = latestResult?.result || {};
  const confidence = Math.round(scanConfidence(result.confidence) * 100);
  const params = new URLSearchParams({
    category: "scan-result",
    page: "scan result",
    message: [
      `Scan ID: ${latestResult?.scanId || "not assigned"}`,
      `Component shown: ${result.componentName || "unknown"}`,
      `Category: ${result.detectedCategory || result.category || "unknown"}`,
      `Confidence: ${confidence}%`,
      `Source: ${latestResult?.source || "unknown"}`,
      `Project: ${latestResult?.projectName || "General"}`,
      "",
      "What felt wrong, confusing, or useful?"
    ].join("\n")
  });
  return `${resolvePublicUrl("/support/feedback.html")}?${params.toString()}`;
}

function formatTextList(label, items) {
  if (!Array.isArray(items) || !items.length) return `${label}: None`;
  const values = items;
  return `${label}:\n${values.map(item => `- ${item}`).join("\n")}`;
}

function formatMeasurementsText(measurements) {
  const entries = Object.entries(measurements || {}).filter(([, value]) => value);
  return entries.length ? entries.map(([key, value]) => `${key}=${value}`).join(", ") : "None";
}

function slugify(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "component-scan";
}

function dateStamp() {
  return new Date().toISOString().slice(0, 10);
}

function confirmDeleteItem(name) {
  return window.confirm(t("confirmDeleteItem", { name: name || t("unknown") }));
}

function saveHistory(result, source, previewUrl, meta = {}) {
  const history = getHistory();
  const item = {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    createdAt: new Date().toISOString(),
    scanId: meta.scanId || createScanId(),
    source,
    projectId: meta.projectId || elements.projectSelect.value,
    projectName: meta.projectName || getSelectedProjectName(),
    measurements: meta.measurements || {},
    verificationChecklist: meta.verificationChecklist || {},
    verificationStatus: meta.verificationStatus || "unverified",
    technicianNotes: meta.technicianNotes || "",
    evaluation: meta.evaluation || null,
    previewUrl: toStoredPreview(previewUrl),
    result: normalizeResult(result)
  };

  reportStoredListResult(writeStoredList(historyKey, [item, ...history].slice(0, maxHistoryItems)));
  renderHistory();
  renderReports();
  renderStorageStatus();
}

function getHistory() {
  try {
    const parsed = JSON.parse(localStorage.getItem(historyKey) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function renderHistory() {
  const history = getHistory();
  elements.historyPanel.classList.toggle("is-hidden", !history.length);
  elements.historyList.replaceChildren();

  for (const item of history) {
    const button = document.createElement("button");
    const thumb = document.createElement("img");
    const text = document.createElement("span");
    const confidence = Math.round(scanConfidence(item.result?.confidence) * 100);

    button.type = "button";
    button.className = "history-item";
    thumb.src = item.previewUrl || "";
    thumb.alt = "";
    text.innerHTML = `<strong>${escapeHtml(item.result?.componentName || t("unknownComponent"))}</strong><small>${confidence}% ${escapeHtml(t("confidence"))}</small>`;
    button.append(thumb, text);
    button.addEventListener("click", () => renderResult(item.result, item.source, item.previewUrl ? [item.previewUrl] : [], {
      scanId: item.scanId || item.id,
      projectId: item.projectId,
      projectName: item.projectName,
      measurements: item.measurements,
      verificationChecklist: item.verificationChecklist,
      verificationStatus: item.verificationStatus,
      technicianNotes: item.technicianNotes,
      evaluation: item.evaluation
    }));
    elements.historyList.appendChild(button);
  }
}

function renderReports() {
  const history = getHistory();
  elements.reportsList.replaceChildren();
  renderReportsEvaluationSummary();

  if (!history.length) {
    elements.reportsList.innerHTML = emptyStateMarkup("noReports", "noReportsText", '<path d="M12 7v5l3 2"/><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3 4v4h4"/>');
    return;
  }

  for (const item of history) {
    const row = document.createElement("article");
    row.className = "management-card";
    row.innerHTML = `
      <img src="${escapeHtml(item.previewUrl || "")}" alt="">
      <div>
        ${item.evaluation?.verdict ? `<span class="source-pill verdict-pill ${escapeHtml(item.evaluation.verdict)}">${escapeHtml(verdictLabel(item.evaluation.verdict))}</span>` : ""}
        <h2>${escapeHtml(item.result?.componentName || t("unknownComponent"))}</h2>
        <p>${escapeHtml(projectLabel(item.projectName))} · ${Math.round(scanConfidence(item.result?.confidence) * 100)}% ${escapeHtml(t("confidence"))}</p>
        <small>${escapeHtml(formatDateTime(item.createdAt))}${item.evaluation?.correctName ? ` &middot; ${escapeHtml(t("trueName"))}: ${escapeHtml(item.evaluation.correctName)}` : ""}</small>
      </div>
      <div class="card-actions">
        <button class="secondary-btn" type="button" data-action="open">${escapeHtml(t("open"))}</button>
        <button class="secondary-btn danger" type="button" data-action="delete">${escapeHtml(t("delete"))}</button>
      </div>
    `;
    row.querySelector('[data-action="open"]').addEventListener("click", () => {
      renderResult(item.result, item.source, item.previewUrl ? [item.previewUrl] : [], {
        scanId: item.scanId || item.id,
        projectId: item.projectId,
        projectName: item.projectName,
        measurements: item.measurements,
        verificationChecklist: item.verificationChecklist,
        verificationStatus: item.verificationStatus,
        technicianNotes: item.technicianNotes,
        evaluation: item.evaluation
      });
      showPage("scan");
    });
    row.querySelector('[data-action="delete"]').addEventListener("click", () => {
      if (!confirmDeleteItem(item.result?.componentName || t("unknownComponent"))) return;
      localStorage.setItem(historyKey, JSON.stringify(getHistory().filter(scan => scan.id !== item.id)));
      renderHistory();
      renderReports();
      renderStorageStatus();
      showToast(t("itemDeleted"));
    });
    elements.reportsList.appendChild(row);
  }
}

function renderReportsEvaluationSummary() {
  const log = getTestLog();
  const counts = getEvaluationCounts(log);
  elements.reportsEvaluationSummary.classList.toggle("is-hidden", log.length === 0);
  if (!log.length) {
    elements.reportsEvaluationSummary.replaceChildren();
    return;
  }
  elements.reportsEvaluationSummary.innerHTML = `
    <span class="source-pill verdict-pill correct">${escapeHtml(t("testCorrect"))}: ${counts.correct}</span>
    <span class="source-pill verdict-pill partly">${escapeHtml(t("testPartly"))}: ${counts.partly}</span>
    <span class="source-pill verdict-pill wrong">${escapeHtml(t("testWrong"))}: ${counts.wrong}</span>
    <strong>${escapeHtml(t("reportsEvaluationSummary", { total: log.length, correct: counts.correct, partly: counts.partly, wrong: counts.wrong }))}</strong>
  `;
}

function saveEvaluation() {
  syncResultFromUi();
  const evaluation = getEvaluationFromUi();
  if (!evaluation.verdict) {
    showError(t("chooseEvaluation"));
    return;
  }

  const existing = getTestLog().filter(item => item.scanId !== latestResult.scanId);
  const item = {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    createdAt: new Date().toISOString(),
    scanId: latestResult.scanId,
    projectId: latestResult.projectId,
    projectName: latestResult.projectName,
    verdict: evaluation.verdict,
    correctName: evaluation.correctName,
    reasons: evaluation.reasons,
    notes: evaluation.notes,
    predictedName: latestResult.result.componentName,
    predictedCategory: latestResult.result.detectedCategory || latestResult.result.category,
    confidence: scanConfidence(latestResult.result.confidence),
    source: latestResult.source,
    verificationStatus: elements.verificationStatus.value,
    previewUrl: toStoredPreview(latestResult.previewUrls?.[0]),
    result: normalizeResult(latestResult.result)
  };

  latestResult.evaluation = evaluation;
  reportStoredListResult(writeStoredList(testLogKey, [item, ...existing].slice(0, maxTestLogItems)));
  updateHistoryEvaluation(item);
  renderTestLog();
  renderStorageStatus();
  showToast(t("evaluationSaved"));
}

function getTestLog() {
  try {
    const parsed = JSON.parse(localStorage.getItem(testLogKey) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function renderTestLog() {
  const log = getTestLog();
  const counts = getEvaluationCounts(log);
  const accuracy = log.length ? Math.round((counts.correct / log.length) * 100) : 0;

  elements.testTotal.textContent = String(log.length);
  elements.testCorrect.textContent = String(counts.correct);
  elements.testPartly.textContent = String(counts.partly);
  elements.testWrong.textContent = String(counts.wrong);
  elements.testAccuracy.textContent = `${accuracy}%`;
  elements.testLogList.replaceChildren();

  if (!log.length) {
    elements.testLogList.innerHTML = `<div class="empty-row">${escapeHtml(t("noTestLog"))}</div>`;
    return;
  }

  for (const item of log) {
    const row = document.createElement("article");
    row.className = "management-card test-log-card";
    row.innerHTML = `
      <img src="${escapeHtml(item.previewUrl || "")}" alt="">
      <div>
        <span class="source-pill verdict-pill ${escapeHtml(item.verdict)}">${escapeHtml(verdictLabel(item.verdict))}</span>
        <h2>${escapeHtml(item.correctName || item.predictedName || t("unknownComponent"))}</h2>
        <p>${escapeHtml(t("predicted"))}: ${escapeHtml(item.predictedName || t("unknownComponent"))} &middot; ${Math.round(scanConfidence(item.confidence) * 100)}% ${escapeHtml(t("confidence"))}</p>
        <small>${escapeHtml(t("trueName"))}: ${escapeHtml(item.correctName || t("unknown"))} &middot; ${escapeHtml(formatDateTime(item.createdAt))}</small>
        ${Array.isArray(item.reasons) && item.reasons.length ? `<div class="reason-tags">${item.reasons.map(reason => `<span>${escapeHtml(reasonLabel(reason))}</span>`).join("")}</div>` : ""}
        ${item.notes ? `<p class="test-notes">${escapeHtml(item.notes)}</p>` : ""}
      </div>
      <div class="card-actions">
        <button class="secondary-btn" type="button" data-action="open">Open</button>
        <button class="secondary-btn danger" type="button" data-action="delete">${escapeHtml(t("delete"))}</button>
      </div>
    `;
    row.querySelector('[data-action="open"]').addEventListener("click", () => {
      renderResult(item.result, item.source, item.previewUrl ? [item.previewUrl] : [], {
        scanId: item.scanId,
        projectId: item.projectId,
        projectName: item.projectName,
        verificationStatus: item.verificationStatus,
        evaluation: {
          verdict: item.verdict,
          correctName: item.correctName,
          reasons: item.reasons || [],
          notes: item.notes
        }
      });
      showPage("scan");
    });
    row.querySelector('[data-action="delete"]').addEventListener("click", () => {
      if (!confirmDeleteItem(item.correctName || item.predictedName || t("unknownComponent"))) return;
      localStorage.setItem(testLogKey, JSON.stringify(getTestLog().filter(entry => entry.id !== item.id)));
      renderTestLog();
      renderStorageStatus();
      showToast(t("itemDeleted"));
    });
    elements.testLogList.appendChild(row);
  }
}

function updateHistoryEvaluation(evaluationItem) {
  const history = getHistory();
  const nextHistory = history.map(item => {
    const matchesScan = item.scanId && item.scanId === evaluationItem.scanId;
    if (!matchesScan) return item;
    return {
      ...item,
      verificationStatus: evaluationItem.verificationStatus,
      evaluation: {
        verdict: evaluationItem.verdict,
        correctName: evaluationItem.correctName,
        reasons: evaluationItem.reasons || [],
        notes: evaluationItem.notes
      }
    };
  });
  writeStoredList(historyKey, nextHistory);
  renderHistory();
  renderReports();
}

function verdictLabel(verdict) {
  const labels = {
    correct: t("evaluationCorrect"),
    partly: t("evaluationPartly"),
    wrong: t("evaluationWrong")
  };
  return labels[verdict] || t("evaluationNotEvaluated");
}

function getEvaluationCounts(log) {
  return {
    correct: log.filter(item => item.verdict === "correct").length,
    partly: log.filter(item => item.verdict === "partly").length,
    wrong: log.filter(item => item.verdict === "wrong").length
  };
}

function reasonLabel(reason) {
  const labels = {
    "bad-lighting": t("reasonBadLighting"),
    blurry: t("reasonBlurry"),
    markings: t("reasonMarkings"),
    scale: t("reasonScale"),
    angle: t("reasonAngle"),
    "similar-part": t("reasonSimilarPart")
  };
  return labels[reason] || reason;
}

function ensureDefaultProject() {
  if (getProjects().length) return;
  localStorage.setItem(projectKey, JSON.stringify([{ id: "general", name: "General", createdAt: new Date().toISOString() }]));
  localStorage.setItem(selectedProjectKey, "general");
}

function getProjects() {
  try {
    const parsed = JSON.parse(localStorage.getItem(projectKey) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mergeProjects(current, incoming) {
  const byName = new Map(current.map(project => [project.name.toLowerCase(), project]));
  for (const project of incoming) {
    if (project?.name && !byName.has(project.name.toLowerCase())) {
      byName.set(project.name.toLowerCase(), {
        id: project.id || createProjectId(project.name),
        name: project.name,
        createdAt: project.createdAt || new Date().toISOString()
      });
    }
  }
  return Array.from(byName.values());
}

function renderProjects() {
  const projects = getProjects();
  const selected = localStorage.getItem(selectedProjectKey) || projects[0]?.id || "general";

  elements.projectSelect.replaceChildren();
  for (const project of projects) {
    const option = document.createElement("option");
    option.value = project.id;
    option.textContent = projectLabel(project.name);
    option.selected = project.id === selected;
    elements.projectSelect.appendChild(option);
  }

  elements.projectList.replaceChildren();
  for (const project of projects) {
    const scans = getHistory().filter(item => item.projectId === project.id).length;
    const parts = getDatabase().filter(item => item.projectId === project.id).length;
    const row = document.createElement("article");
    row.className = "management-card no-image";
    row.innerHTML = `
      <div>
        <h2>${escapeHtml(projectLabel(project.name))}</h2>
        <p>${escapeHtml(t("projectStats", { scans, parts }))}</p>
        <small>${escapeHtml(t("projectCreated", { date: formatDateTime(project.createdAt, { dateStyle: "medium" }) }))}</small>
      </div>
      <div class="card-actions">
        <button class="secondary-btn" type="button" data-action="select">${escapeHtml(t("use"))}</button>
        <button class="secondary-btn danger" type="button" data-action="delete">${escapeHtml(t("delete"))}</button>
      </div>
    `;
    row.querySelector('[data-action="select"]').addEventListener("click", () => {
      localStorage.setItem(selectedProjectKey, project.id);
      renderProjects();
      showPage("scan");
    });
    row.querySelector('[data-action="delete"]').addEventListener("click", () => deleteProject(project.id));
    elements.projectList.appendChild(row);
  }

  renderStorageStatus();
}

function addProjectFromInput(input) {
  const name = input.value.trim();
  if (!name) return;
  const projects = getProjects();
  const project = { id: createProjectId(name), name, createdAt: new Date().toISOString() };
  localStorage.setItem(projectKey, JSON.stringify([...projects, project]));
  localStorage.setItem(selectedProjectKey, project.id);
  input.value = "";
  renderProjects();
}

function deleteProject(id) {
  if (id === "general") {
    showError(t("cannotDeleteDefaultProject"));
    return;
  }
  const projects = getProjects();
  const project = projects.find(item => item.id === id);
  if (!project || !confirmDeleteItem(project.name)) return;
  const nextProjects = projects.filter(item => item.id !== id);
  localStorage.setItem(projectKey, JSON.stringify(nextProjects));
  if (elements.projectSelect.value === id) {
    localStorage.setItem(selectedProjectKey, "general");
  }
  renderProjects();
  showToast(t("itemDeleted"));
}

function createProjectId(name) {
  return `${slugify(name)}-${Math.random().toString(36).slice(2, 7)}`;
}

function showPage(pageName) {
  if (safetyPrivacyReviewActive && pageName !== "privacy-app" && !hasSafetyAcknowledgement()) {
    safetyPrivacyReviewActive = false;
    pageName = "scan";
    window.setTimeout(() => showSafetyDialog({ force: true }), 0);
  }

  for (const page of elements.pages) {
    page.classList.toggle("is-active", page.id === `page-${pageName}`);
  }
  for (const button of elements.navButtons) {
    button.classList.toggle("is-active", button.dataset.page === pageName);
  }
  document.body.classList.toggle("is-report-preview", pageName === "report-preview");
  document.body.dataset.page = pageName;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showReportPreview(scan) {
  reportPrintPending = false;
  elements.reportPreview.innerHTML = buildReportMarkup(scan);
  for (const score of elements.reportPreview.querySelectorAll("[data-score]")) {
    score.style.setProperty("--score", score.dataset.score);
  }
  showPage("report-preview");
}

function buildResultExportPayload(scan) {
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    app: {
      name: "TechSpec Scanner",
      buildVersion: appBuildVersion
    },
    scanId: scan.scanId,
    projectId: scan.projectId,
    projectName: scan.projectName,
    measurements: scan.measurements || {},
    verificationChecklist: scan.verificationChecklist || {},
    verificationStatus: scan.verificationStatus || elements.verificationStatus.value || "unverified",
    technicianNotes: scan.technicianNotes ?? elements.resultNotes.value.trim(),
    evaluation: scan.evaluation || null,
    source: scan.source,
    safety: buildExportSafetyMetadata(scan),
    result: scan.result
  };
}

function buildExportSafetyMetadata(scan) {
  const checklist = scan?.verificationChecklist || getVerificationChecklist();
  const entries = ["markings", "dimensions", "material", "partNumber"];
  return {
    aiAssisted: true,
    humanVerificationRequired: true,
    verificationStatus: scan?.verificationStatus || elements.verificationStatus.value || "unverified",
    completedChecks: entries.filter(key => Boolean(checklist[key])),
    totalChecks: entries.length,
    notForSoleSafetyCriticalUse: true,
    disclaimer: "AI results can be incomplete or incorrect. Verify with physical measurements, markings, manufacturer documentation, and engineering judgment before use."
  };
}

function returnFromReportPreview({ showMessage = false } = {}) {
  reportPrintPending = false;
  showPage("scan");
  if (showMessage) {
    showToast(t("returnedFromPrint"));
  }
}

function saveKnownPart() {
  const database = getDatabase();
  const knownPart = {
    id: editingKnownPartId || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())),
    createdAt: new Date().toISOString(),
    scanId: latestResult.scanId,
    projectId: latestResult.projectId,
    projectName: latestResult.projectName,
    measurements: latestResult.measurements || {},
    verificationChecklist: latestResult.verificationChecklist || {},
    verificationStatus: elements.verificationStatus.value,
    technicianNotes: elements.resultNotes.value.trim(),
    previewUrl: toStoredPreview(latestResult.previewUrls?.[0]),
    result: normalizeResult(latestResult.result)
  };

  const nextDatabase = editingKnownPartId
    ? database.map(part => part.id === editingKnownPartId ? knownPart : part)
    : [knownPart, ...database];
  const saveStatus = writeStoredList(databaseKey, nextDatabase.slice(0, 80));
  if (saveStatus === "failed") {
    showError(t("storageSaveFailed"));
    return;
  }
  editingKnownPartId = knownPart.id;
  renderDatabase();
  renderMatches();
  renderStorageStatus();
  showToast(t(saveStatus === "trimmed" ? "storageFullWarning" : "knownPartSaved"));
}

function getDatabase() {
  try {
    const parsed = JSON.parse(localStorage.getItem(databaseKey) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function renderDatabase() {
  const database = getDatabase();
  elements.databasePanel.classList.toggle("is-hidden", !database.length);
  elements.databaseList.replaceChildren();

  for (const part of database.slice(0, 8)) {
    const button = document.createElement("button");
    const thumb = document.createElement("img");
    const text = document.createElement("span");
    button.type = "button";
    button.className = "history-item";
    thumb.src = part.previewUrl || "";
    thumb.alt = "";
    text.innerHTML = `<strong>${escapeHtml(part.result?.componentName || t("unknownComponent"))}</strong><small>${escapeHtml(part.result?.possibleStandardOrPartNumber || verificationStatusText(part.verificationStatus))}</small>`;
    button.append(thumb, text);
    button.addEventListener("click", () => renderResult(part.result, "known-part", part.previewUrl ? [part.previewUrl] : [], {
      scanId: part.scanId,
      projectId: part.projectId,
      projectName: part.projectName,
      measurements: part.measurements,
      knownPartId: part.id,
      verificationStatus: part.verificationStatus,
      technicianNotes: part.technicianNotes
    }));
    elements.databaseList.appendChild(button);
  }
  renderLibrary();
}

function renderLibrary() {
  const database = getDatabase();
  elements.libraryList.replaceChildren();

  if (!database.length) {
    elements.libraryList.innerHTML = emptyStateMarkup("noKnownParts", "noKnownPartsText", '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>');
    return;
  }

  for (const part of database) {
    const row = document.createElement("article");
    row.className = "management-card";
    row.innerHTML = `
      <img src="${escapeHtml(part.previewUrl || "")}" alt="">
      <div>
        <h2>${escapeHtml(part.result?.componentName || t("unknownComponent"))}</h2>
        <p>${escapeHtml(part.result?.possibleStandardOrPartNumber || t("noPartNumber"))} · ${escapeHtml(projectLabel(part.projectName))}</p>
        <small>${escapeHtml(verificationStatusText(part.verificationStatus))}</small>
      </div>
      <div class="card-actions">
        <button class="secondary-btn" type="button" data-action="load">${escapeHtml(t("load"))}</button>
        <button class="secondary-btn" type="button" data-action="edit">${escapeHtml(t("edit"))}</button>
        <button class="secondary-btn danger" type="button" data-action="delete">${escapeHtml(t("delete"))}</button>
      </div>
    `;
    row.querySelector('[data-action="load"]').addEventListener("click", () => {
      renderResult(part.result, "known-part", part.previewUrl ? [part.previewUrl] : [], {
        scanId: part.scanId,
        projectId: part.projectId,
        projectName: part.projectName,
        measurements: part.measurements,
        knownPartId: part.id,
        verificationStatus: part.verificationStatus,
        technicianNotes: part.technicianNotes
      });
      showPage("scan");
    });
    row.querySelector('[data-action="edit"]').addEventListener("click", () => {
      renderResult(part.result, "known-part", part.previewUrl ? [part.previewUrl] : [], {
        scanId: part.scanId,
        projectId: part.projectId,
        projectName: part.projectName,
        measurements: part.measurements,
        knownPartId: part.id,
        verificationStatus: part.verificationStatus,
        technicianNotes: part.technicianNotes
      });
      showPage("scan");
      setEditMode(true);
    });
    row.querySelector('[data-action="delete"]').addEventListener("click", () => {
      if (!confirmDeleteItem(part.result?.componentName || t("unknownComponent"))) return;
      localStorage.setItem(databaseKey, JSON.stringify(getDatabase().filter(item => item.id !== part.id)));
      renderDatabase();
      renderMatches();
      renderStorageStatus();
      showToast(t("itemDeleted"));
    });
    elements.libraryList.appendChild(row);
  }
}

function renderMatches() {
  if (!latestResult) {
    elements.matchesPanel.classList.add("is-hidden");
    return;
  }

  const matches = findMatches(latestResult.result);
  elements.matchesPanel.classList.toggle("is-hidden", !matches.length);
  elements.matchesList.replaceChildren();

  for (const match of matches) {
    const item = document.createElement("button");
    const confidence = Math.round(scanConfidence(match.score) * 100);
    item.type = "button";
    item.className = "match-item";
    item.innerHTML = `<strong>${escapeHtml(match.part.result.componentName || "Known part")}</strong><span>${confidence}% match</span><small>${escapeHtml(match.reason)}</small>`;
    item.addEventListener("click", () => renderResult(match.part.result, "known-part", match.part.previewUrl ? [match.part.previewUrl] : [], {
      scanId: match.part.scanId,
      verificationStatus: match.part.verificationStatus,
      technicianNotes: match.part.technicianNotes
    }));
    elements.matchesList.appendChild(item);
  }
}

function findMatches(result) {
  return getDatabase()
    .map(part => scoreKnownPart(result, part))
    .filter(match => match.score >= 0.24)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxDatabaseMatches);
}

function scoreKnownPart(result, part) {
  const known = part.result || {};
  let score = 0;
  const reasons = [];

  const currentPartNumber = normalizeToken(result.possibleStandardOrPartNumber);
  const knownPartNumber = normalizeToken(known.possibleStandardOrPartNumber);
  if (currentPartNumber && knownPartNumber && currentPartNumber === knownPartNumber && !currentPartNumber.includes("not")) {
    score += 0.55;
    reasons.push("same part number");
  }

  if (sameText(result.componentFamily, known.componentFamily)) {
    score += 0.2;
    reasons.push("same family");
  }

  if (sameText(result.detectedCategory, known.detectedCategory)) {
    score += 0.15;
    reasons.push("same category");
  }

  const nameOverlap = tokenOverlap(result.componentName, known.componentName);
  if (nameOverlap > 0) {
    score += Math.min(0.25, nameOverlap * 0.08);
    reasons.push("similar name");
  }

  const featureOverlap = tokenOverlap(
    [result.markingsText, ...(result.visibleFeatures || [])].join(" "),
    [known.markingsText, ...(known.visibleFeatures || [])].join(" ")
  );
  if (featureOverlap > 0) {
    score += Math.min(0.18, featureOverlap * 0.05);
    reasons.push("shared visual clues");
  }

  return {
    part,
    score: Math.min(1, score),
    reason: reasons.length ? reasons.join(", ") : "similar saved record"
  };
}

function sameText(a, b) {
  return Boolean(a && b && normalizeToken(a) === normalizeToken(b));
}

function normalizeToken(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function tokenOverlap(a, b) {
  const ignored = new Set(["the", "and", "with", "part", "component", "unknown", "visible", "not", "from"]);
  const left = new Set(normalizeToken(a).split(/\s+/).filter(token => token.length > 2 && !ignored.has(token)));
  const right = new Set(normalizeToken(b).split(/\s+/).filter(token => token.length > 2 && !ignored.has(token)));
  let count = 0;
  for (const token of left) {
    if (right.has(token)) count += 1;
  }
  return count;
}

function downloadJson(payload, filename) {
  downloadText(JSON.stringify(payload, null, 2), filename, "application/json");
}

function downloadText(text, filename, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function buildTestLogCsv(log) {
  const headers = [
    "createdAt",
    "scanId",
    "projectName",
    "verdict",
    "correctName",
    "predictedName",
    "predictedCategory",
    "confidence",
    "reasons",
    "notes",
    "source",
    "verificationStatus"
  ];
  const rows = log.map(item => [
    item.createdAt,
    item.scanId,
    item.projectName,
    item.verdict,
    item.correctName,
    item.predictedName,
    item.predictedCategory,
    Math.round(scanConfidence(item.confidence) * 100),
    Array.isArray(item.reasons) ? item.reasons.map(reasonLabel).join("; ") : "",
    item.notes,
    item.source,
    item.verificationStatus
  ]);
  return [headers, ...rows].map(row => row.map(csvCell).join(",")).join("\r\n");
}

function csvCell(value) {
  const text = String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

async function checkBackend() {
  elements.backendStatus.textContent = t("backendChecking");
  try {
    const response = await fetch(resolveBackendUrl("/api/health"), {
      headers: {
        "X-TechSpec-Install-Id": getInstallId()
      }
    });
    const payload = await response.json();
    latestHealth = payload && typeof payload === "object" ? payload : null;
    latestAppMode = payload.appMode === "production" ? "production" : "development";
    applyAppMode();
    elements.backendStatus.textContent = payload.ok
      ? t("backendOnline", {
        appMode: latestAppMode,
        keyStatus: (payload.aiConfigured ?? payload.geminiConfigured) ? t("backendConfigured") : t("backendMissing"),
        model: payload.model,
        strongModel: payload.strongModel || payload.model,
        serverVersion: payload.serverVersion || t("unknown")
      })
      : t("backendUnhealthy");
    if (payload.usage) {
      renderUsage(payload.usage);
    }
    renderAppDiagnostics();
    updateReleaseBlockers();
  } catch {
    latestHealth = null;
    // Keep the last known mode; an unreachable backend must not switch to development mode.
    applyAppMode();
    elements.backendStatus.textContent = t("backendOffline");
    renderAppDiagnostics();
    updateReleaseBlockers();
  }
}

function renderUsage(usage) {
  if (!usage?.daily || !usage?.monthly) return;
  renderUsageMeter(elements.dailyUsageText, elements.dailyUsageBar, usage.daily);
  renderUsageMeter(elements.monthlyUsageText, elements.monthlyUsageBar, usage.monthly);
  if (usage.installation?.daily && usage.installation?.monthly) {
    renderUsageMeter(elements.deviceDailyUsageText, elements.deviceDailyUsageBar, usage.installation.daily);
    renderUsageMeter(elements.deviceMonthlyUsageText, elements.deviceMonthlyUsageBar, usage.installation.monthly);
    if (elements.installIdText) {
      elements.installIdText.textContent = getScreenshotMode() ? "hidden-for-screenshot" : usage.installation.id || getInstallId();
    }
  }

  const statuses = [
    usage.daily.status,
    usage.monthly.status,
    usage.installation?.daily?.status,
    usage.installation?.monthly?.status
  ];
  const status = statuses.includes("blocked")
    ? "blocked"
    : statuses.includes("warning")
      ? "warning"
      : "ok";
  const lastScan = usage.lastScanAt
    ? ` ${t("usageLastScan", { value: formatDateTime(usage.lastScanAt) })}`
    : "";
  elements.usageStatus.textContent = `${t(`usage${status[0].toUpperCase()}${status.slice(1)}`)}${lastScan}`;
  elements.usageStatus.dataset.status = status;
  renderFreeScansSummary(usage);
}

function renderFreeScansSummary(usage) {
  if (!elements.freeScansRemainingText || !elements.freeScansRemainingHelp) return;
  const daily = usage.installation?.daily || usage.daily;
  const remaining = Math.max(0, Number(daily?.remaining || 0));
  const limit = Number(daily?.limit || 0);
  const status = daily?.status || "ok";
  elements.freeScansRemainingText.textContent = limit
    ? t("freeScansRemaining", { remaining, limit })
    : t("freeScansUnlimited");
  elements.freeScansRemainingHelp.textContent = t(`usage${status[0].toUpperCase()}${status.slice(1)}`);
  elements.freeScansRemainingHelp.dataset.status = status;
}

function renderUsageMeter(textElement, barElement, usage) {
  const limit = Math.max(1, Number(usage.limit || 1));
  const count = Number(usage.count || 0);
  const percent = Math.min(100, Math.round((count / limit) * 100));
  textElement.textContent = `${count} / ${limit}`;
  barElement.style.width = `${percent}%`;
  barElement.dataset.status = usage.status || "ok";
}

function renderStorageStatus() {
  const projects = getProjects().length;
  const scans = getHistory().length;
  const parts = getDatabase().length;
  const tests = getTestLog().length;
  elements.storageStatus.textContent = t("storageStatus", { projects, scans, parts, tests });
}

function renderReadiness() {
  const saved = getReadiness();
  for (const input of elements.readinessInputs) {
    input.checked = Boolean(saved[input.dataset.readiness]);
  }
  renderReadinessProgress();
}

function saveReadiness() {
  const state = {};
  for (const input of elements.readinessInputs) {
    state[input.dataset.readiness] = input.checked;
  }
  localStorage.setItem(readinessKey, JSON.stringify(state));
  renderReadinessProgress();
  updateReleaseBlockers();
}

function renderReadinessProgress() {
  const total = elements.readinessInputs.length;
  const done = elements.readinessInputs.filter(input => input.checked).length;
  const percent = total ? Math.round((done / total) * 100) : 0;
  if (elements.readinessSummary) {
    elements.readinessSummary.textContent = t("readinessProgress", { done, total });
  }
  if (elements.readinessProgressBar) {
    elements.readinessProgressBar.style.width = `${percent}%`;
    elements.readinessProgressBar.dataset.status = percent >= 100 ? "ready" : percent >= 60 ? "warning" : "blocked";
  }
}

function getReadiness() {
  try {
    const parsed = JSON.parse(localStorage.getItem(readinessKey) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

// No scan may ever claim certainty: confidence is capped below 100 % (liability).
function scanConfidence(value) {
  let number = Number(value || 0);
  if (!Number.isFinite(number)) return 0;
  if (number > 1 && number <= 100) number /= 100; // tolerate percent values
  return Math.max(0, Math.min(0.95, number));
}

function buildReportMarkup(scan) {
  const { result, source, previewUrls } = scan;
  const de = getLanguage() === "de";
  const title = result.componentName || (de ? "Bauteilscan" : "Component scan");
  const category = result.detectedCategory || result.category || "";
  const confidence = scanConfidence(result.confidence);
  const percent = Math.round(confidence * 100);
  const level = confidence >= 0.78 ? "high" : confidence >= 0.55 ? "medium" : "low";
  const levelText = t(level === "high" ? "reportLevelHigh" : level === "medium" ? "reportLevelMedium" : "reportLevelLow");
  const created = new Date().toLocaleString(getLanguage(), { dateStyle: "medium", timeStyle: "short" });
  const photos = toArray(previewUrls).slice(0, 4);
  const photoHtml = photos.length
    ? `<div class="tsr-photos count-${photos.length}">${photos.map((url, index) => `<img src="${escapeHtml(url)}" alt="${escapeHtml(t("reportPhotos"))} ${index + 1}">`).join("")}</div>`
    : `<div class="tsr-photos tsr-photo-empty">${escapeHtml(de ? "Kein Foto gespeichert" : "No photo stored")}</div>`;

  const facts = [
    [t("likelyFunction"), result.likelyFunction],
    [t("material"), result.possibleMaterial],
    [t("partNumber"), result.possibleStandardOrPartNumber],
    [t("markings"), result.markingsText],
    [t("detectedFamily"), result.componentFamily],
    [t("nextPhoto"), result.recommendedNextPhoto],
    [t("technicianNotes"), scan.technicianNotes]
  ].filter(([, value]) => String(value || "").trim());

  const analysis = [
    reportList(t("visibleFeatures"), result.visibleFeatures),
    reportList(t("measurementClues"), result.measurementClues),
    reportList(t("likelyStandards"), result.likelyStandards),
    reportList(t("alternatives"), result.identificationAlternatives),
    reportList(t("recommendedChecks"), result.recommendedChecks)
  ].filter(Boolean).join("");

  const caution = [...toArray(result.uncertaintyWarnings), ...toArray(result.missingEvidence)];

  return `
  <article class="tsr">
    <header class="tsr-top">
      <div class="tsr-brand">
        <img src="/Logo_TechSpec_Scanner.png" alt="">
        <span>TechSpec Scanner</span>
      </div>
      <div class="tsr-doc">
        <strong>${escapeHtml(t("reportTitle"))}</strong>
        <span>${escapeHtml(created)}</span>
      </div>
    </header>

    <section class="tsr-title">
      <div>
        ${category ? `<p class="tsr-eyebrow">${escapeHtml(category)}</p>` : ""}
        <h1>${escapeHtml(title)}</h1>
        <dl class="tsr-meta">
          <div><dt>${escapeHtml(t("reportScanId"))}</dt><dd>${escapeHtml(scan.scanId || "-")}</dd></div>
          <div><dt>${escapeHtml(t("project"))}</dt><dd>${escapeHtml(projectLabel(scan.projectName))}</dd></div>
          <div><dt>${escapeHtml(t("reportSource"))}</dt><dd>${escapeHtml(aiSourceLabel(source))}</dd></div>
          <div><dt>${escapeHtml(t("verification"))}</dt><dd>${escapeHtml(verificationStatusText(scan.verificationStatus))}</dd></div>
        </dl>
      </div>
      <div class="tsr-score is-${level}" data-score="${percent}">
        <div class="tsr-ring"><span>${percent}%</span></div>
        <strong>${escapeHtml(t("confidence"))}</strong>
        <small>${escapeHtml(levelText)}</small>
      </div>
    </section>

    <section class="tsr-hero">
      ${photoHtml}
      <div class="tsr-summary">
        <h2>${escapeHtml(t("evidenceSummary"))}</h2>
        <p>${escapeHtml(result.evidenceSummary || t("noEvidenceSummary"))}</p>
        ${reportConfidenceSection(result, source, scan.measurements)}
      </div>
    </section>

    ${reportExpertSections(result)}

    ${facts.length ? `<section class="tsr-block">
      <h2>${escapeHtml(t("reportKeyFacts"))}</h2>
      <table class="tsr-table">${facts.map(([label, value]) => `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`).join("")}</table>
    </section>` : ""}

    ${reportMeasurements(scan.measurements)}

    ${analysis ? `<section class="tsr-block">
      <h2>${escapeHtml(t("reportAnalysis"))}</h2>
      <div class="tsr-columns">${analysis}</div>
    </section>` : ""}

    ${caution.length ? `<section class="tsr-caution">
      <h2>${escapeHtml(t("reportCautionTitle"))}</h2>
      <ul>${caution.map(item => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
    </section>` : ""}

    ${reportSafetySection(scan)}

    <footer class="tsr-footer">
      <span>${escapeHtml(t("reportGenerated"))}</span>
      <span>TechSpec Scanner · ${escapeHtml(scan.scanId || "")}</span>
    </footer>
  </article>`;
}

function reportSafetySection(scan) {
  const safety = buildExportSafetyMetadata(scan);
  const labels = {
    markings: "verifyMarkings",
    dimensions: "verifyDimensions",
    material: "verifyMaterial",
    partNumber: "verifyPartNumber"
  };
  const checks = Object.entries(labels).map(([key, label]) => {
    const done = safety.completedChecks.includes(key);
    return `<li class="${done ? "is-done" : ""}"><span aria-hidden="true">${done ? "✓" : ""}</span>${escapeHtml(t(label))}</li>`;
  }).join("");
  return `
    <section class="tsr-safety">
      <div class="tsr-safety-head">
        <h2>${escapeHtml(t("reportSafetyTitle"))}</h2>
        <span class="tsr-status is-${escapeHtml(safety.verificationStatus)}">${escapeHtml(verificationStatusText(safety.verificationStatus))}</span>
      </div>
      <p class="tsr-progress">${escapeHtml(t("reportChecksCompleted", { done: safety.completedChecks.length, total: safety.totalChecks }))}</p>
      <ul class="tsr-checks">${checks}</ul>
      <p>${escapeHtml(t("reportSafetyText"))}</p>
      <p>${escapeHtml(t("noGuarantee"))}</p>
    </section>`;
}

function reportConfidenceSection(result, source, measurements = {}) {
  const confidence = scanConfidence(result.confidence);
  const explanation = confidence >= 0.78
    ? t("confidenceHigh")
    : confidence >= 0.55
      ? t("confidenceMedium")
      : t("confidenceLow");
  const reasons = [
    isAiSource(source) ? t("confidenceReasonGemini") : t("confidenceReasonDemo"),
    toArray(result.visibleFeatures).length ? t("confidenceReasonFeatures") : "",
    Object.keys(measurements || {}).length ? t("confidenceReasonMeasurements") : "",
    toArray(result.uncertaintyWarnings).length ? t("confidenceReasonWarnings") : "",
    toArray(result.missingEvidence).length ? t("confidenceReasonMissingEvidence") : ""
  ].filter(Boolean);

  return `<div class="tsr-confidence"><h3>${escapeHtml(t("confidenceExplanation"))}</h3><p>${escapeHtml(explanation)}</p><ul>${reasons.map(reason => `<li>${escapeHtml(reason)}</li>`).join("")}</ul></div>`;
}

function verificationStatusText(status) {
  const key = {
    verified: "verified",
    "needs-measurement": "needsMeasurement",
    unverified: "unverified"
  }[status] || "unverified";
  return t(key);
}

function reportExpertSections(result) {
  const parts = [];
  if (result.directAnswer) {
    parts.push(`<section class="tsr-block tsr-answer"><h2>${escapeHtml(t("directAnswer"))}</h2><p>${escapeHtml(result.directAnswer)}</p></section>`);
  }
  const rows = toArray(result.technicalData);
  if (rows.length) {
    parts.push(`<section class="tsr-block"><h2>${escapeHtml(t("technicalData"))}</h2><table class="tsr-table">${rows.map(row => `<tr><th>${escapeHtml(row.property)}</th><td><strong>${escapeHtml(row.value)}</strong> <em>(${escapeHtml(basisLabel(row.basis))})</em>${row.note ? `<br><small>${escapeHtml(row.note)}</small>` : ""}</td></tr>`).join("")}</table></section>`);
  }
  const condition = [
    result.condition ? `<p>${escapeHtml(result.condition)}</p>` : "",
    toArray(result.faultFindings).length ? `<ul>${toArray(result.faultFindings).map(item => `<li>${escapeHtml(item)}</li>`).join("")}</ul>` : "",
    result.replacementPart ? `<p><strong>${escapeHtml(t("replacementPart"))}:</strong> ${escapeHtml(result.replacementPart)}</p>` : "",
    reportList(t("repairNotes"), result.repairNotes)
  ].join("");
  if (condition.trim()) {
    parts.push(`<section class="tsr-block"><h2>${escapeHtml(t("conditionTitle"))}</h2>${condition}</section>`);
  }
  return parts.join("");
}

function reportList(label, items) {
  const values = toArray(items).filter(item => String(item || "").trim());
  if (!values.length) return "";
  return `<div class="tsr-list"><h3>${escapeHtml(label)}</h3><ul>${values.map(item => `<li>${escapeHtml(item)}</li>`).join("")}</ul></div>`;
}

function reportMeasurements(measurements = {}) {
  const baseLabels = measurementLabelText[getLanguage()] || measurementLabelText.en;
  const labels = {
    lengthMm: baseLabels.lengthMm,
    widthMm: baseLabels.widthMm,
    diameterMm: baseLabels.diameterMm,
    boreMm: baseLabels.boreMm,
    threadPitchMm: baseLabels.threadPitchMm,
    weightG: baseLabels.weightG,
    materialConfirmed: baseLabels.materialConfirmed,
    measuredBy: baseLabels.measuredBy
  };
  const rows = Object.entries(labels)
    .filter(([key]) => measurements?.[key])
    .map(([key, label]) => `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(measurements[key])}</td></tr>`)
    .join("");

  if (!rows) return "";
  return `<section class="tsr-block"><h2>${escapeHtml(t("measurements"))}</h2><table class="tsr-table">${rows}</table></section>`;
}

function createScanId() {
  const stamp = new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `TS-${stamp}-${suffix}`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

function setLoading(isLoading) {
  elements.analyzeBtn.disabled = isLoading || !preparedImages.length;
  elements.loadingState.classList.toggle("is-hidden", !isLoading);
  window.clearTimeout(loadingHelpTimer);
  loadingHelpTimer = null;
  elements.loadingHelp?.classList.add("is-hidden");
  if (isLoading) {
    elements.emptyState.classList.add("is-hidden");
    elements.resultCard.classList.add("is-hidden");
    enterResultView({ hasResult: false });
    loadingHelpTimer = window.setTimeout(() => {
      elements.loadingHelp?.classList.remove("is-hidden");
    }, 8000);
  } else if (latestResult) {
    elements.resultCard.classList.remove("is-hidden");
    document.body.classList.add("has-result");
  }
}

function showError(message, diagnosticContext = null) {
  if (diagnosticContext) recordRecentError(message, diagnosticContext);
  const scanPageActive = Boolean(elements.errorBox?.closest(".app-page")?.classList.contains("is-active"));
  const target = scanPageActive ? elements.errorBox : elements.toastBox || elements.errorBox;
  target.textContent = message;
  target.classList.remove("is-hidden", "is-info");
  target.classList.add("is-error");
  if (target === elements.errorBox) {
    if (document.body.classList.contains("is-result-view")) {
      window.scrollTo({ top: 0, behavior: "auto" });
    } else {
      revealOnSmallScreen(target);
    }
  } else {
    window.setTimeout(() => {
      target.classList.remove("is-error");
      target.textContent = "";
      target.classList.add("is-hidden");
    }, 4500);
  }
}

function showToast(message) {
  const target = elements.toastBox || elements.errorBox;
  target.textContent = message;
  target.classList.remove("is-hidden", "is-error");
  target.classList.add("is-info");
  window.setTimeout(() => {
    target.classList.remove("is-info");
    target.textContent = "";
    target.classList.add("is-hidden");
  }, 1800);
}

function clearError() {
  elements.errorBox.textContent = "";
  elements.errorBox.classList.add("is-hidden");
  elements.errorBox.classList.remove("is-info", "is-error");
}
