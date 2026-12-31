import { getFloorModel } from './bim.mjs';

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
    for (let i = 16; i < 64; i++) {
      const a = rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const c = rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + a + w[i - 7] + c) >>> 0;
    }
    let [a, c, d, e, g, h, j, k] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (k + (rr(g, 6) ^ rr(g, 11) ^ rr(g, 25)) + ((g & h) ^ (~g & j)) + K[i] + w[i]) >>> 0;
      const t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & c) ^ (a & d) ^ (c & d))) >>> 0;
      k = j; j = h; h = g; g = (e + t1) >>> 0; e = d; d = c; c = a; a = (t1 + t2) >>> 0;
    }
    [a, c, d, e, g, h, j, k].forEach((v, i) => { H[i] = (H[i] + v) >>> 0; });
  }
  const out = new Uint8Array(32), od = new DataView(out.buffer);
  H.forEach((v, i) => od.setUint32(i * 4, v));
  return out;
}

export const sha256 = s => Array.from(sha256Bytes(s), x => x.toString(16).padStart(2, '0')).join('');
const f = n => (+n).toFixed(3);
export const seal = s => sha256(typeof s === 'string' ? s : JSON.stringify(s));

export const CFIA_SHEETS = [
  { id: 'A-01', code: 'A-01', title: 'Planta Arquitectónica Acotada', discipline: 'Arquitectura' },
  { id: 'A-02', code: 'A-02', title: 'Planta de Techos y Evacuación Pluvial', discipline: 'Arquitectura / Pluvial' },
  { id: 'E-01', code: 'E-01', title: 'Planta Estructural / Cimentaciones y Ejes', discipline: 'Estructural (CSCR)' },
  { id: 'M-01', code: 'M-01', title: 'Instalaciones Electromecánicas (Agua, Sanitaria, NEC)', discipline: 'Electromecánica (NEC/RTCR)' },
  { id: 'V-01', code: 'V-01', title: 'Lámina 4 Vistas (Cliente Amueblada vs. Ingeniero CFIA)', discipline: 'Presentación & Coordinación BIM' },
];

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const T = (x, y, sz, t, extra = '') => `<text x="${+x.toFixed(1)}" y="${+y.toFixed(1)}" font-size="${sz}" font-family="sans-serif" ${extra}>${esc(t)}</text>`;
const trunc = (s, max = 22) => {
  const str = String(s ?? '');
  return str.length <= max ? str : str.slice(0, max - 1) + '…';
};

function renderOpeningsSvg(openings, X, Y, scale) {
  let o = '';
  for (const d of openings) {
    const isVert = d.orient === 'V';
    if (d.kind === 'window') {
      if (isVert) {
        const y1 = Y(d.y - d.w / 2), y2 = Y(d.y + d.w / 2), x0 = X(d.x);
        o += `<g class="opening-window"><line x1="${x0}" y1="${y1}" x2="${x0}" y2="${y2}" stroke="#e6f4ff" stroke-width="5"/>`;
        o += `<line x1="${x0 - 2}" y1="${y1}" x2="${x0 - 2}" y2="${y2}" stroke="#0077cc" stroke-width="1.2"/>`;
        o += `<line x1="${x0 + 2}" y1="${y1}" x2="${x0 + 2}" y2="${y2}" stroke="#0077cc" stroke-width="1.2"/></g>`;
      } else {
        const x1 = X(d.x - d.w / 2), x2 = X(d.x + d.w / 2), y0 = Y(d.y);
        o += `<g class="opening-window"><line x1="${x1}" y1="${y0}" x2="${x2}" y2="${y0}" stroke="#e6f4ff" stroke-width="5"/>`;
        o += `<line x1="${x1}" y1="${y0 - 2}" x2="${x2}" y2="${y0 - 2}" stroke="#0077cc" stroke-width="1.2"/>`;
        o += `<line x1="${x1}" y1="${y0 + 2}" x2="${x2}" y2="${y0 + 2}" stroke="#0077cc" stroke-width="1.2"/></g>`;
      }
    } else {
      if (isVert) {
        const y1 = Y(d.y - d.w / 2), y2 = Y(d.y + d.w / 2), x0 = X(d.x);
        o += `<g class="opening-door"><line x1="${x0}" y1="${y1}" x2="${x0}" y2="${y2}" stroke="#fff" stroke-width="5"/>`;
        o += `<path d="M${x0} ${y1} a${d.w * scale} ${d.w * scale} 0 0 1 ${d.w * scale} ${d.w * scale}" fill="none" stroke="#a33" stroke-width="1"/></g>`;
      } else {
        const x1 = X(d.x - d.w / 2), x2 = X(d.x + d.w / 2), y0 = Y(d.y);
        o += `<g class="opening-door"><line x1="${x1}" y1="${y0}" x2="${x2}" y2="${y0}" stroke="#fff" stroke-width="5"/>`;
        o += `<path d="M${x1} ${y0} a${d.w * scale} ${d.w * scale} 0 0 1 ${d.w * scale} ${-d.w * scale}" fill="none" stroke="#a33" stroke-width="1"/></g>`;
      }
    }
  }
  return o;
}

function renderStairSymbol(r, X, Y, scale) {
  const x0 = X(r.x) + 4, y0 = Y(r.y) + 4, w = Math.max(16, r.w * scale - 8), h = Math.max(20, r.d * scale - 8);
  let s = `<g class="stair-u" stroke="#444" stroke-width="0.9" fill="none"><rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="#e9eef6"/>`;
  s += `<line x1="${x0 + w / 2}" y1="${y0}" x2="${x0 + w / 2}" y2="${y0 + h * 0.72}"/>`;
  const steps = 6;
  for (let i = 1; i <= steps; i++) {
    const sy = y0 + (h * 0.72 * i) / (steps + 1);
    s += `<line x1="${x0}" y1="${sy}" x2="${x0 + w}" y2="${sy}"/>`;
  }
  s += `<polyline points="${x0 + w * 0.25},${y0 + h * 0.65} ${x0 + w * 0.25},${y0 + h * 0.86} ${x0 + w * 0.75},${y0 + h * 0.86} ${x0 + w * 0.75},${y0 + h * 0.2}" stroke="#06c" stroke-width="1.2"/></g>`;
  return s;
}

