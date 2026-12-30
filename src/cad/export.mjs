import { createHash } from 'node:crypto';
const f = n => (+n).toFixed(3);
export const seal = s => createHash('sha256').update(typeof s === 'string' ? s : JSON.stringify(s)).digest('hex');

export function toSVG(m, scale = 50) {
  const pad = 40, W = m.width * scale + pad * 2, H = m.depth * scale + pad * 2 + 60;
  const X = x => pad + x * scale, Y = y => pad + y * scale;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let o = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Plano ${esc(m.name)}"><rect width="100%" height="100%" fill="#fff"/>`;
  for (const r of m.rooms) o += `<rect x="${X(r.x)}" y="${Y(r.y)}" width="${r.w * scale}" height="${r.d * scale}" fill="#f4f1ea"/><text x="${X(r.x + r.w / 2)}" y="${Y(r.y + r.d / 2)}" font-size="11" text-anchor="middle" font-family="sans-serif">${esc(r.name)}</text><text x="${X(r.x + r.w / 2)}" y="${Y(r.y + r.d / 2) + 13}" font-size="9" text-anchor="middle" fill="#555" font-family="sans-serif">${(r.w * r.d).toFixed(1)} m2</text>`;
  for (const w of m.walls) o += `<line x1="${X(w.x1)}" y1="${Y(w.y1)}" x2="${X(w.x2)}" y2="${Y(w.y2)}" stroke="#222" stroke-width="${w.t * scale * 0.6}" stroke-linecap="square"/>`;
  for (const d of m.openings) o += `<line x1="${X(d.x - d.w / 2)}" y1="${Y(d.y)}" x2="${X(d.x + d.w / 2)}" y2="${Y(d.y)}" stroke="#fff" stroke-width="5"/><path d="M${X(d.x - d.w / 2)} ${Y(d.y)} a${d.w * scale} ${d.w * scale} 0 0 1 ${d.w * scale} ${-d.w * scale}" fill="none" stroke="#a33" stroke-width="1"/>`;
  const y0 = Y(m.depth) + 28;
  o += `<text x="${pad}" y="${y0}" font-size="11" font-family="sans-serif">${esc(m.name)} | ${m.width} x ${m.depth} m | ${m.quantities.area} m2 | esc. 1:${Math.round(1000 / scale * 1)} | SELLO ${seal(m).slice(0, 12)}</text><text x="${pad}" y="${y0 + 14}" font-size="9" fill="#a33" font-family="sans-serif">Referencial: requiere firma de profesional (CFIA).</text></svg>`;
  return o;
}

export function toDXF(m) {
  const g = [];
  const line = (a, b, c, d, layer) => g.push('0', 'LINE', '8', layer, '10', f(a), '20', f(b), '30', '0', '11', f(c), '21', f(d), '31', '0');
  g.push('0', 'SECTION', '2', 'ENTITIES');
  m.walls.forEach(w => line(w.x1, w.y1, w.x2, w.y2, 'A-WALL'));
  m.openings.forEach(o => line(o.x - o.w / 2, o.y, o.x + o.w / 2, o.y, 'A-DOOR'));
  m.rooms.forEach(r => g.push('0', 'TEXT', '8', 'A-TEXT', '10', f(r.x + 0.2), '20', f(r.y + 0.3), '30', '0', '40', '0.2', '1', r.name));
  g.push('0', 'ENDSEC', '0', 'EOF');
  return g.join('\n') + '\n';
}

function boxes(m) {
  const out = [];
  for (const w of m.walls) {
    const dx = w.x2 - w.x1, dy = w.y2 - w.y1, len = Math.hypot(dx, dy), t = w.t / 2, nx = -dy / len * t, ny = dx / len * t;
    out.push([[w.x1 + nx, w.y1 + ny], [w.x2 + nx, w.y2 + ny], [w.x2 - nx, w.y2 - ny], [w.x1 - nx, w.y1 - ny]]);
  }
  return out;
}
function mesh(m) {
  const pos = [], idx = [], H = m.ceiling;
  for (const q of boxes(m)) {
    const b = pos.length / 3;
    q.forEach(([x, y]) => pos.push(x, 0, y)); q.forEach(([x, y]) => pos.push(x, H, y));
    [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]].forEach(([a, c, d, e]) => idx.push(b + a, b + c, b + d, b + a, b + d, b + e));
  }
  return { pos, idx };
}
export function toOBJ(m) {
  const { pos, idx } = mesh(m); let s = `# ${m.name}\n`;
  for (let i = 0; i < pos.length; i += 3) s += `v ${f(pos[i])} ${f(pos[i + 1])} ${f(pos[i + 2])}\n`;
  for (let i = 0; i < idx.length; i += 3) s += `f ${idx[i] + 1} ${idx[i + 1] + 1} ${idx[i + 2] + 1}\n`;
  return s;
}
export function toGLB(m) {
  const { pos, idx } = mesh(m);
  const pb = Buffer.from(new Float32Array(pos).buffer), ib = Buffer.from(new Uint32Array(idx).buffer);
  const bin = Buffer.concat([pb, ib]);
  const mn = [0, 1, 2].map(k => Math.min(...pos.filter((_, i) => i % 3 === k))), mx = [0, 1, 2].map(k => Math.max(...pos.filter((_, i) => i % 3 === k)));
  const json = { asset: { version: '2.0', generator: 'BDS constructacr cad' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: m.name }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }], materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.85, 0.82, 0.76, 1], metallicFactor: 0 } }],
    buffers: [{ byteLength: bin.length }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: pb.length, target: 34962 }, { buffer: 0, byteOffset: pb.length, byteLength: ib.length, target: 34963 }],
    accessors: [{ bufferView: 0, componentType: 5126, count: pos.length / 3, type: 'VEC3', min: mn, max: mx }, { bufferView: 1, componentType: 5125, count: idx.length, type: 'SCALAR' }] };
  let jb = Buffer.from(JSON.stringify(json)); jb = Buffer.concat([jb, Buffer.alloc((4 - jb.length % 4) % 4, 0x20)]);
  const bp = Buffer.concat([bin, Buffer.alloc((4 - bin.length % 4) % 4)]);
  const total = 12 + 8 + jb.length + 8 + bp.length, h = Buffer.alloc(12);
  h.writeUInt32LE(0x46546C67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(total, 8);
  const c1 = Buffer.alloc(8); c1.writeUInt32LE(jb.length, 0); c1.writeUInt32LE(0x4E4F534A, 4);
  const c2 = Buffer.alloc(8); c2.writeUInt32LE(bp.length, 0); c2.writeUInt32LE(0x004E4942, 4);
  return Buffer.concat([h, c1, jb, c2, bp]);
}

