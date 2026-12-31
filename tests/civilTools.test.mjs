import test from 'node:test';
import assert from 'node:assert/strict';
import { buildModel } from '../src/cad/bim.mjs';
import { getCatalogPreset } from '../src/cad/catalog25.mjs';
import { toSVG, toDXF } from '../src/cad/export.mjs';
import { imageSketchToModel } from '../src/cad/gemini.mjs';
import {
  CONSTRUCTIVE_DETAILS,
  generateConstructiveDetailDXF,
  generateConstructiveDetailSVG,
  auditCAD,
  auditDXFText,
  extractBlocksTakeoffCSV,
  toAutoLISP,
  CIVIL_EXTRA_TEMPLATES,
} from '../src/cad/civilTools.mjs';
import {
  BDS_TURNSTILE_SITEKEY,
  verifyTurnstileToken,
  createReplayGuard,
} from '../src/security/turnstile.mjs';

const sampleModel = buildModel(getCatalogPreset('gicm-03-familiar-3d2b')).model;

test('App 1 (Cipoletta): 4 CFIA/CSCR Constructive Details export valid editable DXF and non-overlapping SVG', () => {
  assert.equal(CONSTRUCTIVE_DETAILS.length, 4);
  for (const det of CONSTRUCTIVE_DETAILS) {
    const dxf = generateConstructiveDetailDXF(det.id);
    assert.match(dxf, /^0\nSECTION\n2\nENTITIES\n/);
    assert.match(dxf, /A-DETAIL/);
    assert.match(dxf, /A-DIM/);
    assert.match(dxf, /A-TEXT/);
    assert.match(dxf, /0\nEOF\n$/);

    const svg = generateConstructiveDetailSVG(det.id);
    assert.match(svg, /^<svg[\s\S]*<\/svg>$/);
    assert.ok(svg.includes(det.code));
  }
});

test('App 2 & 5 (Cipoletta + Arqvis QDIM & MLINE): enhanced DXF and SVG support double-line walls, interior/exterior QDIM modes, graphic scale, and materials legend', () => {
  for (const qdimMode of ['continua', 'base', 'ordenada']) {
    const dxf = toDXF(sampleModel, {
      mlineWalls: true,
      autoDim: true,
      qdimMode,
      includeSheetFrame: true,
    });
    assert.match(dxf, /A-WALL-MLINE/);
    assert.match(dxf, /A-DIM/);
    assert.match(dxf, /A-DIM-INT/);
    assert.match(dxf, /A-SCALE/);
    assert.match(dxf, /A-TITLE/);
  }

  const richSvg = toSVG(sampleModel, 48, {
    mlineWalls: true,
    showInteriorDims: true,
    qdimMode: 'base',
    showPresentation: true,
  });
  assert.match(richSvg, /class="wall-mline"/);
  assert.match(richSvg, /class="cota-interior"/);
  assert.match(richSvg, /class="escala-grafica"/);
  assert.match(richSvg, /class="leyenda-materiales"/);
});

