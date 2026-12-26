import { createHash } from 'node:crypto';
import { normalizeLineEndings } from './grounding';
import type { AnalysisResult, RfqRequirement } from './schemas';

interface CacheEntry {
  value: AnalysisResult;
  expiresAt: number;
}

function canonicalizeRates(rates: Record<string, number>): Record<string, number> {
  const sortedKeys = Object.keys(rates)
    .map((key) => key.trim().toUpperCase())
    .sort();

  const normalized: Record<string, number> = {};
  for (const upperKey of sortedKeys) {
    const matchedKey = Object.keys(rates).find((k) => k.trim().toUpperCase() === upperKey);
    if (matchedKey !== undefined) {
      normalized[upperKey] = rates[matchedKey];
    }
  }
  return normalized;
}

export function computeAnalysisCacheKey(
  rawDocument: string,
  requirement: RfqRequirement,
  modeKey: string
): string {
  const canonicalPayload = {
    rawDocument: normalizeLineEndings(rawDocument).trim(),
    requirement: {
      equipmentName: requirement.equipmentName.trim(),
      minPowerKwCop: requirement.minPowerKwCop,
      baseCurrency: requirement.baseCurrency,
      exchangeRatesToUsd: canonicalizeRates(requirement.exchangeRatesToUsd),
      requireWarranty: requirement.requireWarranty,
    },
    modeKey,
  };

  return createHash('sha256').update(JSON.stringify(canonicalPayload)).digest('hex');
}

export class AnalysisCache {
  private readonly store = new Map<string, CacheEntry>();

  constructor(
    private readonly maxEntries = 50,
    private readonly ttlMs = 15 * 60 * 1000
  ) {}

  get(key: string): AnalysisResult | null {
    const entry = this.store.get(key);
    if (!entry) {
      return null;
    }

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }

    // Refresh recency for LRU ordering
    this.store.delete(key);
    this.store.set(key, entry);

    return structuredClone(entry.value);
  }

  set(key: string, value: AnalysisResult): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }

    this.store.set(key, {
      value: structuredClone(value),
      expiresAt: Date.now() + this.ttlMs,
    });
  }

  clear(): void {
    this.store.clear();
  }

  get size(): number {
    return this.store.size;
  }
}

export const analysisCache = new AnalysisCache();