function renderCotasAndAxes(fm, X, Y, pad, qdimMode = 'continua') {
  let o = '';
  const dimH = (x1, x2, y, label) =>
    `<g class="cota" stroke="#06c" stroke-width="1"><line x1="${X(x1)}" y1="${y}" x2="${X(x2)}" y2="${y}"/><line x1="${X(x1)}" y1="${y - 4}" x2="${X(x1)}" y2="${y + 4}"/><line x1="${X(x2)}" y1="${y - 4}" x2="${X(x2)}" y2="${y + 4}"/></g>` +
    T((X(x1) + X(x2)) / 2, y - 4, 8.5, label, 'text-anchor="middle" fill="#06c"');
  const dimV = (y1, y2, x, label) =>
    `<g class="cota" stroke="#06c" stroke-width="1"><line x1="${x}" y1="${Y(y1)}" x2="${x}" y2="${Y(y2)}"/><line x1="${x - 4}" y1="${Y(y1)}" x2="${x + 4}" y2="${Y(y1)}"/><line x1="${x - 4}" y1="${Y(y2)}" x2="${x + 4}" y2="${Y(y2)}"/></g>` +
    T(x - 5, (Y(y1) + Y(y2)) / 2, 8.5, label, `text-anchor="middle" fill="#06c" transform="rotate(-90 ${+(x - 5).toFixed(1)} ${+((Y(y1) + Y(y2)) / 2).toFixed(1)})"`);

  // Filter grid stops that are at least 0.45m apart so axis bubbles and cota labels NEVER overlap
  const rawXs = [...new Set([0, ...fm.rooms.flatMap(r => [r.x, +(r.x + r.w).toFixed(2)]), fm.width])].sort((a, b) => a - b);
  const rawYs = [...new Set([0, ...fm.rooms.flatMap(r => [r.y, +(r.y + r.d).toFixed(2)]), fm.depth])].sort((a, b) => a - b);
  const filterStops = arr => arr.filter((v, idx, a) => idx === 0 || idx === a.length - 1 || v - a[idx - 1] >= 0.45);
  const xs = filterStops(rawXs), ys = filterStops(rawYs);

  if (qdimMode === 'ordenada') {
    xs.forEach(x => {
      o += `<g class="cota" stroke="#06c" stroke-width="0.9"><line x1="${X(x)}" y1="${pad - 14}" x2="${X(x)}" y2="${pad - 28}"/></g>` +
        T(X(x), pad - 30, 7.5, `+${x.toFixed(2)}`, 'text-anchor="middle" fill="#06c"');
    });
    ys.forEach(y => {
      o += `<g class="cota" stroke="#06c" stroke-width="0.9"><line x1="${pad - 14}" y1="${Y(y)}" x2="${pad - 28}" y2="${Y(y)}"/></g>` +
        T(pad - 30, Y(y) + 2.5, 7.5, `+${y.toFixed(2)}`, 'text-anchor="end" fill="#06c"');
    });
  } else if (qdimMode === 'base') {
    for (let i = 1; i < xs.length; i++) {
      const yOff = pad - 16 - Math.min(22, (i - 1) * 7);
      o += dimH(0, xs[i], yOff, `${xs[i].toFixed(2)}`);
    }
    for (let i = 1; i < ys.length; i++) {
      const xOff = pad - 16 - Math.min(22, (i - 1) * 7);
      o += dimV(0, ys[i], xOff, `${ys[i].toFixed(2)}`);
    }
  } else {
    for (let i = 0; i < xs.length - 1; i++) {
      if (xs[i + 1] - xs[i] >= 0.4) o += dimH(xs[i], xs[i + 1], pad - 24, `${(xs[i + 1] - xs[i]).toFixed(2)}`);
    }
    for (let i = 0; i < ys.length - 1; i++) {
      if (ys[i + 1] - ys[i] >= 0.4) o += dimV(ys[i], ys[i + 1], pad - 24, `${(ys[i + 1] - ys[i]).toFixed(2)}`);
    }
  }
  o += dimH(0, fm.width, Y(fm.depth) + 22, `${fm.width.toFixed(2)} m`);
  o += dimV(0, fm.depth, X(fm.width) + 24, `${fm.depth.toFixed(2)} m`);

  xs.forEach((x, i) => {
    o += `<circle cx="${X(x)}" cy="${pad - 44}" r="8" fill="#fff" stroke="#444"/>` + T(X(x), pad - 41, 8.5, String.fromCharCode(65 + (i % 26)), 'text-anchor="middle"');
  });
  ys.forEach((y, i) => {
    o += `<circle cx="${pad - 44}" cy="${Y(y)}" r="8" fill="#fff" stroke="#444"/>` + T(pad - 44, Y(y) + 3, 8.5, String(i + 1), 'text-anchor="middle"');
  });
  return { svg: o, xs, ys };
}

function renderTitleblock(m, sheetCode, sheetTitle, scale, pad, y0, bw, tb = {}) {
  const lvInfo = (m.levels || 1) > 1 ? ` | Nivel P${tb.level || m.activeLevel || 1}/${m.levels}` : '';
  const rows = [
    ['Lámina CFIA A0', `${sheetCode} · ${trunc(sheetTitle, 32)}`],
    ['Proyecto', `${trunc(m.name, 26)}${lvInfo}`],
    ['Superficie Total', `${m.quantities.area} m2 | ${m.width} x ${m.depth} m`],
    ['Escala / Formato', `1:${Math.round(1000 / scale)} · A0 Ref.`],
    ['Profesional CFIA', trunc(tb.profesional || '____________ (CFIA N.° ______)', 30)],
    ['Fecha / Sello SHA-256', `${tb.fecha || '2026-12-30'} · ${seal(m).slice(0, 12)}`],
  ];
  let o = `<g class="cfia-titleblock"><rect x="${pad}" y="${y0}" width="${bw}" height="56" fill="#fafbfc" stroke="#222" stroke-width="1"/>`;
  rows.forEach(([k, v], i) => {
    const cx = pad + (i % 3) * (bw / 3), cy = y0 + Math.floor(i / 3) * 28;
    o += `<rect x="${cx}" y="${cy}" width="${bw / 3}" height="28" fill="none" stroke="#222" stroke-width="0.5"/>`;
    o += T(cx + 5, cy + 10, 7, k, 'fill="#555"');
    o += T(cx + 5, cy + 22, 8.5, v, 'font-weight="600" fill="#111"');
  });
  o += T(pad, y0 + 70, 8.5, 'CFIA / APC / CSCR / Ley 7600 - Plano referencial preliminar: requiere firma de profesional responsable.', 'fill="#a33"') + '</g>';
  return o;
}

function renderPresentationExtras(scale, pad, yBase, bw) {
  let o = `<g class="escala-grafica">`;
  const mPx = Math.min(scale, 36);
  const sx = pad, sy = yBase;
  // Graphic Scale Bar 0..1..2..3..5m
  [0, 1, 2, 3, 4].forEach(i => {
    o += `<rect x="${sx + i * mPx}" y="${sy}" width="${mPx}" height="6" fill="${i % 2 === 0 ? '#1e293b' : '#fff'}" stroke="#1e293b" stroke-width="0.8"/>`;
  });
  o += T(sx, sy + 16, 7.5, '0 m', 'fill="#334155"');
  o += T(sx + 2 * mPx, sy + 16, 7.5, '2 m', 'text-anchor="middle" fill="#334155"');
  o += T(sx + 5 * mPx, sy + 16, 7.5, '5 m (Escala Gráfica)', 'fill="#334155"');
  // North arrow
  const nx = pad + bw - 18, ny = sy + 8;
  o += `<circle cx="${nx}" cy="${ny}" r="10" fill="#fff" stroke="#1e293b" stroke-width="1"/>`;
  o += `<polygon points="${nx},${ny - 8} ${nx - 4},${ny + 5} ${nx + 4},${ny + 5}" fill="#0f172a"/>`;
  o += T(nx - 14, ny + 3, 8, 'N', 'text-anchor="end" font-weight="700" fill="#0f172a"');
  o += `</g>`;
  // Materials Legend
  o += `<g class="leyenda-materiales">`;
  o += T(sx + 5 * mPx + 64, sy + 7, 7.5, 'LEYENDA: Muro MLINE Block #15 CSCR | Vano Vidrio Templado | Puerta >=0.90m', 'fill="#1e293b"');
  o += `</g>`;
  return o;
}

