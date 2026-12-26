import type { ExtractedOffer, SourceCitation, SourcedField } from './schemas';

export interface NumberedLine {
  lineNumber: number;
  text: string;
  startOffset: number;
  endOffset: number;
}

export interface NumberedDocument {
  normalizedText: string;
  numberedText: string;
  lines: NumberedLine[];
}

export const SOURCED_FIELD_KEYS = [
  'powerValue',
  'powerUnit',
  'powerRating',
  'priceAmount',
  'currency',
  'deliveryDays',
  'warrantyMonths',
] as const;

export type SourcedFieldKey = (typeof SOURCED_FIELD_KEYS)[number];

export function normalizeLineEndings(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

export function numberSourceLines(rawText: string): NumberedDocument {
  const normalizedText = normalizeLineEndings(rawText);
  const rawLines = normalizedText.split('\n');
  const lines: NumberedLine[] = [];

  let cursor = 0;
  for (let i = 0; i < rawLines.length; i++) {
    const text = rawLines[i];
    const startOffset = cursor;
    const endOffset = cursor + text.length;
    lines.push({
      lineNumber: i + 1,
      text,
      startOffset,
      endOffset,
    });
    cursor = endOffset + 1;
  }

  const numberedText = lines
    .map((line) => `L${line.lineNumber}: ${line.text}`)
    .join('\n');

  return { normalizedText, numberedText, lines };
}

function findInLine(line: NumberedLine, needle: string): { startOffset: number; endOffset: number } | null {
  const exactIdx = line.text.indexOf(needle);
  if (exactIdx !== -1) {
    return {
      startOffset: line.startOffset + exactIdx,
      endOffset: line.startOffset + exactIdx + needle.length,
    };
  }

  const lowerIdx = line.text.toLowerCase().indexOf(needle.toLowerCase());
  if (lowerIdx !== -1) {
    return {
      startOffset: line.startOffset + lowerIdx,
      endOffset: line.startOffset + lowerIdx + needle.length,
    };
  }

  return null;
}

export function verifyCitation(
  rawDocument: string,
  citation: SourceCitation | null
): SourceCitation | null {
  if (!citation) {
    return null;
  }

  const needle = citation.rawText.trim();
  if (!needle) {
    return {
      ...citation,
      verified: false,
      startOffset: undefined,
      endOffset: undefined,
    };
  }

  const { lines } = numberSourceLines(rawDocument);
  const preferredIdx = citation.lineNumber - 1;

  // 1) Try the exact reported line first
  if (preferredIdx >= 0 && preferredIdx < lines.length) {
    const match = findInLine(lines[preferredIdx], needle);
    if (match) {
      return {
        ...citation,
        lineNumber: lines[preferredIdx].lineNumber,
        rawText: needle,
        verified: true,
        startOffset: match.startOffset,
        endOffset: match.endOffset,
      };
    }
  }

  // 2) Search adjacent lines (±2)
  for (let delta = 1; delta <= 2; delta++) {
    for (const candidateIdx of [preferredIdx - delta, preferredIdx + delta]) {
      if (candidateIdx >= 0 && candidateIdx < lines.length) {
        const match = findInLine(lines[candidateIdx], needle);
        if (match) {
          return {
            ...citation,
            lineNumber: lines[candidateIdx].lineNumber,
            rawText: needle,
            verified: true,
            startOffset: match.startOffset,
            endOffset: match.endOffset,
          };
        }
      }
    }
  }

  // 3) Fallback scan across the full document
  for (const line of lines) {
    const match = findInLine(line, needle);
    if (match) {
      return {
        ...citation,
        lineNumber: line.lineNumber,
        rawText: needle,
        verified: true,
        startOffset: match.startOffset,
        endOffset: match.endOffset,
      };
    }
  }

  return {
    ...citation,
    rawText: needle,
    verified: false,
    startOffset: undefined,
    endOffset: undefined,
  };
}

export function verifyOfferCitations(
  rawDocument: string,
  offer: ExtractedOffer
): { offer: ExtractedOffer; unverifiedFields: string[] } {
  const unverifiedFields: string[] = [];

  const verifyField = <T>(key: SourcedFieldKey, field: SourcedField<T>): SourcedField<T> => {
    const verifiedCitation = verifyCitation(rawDocument, field.citation);
    if (verifiedCitation && !verifiedCitation.verified) {
      unverifiedFields.push(key);
    }
    return {
      value: field.value,
      citation: verifiedCitation,
    };
  };

  const verifiedOffer: ExtractedOffer = {
    ...offer,
    powerValue: verifyField('powerValue', offer.powerValue),
    powerUnit: verifyField('powerUnit', offer.powerUnit),
    powerRating: verifyField('powerRating', offer.powerRating),
    priceAmount: verifyField('priceAmount', offer.priceAmount),
    currency: verifyField('currency', offer.currency),
    deliveryDays: verifyField('deliveryDays', offer.deliveryDays),
    warrantyMonths: verifyField('warrantyMonths', offer.warrantyMonths),
  };

  return { offer: verifiedOffer, unverifiedFields };
}
