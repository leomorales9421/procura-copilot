import { numberSourceLines, type NumberedLine } from './grounding';
import type { ExtractedOffer, SourcedField } from './schemas';

const EMPTY_FIELD = <T>(): SourcedField<T> => ({ value: null, citation: null });

export function parseLocalizedNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) return null;

  const hasDot = cleaned.includes('.');
  const hasComma = cleaned.includes(',');

  let normalized = cleaned;

  if (hasDot && hasComma) {
    const lastDot = cleaned.lastIndexOf('.');
    const lastComma = cleaned.lastIndexOf(',');
    if (lastComma > lastDot) {
      // European format: 170.000,50
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      // US format: 185,000.50
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (hasDot) {
    // 1.200 or 185.000 -> thousands separator; 1.5 or 185000.50 -> decimal
    if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
      normalized = cleaned.replace(/\./g, '');
    }
  } else if (hasComma) {
    // 1,200 or 185,000 -> thousands separator; 1,5 or 170000,50 -> decimal
    if (/^\d{1,3}(,\d{3})+$/.test(cleaned)) {
      normalized = cleaned.replace(/,/g, '');
    } else {
      normalized = cleaned.replace(',', '.');
    }
  }

  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

function makeCitation(lineNumber: number, rawText: string) {
  return {
    lineNumber,
    rawText: rawText.trim(),
    verified: false,
  };
}

function extractExplicitDuplicate(lines: NumberedLine[]): string | null {
  const dupRegex = /copia\s+exacta\s+de\s+(?:la\s+oferta\s+)?([A-Za-z0-9_-]+)/i;
  for (const line of lines) {
    const match = line.text.match(dupRegex);
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  return null;
}

function extractPowerFields(lines: NumberedLine[]): {
  powerValue: SourcedField<number>;
  powerUnit: SourcedField<string>;
  powerRating: SourcedField<string>;
} {
  const powerRegex = /(\d[\d.,]*)\s*(kW|kVA|MW|MVA)(?:\s+(COP|PRP|ESP|LTP|DCP))?\b/i;

  for (const line of lines) {
    const match = line.text.match(powerRegex);
    if (match) {
      const value = parseLocalizedNumber(match[1]);
      return {
        powerValue: {
          value,
          citation: makeCitation(line.lineNumber, match[1]),
        },
        powerUnit: {
          value: match[2],
          citation: makeCitation(line.lineNumber, match[2]),
        },
        powerRating: match[3]
          ? {
              value: match[3].toUpperCase(),
              citation: makeCitation(line.lineNumber, match[3]),
            }
          : EMPTY_FIELD<string>(),
      };
    }
  }

  return {
    powerValue: EMPTY_FIELD<number>(),
    powerUnit: EMPTY_FIELD<string>(),
    powerRating: EMPTY_FIELD<string>(),
  };
}

function extractPriceFields(lines: NumberedLine[]): {
  priceAmount: SourcedField<number>;
  currency: SourcedField<string>;
} {
  const prefixCurrencyRegex = /\b(USD|EUR|GBP|CAD|CHF|BRL|CLP|COP|MXN|ARS|VES)\s+(\d[\d.,]*)/i;
  const suffixCurrencyRegex = /(\d[\d.,]*)\s+(USD|EUR|GBP|CAD|CHF|BRL|CLP|COP|MXN|ARS|VES)\b/i;

  for (const line of lines) {
    const prefixMatch = line.text.match(prefixCurrencyRegex);
    if (prefixMatch) {
      return {
        currency: {
          value: prefixMatch[1].toUpperCase(),
          citation: makeCitation(line.lineNumber, prefixMatch[1]),
        },
        priceAmount: {
          value: parseLocalizedNumber(prefixMatch[2]),
          citation: makeCitation(line.lineNumber, prefixMatch[2]),
        },
      };
    }

    const suffixMatch = line.text.match(suffixCurrencyRegex);
    if (suffixMatch) {
      return {
        priceAmount: {
          value: parseLocalizedNumber(suffixMatch[1]),
          citation: makeCitation(line.lineNumber, suffixMatch[1]),
        },
        currency: {
          value: suffixMatch[2].toUpperCase(),
          citation: makeCitation(line.lineNumber, suffixMatch[2]),
        },
      };
    }
  }

  return {
    priceAmount: EMPTY_FIELD<number>(),
    currency: EMPTY_FIELD<string>(),
  };
}

function extractDeliveryField(lines: NumberedLine[]): SourcedField<number> {
  const daysRegex = /(\d+)\s*d[ií]as?/i;

  // Prefer lines mentioning entrega / plazo
  const preferredLines = [
    ...lines.filter((line) => /(entrega|plazo|delivery)/i.test(line.text)),
    ...lines,
  ];

  for (const line of preferredLines) {
    const match = line.text.match(daysRegex);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isFinite(parsed)) {
        return {
          value: parsed,
          citation: makeCitation(line.lineNumber, match[0]),
        };
      }
    }
  }

  return EMPTY_FIELD<number>();
}

