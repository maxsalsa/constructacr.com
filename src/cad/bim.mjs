// BIM core: spec validation, deterministic/explicit 2D+multi-level layout, Ley 7600 accessibility, U-stairs & quantities. Pure JS, $0, no deps.
export const MIN_AREA = {
  sala: 8,
  comedor: 6,
  cocina: 4,
  dormitorio: 7.3,
  bano: 2,
  lavanderia: 2,
  garaje: 12,
  oficina: 6,
  escalera: 4,
  comercial: 10,
  aula: 18,
  bodega: 12,
  consultorio: 8,
  terraza: 4,
  otro: 2,
};

export const LIMITS = {
  ceiling: 2.4,
  door: 0.9,
  window: 1.2,
  windowHeight: 1.1,
  sillHeight: 0.9,
  wall: 0.15,
  maxRooms: 96,
  maxSide: 40,
  maxLevels: 8,
  ley7600MaxSlopePct: 8.33, // 1:12 max slope
  ley7600MinDoorM: 0.9,
  ley7600TurningDiameterM: 1.5,
};

export const SNAP_OPTIONS_M = [0.05, 0.1, 0.25, 0.5];

export const REF = 'Referencial (INVU/Ley 7600/CFIA): requiere revision de profesional responsable.';

export function snapToGrid(value, snapM = 0.1) {
  const step = Number(snapM) > 0 ? Number(snapM) : 0.1;
  return +(Math.round(Number(value) / step) * step).toFixed(2);
}