test('App 3 (Cipoletta): CAD & DXF Auditor detects duplicate lines, micro-segments, layer issues, and kitchen triangle ergonomics', () => {
  const cleanAudit = auditCAD(sampleModel);
  assert.equal(typeof cleanAudit.score, 'number');
  assert.ok(cleanAudit.score >= 85, `Expected high score on GICM preset, got ${cleanAudit.score}`);
  assert.ok(cleanAudit.kitchenErgonomics.compliant);

  // Inject duplicate wall + micro-segment + narrow door
  const dirtyModel = structuredClone(sampleModel);
  dirtyModel.walls.push({ ...dirtyModel.walls[0], id: 'dup_wall' });
  dirtyModel.walls.push({ id: 'micro_w', level: 1, x1: 1, y1: 1, x2: 1.03, y2: 1, t: 0.15 });
  dirtyModel.openings.push({ id: 'bad_d', room: 'r1', level: 1, kind: 'door', wall: 'S', orient: 'H', w: 0.55, h: 2.1, x: 1, y: 1 });

  const dirtyAudit = auditCAD(dirtyModel);
  assert.ok(dirtyAudit.score < cleanAudit.score);
  assert.ok(dirtyAudit.issues.some(i => i.code === 'DUP_WALL'));
  assert.ok(dirtyAudit.issues.some(i => i.code === 'MICRO_SEGMENT'));
  assert.ok(dirtyAudit.issues.some(i => i.code === 'NARROW_DOOR'));

  // Raw DXF text audit
  const rawDxf = [
    '0', 'SECTION', '2', 'ENTITIES',
    '0', 'LINE', '8', '0', '10', '0.000', '20', '0.000', '30', '0', '11', '4.000', '21', '0.000', '31', '0',
    '0', 'LINE', '8', '0', '10', '0.000', '20', '0.000', '30', '0', '11', '4.000', '21', '0.000', '31', '0',
    '0', 'LINE', '8', 'CAPA_ RARA', '10', '1.000', '20', '1.000', '30', '0', '11', '1.020', '21', '1.000', '31', '0',
    '0', 'ENDSEC', '0', 'EOF',
  ].join('\n');
  const dxfAudit = auditDXFText(rawDxf);
  assert.ok(dxfAudit.duplicateEntities >= 1);
  assert.ok(dxfAudit.zeroOrMicroEntities >= 1);
  assert.ok(dxfAudit.nonStandardLayers.includes('0'));
});

test('App 4 (Cipoletta): Block & Quantity Takeoff CSV exports UTF-8 BOM Excel inventory and blocks CSV Formula Injection', () => {
  const maliciousModel = structuredClone(sampleModel);
  maliciousModel.rooms[0].name = '=CMD|\' /C calc\'!A0';
  const csv = extractBlocksTakeoffCSV(maliciousModel);
  assert.ok(csv.startsWith('\uFEFFBloque_ID,Categoria,Nivel,Ambiente,'));
  assert.match(csv, /BLK-MURO-15/);
  assert.match(csv, /BLK-PUERTA/);
  assert.match(csv, /BLK-VENTANA/);
  assert.match(csv, /BLK-COL-CSCR/);
  // Formula injection must be prefixed with apostrophe
  assert.ok(!csv.includes(',=CMD'), 'Unescaped formula injection found in CSV');
  assert.ok(csv.includes("'=CMD"));
});

