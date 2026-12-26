import { ProcurementWorkspace } from '@/components/ProcurementWorkspace';
import {
  DEFAULT_FALLBACK_MODEL,
  DEFAULT_PRIMARY_MODEL,
} from '@/lib/extractor-ai';
import { runProcurementPipeline } from '@/lib/pipeline';
import { DEFAULT_REQUIREMENT, SAMPLE_RFQ_TEXT } from '@/lib/sample-case';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  // Initial SSR render uses deterministic offline mode to avoid token spend on page load
  const initialResult = await runProcurementPipeline({
    rawDocument: SAMPLE_RFQ_TEXT,
    requirement: DEFAULT_REQUIREMENT,
    forceOffline: true,
  });

  const serverConfig = {
    openrouterConfigured: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
    primaryModel: process.env.OPENROUTER_PRIMARY_MODEL?.trim() || DEFAULT_PRIMARY_MODEL,
    fallbackModel: process.env.OPENROUTER_FALLBACK_MODEL?.trim() || DEFAULT_FALLBACK_MODEL,
  };

  return (
    <ProcurementWorkspace initialResult={initialResult} serverConfig={serverConfig} />
  );
}