export function validateSpec(spec) {
  const errors = [], warnings = [];
  if (!spec || typeof spec !== 'object') return { ok: false, errors: ['spec invalido'], warnings, spec: null };

  const rooms = Array.isArray(spec.rooms) ? spec.rooms : [];
  if (!rooms.length) errors.push('sin ambientes');
  if (rooms.length > LIMITS.maxRooms) errors.push(`maximo ${LIMITS.maxRooms} ambientes`);

  const rawLevels = Number(spec.levels ?? 1);
  if (!Number.isInteger(rawLevels) || rawLevels < 1 || rawLevels > LIMITS.maxLevels) {
    errors.push(`niveles invalidos: debe estar entre 1 y ${LIMITS.maxLevels}`);
  }
  const levels = Math.min(LIMITS.maxLevels, Math.max(1, Math.trunc(Number.isFinite(rawLevels) ? rawLevels : 1)));

  const ley7600 = Boolean(spec.ley7600);
  const ids = new Set(), clean = [];

  rooms.slice(0, LIMITS.maxRooms).forEach((r, i) => {
    const w = Number(r?.w), d = Number(r?.d);
    const type = MIN_AREA[r?.type] ? r.type : 'otro';
    const id = String(r?.id ?? `r${i + 1}`).replace(/[^\w-]/g, '').slice(0, 24) || `r${i + 1}`;
    if (ids.has(id)) return errors.push(`id duplicado ${id}`);
    ids.add(id);
    if (!(w > 0 && d > 0) || w > LIMITS.maxSide || d > LIMITS.maxSide) {
      return errors.push(`dimensiones invalidas en ${id}`);
    }
    if (w * d < MIN_AREA[type]) {
      warnings.push(`${id}: area ${(w * d).toFixed(1)} m2 < minimo ${MIN_AREA[type]} (${type})`);
    }
    if (ley7600 && type === 'bano' && Math.min(w, d) < LIMITS.ley7600TurningDiameterM) {
      warnings.push(`${id}: bano Ley 7600 requiere diametro libre >= ${LIMITS.ley7600TurningDiameterM.toFixed(2)} m`);
    }

    const lvlRaw = Number(r?.level ?? 1);
    const level = Number.isFinite(lvlRaw) ? Math.min(levels, Math.max(1, Math.trunc(lvlRaw))) : 1;

    const item = {
      id,
      name: String(r?.name ?? id).slice(0, 48),
      type,
      w: +w.toFixed(2),
      d: +d.toFixed(2),
      level,
    };
    if (r?.x !== undefined && r?.y !== undefined && Number.isFinite(Number(r.x)) && Number.isFinite(Number(r.y))) {
      if (Number(r.x) < 0 || Number(r.y) < 0) {
        errors.push(`coordenadas negativas en ${id}`);
      } else {
        item.x = +Number(r.x).toFixed(2);
        item.y = +Number(r.y).toFixed(2);
      }
    }
    if (r?.windows !== undefined) item.windows = Math.max(0, Math.min(4, Math.trunc(Number(r.windows) || 0)));
    if (r?.doorWidth !== undefined && Number(r.doorWidth) > 0) item.doorWidth = +Number(r.doorWidth).toFixed(2);
    clean.push(item);
  });

  const ceiling = Number(spec.ceiling ?? 2.6);
  if (!(ceiling >= LIMITS.ceiling && ceiling <= 8)) errors.push(`altura ${ceiling} < ${LIMITS.ceiling} m`);

  let accessibility = null;
  if (ley7600 || spec.accessibility) {
    const acc = spec.accessibility || {};
    const riseM = +(Number(acc.riseM ?? 0.3) > 0 ? Number(acc.riseM ?? 0.3) : 0.3).toFixed(2);
    const runM = +(Number(acc.runM ?? riseM * 12) > 0 ? Number(acc.runM ?? riseM * 12) : +(riseM * 12).toFixed(2)).toFixed(2);
    const slopePct = +((riseM / runM) * 100).toFixed(2);
    const minDoorM = +(Number(acc.minDoorM ?? 0.95)).toFixed(2);
    const turningDiameterM = +(Number(acc.turningDiameterM ?? 1.5)).toFixed(2);
    const handrailHeightM = +(Number(acc.handrailHeightM ?? 0.9)).toFixed(2);

    if (ley7600 && slopePct > LIMITS.ley7600MaxSlopePct + 0.01) {
      warnings.push(`Ley 7600: pendiente de rampa ${slopePct}% supera 1:12 (${LIMITS.ley7600MaxSlopePct}%)`);
    }
    if (ley7600 && minDoorM < LIMITS.ley7600MinDoorM) {
      warnings.push(`Ley 7600: ancho libre de puerta ${minDoorM} m < ${LIMITS.ley7600MinDoorM} m`);
    }
    if (ley7600 && turningDiameterM < LIMITS.ley7600TurningDiameterM) {
      warnings.push(`Ley 7600: radio/circulo de giro ${turningDiameterM} m < ${LIMITS.ley7600TurningDiameterM} m`);
    }

    accessibility = {
      ley7600: true,
      rampRatio: '1:12',
      riseM,
      runM,
      widthM: +(Number(acc.widthM ?? 1.2)).toFixed(2),
      slopePct,
      compliantSlope: slopePct <= LIMITS.ley7600MaxSlopePct + 0.01,
      minDoorM,
      turningDiameterM,
      handrailHeightM,
    };
  }

  let stairCore = null;
  if (levels > 1 || spec.stairCore) {
    const sc = spec.stairCore || {};
    stairCore = {
      type: 'U',
      label: String(sc.label ?? 'Escaleras en U').slice(0, 40),
      w: +(Number(sc.w ?? 2.6)).toFixed(2),
      d: +(Number(sc.d ?? 3.4)).toFixed(2),
      riserM: +(Number(sc.riserM ?? 0.175)).toFixed(3),
      treadM: +(Number(sc.treadM ?? 0.28)).toFixed(2),
      landingM: +(Number(sc.landingM ?? 1.2)).toFixed(2),
      flightsPerLevel: 2,
    };
  }

  const customOpenings = Array.isArray(spec.openings)
    ? spec.openings
        .filter(o => o && (o.kind === 'door' || o.kind === 'window'))
        .map((o, idx) => ({
          id: String(o.id ?? `co${idx + 1}`).slice(0, 24),
          room: String(o.room ?? ''),
          kind: o.kind,
          level: Math.min(levels, Math.max(1, Math.trunc(Number(o.level ?? 1)))),
          wall: ['N', 'S', 'E', 'W'].includes(o.wall) ? o.wall : 'S',
          w: +(Number(o.w ?? (o.kind === 'window' ? LIMITS.window : LIMITS.door))).toFixed(2),
          h: +(Number(o.h ?? (o.kind === 'window' ? LIMITS.windowHeight : 2.1))).toFixed(2),
          sill: +(Number(o.sill ?? (o.kind === 'window' ? LIMITS.sillHeight : 0))).toFixed(2),
          offset: Number.isFinite(Number(o.offset)) ? +Number(o.offset).toFixed(2) : null,
        }))
    : null;

  return {
    ok: !errors.length,
    errors,
    warnings,
    spec: {
      id: spec.id ? String(spec.id).slice(0, 40) : undefined,
      category: spec.category ? String(spec.category).slice(0, 40) : undefined,
      name: String(spec.name ?? 'Vivienda').slice(0, 60),
      ceiling,
      levels,
      ley7600,
      accessibility,
      stairCore,
      rooms: clean,
      customOpenings,
    },
  };
}

