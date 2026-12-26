'use client';

import { RefreshCw, SlidersHorizontal } from 'lucide-react';
import type { ExecutionTelemetry, RfqRequirement } from '@/lib/schemas';
import { formatCostUsd, formatNumberEs } from '@/lib/ui-format';

interface HeaderBarProps {
  requirement: RfqRequirement;
  telemetry: ExecutionTelemetry;
  isLoading: boolean;
  onOpenDrawer: () => void;
  onReanalyze: () => void;
}

export function HeaderBar({
  requirement,
  telemetry,
  isLoading,
  onOpenDrawer,
  onReanalyze,
}: HeaderBarProps) {
  const eurRate = requirement.exchangeRatesToUsd.EUR ?? requirement.exchangeRatesToUsd.eur ?? 1.1;
  const isAi = telemetry.mode === 'openrouter';

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-zinc-950 text-white">
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
              <path d="M12 12l8-4.5" />
              <path d="M12 12v9" />
              <path d="M12 12L4 7.5" />
            </svg>
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight text-zinc-950">
              Procura Copilot
            </h1>
            <p className="text-[11px] text-zinc-500 tabular-nums">
              {requirement.equipmentName} · Mín. {formatNumberEs(requirement.minPowerKwCop)} kW COP ·
              1 EUR = {formatNumberEs(eurRate)} USD
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="hidden items-center divide-x divide-zinc-200 font-mono text-[11px] text-zinc-600 md:flex">
            <span className="inline-flex items-center gap-1.5 pr-3 text-zinc-900">
              <span
                className={`h-1.5 w-1.5 rounded-[1px] ${
                  isAi ? 'bg-emerald-600' : 'bg-zinc-400'
                }`}
              />
              {isAi ? telemetry.modelUsed : 'offline-deterministic'}
            </span>
            <span className="px-3 tabular-nums">{telemetry.latencyMs}ms</span>
            <span className="px-3 tabular-nums">{formatCostUsd(telemetry.estimatedCostUsd)}</span>
            {telemetry.cacheHit && (
              <span className="pl-3 font-medium uppercase tracking-wide text-emerald-700">
                cache
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenDrawer}
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Editar entrada
            </button>

            <button
              type="button"
              onClick={onReanalyze}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 rounded-md bg-zinc-950 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              {isLoading ? 'Analizando...' : 'Re-analizar'}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
