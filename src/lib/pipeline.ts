import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { analysisCache, AnalysisCache, computeAnalysisCacheKey } from './cache';
import {
  DEFAULT_FALLBACK_MODEL,
  DEFAULT_PRIMARY_MODEL,
  extractOffersWithResilience,
  PROMPT_VERSION,
} from './extractor-ai';
import { buildSupplierDrafts, generateMarkdownReport } from './report';
import { evaluateOffers } from './rules-engine';
import { DEFAULT_REQUIREMENT } from './sample-case';
import {
  AnalysisResultSchema,
  RfqRequirementSchema,
  type AnalysisResult,
  type AuditLogEntry,
  type ExtractedOffer,
  type RfqRequirement,
} from './schemas';

const PROCUREMENT_SIGNAL_REGEX =
  /\b(kw|kva|mw|mva|cop|prp|esp|generador|planta\s+el[ée]ctrica|grupo\s+electr[óo]geno|usd|eur|gbp|cad|chf|brl|clp|mxn|ars|ves|precio|costo|monto|cotizaci[óo]n|presupuesto|oferta|proveedor|rfq|plazo|entrega|garant[íi]a|copia\s+exacta)\b|\$\s*\d/i;

export function isLikelyProcurementDocument(rawDocument: string): boolean {
  return PROCUREMENT_SIGNAL_REGEX.test(rawDocument);
}

function hasSubstantiveOfferData(offer: ExtractedOffer): boolean {
  return (
    offer.powerValue.value !== null ||
    offer.priceAmount.value !== null ||
    offer.deliveryDays.value !== null ||
    offer.warrantyMonths.value !== null ||
    Boolean(offer.explicitDuplicateOf)
  );
}

export const AnalyzeInputSchema = z.object({
  rawDocument: z
    .string()
    .trim()
    .min(10, 'El documento de cotizaciones es demasiado corto.')
    .max(50_000, 'El documento excede el límite de 50 KB.'),
  requirement: RfqRequirementSchema.optional(),
  forceOffline: z.boolean().optional().default(false),
  bypassCache: z.boolean().optional().default(false),
});
export type AnalyzeInput = z.infer<typeof AnalyzeInputSchema>;

export class PipelineError extends Error {
  constructor(
    public readonly code:
      | 'INVALID_INPUT'
      | 'OFF_TOPIC_INPUT'
      | 'NO_OFFERS_EXTRACTED'
      | 'TOO_MANY_OFFERS',
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = 'PipelineError';
  }
}

export interface PipelineRuntimeOptions {
  apiKey?: string;
  primaryModel?: string;
  fallbackModel?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  cache?: AnalysisCache;
}