function extractWarrantyField(lines: NumberedLine[]): SourcedField<number> {
  const missingRegex = /(no\s+indicad[ao]|no\s+especificad[ao]|sin\s+garant[ií]a|n\/a)/i;
  const monthsRegex = /(\d+)\s*mes(?:es)?/i;
  const yearsRegex = /(\d+)\s*a[ñn]os?/i;

  const warrantyLines = lines.filter((line) => /(garant[ií]a|warranty)/i.test(line.text));
  for (const line of warrantyLines) {
    const targetSegment = line.text.includes(':')
      ? line.text.slice(line.text.lastIndexOf(':') + 1)
      : line.text;

    const monthsMatch = targetSegment.match(monthsRegex);
    if (monthsMatch) {
      const parsed = Number.parseInt(monthsMatch[1], 10);
      return {
        value: Number.isFinite(parsed) ? parsed : null,
        citation: makeCitation(line.lineNumber, monthsMatch[0]),
      };
    }

    const yearsMatch = targetSegment.match(yearsRegex);
    if (yearsMatch) {
      const parsed = Number.parseInt(yearsMatch[1], 10);
      return {
        value: Number.isFinite(parsed) ? parsed * 12 : null,
        citation: makeCitation(line.lineNumber, yearsMatch[0]),
      };
    }

    const missingMatch = targetSegment.match(missingRegex);
    if (missingMatch) {
      return {
        value: null,
        citation: makeCitation(line.lineNumber, missingMatch[0]),
      };
    }
  }

  return EMPTY_FIELD<number>();
}

function buildOfferFromLines(
  id: string,
  supplierLabel: string,
  blockLines: NumberedLine[],
  headerIsDuplicateHint = false
): ExtractedOffer {
  const nonEmptyLines = blockLines.filter((line) => line.text.trim().length > 0);
  const effectiveLines = nonEmptyLines.length > 0 ? nonEmptyLines : blockLines;
  const firstLine = effectiveLines[0];
  const lastLine = effectiveLines[effectiveLines.length - 1];
  const sourceBlockRef =
    firstLine.lineNumber === lastLine.lineNumber
      ? `L${firstLine.lineNumber}`
      : `L${firstLine.lineNumber}-L${lastLine.lineNumber}`;

  const power = extractPowerFields(effectiveLines);
  const price = extractPriceFields(effectiveLines);
  const deliveryDays = extractDeliveryField(effectiveLines);
  const warrantyMonths = extractWarrantyField(effectiveLines);
  const explicitDuplicateOf = extractExplicitDuplicate(effectiveLines);

  const rawBlockText = effectiveLines.map((line) => line.text).join('\n');

  return {
    id,
    supplierLabel: supplierLabel || `Proveedor ${id}`,
    sourceBlockRef,
    powerValue: power.powerValue,
    powerUnit: power.powerUnit,
    powerRating: power.powerRating,
    priceAmount: price.priceAmount,
    currency: price.currency,
    deliveryDays,
    warrantyMonths,
    rawBlockText,
    ...(explicitDuplicateOf && (!headerIsDuplicateHint || power.powerValue.value === null)
      ? { explicitDuplicateOf }
      : {}),
  };
}

function parseMultiBlockOffers(lines: NumberedLine[]): ExtractedOffer[] {
  const headerRegex =
    /^\s*(?:[-=]{2,}\s*)?(?:OFERTA|COTIZACI[ÓO]N)\s+([A-Za-z0-9_-]+)(?:\s*\(([^)]+)\))?(?:\s*[-=]{2,}|:)?\s*$/i;

  const starts: Array<{ index: number; id: string; label: string; hasDupHint: boolean }> = [];

  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].text.match(headerRegex);
    if (match?.[1]) {
      const id = match[1].trim();
      const rawParen = match[2]?.trim();
      const label = rawParen ? rawParen.split(/[—–-]/)[0].trim() : `Proveedor ${id}`;
      const hasDupHint = Boolean(rawParen && /(duplicad|copia)/i.test(rawParen));
      starts.push({ index: i, id, label, hasDupHint });
    }
  }

  if (starts.length === 0) {
    return [];
  }

  const offers: ExtractedOffer[] = [];
  for (let i = 0; i < starts.length; i++) {
    const start = starts[i];
    const endIndex = i + 1 < starts.length ? starts[i + 1].index : lines.length;
    const blockLines = lines.slice(start.index, endIndex);
    offers.push(buildOfferFromLines(start.id, start.label, blockLines, start.hasDupHint));
  }

  return offers;
}

function parseCompactOffers(lines: NumberedLine[]): ExtractedOffer[] {
  const compactRegex = /^\s*([A-Za-z][A-Za-z0-9_-]{0,12})\s*:\s*(.+)$/;
  const offers: ExtractedOffer[] = [];

  for (const line of lines) {
    const trimmed = line.text.trim();
    if (!trimmed) continue;

    const match = trimmed.match(compactRegex);
    if (!match?.[1] || !match[2]) continue;

    const id = match[1].trim();
    const content = match[2].trim();

    // Ignore metadata lines like "Equipo: ..." or "Cambio ficticio: ..."
    if (/^(equipo|precio|plazo|garant[ií]a|cambio|tasa|nota|requisito|fecha)$/i.test(id)) {
      continue;
    }

    const isRelevant =
      /(\b(kW|kVA|MW|MVA|USD|EUR|GBP)\b|copia\s+exacta\s+de|entrega|garant[ií]a)/i.test(content);
    if (!isRelevant) continue;

    offers.push(buildOfferFromLines(id, `Proveedor ${id}`, [line]));
  }

  return offers;
}

export function extractOffersLocally(rawDocument: string): ExtractedOffer[] {
  const { lines } = numberSourceLines(rawDocument);

  const multiBlock = parseMultiBlockOffers(lines);
  if (multiBlock.length > 0) {
    return multiBlock;
  }

  return parseCompactOffers(lines);
}
