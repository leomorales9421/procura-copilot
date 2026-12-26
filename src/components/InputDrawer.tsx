'use client';

import { useEffect } from 'react';
import { FileText, RotateCcw, Sparkles, ShieldCheck, X } from 'lucide-react';
import {
  DEFAULT_REQUIREMENT,
  SAMPLE_COMPACT_RFQ_TEXT,
  SAMPLE_RFQ_TEXT,
} from '@/lib/sample-case';
import type { RfqRequirement } from '@/lib/schemas';

interface InputDrawerProps {
  open: boolean;
  rawDocument: string;
  requirement: RfqRequirement;
  forceOffline: boolean;
  bypassCache: boolean;
  isLoading: boolean;
  serverConfig: {
    openrouterConfigured: boolean;
    primaryModel: string;
    fallbackModel: string;
  };
  onClose: () => void;
  onChangeDocument: (value: string) => void;
  onChangeRequirement: (next: RfqRequirement) => void;
  onChangeForceOffline: (value: boolean) => void;
  onChangeBypassCache: (value: boolean) => void;
  onAnalyze: (overrideDocument?: string, overrideRequirement?: RfqRequirement) => void;
}

export function InputDrawer({
  open,
  rawDocument,
  requirement,
  forceOffline,
  bypassCache,
  isLoading,
  serverConfig,
  onClose,
  onChangeDocument,
  onChangeRequirement,
  onChangeForceOffline,
  onChangeBypassCache,
  onAnalyze,
}: InputDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const eurRate = requirement.exchangeRatesToUsd.EUR ?? requirement.exchangeRatesToUsd.eur ?? 1.1;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <div
        className="fixed inset-0 bg-zinc-950/25 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-zinc-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4">
          <div>
            <h2 className="text-sm font-semibold text-zinc-950">
              Entrada de Cotizaciones y Parámetros
            </h2>
            <p className="text-xs text-zinc-500">
              Edita el texto RFQ, ajusta el mínimo en kW COP o la tasa EUR/USD.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900"
            aria-label="Cerrar panel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="subtle-scroll flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* OpenRouter server status */}
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-xs">
            <div className="flex items-center gap-2 font-medium text-zinc-800">
              {serverConfig.openrouterConfigured ? (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                  OpenRouter configurado en servidor
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3.5 w-3.5 text-zinc-600" />
                  Sin OPENROUTER_API_KEY (modo offline determinístico activo)
                </>
              )}
            </div>
            <p className="mt-1 font-mono text-[11px] text-zinc-500">
              Primario: {serverConfig.primaryModel} · Fallback: {serverConfig.fallbackModel}
            </p>
          </div>

          {/* Presets */}
          <div>
            <span className="mb-2 block text-xs font-medium text-zinc-700">
              Cargar caso de ejemplo
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onChangeDocument(SAMPLE_RFQ_TEXT)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50"
              >
                <FileText className="h-3.5 w-3.5" />
                Caso estructurado (A, B, C, A2)
              </button>
              <button
                type="button"
                onClick={() => onChangeDocument(SAMPLE_COMPACT_RFQ_TEXT)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50"
              >
                <FileText className="h-3.5 w-3.5" />
                Formato compacto
              </button>
            </div>
          </div>

          {/* Document textarea */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="rfq-textarea" className="text-xs font-medium text-zinc-700">
                Texto fuente de cotizaciones
              </label>
              <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                {rawDocument.length.toLocaleString('es-VE')} / 50.000 chars
              </span>
            </div>
            <textarea
              id="rfq-textarea"
              value={rawDocument}
              onChange={(event) => onChangeDocument(event.target.value)}
              rows={13}
              spellCheck={false}
              className="subtle-scroll w-full rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 font-mono text-xs leading-relaxed text-zinc-900 outline-none transition focus:border-zinc-400 focus:bg-white focus:ring-2 focus:ring-zinc-950/5"
            />
          </div>

          {/* Parameters */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="min-power-input" className="mb-1.5 block text-xs font-medium text-zinc-700">
                Potencia mínima (kW COP)
              </label>
              <input
                id="min-power-input"
                type="number"
                min={1}
                step={50}
                value={requirement.minPowerKwCop}
                onChange={(event) => {
                  const val = Number(event.target.value);
                  if (Number.isFinite(val) && val > 0) {
                    onChangeRequirement({ ...requirement, minPowerKwCop: val });
                  }
                }}
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs text-zinc-900 tabular-nums outline-none transition focus:border-zinc-400 focus:ring-2 focus:ring-zinc-950/5"
              />
            </div>

            <div>
              <label htmlFor="eur-rate-input" className="mb-1.5 block text-xs font-medium text-zinc-700">
                Tasa 1 EUR → USD
              </label>
              <input
                id="eur-rate-input"
                type="number"
                min={0.01}
                step={0.01}
                value={eurRate}
                onChange={(event) => {
                  const val = Number(event.target.value);
                  if (Number.isFinite(val) && val > 0) {
                    onChangeRequirement({
                      ...requirement,
                      exchangeRatesToUsd: {
                        ...requirement.exchangeRatesToUsd,
                        USD: 1,
                        EUR: val,
                      },
                    });
                  }
                }}
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs text-zinc-900 tabular-nums outline-none transition focus:border-zinc-400 focus:ring-2 focus:ring-zinc-950/5"
              />
            </div>
          </div>

          {/* Options */}
          <div className="space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50/60 p-3.5">
            <label className="flex cursor-pointer items-center gap-2.5 text-xs text-zinc-700">
              <input
                type="checkbox"
                checked={requirement.requireWarranty}
                onChange={(event) =>
                  onChangeRequirement({ ...requirement, requireWarranty: event.target.checked })
                }
                className="h-3.5 w-3.5 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900"
              />
              Exigir garantía (marca faltante si no se indica)
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 text-xs text-zinc-700">
              <input
                type="checkbox"
                checked={forceOffline}
                onChange={(event) => onChangeForceOffline(event.target.checked)}
                className="h-3.5 w-3.5 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900"
              />
              Forzar modo offline determinístico (sin consumir tokens)
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 text-xs text-zinc-700">
              <input
                type="checkbox"
                checked={bypassCache}
                onChange={(event) => onChangeBypassCache(event.target.checked)}
                className="h-3.5 w-3.5 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900"
              />
              Ignorar caché SHA-256 en la próxima ejecución
            </label>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-zinc-200 bg-zinc-50/70 px-6 py-3.5">
          <button
            type="button"
            onClick={() => {
              onChangeDocument(SAMPLE_RFQ_TEXT);
              onChangeRequirement(DEFAULT_REQUIREMENT);
              onAnalyze(SAMPLE_RFQ_TEXT, DEFAULT_REQUIREMENT);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restaurar caso base
          </button>

          <button
            type="button"
            disabled={isLoading}
            onClick={() => onAnalyze()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-4 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? 'Analizando...' : 'Ejecutar análisis'}
          </button>
        </div>
      </aside>
    </div>
  );
}
