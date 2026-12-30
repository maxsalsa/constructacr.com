import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_TIMEOUT_MS,
  GEMINI_INTERACTIONS_ENDPOINT,
  buildInteractionPayload,
  createGeminiHeliumInteraction,
  normalizeGeminiModel,
} from '../src/ai/geminiHeliumRouter.mjs';

import {
  CONSTRUCTA_LLMS_TXT,
  buildAgenticSecurityHeaders,
  handleAgenticRequest,
  prefersMarkdown,
} from '../src/edge/agenticHeaders.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

test('Login.jsx remains 100% untouched (exact SHA-256 and OAuth contract)', () => {
  const loginPath = path.join(REPO_ROOT, 'src', 'components', 'Login.jsx');
  const raw = fs.readFileSync(loginPath);
  const sha256 = crypto.createHash('sha256').update(raw).digest('hex');

  assert.equal(
    sha256,
    '764487913b66b4c46d796e6d5a2a115c04c142c7325993416730f24673039b4a',
    'src/components/Login.jsx must remain byte-for-byte identical to production main',
  );

  const text = raw.toString('utf8');
  assert.match(text, /redirectTo:\s*'https:\/\/www\.constructacr\.com'/);
  assert.match(text, /Iniciar sesión con Google/);
});

test('Antigravity customizations and /theme preset are valid and complete', () => {
  const geminiMd = fs.readFileSync(path.join(REPO_ROOT, 'GEMINI.md'), 'utf8');
  assert.match(geminiMd, /gemini-helium/);
  assert.match(geminiMd, /v1\/interactions/);

  const ruleMd = fs.readFileSync(
    path.join(REPO_ROOT, '.agents', 'rules', 'constructacr-bds.md'),
    'utf8',
  );
  assert.match(ruleMd, /CONSTRUCTA CR/);

  const themeJson = JSON.parse(
    fs.readFileSync(
      path.join(REPO_ROOT, '.agents', 'themes', 'constructacr-blueprint.json'),
      'utf8',
    ),
  );
  assert.equal(typeof themeJson.name, 'string');
  assert.equal(themeJson.light, false);
  assert.equal(typeof themeJson.colors?.bg, 'string');
  assert.equal(typeof themeJson.colors?.accent, 'string');
  assert.equal(typeof themeJson.code?.keyword, 'string');
});

test('geminiHeliumRouter normalizes deprecated gemini-2.5-flash and legacy models to gemini-helium', () => {
  assert.deepEqual(normalizeGeminiModel('gemini-2.5-flash'), {
    model: 'gemini-helium',
    migrated: true,
    originalModel: 'gemini-2.5-flash',
  });

  assert.equal(normalizeGeminiModel('models/gemini-2.5-flash').model, 'gemini-helium');
  assert.equal(normalizeGeminiModel('gemini-2.5-pro').model, 'gemini-helium');
  assert.equal(normalizeGeminiModel('gemini-2.0-flash').model, 'gemini-helium');
  assert.equal(normalizeGeminiModel('gemini-1.5-pro').model, 'gemini-helium');
  assert.equal(normalizeGeminiModel('').model, DEFAULT_GEMINI_MODEL);
  assert.equal(normalizeGeminiModel('gemini-4-neon').model, 'gemini-4-neon');
});

