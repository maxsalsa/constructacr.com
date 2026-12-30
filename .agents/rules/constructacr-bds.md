---
description: Reglas de ingeniería BDS <devs> para CONSTRUCTA CR (CFIA / APC / BIM Costa Rica, Gemini Helium v1/interactions, OWASP e is-agentic)
---

# Reglas CONSTRUCTA CR × BDS `<devs>`

## 1. Integridad de Componentes Existentes
- `src/components/Login.jsx` es un contrato crítico de producción (OAuth Google + Supabase hacia `https://www.constructacr.com`). No alterar su firma, imports ni flujo de redirección.

## 2. Enrutador IA (`src/ai/geminiHeliumRouter.mjs`)
- Toda inferencia de texto o asistencia técnica CFIA/APC/BIM debe pasar por la **Gemini Interactions API (`v1`)** en `https://generativelanguage.googleapis.com/v1/interactions`.
- Usar siempre `gemini-helium` por defecto (`store: false`, sin `tools`, sin `temperature`/`top_p`/`top_k` obsoletos, y con `AbortSignal` de `25000` ms).
- Cualquier referencia heredada a `gemini-2.5-flash`, `gemini-2.5-*`, `gemini-2.0-*` o `gemini-1.5-*` debe normalizarse automáticamente a `gemini-helium`.

## 3. Web Agent-Ready (`is-agentic`) & Seguridad OWASP (`src/edge/agenticHeaders.mjs`)
- Responder con `Content-Type: text/markdown; charset=utf-8` y `Vary: Accept` cuando un agente solicite `Accept: text/markdown` o consulte `/llms.txt`.
- Mantener cabeceras OWASP seguras y no disruptivas:
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `X-Frame-Options: SAMEORIGIN`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
  - `Vary: Accept`
- No introducir políticas `Content-Security-Policy` restrictivas que bloqueen Supabase Auth, Google OAuth, fuentes o recursos legítimos del cliente.

## 4. Verificación Determinista
- Ejecutar `node --test` antes de abrir o fusionar cualquier Pull Request.
