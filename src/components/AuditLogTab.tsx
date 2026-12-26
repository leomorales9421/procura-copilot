'use client';

import { useMemo, useState } from 'react';
import type { AuditLogEntry, AuditSeverity } from '@/lib/schemas';
import { getSeverityMeta } from '@/lib/ui-format';

interface AuditLogTabProps {
  entries: AuditLogEntry[];
}

type SeverityFilter = 'all' | AuditSeverity;

export function AuditLogTab({ entries }: AuditLogTabProps) {
  const [filter, setFilter] = useState<SeverityFilter>('all');

  const counts = useMemo(() => {
    return {
      all: entries.length,
      blocked: entries.filter((e) => e.severity === 'blocked').length,
      warning: entries.filter((e) => e.severity === 'warning').length,
      info: entries.filter((e) => e.severity === 'info').length,
    };
  }, [entries]);

  const filtered = useMemo(() => {
    if (filter === 'all') return entries;
    return entries.filter((e) => e.severity === filter);
  }, [entries, filter]);

  const tabs: Array<{ key: SeverityFilter; label: string; count: number }> = [
    { key: 'all', label: 'Todas', count: counts.all },
    { key: 'blocked', label: 'Bloqueos', count: counts.blocked },
    { key: 'warning', label: 'Alertas', count: counts.warning },
    { key: 'info', label: 'Info', count: counts.info },
  ];

  return (
    <div className="space-y-4">
      <div className="inline-flex flex-wrap rounded-md border border-zinc-200 bg-zinc-50 p-0.5">
        {tabs.map((tab) => {
          const active = filter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1 text-xs font-medium transition ${
                active
                  ? 'bg-white text-zinc-950 shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              {tab.label}
              <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="overflow-x-auto rounded-md border border-zinc-200">
        <table className="w-full min-w-[700px] border-collapse text-left">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50/70 font-mono text-[10px] font-medium uppercase tracking-wider text-zinc-500">
              <th className="px-3.5 py-2">ID</th>
              <th className="px-3.5 py-2">Regla</th>
              <th className="px-3.5 py-2">Nivel</th>
              <th className="px-3.5 py-2">Oferta</th>
              <th className="px-3.5 py-2">Detalle</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200/70 bg-white">
            {filtered.map((entry) => {
              const sev = getSeverityMeta(entry.severity);
              return (
                <tr key={entry.id} className="align-top text-xs hover:bg-zinc-50/60">
                  <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-[11px] text-zinc-400">
                    {entry.id}
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-[11px] font-medium text-zinc-900">
                    {entry.ruleId}
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-2.5">
                    <span
                      className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-medium tracking-wider ${sev.textClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-[1px] ${sev.indicatorClass}`} />
                      {sev.label}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-[11px] text-zinc-700">
                    {entry.offerId}
                  </td>
                  <td className="px-3.5 py-2.5 text-zinc-700">
                    <p className="leading-relaxed">{entry.message}</p>
                    {entry.evidence && (
                      <code className="mt-1 inline-block rounded-[3px] bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] text-zinc-600">
                        {entry.evidence}
                      </code>
                    )}
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-xs text-zinc-500">
                  No hay eventos registrados con este filtro.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