// Preserve original default signature toSVG(m, scale = 50, tb = {}) for backwards compatibility and golden tests,
// while supporting multi-sheet export via toSheetSVG(m, sheetCode, opts) or tb.sheet.
export function toSVG(m, scale = 50, tb = {}) {
  if (tb && tb.sheet) return toSheetSVG(m, tb.sheet, { scale, ...tb });
  const pad = 56, extraRamp = m.ramp ? m.ramp.d * scale + 18 : 0;
  const extraPres = tb.showPresentation ? 28 : 0;
  const W = Math.max(520, m.width * scale + pad * 2);
  const H = m.depth * scale + pad * 2 + 114 + extraRamp + extraPres;
  const X = x => pad + x * scale, Y = y => pad + y * scale;
  let o = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Plano ${esc(m.name)}"><rect width="100%" height="100%" fill="#fff"/>`;

  if (tb.showGrid) {
    const stepPx = (tb.snapM || 0.25) * scale;
    if (stepPx >= 4) {
      o += `<g class="cad-grid" stroke="#eef2f7" stroke-width="0.6">`;
      for (let gx = pad; gx <= X(m.width) + 1; gx += stepPx) o += `<line x1="${gx.toFixed(1)}" y1="${pad}" x2="${gx.toFixed(1)}" y2="${Y(m.depth)}"/>`;
      for (let gy = pad; gy <= Y(m.depth) + 1; gy += stepPx) o += `<line x1="${pad}" y1="${gy.toFixed(1)}" x2="${X(m.width)}" y2="${gy.toFixed(1)}"/>`;
      o += `</g>`;
    }
  }

  for (const r of m.rooms) {
    const fill = r.type === 'escalera' ? '#e9eef6' : r.type === 'bano' ? '#eef7f6' : r.type === 'terraza' ? '#eef6ea' : '#f4f1ea';
    o += `<rect data-room-id="${esc(r.id)}" x="${X(r.x)}" y="${Y(r.y)}" width="${r.w * scale}" height="${r.d * scale}" fill="${fill}"/>`;
    if (r.type === 'escalera') o += renderStairSymbol(r, X, Y, scale);
    const maxChars = Math.max(6, Math.floor((r.w * scale) / 6.2));
    o += T(X(r.x + r.w / 2), Y(r.y + r.d / 2) - 1, 10, trunc(r.name, maxChars), 'text-anchor="middle" fill="#111"');
    o += T(X(r.x + r.w / 2), Y(r.y + r.d / 2) + 12, 8.5, `${(r.w * r.d).toFixed(1)} m2`, 'text-anchor="middle" fill="#555"');
    if (tb.showInteriorDims) {
      o += `<g class="cota-interior">` +
        T(X(r.x + r.w / 2), Y(r.y + r.d / 2) + 23, 7.5, `${r.w.toFixed(2)}×${r.d.toFixed(2)}m`, 'text-anchor="middle" fill="#0369a1"') +
        `</g>`;
    }
  }

  // Ley 7600 wheelchair turning circle Ø 1.50m in accessible baths
  if (m.ley7600 && Array.isArray(m.bathCircles)) {
    const lv = m.activeLevel || 1;
    for (const bc of m.bathCircles.filter(c => c.level === lv)) {
      o += `<g class="ley7600-turning-circle"><circle cx="${X(bc.cx)}" cy="${Y(bc.cy)}" r="${(bc.diameterM / 2) * scale}" fill="none" stroke="#0b7a5c" stroke-width="1.2" stroke-dasharray="4 2"/>`;
      o += T(X(bc.cx), Y(bc.cy) + (bc.diameterM / 2) * scale - 4, 7.5, `Ø${bc.diameterM.toFixed(2)}m 7600`, 'text-anchor="middle" fill="#0b7a5c"') + `</g>`;
    }
  }

  for (const w of m.walls) {
    if (tb.mlineWalls) {
      const dx = w.x2 - w.x1, dy = w.y2 - w.y1, len = Math.hypot(dx, dy) || 1;
      const off = ((w.t || 0.15) * scale * 0.42);
      const nx = (-dy / len) * off, ny = (dx / len) * off;
      o += `<g class="wall-mline"><line x1="${X(w.x1)}" y1="${Y(w.y1)}" x2="${X(w.x2)}" y2="${Y(w.y2)}" stroke="#e2e8f0" stroke-width="${off * 2}" stroke-linecap="square"/>`;
      o += `<line x1="${(X(w.x1) + nx).toFixed(1)}" y1="${(Y(w.y1) + ny).toFixed(1)}" x2="${(X(w.x2) + nx).toFixed(1)}" y2="${(Y(w.y2) + ny).toFixed(1)}" stroke="#0f172a" stroke-width="1.2"/>`;
      o += `<line x1="${(X(w.x1) - nx).toFixed(1)}" y1="${(Y(w.y1) - ny).toFixed(1)}" x2="${(X(w.x2) - nx).toFixed(1)}" y2="${(Y(w.y2) - ny).toFixed(1)}" stroke="#0f172a" stroke-width="1.2"/></g>`;
    } else {
      o += `<line x1="${X(w.x1)}" y1="${Y(w.y1)}" x2="${X(w.x2)}" y2="${Y(w.y2)}" stroke="#222" stroke-width="${w.t * scale * 0.6}" stroke-linecap="square"/>`;
    }
  }

  o += renderOpeningsSvg(m.openings, X, Y, scale);

  // Ley 7600 1:12 access ramp on ground floor
  if (m.ramp && (m.activeLevel || 1) === 1) {
    const rx = X(m.ramp.x), ry = Y(m.ramp.y), rw = m.ramp.w * scale, rd = m.ramp.d * scale;
    o += `<g class="ley7600-ramp"><rect x="${rx}" y="${ry}" width="${rw}" height="${rd}" fill="#e6f7f1" stroke="#0b7a5c" stroke-width="1.2"/>`;
    o += `<line x1="${rx + 8}" y1="${ry + rd / 2}" x2="${rx + rw - 8}" y2="${ry + rd / 2}" stroke="#0b7a5c" stroke-width="1.2"/>`;
    o += T(rx + rw / 2, ry + rd / 2 - 4, 8, m.ramp.label, 'text-anchor="middle" fill="#0b7a5c"') + `</g>`;
  }

  o += renderCotasAndAxes(m, X, Y, pad, tb.qdimMode || 'continua').svg;
  const bw = W - pad * 2;
  if (tb.showPresentation) {
    o += renderPresentationExtras(scale, pad, Y(m.depth) + 34 + extraRamp, bw);
  }
  const y0 = Y(m.depth) + 42 + extraRamp + extraPres;
  o += renderTitleblock(m, 'A-01', 'Planta Arquitectónica Acotada', scale, pad, y0, bw, tb);
  o += '</svg>';
  return o;
}

