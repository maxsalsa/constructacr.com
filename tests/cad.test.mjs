import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { buildModel, validateSpec, estimateCost, getFloorModel, snapToGrid, LIMITS } from '../src/cad/bim.mjs';
import { toSVG, toSheetSVG, exportAllSheetsSVG, CFIA_SHEETS, toDXF, toOBJ, toGLB, toIFC, ifcGuid, seal, sha256 } from '../src/cad/export.mjs';
import { parseProse, proseToModel } from '../src/cad/gemini.mjs';
import { CATALOG_25, listCatalogPresets, getCatalogPreset } from '../src/cad/catalog25.mjs';
import {
  BUDGET_VERSIONS,
  createBudgetFromModel,
  calculateBudget,
  computePartidaUnitCostCRC,
  duplicatePartidaWithResources,
  transitionBudgetVersion,
} from '../src/budget/apuEngine.mjs';
import { generateBudgetQuotePdf } from '../src/budget/budgetPdf.mjs';

const spec = parseProse('casa con 3 dormitorios, 2 banos, comedor y garaje');
const r = buildModel(spec);
const m = r.model;

test('model ok and quantities (doors + windows)', () => {
  assert.ok(r.ok);
  assert.ok(m.quantities.area > 40);
  assert.ok(m.walls.length > 8);
  assert.ok(m.quantities.doors >= m.rooms.length);
  assert.ok(m.quantities.windows >= 1);
  assert.ok(m.openings.some(o => o.kind === 'door'));
  assert.ok(m.openings.some(o => o.kind === 'window'));
});

test('invalid specs rejected', () => {
  assert.equal(validateSpec({ rooms: [] }).ok, false);
  assert.equal(validateSpec({ ceiling: 2, rooms: [{ w: 3, d: 3 }] }).ok, false);
  assert.equal(validateSpec({ rooms: [{ w: -1, d: 3 }] }).ok, false);
  assert.equal(validateSpec({ levels: 9, rooms: [{ w: 3, d: 3 }] }).ok, false);
  assert.equal(validateSpec({ levels: 0, rooms: [{ w: 3, d: 3 }] }).ok, false);
  assert.equal(validateSpec(null).ok, false);
});

test('fuzz never throws', () => {
  for (let i = 0; i < 300; i++) {
    const rooms = Array.from({ length: i % 30 }, () => ({
      type: ['sala', 'x', 'bano'][i % 3],
      w: Math.random() * 40 - 5,
      d: Math.random() * 12,
    }));
    assert.doesNotThrow(() => buildModel({ rooms }));
  }
});

test('no overlapping rooms in default row packing', () => {
  for (const a of m.rooms) {
    for (const b of m.rooms) {
      if (a !== b) {
        assert.ok(
          a.x + a.w <= b.x + 1e-6 ||
            b.x + b.w <= a.x + 1e-6 ||
            a.y + a.d <= b.y + 1e-6 ||
            b.y + b.d <= a.y + 1e-6,
        );
      }
    }
  }
});

