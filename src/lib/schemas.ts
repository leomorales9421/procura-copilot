import { z } from 'zod';

export const OfferStatusSchema = z.enum([
  'ELIGIBLE_COMPLETE',
  'ELIGIBLE_WITH_GAPS',
  'NEEDS_CLARIFICATION',
  'DISQUALIFIED',
  'DUPLICATE_EXCLUDED',
]);
export type OfferStatus = z.infer<typeof OfferStatusSchema>;

export const AuditRuleIdSchema = z.enum([
  'EXTRACTION_COMPLETED',
  'EXTRACTION_FALLBACK_ACTIVATED',
  'CITATION_UNVERIFIED',
  'DUPLICATE_DETECTED',
  'POWER_EQUIVALENCE_BLOCKED',
  'POWER_BELOW_MINIMUM',
  'CURRENCY_CONVERTED',
  'CURRENCY_RATE_MISSING',
  'MISSING_FIELD',
  'OFFER_CLASSIFIED',
  'RANKING_COMPUTED',
]);
export type AuditRuleId = z.infer<typeof AuditRuleIdSchema>;

export const AuditSeveritySchema = z.enum(['info', 'warning', 'blocked']);
export type AuditSeverity = z.infer<typeof AuditSeveritySchema>;

export const SourceCitationSchema = z.object({
  lineNumber: z.number().int().min(1),
  rawText: z.string().min(1),
  verified: z.boolean(),
  startOffset: z.number().int().nonnegative().optional(),
  endOffset: z.number().int().nonnegative().optional(),
});
export type SourceCitation = z.infer<typeof SourceCitationSchema>;

export function sourcedFieldSchema<T extends z.ZodTypeAny>(valueSchema: T) {
  return z.object({
    value: valueSchema.nullable(),
    citation: SourceCitationSchema.nullable(),
  });
}

export interface SourcedField<T> {
  value: T | null;
  citation: SourceCitation | null;
}

export const RfqRequirementSchema = z.object({
  equipmentName: z.string().min(1).default('Generador eléctrico industrial'),
  minPowerKwCop: z.number().positive().default(1200),
  baseCurrency: z.literal('USD').default('USD'),
  exchangeRatesToUsd: z
    .record(z.string().min(1), z.number().positive())
    .default({ USD: 1, EUR: 1.1 }),
  requireWarranty: z.boolean().default(true),
});
export type RfqRequirement = z.infer<typeof RfqRequirementSchema>;

export const ExtractedOfferSchema = z.object({
  id: z.string().min(1),
  supplierLabel: z.string().min(1),
  sourceBlockRef: z.string().min(1),
  powerValue: sourcedFieldSchema(z.number().positive()),
  powerUnit: sourcedFieldSchema(z.string().min(1)),
  powerRating: sourcedFieldSchema(z.string().min(1)),
  priceAmount: sourcedFieldSchema(z.number().nonnegative()),
  currency: sourcedFieldSchema(z.string().min(1)),
  deliveryDays: sourcedFieldSchema(z.number().int().nonnegative()),
  warrantyMonths: sourcedFieldSchema(z.number().int().nonnegative()),
  rawBlockText: z.string(),
  explicitDuplicateOf: z.string().min(1).nullable().optional(),
});
export type ExtractedOffer = z.infer<typeof ExtractedOfferSchema>;

export const EvaluatedOfferSchema = z.object({
  offer: ExtractedOfferSchema,
  canonicalSpecHash: z.string().min(1),
  status: OfferStatusSchema,
  rank: z.number().int().positive().nullable(),
  isComparable: z.boolean(),
  duplicateOfOfferId: z.string().nullable(),
  priceNormalizedUsdCents: z.number().int().nullable(),
  priceNormalizedUsd: z.number().nullable(),
  fxRateApplied: z.number().positive().nullable(),
  fxFormula: z.string().nullable(),
  missingFields: z.array(z.string()),
  blockingReasons: z.array(z.string()),
  warnings: z.array(z.string()),
  deltaVsLeaderUsd: z.number().nullable(),
  deltaVsLeaderDays: z.number().int().nullable(),
});
export type EvaluatedOffer = z.infer<typeof EvaluatedOfferSchema>;

export const AuditLogEntrySchema = z.object({
  id: z.string().min(1),
  timestamp: z.string().min(1),
  ruleId: AuditRuleIdSchema,
  severity: AuditSeveritySchema,
  offerId: z.string().min(1),
  message: z.string().min(1),
  evidence: z.string().optional(),
});
export type AuditLogEntry = z.infer<typeof AuditLogEntrySchema>;

export const SupplierDraftSchema = z.object({
  offerId: z.string().min(1),
  supplierLabel: z.string().min(1),
  subject: z.string().min(1),
  body: z.string().min(1),
  requiredClarifications: z.array(z.string()),
  status: z.literal('DRAFT_ONLY'),
  sendingSupported: z.literal(false),
});
export type SupplierDraft = z.infer<typeof SupplierDraftSchema>;

export const ExecutionTelemetrySchema = z.object({
  executionId: z.string().min(1),
  timestamp: z.string().min(1),
  promptVersion: z.string().min(1),
  mode: z.enum(['openrouter', 'offline_deterministic']),
  modelUsed: z.string().min(1),
  fallbackTriggered: z.boolean(),
  fallbackReason: z.string().optional(),
  cacheHit: z.boolean(),
  latencyMs: z.number().nonnegative(),
  promptTokens: z.number().int().nonnegative(),
  completionTokens: z.number().int().nonnegative(),
  estimatedCostUsd: z.number().nonnegative(),
});
export type ExecutionTelemetry = z.infer<typeof ExecutionTelemetrySchema>;

export const AnalysisSummarySchema = z.object({
  totalReceived: z.number().int().nonnegative(),
  comparableCount: z.number().int().nonnegative(),
  eligibleCompleteCount: z.number().int().nonnegative(),
  eligibleWithGapsCount: z.number().int().nonnegative(),
  needsClarificationCount: z.number().int().nonnegative(),
  disqualifiedCount: z.number().int().nonnegative(),
  duplicateCount: z.number().int().nonnegative(),
  leaderOfferId: z.string().nullable(),
  recommendation: z.string().min(1),
});
export type AnalysisSummary = z.infer<typeof AnalysisSummarySchema>;

export const AnalysisResultSchema = z.object({
  requirement: RfqRequirementSchema,
  rawDocument: z.string(),
  evaluatedOffers: z.array(EvaluatedOfferSchema),
  auditLog: z.array(AuditLogEntrySchema),
  drafts: z.array(SupplierDraftSchema),
  summary: AnalysisSummarySchema,
  markdownReport: z.string(),
  telemetry: ExecutionTelemetrySchema,
});
export type AnalysisResult = z.infer<typeof AnalysisResultSchema>;
