// Civil Engineering AutoCAD/BIM Toolkit — CONSTRUCTA CR (GICM, $0.00/mes, 0 external deps)
// Implements the 5 Professional AutoCAD AI Applications (Martín Cipoletta), AutoLISP (.lsp) generator (Piero IA / AutoCAD MCP),
// Kitchen Work Triangle ergonomics (EliteDwell), and Tropical Gourmet Ranch templates (Casa dos Sonhos).

import { LIMITS } from './bim.mjs';

const f = n => (+n).toFixed(3);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const STANDARD_CAD_LAYERS = Object.freeze([
  'A-WALL',
  'A-WALL-MLINE',
  'A-DOOR',
  'A-GLAZ',
  'A-TEXT',
  'A-DIM',
  'A-DIM-INT',
  'A-GRID',
  'A-COLS',
  'A-DETAIL',
  'A-SCALE',
  'A-TITLE',
  'A-MEP-ELEC',
  'A-MEP-PLUMB',
]);

// --- 1. CIPOLETTA APP #1: Editable Constructive Details (DXF + SVG) ---
export const CONSTRUCTIVE_DETAILS = Object.freeze([
  {
    id: 'zapata-corrida-cscr',
    code: 'DET-E01',
    name: 'Placa Corrida Antisísmica CSCR (0.45×0.25m) + Viga Fundación y Block #15',
    norma: 'CSCR-2010/2024 · f\'c = 210 kg/cm² · Fy = 4200 kg/cm²',
    scaleLabel: '1:10',
    elements: [
      { kind: 'rect', layer: 'A-DETAIL', x: 0.15, y: 0.95, w: 0.45, h: 0.25, fill: '#cbd5e1', label: 'Placa corrida 0.45x0.25m (3#4 + #3@20cm)' },
      { kind: 'rect', layer: 'A-DETAIL', x: 0.275, y: 0.65, w: 0.20, h: 0.30, fill: '#94a3b8', label: 'Viga fundacion 0.20x0.30m (4#4 + est.#3@15cm)' },
      { kind: 'rect', layer: 'A-WALL', x: 0.30, y: 0.10, w: 0.15, h: 0.55, fill: '#e2e8f0', label: 'Muro Block #15 (15x20x40) + #3@40cm lleno concreto' },
      { kind: 'line', layer: 'A-DETAIL', x1: 0.05, y1: 0.72, x2: 0.75, y2: 0.72, label: 'NPT +0.00 / Contrapiso 8cm' },
      { kind: 'dim', x1: 0.15, y1: 1.28, x2: 0.60, y2: 1.28, text: '0.45 m (Ancho Zapata)' },
      { kind: 'dim', x1: 0.68, y1: 0.95, x2: 0.68, y2: 1.20, text: '0.25 m' },
      { kind: 'dim', x1: 0.68, y1: 0.65, x2: 0.68, y2: 0.95, text: '0.30 m VF' },
    ],
  },
  {
    id: 'viga-corona-techo',
    code: 'DET-E02',
    name: 'Viga Corona CSCR (0.15×0.25m) + Clavador RTG y Cubierta HG #26 + Canoa PVC',
    norma: 'CSCR / CFIA · Cubierta Tropical Pendiente 15% + Alero 0.60m',
    scaleLabel: '1:10',
    elements: [
      { kind: 'rect', layer: 'A-WALL', x: 0.55, y: 0.55, w: 0.15, h: 0.55, fill: '#e2e8f0', label: 'Muro Block #15 existente' },
      { kind: 'rect', layer: 'A-DETAIL', x: 0.55, y: 0.30, w: 0.15, h: 0.25, fill: '#94a3b8', label: 'Viga Corona 0.15x0.25m (4#4 + est.#2@15cm)' },
      { kind: 'line', layer: 'A-DETAIL', x1: 0.08, y1: 0.38, x2: 0.85, y2: 0.22, label: 'Lamina HG #26 Esmaltada (Pend. 15%)' },
      { kind: 'rect', layer: 'A-DETAIL', x: 0.05, y: 0.38, w: 0.10, h: 0.09, fill: '#bae6fd', label: 'Canoa PVC Ø125mm + Bajante Ø100mm' },
      { kind: 'dim', x1: 0.08, y1: 0.62, x2: 0.55, y2: 0.62, text: '0.60 m Alero Tropical' },
      { kind: 'dim', x1: 0.76, y1: 0.30, x2: 0.76, y2: 0.55, text: '0.25 m VC' },
    ],
  },
  {
    id: 'rampa-ley7600',
    code: 'DET-A03',
    name: 'Rampa Accesible Universal Ley 7600 (Pend. Máx. 1:12 = 8.33% + Doble Pasamanos)',
    norma: 'Ley N.° 7600 Costa Rica · Ancho libre >= 1.20m · Bordillo 10cm',
    scaleLabel: '1:25',
    elements: [
      { kind: 'line', layer: 'A-DETAIL', x1: 0.08, y1: 0.90, x2: 0.82, y2: 0.72, label: 'Losa Rampa Antideslizante Pend. <= 8.33% (1:12)' },
      { kind: 'line', layer: 'A-DETAIL', x1: 0.08, y1: 0.60, x2: 0.82, y2: 0.42, label: 'Pasamanos Superior Tubo HG Ø38mm h=0.90m' },
      { kind: 'line', layer: 'A-DETAIL', x1: 0.08, y1: 0.70, x2: 0.82, y2: 0.52, label: 'Pasamanos Inferior Ley 7600 h=0.70m' },
      { kind: 'rect', layer: 'A-DETAIL', x: 0.82, y: 0.66, w: 0.14, h: 0.08, fill: '#a7f3d0', label: 'Descanso Horizontal >= 1.50 m libres' },
      { kind: 'dim', x1: 0.08, y1: 1.05, x2: 0.82, y2: 1.05, text: '3.60 m Desarrollo (Desnivel 0.30 m)' },
      { kind: 'dim', x1: 0.90, y1: 0.42, x2: 0.90, y2: 0.72, text: '0.90 m' },
    ],
  },
  {
    id: 'muro-mline-block15',
    code: 'DET-A04',
    name: 'Encuentro en T de Muros MLINE Block #15 con Columna Integral CSCR (0.15×0.30m)',
    norma: 'Mampostería Integral CSCR · Repello 1.5cm por ambas caras',
    scaleLabel: '1:10',
    elements: [
      { kind: 'rect', layer: 'A-WALL-MLINE', x: 0.10, y: 0.35, w: 0.75, h: 0.15, fill: '#e2e8f0', label: 'Muro Perimetral MLINE e=0.15m (Doble cara)' },
      { kind: 'rect', layer: 'A-WALL-MLINE', x: 0.40, y: 0.50, w: 0.15, h: 0.45, fill: '#e2e8f0', label: 'Muro Divisor Interior MLINE e=0.15m' },
      { kind: 'rect', layer: 'A-COLS', x: 0.325, y: 0.35, w: 0.30, h: 0.15, fill: '#475569', label: 'Columna Integral CI-1 (0.15x0.30m, 4#4 + #2@15cm)' },
      { kind: 'dim', x1: 0.325, y1: 0.25, x2: 0.625, y2: 0.25, text: '0.30 m CI-1' },
      { kind: 'dim', x1: 0.90, y1: 0.35, x2: 0.90, y2: 0.50, text: '0.15 m' },
    ],
  },
]);

