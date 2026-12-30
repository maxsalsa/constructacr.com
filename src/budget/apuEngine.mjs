// Live APU Budget Engine for CONSTRUCTA CR ($0, pure JS, browser-safe, zero external deps).
// Supports dual currency CRC / USD with BCCR FX, indirects (imprevistos, administración, utilidad, honorarios CFIA),
// IVA rates (13%, 8%, 4%, 0%), 4 budget versions (Borrador IA -> Trabajo -> Aprobado -> Ejecución Live),
// and deep-clone duplicatePartidaWithResources(partida) fixing resource-reference mutation bugs.

export const BUDGET_VERSIONS = [
  'Borrador IA',
  'Trabajo',
  'Aprobado',
  'Ejecución Live',
];

export const ALLOWED_IVA_RATES = [0.13, 0.08, 0.04, 0];

export const DEFAULT_INDIRECTS = {
  imprevistosPct: 5,
  administracionPct: 8,
  utilidadPct: 10,
  honorariosCfiaPct: 9.5,
};

export const DEFAULT_BCCR_RATE = 512.5;

let _uidSeq = 1;
function nextUid(prefix = 'id') {
  _uidSeq = (_uidSeq + 1) % 1_000_000;
  return `${prefix}_${Date.now().toString(36)}_${_uidSeq.toString(36)}`;
}

/**
 * Cleanly deep-clones an APU partida and EVERY nested resource object, assigning fresh independent IDs
 * so editing or deleting resources on the duplicated partida NEVER mutates the original partida's resources
 * (fixes the Lovable shared-reference resource duplication bug).
 */
export function duplicatePartidaWithResources(partida, opts = {}) {
  if (!partida || typeof partida !== 'object') {
    throw new TypeError('partida inválida para duplicar');
  }
  const suffix = opts.suffix ?? ' (Copia)';
  const newPartidaId = opts.newId ?? nextUid('prt');

  // Deep clone via JSON-safe value copy + fresh resource IDs
  const sourceResources = Array.isArray(partida.resources) ? partida.resources : [];
  const clonedResources = sourceResources.map((res, idx) => {
    const copy = {};
    for (const [k, v] of Object.entries(res || {})) {
      copy[k] = v && typeof v === 'object' ? structuredClone(v) : v;
    }
    copy.id = `${newPartidaId}_res_${idx + 1}`;
    copy.tipo = String(res?.tipo ?? 'material');
    copy.nombre = String(res?.nombre ?? `Recurso ${idx + 1}`);
    copy.unidad = String(res?.unidad ?? 'u');
    copy.rendimiento = +(Number(res?.rendimiento ?? 1)).toFixed(4);
    copy.costoUnitarioCRC = +(Number(res?.costoUnitarioCRC ?? 0)).toFixed(2);
    copy.desperdicioPct = +(Number(res?.desperdicioPct ?? 0)).toFixed(2);
    return copy;
  });

  const cloned = {};
  for (const [k, v] of Object.entries(partida)) {
    if (k === 'resources') continue;
    cloned[k] = v && typeof v === 'object' ? structuredClone(v) : v;
  }

  cloned.id = newPartidaId;
  cloned.codigo = `${String(partida.codigo ?? 'APU')}-DUP`;
  cloned.descripcion = `${String(partida.descripcion ?? 'Partida')}${suffix}`;
  cloned.unidad = String(partida.unidad ?? 'm2');
  cloned.cantidad = +(Number(partida.cantidad ?? 1)).toFixed(2);
  cloned.resources = clonedResources;
  return cloned;
}

export function computePartidaUnitCostCRC(partida) {
  const resources = Array.isArray(partida?.resources) ? partida.resources : [];
  let unitCRC = 0;
  const breakdown = { material: 0, mano_obra: 0, equipo: 0, subcontrato: 0 };

  for (const r of resources) {
    const rend = Math.max(0, Number(r?.rendimiento ?? 0));
    const unit = Math.max(0, Number(r?.costoUnitarioCRC ?? 0));
    const wasteFactor = 1 + Math.max(0, Number(r?.desperdicioPct ?? 0)) / 100;
    const sub = rend * unit * wasteFactor;
    unitCRC += sub;
    const bucket = breakdown[r?.tipo] !== undefined ? r.tipo : 'material';
    breakdown[bucket] += sub;
  }

  const cantidad = Math.max(0, Number(partida?.cantidad ?? 0));
  const totalCRC = unitCRC * cantidad;
  return {
    unitCRC: +unitCRC.toFixed(2),
    totalCRC: +totalCRC.toFixed(2),
    cantidad: +cantidad.toFixed(2),
    breakdown: {
      material: +breakdown.material.toFixed(2),
      mano_obra: +breakdown.mano_obra.toFixed(2),
      equipo: +breakdown.equipo.toFixed(2),
      subcontrato: +breakdown.subcontrato.toFixed(2),
    },
  };
}