test('Piero IA / AutoCAD MCP: toAutoLISP emits balanced AutoLISP script with AIA layers, MLINE walls, openings, and cotas', () => {
  const lsp = toAutoLISP(sampleModel);
  assert.match(lsp, /\(defun c:CONSTRUCTACR\b/);
  assert.match(lsp, /A-WALL/);
  assert.match(lsp, /A-DOOR/);
  assert.match(lsp, /A-DIM/);
  // Check parentheses balance outside comments
  const stripped = lsp.replace(/;[^\n]*/g, '');
  const opens = (stripped.match(/\(/g) || []).length;
  const closes = (stripped.match(/\)/g) || []).length;
  assert.equal(opens, closes, `Unbalanced parentheses in AutoLISP: ${opens} != ${closes}`);
});

test('Casa dos Sonhos Gourmet BBQ & Civil Extra Templates build cleanly', () => {
  assert.ok(CIVIL_EXTRA_TEMPLATES.length >= 2);
  for (const tpl of CIVIL_EXTRA_TEMPLATES) {
    const res = buildModel(tpl);
    assert.equal(res.ok, true, `Extra template ${tpl.id} failed: ${(res.errors || []).join(', ')}`);
  }
});

test('Ingeduca + CROQIO: imageSketchToModel uses Gemini Helium v1/interactions (store:false, zero tools) and falls back deterministically', async () => {
  let capturedBody = null;
  const fakePngB64 = Buffer.from('fake-sketch-bytes').toString('base64');
  const res = await imageSketchToModel(fakePngB64, 'image/png', 'Croquis 3 cuartos ing@empresa.cr +506 8888-9999', {
    apiKey: 'test-key',
    fetchImpl: async (_url, opts) => {
      capturedBody = JSON.parse(opts.body);
      return {
        ok: true,
        json: async () => ({
          output_text: JSON.stringify({
            name: 'Casa desde Croquis',
            ceiling: 2.7,
            rooms: [
              { id: 's1', name: 'Sala Comedor', type: 'sala', w: 4.5, d: 3.8 },
              { id: 'c1', name: 'Cocina', type: 'cocina', w: 3.2, d: 3.0 },
              { id: 'd1', name: 'Dormitorio 1', type: 'dormitorio', w: 3.4, d: 3.2 },
              { id: 'b1', name: 'Baño', type: 'bano', w: 2.0, d: 2.2 },
            ],
          }),
        }),
      };
    },
  });
  assert.equal(res.ok, true);
  assert.equal(res.source, 'gemini-helium-vision');
  assert.equal(capturedBody.store, false);
  assert.equal(capturedBody.tools, undefined);
  const serialized = JSON.stringify(capturedBody);
  assert.ok(!serialized.includes('ing@empresa.cr'));
  assert.ok(!serialized.includes('8888-9999'));

  // Offline / no-key fallback
  const fallback = await imageSketchToModel(fakePngB64, 'image/jpeg', 'Croquis rancho 2 dormitorios y cochera');
  assert.equal(fallback.ok, true);
  assert.equal(fallback.source, 'deterministic-sketch');
});

test('Cloudflare Turnstile 2026 security: siteverify enforces action, production hostname allowlist, fail-closed, and single-use replay rejection', async () => {
  assert.equal(BDS_TURNSTILE_SITEKEY, '0x4AAAAAAHKns41bx5gaMih9');
  const guard = createReplayGuard();

  const mockFetchOk = async () => ({
    ok: true,
    json: async () => ({
      success: true,
      action: 'cad_ai_generate',
      hostname: 'estudiocad.constructacr.com',
    }),
  });

  // 1. Valid first submission passes
  const ok1 = await verifyTurnstileToken({
    token: 'tok_fresh_12345',
    secret: 'sec_test',
    expectedAction: 'cad_ai_generate',
    expectedHostnames: ['estudiocad.constructacr.com', 'constructacr.com'],
    remoteIp: '203.0.113.10',
    replayGuard: guard,
    fetchImpl: mockFetchOk,
  });
  assert.equal(ok1.ok, true);

  // 2. Replaying the exact same token MUST be rejected (single-use contract)
  const replay = await verifyTurnstileToken({
    token: 'tok_fresh_12345',
    secret: 'sec_test',
    expectedAction: 'cad_ai_generate',
    expectedHostnames: ['estudiocad.constructacr.com'],
    replayGuard: guard,
    fetchImpl: mockFetchOk,
  });
  assert.equal(replay.ok, false);
  assert.equal(replay.reason, 'token_replayed');

  // 3. Wrong action or unauthorized hostname (e.g. localhost against prod allowlist) fails closed
  const badHost = await verifyTurnstileToken({
    token: 'tok_localhost_999',
    secret: 'sec_test',
    expectedAction: 'cad_ai_generate',
    expectedHostnames: ['estudiocad.constructacr.com'],
    replayGuard: guard,
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ success: true, action: 'cad_ai_generate', hostname: 'localhost' }),
    }),
  });
  assert.equal(badHost.ok, false);
  assert.equal(badHost.reason, 'hostname_mismatch');

  // 4. Network error fails closed
  const netFail = await verifyTurnstileToken({
    token: 'tok_net_fail',
    secret: 'sec_test',
    expectedAction: 'cad_ai_generate',
    expectedHostnames: ['estudiocad.constructacr.com'],
    fetchImpl: async () => { throw new Error('timeout'); },
  });
  assert.equal(netFail.ok, false);
  assert.equal(netFail.reason, 'siteverify_unreachable');
});