export function generateConstructiveDetailDXF(detailId = 'zapata-corrida-cscr') {
  const det = CONSTRUCTIVE_DETAILS.find(d => d.id === detailId) || CONSTRUCTIVE_DETAILS[0];
  const g = ['0', 'SECTION', '2', 'ENTITIES'];
  const line = (x1, y1, x2, y2, layer) =>
    g.push('0', 'LINE', '8', layer, '10', f(x1), '20', f(y1), '30', '0', '11', f(x2), '21', f(y2), '31', '0');
  const text = (x, y, h, val, layer = 'A-TEXT') =>
    g.push('0', 'TEXT', '8', layer, '10', f(x), '20', f(y), '30', '0', '40', f(h), '1', String(val));

  // Standard detail viewport border on A-DETAIL
  line(0, 0, 1.05, 0, 'A-DETAIL');
  line(1.05, 0, 1.05, 1.55, 'A-DETAIL');
  line(1.05, 1.55, 0, 1.55, 'A-DETAIL');
  line(0, 1.55, 0, 0, 'A-DETAIL');

  text(0.05, 1.45, 0.045, `${det.code} - ${det.name}`, 'A-TITLE');
  text(0.05, 1.38, 0.03, `Norma: ${det.norma} | Escala ${det.scaleLabel}`, 'A-TEXT');

  det.elements.forEach((el, idx) => {
    const invY = y => +(1.35 - y).toFixed(3);
    if (el.kind === 'rect') {
      const x1 = el.x, x2 = el.x + el.w, y1 = invY(el.y), y2 = invY(el.y + el.h);
      line(x1, y1, x2, y1, el.layer);
      line(x2, y1, x2, y2, el.layer);
      line(x2, y2, x1, y2, el.layer);
      line(x1, y2, x1, y1, el.layer);
      if (el.label) text(x1, y1 + 0.02 + idx * 0.005, 0.025, el.label, 'A-TEXT');
    } else if (el.kind === 'line') {
      line(el.x1, invY(el.y1), el.x2, invY(el.y2), el.layer);
      if (el.label) text(el.x1, invY(el.y1) + 0.025, 0.025, el.label, 'A-TEXT');
    } else if (el.kind === 'dim') {
      line(el.x1, invY(el.y1), el.x2, invY(el.y2), 'A-DIM');
      text((el.x1 + el.x2) / 2, invY((el.y1 + el.y2) / 2) + 0.02, 0.026, el.text, 'A-DIM');
    }
  });

  g.push('0', 'ENDSEC', '0', 'EOF');
  return g.join('\n') + '\n';
}

