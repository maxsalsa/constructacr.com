// BIM core: spec validation, deterministic layout, quantities. Pure JS, $0, no deps.
export const MIN_AREA = { sala: 8, comedor: 6, cocina: 4, dormitorio: 7.3, bano: 2, lavanderia: 2, garaje: 12, oficina: 6, otro: 2 };
export const LIMITS = { ceiling: 2.4, door: 0.9, wall: 0.15, maxRooms: 24, maxSide: 30 };
export const REF = 'Referencial (INVU/Ley 7600/CFIA): requiere revision de profesional responsable.';

export function validateSpec(spec) {
  const errors = [], warnings = [];
  if (!spec || typeof spec !== 'object') return { ok: false, errors: ['spec invalido'], warnings, spec: null };
  const rooms = Array.isArray(spec.rooms) ? spec.rooms : [];
  if (!rooms.length) errors.push('sin ambientes');
  if (rooms.length > LIMITS.maxRooms) errors.push(`maximo ${LIMITS.maxRooms} ambientes`);
  const ids = new Set(), clean = [];
  rooms.slice(0, LIMITS.maxRooms).forEach((r, i) => {
    const w = Number(r?.w), d = Number(r?.d);
    const type = MIN_AREA[r?.type] ? r.type : 'otro';
    const id = String(r?.id ?? `r${i + 1}`).replace(/[^\w-]/g, '').slice(0, 24) || `r${i + 1}`;
    if (ids.has(id)) return errors.push(`id duplicado ${id}`);
    ids.add(id);
    if (!(w > 0 && d > 0) || w > LIMITS.maxSide || d > LIMITS.maxSide) return errors.push(`dimensiones invalidas en ${id}`);
    if (w * d < MIN_AREA[type]) warnings.push(`${id}: area ${(w * d).toFixed(1)} m2 < minimo ${MIN_AREA[type]} (${type})`);
    clean.push({ id, name: String(r?.name ?? id).slice(0, 40), type, w: +w.toFixed(2), d: +d.toFixed(2) });
  });
  const ceiling = Number(spec.ceiling ?? 2.6);
  if (ceiling < LIMITS.ceiling) errors.push(`altura ${ceiling} < ${LIMITS.ceiling} m`);
  return { ok: !errors.length, errors, warnings, spec: { name: String(spec.name ?? 'Vivienda').slice(0, 60), ceiling, rooms: clean } };
}

// Row packing: rooms flow left-to-right into rows no wider than targetW.
export function layout(spec, targetW) {
  const total = spec.rooms.reduce((s, r) => s + r.w * r.d, 0);
  const maxW = targetW ?? Math.max(Math.sqrt(total) * 1.4, Math.max(...spec.rooms.map(r => r.w)));
  let x = 0, y = 0, rowH = 0, width = 0;
  const placed = [];
  for (const r of spec.rooms) {
    if (x > 0 && x + r.w > maxW + 1e-9) { y += rowH; x = 0; rowH = 0; }
    placed.push({ ...r, x: +x.toFixed(2), y: +y.toFixed(2) });
    x += r.w; rowH = Math.max(rowH, r.d); width = Math.max(width, x);
  }
  const depth = y + rowH;
  return { name: spec.name, ceiling: spec.ceiling, width: +width.toFixed(2), depth: +depth.toFixed(2), rooms: placed };
}

export function buildModel(spec) {
  const v = validateSpec(spec);
  if (!v.ok) return { ok: false, errors: v.errors, warnings: v.warnings };
  const L = layout(v.spec);
  const seen = new Map(), walls = [];
  const add = (x1, y1, x2, y2) => {
    const k = [x1, y1, x2, y2].map(n => n.toFixed(2)).join(',');
    const k2 = [x2, y2, x1, y1].map(n => n.toFixed(2)).join(',');
    if (seen.has(k) || seen.has(k2)) return;
    seen.set(k, 1); walls.push({ id: `w${walls.length + 1}`, x1, y1, x2, y2, t: LIMITS.wall });
  };
  for (const r of L.rooms) { const x2 = r.x + r.w, y2 = r.y + r.d; add(r.x, r.y, x2, r.y); add(x2, r.y, x2, y2); add(r.x, y2, x2, y2); add(r.x, r.y, r.x, y2); }
  const openings = L.rooms.map((r, i) => ({ id: `o${i + 1}`, room: r.id, kind: 'door', w: Math.min(LIMITS.door, r.w - 0.3), x: +(r.x + r.w / 2).toFixed(2), y: +(r.y + r.d).toFixed(2) }));
  const bad = openings.filter(o => o.w < 0.6);
  const warnings = [...v.warnings, ...bad.map(o => `${o.room}: ambiente muy estrecho para puerta`)];
  const area = +L.rooms.reduce((s, r) => s + r.w * r.d, 0).toFixed(2);
  const perim = walls.reduce((s, w) => s + Math.hypot(w.x2 - w.x1, w.y2 - w.y1), 0);
  return { ok: true, warnings, ref: REF, model: { ...L, walls, openings, quantities: { area, wallLength: +perim.toFixed(2), wallArea: +(perim * L.ceiling).toFixed(2), volume: +(area * L.ceiling).toFixed(2) } } };
}

export function estimateCost(model, crcPerM2 = 450000) {
  const c = Math.round(model.quantities.area * crcPerM2);
  return { crc: c, low: Math.round(c * 0.85), high: Math.round(c * 1.2), nota: 'Estimacion gruesa; no sustituye presupuesto formal.' };
}
