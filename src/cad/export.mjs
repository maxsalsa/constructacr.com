// Pure-JS SHA-256 (browser-safe; no node:crypto).
const K = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
export function sha256Bytes(input) {
  const msg = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  const l = msg.length, padLen = ((l + 9 + 63) >> 6) << 6, b = new Uint8Array(padLen);
  b.set(msg); b[l] = 0x80;
  const dv = new DataView(b.buffer);
  dv.setUint32(padLen - 8, Math.floor(l / 0x20000000)); dv.setUint32(padLen - 4, (l << 3) >>> 0);
  const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]), w = new Uint32Array(64);
  const rr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < padLen; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) { const a = rr(w[i-15],7) ^ rr(w[i-15],18) ^ (w[i-15] >>> 3), c = rr(w[i-2],17) ^ rr(w[i-2],19) ^ (w[i-2] >>> 10); w[i] = (w[i-16] + a + w[i-7] + c) >>> 0; }
    let [a, c, d, e, g, h, j, k] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (k + (rr(g,6) ^ rr(g,11) ^ rr(g,25)) + ((g & h) ^ (~g & j)) + K[i] + w[i]) >>> 0;
      const t2 = ((rr(a,2) ^ rr(a,13) ^ rr(a,22)) + ((a & c) ^ (a & d) ^ (c & d))) >>> 0;
      k = j; j = h; h = g; g = (e + t1) >>> 0; e = d; d = c; c = a; a = (t1 + t2) >>> 0;
    }
    [a, c, d, e, g, h, j, k].forEach((v, i) => { H[i] = (H[i] + v) >>> 0; });
  }
  const out = new Uint8Array(32), od = new DataView(out.buffer); H.forEach((v, i) => od.setUint32(i * 4, v)); return out;
}
export const sha256 = s => Array.from(sha256Bytes(s), x => x.toString(16).padStart(2, '0')).join('');
const f = n => (+n).toFixed(3);
export const seal = s => sha256(typeof s === 'string' ? s : JSON.stringify(s));

