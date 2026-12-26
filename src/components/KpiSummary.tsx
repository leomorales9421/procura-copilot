'use client';

import type { AnalysisSummary, ExecutionTelemetry } from '@/lib/schemas';

interface KpiSummaryProps {
  summary: AnalysisSummary;
  telemetry: ExecutionTelemetry;
}

export function KpiSummary({ summary, telemetry }: KpiSummaryProps) {
  const metrics = [
    {
      label: 'RECIBIDAS',
      value: summary.totalReceived,
      detail: 'Cotizaciones procesadas',
    },
    {
      label: 'COMPARABLES kW COP',
      value: summary.comparableCount,
      detail: `${summary.eligibleCompleteCount} completa · ${summary.eligibleWithGapsCount} con alerta`,
    },
    {
      label: 'ACLARACIÓN REQUERIDA',
      value: summary.needsClarificationCount,
      detail: 'Sin equivalencia asumida',
    },
    {
      label: 'DUPLICADOS EXCLUIDOS',
      value: summary.duplicateCount,
      detail: 'Huella SHA-256 canónica',
    },
  ];

  return (
    <section className="space-y-3">
      {telemetry.fallbackTriggered && telemetry.fallbackReason && (
        <div className="rounded-md border border-zinc-200 border-l-2 border-l-amber-600 bg-white px-4 py-2.5 text-xs text-zinc-700">
          <span className="mr-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-700">
            Fallback
          </span>
          <span>{telemetry.fallbackReason}</span>
        </div>
      )}

      <div className="overflow-hidden rounded-md border border-zinc-200 bg-white">
        <div className="grid grid-cols-2 divide-y divide-zinc-200 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          {metrics.map((metric) => (
            <div key={metric.label} className="px-5 py-4">
              <div className="font-mono text-[10px] font-medium tracking-wider text-zinc-500">
                {metric.label}
              </div>
              <div className="mt-1.5 text-2xl font-medium tracking-tight text-zinc-950 tabular-nums">
                {metric.value}
              </div>
              <div className="mt-0.5 text-[11px] text-zinc-500">{metric.detail}</div>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-1 border-t border-zinc-200 bg-zinc-50/70 px-5 py-3 sm:flex-row sm:items-baseline sm:gap-3">
          <span className="shrink-0 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            Conclusión
          </span>
          <p className="text-[13px] leading-relaxed text-zinc-800">{summary.recommendation}</p>
        </div>
      </div>
    </section>
  );
}
