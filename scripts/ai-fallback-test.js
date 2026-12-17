// Checks the AI provider switch and the automatic fallback without real API keys.
// A local mock answers like Gemini (429 = limit), OpenAI (503 = server error)
// and a custom OpenAI-compatible service (success). Run: npm run test:ai
const { spawn } = require("child_process");
const fs = require("fs");
const http = require("http");
const net = require("net");
const path = require("path");

const root = path.join(__dirname, "..");
const usageFile = path.join(root, ".data", "usage.json");
const originalUsage = fs.existsSync(usageFile) ? fs.readFileSync(usageFile) : null;
const calls = [];

const sampleResult = {
  componentName: "Deep groove ball bearing",
  detectedCategory: "Bearing",
  componentFamily: "Bearing",
  category: "Bearing",
  evidenceSummary: "Mock",
  likelyFunction: "Mock",
  visibleFeatures: [],
  possibleMaterial: "Steel",
  possibleStandardOrPartNumber: "",
  markingsText: "",
  measurementClues: [],
  likelyStandards: [],
  identificationAlternatives: [],
  recommendedChecks: [],
  missingEvidence: [],
  confidence: 0.5,
  uncertaintyWarnings: [],
  recommendedNextPhoto: ""
};

async function main() {
  const mockPort = await freePort();
  const mock = http.createServer((req, res) => {
    let body = "";
    req.on("data", chunk => { body += chunk; });
    req.on("end", () => {
      const parsed = body ? JSON.parse(body) : {};
      calls.push({ url: req.url, auth: req.headers.authorization || "", body: parsed });
      if (req.url.startsWith("/gemini/")) {
        res.writeHead(429, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: { message: "Quota exceeded (mock)" } }));
      } else if (req.url.startsWith("/openai/")) {
        res.writeHead(503, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: { message: "Overloaded (mock)" } }));
      } else {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ choices: [{ message: { content: "```json\n" + JSON.stringify(sampleResult) + "\n```" } }] }));
      }
    });
  });
  await new Promise(resolve => mock.listen(mockPort, "127.0.0.1", resolve));

  const port = await freePort();
  const mockBase = `http://127.0.0.1:${mockPort}`;
  const child = spawn(process.execPath, ["server.js"], {
    cwd: root,
    env: {
      PATH: process.env.PATH,
      PORT: String(port),
      APP_MODE: "development",
      BETA_ACCESS_CODE: "",
      AI_PROVIDER: "gemini",
      AI_FALLBACK_PROVIDERS: "openai,custom",
      GEMINI_API_KEY: "mock-gemini",
      GEMINI_BASE_URL: `${mockBase}/gemini`,
      OPENAI_API_KEY: "mock-openai",
      OPENAI_BASE_URL: `${mockBase}/openai`,
      AI_CUSTOM_API_KEY: "mock-custom",
      AI_CUSTOM_BASE_URL: `${mockBase}/custom`,
      AI_CUSTOM_MODEL: "mock-model",
      DAILY_SCAN_LIMIT: "1000",
      INSTALL_DAILY_SCAN_LIMIT: "1000"
    },
    stdio: ["ignore", "pipe", "pipe"]
  });
  let output = "";
  child.stdout.on("data", chunk => { output += chunk; });
  child.stderr.on("data", chunk => { output += chunk; });

  try {
    await waitFor(`http://127.0.0.1:${port}/api/health`);
    const health = await (await fetch(`http://127.0.0.1:${port}/api/health`)).json();
    assert(health.aiConfigured === true, "health.aiConfigured should be true");
    assert(health.ai.activeProvider === "gemini", "Gemini should stay the primary provider");
    assert(health.ai.fallbackProviders.join(",") === "openai,custom", "Fallback order is wrong");

    const response = await fetch(`http://127.0.0.1:${port}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Install-Id": "ai-fallback-test" },
      body: JSON.stringify({ images: [{ imageBase64: "aGVsbG8=", mimeType: "image/jpeg" }], language: "de" })
    });
    const payload = await response.json();
    assert(response.status === 200, `Analyze should succeed via fallback, got ${response.status}: ${JSON.stringify(payload)}`);
    assert(payload.source === "custom", `Expected source custom, got ${payload.source}`);
    assert(payload.fallbackUsed === true, "fallbackUsed should be true");
    assert(payload.result.componentName === sampleResult.componentName, "Result was not parsed");
    assert(calls.map(call => call.url.split("/")[1]).join(",") === "gemini,openai,custom", `Unexpected call order: ${calls.map(c => c.url).join(" | ")}`);

    const openAiCall = calls.find(call => call.url.startsWith("/openai/"));
    assert(openAiCall.url === "/openai/chat/completions", "OpenAI-compatible path is wrong");
    assert(openAiCall.auth === "Bearer mock-openai", "Bearer token missing");
    assert(openAiCall.body.response_format?.json_schema?.strict === true, "Strict JSON schema missing");
    const userMessage = openAiCall.body.messages.find(message => message.role === "user");
    assert(openAiCall.body.messages[0].role === "system", "System instruction missing for OpenAI-compatible provider");
    assert(userMessage.content[1].image_url.url.startsWith("data:image/jpeg;base64,"), "Image not sent as data URL");
    const geminiCall = calls.find(call => call.url.startsWith("/gemini/"));
    assert(geminiCall.url.startsWith("/gemini/models/gemini-3.8-flash:generateContent"), "Gemini should use the strong model by default");
    assert(geminiCall.body.systemInstruction?.parts?.[0]?.text, "Gemini system instruction missing");
    assert(geminiCall.body.generationConfig?.thinkingConfig?.thinkingLevel === "high", "Gemini thinking level missing");

    console.log("AI fallback test passed: gemini (429) -> openai (503) -> custom (ok).");
  } catch (error) {
    console.error(error.message);
    console.error(output);
    process.exitCode = 1;
  } finally {
    child.kill();
    mock.close();
    // Leave the local usage counters as they were.
    if (originalUsage) fs.writeFileSync(usageFile, originalUsage);
    else fs.rmSync(usageFile, { force: true });
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function freePort() {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

async function waitFor(url) {
  for (let i = 0; i < 50; i += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // not ready yet
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error("Server did not start.");
}

main();
