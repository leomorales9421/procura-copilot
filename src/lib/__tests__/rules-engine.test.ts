import { describe, expect, it } from 'vitest';
import { verifyCitation } from '../grounding';
import { buildSupplierDrafts, generateMarkdownReport } from '../report';
import {
  computeCanonicalSpecHash,
  convertCurrencyToUsdCents,
  evaluateOffers,
} from '../rules-engine';
import {
  DEFAULT_REQUIREMENT,
  SAMPLE_EXTRACTED_OFFERS,
  SAMPLE_RFQ_TEXT,
} from '../sample-case';
import type { ExtractedOffer } from '../schemas';

function makeOffer(overrides: Partial<ExtractedOffer> = {}): ExtractedOffer {
  return {
    id: 'X',
    supplierLabel: 'Proveedor X',
    sourceBlockRef: 'L1-L5',
    powerValue: { value: 1200, citation: null },
    powerUnit: { value: 'kW', citation: null },
    powerRating: { value: 'COP', citation: null },
    priceAmount: { value: 185000, citation: null },
    currency: { value: 'USD', citation: null },
    deliveryDays: { value: 21, citation: null },
    warrantyMonths: { value: 12, citation: null },
    rawBlockText: '',
    ...overrides,
  };
}

describe('rules-engine — caso base A, B, C, A2', () => {
  it('evalúa correctamente el caso ficticio completo con trazabilidad verificada', () => {
    const result = evaluateOffers(SAMPLE_EXTRACTED_OFFERS, DEFAULT_REQUIREMENT, SAMPLE_RFQ_TEXT);
    const byId = new Map(result.evaluatedOffers.map((e) => [e.offer.id, e]));

    const offerA = byId.get('A')!;
    const offerB = byId.get('B')!;
    const offerC = byId.get('C')!;
    const offerA2 = byId.get('A2')!;

    // A: líder elegible y completa
    expect(offerA.status).toBe('ELIGIBLE_COMPLETE');
    expect(offerA.isComparable).toBe(true);
    expect(offerA.rank).toBe(1);
    expect(offerA.priceNormalizedUsdCents).toBe(18500000);
    expect(offerA.priceNormalizedUsd).toBe(185000);
    expect(offerA.missingFields).toEqual([]);
    expect(offerA.offer.powerValue.citation?.verified).toBe(true);

    // B: bloqueada por kVA PRP != kW COP (sin asumir equivalencias) + garantía faltante
    expect(offerB.status).toBe('NEEDS_CLARIFICATION');
    expect(offerB.isComparable).toBe(false);
    expect(offerB.rank).toBeNull();
    expect(offerB.missingFields).toContain('warrantyMonths');
    expect(
      result.auditLog.some(
        (entry) => entry.offerId === 'B' && entry.ruleId === 'POWER_EQUIVALENCE_BLOCKED'
      )
    ).toBe(true);

    // C: comparable #2, conversión EUR->USD exacta, alerta de garantía
    expect(offerC.status).toBe('ELIGIBLE_WITH_GAPS');
    expect(offerC.isComparable).toBe(true);
    expect(offerC.rank).toBe(2);
    expect(offerC.priceNormalizedUsdCents).toBe(18700000);
    expect(offerC.priceNormalizedUsd).toBe(187000);
    expect(offerC.fxRateApplied).toBe(1.1);
    expect(offerC.deltaVsLeaderUsd).toBe(2000);
    expect(offerC.deltaVsLeaderDays).toBe(14);
    expect(offerC.missingFields).toContain('warrantyMonths');

    // A2: duplicado exacto de A, excluida del comparativo
    expect(offerA2.status).toBe('DUPLICATE_EXCLUDED');
    expect(offerA2.isComparable).toBe(false);
    expect(offerA2.rank).toBeNull();
    expect(offerA2.duplicateOfOfferId).toBe('A');
    expect(offerA2.canonicalSpecHash).toBe(offerA.canonicalSpecHash);
    expect(
      result.auditLog.some(
        (entry) => entry.offerId === 'A2' && entry.ruleId === 'DUPLICATE_DETECTED'
      )
    ).toBe(true);

    // Resumen ejecutivo
    expect(result.summary.totalReceived).toBe(4);
    expect(result.summary.comparableCount).toBe(2);
    expect(result.summary.eligibleCompleteCount).toBe(1);
    expect(result.summary.eligibleWithGapsCount).toBe(1);
    expect(result.summary.needsClarificationCount).toBe(1);
    expect(result.summary.duplicateCount).toBe(1);
    expect(result.summary.leaderOfferId).toBe('A');

    // Borradores solo para B y C, sin soporte de envío
    const drafts = buildSupplierDrafts(result.evaluatedOffers, DEFAULT_REQUIREMENT);
    expect(drafts.map((d) => d.offerId)).toEqual(['B', 'C']);
    for (const draft of drafts) {
      expect(draft.status).toBe('DRAFT_ONLY');
      expect(draft.sendingSupported).toBe(false);
    }
    expect(drafts[0].body).toContain('kW COP');
    expect(drafts[0].body).toContain('garantía');
    expect(drafts[1].body).toContain('garantía');

    // Reporte Markdown incluye cifras y aviso de borrador no enviado
    const markdown = generateMarkdownReport({
      requirement: DEFAULT_REQUIREMENT,
      rawDocument: SAMPLE_RFQ_TEXT,
      evaluatedOffers: result.evaluatedOffers,
      auditLog: result.auditLog,
      drafts,
      summary: result.summary,
      telemetry: {
        executionId: 'test-exec-1',
        timestamp: '2026-12-25T00:00:00.000Z',
        promptVersion: 'extract-v1.0',
        mode: 'offline_deterministic',
        modelUsed: 'local-deterministic',
        fallbackTriggered: false,
        cacheHit: false,
        latencyMs: 12,
        promptTokens: 0,
        completionTokens: 0,
        estimatedCostUsd: 0,
      },
    });
    expect(markdown).toContain('185.000');
    expect(markdown).toContain('187.000');
    expect(markdown).toContain('DUPLICATE_DETECTED');
    expect(markdown).toContain('BORRADOR (NO ENVIADO)');
    expect(markdown).not.toContain('CITATION_UNVERIFIED');
  });
});