// Row packing per floor (or respects explicit x/y coordinates when provided for interactive 2D CAD).
export function layout(spec, targetW) {
  const levels = spec.levels ?? 1;
  const byLevel = new Map();
  for (let lv = 1; lv <= levels; lv++) byLevel.set(lv, []);
  for (const r of spec.rooms) {
    const lv = r.level ?? 1;
    if (!byLevel.has(lv)) byLevel.set(lv, []);
    byLevel.get(lv).push(r);
  }

  // If multi-level and level 2..N have no explicitly assigned rooms, replicate base floor template cleanly
  const baseRooms = byLevel.get(1) || [];
  if (levels > 1) {
    for (let lv = 2; lv <= levels; lv++) {
      if (byLevel.get(lv).length === 0 && baseRooms.length > 0) {
        byLevel.set(
          lv,
          baseRooms.map(r => ({
            ...r,
            id: `${r.id}_p${lv}`,
            name: `${r.name} P${lv}`,
            level: lv,
          })),
        );
      }
    }
    // Inject U-stair core on every level if none of the rooms on that level is of type 'escalera'
    const sc = spec.stairCore || { type: 'U', label: 'Núcleo Escaleras U', w: 2.6, d: 3.4 };
    for (let lv = 1; lv <= levels; lv++) {
      const list = byLevel.get(lv);
      if (!list.some(r => r.type === 'escalera')) {
        list.push({
          id: `esc_u_p${lv}`,
          name: `${sc.label} (P${lv})`,
          type: 'escalera',
          w: sc.w,
          d: sc.d,
          level: lv,
        });
      }
    }
  }

  const placedAll = [];
  let maxBuildingW = 0, maxBuildingD = 0;

  for (let lv = 1; lv <= levels; lv++) {
    const floorRooms = byLevel.get(lv) || [];
    if (!floorRooms.length) continue;
    const total = floorRooms.reduce((s, r) => s + r.w * r.d, 0);
    const maxW = targetW ?? Math.max(Math.sqrt(total) * 1.4, Math.max(...floorRooms.map(r => r.w)));
    let x = 0, y = 0, rowH = 0, floorW = 0, floorD = 0;

    for (const r of floorRooms) {
      if (typeof r.x === 'number' && typeof r.y === 'number') {
        const px = +r.x.toFixed(2), py = +r.y.toFixed(2);
        placedAll.push({ ...r, level: lv, x: px, y: py });
        floorW = Math.max(floorW, px + r.w);
        floorD = Math.max(floorD, py + r.d);
      } else {
        if (x > 0 && x + r.w > maxW + 1e-9) {
          y += rowH;
          x = 0;
          rowH = 0;
        }
        const px = +x.toFixed(2), py = +y.toFixed(2);
        placedAll.push({ ...r, level: lv, x: px, y: py });
        x += r.w;
        rowH = Math.max(rowH, r.d);
        floorW = Math.max(floorW, x);
        floorD = Math.max(floorD, y + rowH);
      }
    }
    maxBuildingW = Math.max(maxBuildingW, floorW);
    maxBuildingD = Math.max(maxBuildingD, floorD);
  }

  const p1Rooms = placedAll.filter(r => r.level === 1);
  return {
    name: spec.name,
    ceiling: spec.ceiling,
    levels,
    ley7600: Boolean(spec.ley7600),
    accessibility: spec.accessibility || null,
    stairCore: spec.stairCore || null,
    width: +maxBuildingW.toFixed(2),
    depth: +maxBuildingD.toFixed(2),
    rooms: levels === 1 ? p1Rooms : p1Rooms, // default active floor P1 for legacy single-floor callers
    allRooms: placedAll,
  };
}