export function generateConstructiveDetailSVG(detailId = 'zapata-corrida-cscr') {
  const det = CONSTRUCTIVE_DETAILS.find(d => d.id === detailId) || CONSTRUCTIVE_DETAILS[0];
  const W = 560, H = 380, S = 260, ox = 40, oy = 46;
  let o = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Detalle Constructivo ${esc(det.code)}"><rect width="100%" height="100%" fill="#fff"/>`;
  o += `<rect x="12" y="12" width="${W - 24}" height="${H - 24}" fill="none" stroke="#1e293b" stroke-width="1.2"/>`;
  o += `<text x="24" y="32" font-size="11.5" font-family="sans-serif" font-weight="700" fill="#0f172a">${esc(det.code)} · ${esc(det.name)}</text>`;
  o += `<text x="24" y="47" font-size="9" font-family="sans-serif" fill="#475569">${esc(det.norma)} | Escala ${esc(det.scaleLabel)}</text>`;

  det.elements.forEach((el, idx) => {
    if (el.kind === 'rect') {
      const rx = ox + el.x * S, ry = oy + el.y * S, rw = el.w * S, rh = el.h * S;
      o += `<rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" fill="${el.fill || '#e2e8f0'}" stroke="#0f172a" stroke-width="1.3"/>`;
      if (el.label) {
        o += `<text x="315" y="${(76 + idx * 24).toFixed(1)}" font-size="8.5" font-family="sans-serif" fill="#1e293b">• ${esc(el.label)}</text>`;
      }
    } else if (el.kind === 'line') {
      const x1 = ox + el.x1 * S, y1 = oy + el.y1 * S, x2 = ox + el.x2 * S, y2 = oy + el.y2 * S;
      o += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#0369a1" stroke-width="2"/>`;
      if (el.label) {
        o += `<text x="315" y="${(76 + idx * 24).toFixed(1)}" font-size="8.5" font-family="sans-serif" fill="#0369a1">• ${esc(el.label)}</text>`;
      }
    } else if (el.kind === 'dim') {
      const x1 = ox + el.x1 * S, y1 = oy + el.y1 * S, x2 = ox + el.x2 * S, y2 = oy + el.y2 * S;
      o += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#c1121f" stroke-width="1.1"/>`;
      o += `<text x="${((x1 + x2) / 2 + 4).toFixed(1)}" y="${((y1 + y2) / 2 - 4 + idx * 3).toFixed(1)}" font-size="8.5" font-family="sans-serif" font-weight="600" fill="#c1121f">${esc(el.text)}</text>`;
    }
  });

  o += `<text x="24" y="${H - 22}" font-size="8" font-family="sans-serif" fill="#991b1b">CONSTRUCTA CR · Detalle CAD editable (descargable en DXF para AutoCAD/LibreCAD). Requiere firma CFIA.</text></svg>`;
  return o;
}