export function toSheetSVG(model, sheetCode = 'A-01', opts = {}) {
  const code = CFIA_SHEETS.some(s => s.code === sheetCode) ? sheetCode : 'A-01';
  const level = opts.level || model.activeLevel || 1;
  const fm = getFloorModel(model, level);
  const scale = opts.scale || 48;

  if (code === 'A-01') {
    const { sheet: _omit, ...rest } = opts;
    return toSVG(fm, scale, { ...rest, level });
  }

  const pad = 62;
  const W = Math.max(640, fm.width * scale + pad * 2 + 40);
  const H = code === 'V-01' ? 620 : fm.depth * scale + pad * 2 + 130;
  const X = x => pad + x * scale, Y = y => pad + y * scale;
  const sheetMeta = CFIA_SHEETS.find(s => s.code === code);

  let o = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" data-sheet="${code}" role="img" aria-label="Lámina ${code} ${esc(fm.name)}"><rect width="100%" height="100%" fill="#fff"/>`;

  if (code === 'A-02') {
    // Planta de Techos y Evacuación Pluvial
    const alero = 0.6 * scale;
    const rx = X(0) - alero, ry = Y(0) - alero, rw = fm.width * scale + alero * 2, rd = fm.depth * scale + alero * 2;
    const ridgeY = ry + rd / 2;
    o += `<g class="sheet-roof">`;
    o += `<rect x="${rx}" y="${ry}" width="${rw}" height="${rd}" fill="#f3f6fa" stroke="#1d3557" stroke-width="2"/>`;
    // Footprint dashed underneath
    o += `<rect x="${X(0)}" y="${Y(0)}" width="${fm.width * scale}" height="${fm.depth * scale}" fill="none" stroke="#666" stroke-width="1" stroke-dasharray="5 3"/>`;
    // Cumbrera central
    o += `<line x1="${rx}" y1="${ridgeY}" x2="${rx + rw}" y2="${ridgeY}" stroke="#c1121f" stroke-width="2" stroke-dasharray="8 4"/>`;
    o += T(rx + rw / 2, ridgeY - 6, 9, 'CUMBRERA HG #26 · PENDIENTE 15% (2 AGUAS)', 'text-anchor="middle" fill="#c1121f" font-weight="600"');
    // Slope arrows North & South (well separated, zero text overlap)
    const cols = [0.25, 0.5, 0.75];
    cols.forEach(frac => {
      const ax = rx + rw * frac;
      const ny1 = ridgeY - 16, ny2 = ry + 14;
      const sy1 = ridgeY + 16, sy2 = ry + rd - 14;
      o += `<line x1="${ax}" y1="${ny1}" x2="${ax}" y2="${ny2}" stroke="#0077b6" stroke-width="1.4"/>`;
      o += `<polygon points="${ax},${ny2 - 4} ${ax - 4},${ny2 + 4} ${ax + 4},${ny2 + 4}" fill="#0077b6"/>`;
      o += `<line x1="${ax}" y1="${sy1}" x2="${ax}" y2="${sy2}" stroke="#0077b6" stroke-width="1.4"/>`;
      o += `<polygon points="${ax},${sy2 + 4} ${ax - 4},${sy2 - 4} ${ax + 4},${sy2 - 4}" fill="#0077b6"/>`;
    });
    o += T(rx + rw * 0.25, (ridgeY + ry) / 2, 8.5, 'PEND. 15% NORTE', 'text-anchor="middle" fill="#0077b6"');
    o += T(rx + rw * 0.75, (ridgeY + ry + rd) / 2, 8.5, 'PEND. 15% SUR', 'text-anchor="middle" fill="#0077b6"');
    // Canoas PVC y Bajantes Pluviales (BP Ø100mm) en 4 esquinas
    o += `<line x1="${rx}" y1="${ry - 4}" x2="${rx + rw}" y2="${ry - 4}" stroke="#023e8a" stroke-width="2.5"/>`;
    o += `<line x1="${rx}" y1="${ry + rd + 4}" x2="${rx + rw}" y2="${ry + rd + 4}" stroke="#023e8a" stroke-width="2.5"/>`;
    const corners = [
      [rx + 4, ry - 4, 'BP-1 Ø100mm', -10],
      [rx + rw - 4, ry - 4, 'BP-2 Ø100mm', -10],
      [rx + 4, ry + rd + 4, 'BP-3 Ø100mm', 16],
      [rx + rw - 4, ry + rd + 4, 'BP-4 Ø100mm', 16],
    ];
    corners.forEach(([cx, cy, lbl, dy]) => {
      o += `<circle cx="${cx}" cy="${cy}" r="5" fill="#0096c7" stroke="#023e8a" stroke-width="1.2"/>`;
      o += T(cx, cy + dy, 8, lbl, 'text-anchor="middle" fill="#023e8a"');
    });
    o += T(rx + rw / 2, ry + rd + 22, 8.5, 'CANOA PVC Ø125mm + ALERO PERIMETRAL 0.60 m -> CAJA PLUVIAL MUNICIPAL', 'text-anchor="middle" fill="#1d3557"');
    o += `</g>`;
    const y0 = Y(fm.depth) + alero + 40;
    o += renderTitleblock(model, code, sheetMeta.title, scale, pad, y0, W - pad * 2, { ...opts, level });
  } else if (code === 'E-01') {
    // Planta Estructural / Cimentaciones, Placa Corrida, Columnas y Ejes CSCR
    const { svg: axesSvg, xs, ys } = renderCotasAndAxes(fm, X, Y, pad);
    o += `<g class="sheet-structural">`;
    // Grid dashed axis lines
    xs.forEach(x => {
      o += `<line x1="${X(x)}" y1="${pad - 34}" x2="${X(x)}" y2="${Y(fm.depth) + 8}" stroke="#adb5bd" stroke-width="0.8" stroke-dasharray="6 3"/>`;
    });
    ys.forEach(y => {
      o += `<line x1="${pad - 34}" y1="${Y(y)}" x2="${X(fm.width) + 8}" y2="${Y(y)}" stroke="#adb5bd" stroke-width="0.8" stroke-dasharray="6 3"/>`;
    });
    // Placa corrida (strip footing width 0.45m)
    for (const w of fm.walls) {
      o += `<line x1="${X(w.x1)}" y1="${Y(w.y1)}" x2="${X(w.x2)}" y2="${Y(w.y2)}" stroke="#dde5b6" stroke-width="${0.45 * scale}" stroke-linecap="square" opacity="0.75"/>`;
      o += `<line x1="${X(w.x1)}" y1="${Y(w.y1)}" x2="${X(w.x2)}" y2="${Y(w.y2)}" stroke="#343a40" stroke-width="${w.t * scale * 0.6}" stroke-linecap="square"/>`;
    }
    // Columnas / Pedestales C-1 (30x30 cm) + Zapatas aisladas (0.90x0.90m) at wall intersections
    const colPts = new Map();
    for (const w of fm.walls) {
      [[w.x1, w.y1], [w.x2, w.y2]].forEach(([px, py]) => {
        colPts.set(`${px.toFixed(2)},${py.toFixed(2)}`, [px, py]);
      });
    }
    let ci = 0;
    for (const [px, py] of colPts.values()) {
      ci++;
      const zs = 0.7 * scale, cs = 0.26 * scale;
      o += `<rect class="zapata" x="${X(px) - zs / 2}" y="${Y(py) - zs / 2}" width="${zs}" height="${zs}" fill="none" stroke="#6c757d" stroke-width="0.9" stroke-dasharray="3 2"/>`;
      o += `<rect class="columna-cscr" x="${X(px) - cs / 2}" y="${Y(py) - cs / 2}" width="${cs}" height="${cs}" fill="#212529"/>`;
      if (ci <= 10) o += T(X(px) + cs / 2 + 3, Y(py) - cs / 2 - 2, 7.5, `C-${ci}`, 'fill="#212529" font-weight="600"');
    }
    // Viga corona / entrepiso note
    o += T(pad, Y(fm.depth) + 36, 8.5, `CSCR-2010/2024: Placa corrida 0.45x0.25m (f'c=210 kg/cm2), ${ci} columnas C-1 (0.30x0.30m, 4#5 + est.#3@15cm), mampostería integral #3@40cm.`, 'fill="#1b4332"');
    o += `</g>` + axesSvg;
    const y0 = Y(fm.depth) + 48;
    o += renderTitleblock(model, code, sheetMeta.title, scale, pad, y0, W - pad * 2, { ...opts, level });
  } else if (code === 'M-01') {
    // Instalaciones Electromecánicas: Agua potable (azul), Sanitaria (verde), Eléctrica NEC/RTCR (ámbar/rojo)
    o += `<g class="sheet-mep">`;
    for (const r of fm.rooms) {
      o += `<rect x="${X(r.x)}" y="${Y(r.y)}" width="${r.w * scale}" height="${r.d * scale}" fill="#fafafa" stroke="#555" stroke-width="1.2"/>`;
      o += T(X(r.x) + 5, Y(r.y) + 12, 8, trunc(r.name, 18), 'fill="#444"');
    }
    const panelX = X(0) + 10, panelY = Y(fm.depth) - 10;
    // Tablero Principal TP-120/240V NEC
    o += `<rect class="tablero-nec" x="${panelX - 6}" y="${panelY - 6}" width="12" height="12" fill="#d97706" stroke="#111" stroke-width="1.2"/>`;
    o += T(panelX + 10, panelY + 3, 8, 'TP-1 (120/240V · GFCI/AFCI NEC)', 'fill="#b45309" font-weight="600"');

    // Medidor Agua Potable AyA & Caja Registro Sanitaria
    const ayaX = X(0) - 16, ayaY = Y(0) + 16;
    const sanX = X(fm.width) + 16, sanY = Y(fm.depth) - 16;
    o += `<circle cx="${ayaX}" cy="${ayaY}" r="6" fill="#0077b6"/><text x="${ayaX}" y="${ayaY + 3}" font-size="7" fill="#fff" text-anchor="middle" font-family="sans-serif">M</text>`;
    o += T(ayaX - 4, ayaY - 9, 7.5, 'AyA Ø19mm', 'fill="#0077b6"');
    o += `<rect x="${sanX - 7}" y="${sanY - 7}" width="14" height="14" fill="#2d6a4f"/><text x="${sanX}" y="${sanY + 3}" font-size="7" fill="#fff" text-anchor="middle" font-family="sans-serif">CR</text>`;
    o += T(sanX - 18, sanY - 10, 7.5, 'Caja Reg. Ø100mm', 'fill="#2d6a4f"');

    for (const r of fm.rooms) {
      const cx = X(r.x + r.w / 2), cy = Y(r.y + r.d / 2);
      // Luminaria LED central + circuito eléctrico desde TP
      o += `<circle class="mep-light" cx="${cx}" cy="${cy}" r="5" fill="#fff3bf" stroke="#d97706" stroke-width="1.3"/>`;
      o += `<line x1="${cx - 4}" y1="${cy}" x2="${cx + 4}" y2="${cy}" stroke="#d97706"/><line x1="${cx}" y1="${cy - 4}" x2="${cx}" y2="${cy + 4}" stroke="#d97706"/>`;
      o += `<path d="M${panelX} ${panelY} Q${panelX} ${cy} ${cx} ${cy}" fill="none" stroke="#f59f00" stroke-width="0.9" stroke-dasharray="3 3"/>`;
      // Tomacorriente 120V (GFCI en zonas húmedas)
      const isWet = r.type === 'bano' || r.type === 'cocina' || r.type === 'lavanderia';
      const tx = X(r.x + r.w) - 10, ty = Y(r.y) + 18;
      o += `<circle cx="${tx}" cy="${ty}" r="3.5" fill="${isWet ? '#e63946' : '#f77f00'}"/>`;
      if (isWet) {
        o += T(tx - 16, ty + 3, 7, 'GFCI', 'fill="#e63946"');
        // Agua potable fría PVC SDR-13.5 (azul) + Desagüe sanitario PVC Ø75/100mm (verde)
        o += `<polyline class="mep-water" points="${ayaX},${ayaY} ${X(r.x) + 12},${ayaY} ${X(r.x) + 12},${Y(r.y + r.d) - 12}" fill="none" stroke="#0077b6" stroke-width="1.4"/>`;
        o += `<polyline class="mep-sanitary" points="${X(r.x) + 16},${Y(r.y + r.d) - 12} ${X(r.x) + 16},${sanY} ${sanX},${sanY}" fill="none" stroke="#2d6a4f" stroke-width="1.6" stroke-dasharray="5 2"/>`;
      }
    }
    o += T(pad, Y(fm.depth) + 24, 8.5, 'LEYENDA M-01: [Azul] Agua Potable PVC Ø19mm | [Verde] Sanitaria PVC Ø100mm pend. 2% | [Ámbar/Rojo] Eléctrica RTCR/NEC 2020 + GFCI zonas húmedas.', 'fill="#333"');
    o += `</g>`;
    const y0 = Y(fm.depth) + 40;
    o += renderTitleblock(model, code, sheetMeta.title, scale, pad, y0, W - pad * 2, { ...opts, level });
  } else if (code === 'V-01') {
    // V-01 Lámina 4 Vistas: (1) Planta Amueblada + Paleta Cliente, (2) Perspectiva Peatonal Cliente,
    // (3) Corte Axonométrico Estructural Ingeniero CFIA, (4) Elevación Frontal Acotada.
    const qw = (W - pad * 2 - 20) / 2, qh = 210;
    const q1 = [pad, 36], q2 = [pad + qw + 20, 36], q3 = [pad, 36 + qh + 20], q4 = [pad + qw + 20, 36 + qh + 20];

    const panelFrame = ([px, py], title, badge, badgeColor) =>
      `<rect x="${px}" y="${py}" width="${qw}" height="${qh}" rx="4" fill="#fcfcfd" stroke="#334155" stroke-width="1"/>` +
      `<rect x="${px}" y="${py}" width="${qw}" height="22" fill="#f1f5f9" stroke="#334155" stroke-width="0.6"/>` +
      T(px + 8, py + 15, 9, title, 'font-weight="700" fill="#0f172a"') +
      `<rect x="${px + qw - 94}" y="${py + 4}" width="88" height="14" rx="3" fill="${badgeColor}"/>` +
      T(px + qw - 50, py + 14, 7.5, badge, 'text-anchor="middle" fill="#fff" font-weight="600"');

    o += T(pad, 22, 12, `LÁMINA V-01 · 4 VISTAS COORDINADAS — ${fm.name} (${model.levels || 1} niv.)`, 'font-weight="700" fill="#0f172a"');

    // Quadrant 1: Planta Amueblada + Paleta Acabados (Vista Cliente)
    o += `<g class="vista-planta-cliente">` + panelFrame(q1, '1. Planta Amueblada y Paleta Interior', 'VISTA CLIENTE', '#0d9488');
    const s1 = Math.min((qw - 36) / Math.max(fm.width, 1), (qh - 62) / Math.max(fm.depth, 1));
    const ox1 = q1[0] + 18, oy1 = q1[1] + 32;
    for (const r of fm.rooms) {
      const rx = ox1 + r.x * s1, ry = oy1 + r.y * s1, rw = r.w * s1, rd = r.d * s1;
      const fill = r.type === 'dormitorio' ? '#fef3c7' : r.type === 'bano' ? '#e0f2fe' : r.type === 'cocina' ? '#fce7f3' : '#ecfdf5';
      o += `<rect x="${rx}" y="${ry}" width="${rw}" height="${rd}" fill="${fill}" stroke="#334155" stroke-width="1"/>`;
      // Schematic furniture glyph (bed/table/counter)
      if (rw > 20 && rd > 20) {
        o += `<rect x="${rx + rw * 0.2}" y="${ry + rd * 0.22}" width="${rw * 0.6}" height="${rd * 0.45}" rx="2" fill="#fff" stroke="#64748b" stroke-width="0.7"/>`;
      }
      o += T(rx + rw / 2, ry + rd - 4, 7, trunc(r.name, 12), 'text-anchor="middle" fill="#1e293b"');
    }
    // Swatch palette bar
    const swatches = [['Porcelanato Arena', '#f4f1ea'], ['Madera Teca CR', '#b45309'], ['Techo HG Gris', '#475569'], ['Vidrio Templado', '#38bdf8']];
    swatches.forEach(([lbl, col], idx) => {
      const sx = q1[0] + 12 + idx * ((qw - 20) / 4), sy = q1[1] + qh - 18;
      o += `<rect x="${sx}" y="${sy}" width="10" height="10" fill="${col}" stroke="#333" stroke-width="0.5"/>` + T(sx + 13, sy + 8, 6.5, lbl, 'fill="#334155"');
    });
    o += `</g>`;

    // Quadrant 2: Perspectiva Peatonal Exterior (Vista Cliente)
    o += `<g class="vista-peatonal-cliente">` + panelFrame(q2, '2. Perspectiva Peatonal Exterior', 'VISTA CLIENTE', '#0d9488');
    const px0 = q2[0] + 24, pyBase = q2[1] + qh - 28;
    const totH = Math.min(115, (model.levels || 1) * 22 + 28);
    const fw = qw * 0.52, sw = qw * 0.24;
    // Sky & ground line
    o += `<rect x="${q2[0] + 8}" y="${q2[1] + 26}" width="${qw - 16}" height="${qh - 34}" fill="#f0f9ff"/>`;
    o += `<line x1="${q2[0] + 10}" y1="${pyBase}" x2="${q2[0] + qw - 10}" y2="${pyBase}" stroke="#15803d" stroke-width="2"/>`;
    // Front facade + receding side wall in 2-point perspective
    o += `<polygon points="${px0},${pyBase} ${px0 + fw},${pyBase} ${px0 + fw},${pyBase - totH} ${px0},${pyBase - totH + 10}" fill="#f5efe6" stroke="#334155" stroke-width="1.2"/>`;
    o += `<polygon points="${px0 + fw},${pyBase} ${px0 + fw + sw},${pyBase - 16} ${px0 + fw + sw},${pyBase - totH - 8} ${px0 + fw},${pyBase - totH}" fill="#e2d9c8" stroke="#334155" stroke-width="1.2"/>`;
    // Pitched tropical roof
    o += `<polygon points="${px0 - 6},${pyBase - totH + 10} ${px0 + fw / 2},${pyBase - totH - 16} ${px0 + fw + 6},${pyBase - totH}" fill="#7f1d1d" stroke="#1e293b"/>`;
    o += `<polygon points="${px0 + fw / 2},${pyBase - totH - 16} ${px0 + fw + sw + 6},${pyBase - totH - 8} ${px0 + fw + 6},${pyBase - totH}" fill="#991b1b" stroke="#1e293b"/>`;
    // Floors & windows per level
    const lvCount = model.levels || 1;
    for (let lv = 0; lv < lvCount; lv++) {
      const fy = pyBase - (lv * totH) / lvCount;
      if (lv > 0) o += `<line x1="${px0}" y1="${fy}" x2="${px0 + fw}" y2="${fy}" stroke="#64748b" stroke-width="0.7"/>`;
      const wy = fy - totH / lvCount * 0.72, wh = Math.max(8, totH / lvCount * 0.42);
      o += `<rect x="${px0 + fw * 0.16}" y="${wy}" width="${fw * 0.22}" height="${wh}" fill="#bae6fd" stroke="#0369a1"/>`;
      o += `<rect x="${px0 + fw * 0.64}" y="${wy}" width="${fw * 0.22}" height="${wh}" fill="#bae6fd" stroke="#0369a1"/>`;
    }
    // Entrance door + human scale figure (1.70m)
    o += `<rect x="${px0 + fw * 0.44}" y="${pyBase - Math.min(26, totH * 0.7)}" width="${fw * 0.12}" height="${Math.min(26, totH * 0.7)}" fill="#78350f"/>`;
    o += T(q2[0] + 16, q2[1] + qh - 10, 7.5, `Altura total: ${((model.levels || 1) * fm.ceiling).toFixed(2)} m · Aleros tropicales 0.60 m`, 'fill="#0f172a"');
    o += `</g>`;

    // Quadrant 3: Corte Axonométrico Estructural (Vista Ingeniero CFIA)
    o += `<g class="vista-axonometrica-ingeniero">` + panelFrame(q3, '3. Axonométrico Estructural CSCR / Obra Gris', 'INGENIERO CFIA', '#1d4ed8');
    const cx3 = q3[0] + qw / 2, cy3 = q3[1] + qh * 0.72;
    const k3 = Math.min((qw * 0.42) / Math.max(fm.width, 1), (qh * 0.42) / Math.max(fm.depth, 1));
    const iso = (x, y, z) => [
      cx3 + (x - fm.width / 2 - (y - fm.depth / 2)) * k3 * 0.82,
      cy3 + (x - fm.width / 2 + (y - fm.depth / 2)) * k3 * 0.42 - z * k3 * 0.45,
    ];
    for (let lv = 1; lv <= (model.levels || 1); lv++) {
      const z0 = (lv - 1) * fm.ceiling, z1 = lv * fm.ceiling;
      const sl = [iso(0, 0, z0), iso(fm.width, 0, z0), iso(fm.width, fm.depth, z0), iso(0, fm.depth, z0)];
      o += `<polygon points="${sl.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="#cbd5e1" fill-opacity="0.55" stroke="#334155" stroke-width="0.9"/>`;
      const flWalls = (model.floors?.[lv - 1]?.walls || fm.walls).slice(0, 18);
      for (const w of flWalls) {
        const q = [iso(w.x1, w.y1, z0), iso(w.x2, w.y2, z0), iso(w.x2, w.y2, z1), iso(w.x1, w.y1, z1)];
        o += `<polygon points="${q.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="#94a3b8" fill-opacity="0.35" stroke="#1e3a8a" stroke-width="0.8"/>`;
      }
    }
    o += T(q3[0] + 12, q3[1] + qh - 10, 7.5, `Diafragma rígido · ${model.quantities.wallLength} m lineales muro · Vol. ${model.quantities.volume} m3`, 'fill="#1e3a8a"');
    o += `</g>`;

    // Quadrant 4: Elevación Frontal Acotada + Niveles NPT (Ingeniero CFIA)
    o += `<g class="vista-elevacion-ingeniero">` + panelFrame(q4, '4. Elevación Frontal y Niveles NPT', 'INGENIERO CFIA', '#1d4ed8');
    const ebY = q4[1] + qh - 28, ebX = q4[0] + 54;
    const totElevM = (model.levels || 1) * fm.ceiling;
    const es = Math.min((qw - 96) / Math.max(fm.width, 1), (qh - 74) / Math.max(totElevM + 1.2, 1));
    const ew = fm.width * es;
    o += `<line x1="${q4[0] + 16}" y1="${ebY}" x2="${q4[0] + qw - 16}" y2="${ebY}" stroke="#0f172a" stroke-width="1.8"/>`;
    for (let lv = 1; lv <= (model.levels || 1); lv++) {
      const yBot = ebY - (lv - 1) * fm.ceiling * es;
      const yTop = ebY - lv * fm.ceiling * es;
      o += `<rect x="${ebX}" y="${yTop}" width="${ew}" height="${fm.ceiling * es}" fill="#e2e8f0" stroke="#1e293b" stroke-width="1"/>`;
      o += `<line x1="${ebX - 28}" y1="${yTop}" x2="${ebX + ew + 8}" y2="${yTop}" stroke="#0284c7" stroke-width="0.7" stroke-dasharray="3 2"/>`;
      o += T(ebX - 32, yTop + 3, 7, `P${lv} +${(lv * fm.ceiling).toFixed(1)}m`, 'text-anchor="end" fill="#0369a1"');
    }
    o += T(ebX - 32, ebY - 2, 7, 'NPT +0.00', 'text-anchor="end" fill="#0f172a"');
    // Roof triangle
    const yRoofBase = ebY - totElevM * es;
    o += `<polygon points="${ebX - 8},${yRoofBase} ${ebX + ew / 2},${yRoofBase - 14} ${ebX + ew + 8},${yRoofBase}" fill="#cbd5e1" stroke="#1e293b" stroke-width="1"/>`;
    o += T(q4[0] + 12, q4[1] + qh - 10, 7.5, `Frente: ${fm.width.toFixed(2)} m · Entrepiso: ${fm.ceiling.toFixed(2)} m · Niveles: ${model.levels || 1}`, 'fill="#0f172a"');
    o += `</g>`;

    const y0 = 36 + qh * 2 + 34;
    o += renderTitleblock(model, code, sheetMeta.title, scale, pad, y0, W - pad * 2, { ...opts, level });
  }

  o += '</svg>';
  return o;
}

