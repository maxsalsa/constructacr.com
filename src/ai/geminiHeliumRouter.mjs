/**
 * CONSTRUCTA CR × BDS <devs> — Gemini Helium Interactions API (v1) Router
 *
 * Production-ready, zero-dependency drop-in router for the stable Gemini
 * Interactions API (`POST https://generativelanguage.googleapis.com/v1/interactions`).
 *
 * Key guarantees:
 * - Defaults to `gemini-helium` and auto-migrates deprecated/legacy identifiers
 *   (`gemini-2.5-flash`, `gemini-2.5-*`, `gemini-2.0-*`, `gemini-1.5-*`,
 *   `gemini-4-argon`, `gemini-3-pro-preview`, `gemini-3.5-flash`, `gemini-3.7-flash`)
 *   to `gemini-helium`.
 * - Enforces `store: false` and zero attached `tools` to prevent prompt-injection
 *   exfiltration and preserve zero data retention by default.
 * - Uses a deterministic 25-second (`25_000` ms) `AbortSignal` timeout so
 *   serverless/edge routes never hang for 300s.
 */

export const GEMINI_INTERACTIONS_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1/interactions';

export const GEMINI_API_REVISION = '2026-05-20';
export const DEFAULT_GEMINI_MODEL = 'gemini-helium';
export const DEFAULT_TIMEOUT_MS = 25_000;

const DEPRECATED_MODEL_PATTERNS = [
  /^gemini-2\.5(?:-|$)/i,
  /^gemini-2\.0(?:-|$)/i,
  /^gemini-1\.5(?:-|$)/i,
  /^gemini-1\.0(?:-|$)/i,
  /^gemini-pro$/i,
  /^gemini-4-argon$/i,
  /^gemini-3-pro-preview$/i,
  /^gemini-3\.5-flash$/i,
  /^gemini-3\.7-flash$/i,
];

const ALLOWED_THINKING_LEVELS = new Set([
  'minimal',
  'low',
  'medium',
  'high',
  'xhigh',
]);

/**
 * Normalizes any requested model identifier, migrating deprecated or empty
 * identifiers cleanly to `gemini-helium`.
 *
 * @param {string | undefined | null} requestedModel
 * @returns {{ model: string, migrated: boolean, originalModel: string | null }}
 */
