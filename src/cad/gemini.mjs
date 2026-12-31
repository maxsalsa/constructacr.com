// Prose/image -> validated BIM spec using Gemini Helium (Interactions v1, store:false, no tools). Falls back to deterministic parser.
import { buildModel } from './bim.mjs';
const redact = s => String(s).replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]').replace(/\+?\d[\d\s-]{7,}\d/g, '[tel]');
const SCHEMA_HINT = 'Responde SOLO JSON: {"name":str,"ceiling":2.6,"levels":1,"ley7600":false,"rooms":[{"id":str,"name":str,"type":"sala|comedor|cocina|dormitorio|bano|lavanderia|garaje|oficina|terraza|bodega|otro","w":metros,"d":metros}]}';

export function parseProse(text) {
  const t = String(text).toLowerCase(), rooms = [];
  const num = (re, d) => { const m = t.match(re); return m ? Math.min(+m[1], 8) : d; };
  const nd = num(/(\d+)\s*(?:dormitorios?|cuartos?|habitaciones?)/, 2), nb = num(/(\d+)\s*ba[nñ]os?/, 1);
  const levels = num(/(\d+)\s*(?:pisos?|niveles?|plantas?)/, 1);
  const ley7600 = /7600|accesible|adulto\s+mayor|rampa|silla\s+de\s+ruedas/.test(t);
  rooms.push({ id: 'sala', name: 'Sala', type: 'sala', w: 4, d: 3.5 }, { id: 'cocina', name: 'Cocina', type: 'cocina', w: 3, d: 3 });
  if (/comedor/.test(t)) rooms.push({ id: 'comedor', name: 'Comedor', type: 'comedor', w: 3, d: 3 });
  for (let i = 1; i <= nd; i++) rooms.push({ id: `dorm${i}`, name: `Dormitorio ${i}`, type: 'dormitorio', w: 3.2, d: 3.2 });
  for (let i = 1; i <= nb; i++) rooms.push({ id: `bano${i}`, name: `Bano ${i}`, type: 'bano', w: 1.8, d: 2.2 });
  if (/garaje|cochera/.test(t)) rooms.push({ id: 'garaje', name: 'Garaje', type: 'garaje', w: 3, d: 5 });
  if (/lavander|pilas/.test(t)) rooms.push({ id: 'lav', name: 'Lavanderia', type: 'lavanderia', w: 2, d: 2 });
  if (/rancho|gourmet|parrilla|churrasq|terraza/.test(t)) rooms.push({ id: 'terraza', name: 'Terraza Gourmet', type: 'terraza', w: 4.5, d: 3.5 });
  if (/oficina|estudio/.test(t)) rooms.push({ id: 'oficina', name: 'Oficina', type: 'oficina', w: 3, d: 3 });
  return { name: 'Vivienda', ceiling: 2.6, levels, ley7600, rooms };
}

export async function proseToModel(text, { apiKey, fetchImpl = fetch, model = 'gemini-helium' } = {}) {
  const prose = redact(text).slice(0, 2000);
  if (apiKey) {
    try {
      const r = await fetchImpl('https://generativelanguage.googleapis.com/v1/interactions', { method: 'POST', signal: AbortSignal.timeout(25000),
        headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey }, body: JSON.stringify({ model, input: `${SCHEMA_HINT}\nVivienda: ${prose}`, store: false }) });
      if (r.ok) {
        const j = await r.json();
        const txt = String(j.output_text ?? j.text ?? '');
        const src = txt.match(/\{[\s\S]*\}/)?.[0];
        if (src) { const res = buildModel(JSON.parse(src)); if (res.ok) return { ...res, source: 'gemini-helium' }; }
      }
    } catch { /* fall through to deterministic */ }
  }
  return { ...buildModel(parseProse(prose)), source: 'deterministic' };
}

// Multimodal Sketch / Blueprint Image -> Editable BIM & AutoCAD DXF (Ingeduca + CROQIO workflow, $0 Gemini Helium Interactions v1)
export async function imageSketchToModel(imageBase64, mimeType = 'image/png', captionText = '', { apiKey, fetchImpl = fetch, model = 'gemini-helium' } = {}) {
  const safeCaption = redact(captionText || 'Croquis arquitectonico de vivienda').slice(0, 1200);
  const cleanB64 = String(imageBase64 || '').replace(/^data:[^;]+;base64,/, '').trim();
  if (apiKey && cleanB64) {
    try {
      const payload = {
        model,
        store: false,
        input: [
          {
            role: 'user',
            content: [
              { type: 'text', text: `${SCHEMA_HINT}\nAnaliza este croquis o imagen de plano y extrae todos los ambientes con sus medidas reales en metros. Nota adicional: ${safeCaption}` },
              { type: 'image', mime_type: mimeType, data: cleanB64 },
            ],
          },
        ],
      };
      const r = await fetchImpl('https://generativelanguage.googleapis.com/v1/interactions', {
        method: 'POST',
        signal: AbortSignal.timeout(25000),
        headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(payload),
      });
      if (r.ok) {
        const j = await r.json();
        const txt = String(j.output_text ?? j.text ?? '');
        const src = txt.match(/\{[\s\S]*\}/)?.[0];
        if (src) {
          const res = buildModel(JSON.parse(src));
          if (res.ok) return { ...res, source: 'gemini-helium-vision' };
        }
      }
    } catch { /* fall through to deterministic sketch parser */ }
  }
  return { ...buildModel(parseProse(safeCaption)), source: 'deterministic-sketch' };
}