test('geminiHeliumRouter uses v1/interactions with store: false, zero tools, and 25s AbortSignal timeout', async () => {
  assert.equal(
    GEMINI_INTERACTIONS_ENDPOINT,
    'https://generativelanguage.googleapis.com/v1/interactions',
  );
  assert.equal(DEFAULT_TIMEOUT_MS, 25_000);

  const { payload } = buildInteractionPayload({
    model: 'gemini-2.5-flash',
    input: 'Genera desglose CFIA / APC para vivienda BIM en Costa Rica.',
    thinkingLevel: 'low',
    maxOutputTokens: 4096,
  });

  assert.equal(payload.model, 'gemini-helium');
  assert.equal(payload.store, false);
  assert.equal('tools' in payload, false);
  assert.equal(payload.generation_config.thinking_level, 'low');
  assert.equal(payload.generation_config.max_output_tokens, 32_768);

  let capturedUrl = null;
  let capturedInit = null;

  const mockFetch = async (url, init) => {
    capturedUrl = url;
    capturedInit = init;
    return new Response(
      JSON.stringify({
        id: 'inter_constructa_001',
        status: 'completed',
        steps: [
          {
            type: 'model_output',
            content: [{ type: 'text', text: 'Checklist CFIA/APC y coordinación BIM listo.' }],
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const result = await createGeminiHeliumInteraction({
    apiKey: 'test-key-constructa',
    model: 'gemini-2.5-flash',
    input: 'Validar requisitos APC CFIA',
    fetchImpl: mockFetch,
  });

  assert.equal(capturedUrl, 'https://generativelanguage.googleapis.com/v1/interactions');
  assert.equal(capturedInit.method, 'POST');
  assert.ok(capturedInit.signal instanceof AbortSignal);
  assert.equal(capturedInit.headers['Api-Revision'], '2026-05-20');

  const parsedBody = JSON.parse(capturedInit.body);
  assert.equal(parsedBody.model, 'gemini-helium');
  assert.equal(parsedBody.store, false);
  assert.equal('tools' in parsedBody, false);
  assert.equal(result.migratedModel, true);
  assert.equal(result.originalModel, 'gemini-2.5-flash');
  assert.equal(result.outputText, 'Checklist CFIA/APC y coordinación BIM listo.');

  // Verify deterministic AbortSignal timeout prevents 300s hangs
  const hangingFetch = (_url, init) =>
    new Promise((_resolve, reject) => {
      init.signal.addEventListener('abort', () => {
        reject(init.signal.reason || new Error('Aborted'));
      });
    });

  await assert.rejects(
    () =>
      createGeminiHeliumInteraction({
        apiKey: 'test-key-constructa',
        input: 'Simular hang serverless',
        timeoutMs: 35,
        fetchImpl: hangingFetch,
      }),
    /timed out after 35ms/i,
  );
});

test('agenticHeaders and public assets pass is-agentic & OWASP checks', async () => {
  const publicLlms = fs.readFileSync(path.join(REPO_ROOT, 'public', 'llms.txt'), 'utf8');
  const publicRobots = fs.readFileSync(path.join(REPO_ROOT, 'public', 'robots.txt'), 'utf8');

  assert.match(publicLlms, /^# CONSTRUCTA CR/m);
  assert.match(publicLlms, /CFIA/);
  assert.match(publicLlms, /APC/);
  assert.match(publicLlms, /BIM/);
  assert.match(publicRobots, /Allow:\s*\/llms\.txt/);

  assert.equal(prefersMarkdown('text/markdown, text/html;q=0.8'), true);
  assert.equal(prefersMarkdown('text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'), false);

  const mdResponse = await handleAgenticRequest(
    new Request('https://constructacr.com/', {
      headers: { Accept: 'text/markdown' },
    }),
  );
  assert.equal(mdResponse.status, 200);
  assert.match(mdResponse.headers.get('content-type') || '', /^text\/markdown/i);
  assert.match(mdResponse.headers.get('vary') || '', /Accept/i);
  assert.equal(mdResponse.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(mdResponse.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.equal(mdResponse.headers.get('x-frame-options'), 'SAMEORIGIN');

  const mdText = await mdResponse.text();
  assert.equal(mdText, CONSTRUCTA_LLMS_TXT);

  const llmsResponse = await handleAgenticRequest(
    new Request('https://constructacr.com/llms.txt'),
  );
  assert.equal(llmsResponse.status, 200);
  assert.match(llmsResponse.headers.get('content-type') || '', /^text\/markdown/i);

  const htmlResponse = await handleAgenticRequest(
    new Request('https://constructacr.com/', {
      headers: { Accept: 'text/html' },
    }),
    () =>
      new Response('<!doctype html><html lang="es"><title>CONSTRUCTA CR</title></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8', Vary: 'Accept-Encoding' },
      }),
  );
  assert.equal(htmlResponse.status, 200);
  assert.equal(htmlResponse.headers.get('vary'), 'Accept-Encoding, Accept');
  assert.equal(htmlResponse.headers.get('x-content-type-options'), 'nosniff');

  const headersMap = buildAgenticSecurityHeaders();
  assert.equal(headersMap['X-Content-Type-Options'], 'nosniff');
  assert.equal(headersMap.Vary, 'Accept');
});
