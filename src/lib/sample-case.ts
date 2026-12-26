import type { ExtractedOffer, RfqRequirement } from './schemas';

export const DEFAULT_REQUIREMENT: RfqRequirement = {
  equipmentName: 'Generador eléctrico industrial',
  minPowerKwCop: 1200,
  baseCurrency: 'USD',
  exchangeRatesToUsd: {
    USD: 1,
    EUR: 1.1,
  },
  requireWarranty: true,
};

export const SAMPLE_RFQ_TEXT = [
  '--- OFERTA A (Proveedor A) ---',
  'Equipo: Generador eléctrico industrial 1.200 kW COP',
  'Precio total: USD 185.000',
  'Plazo de entrega: 21 días',
  'Garantía: 12 meses',
  '',
  '--- OFERTA B (Proveedor B) ---',
  'Equipo: Generador eléctrico industrial 1.500 kVA PRP',
  'Precio total: USD 160.000',
  'Plazo de entrega: 14 días',
  'Garantía: No indicada',
  '',
  '--- OFERTA C (Proveedor C) ---',
  'Equipo: Generador eléctrico industrial 1.250 kW COP',
  'Precio total: EUR 170.000',
  'Plazo de entrega: 35 días',
  'Garantía: No indicada',
  '',
  '--- OFERTA A2 (Proveedor A — copia recibida nuevamente) ---',
  'Equipo: Generador eléctrico industrial 1.200 kW COP',
  'Precio total: USD 185.000',
  'Plazo de entrega: 21 días',
  'Garantía: 12 meses',
].join('\n');

export const SAMPLE_COMPACT_RFQ_TEXT = [
  'A: 1.200 kW COP, USD 185.000, entrega 21 días, garantía 12 meses',
  'B: 1.500 kVA PRP, USD 160.000, entrega 14 días, garantía no indicada',
  'C: 1.250 kW COP, EUR 170.000, entrega 35 días, garantía no indicada',
  'A2: copia exacta de A',
].join('\n');

export const SAMPLE_EXTRACTED_OFFERS: ExtractedOffer[] = [
  {
    id: 'A',
    supplierLabel: 'Proveedor A',
    sourceBlockRef: 'L1-L5',
    powerValue: {
      value: 1200,
      citation: { lineNumber: 2, rawText: '1.200', verified: false },
    },
    powerUnit: {
      value: 'kW',
      citation: { lineNumber: 2, rawText: 'kW', verified: false },
    },
    powerRating: {
      value: 'COP',
      citation: { lineNumber: 2, rawText: 'COP', verified: false },
    },
    priceAmount: {
      value: 185000,
      citation: { lineNumber: 3, rawText: '185.000', verified: false },
    },
    currency: {
      value: 'USD',
      citation: { lineNumber: 3, rawText: 'USD', verified: false },
    },
    deliveryDays: {
      value: 21,
      citation: { lineNumber: 4, rawText: '21 días', verified: false },
    },
    warrantyMonths: {
      value: 12,
      citation: { lineNumber: 5, rawText: '12 meses', verified: false },
    },
    rawBlockText: SAMPLE_RFQ_TEXT.split('\n').slice(0, 5).join('\n'),
  },
  {
    id: 'B',
    supplierLabel: 'Proveedor B',
    sourceBlockRef: 'L7-L11',
    powerValue: {
      value: 1500,
      citation: { lineNumber: 8, rawText: '1.500', verified: false },
    },
    powerUnit: {
      value: 'kVA',
      citation: { lineNumber: 8, rawText: 'kVA', verified: false },
    },
    powerRating: {
      value: 'PRP',
      citation: { lineNumber: 8, rawText: 'PRP', verified: false },
    },
    priceAmount: {
      value: 160000,
      citation: { lineNumber: 9, rawText: '160.000', verified: false },
    },
    currency: {
      value: 'USD',
      citation: { lineNumber: 9, rawText: 'USD', verified: false },
    },
    deliveryDays: {
      value: 14,
      citation: { lineNumber: 10, rawText: '14 días', verified: false },
    },
    warrantyMonths: {
      value: null,
      citation: { lineNumber: 11, rawText: 'No indicada', verified: false },
    },
    rawBlockText: SAMPLE_RFQ_TEXT.split('\n').slice(6, 11).join('\n'),
  },
  {
    id: 'C',
    supplierLabel: 'Proveedor C',
    sourceBlockRef: 'L13-L17',
    powerValue: {
      value: 1250,
      citation: { lineNumber: 14, rawText: '1.250', verified: false },
    },
    powerUnit: {
      value: 'kW',
      citation: { lineNumber: 14, rawText: 'kW', verified: false },
    },
    powerRating: {
      value: 'COP',
      citation: { lineNumber: 14, rawText: 'COP', verified: false },
    },
    priceAmount: {
      value: 170000,
      citation: { lineNumber: 15, rawText: '170.000', verified: false },
    },
    currency: {
      value: 'EUR',
      citation: { lineNumber: 15, rawText: 'EUR', verified: false },
    },
    deliveryDays: {
      value: 35,
      citation: { lineNumber: 16, rawText: '35 días', verified: false },
    },
    warrantyMonths: {
      value: null,
      citation: { lineNumber: 17, rawText: 'No indicada', verified: false },
    },
    rawBlockText: SAMPLE_RFQ_TEXT.split('\n').slice(12, 17).join('\n'),
  },
  {
    id: 'A2',
    supplierLabel: 'Proveedor A (duplicado)',
    sourceBlockRef: 'L19-L23',
    powerValue: {
      value: 1200,
      citation: { lineNumber: 20, rawText: '1.200', verified: false },
    },
    powerUnit: {
      value: 'kW',
      citation: { lineNumber: 20, rawText: 'kW', verified: false },
    },
    powerRating: {
      value: 'COP',
      citation: { lineNumber: 20, rawText: 'COP', verified: false },
    },
    priceAmount: {
      value: 185000,
      citation: { lineNumber: 21, rawText: '185.000', verified: false },
    },
    currency: {
      value: 'USD',
      citation: { lineNumber: 21, rawText: 'USD', verified: false },
    },
    deliveryDays: {
      value: 21,
      citation: { lineNumber: 22, rawText: '21 días', verified: false },
    },
    warrantyMonths: {
      value: 12,
      citation: { lineNumber: 23, rawText: '12 meses', verified: false },
    },
    rawBlockText: SAMPLE_RFQ_TEXT.split('\n').slice(18, 23).join('\n'),
  },
];
