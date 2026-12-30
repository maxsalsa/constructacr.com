/**
 * CONSTRUCTA CR × BDS <devs> — Edge Agentic Content Negotiation & OWASP Headers
 *
 * Implements `is-agentic` readiness and non-breaking OWASP security headers:
 * - `Accept: text/markdown` content negotiation returning clean Markdown
 * - `Vary: Accept` cache-key isolation for CDN / Edge caches
 * - Direct `/llms.txt` and `/.well-known/llms.txt` resolution for CONSTRUCTA CR
 *   (CFIA / APC / BIM Costa Rica)
 * - Non-breaking OWASP headers (`X-Content-Type-Options: nosniff`,
 *   `Referrer-Policy: strict-origin-when-cross-origin`,
 *   `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy`)
 */

export const CONSTRUCTA_LLMS_TXT = `# CONSTRUCTA CR

> Plataforma costarricense de ingeniería civil, arquitectura, presupuestos de obra, tramitología CFIA / APC y coordinación BIM desarrollada por BDS \`<devs>\` (\`https://constructacr.com\`).

CONSTRUCTA CR centraliza flujos técnicos y administrativos para profesionales, empresas constructoras y desarrolladores inmobiliarios en Costa Rica: estructuración de presupuestos por partidas constructivas, cumplimiento normativo ante el Colegio Federado de Ingenieros y de Arquitectos de Costa Rica (CFIA), gestión documental para Administrador de Proyectos de Construcción (APC), coordinación metodológica BIM (Building Information Modeling) y control técnico de obra.

## Capacidades Principales

- **Ingeniería Civil y Arquitectura (Costa Rica):** Gestión integral de proyectos constructivos residenciales, comerciales e institucionales conforme al Código Sísmico de Costa Rica (CSCR) y normativa nacional vigente.
- **Tramitología CFIA y Plataforma APC:** Preparación, validación documental y seguimiento de planos, contratos profesionales, bitácora digital y requisitos de visado ante CFIA / APC, municipalidades, INVU, AyA y SETENA.
- **Coordinación BIM (ISO 19650):** Modelado paramétrico, detección temprana de interferencias (clash detection), cuantificación vinculada a modelo 3D/4D/5D y entregables técnicos auditables.
- **Presupuestos y Control Financiero de Obra:** Desglose estructurado de costos directos, indirectos, cargas sociales, honorarios CFIA, cronogramas de desembolso y control de avance físico-financiero.
- **Acceso Seguro:** Autenticación empresarial mediante Google OAuth y Supabase (\`https://www.constructacr.com\`).

## Enlaces Oficiales

- [Sitio Principal — CONSTRUCTA CR](https://constructacr.com): Portal principal y acceso a la plataforma.
- [Acceso Web — www.constructacr.com](https://www.constructacr.com): Inicio de sesión seguro para ingenieros, arquitectos y clientes.
- [Índice para Agentes IA (/llms.txt)](https://constructacr.com/llms.txt): Resumen estructurado en Markdown para agentes autónomos (\`Accept: text/markdown\`).
- [Política de Rastreo (/robots.txt)](https://constructacr.com/robots.txt): Reglas públicas de indexación para buscadores y agentes de IA.

## Estándares Técnicos y Privacidad

- **Jurisdicción y Normativa:** República de Costa Rica · Prácticas alineadas con CFIA / APC y protección de datos personales conforme a la Ley N.° 8968 (PRODHAB).
- **Interoperabilidad con Agentes (\`is-agentic\`):** Soporte de negociación de contenido \`Accept: text/markdown\`, cabecera \`Vary: Accept\` y cabeceras de seguridad OWASP.
`;

export const OWASP_SECURITY_HEADERS = Object.freeze({
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'X-Permitted-Cross-Domain-Policies': 'none',
  Vary: 'Accept',
});

/**
 * Merges `Vary` tokens without duplicating values (case-insensitive).
 *
 * @param {string | null | undefined} existingVary
 * @param {string} requiredToken
 * @returns {string}
 */
export function mergeVaryHeader(existingVary, requiredToken = 'Accept') {
  if (!existingVary || !String(existingVary).trim()) {
    return requiredToken;
  }
  const raw = String(existingVary).trim();
  if (raw === '*') {
    return '*';
  }
  const parts = raw
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  const hasToken = parts.some((p) => p.toLowerCase() === requiredToken.toLowerCase());
  if (!hasToken) {
    parts.push(requiredToken);
  }
  return parts.join(', ');
}