test('svg/dxf/obj include walls, doors and windows', () => {
  const svg = toSVG(m);
  const dxf = toDXF(m);
  assert.match(svg, /^<svg/);
  assert.match(svg, /opening-window/);
  assert.match(svg, /opening-door/);
  assert.match(dxf, /A-WALL[\s\S]*A-GLAZ[\s\S]*EOF|A-WALL[\s\S]*A-DOOR[\s\S]*EOF/);
  assert.match(toOBJ(m), /^# /);
});

test('glb structure', () => {
  const g = toGLB(m);
  assert.equal(g.readUInt32LE(0), 0x46546c67);
  assert.equal(g.readUInt32LE(8), g.length);
  assert.equal(g.length % 4, 0);
  const jl = g.readUInt32LE(12);
  const j = JSON.parse(g.subarray(20, 20 + jl).toString());
  assert.equal(j.asset.version, '2.0');
});

test('ifc deterministic', () => {
  const a = toIFC(m);
  assert.equal(a, toIFC(m));
  assert.match(a, /FILE_SCHEMA\(\('IFC4'\)\)/);
  assert.match(a, /IFCWALL/);
  assert.equal(ifcGuid('x').length, 22);
  assert.match(ifcGuid('x'), /^[0-9A-Za-z_$]{22}$/);
});

test('seal stable + cost', () => {
  assert.equal(seal(m), seal(structuredClone(m)));
  assert.ok(estimateCost(m).high > estimateCost(m).low);
});

test('gemini fallback without key and with failing fetch; PII redacted', async () => {
  assert.equal((await proseToModel('2 dormitorios')).source, 'deterministic');
  let body;
  const res = await proseToModel('2 dormitorios max@x.com', {
    apiKey: 'k',
    fetchImpl: async (_u, o) => {
      body = JSON.parse(o.body);
      assert.equal(o.headers['x-goog-api-key'], 'k');
      throw new Error('net');
    },
  });
  assert.equal(res.source, 'deterministic');
  assert.equal(body.store, false);
  assert.ok(!body.input.includes('max@x.com'));
});

const fixed = buildModel({
  name: 'Golden',
  ceiling: 2.6,
  rooms: [
    { id: 'a', name: 'Sala', type: 'sala', w: 4, d: 3.5 },
    { id: 'b', name: 'Cocina', type: 'cocina', w: 3, d: 3 },
  ],
}).model;

test('golden SVG snapshot', () => {
  const p = new URL('./golden/plan.svg', import.meta.url);
  const svg = toSVG(fixed);
  if (!existsSync(p)) writeFileSync(p, svg);
  assert.equal(svg, readFileSync(p, 'utf8'));
  assert.match(svg, /class="cota"/);
  assert.match(svg, /CFIA/);
  assert.match(svg, />A</);
});

test('pure-JS sha256 equals node crypto', () => {
  for (const s of ['', 'abc', 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(64), 'ñandú 🏠'.repeat(40), JSON.stringify(m)]) {
    assert.equal(sha256(s), createHash('sha256').update(s).digest('hex'));
  }
});

test('GLB round-trip', () => {
  const g = toGLB(fixed);
  const jl = g.readUInt32LE(12);
  const j = JSON.parse(g.subarray(20, 20 + jl).toString());
  const bo = 20 + jl + 8;
  const acc = j.accessors[0];
  const pos = new Float32Array(g.buffer.slice(g.byteOffset + bo, g.byteOffset + bo + acc.count * 12));
  assert.equal(pos.length / 3, acc.count);
  assert.equal(Math.max(...[...pos].filter((_, i) => i % 3 === 1)), Math.fround(fixed.ceiling));
  assert.equal(g.readUInt32LE(20 + jl + 4), 0x004e4942);
});

test('IFC round-trip: one IFCWALL per wall, refs resolve', () => {
  const t = toIFC(fixed);
  const ids = new Set([...t.matchAll(/^#(\d+)=/gm)].map(x => x[1]));
  assert.equal([...t.matchAll(/=IFCWALL\(/g)].length, fixed.allWalls.length);
  for (const x of t.matchAll(/#(\d+)/g)) assert.ok(ids.has(x[1]), 'dangling #' + x[1]);
});

// --- Kaizen Wave 2: 25 GICM Presets, Ley 7600, Multi-story P1..P8, 5 CFIA Sheets, Live APU & %PDF-1.4 ---

test('GICM Catalog has 25 distinct valid architectural presets that all build cleanly', () => {
  assert.equal(CATALOG_25.length, 25);
  const summary = listCatalogPresets();
  assert.equal(summary.length, 25);

  const seenIds = new Set();
  const seenCodes = new Set();
  for (const p of CATALOG_25) {
    assert.ok(!seenIds.has(p.id), `duplicate preset id ${p.id}`);
    assert.ok(!seenCodes.has(p.code), `duplicate preset code ${p.code}`);
    seenIds.add(p.id);
    seenCodes.add(p.code);

    const cloned = getCatalogPreset(p.id);
    assert.ok(cloned);
    const res = buildModel(cloned);
    assert.equal(res.ok, true, `Preset ${p.id} failed buildModel: ${(res.errors || []).join(', ')}`);
    assert.ok(res.model.quantities.area >= 20, `Preset ${p.id} area too small`);
  }
});

test('Ley 7600 / Adulto Mayor preset enforces 1:12 ramp (<=8.33%), doors >=0.90m, and Ø1.50m bath turning circle', () => {
  const p7600 = getCatalogPreset('gicm-02-ley7600-adulto-mayor');
  const res = buildModel(p7600);
  assert.equal(res.ok, true);
  assert.equal(res.warnings.length, 0, `Unexpected Ley 7600 warnings: ${res.warnings.join('; ')}`);

  const mod = res.model;
  assert.equal(mod.ley7600, true);
  assert.ok(mod.accessibility);
  assert.ok(mod.accessibility.slopePct <= LIMITS.ley7600MaxSlopePct + 0.01);
  assert.equal(mod.accessibility.compliantSlope, true);
  assert.ok(mod.ramp);
  assert.ok(mod.bathCircles.length >= 1);
  assert.ok(mod.bathCircles.every(c => c.diameterM >= 1.5 && c.fits));
  for (const d of mod.allOpenings.filter(o => o.kind === 'door')) {
    assert.ok(d.w >= 0.9, `Door ${d.id} width ${d.w} < 0.90m`);
  }

  const svg = toSVG(mod);
  assert.match(svg, /ley7600-turning-circle/);
  assert.match(svg, /ley7600-ramp/);

  // Negative check: steep 1:6 ramp and tiny 1.2m bath trigger Ley 7600 warnings
  const bad7600 = buildModel({
    name: 'Bad 7600',
    ley7600: true,
    accessibility: { riseM: 0.5, runM: 3.0, minDoorM: 0.8, turningDiameterM: 1.3 },
    rooms: [{ id: 'b1', name: 'Bano estrecho', type: 'bano', w: 1.2, d: 1.8, doorWidth: 0.75 }],
  });
  assert.equal(bad7600.ok, true);
  assert.ok(bad7600.warnings.some(w => /pendiente de rampa/.test(w)));
  assert.ok(bad7600.warnings.some(w => /bano Ley 7600/.test(w)));
});

test('Multi-story P1..P8 presets include U-stairs on every level, floor switcher models, and multi-storey IFC/GLB', () => {
  const p8 = getCatalogPreset('gicm-24-torre-usos-mixtos-p8');
  const res = buildModel(p8);
  assert.equal(res.ok, true);
  assert.equal(res.model.levels, 8);
  assert.equal(res.model.floors.length, 8);

  for (let lv = 1; lv <= 8; lv++) {
    const fm = getFloorModel(res.model, lv);
    assert.equal(fm.levelLabel, `P${lv}`);
    assert.ok(fm.rooms.some(rm => rm.type === 'escalera'), `Missing U-stair on P${lv}`);
  }

  const ifc = toIFC(res.model);
  assert.equal([...ifc.matchAll(/=IFCBUILDINGSTOREY\(/g)].length, 8);
  assert.equal([...ifc.matchAll(/=IFCWALL\(/g)].length, res.model.allWalls.length);

  const glb = toGLB(res.model);
  const jl = glb.readUInt32LE(12);
  const j = JSON.parse(glb.subarray(20, 20 + jl).toString());
  assert.ok(Math.abs(j.accessors[0].max[1] - 8 * p8.ceiling) < 0.01);
});

test('2D magnetic snap (5cm/10cm/25cm/50cm) and explicit room coordinates + custom window/door openings', () => {
  assert.equal(snapToGrid(1.234, 0.05), 1.25);
  assert.equal(snapToGrid(1.234, 0.1), 1.2);
  assert.equal(snapToGrid(1.36, 0.25), 1.25);
  assert.equal(snapToGrid(1.36, 0.5), 1.5);

  const custom = buildModel({
    name: 'Editable 2D',
    rooms: [
      { id: 'r1', name: 'Sala', type: 'sala', x: 0, y: 0, w: 4.5, d: 3.5 },
      { id: 'r2', name: 'Cocina', type: 'cocina', x: 4.5, y: 0, w: 3.0, d: 3.5 },
    ],
    openings: [
      { id: 'win_custom', room: 'r1', kind: 'window', wall: 'N', w: 1.5 },
      { id: 'door_custom', room: 'r2', kind: 'door', wall: 'E', w: 0.95 },
    ],
  });
  assert.equal(custom.ok, true);
  assert.equal(custom.model.rooms[1].x, 4.5);
  assert.ok(custom.model.openings.some(o => o.id === 'win_custom' && o.kind === 'window'));
  assert.ok(custom.model.openings.some(o => o.id === 'door_custom' && o.kind === 'door'));
});

test('All 5 CFIA A0 sheets (A-01, A-02, E-01, M-01, V-01 4 Vistas) export valid SVG without duplicate/overlapping text coords', () => {
  assert.equal(CFIA_SHEETS.length, 5);
  const all = exportAllSheetsSVG(m);
  assert.deepEqual(Object.keys(all), ['A-01', 'A-02', 'E-01', 'M-01', 'V-01']);

  assert.match(all['A-01'], /Planta Arquitectónica Acotada/);
  assert.match(all['A-02'], /CUMBRERA HG #26/);
  assert.match(all['E-01'], /columna-cscr/);
  assert.match(all['M-01'], /TP-1 \(120\/240V/);
  assert.match(all['V-01'], /VISTA CLIENTE/);
  assert.match(all['V-01'], /INGENIERO CFIA/);
  assert.match(all['V-01'], /vista-planta-cliente/);
  assert.match(all['V-01'], /vista-peatonal-cliente/);
  assert.match(all['V-01'], /vista-axonometrica-ingeniero/);
  assert.match(all['V-01'], /vista-elevacion-ingeniero/);

  for (const [code, svg] of Object.entries(all)) {
    assert.match(svg, /^<svg[\s\S]*<\/svg>$/, `Invalid SVG wrapper on ${code}`);
    const coords = new Set();
    for (const tm of svg.matchAll(/<text x="([^"]+)" y="([^"]+)"/g)) {
      const key = `${Math.round(Number(tm[1]))},${Math.round(Number(tm[2]))}`;
      assert.ok(!coords.has(key), `Text overlap at (${key}) on sheet ${code}`);
      coords.add(key);
    }
  }
});

test('APU Budget Engine: CRC/USD with BCCR FX, indirects, IVA rates (13/8/4/0%), and 4 version transitions', () => {
  let b = createBudgetFromModel(m, { currency: 'CRC', bccrRate: 500, ivaRate: 0.13 });
  assert.equal(b.activeVersion, 'Borrador IA');
  const sumCRC = calculateBudget(b);
  assert.ok(sumCRC.totalsCRC.directCRC > 1_000_000);
  assert.equal(
    sumCRC.totalsCRC.subtotalBeforeIvaCRC,
    +(sumCRC.totalsCRC.directCRC + sumCRC.totalsCRC.totalIndirectsCRC).toFixed(2),
  );
  assert.equal(sumCRC.totalsCRC.ivaCRC, +(sumCRC.totalsCRC.subtotalBeforeIvaCRC * 0.13).toFixed(2));
  assert.equal(sumCRC.totalsUSD.grandTotalUSD, +(sumCRC.totalsCRC.grandTotalCRC / 500).toFixed(2));

  // Switch currency to USD and IVA to 4%
  b.currency = 'USD';
  b.ivaRate = 0.04;
  const sumUSD = calculateBudget(b);
  assert.equal(sumUSD.currency, 'USD');
  assert.equal(sumUSD.display.grandTotal, sumUSD.totalsUSD.grandTotalUSD);
  assert.equal(sumUSD.totalsCRC.ivaCRC, +(sumUSD.totalsCRC.subtotalBeforeIvaCRC * 0.04).toFixed(2));

  // Walk through all 4 budget versions independently
  for (const ver of BUDGET_VERSIONS) {
    b = transitionBudgetVersion(b, ver, '2026-12-30T12:00:00Z');
    assert.equal(b.activeVersion, ver);
    assert.ok(b.versionSnapshots[ver]);
  }
});

test('duplicatePartidaWithResources deep-clones nested resources with independent IDs and zero shared-reference mutation', () => {
  const b = createBudgetFromModel(m);
  const orig = b.partidas[0];
  const origUnitBefore = computePartidaUnitCostCRC(orig).unitCRC;
  const origRes0Cost = orig.resources[0].costoUnitarioCRC;

  const dup = duplicatePartidaWithResources(orig);
  assert.notEqual(dup.id, orig.id);
  assert.notEqual(dup.resources, orig.resources);
  assert.equal(dup.resources.length, orig.resources.length);

  for (let i = 0; i < orig.resources.length; i++) {
    assert.notEqual(dup.resources[i], orig.resources[i], 'Resource object reference must not be shared');
    assert.notEqual(dup.resources[i].id, orig.resources[i].id, 'Cloned resource must get a fresh ID');
  }

  // Mutate duplicated partida's resources aggressively and verify original partida is 100% untouched
  dup.resources[0].costoUnitarioCRC = 999999;
  dup.resources[0].nombre = 'MODIFICADO EN COPIA';
  dup.resources.push({ id: 'extra', tipo: 'material', nombre: 'Aditivo', unidad: 'kg', rendimiento: 2, costoUnitarioCRC: 5000 });

  assert.equal(orig.resources[0].costoUnitarioCRC, origRes0Cost);
  assert.notEqual(orig.resources[0].nombre, 'MODIFICADO EN COPIA');
  assert.equal(computePartidaUnitCostCRC(orig).unitCRC, origUnitBefore);
  assert.ok(computePartidaUnitCostCRC(dup).unitCRC > origUnitBefore);
});

test('Client %PDF-1.4 quote generator emits valid %PDF-1.4 header, xref table, SHA-256 seal, and %%EOF', () => {
  const b = createBudgetFromModel(m, { currency: 'CRC', bccrRate: 512.5, activeVersion: 'Aprobado' });
  const pdfBuf = generateBudgetQuotePdf(b, { cliente: 'Constructora Valle Central S.A.', fecha: '2026-12-30' });
  assert.ok(pdfBuf.length > 1500);
  const txt = new TextDecoder('latin1').decode(pdfBuf);
  assert.ok(txt.startsWith('%PDF-1.4\n'));
  assert.ok(txt.trimEnd().endsWith('%%EOF'));
  assert.match(txt, /CONSTRUCTA CR - PRESUPUESTO APU/);
  assert.match(txt, /Constructora Valle Central S\.A\./);
  assert.match(txt, /Sello SHA-256 verificable:/);
  assert.match(txt, /xref\n0 8\n/);
});

test('public/studio/index.html accessibility: every static input/select/textarea has id or name and accessible label', () => {
  const html = readFileSync(new URL('../public/studio/index.html', import.meta.url), 'utf8');
  for (const tag of html.matchAll(/<(input|select|textarea)\b[^>]*>/gi)) {
    const el = tag[0];
    assert.ok(/\bid="[^"]+"/.test(el) || /\bname="[^"]+"/.test(el), `Control missing id/name: ${el}`);
    assert.ok(/\baria-label="[^"]+"/.test(el), `Control missing aria-label: ${el}`);
  }
});
