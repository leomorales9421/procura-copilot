import { createHash } from 'node:crypto';
import { verifyOfferCitations } from './grounding';
import type {
  AnalysisSummary,
  AuditLogEntry,
  AuditRuleId,
  AuditSeverity,
  EvaluatedOffer,
  ExtractedOffer,
  OfferStatus,
  RfqRequirement,
} from './schemas';

const FIELD_LABELS_ES: Record<string, string> = {
  powerValue: 'potencia',
  powerUnit: 'unidad de potencia',
  powerRating: 'régimen de potencia',
  priceAmount: 'precio',
  currency: 'moneda',
  deliveryDays: 'plazo de entrega',
  warrantyMonths: 'garantía',
};

function normalizeToken(value: string | null): string | null {
  if (value === null) return null;
  return value.trim().replace(/\s+/g, ' ').toUpperCase();
}

export function formatUsd(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  const hasDecimals = rounded % 1 !== 0;
  return `USD ${rounded.toLocaleString('es-VE', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function computeCanonicalSpecHash(offer: ExtractedOffer): string {
  const priceAmountCents =
    offer.priceAmount.value !== null ? Math.round(offer.priceAmount.value * 100) : null;

  const canonical = {
    powerValue: offer.powerValue.value,
    powerUnit: normalizeToken(offer.powerUnit.value),
    powerRating: normalizeToken(offer.powerRating.value),
    priceAmountCents,
    currency: normalizeToken(offer.currency.value),
    deliveryDays: offer.deliveryDays.value,
    warrantyMonths: offer.warrantyMonths.value,
  };

  return createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
}

export type CurrencyConversionResult =
  | {
      ok: true;
      usdCents: number;
      usdAmount: number;
      fxRateApplied: number;
      fxFormula: string;
    }
  | {
      ok: false;
      reason: 'CURRENCY_RATE_MISSING';
    };

export function convertCurrencyToUsdCents(
  amount: number,
  currency: string,
  exchangeRatesToUsd: Record<string, number>
): CurrencyConversionResult {
  const normalizedCurrency = currency.trim().toUpperCase();

  let matchedRate: number | undefined;
  for (const [key, value] of Object.entries(exchangeRatesToUsd)) {
    if (key.trim().toUpperCase() === normalizedCurrency) {
      matchedRate = value;
      break;
    }
  }

  if (matchedRate === undefined || !Number.isFinite(matchedRate) || matchedRate <= 0) {
    return { ok: false, reason: 'CURRENCY_RATE_MISSING' };
  }

  // Integer arithmetic in cents + scaled rate avoids IEEE-754 floating-point drift
  const amountCents = Math.round(amount * 100);
  const rateScaled = Math.round(matchedRate * 1_000_000);
  const usdCents = Math.round((amountCents * rateScaled) / 1_000_000);
  const usdAmount = usdCents / 100;

  const fxFormula = `${amount} ${normalizedCurrency} × ${matchedRate} = ${usdAmount.toFixed(2)} USD`;

  return {
    ok: true,
    usdCents,
    usdAmount,
    fxRateApplied: matchedRate,
    fxFormula,
  };
}

export interface EvaluationOutput {
  evaluatedOffers: EvaluatedOffer[];
  auditLog: AuditLogEntry[];
  summary: AnalysisSummary;
}

export function evaluateOffers(
  offers: ExtractedOffer[],
  requirement: RfqRequirement,
  rawDocument?: string
): EvaluationOutput {
  const auditLog: AuditLogEntry[] = [];
  const nowIso = new Date().toISOString();

  const pushLog = (
    ruleId: AuditRuleId,
    severity: AuditSeverity,
    offerId: string,
    message: string,
    evidence?: string
  ) => {
    auditLog.push({
      id: `audit-${String(auditLog.length + 1).padStart(3, '0')}`,
      timestamp: nowIso,
      ruleId,
      severity,
      offerId,
      message,
      ...(evidence ? { evidence } : {}),
    });
  };

  // Step 1: Verify citations against raw document if provided
  const verifiedOffers = offers.map((offer) => {
    if (!rawDocument) {
      return offer;
    }
    const { offer: verifiedOffer, unverifiedFields } = verifyOfferCitations(rawDocument, offer);
    for (const fieldKey of unverifiedFields) {
      const label = FIELD_LABELS_ES[fieldKey] ?? fieldKey;
      const typedKey = fieldKey as keyof ExtractedOffer;
      pushLog(
        'CITATION_UNVERIFIED',
        'warning',
        verifiedOffer.id,
        `La cita literal del campo "${label}" no pudo verificarse en el documento fuente.`,
        JSON.stringify(verifiedOffer[typedKey])
      );
    }
    return verifiedOffer;
  });

  // Step 2: Deduplicate and evaluate each offer deterministically
  const seenHashes = new Map<string, string>();
  const existingIds = new Set(verifiedOffers.map((o) => o.id));
  const evaluatedOffers: EvaluatedOffer[] = [];

  for (const offer of verifiedOffers) {
    const canonicalSpecHash = computeCanonicalSpecHash(offer);

    const explicitDupTarget =
      offer.explicitDuplicateOf && existingIds.has(offer.explicitDuplicateOf) && offer.explicitDuplicateOf !== offer.id
        ? offer.explicitDuplicateOf
        : null;
    const hashDupTarget = seenHashes.get(canonicalSpecHash) ?? null;
    const duplicateOfOfferId = explicitDupTarget ?? hashDupTarget;

    if (duplicateOfOfferId) {
      const reason = explicitDupTarget
        ? `Referencia explícita indica que es copia exacta de la oferta ${duplicateOfOfferId}.`
        : `Huella canónica SHA-256 idéntica a la oferta ${duplicateOfOfferId}.`;

      pushLog(
        'DUPLICATE_DETECTED',
        'blocked',
        offer.id,
        `Oferta ${offer.id} excluida como duplicado exacto de ${duplicateOfOfferId}.`,
        explicitDupTarget
          ? `explicitDuplicateOf=${duplicateOfOfferId}`
          : `sha256=${canonicalSpecHash}`
      );

      evaluatedOffers.push({
        offer,
        canonicalSpecHash,
        status: 'DUPLICATE_EXCLUDED',
        rank: null,
        isComparable: false,
        duplicateOfOfferId,
        priceNormalizedUsdCents: null,
        priceNormalizedUsd: null,
        fxRateApplied: null,
        fxFormula: null,
        missingFields: [],
        blockingReasons: [reason],
        warnings: [],
        deltaVsLeaderUsd: null,
        deltaVsLeaderDays: null,
      });

      pushLog(
        'OFFER_CLASSIFIED',
        'info',
        offer.id,
        `Oferta ${offer.id} clasificada como DUPLICATE_EXCLUDED.`,
        `duplicateOf=${duplicateOfOfferId}`
      );
      continue;
    }

    seenHashes.set(canonicalSpecHash, offer.id);

    const missingFields: string[] = [];
    const blockingReasons: string[] = [];
    const warnings: string[] = [];

    // Check missing required fields
    const requiredKeys: Array<[
      | 'powerValue'
      | 'powerUnit'
      | 'powerRating'
      | 'priceAmount'
      | 'currency'
      | 'deliveryDays'
      | 'warrantyMonths',
      boolean,
    ]> = [
      ['powerValue', true],
      ['powerUnit', true],
      ['powerRating', true],
      ['priceAmount', true],
      ['currency', true],
      ['deliveryDays', false],
      ['warrantyMonths', requirement.requireWarranty],
    ];

    for (const [key] of requiredKeys) {
      const field = offer[key];
      if (field.value === null) {
        if (key === 'warrantyMonths' && !requirement.requireWarranty) {
          continue;
        }
        missingFields.push(key);
        const label = FIELD_LABELS_ES[key] ?? key;
        const severity: AuditSeverity =
          key === 'powerValue' || key === 'powerUnit' || key === 'powerRating' || key === 'priceAmount' || key === 'currency'
            ? 'blocked'
            : 'warning';
        pushLog(
          'MISSING_FIELD',
          severity,
          offer.id,
          `Campo faltante en oferta ${offer.id}: ${label}.`
        );
      }
    }

    // Strict ISO 8528 power validation (never assume kVA PRP <-> kW COP equivalence)
    const normalizedUnit = normalizeToken(offer.powerUnit.value);
    const normalizedRating = normalizeToken(offer.powerRating.value);
    const powerVal = offer.powerValue.value;

    let hasBlockingPowerIssue = false;
    let isBelowMinimum = false;

    if (powerVal === null || normalizedUnit === null || normalizedRating === null) {
      hasBlockingPowerIssue = true;
      blockingReasons.push('Falta especificación completa de potencia (valor, unidad y régimen ISO 8528).');
    } else if (normalizedUnit !== 'KW' || normalizedRating !== 'COP') {
      hasBlockingPowerIssue = true;
      const specLabel = `${powerVal} ${offer.powerUnit.value} ${offer.powerRating.value}`;
      const blockMsg =
        `Potencia ofertada (${specLabel}) no coincide con el requisito base en kW COP. ` +
        `Prohibido asumir factor de potencia (ej. 0,8) o equivalencia entre regímenes (${offer.powerRating.value} ≠ COP).`;
      blockingReasons.push(blockMsg);
      pushLog(
        'POWER_EQUIVALENCE_BLOCKED',
        'blocked',
        offer.id,
        blockMsg,
        `ofertado="${specLabel}" vs requerido=">= ${requirement.minPowerKwCop} kW COP"`
      );
    } else if (powerVal < requirement.minPowerKwCop) {
      isBelowMinimum = true;
      const msg = `Potencia continua (${powerVal} kW COP) inferior al mínimo requerido (${requirement.minPowerKwCop} kW COP).`;
      blockingReasons.push(msg);
      pushLog(
        'POWER_BELOW_MINIMUM',
        'blocked',
        offer.id,
        msg,
        `${powerVal} < ${requirement.minPowerKwCop}`
      );
    }

    // Currency conversion using exact integer cents arithmetic
    let priceNormalizedUsdCents: number | null = null;
    let priceNormalizedUsd: number | null = null;
    let fxRateApplied: number | null = null;
    let fxFormula: string | null = null;
    let hasBlockingPriceIssue = false;

    if (offer.priceAmount.value === null || offer.currency.value === null) {
      hasBlockingPriceIssue = true;
      blockingReasons.push('Falta precio o moneda en la cotización.');
    } else {
      const fx = convertCurrencyToUsdCents(
        offer.priceAmount.value,
        offer.currency.value,
        requirement.exchangeRatesToUsd
      );

      if (!fx.ok) {
        hasBlockingPriceIssue = true;
        const msg = `Tasa de cambio no configurada para la moneda ${offer.currency.value.toUpperCase()}. No se asume paridad 1:1.`;
        blockingReasons.push(msg);
        pushLog(
          'CURRENCY_RATE_MISSING',
          'blocked',
          offer.id,
          msg,
          `currency=${offer.currency.value.toUpperCase()}`
        );
      } else {
        priceNormalizedUsdCents = fx.usdCents;
        priceNormalizedUsd = fx.usdAmount;
        fxRateApplied = fx.fxRateApplied;
        fxFormula = fx.fxFormula;

        if (offer.currency.value.trim().toUpperCase() !== requirement.baseCurrency) {
          pushLog(
            'CURRENCY_CONVERTED',
            'info',
            offer.id,
            `Conversión exacta aplicada: ${fx.fxFormula}.`,
            fx.fxFormula
          );
        }
      }
    }

    // Add warnings for non-blocking missing commercial fields
    if (missingFields.includes('warrantyMonths')) {
      warnings.push('Garantía no indicada; requiere aclaración antes de adjudicar.');
    }
    if (missingFields.includes('deliveryDays')) {
      warnings.push('Plazo de entrega no indicado.');
    }

    // Determine mutually exclusive final status
    let status: OfferStatus;
    if (isBelowMinimum) {
      status = 'DISQUALIFIED';
    } else if (hasBlockingPowerIssue || hasBlockingPriceIssue) {
      status = 'NEEDS_CLARIFICATION';
    } else if (missingFields.length > 0) {
      status = 'ELIGIBLE_WITH_GAPS';
    } else {
      status = 'ELIGIBLE_COMPLETE';
    }

    const isComparable = status === 'ELIGIBLE_COMPLETE' || status === 'ELIGIBLE_WITH_GAPS';

    evaluatedOffers.push({
      offer,
      canonicalSpecHash,
      status,
      rank: null,
      isComparable,
      duplicateOfOfferId: null,
      priceNormalizedUsdCents,
      priceNormalizedUsd,
      fxRateApplied,
      fxFormula,
      missingFields,
      blockingReasons,
      warnings,
      deltaVsLeaderUsd: null,
      deltaVsLeaderDays: null,
    });

    pushLog(
      'OFFER_CLASSIFIED',
      status === 'ELIGIBLE_COMPLETE'
        ? 'info'
        : status === 'ELIGIBLE_WITH_GAPS'
          ? 'warning'
          : 'blocked',
      offer.id,
      `Oferta ${offer.id} clasificada como ${status}.`
    );
  }

  // Step 3: Rank comparable offers deterministically
  const comparable = evaluatedOffers.filter((e) => e.isComparable);
  comparable.sort((a, b) => {
    const priceDiff = (a.priceNormalizedUsdCents ?? Number.MAX_SAFE_INTEGER) - (b.priceNormalizedUsdCents ?? Number.MAX_SAFE_INTEGER);
    if (priceDiff !== 0) return priceDiff;

    const completeDiff = (a.status === 'ELIGIBLE_COMPLETE' ? 0 : 1) - (b.status === 'ELIGIBLE_COMPLETE' ? 0 : 1);
    if (completeDiff !== 0) return completeDiff;

    const daysDiff = (a.offer.deliveryDays.value ?? Number.MAX_SAFE_INTEGER) - (b.offer.deliveryDays.value ?? Number.MAX_SAFE_INTEGER);
    if (daysDiff !== 0) return daysDiff;

    return (b.offer.powerValue.value ?? 0) - (a.offer.powerValue.value ?? 0);
  });

  const leader = comparable[0] ?? null;

  comparable.forEach((entry, idx) => {
    entry.rank = idx + 1;
    if (leader && leader.priceNormalizedUsdCents !== null && entry.priceNormalizedUsdCents !== null) {
      entry.deltaVsLeaderUsd = (entry.priceNormalizedUsdCents - leader.priceNormalizedUsdCents) / 100;
    }
    if (
      leader &&
      leader.offer.deliveryDays.value !== null &&
      entry.offer.deliveryDays.value !== null
    ) {
      entry.deltaVsLeaderDays = entry.offer.deliveryDays.value - leader.offer.deliveryDays.value;
    }
  });

  if (leader) {
    const rankingText = comparable
      .map((c) => `#${c.rank} ${c.offer.id} (${formatUsd(c.priceNormalizedUsd ?? 0)})`)
      .join(' > ');
    pushLog(
      'RANKING_COMPUTED',
      'info',
      'SYSTEM',
      `Ranking calculado exclusivamente sobre ofertas comparables en kW COP: ${rankingText}.`,
      rankingText
    );
  } else {
    pushLog(
      'RANKING_COMPUTED',
      'warning',
      'SYSTEM',
      'No existen ofertas comparables elegibles en kW COP para emitir un ranking.'
    );
  }

  // Step 4: Executive summary
  const eligibleCompleteCount = evaluatedOffers.filter((e) => e.status === 'ELIGIBLE_COMPLETE').length;
  const eligibleWithGapsCount = evaluatedOffers.filter((e) => e.status === 'ELIGIBLE_WITH_GAPS').length;
  const needsClarificationCount = evaluatedOffers.filter((e) => e.status === 'NEEDS_CLARIFICATION').length;
  const disqualifiedCount = evaluatedOffers.filter((e) => e.status === 'DISQUALIFIED').length;
  const duplicateCount = evaluatedOffers.filter((e) => e.status === 'DUPLICATE_EXCLUDED').length;

  const clarificationIds = evaluatedOffers
    .filter((e) => e.status === 'NEEDS_CLARIFICATION' || e.status === 'ELIGIBLE_WITH_GAPS')
    .map((e) => e.offer.id);

  let recommendation: string;
  if (leader) {
    const leaderDays =
      leader.offer.deliveryDays.value !== null ? `${leader.offer.deliveryDays.value} días` : 'plazo N/D';
    const followUp =
      clarificationIds.length > 0
        ? ` Antes de adjudicar, emitir los borradores de consulta a ${clarificationIds.join(', ')} para cerrar brechas técnicas y comerciales.`
        : '';
    recommendation =
      `Oferta ${leader.offer.id} lidera el comparativo en kW COP con ${formatUsd(leader.priceNormalizedUsd ?? 0)} ` +
      `y entrega en ${leaderDays}.${followUp}`;
  } else {
    recommendation =
      'Ninguna oferta es directamente comparable en kW COP todavía. Solicitar aclaraciones técnicas antes de avanzar.';
  }

  const summary: AnalysisSummary = {
    totalReceived: evaluatedOffers.length,
    comparableCount: comparable.length,
    eligibleCompleteCount,
    eligibleWithGapsCount,
    needsClarificationCount,
    disqualifiedCount,
    duplicateCount,
    leaderOfferId: leader ? leader.offer.id : null,
    recommendation,
  };

  return { evaluatedOffers, auditLog, summary };
}