export function createBudgetFromModel(model, opts = {}) {
  const area = Math.max(1, Number(model?.quantities?.area ?? 60));
  const wallArea = Math.max(1, Number(model?.quantities?.wallArea ?? area * 2.2));
  const footprint = Math.max(1, Number(model?.quantities?.footprintArea ?? area));
  const doors = Math.max(1, Number(model?.quantities?.doors ?? 4));
  const windows = Math.max(1, Number(model?.quantities?.windows ?? 4));

  const partidas = [
    {
      id: 'prt_cimentacion',
      codigo: 'EST-01',
      descripcion: 'Cimentación placa corrida y contrapiso armado CSCR',
      unidad: 'm2',
      cantidad: +footprint.toFixed(2),
      resources: [
        { id: 'r_conc', tipo: 'material', nombre: 'Concreto premezclado f\'c=210 kg/cm²', unidad: 'm3', rendimiento: 0.18, costoUnitarioCRC: 88000, desperdicioPct: 5 },
        { id: 'r_acero', tipo: 'material', nombre: 'Acero de refuerzo Grado 40 (#3 y #5)', unidad: 'kg', rendimiento: 11.5, costoUnitarioCRC: 690, desperdicioPct: 7 },
        { id: 'r_mo_cim', tipo: 'mano_obra', nombre: 'Cuadrilla albañilería + cargas sociales CCSS', unidad: 'hh', rendimiento: 2.1, costoUnitarioCRC: 4200, desperdicioPct: 0 },
        { id: 'r_vibr', tipo: 'equipo', nombre: 'Vibrador concreto y formaleta', unidad: 'hm', rendimiento: 0.25, costoUnitarioCRC: 5500, desperdicioPct: 0 },
      ],
    },
    {
      id: 'prt_mamposteria',
      codigo: 'EST-02',
      descripcion: 'Muros mampostería integral bloque 15x20x40 cm + repello',
      unidad: 'm2',
      cantidad: +wallArea.toFixed(2),
      resources: [
        { id: 'r_bloq', tipo: 'material', nombre: 'Bloque concreto estructural 15 cm clase A', unidad: 'u', rendimiento: 12.5, costoUnitarioCRC: 685, desperdicioPct: 5 },
        { id: 'r_mort', tipo: 'material', nombre: 'Mortero pega/relleno y repello fino', unidad: 'saco', rendimiento: 0.55, costoUnitarioCRC: 6400, desperdicioPct: 6 },
        { id: 'r_var_v', tipo: 'material', nombre: 'Varilla #3 celdas @ 40 cm', unidad: 'kg', rendimiento: 3.4, costoUnitarioCRC: 690, desperdicioPct: 5 },
        { id: 'r_mo_muro', tipo: 'mano_obra', nombre: 'Operario albañil + ayudante (CCSS incl.)', unidad: 'hh', rendimiento: 1.85, costoUnitarioCRC: 4100, desperdicioPct: 0 },
      ],
    },
    {
      id: 'prt_techo',
      codigo: 'ARQ-03',
      descripcion: 'Estructura perling RT + cubierta HG #26 + canoas PVC',
      unidad: 'm2',
      cantidad: +(footprint * 1.18).toFixed(2),
      resources: [
        { id: 'r_hg26', tipo: 'material', nombre: 'Lámina hierro galvanizado esmaltada #26', unidad: 'm2', rendimiento: 1.08, costoUnitarioCRC: 7900, desperdicioPct: 5 },
        { id: 'r_perling', tipo: 'material', nombre: 'Clavadores y cerchas tubo estructural HG', unidad: 'kg', rendimiento: 7.2, costoUnitarioCRC: 1150, desperdicioPct: 4 },
        { id: 'r_mo_tec', tipo: 'mano_obra', nombre: 'Soldador / techador certificado', unidad: 'hh', rendimiento: 1.2, costoUnitarioCRC: 4800, desperdicioPct: 0 },
      ],
    },
    {
      id: 'prt_acabados',
      codigo: 'ARQ-04',
      descripcion: 'Pisos porcelanato, cielo gypsum, pintura y puertas/ventanas',
      unidad: 'm2',
      cantidad: +area.toFixed(2),
      resources: [
        { id: 'r_porc', tipo: 'material', nombre: 'Porcelanato antideslizante 60x60 + fragua', unidad: 'm2', rendimiento: 1.05, costoUnitarioCRC: 11200, desperdicioPct: 6 },
        { id: 'r_gyp', tipo: 'material', nombre: 'Cielo raso gypsum + estructura aluminio + pintura', unidad: 'm2', rendimiento: 1.0, costoUnitarioCRC: 9400, desperdicioPct: 4 },
        { id: 'r_abert', tipo: 'subcontrato', nombre: `Suministro puertas (${doors}) y ventanería aluminio (${windows})`, unidad: 'm2', rendimiento: 1.0, costoUnitarioCRC: 12800, desperdicioPct: 0 },
        { id: 'r_mo_aca', tipo: 'mano_obra', nombre: 'Acabados finos e instalación', unidad: 'hh', rendimiento: 1.9, costoUnitarioCRC: 4300, desperdicioPct: 0 },
      ],
    },
    {
      id: 'prt_mep',
      codigo: 'MEP-05',
      descripcion: 'Instalaciones electromecánicas (NEC 2020 + agua potable + sanitaria)',
      unidad: 'm2',
      cantidad: +area.toFixed(2),
      resources: [
        { id: 'r_elec', tipo: 'material', nombre: 'Tubería EMT/PVC, cable THHN, tablero GFCI/AFCI', unidad: 'gl', rendimiento: 1.0, costoUnitarioCRC: 14500, desperdicioPct: 3 },
        { id: 'r_hidro', tipo: 'material', nombre: 'Tubería PVC potable/sanitaria + loza sanitaria', unidad: 'gl', rendimiento: 1.0, costoUnitarioCRC: 13200, desperdicioPct: 3 },
        { id: 'r_mo_mep', tipo: 'mano_obra', nombre: 'Técnico electricista y fontanero', unidad: 'hh', rendimiento: 1.6, costoUnitarioCRC: 4900, desperdicioPct: 0 },
      ],
    },
  ];

  const base = {
    projectName: String(model?.name ?? 'Proyecto CONSTRUCTA CR'),
    currency: opts.currency === 'USD' ? 'USD' : 'CRC',
    bccrRate: +(Number(opts.bccrRate ?? DEFAULT_BCCR_RATE) > 0 ? Number(opts.bccrRate ?? DEFAULT_BCCR_RATE) : DEFAULT_BCCR_RATE).toFixed(2),
    ivaRate: ALLOWED_IVA_RATES.includes(Number(opts.ivaRate)) ? Number(opts.ivaRate) : 0.13,
    indirects: { ...DEFAULT_INDIRECTS, ...(opts.indirects || {}) },
    activeVersion: BUDGET_VERSIONS.includes(opts.activeVersion) ? opts.activeVersion : 'Borrador IA',
    partidas,
    versionSnapshots: {},
  };
  base.versionSnapshots['Borrador IA'] = {
    savedAt: '2026-12-30T00:00:00Z',
    partidas: structuredClone(partidas),
  };
  return base;
}

