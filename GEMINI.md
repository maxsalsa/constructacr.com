# GEMINI.md — CONSTRUCTA CR × BDS `<devs>` (Google Antigravity & Gemini Helium $0 Edition)

> **Plataforma en Producción:** `https://constructacr.com` (`https://www.constructacr.com`)
> **Arquitectura:** Costo **$0.00/mes** · Calidad Total Internacional · Cero Regresiones · CFIA / APC / BIM Costa Rica

## Reglas Inquebrantables en Google Antigravity

1. **Preservación Absoluta de Autenticación e Identidad de Marca:**
   - **NUNCA modificar ni eliminar** `src/components/Login.jsx` (flujo OAuth con Google sobre Supabase redirigiendo a `https://www.constructacr.com`) salvo instrucción explícita del propietario.
   - Mantener intacta la identidad técnica de **CONSTRUCTA CR** orientada a ingeniería civil, arquitectura, presupuestos, trámites CFIA / APC y coordinación BIM en Costa Rica.

2. **Estándar Gemini Interactions API (`v1`) — `gemini-helium`:**
   - Endpoint oficial: `POST https://generativelanguage.googleapis.com/v1/interactions` con cabecera `Api-Revision: 2026-05-20`.
   - Modelo predeterminado: `gemini-helium` (rápido, eficiente en tokens, contexto unificado de 1M tokens).
   - **Prohibido** usar modelos deprecados o retirados (`gemini-2.5-*`, `gemini-2.0-*`, `gemini-1.5-*`, `gemini-4-argon`, `gemini-3-pro-preview`) o SDKs legados (`@google/generative-ai`, `google-generativeai`).
   - Usar `src/ai/geminiHeliumRouter.mjs` (`normalizeGeminiModel`, `createGeminiHeliumInteraction`), el cual:
     - Migra automáticamente `gemini-2.5-flash` y cualquier identificador `gemini-2.5-*` / `gemini-2.0-*` / `gemini-1.5-*` a `gemini-helium`.
     - Fuerza `store: false` y **cero herramientas adjuntas** (`tools` omitido) por defecto para blindaje contra prompt-injection y cumplimiento de privacidad (Ley N.° 8968 PRODHAB Costa Rica).
     - Impone un timeout determinista de **25 segundos (`25_000` ms)** vía `AbortSignal` para evitar bloqueos serverless de 300s.

3. **Agent Readiness (`is-agentic`), Negociación Markdown y Seguridad OWASP:**
   - `src/edge/agenticHeaders.mjs` gestiona negociación `Accept: text/markdown` con `Vary: Accept`, entrega `/llms.txt` para agentes de IA y aplica cabeceras de seguridad OWASP no disruptivas (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`).
   - `public/llms.txt` y `public/robots.txt` exponen metadatos limpios de CONSTRUCTA CR (CFIA, APC, BIM, presupuestos y dirección técnica en Costa Rica) para buscadores y agentes autónomos.

4. **Tema Oficial Google Antigravity (`/theme`):**
   - Preset nativo disponible en `.agents/themes/constructacr-blueprint.json` (importable en Antigravity CLI con `/theme import .agents/themes/constructacr-blueprint.json`).

5. **Puerta Obligatoria de Calidad (QA / TDD $0):**
   ```bash
   node --test
   ```