/**
 * Detects whether an incoming `Accept` header prefers `text/markdown` over
 * `text/html` (standard RFC 9110 media-type quality negotiation for AI agents).
 *
 * @param {string | Headers | { accept?: string } | null | undefined} input
 * @returns {boolean}
 */
export function prefersMarkdown(input) {
  let accept = '';
  if (typeof input === 'string') {
    accept = input;
  } else if (input && typeof input.get === 'function') {
    accept = input.get('accept') || '';
  } else if (input && typeof input === 'object') {
    accept = input.accept || input.Accept || '';
  }

  if (!accept) {
    return false;
  }

  let mdQuality = -1;
  let htmlQuality = -1;

  for (const rawRange of accept.split(',')) {
    const [mediaTypePart, ...params] = rawRange.trim().split(';');
    const mediaType = mediaTypePart.trim().toLowerCase();
    let q = 1.0;

    for (const param of params) {
      const [k, v] = param.trim().split('=');
      if (k && k.trim().toLowerCase() === 'q' && v !== undefined) {
        const parsed = Number.parseFloat(v.trim());
        if (Number.isFinite(parsed)) {
          q = parsed;
        }
      }
    }

    if (q <= 0) {
      continue;
    }

    if (mediaType === 'text/markdown' || mediaType === 'text/x-markdown') {
      mdQuality = Math.max(mdQuality, q);
    } else if (mediaType === 'text/html' || mediaType === 'application/xhtml+xml') {
      htmlQuality = Math.max(htmlQuality, q);
    }
  }

  return mdQuality > 0 && mdQuality >= htmlQuality;
}

/**
 * Builds the standard non-breaking OWASP + `is-agentic` header map.
 *
 * @param {Record<string, string> | Headers} [existingHeaders]
 * @returns {Record<string, string>}
 */
export function buildAgenticSecurityHeaders(existingHeaders = {}) {
  const result = {};

  if (existingHeaders && typeof existingHeaders.forEach === 'function') {
    existingHeaders.forEach((value, key) => {
      result[key] = value;
    });
  } else if (existingHeaders && typeof existingHeaders === 'object') {
    for (const [key, value] of Object.entries(existingHeaders)) {
      if (value !== undefined && value !== null) {
        result[key] = String(value);
      }
    }
  }

  const existingVaryKey = Object.keys(result).find((k) => k.toLowerCase() === 'vary');
  const mergedVary = mergeVaryHeader(existingVaryKey ? result[existingVaryKey] : '', 'Accept');
  if (existingVaryKey && existingVaryKey !== 'Vary') {
    delete result[existingVaryKey];
  }

  for (const [headerName, headerValue] of Object.entries(OWASP_SECURITY_HEADERS)) {
    if (headerName === 'Vary') {
      continue;
    }
    const alreadySet = Object.keys(result).some(
      (k) => k.toLowerCase() === headerName.toLowerCase(),
    );
    if (!alreadySet) {
      result[headerName] = headerValue;
    }
  }

  result.Vary = mergedVary;
  result.Link = result.Link
    ? result.Link
    : '</llms.txt>; rel="describedby"; type="text/markdown"';

  return result;
}

/**
 * Edge / Fetch API handler helper that negotiates `/llms.txt` and
 * `Accept: text/markdown` requests, or decorates downstream responses with
 * `Vary: Accept` and OWASP security headers.
 *
 * @param {Request} request
 * @param {() => Promise<Response> | Response} [next]
 * @param {{ markdownBody?: string }} [options]
 * @returns {Promise<Response>}
 */
export async function handleAgenticRequest(request, next, options = {}) {
  const url = new URL(request.url, 'https://constructacr.com');
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  const markdownBody = options.markdownBody || CONSTRUCTA_LLMS_TXT;
  const method = (request.method || 'GET').toUpperCase();

  const isLlmsTxtRoute =
    pathname === '/llms.txt' || pathname === '/.well-known/llms.txt';
  const wantsMarkdown = prefersMarkdown(request.headers);

  if ((method === 'GET' || method === 'HEAD') && (isLlmsTxtRoute || (pathname === '/' && wantsMarkdown))) {
    const headers = buildAgenticSecurityHeaders({
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=300, must-revalidate',
    });

    return new Response(method === 'HEAD' ? null : markdownBody, {
      status: 200,
      headers,
    });
  }

  if (typeof next === 'function') {
    const upstream = await next();
    const mergedHeaders = buildAgenticSecurityHeaders(upstream.headers);
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: mergedHeaders,
    });
  }

  return new Response(null, {
    status: 204,
    headers: buildAgenticSecurityHeaders(),
  });
}