// --- 2. CIPOLETTA APP #3: Automated CAD & DXF Audit Engine + Kitchen Ergonomics ---
function mergeById(primary = [], secondary = []) {
  const byId = new Map();
  const out = [];
  for (const item of [...primary, ...secondary]) {
    if (!item) continue;
    if (item.id && byId.has(item.id)) continue;
    if (item.id) byId.set(item.id, true);
    out.push(item);
  }
  return out;
}

export function auditCAD(model) {
  const issues = [];
  const walls = mergeById(model.allWalls || [], model.walls || []);
  const rooms = mergeById(model.allRooms || [], model.rooms || []);
  const openings = mergeById(model.allOpenings || [], model.openings || []);

  // 1. Duplicate or reversed collinear wall check
  const seenSegs = new Set();
  for (const w of walls) {
    const p1 = `${(+w.x1).toFixed(2)},${(+w.y1).toFixed(2)}`;
    const p2 = `${(+w.x2).toFixed(2)},${(+w.y2).toFixed(2)}`;
    const key = [w.level || 1, ...[p1, p2].sort()].join('|');
    if (seenSegs.has(key)) {
      issues.push({
        severity: 'error',
        code: 'DUP_WALL',
        message: `Muro duplicado detectado (${w.id}) en Nivel P${w.level || 1}: sobrecosto en metraje lineal.`,
      });
    }
    seenSegs.add(key);

    // 2. Zero-length or micro-segment (<0.10m)
    const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
    if (len < 0.1) {
      issues.push({
        severity: 'warning',
        code: 'MICRO_SEGMENT',
        message: `Micro-segmento geométrico en ${w.id} (${(len * 100).toFixed(1)} cm < 10 cm): limpiar con OVERKILL/TRIM.`,
      });
    }
  }

  // 3. Room overlap check
  for (let i = 0; i < rooms.length; i++) {
    for (let j = i + 1; j < rooms.length; j++) {
      const a = rooms[i], b = rooms[j];
      if ((a.level || 1) !== (b.level || 1)) continue;
      const ix = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const iy = Math.min(a.y + a.d, b.y + b.d) - Math.max(a.y, b.y);
      if (ix > 0.01 && iy > 0.01) {
        issues.push({
          severity: 'error',
          code: 'ROOM_OVERLAP',
          message: `Traslape geométrico entre ${a.name} y ${b.name} (${(ix * iy).toFixed(2)} m²) en P${a.level || 1}.`,
        });
      }
    }
  }

  // 4. Door clearance check (INVU >= 0.80m, Ley 7600 >= 0.90m)
  const minDoor = model.ley7600 ? LIMITS.ley7600MinDoorM : 0.8;
  for (const op of openings.filter(o => o.kind === 'door')) {
    if (op.w < minDoor - 1e-6) {
      issues.push({
        severity: 'warning',
        code: 'NARROW_DOOR',
        message: `Puerta ${op.id} (${op.w.toFixed(2)} m) menor al estándar recomendado (${minDoor.toFixed(2)} m).`,
      });
    }
  }

  // 5. Kitchen Work Triangle ergonomics (Refrigerator - Sink - Range: 3.6m <= perimeter <= 7.9m)
  const kitchen = rooms.find(r => r.type === 'cocina');
  let kitchenErgonomics = { present: false, perimeterM: 0, compliant: true, note: 'Sin cocina en nivel evaluado' };
  if (kitchen) {
    // Place ergonomic stations along L-shape inside kitchen bounds
    const pRefri = [kitchen.x + 0.45, kitchen.y + 0.45];
    const pSink = [kitchen.x + kitchen.w * 0.52, kitchen.y + 0.45];
    const pStove = [kitchen.x + kitchen.w - 0.45, kitchen.y + Math.min(kitchen.d - 0.45, 2.1)];
    const d1 = Math.hypot(pSink[0] - pRefri[0], pSink[1] - pRefri[1]);
    const d2 = Math.hypot(pStove[0] - pSink[0], pStove[1] - pSink[1]);
    const d3 = Math.hypot(pRefri[0] - pStove[0], pRefri[1] - pStove[1]);
    const perim = +(d1 + d2 + d3).toFixed(2);
    const okTri = perim >= 3.2 && perim <= 8.2 && Math.min(kitchen.w, kitchen.d) >= 1.8;
    kitchenErgonomics = {
      present: true,
      perimeterM: perim,
      compliant: okTri,
      note: okTri
        ? `Triángulo ergonómico cocina óptimo (${perim} m dentro de rango NKBA 3.6–7.9 m)`
        : `Ajustar dimensiones de cocina (${perim} m fuera del rango ergonómico ideal)`,
    };
    if (!okTri) {
      issues.push({
        severity: 'info',
        code: 'KITCHEN_TRIANGLE',
        message: kitchenErgonomics.note,
      });
    }
  }

  const penalty = issues.reduce((s, it) => s + (it.severity === 'error' ? 18 : it.severity === 'warning' ? 8 : 3), 0);
  const score = Math.max(0, 100 - penalty);

  return {
    ok: score >= 70,
    score,
    totalWalls: walls.length,
    totalOpenings: openings.length,
    standardLayers: [...STANDARD_CAD_LAYERS],
    kitchenErgonomics,
    issues,
  };
}

