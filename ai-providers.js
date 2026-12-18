// AI provider layer for the image analysis.
//
// Gemini stays the default and keeps using its native API (unchanged behaviour).
// OpenAI, Claude (Anthropic), OpenRouter and any other OpenAI-compatible service
// are called through the same OpenAI-style /chat/completions request.
//
// Choose with environment variables:
//   AI_PROVIDER=gemini|openai|anthropic|openrouter|custom   (default: gemini)
//   AI_FALLBACK_PROVIDERS=openrouter,openai                 (optional, tried in order)
// A provider is only used when its API key is set.

const PROVIDER_IDS = ["gemini", "openai", "anthropic", "openrouter", "custom"];
const PROVIDER_ALIASES = { claude: "anthropic", google: "gemini" };
const RETRYABLE_STATUS = new Set([408, 409, 425, 429, 500, 502, 503, 504, 529]);

function createAiProviders(env = process.env) {
  const timeoutMs = clampInt(env.AI_TIMEOUT_MS, 5_000, 180_000, 120_000);
  const providers = {
    gemini: {
      id: "gemini",
      label: "Gemini",
      kind: "gemini",
      baseUrl: clean(env.GEMINI_BASE_URL) || "https://generativelanguage.googleapis.com/v1beta",
      apiKey: clean(env.GEMINI_API_KEY),
      fastModel: clean(env.GEMINI_FAST_MODEL) || clean(env.GEMINI_MODEL) || "gemini-3.5-flash-lite",
      strongModel: clean(env.GEMINI_STRONG_MODEL) || "gemini-3.8-flash"
    },
    openai: {
      id: "openai",
      label: "OpenAI",
      kind: "openai-compatible",
      baseUrl: clean(env.OPENAI_BASE_URL) || "https://api.openai.com/v1",
      apiKey: clean(env.OPENAI_API_KEY),
      fastModel: clean(env.OPENAI_FAST_MODEL) || clean(env.OPENAI_MODEL) || "gpt-6-luna",
      strongModel: clean(env.OPENAI_STRONG_MODEL) || clean(env.OPENAI_MODEL) || "gpt-6.2-sol"
    },
    anthropic: {
      id: "anthropic",
      label: "Claude",
      kind: "openai-compatible",
      baseUrl: clean(env.ANTHROPIC_BASE_URL) || "https://api.anthropic.com/v1",
      apiKey: clean(env.ANTHROPIC_API_KEY),
      fastModel: clean(env.ANTHROPIC_FAST_MODEL) || clean(env.ANTHROPIC_MODEL) || "claude-haiku-5-5",
      strongModel: clean(env.ANTHROPIC_STRONG_MODEL) || clean(env.ANTHROPIC_MODEL) || "claude-sonnet-5-5",
      // Claude needs an output limit; thinking tokens count towards it.
      extraBody: { max_completion_tokens: 16000 }
    },
    openrouter: {
      id: "openrouter",
      label: "OpenRouter",
      kind: "openai-compatible",
      baseUrl: clean(env.OPENROUTER_BASE_URL) || "https://openrouter.ai/api/v1",
      apiKey: clean(env.OPENROUTER_API_KEY),
      fastModel: clean(env.OPENROUTER_FAST_MODEL) || clean(env.OPENROUTER_MODEL) || "google/gemini-2.5-flash-lite",
      strongModel: clean(env.OPENROUTER_STRONG_MODEL) || clean(env.OPENROUTER_MODEL) || "google/gemini-2.5-flash",
      extraHeaders: { "X-Title": "TechSpec Scanner" }
    },
    custom: {
      id: "custom",
      label: clean(env.AI_CUSTOM_LABEL) || "Custom AI",
      kind: "openai-compatible",
      baseUrl: clean(env.AI_CUSTOM_BASE_URL),
      apiKey: clean(env.AI_CUSTOM_API_KEY),
      fastModel: clean(env.AI_CUSTOM_FAST_MODEL) || clean(env.AI_CUSTOM_MODEL),
      strongModel: clean(env.AI_CUSTOM_STRONG_MODEL) || clean(env.AI_CUSTOM_MODEL) || clean(env.AI_CUSTOM_FAST_MODEL)
    }
  };

  const primaryId = normalizeProviderId(env.AI_PROVIDER) || "gemini";
  const fallbackIds = String(env.AI_FALLBACK_PROVIDERS || "")
    .split(",")
    .map(normalizeProviderId)
    .filter(Boolean);

  const warnings = [];
  if (env.AI_PROVIDER && !normalizeProviderId(env.AI_PROVIDER)) {
    warnings.push(`Unknown AI_PROVIDER "${env.AI_PROVIDER}", using gemini.`);
  }

  const chain = [];
  for (const id of [primaryId, ...fallbackIds]) {
    if (chain.some(provider => provider.id === id)) continue;
    const provider = providers[id];
    if (!isConfigured(provider)) {
      if (env.AI_PROVIDER || env.AI_FALLBACK_PROVIDERS) warnings.push(`AI provider "${id}" is listed but not fully configured (API key/model/base URL missing).`);
      continue;
    }
    chain.push(provider);
  }

  return {
    primaryId,
    chain,
    timeoutMs,
    warnings,
    isConfigured: chain.length > 0,
    modelFor(provider, tier) {
      return tier === "strong" ? provider.strongModel || provider.fastModel : provider.fastModel;
    },
    snapshot() {
      return {
        provider: primaryId,
        activeProvider: chain[0]?.id || null,
        fallbackProviders: chain.slice(1).map(provider => provider.id),
        configured: chain.length > 0
      };
    }
  };
}

