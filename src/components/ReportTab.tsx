'use client';

import { useState } from 'react';
import { Check, Copy, Download, FileJson, FileText } from 'lucide-react';
import type { AnalysisResult } from '@/lib/schemas';
import { downloadTextFile, formatCostUsd } from '@/lib/ui-format';

interface ReportTabProps {
  result: AnalysisResult;
}

export function ReportTab({ result }: ReportTabProps) {
  const [copied, setCopied] = useState(false);
  const { telemetry } = result;

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(result.markdownReport);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownloadMd = () => {
    downloadTextFile(
      `procura-reporte-${telemetry.executionId.slice(0, 8)}.md`,
      result.markdownReport,
      'text/markdown;charset=utf-8'
    );
  };

  const handleDownloadJson = () => {
    downloadTextFile(
      `procura-auditoria-${telemetry.executionId.slice(0, 8)}.json`,
      JSON.stringify(result, null, 2),
      'application/json;charset=utf-8'
    );
  };

  const telemetryItems = [
    { label: 'executionId', value: telemetry.executionId.slice(0, 13) + '…' },
    { label: 'promptVersion', value: telemetry.promptVersion },
    { label: 'mode', value: telemetry.mode },
    { label: 'modelUsed', value: telemetry.modelUsed },
    {
      label: 'tokens (in / out)',
      value: `${telemetry.promptTokens} / ${telemetry.completionTokens}`,
    },
    { label: 'costo estimado', value: formatCostUsd(telemetry.estimatedCostUsd) },
    { label: 'latencia', value: `${telemetry.latencyMs} ms` },
    { label: 'cacheHit', value: telemetry.cacheHit ? 'true' : 'false' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-zinc-950">Reporte Ejecutivo y Auditoría</h3>
          <p className="text-xs text-zinc-500">
            Exportación reproducible en Markdown o JSON completo con trazabilidad y telemetría.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Copiado
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copiar Markdown
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadMd}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
          >
            <FileText className="h-3.5 w-3.5" />
            Descargar .md
          </button>

          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 rounded-md bg-zinc-950 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800"
          >
            <FileJson className="h-3.5 w-3.5" />
            <Download className="h-3 w-3" />
            Auditoría .json
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 divide-y divide-zinc-200 rounded-md border border-zinc-200 bg-zinc-50/70 sm:grid-cols-4 sm:divide-x">
        {telemetryItems.map((item) => (
          <div key={item.label} className="px-3.5 py-2.5">
            <div className="font-mono text-[10px] uppercase tracking-wide text-zinc-400">
              {item.label}
            </div>
            <div className="mt-0.5 truncate font-mono text-xs font-medium text-zinc-800 tabular-nums">
              {item.value}
            </div>
          </div>
        ))}
      </div>

      <pre className="subtle-scroll max-h-[420px] overflow-auto rounded-md border border-zinc-200 bg-zinc-950 p-4 font-mono text-[11px] leading-relaxed text-zinc-200">
        {result.markdownReport}
      </pre>
    </div>
  );
}