export async function runProcurementPipeline(
  rawInput: unknown,
  runtimeOptions: PipelineRuntimeOptions = {}
): Promise<AnalysisResult> {
  const startedAt = Date.now();
  const parsedInput = AnalyzeInputSchema.parse(rawInput);

  if (!isLikelyProcurementDocument(parsedInput.rawDocument)) {
    throw new PipelineError(
      'OFF_TOPIC_INPUT',
      422,
      'El texto ingresado no parece contener cotizaciones técnicas ni datos de procura válidos. No se consumieron tokens de IA.'
    );
  }

  const requirement: RfqRequirement = {
    ...DEFAULT_REQUIREMENT,
    ...(parsedInput.requirement ?? {}),
    exchangeRatesToUsd:
      parsedInput.requirement?.exchangeRatesToUsd ?? DEFAULT_REQUIREMENT.exchangeRatesToUsd,
  };

  const apiKey = runtimeOptions.apiKey?.trim();
  const primaryModel = runtimeOptions.primaryModel?.trim() || DEFAULT_PRIMARY_MODEL;
  const fallbackModel = runtimeOptions.fallbackModel?.trim() || DEFAULT_FALLBACK_MODEL;
  const cache = runtimeOptions.cache ?? analysisCache;

  const modeKey =
    parsedInput.forceOffline || !apiKey ? 'offline' : `openrouter:${primaryModel}:${fallbackModel}`;
  const cacheKey = computeAnalysisCacheKey(parsedInput.rawDocument, requirement, modeKey);

  if (!parsedInput.bypassCache) {
    const cached = cache.get(cacheKey);
    if (cached) {
      return {
        ...cached,
        telemetry: {
          ...cached.telemetry,
          executionId: randomUUID(),
          timestamp: new Date().toISOString(),
          cacheHit: true,
          latencyMs: Date.now() - startedAt,
          promptTokens: 0,
          completionTokens: 0,
          estimatedCostUsd: 0,
        },
      };
    }
  }

  const extraction = await extractOffersWithResilience(parsedInput.rawDocument, {
    apiKey,
    primaryModel,
    fallbackModel,
    timeoutMs: runtimeOptions.timeoutMs,
    forceOffline: parsedInput.forceOffline,
    fetchImpl: runtimeOptions.fetchImpl,
  });

  const substantiveOffers = extraction.offers.filter(hasSubstantiveOfferData);

  if (substantiveOffers.length === 0) {
    throw new PipelineError(
      'NO_OFFERS_EXTRACTED',
      422,
      'No se pudieron detectar cotizaciones válidas con datos técnicos o comerciales en el documento enviado.'
    );
  }

  if (substantiveOffers.length > 25) {
    throw new PipelineError(
      'TOO_MANY_OFFERS',
      422,
      'El documento supera el límite máximo de 25 ofertas por análisis.'
    );
  }

  const evaluation = evaluateOffers(substantiveOffers, requirement, parsedInput.rawDocument);
  const nowIso = new Date().toISOString();

  const extractionEvents: AuditLogEntry[] = [
    {
      id: 'audit-000',
      timestamp: nowIso,
      ruleId: 'EXTRACTION_COMPLETED',
      severity: 'info',
      offerId: 'SYSTEM',
      message: `Se extrajeron ${substantiveOffers.length} ofertas mediante ${extraction.modelUsed} (${extraction.mode}).`,
      evidence: `promptVersion=${PROMPT_VERSION}`,
    },
  ];

  if (extraction.fallbackTriggered) {
    extractionEvents.push({
      id: 'audit-000',
      timestamp: nowIso,
      ruleId: 'EXTRACTION_FALLBACK_ACTIVATED',
      severity: 'warning',
      offerId: 'SYSTEM',
      message: extraction.fallbackReason || 'Se activó un nivel de fallback en la extracción.',
      evidence: `modelUsed=${extraction.modelUsed}`,
    });
  }

  const auditLog: AuditLogEntry[] = [...extractionEvents, ...evaluation.auditLog].map(
    (entry, index) => ({
      ...entry,
      id: `audit-${String(index + 1).padStart(3, '0')}`,
    })
  );

  const drafts = buildSupplierDrafts(evaluation.evaluatedOffers, requirement);

  const telemetry = {
    executionId: randomUUID(),
    timestamp: nowIso,
    promptVersion: PROMPT_VERSION,
    mode: extraction.mode,
    modelUsed: extraction.modelUsed,
    fallbackTriggered: extraction.fallbackTriggered,
    ...(extraction.fallbackReason ? { fallbackReason: extraction.fallbackReason } : {}),
    cacheHit: false,
    latencyMs: Date.now() - startedAt,
    promptTokens: extraction.promptTokens,
    completionTokens: extraction.completionTokens,
    estimatedCostUsd: extraction.estimatedCostUsd,
  };

  const baseResult: Omit<AnalysisResult, 'markdownReport'> = {
    requirement,
    rawDocument: parsedInput.rawDocument,
    evaluatedOffers: evaluation.evaluatedOffers,
    auditLog,
    drafts,
    summary: evaluation.summary,
    telemetry,
  };

  const fullResult = AnalysisResultSchema.parse({
    ...baseResult,
    markdownReport: generateMarkdownReport(baseResult),
  });

  cache.set(cacheKey, fullResult);
  return fullResult;
}