// Runs the analysis on the first provider; on limit/temporary errors tries the next one.
async function analyzeWithProviders(ai, { prompt, systemPrompt = "", schema, images, tier, thinkingLevel }) {
  const attempts = [];
  let lastError = null;

  for (const provider of ai.chain) {
    const model = ai.modelFor(provider, tier);
    try {
      const result = provider.kind === "gemini"
        ? await callGemini(provider, model, { prompt, systemPrompt, schema, images, timeoutMs: ai.timeoutMs, thinkingLevel })
        : await callOpenAiCompatible(provider, model, { prompt, systemPrompt, schema, images, timeoutMs: ai.timeoutMs });
      return { result, provider, model, attempts };
    } catch (error) {
      lastError = error;
      attempts.push({ provider: provider.id, model, code: error.code, status: error.statusCode });
      const retryable = isRetryableError(error);
      console.warn(`[ai] ${provider.id}/${model} failed (${error.statusCode || "-"} ${error.code || ""}): ${error.message}${retryable ? " - trying next provider" : ""}`);
      if (!retryable) break;
    }
  }

  if (lastError) {
    lastError.attempts = attempts;
    throw lastError;
  }
  throw providerError(503, "REQUEST_FAILED", "No AI provider is configured.");
}

// Quality settings for Gemini 3.x: some reasoning and full image detail
// (resistor colour bands, small stamped text). "medium" keeps the cost low;
// GEMINI_THINKING_LEVEL=high/low/off and GEMINI_MEDIA_RESOLUTION=off change it.
const GEMINI_THINKING_LEVEL = clean(process.env.GEMINI_THINKING_LEVEL) || "medium";
const GEMINI_MEDIA_RESOLUTION = clean(process.env.GEMINI_MEDIA_RESOLUTION) || "media_resolution_high";

async function callGemini(provider, model, { prompt, systemPrompt, schema, images, timeoutMs, thinkingLevel }) {
  const buildBody = withQualitySettings => {
    const useExtras = withQualitySettings && /^gemini-3/i.test(model);
    const imageParts = images.map(image => ({
      inline_data: {
        mime_type: image.mimeType,
        data: image.imageBase64
      },
      ...(useExtras && GEMINI_MEDIA_RESOLUTION !== "off" ? { mediaResolution: { level: GEMINI_MEDIA_RESOLUTION } } : {})
    }));
    const generationConfig = {
      responseMimeType: "application/json",
      responseSchema: schema
    };
    const level = GEMINI_THINKING_LEVEL === "off" ? "off" : (thinkingLevel || GEMINI_THINKING_LEVEL);
    if (useExtras && level !== "off") {
      generationConfig.thinkingConfig = { thinkingLevel: level };
    }
    return {
      ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {}),
      contents: [
        {
          role: "user",
          parts: [{ text: prompt }, ...imageParts]
        }
      ],
      generationConfig
    };
  };

  const url = `${provider.baseUrl.replace(/\/+$/, "")}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(provider.apiKey)}`;
  let data;
  try {
    data = await postJson(url, { headers: {}, body: buildBody(true), timeoutMs, providerLabel: provider.label });
  } catch (error) {
    // A model that does not know thinkingLevel/mediaResolution answers 400: retry once without them.
    if (Number(error?.statusCode) !== 400) throw error;
    console.warn(`[ai] ${model} rejected quality settings, retrying without: ${error.message}`);
    data = await postJson(url, { headers: {}, body: buildBody(false), timeoutMs, providerLabel: provider.label });
  }

  // Gemini 3.x can return thought parts before the answer; use the first real text part.
  const parts = data.candidates?.[0]?.content?.parts || [];
  const answerPart = parts.find(part => typeof part?.text === "string" && !part.thought) || parts[0];
  return parseJsonResult(answerPart?.text, provider.label);
}

async function callOpenAiCompatible(provider, model, { prompt, systemPrompt, schema, images, timeoutMs }) {
  const content = [
    { type: "text", text: `${prompt}\nReturn only a JSON object that matches the requested schema, without Markdown.` },
    ...images.map(image => ({
      type: "image_url",
      image_url: { url: `data:${image.mimeType};base64,${image.imageBase64}` }
    }))
  ];

  const data = await postJson(`${provider.baseUrl.replace(/\/+$/, "")}/chat/completions`, {
    headers: {
      Authorization: `Bearer ${provider.apiKey}`,
      ...(provider.extraHeaders || {})
    },
    body: {
      model,
      messages: [
        ...(systemPrompt ? [{ role: "system", content: systemPrompt }] : []),
        { role: "user", content }
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "component_identification",
          strict: true,
          schema: toStrictJsonSchema(schema)
        }
      },
      ...(provider.extraBody || {})
    },
    timeoutMs,
    providerLabel: provider.label
  });

  const message = data.choices?.[0]?.message || {};
  const text = typeof message.content === "string"
    ? message.content
    : Array.isArray(message.content)
      ? message.content.map(part => part?.text || "").join("")
      : "";
  return parseJsonResult(text, provider.label);
}