export function exportAllSheetsSVG(model, opts = {}) {
  const out = {};
  for (const s of CFIA_SHEETS) out[s.code] = toSheetSVG(model, s.code, opts);
  return out;
}

export function toDXF(m, opts = {}) {
  const g = [];
  const line = (a, b, c, d, layer) => g.push('0', 'LINE', '8', layer, '10', f(a), '20', f(b), '30', '0', '11', f(c), '21', f(d), '31', '0');
  const txt = (x, y, h, s, layer = 'A-TEXT') => g.push('0', 'TEXT', '8', layer, '10', f(x), '20', f(y), '30', '0', '40', f(h), '1', String(s));
  g.push('0', 'SECTION', '2', 'ENTITIES');

  const walls = m.allWalls || m.walls || [];
  walls.forEach(w => {
    line(w.x1, w.y1, w.x2, w.y2, 'A-WALL');
    if (opts.mlineWalls) {
      const dx = w.x2 - w.x1, dy = w.y2 - w.y1, len = Math.hypot(dx, dy);
      if (len > 1e-4) {
        const half = (w.t || 0.15) / 2;
        const nx = (-dy / len) * half, ny = (dx / len) * half;
        line(w.x1 + nx, w.y1 + ny, w.x2 + nx, w.y2 + ny, 'A-WALL-MLINE');
        line(w.x1 - nx, w.y1 - ny, w.x2 - nx, w.y2 - ny, 'A-WALL-MLINE');
      }
    }
  });

  (m.allOpenings || m.openings).forEach(o => {
    const layer = o.kind === 'window' ? 'A-GLAZ' : 'A-DOOR';
    if (o.orient === 'V') line(o.x, o.y - o.w / 2, o.x, o.y + o.w / 2, layer);
    else line(o.x - o.w / 2, o.y, o.x + o.w / 2, o.y, layer);
  });

  m.rooms.forEach(r => {
    txt(r.x + 0.2, r.y + 0.3, 0.2, r.name, 'A-TEXT');
    if (opts.autoDim) {
      // Interior dimensions on A-DIM-INT
      line(r.x + 0.1, r.y + r.d / 2, r.x + r.w - 0.1, r.y + r.d / 2, 'A-DIM-INT');
      txt(r.x + r.w / 2 - 0.3, r.y + r.d / 2 + 0.08, 0.14, `${r.w.toFixed(2)}x${r.d.toFixed(2)}m`, 'A-DIM-INT');
    }
  });

  if (opts.autoDim) {
    const qMode = opts.qdimMode || 'continua';
    const xs = [...new Set([0, ...m.rooms.flatMap(r => [r.x, +(r.x + r.w).toFixed(2)]), m.width])].sort((a, b) => a - b);
    const ys = [...new Set([0, ...m.rooms.flatMap(r => [r.y, +(r.y + r.d).toFixed(2)]), m.depth])].sort((a, b) => a - b);
    if (qMode === 'ordenada') {
      xs.forEach(x => { line(x, -0.2, x, -0.6, 'A-DIM'); txt(x, -0.78, 0.15, `+${x.toFixed(2)}`, 'A-DIM'); });
      ys.forEach(y => { line(-0.2, y, -0.6, y, 'A-DIM'); txt(-1.1, y, 0.15, `+${y.toFixed(2)}`, 'A-DIM'); });
    } else if (qMode === 'base') {
      xs.slice(1).forEach((x, i) => { const dy = -0.5 - i * 0.28; line(0, dy, x, dy, 'A-DIM'); txt(x / 2, dy + 0.06, 0.15, `${x.toFixed(2)}m`, 'A-DIM'); });
      ys.slice(1).forEach((y, i) => { const dx = -0.5 - i * 0.28; line(dx, 0, dx, y, 'A-DIM'); txt(dx - 0.35, y / 2, 0.15, `${y.toFixed(2)}m`, 'A-DIM'); });
    } else {
      for (let i = 0; i < xs.length - 1; i++) {
        if (xs[i + 1] - xs[i] >= 0.3) {
          line(xs[i], -0.55, xs[i + 1], -0.55, 'A-DIM');
          txt((xs[i] + xs[i + 1]) / 2, -0.48, 0.15, `${(xs[i + 1] - xs[i]).toFixed(2)}m`, 'A-DIM');
        }
      }
      for (let i = 0; i < ys.length - 1; i++) {
        if (ys[i + 1] - ys[i] >= 0.3) {
          line(-0.55, ys[i], -0.55, ys[i + 1], 'A-DIM');
          txt(-1.15, (ys[i] + ys[i + 1]) / 2, 0.15, `${(ys[i + 1] - ys[i]).toFixed(2)}m`, 'A-DIM');
        }
      }
    }
    // Overall total perimeter dimensions
    line(0, m.depth + 0.65, m.width, m.depth + 0.65, 'A-DIM');
    txt(m.width / 2, m.depth + 0.75, 0.18, `TOTAL ${m.width.toFixed(2)} m`, 'A-DIM');
    line(m.width + 0.65, 0, m.width + 0.65, m.depth, 'A-DIM');
    txt(m.width + 0.75, m.depth / 2, 0.18, `TOTAL ${m.depth.toFixed(2)} m`, 'A-DIM');
  }

  if (opts.includeSheetFrame) {
    const pad = 1.6;
    const x0 = -pad, y0 = -pad, x1 = m.width + pad, y1 = m.depth + pad + 1.6;
    line(x0, y0, x1, y0, 'A-TITLE');
    line(x1, y0, x1, y1, 'A-TITLE');
    line(x1, y1, x0, y1, 'A-TITLE');
    line(x0, y1, x0, y0, 'A-TITLE');
    // Graphic scale bar 0..1..2..5 m on A-SCALE
    line(0, m.depth + 1.2, 5.0, m.depth + 1.2, 'A-SCALE');
    [0, 1, 2, 3, 4, 5].forEach(tick => {
      line(tick, m.depth + 1.12, tick, m.depth + 1.28, 'A-SCALE');
      txt(tick, m.depth + 1.34, 0.13, `${tick}m`, 'A-SCALE');
    });
    // CFIA Titleblock & Materials Legend on A-TITLE
    txt(0, m.depth + 1.75, 0.2, `CAJETIN CFIA | ${m.name} | Area ${m.quantities.area} m2 | SHA256 ${seal(m).slice(0, 12)}`, 'A-TITLE');
    txt(0, m.depth + 2.05, 0.15, 'LEYENDA: Mamposteria Integral Block #15 CSCR | Acero Fy=4200 | Cubierta HG #26', 'A-TITLE');
  }

  g.push('0', 'ENDSEC', '0', 'EOF');
  return g.join('\n') + '\n';
}