function detectRoomOverlaps(rooms) {
  const overlaps = [];
  for (let i = 0; i < rooms.length; i++) {
    for (let j = i + 1; j < rooms.length; j++) {
      const a = rooms[i], b = rooms[j];
      if ((a.level ?? 1) !== (b.level ?? 1)) continue;
      const ix = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const iy = Math.min(a.y + a.d, b.y + b.d) - Math.max(a.y, b.y);
      if (ix > 0.01 && iy > 0.01) {
        overlaps.push(`${a.id} y ${b.id} se traslapan en P${a.level ?? 1}`);
      }
    }
  }
  return overlaps;
}

function buildFloorGeometry(floorRooms, level, spec, buildingW, buildingD) {
  const seen = new Map(), walls = [];
  const add = (x1, y1, x2, y2) => {
    const k = [x1, y1, x2, y2].map(n => n.toFixed(2)).join(',');
    const k2 = [x2, y2, x1, y1].map(n => n.toFixed(2)).join(',');
    if (seen.has(k) || seen.has(k2)) return;
    seen.set(k, 1);
    walls.push({
      id: level === 1 ? `w${walls.length + 1}` : `p${level}_w${walls.length + 1}`,
      level,
      x1,
      y1,
      x2,
      y2,
      t: LIMITS.wall,
    });
  };

  for (const r of floorRooms) {
    const x2 = +(r.x + r.w).toFixed(2), y2 = +(r.y + r.d).toFixed(2);
    add(r.x, r.y, x2, r.y);
    add(x2, r.y, x2, y2);
    add(r.x, y2, x2, y2);
    add(r.x, r.y, r.x, y2);
  }

  const minDoorTarget = spec.ley7600 ? Math.max(LIMITS.door, spec.accessibility?.minDoorM ?? 0.95) : LIMITS.door;
  const openings = [];

  floorRooms.forEach((r, i) => {
    const requestedDoor = r.doorWidth ?? minDoorTarget;
    const dw = +Math.min(requestedDoor, Math.max(0.4, r.w - 0.3)).toFixed(2);
    openings.push({
      id: level === 1 ? `o${i + 1}` : `p${level}_o${i + 1}`,
      room: r.id,
      level,
      kind: 'door',
      wall: 'S',
      orient: 'H',
      w: dw,
      h: 2.1,
      sill: 0,
      x: +(r.x + r.w / 2).toFixed(2),
      y: +(r.y + r.d).toFixed(2),
    });

    // Add natural ventilation/lighting window on exterior boundary walls (or explicit r.windows > 0)
    const wantsWindow = r.windows !== undefined ? r.windows > 0 : r.type !== 'escalera';
    if (wantsWindow) {
      const onNorth = Math.abs(r.y) < 0.02;
      const onWest = Math.abs(r.x) < 0.02;
      const onEast = Math.abs(r.x + r.w - buildingW) < 0.05;
      const onSouth = Math.abs(r.y + r.d - buildingD) < 0.05;

      if (onNorth && r.w >= 1.1) {
        const ww = +Math.min(LIMITS.window, r.w * 0.5).toFixed(2);
        openings.push({
          id: level === 1 ? `win${i + 1}` : `p${level}_win${i + 1}`,
          room: r.id,
          level,
          kind: 'window',
          wall: 'N',
          orient: 'H',
          w: ww,
          h: LIMITS.windowHeight,
          sill: LIMITS.sillHeight,
          x: +(r.x + r.w / 2).toFixed(2),
          y: +r.y.toFixed(2),
        });
      } else if ((onWest || onEast) && r.d >= 1.1) {
        const ww = +Math.min(LIMITS.window, r.d * 0.5).toFixed(2);
        const wx = onWest ? r.x : +(r.x + r.w).toFixed(2);
        openings.push({
          id: level === 1 ? `win${i + 1}` : `p${level}_win${i + 1}`,
          room: r.id,
          level,
          kind: 'window',
          wall: onWest ? 'W' : 'E',
          orient: 'V',
          w: ww,
          h: LIMITS.windowHeight,
          sill: LIMITS.sillHeight,
          x: +wx.toFixed(2),
          y: +(r.y + r.d / 2).toFixed(2),
        });
      } else if (onSouth && r.w >= 2.6) {
        const ww = +Math.min(0.9, (r.w - dw) * 0.45).toFixed(2);
        if (ww >= 0.5) {
          openings.push({
            id: level === 1 ? `win${i + 1}` : `p${level}_win${i + 1}`,
            room: r.id,
            level,
            kind: 'window',
            wall: 'S',
            orient: 'H',
            w: ww,
            h: LIMITS.windowHeight,
            sill: LIMITS.sillHeight,
            x: +(r.x + Math.min(r.w - ww / 2 - 0.15, r.w * 0.82)).toFixed(2),
            y: +(r.y + r.d).toFixed(2),
          });
        }
      }
    }
  });

  // Append custom user-created openings on this floor
  if (Array.isArray(spec.customOpenings)) {
    for (const co of spec.customOpenings.filter(o => o.level === level)) {
      const target = floorRooms.find(r => r.id === co.room) || floorRooms[0];
      if (!target) continue;
      const isHoriz = co.wall === 'N' || co.wall === 'S';
      const span = isHoriz ? target.w : target.d;
      const off = co.offset !== null ? Math.min(span - 0.3, Math.max(0.3, co.offset)) : span / 2;
      openings.push({
        id: co.id,
        room: target.id,
        level,
        kind: co.kind,
        wall: co.wall,
        orient: isHoriz ? 'H' : 'V',
        w: +Math.min(co.w, Math.max(0.4, span - 0.2)).toFixed(2),
        h: co.h,
        sill: co.sill,
        x: +(co.wall === 'W' ? target.x : co.wall === 'E' ? target.x + target.w : target.x + off).toFixed(2),
        y: +(co.wall === 'N' ? target.y : co.wall === 'S' ? target.y + target.d : target.y + off).toFixed(2),
      });
    }
  }

  return { walls, openings };
}