async function postJson(url, { headers, body, timeoutMs, providerLabel }) {
  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs)
    });
  } catch (error) {
    if (error?.name === "TimeoutError" || error?.name === "AbortError") {
      throw providerError(504, "TIMEOUT", `${providerLabel} request timed out.`, error.message);
    }
    throw providerError(502, "NETWORK", `Could not reach ${providerLabel} from the server.`, error.message);
  }

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    const code = statusToCode(response.status);
    const details = data.error?.message || (typeof data.error === "string" ? data.error : "") || `${providerLabel} request failed.`;
    throw providerError(response.status, code, publicMessage(code, providerLabel), details);
  }
  return data;
}

function parseJsonResult(text, providerLabel) {
  if (!text) {
    throw providerError(502, "EMPTY_RESPONSE", `${providerLabel} returned no structured text result.`);
  }
  const cleaned = String(text).trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(cleaned);
  } catch (error) {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        // fall through
      }
    }
    throw providerError(502, "INVALID_JSON", `${providerLabel} returned a result that could not be parsed.`, error.message);
  }
}

// OpenAI-style strict schemas need additionalProperties:false on every object.
function toStrictJsonSchema(schema) {
  if (!schema || typeof schema !== "object") return schema;
  if (Array.isArray(schema)) return schema.map(toStrictJsonSchema);
  const copy = {};
  for (const [key, value] of Object.entries(schema)) {
    copy[key] = key === "properties"
      ? Object.fromEntries(Object.entries(value).map(([name, sub]) => [name, toStrictJsonSchema(sub)]))
      : toStrictJsonSchema(value);
  }
  if (copy.type === "object") {
    copy.additionalProperties = false;
    if (copy.properties && !copy.required) copy.required = Object.keys(copy.properties);
  }
  return copy;
}

function isRetryableError(error) {
  if (["TIMEOUT", "NETWORK", "EMPTY_RESPONSE", "INVALID_JSON"].includes(error?.providerCode)) return true;
  return RETRYABLE_STATUS.has(Number(error?.statusCode)) || Number(error?.statusCode) >= 500;
}

// Error codes keep the existing GEMINI_* names, because the app already shows
// translated messages for them.
function providerError(statusCode, providerCode, message, details = "") {
  const error = new Error(details || message);
  error.statusCode = statusCode;
  error.providerCode = providerCode;
  error.code = `GEMINI_${providerCode}`;
  error.publicMessage = message;
  return error;
}

function statusToCode(status) {
  if (status === 400) return "BAD_REQUEST";
  if (status === 401 || status === 403) return "AUTH";
  if (status === 404) return "MODEL_NOT_FOUND";
  if (status === 408 || status === 504) return "TIMEOUT";
  if (status === 409 || status === 429) return "QUOTA_OR_RATE_LIMIT";
  if (status >= 500) return "SERVER_ERROR";
  return "REQUEST_FAILED";
}

// Public messages stay neutral: testers should not see provider names,
// API keys or cloud settings. Details are only logged on the server.
function publicMessage(code) {
  const messages = {
    BAD_REQUEST: "The analysis request could not be processed.",
    AUTH: "The analysis service is not available right now. Please try again later.",
    MODEL_NOT_FOUND: "The analysis service is not available right now. Please try again later.",
    TIMEOUT: "The analysis took too long. Please try again.",
    QUOTA_OR_RATE_LIMIT: "The analysis service is busy right now. Please try again in a few minutes.",
    SERVER_ERROR: "The analysis service had a temporary problem. Please try again shortly.",
    REQUEST_FAILED: "The analysis failed. Please try again."
  };
  return messages[code] || messages.REQUEST_FAILED;
}

function isConfigured(provider) {
  if (!provider || !provider.apiKey || !provider.fastModel) return false;
  if (provider.kind === "openai-compatible" && !/^https?:\/\//i.test(provider.baseUrl || "")) return false;
  return true;
}

function normalizeProviderId(value) {
  const key = String(value || "").trim().toLowerCase();
  if (!key) return "";
  const id = PROVIDER_ALIASES[key] || key;
  return PROVIDER_IDS.includes(id) ? id : "";
}

function clean(value) {
  return String(value || "").trim();
}

function clampInt(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number) || value === undefined || value === "") return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

module.exports = {
  createAiProviders,
  analyzeWithProviders,
  toStrictJsonSchema,
  isRetryableError,
  PROVIDER_IDS
};