function boxes(m) {
  const out = [];
  const floors = m.floors?.length ? m.floors : [{ level: 1, elevationM: 0, walls: m.walls }];
  for (const fl of floors) {
    const z0 = fl.elevationM ?? (fl.level - 1) * m.ceiling;
    const z1 = z0 + m.ceiling;
    for (const w of fl.walls) {
      const dx = w.x2 - w.x1, dy = w.y2 - w.y1, len = Math.hypot(dx, dy);
      if (len < 1e-6) continue;
      const t = w.t / 2, nx = (-dy / len) * t, ny = (dx / len) * t;
      out.push({
        z0,
        z1,
        quad: [[w.x1 + nx, w.y1 + ny], [w.x2 + nx, w.y2 + ny], [w.x2 - nx, w.y2 - ny], [w.x1 - nx, w.y1 - ny]],
      });
    }
  }
  return out;
}

function mesh(m) {
  const pos = [], idx = [];
  for (const { z0, z1, quad } of boxes(m)) {
    const b = pos.length / 3;
    quad.forEach(([x, y]) => pos.push(x, z0, y));
    quad.forEach(([x, y]) => pos.push(x, z1, y));
    [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]].forEach(([a, c, d, e]) =>
      idx.push(b + a, b + c, b + d, b + a, b + d, b + e),
    );
  }
  return { pos, idx };
}