export function getFloorModel(model, level = 1) {
  const lv = Math.min(model.levels || 1, Math.max(1, Math.trunc(Number(level) || 1)));
  const floor = model.floors?.find(f => f.level === lv);
  if (!floor) return model;
  return {
    ...model,
    activeLevel: lv,
    levelLabel: floor.label,
    rooms: floor.rooms,
    walls: floor.walls,
    openings: floor.openings,
  };
}

export function buildModel(spec) {
  const v = validateSpec(spec);
  if (!v.ok) return { ok: false, errors: v.errors, warnings: v.warnings };
  const L = layout(v.spec);
  const overlapWarnings = detectRoomOverlaps(L.allRooms);

  const floors = [];
  for (let lv = 1; lv <= L.levels; lv++) {
    const fRooms = L.allRooms.filter(r => r.level === lv);
    const { walls, openings } = buildFloorGeometry(fRooms, lv, v.spec, L.width, L.depth);
    const area = +fRooms.reduce((s, r) => s + r.w * r.d, 0).toFixed(2);
    const wallLength = +walls.reduce((s, w) => s + Math.hypot(w.x2 - w.x1, w.y2 - w.y1), 0).toFixed(2);
    floors.push({
      level: lv,
      label: `P${lv}`,
      elevationM: +((lv - 1) * L.ceiling).toFixed(2),
      rooms: fRooms,
      walls,
      openings,
      area,
      wallLength,
    });
  }

  const p1 = floors[0];
  const allOpenings = floors.flatMap(f => f.openings);
  const allWalls = floors.flatMap(f => f.walls);
  const badDoors = allOpenings.filter(o => o.kind === 'door' && o.w < (v.spec.ley7600 ? LIMITS.ley7600MinDoorM : 0.6));
  const warnings = [
    ...v.warnings,
    ...overlapWarnings,
    ...badDoors.map(o =>
      v.spec.ley7600
        ? `${o.room}: puerta ${o.w} m < ${LIMITS.ley7600MinDoorM} m exigido por Ley 7600`
        : `${o.room}: ambiente muy estrecho para puerta`,
    ),
  ];

  const totalArea = +floors.reduce((s, f) => s + f.area, 0).toFixed(2);
  const totalWallLength = +floors.reduce((s, f) => s + f.wallLength, 0).toFixed(2);
  const footprintArea = p1.area;

  let ramp = null;
  if (L.ley7600 && L.accessibility) {
    const acc = L.accessibility;
    ramp = {
      id: 'ramp_7600',
      label: `Rampa Ley 7600 (${acc.rampRatio}, ${acc.slopePct}%)`,
      x: 0,
      y: L.depth,
      w: Math.min(Math.max(acc.runM, 1.8), Math.max(L.width, 3.6)),
      d: acc.widthM,
      riseM: acc.riseM,
      runM: acc.runM,
      slopePct: acc.slopePct,
    };
  }

  const bathCircles = L.ley7600
    ? L.allRooms
        .filter(r => r.type === 'bano')
        .map(r => ({
          room: r.id,
          level: r.level,
          cx: +(r.x + r.w / 2).toFixed(2),
          cy: +(r.y + r.d / 2).toFixed(2),
          diameterM: L.accessibility?.turningDiameterM ?? 1.5,
          fits: Math.min(r.w, r.d) >= (L.accessibility?.turningDiameterM ?? 1.5),
        }))
    : [];

  return {
    ok: true,
    warnings,
    ref: REF,
    model: {
      id: v.spec.id,
      category: v.spec.category,
      name: L.name,
      ceiling: L.ceiling,
      levels: L.levels,
      activeLevel: 1,
      ley7600: L.ley7600,
      accessibility: L.accessibility,
      stairCore: L.stairCore,
      ramp,
      bathCircles,
      width: L.width,
      depth: L.depth,
      rooms: p1.rooms,
      allRooms: L.allRooms,
      walls: p1.walls,
      allWalls,
      openings: p1.openings,
      allOpenings,
      floors,
      quantities: {
        area: totalArea,
        footprintArea,
        levels: L.levels,
        wallLength: totalWallLength,
        wallArea: +(totalWallLength * L.ceiling).toFixed(2),
        volume: +(totalArea * L.ceiling).toFixed(2),
        doors: allOpenings.filter(o => o.kind === 'door').length,
        windows: allOpenings.filter(o => o.kind === 'window').length,
      },
    },
  };
}

export function estimateCost(model, crcPerM2 = 450000) {
  const factor = (model.levels || 1) > 1 ? 1 + Math.min(0.28, ((model.levels || 1) - 1) * 0.04) : 1;
  const c = Math.round(model.quantities.area * crcPerM2 * factor);
  return {
    crc: c,
    low: Math.round(c * 0.85),
    high: Math.round(c * 1.2),
    nota: 'Estimacion gruesa; no sustituye presupuesto formal.',
  };
}
