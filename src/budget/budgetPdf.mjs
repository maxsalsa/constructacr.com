// Deterministic browser-safe %PDF-1.4 Client Quote Exporter for CONSTRUCTA CR ($0, zero deps, pure JS).
import { sha256 } from '../cad/export.mjs';
import { calculateBudget } from './apuEngine.mjs';

function toWinAnsiSafe(str) {
  return String(str ?? '')
    .replace(/₡/g, 'CRC ')
    .replace(/²/g, '2')
    .replace(/³/g, '3')
    .replace(/Ø/g, 'D=')
    .replace(/[—–]/g, '-')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');
}

function pdfEscape(str) {
  const s = toWinAnsiSafe(str);
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    const ch = s[i];
    if (ch === '\\' || ch === '(' || ch === ')') out += '\\' + ch;
    else if (code >= 0x20 && code <= 0x7e) out += ch;
    else out += '\\' + code.toString(8).padStart(3, '0');
  }
  return out;
}

function fmtMoney(num, currency = 'CRC') {
  const prefix = currency === 'USD' ? 'USD $' : 'CRC ';
  const fixed = Number(num ?? 0).toFixed(2);
  const [intPart, decPart] = fixed.split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${prefix}${grouped}.${decPart}`;
}

export function generateBudgetQuotePdf(budget, meta = {}) {
  const summary = budget?.totalsCRC ? budget : calculateBudget(budget);
  const curr = summary.currency;
  const cliente = String(meta.cliente || 'Cliente Directo CONSTRUCTA CR');
  const fecha = String(meta.fecha || '2026-12-30');
  const profesional = String(meta.profesional || 'Por asignar (CFIA)');
  const sealPayload = JSON.stringify({
    projectName: summary.projectName,
    activeVersion: summary.activeVersion,
    currency: summary.currency,
    bccrRate: summary.bccrRate,
    totalsCRC: summary.totalsCRC,
  });
  const docHash = sha256(sealPayload);

  // Build PDF content stream (Letter 612 x 792 pt)
  const ops = [];
  // Top header banner
  ops.push('0.06 0.08 0.14 rg 36 716 540 48 re f');
  ops.push('0.95 0.66 0.00 rg 36 713 540 3 re f');
  ops.push('BT /F2 14 Tf 1 1 1 rg 48 742 Td (CONSTRUCTA CR - PRESUPUESTO APU & COTIZACION DE OBRA) Tj ET');
  ops.push(`BT /F1 9 Tf 0.85 0.90 0.96 rg 48 726 Td (${pdfEscape(`Version: ${summary.activeVersion} | Moneda: ${curr} | T.C. BCCR: CRC ${summary.bccrRate.toFixed(2)} / USD | Fecha: ${fecha}`)}) Tj ET`);

  // Project & client metadata box
  ops.push('0.96 0.97 0.99 rg 36 656 540 48 re f');
  ops.push('0.75 0.79 0.85 RG 0.6 w 36 656 540 48 re S');
  ops.push(`BT /F2 10 Tf 0.08 0.10 0.16 rg 46 688 Td (${pdfEscape(`Proyecto: ${summary.projectName}`)}) Tj ET`);
  ops.push(`BT /F1 9 Tf 0.15 0.18 0.24 rg 46 674 Td (${pdfEscape(`Cliente: ${cliente}   |   Profesional CFIA: ${profesional}`)}) Tj ET`);
  ops.push(`BT /F1 8 Tf 0.30 0.35 0.42 rg 46 662 Td (${pdfEscape(`Sello SHA-256 verificable: ${docHash.slice(0, 32)}`)}) Tj ET`);

  // Table header
  let y = 632;
  ops.push(`0.12 0.21 0.34 rg 36 ${y} 540 18 re f`);
  ops.push(`BT /F2 8.5 Tf 1 1 1 rg 42 ${y + 5} Td (CODIGO) Tj ET`);
  ops.push(`BT /F2 8.5 Tf 1 1 1 rg 94 ${y + 5} Td (DESCRIPCION PARTIDA APU) Tj ET`);
  ops.push(`BT /F2 8.5 Tf 1 1 1 rg 330 ${y + 5} Td (CANT. / UNID.) Tj ET`);
  ops.push(`BT /F2 8.5 Tf 1 1 1 rg 404 ${y + 5} Td (P. UNITARIO) Tj ET`);
  ops.push(`BT /F2 8.5 Tf 1 1 1 rg 488 ${y + 5} Td (SUBTOTAL) Tj ET`);

  y -= 18;
  const maxLines = Math.min(summary.lines.length, 16);
  for (let i = 0; i < maxLines; i++) {
    const ln = summary.lines[i];
    if (i % 2 === 0) ops.push(`0.98 0.98 0.99 rg 36 ${y} 540 17 re f`);
    ops.push(`0.86 0.88 0.92 RG 0.4 w 36 ${y} 540 17 re S`);
    const desc = ln.descripcion.length > 44 ? ln.descripcion.slice(0, 43) + '...' : ln.descripcion;
    ops.push(`BT /F2 8 Tf 0.1 0.12 0.16 rg 42 ${y + 5} Td (${pdfEscape(ln.codigo)}) Tj ET`);
    ops.push(`BT /F1 8 Tf 0.1 0.12 0.16 rg 94 ${y + 5} Td (${pdfEscape(desc)}) Tj ET`);
    ops.push(`BT /F1 8 Tf 0.1 0.12 0.16 rg 330 ${y + 5} Td (${pdfEscape(`${ln.cantidad.toFixed(2)} ${ln.unidad}`)}) Tj ET`);
    ops.push(`BT /F1 8 Tf 0.1 0.12 0.16 rg 404 ${y + 5} Td (${pdfEscape(fmtMoney(ln.unitDisplay, curr))}) Tj ET`);
    ops.push(`BT /F2 8 Tf 0.1 0.12 0.16 rg 488 ${y + 5} Td (${pdfEscape(fmtMoney(ln.totalDisplay, curr))}) Tj ET`);
    y -= 17;
  }

  // Totals breakdown box
  y -= 10;
  const rows = [
    ['Costo Directo de Obra (APU Materiales + Mano de Obra CCSS + Equipo)', fmtMoney(summary.display.direct, curr), false],
    ['Imprevistos de Obra', fmtMoney(summary.display.imprevistos, curr), false],
    ['Administracion y Gastos Generales', fmtMoney(summary.display.administracion, curr), false],
    ['Utilidad del Constructor', fmtMoney(summary.display.utilidad, curr), false],
    ['Honorarios Profesionales Referenciales CFIA / APC', fmtMoney(summary.display.honorariosCfia, curr), false],
    ['Subtotal Antes de IVA', fmtMoney(summary.display.subtotalBeforeIva, curr), true],
    [`Impuesto al Valor Agregado (IVA ${Math.round(summary.ivaRate * 100)}%)`, fmtMoney(summary.display.iva, curr), false],
    [`TOTAL GENERAL COTIZADO (${curr})`, fmtMoney(summary.display.grandTotal, curr), true],
  ];

  for (const [label, val, bold] of rows) {
    if (bold) ops.push(`0.93 0.95 0.98 rg 210 ${y} 366 16 re f`);
    ops.push(`0.82 0.85 0.90 RG 0.4 w 210 ${y} 366 16 re S`);
    const font = bold ? '/F2' : '/F1';
    ops.push(`BT ${font} 8.2 Tf 0.08 0.10 0.16 rg 216 ${y + 4} Td (${pdfEscape(label)}) Tj ET`);
    ops.push(`BT ${font} 8.5 Tf 0.08 0.10 0.16 rg 476 ${y + 4} Td (${pdfEscape(val)}) Tj ET`);
    y -= 16;
  }

  // Dual currency equivalence line
  y -= 8;
  const equivText =
    curr === 'CRC'
      ? `Equivalencia referencial en dolares (T.C. BCCR ${summary.bccrRate.toFixed(2)}): ${fmtMoney(summary.totalsUSD.grandTotalUSD, 'USD')}`
      : `Equivalencia referencial en colones (T.C. BCCR ${summary.bccrRate.toFixed(2)}): ${fmtMoney(summary.totalsCRC.grandTotalCRC, 'CRC')}`;
  ops.push(`BT /F2 8.5 Tf 0.05 0.35 0.25 rg 36 ${y} Td (${pdfEscape(equivText)}) Tj ET`);

  // Legal / CFIA footer
  ops.push('0.75 0.78 0.82 RG 0.5 w 36 62 540 0 re S');
  ops.push('BT /F1 7.5 Tf 0.45 0.15 0.15 rg 36 48 Td (NOTA TECNICA CFIA: Cotizacion preliminar generada con motor APU determinista de CONSTRUCTA CR.) Tj ET');
  ops.push('BT /F1 7.5 Tf 0.35 0.38 0.42 rg 36 36 Td (Requiere validacion de estudio de suelos, planos constructivos APC y firma de ingeniero o arquitecto incorporado al CFIA.) Tj ET');

  const streamContent = ops.join('\n') + '\n';
  const enc = new TextEncoder();
  const streamBytes = enc.encode(streamContent);

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n',
    null, // placeholder for stream object 6
    `7 0 obj\n<< /Title (${pdfEscape(`Cotizacion ${summary.projectName}`)}) /Producer (CONSTRUCTA CR BDS APU Engine) /CreationDate (D:20261230000000Z) >>\nendobj\n`,
  ];

  const headerBytes = enc.encode('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const obj6Prefix = enc.encode(`6 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n`);
  const obj6Suffix = enc.encode('endstream\nendobj\n');

  const chunks = [headerBytes];
  const offsets = [0]; // object 0 free entry
  let cursor = headerBytes.length;

  for (let i = 0; i < objects.length; i++) {
    offsets.push(cursor);
    if (i === 5) {
      chunks.push(obj6Prefix, streamBytes, obj6Suffix);
      cursor += obj6Prefix.length + streamBytes.length + obj6Suffix.length;
    } else {
      const b = enc.encode(objects[i]);
      chunks.push(b);
      cursor += b.length;
    }
  }

  const xrefOffset = cursor;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `${xref}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  chunks.push(enc.encode(trailer));

  const totalLen = chunks.reduce((s, c) => s + c.length, 0);
  const pdfBytes = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    pdfBytes.set(c, pos);
    pos += c.length;
  }
  return globalThis.Buffer ? globalThis.Buffer.from(pdfBytes.buffer) : pdfBytes;
}
