'use client';

import { useEffect, useMemo, useRef } from 'react';
import type { SelectedCitation } from '@/lib/ui-format';

interface SourceInspectorProps {
  rawDocument: string;
  selectedCitation: SelectedCitation | null;
}

function renderHighlightedLine(lineText: string, needle: string) {
  if (!needle.trim()) return lineText || ' ';
  const idx = lineText.indexOf(needle);
  const effectiveIdx =
    idx !== -1 ? idx : lineText.toLowerCase().indexOf(needle.toLowerCase());

  if (effectiveIdx === -1) return lineText || ' ';

  const before = lineText.slice(0, effectiveIdx);
  const match = lineText.slice(effectiveIdx, effectiveIdx + needle.length);
  const after = lineText.slice(effectiveIdx + needle.length);

  return (
    <>
      {before}
      <mark className="rounded-[2px] bg-amber-200/80 px-0.5 font-semibold text-zinc-950">
        {match}
      </mark>
      {after}
    </>
  );
}

export function SourceInspector({
  rawDocument,
  selectedCitation,
}: SourceInspectorProps) {
  const lineRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  const lines = useMemo(
    () => rawDocument.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n'),
    [rawDocument]
  );

  useEffect(() => {
    if (!selectedCitation) return;
    const target = lineRefs.current.get(selectedCitation.citation.lineNumber);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [selectedCitation]);

  return (
    <aside className="flex h-full min-h-[340px] flex-col overflow-hidden rounded-md border border-zinc-200 bg-white">
      <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
        <h2 className="text-sm font-semibold text-zinc-950">Fuente original</h2>

        {selectedCitation && (
          <span
            className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-medium tracking-wider ${
              selectedCitation.citation.verified ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-[1px] ${
                selectedCitation.citation.verified ? 'bg-emerald-600' : 'bg-rose-600'
              }`}
            />
            {selectedCitation.citation.verified ? 'VERIFICADO' : 'NO VERIFICADO'}
          </span>
        )}
      </div>

      {selectedCitation ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50/70 px-4 py-2 text-[11px] text-zinc-600">
          <span>
            <strong className="text-zinc-900">{selectedCitation.offerId}</strong> ·{' '}
            {selectedCitation.fieldLabel}
          </span>
          <span className="font-mono text-[10px] text-zinc-500 tabular-nums">
            L{selectedCitation.citation.lineNumber} · &quot;{selectedCitation.citation.rawText}&quot;
          </span>
        </div>
      ) : (
        <div className="border-b border-zinc-200 bg-zinc-50/50 px-4 py-2 text-[11px] text-zinc-500">
          Selecciona un campo de la tabla para resaltar su línea exacta.
        </div>
      )}

      <div className="subtle-scroll max-h-[380px] flex-1 overflow-auto font-mono text-[11px] leading-6">
        {lines.map((lineText, idx) => {
          const lineNumber = idx + 1;
          const isHighlighted = selectedCitation?.citation.lineNumber === lineNumber;

          return (
            <div
              key={lineNumber}
              ref={(el) => {
                if (el) {
                  lineRefs.current.set(lineNumber, el);
                } else {
                  lineRefs.current.delete(lineNumber);
                }
              }}
              className={`flex transition ${
                isHighlighted
                  ? 'border-l-2 border-zinc-900 bg-zinc-100/90 text-zinc-950'
                  : 'border-l-2 border-transparent text-zinc-600'
              }`}
            >
              <span className="w-9 shrink-0 select-none border-r border-zinc-200/80 pr-2 text-right text-[10px] text-zinc-400 tabular-nums">
                {String(lineNumber).padStart(2, '0')}
              </span>
              <span className="whitespace-pre-wrap break-words px-3">
                {isHighlighted && selectedCitation
                  ? renderHighlightedLine(lineText, selectedCitation.citation.rawText)
                  : lineText || ' '}
              </span>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