export function toOBJ(m) {
  const { pos, idx } = mesh(m);
  let s = `# ${m.name}\n`;
  for (let i = 0; i < pos.length; i += 3) s += `v ${f(pos[i])} ${f(pos[i + 1])} ${f(pos[i + 2])}\n`;
  for (let i = 0; i < idx.length; i += 3) s += `f ${idx[i] + 1} ${idx[i + 1] + 1} ${idx[i + 2] + 1}\n`;
  return s;
}

export function toGLB(m) {
  const { pos, idx } = mesh(m);
  const pb = new Uint8Array(new Float32Array(pos).buffer), ib = new Uint8Array(new Uint32Array(idx).buffer);
  const bin = new Uint8Array(pb.length + ib.length);
  bin.set(pb); bin.set(ib, pb.length);
  const mn = [0, 1, 2].map(k => Math.min(...pos.filter((_, i) => i % 3 === k)));
  const mx = [0, 1, 2].map(k => Math.max(...pos.filter((_, i) => i % 3 === k)));
  const json = {
    asset: { version: '2.0', generator: 'BDS constructacr cad' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: m.name }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.85, 0.82, 0.76, 1], metallicFactor: 0 } }],
    buffers: [{ byteLength: bin.length }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: pb.length, target: 34962 },
      { buffer: 0, byteOffset: pb.length, byteLength: ib.length, target: 34963 },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: pos.length / 3, type: 'VEC3', min: mn, max: mx },
      { bufferView: 1, componentType: 5125, count: idx.length, type: 'SCALAR' },
    ],
  };
  const jr = new TextEncoder().encode(JSON.stringify(json)), jl = jr.length + ((4 - (jr.length % 4)) % 4);
  const bl = bin.length + ((4 - (bin.length % 4)) % 4), total = 12 + 8 + jl + 8 + bl;
  const out = new Uint8Array(total), dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
  dv.setUint32(12, jl, true); dv.setUint32(16, 0x4E4F534A, true); out.fill(0x20, 20, 20 + jl); out.set(jr, 20);
  dv.setUint32(20 + jl, bl, true); dv.setUint32(24 + jl, 0x004E4942, true); out.set(bin, 28 + jl);
  return globalThis.Buffer ? globalThis.Buffer.from(out.buffer) : out;
}