export function toSVG(m, scale = 50, tb = {}) {
  const pad = 56, W = m.width * scale + pad * 2, H = m.depth * scale + pad * 2 + 110;
  const X = x => pad + x * scale, Y = y => pad + y * scale;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const T = (x, y, sz, t, extra = '') => `<text x="${x}" y="${y}" font-size="${sz}" font-family="sans-serif" ${extra}>${esc(t)}</text>`;
  let o = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Plano ${esc(m.name)}"><rect width="100%" height="100%" fill="#fff"/>`;
  for (const r of m.rooms) o += `<rect x="${X(r.x)}" y="${Y(r.y)}" width="${r.w * scale}" height="${r.d * scale}" fill="#f4f1ea"/>` + T(X(r.x + r.w / 2), Y(r.y + r.d / 2), 11, r.name, 'text-anchor="middle"') + T(X(r.x + r.w / 2), Y(r.y + r.d / 2) + 13, 9, `${(r.w * r.d).toFixed(1)} m2`, 'text-anchor="middle" fill="#555"');
  for (const w of m.walls) o += `<line x1="${X(w.x1)}" y1="${Y(w.y1)}" x2="${X(w.x2)}" y2="${Y(w.y2)}" stroke="#222" stroke-width="${w.t * scale * 0.6}" stroke-linecap="square"/>`;
  for (const d of m.openings) o += `<line x1="${X(d.x - d.w / 2)}" y1="${Y(d.y)}" x2="${X(d.x + d.w / 2)}" y2="${Y(d.y)}" stroke="#fff" stroke-width="5"/><path d="M${X(d.x - d.w / 2)} ${Y(d.y)} a${d.w * scale} ${d.w * scale} 0 0 1 ${d.w * scale} ${-d.w * scale}" fill="none" stroke="#a33" stroke-width="1"/>`;
  // cotas (dimension lines) with tick ends
  const dimH = (x1, x2, y, label) => `<g class="cota" stroke="#06c" stroke-width="1"><line x1="${X(x1)}" y1="${y}" x2="${X(x2)}" y2="${y}"/><line x1="${X(x1)}" y1="${y - 4}" x2="${X(x1)}" y2="${y + 4}"/><line x1="${X(x2)}" y1="${y - 4}" x2="${X(x2)}" y2="${y + 4}"/></g>` + T((X(x1) + X(x2)) / 2, y - 3, 9, label, 'text-anchor="middle" fill="#06c"');
  const dimV = (y1, y2, x, label) => `<g class="cota" stroke="#06c" stroke-width="1"><line x1="${x}" y1="${Y(y1)}" x2="${x}" y2="${Y(y2)}"/><line x1="${x - 4}" y1="${Y(y1)}" x2="${x + 4}" y2="${Y(y1)}"/><line x1="${x - 4}" y1="${Y(y2)}" x2="${x + 4}" y2="${Y(y2)}"/></g>` + T(x - 4, (Y(y1) + Y(y2)) / 2, 9, label, `text-anchor="middle" fill="#06c" transform="rotate(-90 ${x - 4} ${(Y(y1) + Y(y2)) / 2})"`);
  const xs = [...new Set(m.rooms.flatMap(r => [r.x, +(r.x + r.w).toFixed(2)]))].sort((a, b) => a - b);
  const ys = [...new Set(m.rooms.flatMap(r => [r.y, +(r.y + r.d).toFixed(2)]))].sort((a, b) => a - b);
  for (let i = 0; i < xs.length - 1; i++) o += dimH(xs[i], xs[i + 1], pad - 26, `${(xs[i + 1] - xs[i]).toFixed(2)}`);
  for (let i = 0; i < ys.length - 1; i++) o += dimV(ys[i], ys[i + 1], pad - 26, `${(ys[i + 1] - ys[i]).toFixed(2)}`);
  o += dimH(0, m.width, Y(m.depth) + 22, `${m.width} m`) + dimV(0, m.depth, X(m.width) + 24, `${m.depth} m`);
  // ejes: letters for x grid, numbers for y grid
  xs.forEach((x, i) => { o += `<circle cx="${X(x)}" cy="${pad - 42}" r="8" fill="none" stroke="#555"/>` + T(X(x), pad - 39, 9, String.fromCharCode(65 + i % 26), 'text-anchor="middle"'); });
  ys.forEach((y, i) => { o += `<circle cx="${pad - 44}" cy="${Y(y)}" r="8" fill="none" stroke="#555"/>` + T(pad - 44, Y(y) + 3, 9, String(i + 1), 'text-anchor="middle"'); });
  // CFIA titleblock
  const y0 = Y(m.depth) + 44, bw = W - pad * 2;
  const rows = [['Proyecto', m.name], ['Superficie', `${m.quantities.area} m2 | ${m.width} x ${m.depth} m`], ['Escala', `1:${Math.round(1000 / scale)} (ref.)`], ['Profesional responsable', tb.profesional || '____________ (CFIA N.° ______)'], ['Fecha', tb.fecha || '____-__-__'], ['Sello', seal(m).slice(0, 12)]];
  o += `<rect x="${pad}" y="${y0}" width="${bw}" height="52" fill="none" stroke="#222"/>`;
  rows.forEach(([k, v], i) => { const cx = pad + (i % 3) * bw / 3, cy = y0 + Math.floor(i / 3) * 26; o += `<rect x="${cx}" y="${cy}" width="${bw / 3}" height="26" fill="none" stroke="#222" stroke-width=".5"/>` + T(cx + 4, cy + 10, 7, k, 'fill="#555"') + T(cx + 4, cy + 21, 9, v); });
  o += T(pad, y0 + 66, 9, 'CFIA - Referencial: requiere firma de profesional responsable.', 'fill="#a33"') + '</svg>';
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
  const pb = new Uint8Array(new Float32Array(pos).buffer), ib = new Uint8Array(new Uint32Array(idx).buffer);
  const bin = new Uint8Array(pb.length + ib.length); bin.set(pb); bin.set(ib, pb.length);
  const mn = [0, 1, 2].map(k => Math.min(...pos.filter((_, i) => i % 3 === k))), mx = [0, 1, 2].map(k => Math.max(...pos.filter((_, i) => i % 3 === k)));
  const json = { asset: { version: '2.0', generator: 'BDS constructacr cad' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: m.name }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }], materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.85, 0.82, 0.76, 1], metallicFactor: 0 } }],
    buffers: [{ byteLength: bin.length }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: pb.length, target: 34962 }, { buffer: 0, byteOffset: pb.length, byteLength: ib.length, target: 34963 }],
    accessors: [{ bufferView: 0, componentType: 5126, count: pos.length / 3, type: 'VEC3', min: mn, max: mx }, { bufferView: 1, componentType: 5125, count: idx.length, type: 'SCALAR' }] };
  const jr = new TextEncoder().encode(JSON.stringify(json)), jl = jr.length + (4 - jr.length % 4) % 4;
  const bl = bin.length + (4 - bin.length % 4) % 4, total = 12 + 8 + jl + 8 + bl;
  const out = new Uint8Array(total), dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
  dv.setUint32(12, jl, true); dv.setUint32(16, 0x4E4F534A, true); out.fill(0x20, 20, 20 + jl); out.set(jr, 20);
  dv.setUint32(20 + jl, bl, true); dv.setUint32(24 + jl, 0x004E4942, true); out.set(bin, 28 + jl);
  return globalThis.Buffer ? globalThis.Buffer.from(out.buffer) : out;
}

const B64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
export function ifcGuid(seed) { // deterministic 22-char IFC GUID
  const h = sha256Bytes(String(seed)); let n = 0n; for (let i = 0; i < 16; i++) n = (n << 8n) | BigInt(h[i]);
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