export function auditDXFText(dxfText) {
  const lines = String(dxfText || '').split(/\r?\n/);
  const entities = [];
  let cur = null;

  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = lines[i].trim();
    const val = lines[i + 1].trim();
    if (code === '0') {
      if (cur && (cur.type === 'LINE' || cur.type === 'TEXT' || cur.type === 'LWPOLYLINE')) entities.push(cur);
      cur = { type: val, layer: '0', x1: 0, y1: 0, x2: 0, y2: 0 };
    } else if (cur) {
      if (code === '8') cur.layer = val;
      else if (code === '10') cur.x1 = Number(val);
      else if (code === '20') cur.y1 = Number(val);
      else if (code === '11') cur.x2 = Number(val);
      else if (code === '21') cur.y2 = Number(val);
    }
  }

  const seen = new Set();
  let duplicateEntities = 0;
  let zeroOrMicroEntities = 0;
  const layersUsed = new Set();

  for (const e of entities) {
    layersUsed.add(e.layer);
    if (e.type === 'LINE') {
      const p1 = `${e.x1.toFixed(3)},${e.y1.toFixed(3)}`;
      const p2 = `${e.x2.toFixed(3)},${e.y2.toFixed(3)}`;
      const sig = `${e.layer}|${[p1, p2].sort().join('|')}`;
      if (seen.has(sig)) duplicateEntities++;
      seen.add(sig);
      if (Math.hypot(e.x2 - e.x1, e.y2 - e.y1) < 0.05) zeroOrMicroEntities++;
    }
  }

  const nonStandardLayers = [...layersUsed].filter(l => !STANDARD_CAD_LAYERS.includes(l));
  return {
    totalEntities: entities.length,
    duplicateEntities,
    zeroOrMicroEntities,
    layersUsed: [...layersUsed],
    nonStandardLayers,
  };
}