const B64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
export function ifcGuid(seed) {
  const h = sha256Bytes(String(seed));
  let n = 0n;
  for (let i = 0; i < 16; i++) n = (n << 8n) | BigInt(h[i]);
  let s = '';
  for (let i = 0; i < 22; i++) { s = B64[Number(n & 63n)] + s; n >>= 6n; }
  return s.length === 22 ? s : s.padStart(22, '0');
}

export function toIFC(m) {
  let n = 0;
  const L = [];
  const e = s => { L.push(`#${++n}=${s};`); return `#${n}`; };
  const q = s => `'${String(s).replace(/'/g, "''")}'`;
  const own = e("IFCPERSON($,'BDS',$,$,$,$,$,$)"), org = e("IFCORGANIZATION($,'BDS devs',$,$,$)"), po = e(`IFCPERSONANDORGANIZATION(${own},${org},$)`);
  const app = e(`IFCAPPLICATION(${org},'2.0','BDS CAD','BDSCAD')`), oh = e(`IFCOWNERHISTORY(${po},${app},$,.ADDED.,$,$,$,0)`);
  const o0 = e('IFCCARTESIANPOINT((0.,0.,0.))'), ax = e(`IFCAXIS2PLACEMENT3D(${o0},$,$)`);
  const ctx = e(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,${ax},$)`);
  const units = e('IFCUNITASSIGNMENT((' + e('IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)') + '))');
  const prj = e(`IFCPROJECT(${q(ifcGuid('prj' + m.name))},${oh},${q(m.name)},$,$,$,$,(${ctx}),${units})`);
  const lp = e(`IFCLOCALPLACEMENT($,${ax})`);
  const site = e(`IFCSITE(${q(ifcGuid('site' + m.name))},${oh},'Sitio',$,$,${lp},$,$,.ELEMENT.,$,$,$,$,$)`);
  const bld = e(`IFCBUILDING(${q(ifcGuid('bld' + m.name))},${oh},${q(m.name)},$,$,${lp},$,$,.ELEMENT.,$,$,$)`);

  const floors = m.floors?.length ? m.floors : [{ level: 1, elevationM: 0, walls: m.walls }];
  const stoRefs = [];
  for (const fl of floors) {
    const z0 = fl.elevationM ?? (fl.level - 1) * m.ceiling;
    const stoLp = e(`IFCLOCALPLACEMENT(${lp},${e(`IFCAXIS2PLACEMENT3D(${e(`IFCCARTESIANPOINT((0.,0.,${f(z0)}))`)},$,$)`)})`);
    const sto = e(`IFCBUILDINGSTOREY(${q(ifcGuid(`sto${fl.level}` + m.name))},${oh},${q(`Nivel P${fl.level}`)},$,$,${stoLp},$,$,.ELEMENT.,${f(z0)})`);
    stoRefs.push(sto);
    const wl = fl.walls.map(w => {
      const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1), ang = Math.atan2(w.y2 - w.y1, w.x2 - w.x1);
      const pt = e(`IFCCARTESIANPOINT((${f(w.x1)},${f(w.y1)},0.))`), dir = e(`IFCDIRECTION((${f(Math.cos(ang))},${f(Math.sin(ang))},0.))`);
      const pl = e(`IFCLOCALPLACEMENT(${stoLp},${e(`IFCAXIS2PLACEMENT3D(${pt},$,${dir})`)})`);
      const prof = e(`IFCRECTANGLEPROFILEDEF(.AREA.,$,${e(`IFCAXIS2PLACEMENT2D(${e(`IFCCARTESIANPOINT((${f(len / 2)},0.))`)},$)`)},${f(len)},${f(w.t)})`);
      const sol = e(`IFCEXTRUDEDAREASOLID(${prof},${ax},${e('IFCDIRECTION((0.,0.,1.))')},${f(m.ceiling)})`);
      const rep = e(`IFCPRODUCTDEFINITIONSHAPE($,$,(${e(`IFCSHAPEREPRESENTATION(${ctx},'Body','SweptSolid',(${sol}))`)}))`);
      return e(`IFCWALL(${q(ifcGuid(w.id + m.name))},${oh},${q(w.id)},$,$,${pl},${rep},$,$)`);
    });
    e(`IFCRELCONTAINEDINSPATIALSTRUCTURE(${q(ifcGuid(`c${fl.level}` + m.name))},${oh},$,$,(${wl.join(',')}),${sto})`);
  }

  e(`IFCRELAGGREGATES(${q(ifcGuid('a1' + m.name))},${oh},$,$,${prj},(${site}))`);
  e(`IFCRELAGGREGATES(${q(ifcGuid('a2' + m.name))},${oh},$,$,${site},(${bld}))`);
  e(`IFCRELAGGREGATES(${q(ifcGuid('a3' + m.name))},${oh},$,$,${bld},(${stoRefs.join(',')}))`);
  return `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('ViewDefinition [CoordinationView]'),'2;1');\nFILE_NAME('${m.name.replace(/'/g, '')}.ifc','2026-01-01T00:00:00',('BDS'),('BDS devs'),'BDS CAD','BDS CAD','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n${L.join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`;
}