export function transitionBudgetVersion(budget, targetVersion, timestamp = '2026-12-30T00:00:00Z') {
  if (!BUDGET_VERSIONS.includes(targetVersion)) {
    throw new Error(`Versión inválida: ${targetVersion}`);
  }
  const next = structuredClone(budget);
  next.versionSnapshots = next.versionSnapshots || {};
  // Save current state under current version before switching
  next.versionSnapshots[next.activeVersion] = {
    savedAt: timestamp,
    partidas: structuredClone(next.partidas),
  };
  if (next.versionSnapshots[targetVersion]?.partidas) {
    next.partidas = structuredClone(next.versionSnapshots[targetVersion].partidas);
  } else {
    next.versionSnapshots[targetVersion] = {
      savedAt: timestamp,
      partidas: structuredClone(next.partidas),
    };
  }
  next.activeVersion = targetVersion;
  return next;
}

export function calculateBudget(budget) {
  const fx = Number(budget?.bccrRate) > 0 ? Number(budget.bccrRate) : DEFAULT_BCCR_RATE;
  const currency = budget?.currency === 'USD' ? 'USD' : 'CRC';
  const conv = crc => +(currency === 'USD' ? crc / fx : crc).toFixed(2);

  const lines = (budget?.partidas || []).map(p => {
    const calc = computePartidaUnitCostCRC(p);
    return {
      id: p.id,
      codigo: p.codigo,
      descripcion: p.descripcion,
      unidad: p.unidad,
      cantidad: calc.cantidad,
      unitCRC: calc.unitCRC,
      totalCRC: calc.totalCRC,
      unitDisplay: conv(calc.unitCRC),
      totalDisplay: conv(calc.totalCRC),
      resourcesCount: Array.isArray(p.resources) ? p.resources.length : 0,
      breakdownCRC: calc.breakdown,
    };
  });

  const directCRC = +lines.reduce((s, l) => s + l.totalCRC, 0).toFixed(2);
  const ind = { ...DEFAULT_INDIRECTS, ...(budget?.indirects || {}) };
  const imprevistosCRC = +(directCRC * (Math.max(0, Number(ind.imprevistosPct)) / 100)).toFixed(2);
  const administracionCRC = +(directCRC * (Math.max(0, Number(ind.administracionPct)) / 100)).toFixed(2);
  const utilidadCRC = +(directCRC * (Math.max(0, Number(ind.utilidadPct)) / 100)).toFixed(2);
  const honorariosCfiaCRC = +(directCRC * (Math.max(0, Number(ind.honorariosCfiaPct)) / 100)).toFixed(2);

  const totalIndirectsCRC = +(imprevistosCRC + administracionCRC + utilidadCRC + honorariosCfiaCRC).toFixed(2);
  const subtotalBeforeIvaCRC = +(directCRC + totalIndirectsCRC).toFixed(2);
  const ivaRate = ALLOWED_IVA_RATES.includes(Number(budget?.ivaRate)) ? Number(budget.ivaRate) : 0.13;
  const ivaCRC = +(subtotalBeforeIvaCRC * ivaRate).toFixed(2);
  const grandTotalCRC = +(subtotalBeforeIvaCRC + ivaCRC).toFixed(2);
  const grandTotalUSD = +(grandTotalCRC / fx).toFixed(2);

  return {
    projectName: budget?.projectName ?? 'Proyecto CONSTRUCTA CR',
    activeVersion: budget?.activeVersion ?? 'Borrador IA',
    currency,
    bccrRate: fx,
    ivaRate,
    lines,
    totalsCRC: {
      directCRC,
      imprevistosCRC,
      administracionCRC,
      utilidadCRC,
      honorariosCfiaCRC,
      totalIndirectsCRC,
      subtotalBeforeIvaCRC,
      ivaCRC,
      grandTotalCRC,
    },
    totalsUSD: {
      directUSD: +(directCRC / fx).toFixed(2),
      totalIndirectsUSD: +(totalIndirectsCRC / fx).toFixed(2),
      subtotalBeforeIvaUSD: +(subtotalBeforeIvaCRC / fx).toFixed(2),
      ivaUSD: +(ivaCRC / fx).toFixed(2),
      grandTotalUSD,
    },
    display: {
      symbol: currency === 'USD' ? 'USD $' : 'CRC ₡',
      direct: conv(directCRC),
      imprevistos: conv(imprevistosCRC),
      administracion: conv(administracionCRC),
      utilidad: conv(utilidadCRC),
      honorariosCfia: conv(honorariosCfiaCRC),
      totalIndirects: conv(totalIndirectsCRC),
      subtotalBeforeIva: conv(subtotalBeforeIvaCRC),
      iva: conv(ivaCRC),
      grandTotal: conv(grandTotalCRC),
    },
  };
}
