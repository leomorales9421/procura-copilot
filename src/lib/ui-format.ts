import type { AuditSeverity, OfferStatus, SourceCitation } from './schemas';

export interface SelectedCitation {
  offerId: string;
  fieldLabel: string;
  displayValue: string;
  citation: SourceCitation;
}

export function formatNumberEs(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const hasDecimals = value % 1 !== 0;
  return value.toLocaleString('es-VE', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  });
}

export function formatUsdEs(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return 'N/A';
  return `USD ${formatNumberEs(Math.round(value * 100) / 100)}`;
}

export function formatCostUsd(cost: number): string {
  if (!Number.isFinite(cost) || cost <= 0) return '$0';
  if (cost < 0.0001) return '<$0.0001';
  return `$${cost.toFixed(4)}`;
}

export interface StatusMeta {
  label: string;
  shortLabel: string;
  textClass: string;
  indicatorClass: string;
}

export function getStatusMeta(status: OfferStatus): StatusMeta {
  switch (status) {
    case 'ELIGIBLE_COMPLETE':
      return {
        label: 'Elegible',
        shortLabel: 'Elegible',
        textClass: 'text-emerald-800',
        indicatorClass: 'bg-emerald-600',
      };
    case 'ELIGIBLE_WITH_GAPS':
      return {
        label: 'Comparable · Falta dato',
        shortLabel: 'Con alerta',
        textClass: 'text-amber-800',
        indicatorClass: 'bg-amber-500',
      };
    case 'NEEDS_CLARIFICATION':
      return {
        label: 'No comparable · Aclarar',
        shortLabel: 'Aclaración',
        textClass: 'text-orange-800',
        indicatorClass: 'bg-orange-600',
      };
    case 'DISQUALIFIED':
      return {
        label: 'Descalificada',
        shortLabel: 'Descalificada',
        textClass: 'text-rose-800',
        indicatorClass: 'bg-rose-600',
      };
    case 'DUPLICATE_EXCLUDED':
      return {
        label: 'Duplicado excluido',
        shortLabel: 'Duplicado',
        textClass: 'text-zinc-500',
        indicatorClass: 'bg-zinc-400',
      };
  }
}

export interface SeverityMeta {
  label: string;
  textClass: string;
  indicatorClass: string;
}

export function getSeverityMeta(severity: AuditSeverity): SeverityMeta {
  switch (severity) {
    case 'blocked':
      return {
        label: 'BLOQUEO',
        textClass: 'text-rose-700',
        indicatorClass: 'bg-rose-600',
      };
    case 'warning':
      return {
        label: 'ALERTA',
        textClass: 'text-amber-700',
        indicatorClass: 'bg-amber-500',
      };
    case 'info':
      return {
        label: 'INFO',
        textClass: 'text-zinc-600',
        indicatorClass: 'bg-zinc-400',
      };
  }
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
