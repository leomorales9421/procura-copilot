# Procura Copilot — Análisis Técnico-Comercial de Cotizaciones (RFQ)

Aplicación web minimalista, robusta y auditable para asistir procesos de procura industrial. Combina **extracción asistida por IA (OpenRouter)** con un **motor de reglas 100% determinístico en TypeScript**, garantizando trazabilidad literal a la fuente (`source_ref`), deduplicación canónica, comparación técnica estricta según **ISO 8528** (sin asumir equivalencias de potencia) y generación de borradores de consulta **sin envío automático** (*human-in-the-loop*).

> **Sin credenciales ni datos reales:** el repositorio solo incluye el caso ficticio de evaluación y funciona **100% offline** desde el primer arranque sin configurar API keys.

---

## 1. Caso Ficticio Precargado y Resultados Esperados

- **Requerimiento:** Generador eléctrico industrial **≥ 1.200 kW COP** (*Continuous Power*, ISO 8528-1)
- **Tasa de cambio de referencia:** `1 EUR = 1,10 USD` (configurable desde la interfaz)

| Oferta | Datos fuente | Equiv. USD | Entrega | Garantía | Estado | Hallazgos |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **A** | `1.200 kW COP`, `USD 185.000` | **USD 185.000** | 21 días | 12 meses | `ELIGIBLE_COMPLETE` (**#1**) | Cumple mínimo, sin faltantes, mejor costo y plazo comparable. |
| **B** | `1.500 kVA PRP`, `USD 160.000` | USD 160.000 *(no rankeable)* | 14 días | No indicada | `NEEDS_CLARIFICATION` | **Bloqueada:** `kVA PRP ≠ kW COP` (prohibido asumir factor de potencia o equivalencia `PRP↔COP`) + garantía faltante. |
| **C** | `1.250 kW COP`, `EUR 170.000` | **USD 187.000** | 35 días | No indicada | `ELIGIBLE_WITH_GAPS` (**#2**) | Conversión exacta `170.000 × 1,10 = 187.000` (`+USD 2.000`, `+14d` vs A) + garantía faltante. |
| **A2** | Copia exacta de `A` | — | 21 días | 12 meses | `DUPLICATE_EXCLUDED` | Huella canónica SHA-256 idéntica a `A`; excluida del ranking y registrada en auditoría. |

---

## 2. Ejecución Rápida (2 pasos, sin credenciales)

Requisitos: **Node.js 20+** y `npm`.

```bash
npm install
npm run dev
```

Abre `http://localhost:3000`. Al no existir `.env.local`, el sistema ejecuta automáticamente el **extractor determinístico local** (cero llamadas externas, cero costo).

### Verificación técnica (Typecheck, Tests y Build)

```bash
npm run typecheck && npm test && npm run build
```

### Modo opcional con OpenRouter

Copia `.env.example` a `.env.local` (archivo ya ignorado en `.gitignore`) y agrega tu clave:

```bash
cp .env.example .env.local
```

```env
OPENROUTER_API_KEY=tu_clave_de_openrouter
OPENROUTER_PRIMARY_MODEL=openai/gpt-4o-mini
OPENROUTER_FALLBACK_MODEL=anthropic/claude-3.5-haiku
```

Reinicia `npm run dev`. La vista inicial (SSR) siempre carga en modo offline determinístico para no consumir tokens al abrir la página; al presionar **Re-analizar** o **Ejecutar análisis** (con *Forzar modo offline* desmarcado), `POST /api/analyze` usará OpenRouter.

---

## 3. Arquitectura Híbrida y Gobernanza de IA

**Principio rector:** *IA para lo difuso (lenguaje libre), código determinístico para lo exacto (matemática, ingeniería, duplicados y decisiones).*

```text
[Texto RFQ + Parámetros]
        │
        ▼
(1) Pre-procesador & Caché LRU (SHA-256)
    - Límites de payload (50 KB texto / 65 KB body / máx. 25 ofertas)
    - Numeración de líneas (L1..Ln) para trazabilidad
    - Caché en memoria por hash canónico (Cache Hit -> $0)
        │
        ▼
(2) Extracción Estructurada (OpenRouter + Zod + Reconciliación)
    - Cadena de 3 niveles: gpt-4o-mini → claude-3.5-haiku → Extractor local
    - Prompt extract-v1.3 aislado en <rfq_document> (anti prompt-injection y off-topic -> {"offers": []})
    - Validación estricta Zod + máximo 1 reintento de reparación (bounded repair)
    - Reconciliación determinística sobre la línea citada si el LLM omite
      un subcampo de potencia (ej. "kVA PRP") o precio/moneda (ej. "EUR 170.000")
        │
        ▼
(3) Grounding Verifier & Motor Determinístico (TypeScript puro · 0 tokens)
    - Verifica cada cita literal contra el documento real (startOffset/endOffset)
    - Si una cita no existe en fuente -> marca CITATION_UNVERIFIED
    - Deduplicación canónica SHA-256 (ignora etiquetas/IDs) + explicitDuplicateOf
    - Aritmética financiera exacta en centavos (sin drift IEEE-754)
    - Bloqueo ISO 8528: kVA PRP jamás se convierte a kW COP
    - Ranking exclusivo sobre ofertas comparables y bitácora Audit Log
        │
        ▼
(4) Reporte Ejecutivo y Borradores (Human-in-the-Loop)
    - Exportación reproducible en Markdown (.md) y Auditoría JSON (.json)
    - Borradores editables para B y C con envío deshabilitado por arquitectura
```

### Lección real aplicada (`extract-v1.0` → `extract-v1.3`)
Durante las pruebas en vivo con `openai/gpt-4o-mini` se detectaron y resolvieron dos fallos típicos de extracción con LLMs:
1. En `Oferta C` (`L15: Precio total: EUR 170.000`), el modelo citó `L15` pero omitió el monto cuando la divisa no era USD.
2. En `Oferta B` (`L8: Equipo: ... 1.500 kVA PRP`), el modelo concatenó unidad y régimen o dejó un subcampo de potencia incompleto.

La solución combinó **mejora del prompt** (`extract-v1.3` con ejemplos explícitos en `EUR`, `kVA PRP` y rechazo off-topic), **coerción numérica localizada** (`parseLocalizedNumber`) y **reconciliación determinística desde la línea citada** (`reconcilePartialFieldsFromSource`), manteniendo ambos casos cubiertos por tests de regresión en `pipeline.test.ts`.

---

## 4. Decisiones de Seguridad, Manejo de Errores y Costos

### Seguridad
- **Cero secretos ni datos reales en el repositorio:** `.gitignore` excluye `.env*` excepto `!.env.example`.
- **Aislamiento de credenciales:** `OPENROUTER_API_KEY` solo se lee en servidor (`src/app/api/analyze/route.ts`); nunca se expone al navegador ni en variables `NEXT_PUBLIC_*`. `GET /api/analyze` retorna únicamente un booleano (`openrouterConfigured`).
- **Defensa en 3 capas contra *Indirect Prompt Injection*:**
  1. Las cotizaciones de terceros se encapsulan en `<rfq_document>...</rfq_document>` como datos no confiables.
  2. La salida del LLM pasa por esquema Zod y *Grounding Verifier* (una cita inventada se marca `CITATION_UNVERIFIED`).
  3. El LLM no tiene autoridad ni herramientas para aprobar ofertas, modificar reglas ni enviar correos.
- **Pre-filtro determinístico anti off-topic:** antes de consultar caché o invocar OpenRouter, `isLikelyProcurementDocument` rechaza textos ajenos a procura (ej. preguntas generales o recetas) con `OFF_TOPIC_INPUT` (`422`) y **`0` tokens consumidos**.
- **Descarte de ofertas fantasma:** `hasSubstantiveOfferData` elimina cualquier objeto sin al menos un dato real (potencia, precio, plazo, garantía o duplicado explícito).
- **Protección del endpoint:** límite de `65 KB` en body (`413`), máximo `50 KB` de texto / `25` ofertas (`422`), rate-limit básico en memoria (`30 req/min/IP` → `429`) y respuestas de error sin stack traces.
- **Human-in-the-Loop estricto:** no existe SMTP ni webhook de envío (`status: 'DRAFT_ONLY'`, `sendingSupported: false`).

### Manejo de Errores y Resiliencia
- **Cadena de fallback de 3 niveles:** `openai/gpt-4o-mini` → `anthropic/claude-3.5-haiku` (proveedor independiente) → Extractor determinístico local. Cada salto queda registrado en telemetría (`fallbackTriggered`, `fallbackReason`) y en la Bitácora (`EXTRACTION_FALLBACK_ACTIVATED`).
- **Timeouts y reintentos acotados:** `AbortSignal.timeout(15_000)` por llamada; máximo `1` reintento de reparación si falla `JSON.parse`/Zod (sin loops infinitos ante errores HTTP/red).
- **Cero suposiciones silenciosas:** campos faltantes (`garantía`), unidades/regímenes distintos (`kVA PRP`) o divisas sin tasa configurada (ej. `GBP`) se propagan como hallazgos explícitos; nunca se inventan valores ni paridad `1:1`.

### Control de Costos (FinOps)
- **Costo real observado en pruebas:** `openai/gpt-4o-mini` consumió **~$0.0006 USD** por análisis completo de 4 ofertas (~1.600 análisis por **$1 USD**); textos off-topic se rechazan antes del LLM con costo **`$0`**.
- **Cómputo pesado a costo $0:** deduplicación, conversión financiera, validaciones ISO 8528, bitácora, borradores y reportes se ejecutan en TypeScript sin consumir tokens.
- **Caché LRU por SHA-256:** re-analizar el mismo texto y parámetros retorna `cacheHit: true` con costo **`$0`** sin llamar a OpenRouter.
- **SSR inicial sin gasto:** `page.tsx` renderiza el caso base usando modo offline determinístico; OpenRouter se invoca únicamente bajo acción explícita del usuario.

---

## 5. Pruebas Automatizadas (`Vitest`)

- [`src/lib/__tests__/rules-engine.test.ts`](src/lib/__tests__/rules-engine.test.ts): caso base `A/B/C/A2`, aritmética exacta en centavos (`170.000 × 1,10 = 187.000`), deduplicación canónica y explícita (`explicitDuplicateOf`), potencia bajo mínimo (`DISQUALIFIED`), divisa sin tasa (`GBP` → `CURRENCY_RATE_MISSING`), citas verificadas con offsets exactos y citas alucinadas (`CITATION_UNVERIFIED`).
- [`src/lib/__tests__/pipeline.test.ts`](src/lib/__tests__/pipeline.test.ts): integración offline (formato multi-bloque y compacto), modo OpenRouter simulado, fallback Nivel 1 → Nivel 2, fallback Nivel 1 → 2 → 3, reparación acotada de JSON, caché SHA-256, resistencia a *indirect prompt injection* y tests de regresión para `EUR 170.000` (Oferta C) y `kVA PRP` (Oferta B).

---

## 6. Estructura del Proyecto

```text
procura-copilot/
├── README.md
├── DEMO-SCRIPT.md
├── .env.example
├── context.md                      # PRD en 4 etapas y criterios de gobernanza IA
└── src/
    ├── app/
    │   ├── layout.tsx
    │   ├── globals.css
    │   ├── page.tsx                # SSR inicial offline + config segura
    │   └── api/analyze/route.ts    # GET estado / POST análisis con rate-limit
    ├── components/
    │   ├── HeaderBar.tsx
    │   ├── InputDrawer.tsx
    │   ├── KpiSummary.tsx
    │   ├── ComparisonTable.tsx
    │   ├── SourceInspector.tsx
    │   ├── AuditLogTab.tsx
    │   ├── DraftsTab.tsx
    │   ├── ReportTab.tsx
    │   └── ProcurementWorkspace.tsx
    └── lib/
        ├── schemas.ts              # Contratos Zod / TypeScript
        ├── sample-case.ts          # Caso ficticio A, B, C, A2
        ├── grounding.ts            # Numerador de líneas y Grounding Verifier
        ├── rules-engine.ts         # Motor determinístico ISO 8528
        ├── report.ts               # Reporte Markdown y borradores sin envío
        ├── cache.ts                # Caché LRU SHA-256
        ├── extractor-local.ts      # Fallback Nivel 3 offline
        ├── extractor-ai.ts         # Cliente OpenRouter + doble fallback + extract-v1.3
        ├── pipeline.ts             # Orquestador unificado
        ├── ui-format.ts            # Helpers puros de cliente
        └── __tests__/
            ├── rules-engine.test.ts
            └── pipeline.test.ts
```