describe('rules-engine — casos borde y precisión', () => {
  it('convierte EUR a USD en enteros sin drift de punto flotante', () => {
    const fx = convertCurrencyToUsdCents(170000, 'EUR', { USD: 1, EUR: 1.1 });
    expect(fx.ok).toBe(true);
    if (fx.ok) {
      expect(fx.usdCents).toBe(18700000);
      expect(fx.usdAmount).toBe(187000);
      expect(fx.fxRateApplied).toBe(1.1);
    }
  });

  it('detecta duplicado canónico aunque cambien etiqueta e ID', () => {
    const first = makeOffer({ id: 'OF-01', supplierLabel: 'Proveedor Uno' });
    const second = makeOffer({ id: 'OF-99', supplierLabel: 'Otro Nombre', rawBlockText: 'distinto' });
    expect(computeCanonicalSpecHash(first)).toBe(computeCanonicalSpecHash(second));

    const result = evaluateOffers([first, second], DEFAULT_REQUIREMENT);
    expect(result.evaluatedOffers[1].status).toBe('DUPLICATE_EXCLUDED');
    expect(result.evaluatedOffers[1].duplicateOfOfferId).toBe('OF-01');
  });

  it('detecta duplicado cuando viene marcado con explicitDuplicateOf', () => {
    const first = makeOffer({ id: 'A' });
    const dup = makeOffer({
      id: 'A2',
      powerValue: { value: null, citation: null },
      priceAmount: { value: null, citation: null },
      explicitDuplicateOf: 'A',
    });

    const result = evaluateOffers([first, dup], DEFAULT_REQUIREMENT);
    expect(result.evaluatedOffers[1].status).toBe('DUPLICATE_EXCLUDED');
    expect(result.evaluatedOffers[1].duplicateOfOfferId).toBe('A');
  });

  it('descalifica una oferta kW COP por debajo del mínimo requerido', () => {
    const belowMin = makeOffer({
      id: 'D',
      powerValue: { value: 1000, citation: null },
    });

    const result = evaluateOffers([belowMin], DEFAULT_REQUIREMENT);
    expect(result.evaluatedOffers[0].status).toBe('DISQUALIFIED');
    expect(result.evaluatedOffers[0].isComparable).toBe(false);
    expect(
      result.auditLog.some(
        (entry) => entry.offerId === 'D' && entry.ruleId === 'POWER_BELOW_MINIMUM'
      )
    ).toBe(true);
  });

  it('bloquea monedas sin tasa configurada sin asumir paridad 1:1', () => {
    const gbpOffer = makeOffer({
      id: 'E',
      currency: { value: 'GBP', citation: null },
      priceAmount: { value: 150000, citation: null },
    });

    const result = evaluateOffers([gbpOffer], DEFAULT_REQUIREMENT);
    expect(result.evaluatedOffers[0].status).toBe('NEEDS_CLARIFICATION');
    expect(result.evaluatedOffers[0].priceNormalizedUsdCents).toBeNull();
    expect(
      result.auditLog.some(
        (entry) => entry.offerId === 'E' && entry.ruleId === 'CURRENCY_RATE_MISSING'
      )
    ).toBe(true);
  });
});

describe('grounding — verificación de citas literales', () => {
  it('verifica una cita real y calcula startOffset/endOffset exactos', () => {
    const verified = verifyCitation(SAMPLE_RFQ_TEXT, {
      lineNumber: 15,
      rawText: 'EUR 170.000',
      verified: false,
    });

    expect(verified).not.toBeNull();
    expect(verified?.verified).toBe(true);
    expect(verified?.lineNumber).toBe(15);
    expect(verified?.startOffset).toBeDefined();
    expect(verified?.endOffset).toBeDefined();
    expect(
      SAMPLE_RFQ_TEXT.slice(verified!.startOffset!, verified!.endOffset!)
    ).toBe('EUR 170.000');
  });

  it('marca verified=false y registra CITATION_UNVERIFIED si la IA alucina una cita', () => {
    const hallucinated = makeOffer({
      id: 'H',
      priceAmount: {
        value: 99999,
        citation: { lineNumber: 3, rawText: 'USD 99.999', verified: true },
      },
    });

    const result = evaluateOffers([hallucinated], DEFAULT_REQUIREMENT, SAMPLE_RFQ_TEXT);
    expect(result.evaluatedOffers[0].offer.priceAmount.citation?.verified).toBe(false);
    expect(result.evaluatedOffers[0].offer.priceAmount.citation?.startOffset).toBeUndefined();
    expect(
      result.auditLog.some(
        (entry) => entry.offerId === 'H' && entry.ruleId === 'CITATION_UNVERIFIED'
      )
    ).toBe(true);
  });
});
