# Guion de Demo Breve (2–3 minutos) — `procura-copilot`

Objetivo: mostrar de forma clara, natural y técnica que el sistema resuelve el caso `A/B/C/A2` con rigor de ingeniería (ISO 8528), gobernanza de IA real y resiliencia sin credenciales.

---

## Preparación previa (30 s antes de grabar)
- Tener corriendo `npm run dev` en `http://localhost:3000`.
- Abrir la vista principal con zoom al `100%` y la ventana limpia.
- Tener una terminal lista (opcional) para mostrar `npm test` al final.

---

## Bloque 1 — Apertura y Caso Base (0:00 – 0:35)
- **Qué mostrar:** Header + 4 KPIs + recomendación ejecutiva + clic en **Re-analizar** (con OpenRouter activo).
- **Qué decir (natural):**
  > "Armé **Procura Copilot** con arquitectura híbrida: OpenRouter (`gpt-4o-mini`) solo se encarga de extraer datos del texto libre, y toda la lógica crítica —duplicados, conversión de moneda, reglas de potencia y ranking— corre en un motor determinístico en TypeScript. Acá arriba ven el caso del generador de 1.200 kW COP con `1 EUR = 1,10 USD`: 4 ofertas recibidas, 2 comparables, 1 bloqueada y 1 duplicado excluido, por apenas `$0.0006`."

## Bloque 2 — Rigor Técnico y Trazabilidad `source_ref` (0:35 – 1:15)
- **Qué mostrar:**
  1. Clic en la celda **`1.500 kVA PRP`** de **Proveedor B** → el **Inspector de Fuente** resalta `L8` y muestra `Verificado en fuente`.
  2. Clic en **`EUR 170.000`** de **Proveedor C** → resalta `L15` y muestra la conversión exacta `USD 187.000` (`+USD 2.000 vs líder`).
  3. Señalar **A2** atenuada como **Duplicado de A** (mismo hash SHA-256 `#d3f66a34`).
- **Qué decir:**
  > "Cada dato en la tabla tiene trazabilidad verificada contra la línea literal del documento original; si el LLM alucinara una cita, el verificador la marca como no verificada. En la Oferta B se bloquea la comparación porque está en `1.500 kVA PRP` y no asumimos factor de potencia ni equivalencia a `kW COP`. En la Oferta C se convierte exacto en centavos (`170.000 × 1,10 = 187.000 USD`), queda segunda y alerta que falta la garantía. Y `A2` se excluye por huella SHA-256 idéntica a `A`."

## Bloque 3 — Bitácora, Borradores y Reporte (1:15 – 2:00)
- **Qué mostrar:**
  1. Pestaña **Bitácora de Decisiones** → filtrar por **Bloqueos**.
  2. Pestaña **Borradores de Consulta** → mostrar las tarjetas de **Proveedor B** y **Proveedor C** con el badge `BORRADOR · ENVÍO DESHABILITADO` y el botón **Copiar correo**.
  3. Pestaña **Reporte Ejecutivo** → mostrar telemetría AI Ops (`promptVersion: extract-v1.2`, tokens, costo) y los botones **Descargar `.md`** y **Auditoría `.json`**.
- **Qué decir:**
  > "Cada regla queda registrada en la bitácora de decisiones. Para B y C se generan borradores específicos —pidiendo potencia certificada en `kW COP` y garantía—, pero el envío real está bloqueado por arquitectura para mantener *human-in-the-loop*. También se puede exportar el reporte en Markdown y toda la auditoría en JSON."

## Bloque 4 — Caché, Fallback Offline y Tests (2:00 – 2:35)
- **Qué mostrar:**
  1. Clic en **Re-analizar** sin cambiar nada → aparece el badge **`Cache Hit · $0`**.
  2. Abrir **Editar entrada** → mostrar el selector de presets (*Caso estructurado* / *Formato compacto*), el checkbox **Forzar modo offline determinístico** y el resumen del fallback de 3 niveles (`gpt-4o-mini` → `claude-3.5-haiku` → extractor local).
  3. *(Opcional)* Mostrar en terminal `npm test` pasando en verde.
- **Qué decir:**
  > "Si se vuelve a analizar el mismo texto, el caché SHA-256 responde al instante con costo `$0`. Y si no hay API key o falla OpenRouter, el pipeline cae automáticamente al extractor determinístico local, así que cualquier evaluador puede correrlo con `npm install && npm run dev` sin credenciales. Con eso cierro, ¡gracias!"