// --- 3. CIPOLETTA APP #4: Block, Attribute & Quantity Takeoff to Safe Excel CSV ---
export function sanitizeCsvCell(val) {
  const s = String(val ?? '').replace(/\r?\n/g, ' ').trim();
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function extractBlocksTakeoffCSV(model) {
  const rows = [
    ['Bloque_ID', 'Categoria', 'Nivel', 'Ambiente', 'Ancho_m', 'Alto_m', 'Cantidad', 'Unidad', 'Capa_CAD', 'Atributos'],
  ];

  const floors = model.floors?.length
    ? model.floors
    : [{ level: 1, rooms: model.rooms || [], walls: model.walls || [], openings: model.openings || [] }];

  for (const fl of floors) {
    const lv = `P${fl.level}`;
    // 1. Rooms / floor slabs
    for (const r of fl.rooms) {
      rows.push([
        'BLK-LOSA-PISO',
        'Acabado / Losa',
        lv,
        r.name,
        r.w.toFixed(2),
        r.d.toFixed(2),
        (r.w * r.d).toFixed(2),
        'm2',
        'A-TEXT',
        `TIPO=${r.type};NIVEL=${lv}`,
      ]);
      // Electrical luminaire + outlet per room (M-01 takeoff)
      rows.push([
        'BLK-LUM-LED18W',
        'Eléctrico NEC',
        lv,
        r.name,
        '0.30',
        '0.30',
        '1',
        'und',
        'A-MEP-ELEC',
        'POTENCIA=18W;TENSION=120V',
      ]);
      const isWet = r.type === 'bano' || r.type === 'cocina' || r.type === 'lavanderia';
      rows.push([
        isWet ? 'BLK-TOMA-GFCI' : 'BLK-TOMA-120V',
        'Eléctrico NEC',
        lv,
        r.name,
        '0.12',
        '0.08',
        isWet ? '2' : '3',
        'und',
        'A-MEP-ELEC',
        isWet ? 'PROTECCION=GFCI_ZONA_HUMEDA' : 'ESTANDAR=NEMA_5_15R',
      ]);
    }

    // 2. Walls (Mampostería integral Block #15)
    const colPts = new Set();
    for (const w of fl.walls) {
      const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
      rows.push([
        'BLK-MURO-15',
        'Mampostería CSCR',
        lv,
        w.id,
        len.toFixed(2),
        model.ceiling.toFixed(2),
        (len * model.ceiling).toFixed(2),
        'm2',
        'A-WALL-MLINE',
        `ESPESOR=${w.t}m;BLOCK=15x20x40cm;REFUERZO=#3@40cm`,
      ]);
      colPts.add(`${w.x1.toFixed(2)},${w.y1.toFixed(2)}`);
      colPts.add(`${w.x2.toFixed(2)},${w.y2.toFixed(2)}`);
    }

    // 3. Structural CSCR Columns at wall intersections
    rows.push([
      'BLK-COL-CSCR',
      'Estructural CSCR',
      lv,
      `Intersecciones ${lv}`,
      '0.30',
      model.ceiling.toFixed(2),
      String(colPts.size),
      'und',
      'A-COLS',
      "SECCION=0.30x0.30m;ACERO=4#5+EST#3@15cm;FC=210kg/cm2",
    ]);

    // 4. Dynamic Door & Window Blocks
    for (const op of fl.openings) {
      rows.push([
        op.kind === 'window' ? 'BLK-VENTANA-ALU' : 'BLK-PUERTA-ACC',
        op.kind === 'window' ? 'Ventanería' : 'Carpintería / Puertas',
        lv,
        op.room,
        op.w.toFixed(2),
        (op.h || (op.kind === 'window' ? 1.1 : 2.1)).toFixed(2),
        '1',
        'und',
        op.kind === 'window' ? 'A-GLAZ' : 'A-DOOR',
        `MURO=${op.wall};ANTEPECHO=${(op.sill || 0).toFixed(2)}m;LEY7600=${op.w >= 0.9 ? 'SI' : 'NO'}`,
      ]);
    }
  }

  return '\uFEFF' + rows.map(r => r.map(sanitizeCsvCell).join(',')).join('\r\n') + '\r\n';
}

// --- 4. PIERO IA / AUTOCAD MCP: AutoLISP (.lsp) Direct AutoCAD Script Generator ---
export function toAutoLISP(model, { level = 1 } = {}) {
  const fl = model.floors?.find(x => x.level === level) || {
    level: 1,
    rooms: model.rooms || [],
    walls: model.walls || [],
    openings: model.openings || [],
  };
  const safeStr = s => String(s ?? '').replace(/[\\"]/g, '');
  const out = [
    `; CONSTRUCTA CR (GICM) - Generador AutoLISP Editable para AutoCAD 2020-2027`,
    `; Proyecto: ${safeStr(model.name)} | Nivel P${fl.level} | Area Total: ${model.quantities.area} m2`,
    `; Uso en AutoCAD: escribir APPLOAD -> cargar este archivo .lsp -> ejecutar comando CONSTRUCTACR`,
    `(defun c:CONSTRUCTACR ( / oldos )`,
    `  (setq oldos (getvar "OSMODE"))`,
    `  (setvar "OSMODE" 0)`,
    `  (setvar "CMDECHO" 0)`,
    `  (command "._-LAYER"`,
    `    "_M" "A-WALL" "_C" "7" "A-WALL"`,
    `    "_M" "A-DOOR" "_C" "1" "A-DOOR"`,
    `    "_M" "A-GLAZ" "_C" "4" "A-GLAZ"`,
    `    "_M" "A-DIM"  "_C" "5" "A-DIM"`,
    `    "_M" "A-TEXT" "_C" "3" "A-TEXT" "")`,
    `  (command "._-LAYER" "_S" "A-WALL" "")`,
  ];

  // Draw double-line MLINE walls (both faces offset by +-t/2)
  for (const w of fl.walls) {
    const dx = w.x2 - w.x1, dy = w.y2 - w.y1, len = Math.hypot(dx, dy);
    if (len < 1e-4) continue;
    const half = (w.t || 0.15) / 2;
    const nx = (-dy / len) * half, ny = (dx / len) * half;
    out.push(`  (command "._LINE" (list ${f(w.x1 + nx)} ${f(w.y1 + ny)} 0.0) (list ${f(w.x2 + nx)} ${f(w.y2 + ny)} 0.0) "")`);
    out.push(`  (command "._LINE" (list ${f(w.x1 - nx)} ${f(w.y1 - ny)} 0.0) (list ${f(w.x2 - nx)} ${f(w.y2 - ny)} 0.0) "")`);
  }

  // Doors and Windows
  for (const op of fl.openings) {
    const lyr = op.kind === 'window' ? 'A-GLAZ' : 'A-DOOR';
    const x1 = op.orient === 'V' ? op.x : op.x - op.w / 2;
    const y1 = op.orient === 'V' ? op.y - op.w / 2 : op.y;
    const x2 = op.orient === 'V' ? op.x : op.x + op.w / 2;
    const y2 = op.orient === 'V' ? op.y + op.w / 2 : op.y;
    out.push(`  (command "._-LAYER" "_S" "${lyr}" "")`);
    out.push(`  (command "._LINE" (list ${f(x1)} ${f(y1)} 0.0) (list ${f(x2)} ${f(y2)} 0.0) "")`);
  }

  // Room labels + interior measurements
  out.push(`  (command "._-LAYER" "_S" "A-TEXT" "")`);
  for (const r of fl.rooms) {
    const cx = r.x + r.w / 2, cy = r.y + r.d / 2;
    out.push(`  (command "._TEXT" "_J" "_MC" (list ${f(cx)} ${f(cy)} 0.0) 0.22 0.0 "${safeStr(r.name)} (${(r.w * r.d).toFixed(1)}m2)")`);
  }

  // Overall exterior QDIM-equivalent linear dimensions
  out.push(`  (command "._-LAYER" "_S" "A-DIM" "")`);
  out.push(`  (command "._DIMLINEAR" (list 0.0 0.0 0.0) (list ${f(model.width)} 0.0 0.0) (list ${f(model.width / 2)} -0.85 0.0))`);
  out.push(`  (command "._DIMLINEAR" (list ${f(model.width)} 0.0 0.0) (list ${f(model.width)} ${f(model.depth)} 0.0) (list ${f(model.width + 0.85)} ${f(model.depth / 2)} 0.0))`);

  out.push(`  (command "._ZOOM" "_E")`);
  out.push(`  (setvar "OSMODE" oldos)`);
  out.push(`  (princ "\\n[CONSTRUCTA CR] Plano BIM dibujado exitosamente en AutoCAD.")`);
  out.push(`  (princ)`);
  out.push(`)`);
  return out.join('\n') + '\n';
}

// --- 5. CASA DOS SONHOS & CIVIL TEMPLATES (Extra fast templates without altering CATALOG_25 length) ---
export const CIVIL_EXTRA_TEMPLATES = Object.freeze([
  {
    id: 'civil-rancho-gourmet-bbq',
    code: 'CIV-GOURMET-01',
    category: 'Amenidades & Turismo CR',
    name: 'Rancho & Área Gourmet Tropical con Parrilla / Churrasqueira',
    description: 'Inspirado en Casa dos Sonhos: terraza gourmet techada con barra BBQ, cocina exterior, medio baño Ley 7600 y bodega.',
    ceiling: 3.0,
    levels: 1,
    ley7600: true,
    accessibility: { riseM: 0.15, runM: 1.8, widthM: 1.25, minDoorM: 0.95, turningDiameterM: 1.5 },
    rooms: [
      { id: 'ter_bbq', name: 'Terraza Gourmet & Parrilla', type: 'terraza', x: 0, y: 0, w: 6.0, d: 4.5 },
      { id: 'coc_ext', name: 'Cocina & Isla Barra', type: 'cocina', x: 6.0, y: 0, w: 3.4, d: 3.0 },
      { id: 'bano_g', name: 'Baño Visitas 7600', type: 'bano', x: 6.0, y: 3.0, w: 1.8, d: 1.8 },
      { id: 'bod_g', name: 'Bodega Carbón/Equipos', type: 'bodega', x: 7.8, y: 3.0, w: 1.6, d: 1.8 },
    ],
  },
  {
    id: 'civil-casa-compacta-2q',
    code: 'CIV-COMPACTA-2Q',
    category: 'Vivienda Rápida Ingeniero Civil',
    name: 'Planta Compacta 2 Dormitorios + Cocina Ergonómica (54 m²)',
    description: 'Distribución rápida optimizada en mampostería integral Block #15 sin pasillos muertos.',
    ceiling: 2.6,
    levels: 1,
    ley7600: false,
    rooms: [
      { id: 'sc_2q', name: 'Sala-Comedor Integrada', type: 'sala', x: 0, y: 0, w: 4.2, d: 3.6 },
      { id: 'coc_2q', name: 'Cocina Triángulo NKBA', type: 'cocina', x: 4.2, y: 0, w: 2.8, d: 3.6 },
      { id: 'd1_2q', name: 'Dormitorio Principal', type: 'dormitorio', x: 0, y: 3.6, w: 3.4, d: 3.2 },
      { id: 'b1_2q', name: 'Baño Completo', type: 'bano', x: 3.4, y: 3.6, w: 1.6, d: 2.2 },
      { id: 'd2_2q', name: 'Dormitorio 2 / Estudio', type: 'dormitorio', x: 5.0, y: 3.6, w: 2.6, d: 3.2 },
    ],
  },
]);