const B64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
export function ifcGuid(seed) { // deterministic 22-char IFC GUID
  const h = createHash('sha256').update(seed).digest(); let n = 0n; for (let i = 0; i < 16; i++) n = (n << 8n) | BigInt(h[i]);
  let s = ''; for (let i = 0; i < 22; i++) { s = B64[Number(n & 63n)] + s; n >>= 6n; } return s.length === 22 ? s : s.padStart(22, '0');
}
export function toIFC(m) {
  let n = 0; const L = []; const e = s => { L.push(`#${++n}=${s};`); return `#${n}`; };
  const q = s => `'${String(s).replace(/'/g, "''")}'`;
  const own = e("IFCPERSON($,'BDS',$,$,$,$,$,$)"), org = e("IFCORGANIZATION($,'BDS devs',$,$,$)"), po = e(`IFCPERSONANDORGANIZATION(${own},${org},$)`);
  const app = e(`IFCAPPLICATION(${org},'1.0','BDS CAD','BDSCAD')`), oh = e(`IFCOWNERHISTORY(${po},${app},$,.ADDED.,$,$,$,0)`);
  const o0 = e('IFCCARTESIANPOINT((0.,0.,0.))'), ax = e(`IFCAXIS2PLACEMENT3D(${o0},$,$)`);
  const ctx = e(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,${ax},$)`);
  const units = e('IFCUNITASSIGNMENT((' + e('IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)') + '))');
  const prj = e(`IFCPROJECT(${q(ifcGuid('prj' + m.name))},${oh},${q(m.name)},$,$,$,$,(${ctx}),${units})`);
  const lp = e(`IFCLOCALPLACEMENT($,${ax})`);
  const site = e(`IFCSITE(${q(ifcGuid('site' + m.name))},${oh},'Sitio',$,$,${lp},$,$,.ELEMENT.,$,$,$,$,$)`);
  const bld = e(`IFCBUILDING(${q(ifcGuid('bld' + m.name))},${oh},${q(m.name)},$,$,${lp},$,$,.ELEMENT.,$,$,$)`);
  const sto = e(`IFCBUILDINGSTOREY(${q(ifcGuid('sto' + m.name))},${oh},'Nivel 1',$,$,${lp},$,$,.ELEMENT.,0.)`);
  const wl = m.walls.map(w => {
    const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1), ang = Math.atan2(w.y2 - w.y1, w.x2 - w.x1);
    const pt = e(`IFCCARTESIANPOINT((${f(w.x1)},${f(w.y1)},0.))`), dir = e(`IFCDIRECTION((${f(Math.cos(ang))},${f(Math.sin(ang))},0.))`);
    const pl = e(`IFCLOCALPLACEMENT(${lp},${e(`IFCAXIS2PLACEMENT3D(${pt},$,${dir})`)})`);
    const prof = e(`IFCRECTANGLEPROFILEDEF(.AREA.,$,${e(`IFCAXIS2PLACEMENT2D(${e(`IFCCARTESIANPOINT((${f(len / 2)},0.))`)},$)`)},${f(len)},${f(w.t)})`);
    const sol = e(`IFCEXTRUDEDAREASOLID(${prof},${ax},${e('IFCDIRECTION((0.,0.,1.))')},${f(m.ceiling)})`);
    const rep = e(`IFCPRODUCTDEFINITIONSHAPE($,$,(${e(`IFCSHAPEREPRESENTATION(${ctx},'Body','SweptSolid',(${sol}))`)}))`);
    return e(`IFCWALL(${q(ifcGuid(w.id + m.name))},${oh},${q(w.id)},$,$,${pl},${rep},$,$)`);
  });
  e(`IFCRELAGGREGATES(${q(ifcGuid('a1' + m.name))},${oh},$,$,${prj},(${site}))`);
  e(`IFCRELAGGREGATES(${q(ifcGuid('a2' + m.name))},${oh},$,$,${site},(${bld}))`);
  e(`IFCRELAGGREGATES(${q(ifcGuid('a3' + m.name))},${oh},$,$,${bld},(${sto}))`);
  e(`IFCRELCONTAINEDINSPATIALSTRUCTURE(${q(ifcGuid('c' + m.name))},${oh},$,$,(${wl.join(',')}),${sto})`);
  return `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('ViewDefinition [CoordinationView]'),'2;1');\nFILE_NAME('${m.name.replace(/'/g, '')}.ifc','2026-01-01T00:00:00',('BDS'),('BDS devs'),'BDS CAD','BDS CAD','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n${L.join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`;
}