export function normalizeGeminiModel(requestedModel) {
  if (typeof requestedModel !== 'string' || !requestedModel.trim()) {
    return {
      model: DEFAULT_GEMINI_MODEL,
      migrated: false,
      originalModel: null,
    };
  }

  const raw = requestedModel.trim().replace(/^models\//i, '');
  const isDeprecated = DEPRECATED_MODEL_PATTERNS.some((re) => re.test(raw));

  if (isDeprecated) {
    return {
      model: DEFAULT_GEMINI_MODEL,
      migrated: true,
      originalModel: raw,
    };
  }

  return {
    model: raw,
    migrated: false,
    originalModel: raw,
  };
}

/**
 * Builds a hardened `v1/interactions` JSON payload with `store: false` and
 * zero tools attached.
 *
 * @param {object} options
 * @param {string | Array<object>} options.input
 * @param {string} [options.model]
 * @param {string} [options.systemInstruction]
 * @param {'minimal' | 'low' | 'medium' | 'high' | 'xhigh'} [options.thinkingLevel]
 * @param {number} [options.maxOutputTokens]
 * @param {object} [options.responseFormat]
 * @returns {{ payload: object, modelInfo: { model: string, migrated: boolean, originalModel: string | null } }}
 */
export function buildInteractionPayload({
  input,
  model,
  systemInstruction,
  thinkingLevel,
  maxOutputTokens,
  responseFormat,
} = {}) {
  if (
    input === undefined ||
    input === null ||
    (typeof input === 'string' && !input.trim()) ||
    (Array.isArray(input) && input.length === 0)
  ) {
    throw new TypeError('Gemini interaction `input` must be a non-empty string or content array.');
  }

  const modelInfo = normalizeGeminiModel(model);

  const payload = {
    model: modelInfo.model,
    input,
    store: false,
  };

  if (typeof systemInstruction === 'string' && systemInstruction.trim()) {
    payload.system_instruction = systemInstruction.trim();
  }

  const generationConfig = {};
  if (thinkingLevel !== undefined) {
    const normalizedLevel = String(thinkingLevel).toLowerCase();
    if (!ALLOWED_THINKING_LEVELS.has(normalizedLevel)) {
      throw new RangeError(
        `Unsupported thinkingLevel "${thinkingLevel}". Expected one of: ${Array.from(ALLOWED_THINKING_LEVELS).join(', ')}.`,
      );
    }
    generationConfig.thinking_level = normalizedLevel;
  }

  if (typeof maxOutputTokens === 'number' && Number.isFinite(maxOutputTokens)) {
    generationConfig.max_output_tokens = Math.max(32_768, Math.trunc(maxOutputTokens));
  }

  if (Object.keys(generationConfig).length > 0) {
    payload.generation_config = generationConfig;
  }

  if (responseFormat && typeof responseFormat === 'object') {
    payload.response_format = responseFormat;
  }

  // Explicitly ensure `tools` is never attached (zero-tool security posture).
  delete payload.tools;

  return { payload, modelInfo };
}

/**
 * Extracts concatenated output text from a Gemini `v1/interactions` response.
 *
 * @param {object} interaction
 * @returns {string}
 */
export function extractOutputText(interaction) {
  if (!interaction || typeof interaction !== 'object') {
    return '';
  }

  if (typeof interaction.output_text === 'string') {
    return interaction.output_text;
  }

  if (!Array.isArray(interaction.steps)) {
    return '';
  }

  const chunks = [];
  for (const step of interaction.steps) {
    if (!step || step.type !== 'model_output' || !Array.isArray(step.content)) {
      continue;
    }
    for (const part of step.content) {
      if (part && part.type === 'text' && typeof part.text === 'string') {
        chunks.push(part.text);
      }
    }
  }

  return chunks.join('');
}

/**
 * Executes a stateless, zero-tool Gemini Interactions API (`v1`) request with a
 * 25-second `AbortSignal` timeout to prevent 300s serverless hangs.
 *
 * @param {object} options
 * @param {string | Array<object>} options.input
 * @param {string} [options.model]
 * @param {string} [options.apiKey]
 * @param {string} [options.systemInstruction]
 * @param {'minimal' | 'low' | 'medium' | 'high' | 'xhigh'} [options.thinkingLevel]
 * @param {number} [options.maxOutputTokens]
 * @param {object} [options.responseFormat]
 * @param {number} [options.timeoutMs=25000]
 * @param {AbortSignal} [options.signal]
 * @param {typeof fetch} [options.fetchImpl=globalThis.fetch]
 * @param {string} [options.endpoint=GEMINI_INTERACTIONS_ENDPOINT]
 * @returns {Promise<{ id: string | null, status: string, model: string, migratedModel: boolean, originalModel: string | null, outputText: string, raw: object }>}
 */
export async function createGeminiHeliumInteraction(options = {}) {
  const {
    apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    signal: callerSignal,
    fetchImpl = globalThis.fetch,
    endpoint = GEMINI_INTERACTIONS_ENDPOINT,
  } = options;

  if (typeof apiKey !== 'string' || !apiKey.trim()) {
    throw new Error('Missing Gemini API key (`apiKey` option or `GEMINI_API_KEY` env var).');
  }

  if (typeof fetchImpl !== 'function') {
    throw new TypeError('A valid `fetch` implementation is required.');
  }

  const effectiveTimeoutMs =
    typeof timeoutMs === 'number' && timeoutMs > 0 && timeoutMs <= 60_000
      ? timeoutMs
      : DEFAULT_TIMEOUT_MS;

  const { payload, modelInfo } = buildInteractionPayload(options);

  const timeoutController = new AbortController();
  const timer = setTimeout(() => {
    timeoutController.abort(
      new DOMException(
        `Gemini Interactions request timed out after ${effectiveTimeoutMs}ms`,
        'TimeoutError',
      ),
    );
  }, effectiveTimeoutMs);

  const combinedSignal = callerSignal
    ? AbortSignal.any([callerSignal, timeoutController.signal])
    : timeoutController.signal;

  try {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Api-Revision': GEMINI_API_REVISION,
        'x-goog-api-key': apiKey.trim(),
      },
      body: JSON.stringify(payload),
      signal: combinedSignal,
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      const err = new Error(
        `Gemini Interactions API HTTP ${response.status}: ${errorText.slice(0, 400)}`,
      );
      err.status = response.status;
      throw err;
    }

    const data = await response.json();
    return {
      id: typeof data?.id === 'string' ? data.id : null,
      status: typeof data?.status === 'string' ? data.status : 'completed',
      model: modelInfo.model,
      migratedModel: modelInfo.migrated,
      originalModel: modelInfo.originalModel,
      outputText: extractOutputText(data),
      raw: data,
    };
  } finally {
    clearTimeout(timer);
  }
}
