'use client';

import { useState } from 'react';
import type { AnalysisResult, RfqRequirement } from '@/lib/schemas';
import { formatNumberEs, type SelectedCitation } from '@/lib/ui-format';
import { AuditLogTab } from './AuditLogTab';
import { ComparisonTable } from './ComparisonTable';
import { DraftsTab } from './DraftsTab';
import { HeaderBar } from './HeaderBar';
import { InputDrawer } from './InputDrawer';
import { KpiSummary } from './KpiSummary';
import { ReportTab } from './ReportTab';
import { SourceInspector } from './SourceInspector';

type BottomTabKey = 'audit' | 'drafts' | 'report';

interface ProcurementWorkspaceProps {
  initialResult: AnalysisResult;
  serverConfig: {
    openrouterConfigured: boolean;
    primaryModel: string;
    fallbackModel: string;
  };
}

function pickInitialCitation(result: AnalysisResult): SelectedCitation | null {
  const preferredOffer =
    result.evaluatedOffers.find((e) => e.status === 'NEEDS_CLARIFICATION') ??
    result.evaluatedOffers[0];

  if (!preferredOffer) return null;
  const { offer } = preferredOffer;
  const citation = offer.powerValue.citation ?? offer.powerUnit.citation;
  if (!citation) return null;

  const displayValue =
    offer.powerValue.value !== null && offer.powerUnit.value && offer.powerRating.value
      ? `${formatNumberEs(offer.powerValue.value)} ${offer.powerUnit.value} ${offer.powerRating.value}`
      : citation.rawText;

  return {
    offerId: offer.id,
    fieldLabel: 'Potencia',
    displayValue,
    citation,
  };
}

export function ProcurementWorkspace({
  initialResult,
  serverConfig,
}: ProcurementWorkspaceProps) {
  const [result, setResult] = useState<AnalysisResult>(initialResult);
  const [rawDocument, setRawDocument] = useState<string>(initialResult.rawDocument);
  const [requirement, setRequirement] = useState<RfqRequirement>(initialResult.requirement);
  const [forceOffline, setForceOffline] = useState<boolean>(false);
  const [bypassCache, setBypassCache] = useState<boolean>(false);
  const [selectedCitation, setSelectedCitation] = useState<SelectedCitation | null>(() =>
    pickInitialCitation(initialResult)
  );
  const [activeTab, setActiveTab] = useState<BottomTabKey>('audit');
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const runAnalyze = async (
    overrideDocument?: string,
    overrideRequirement?: RfqRequirement
  ) => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          rawDocument: overrideDocument ?? rawDocument,
          requirement: overrideRequirement ?? requirement,
          forceOffline,
          bypassCache,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | AnalysisResult
        | { error?: { message?: string } }
        | null;

      if (!response.ok || !payload || !('evaluatedOffers' in payload)) {
        const msg =
          payload && 'error' in payload && payload.error?.message
            ? payload.error.message
            : 'No se pudo completar el análisis. Revisa el formato del documento.';
        setErrorMessage(msg);
        return;
      }

      setResult(payload);
      setSelectedCitation(pickInitialCitation(payload));
      setDrawerOpen(false);
    } catch {
      setErrorMessage('Error de conexión con el servidor al ejecutar el análisis.');
    } finally {
      setIsLoading(false);
    }
  };

  const tabs: Array<{
    key: BottomTabKey;
    label: string;
    count?: number;
  }> = [
    {
      key: 'audit',
      label: 'Bitácora de Decisiones',
      count: result.auditLog.length,
    },
    {
      key: 'drafts',
      label: 'Borradores de Consulta',
      count: result.drafts.length,
    },
    {
      key: 'report',
      label: 'Reporte Ejecutivo',
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAFAFA] pb-12">
      <HeaderBar
        requirement={result.requirement}
        telemetry={result.telemetry}
        isLoading={isLoading}
        onOpenDrawer={() => setDrawerOpen(true)}
        onReanalyze={() => runAnalyze()}
      />

      <main className="mx-auto max-w-[1400px] space-y-5 px-4 pt-5 sm:px-6 lg:px-8">
        {errorMessage && (
          <div className="flex items-start justify-between gap-3 rounded-md border border-zinc-200 border-l-2 border-l-rose-600 bg-white px-4 py-2.5 text-xs text-zinc-700">
            <div>
              <span className="mr-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-rose-700">
                Error
              </span>
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 hover:text-zinc-900"
            >
              Cerrar
            </button>
          </div>
        )}

        <KpiSummary summary={result.summary} telemetry={result.telemetry} />

        <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <div className="xl:col-span-8">
            <ComparisonTable
              offers={result.evaluatedOffers}
              selectedCitation={selectedCitation}
              onSelectCitation={setSelectedCitation}
            />
          </div>
          <div className="xl:col-span-4">
            <SourceInspector
              rawDocument={result.rawDocument}
              selectedCitation={selectedCitation}
            />
          </div>
        </section>

        <section className="overflow-hidden rounded-md border border-zinc-200 bg-white">
          <div className="flex flex-wrap items-center gap-1 border-b border-zinc-200 bg-zinc-50/70 px-3">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium transition ${
                    isActive
                      ? 'border-zinc-950 text-zinc-950'
                      : 'border-transparent text-zinc-500 hover:text-zinc-800'
                  }`}
                >
                  {tab.label}
                  {tab.count !== undefined && (
                    <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                      ({tab.count})
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="p-4 sm:p-5">
            {activeTab === 'audit' && <AuditLogTab entries={result.auditLog} />}
            {activeTab === 'drafts' && <DraftsTab drafts={result.drafts} />}
            {activeTab === 'report' && <ReportTab result={result} />}
          </div>
        </section>
      </main>

      <InputDrawer
        open={drawerOpen}
        rawDocument={rawDocument}
        requirement={requirement}
        forceOffline={forceOffline}
        bypassCache={bypassCache}
        isLoading={isLoading}
        serverConfig={serverConfig}
        onClose={() => setDrawerOpen(false)}
        onChangeDocument={setRawDocument}
        onChangeRequirement={setRequirement}
        onChangeForceOffline={setForceOffline}
        onChangeBypassCache={setBypassCache}
        onAnalyze={runAnalyze}
      />
    </div>
  );
}
