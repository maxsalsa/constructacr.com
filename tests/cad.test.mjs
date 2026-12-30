import test from 'node:test'; import assert from 'node:assert/strict';
import { buildModel, validateSpec, estimateCost } from '../src/cad/bim.mjs';
import { toSVG, toDXF, toOBJ, toGLB, toIFC, ifcGuid, seal } from '../src/cad/export.mjs';
import { parseProse, proseToModel } from '../src/cad/gemini.mjs';
const spec = parseProse('casa con 3 dormitorios, 2 banos, comedor y garaje');
const r = buildModel(spec); const m = r.model;
test('model ok and quantities', () => { assert.ok(r.ok); assert.ok(m.quantities.area > 40); assert.ok(m.walls.length > 8); });
test('invalid specs rejected', () => { assert.equal(validateSpec({ rooms: [] }).ok, false); assert.equal(validateSpec({ ceiling: 2, rooms: [{ w: 3, d: 3 }] }).ok, false); assert.equal(validateSpec({ rooms: [{ w: -1, d: 3 }] }).ok, false); assert.equal(validateSpec(null).ok, false); });
test('fuzz never throws', () => { for (let i = 0; i < 300; i++) { const rooms = Array.from({ length: i % 30 }, () => ({ type: ['sala', 'x', 'bano'][i % 3], w: Math.random() * 40 - 5, d: Math.random() * 12 })); assert.doesNotThrow(() => buildModel({ rooms })); } });
test('no overlapping rooms', () => { for (const a of m.rooms) for (const b of m.rooms) if (a !== b) assert.ok(a.x + a.w <= b.x + 1e-6 || b.x + b.w <= a.x + 1e-6 || a.y + a.d <= b.y + 1e-6 || b.y + b.d <= a.y + 1e-6); });
test('svg/dxf/obj', () => { assert.match(toSVG(m), /^<svg/); assert.match(toDXF(m), /A-WALL[\s\S]*EOF/); assert.match(toOBJ(m), /^# /); });
test('glb structure', () => { const g = toGLB(m); assert.equal(g.readUInt32LE(0), 0x46546C67); assert.equal(g.readUInt32LE(8), g.length); assert.equal(g.length % 4, 0); const jl = g.readUInt32LE(12); const j = JSON.parse(g.subarray(20, 20 + jl).toString()); assert.equal(j.asset.version, '2.0'); });
test('ifc deterministic', () => { const a = toIFC(m); assert.equal(a, toIFC(m)); assert.match(a, /FILE_SCHEMA\(\('IFC4'\)\)/); assert.match(a, /IFCWALL/); assert.equal(ifcGuid('x').length, 22); assert.match(ifcGuid('x'), /^[0-9A-Za-z_$]{22}$/); });
test('seal stable + cost', () => { assert.equal(seal(m), seal(structuredClone(m))); assert.ok(estimateCost(m).high > estimateCost(m).low); });
test('gemini fallback without key and with failing fetch; PII redacted', async () => {
  assert.equal((await proseToModel('2 dormitorios')).source, 'deterministic');
  let body; const res = await proseToModel('2 dormitorios max@x.com', { apiKey: 'k', fetchImpl: async (u, o) => { body = JSON.parse(o.body); assert.equal(o.headers['x-goog-api-key'], 'k'); throw new Error('net'); } });
  assert.equal(res.source, 'deterministic'); assert.equal(body.store, false); assert.ok(!body.input.includes('max@x.com'));
});

// --- studio upgrade tests ---
import { sha256 } from '../src/cad/export.mjs';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const fixed = buildModel({ name: 'Golden', ceiling: 2.6, rooms: [{ id: 'a', name: 'Sala', type: 'sala', w: 4, d: 3.5 }, { id: 'b', name: 'Cocina', type: 'cocina', w: 3, d: 3 }] }).model;
test('golden SVG snapshot', () => {
  const p = new URL('./golden/plan.svg', import.meta.url); const svg = toSVG(fixed);
  if (!existsSync(p)) writeFileSync(p, svg);
  assert.equal(svg, readFileSync(p, 'utf8'));
  assert.match(svg, /class="cota"/); assert.match(svg, /CFIA/); assert.match(svg, />A</);
});
test('pure-JS sha256 equals node crypto', () => {
  for (const s of ['', 'abc', 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(64), 'ñandú 🏠'.repeat(40), JSON.stringify(m)])
    assert.equal(sha256(s), createHash('sha256').update(s).digest('hex'));
});
test('GLB round-trip', () => {
  const g = toGLB(fixed), jl = g.readUInt32LE(12), j = JSON.parse(g.subarray(20, 20 + jl).toString());
  const bo = 20 + jl + 8, acc = j.accessors[0];
  const pos = new Float32Array(g.buffer.slice(g.byteOffset + bo, g.byteOffset + bo + acc.count * 12));
  assert.equal(pos.length / 3, acc.count); assert.equal(Math.max(...[...pos].filter((_, i) => i % 3 === 1)), Math.fround(fixed.ceiling));
  assert.equal(g.readUInt32LE(20 + jl + 4), 0x004E4942);
});
test('IFC round-trip: one IFCWALL per wall, refs resolve', () => {
  const t = toIFC(fixed); const ids = new Set([...t.matchAll(/^#(\d+)=/gm)].map(x => x[1]));
  assert.equal([...t.matchAll(/=IFCWALL\(/g)].length, fixed.walls.length);
  for (const x of t.matchAll(/#(\d+)/g)) assert.ok(ids.has(x[1]), 'dangling #' + x[1]);
});
