import type {
  AnalysisResult,
  EvaluatedOffer,
  RfqRequirement,
  SupplierDraft,
} from './schemas';

const STATUS_LABELS_ES: Record<EvaluatedOffer['status'], string> = {
  ELIGIBLE_COMPLETE: 'Elegible completa',
  ELIGIBLE_WITH_GAPS: 'Comparable con alertas',
  NEEDS_CLARIFICATION: 'Requiere aclaración',
  DISQUALIFIED: 'Descalificada',
  DUPLICATE_EXCLUDED: 'Duplicado excluido',
};

function formatNumberEs(value: number): string {
  return value.toLocaleString('es-VE', {
    minimumFractionDigits: value % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  });
}

export function buildSupplierDrafts(
  evaluatedOffers: EvaluatedOffer[],
  requirement: RfqRequirement
): SupplierDraft[] {
  const drafts: SupplierDraft[] = [];

  for (const entry of evaluatedOffers) {
    if (entry.status === 'DUPLICATE_EXCLUDED' || entry.status === 'DISQUALIFIED') {
      continue;
    }

    const clarifications: string[] = [];
    const { offer } = entry;

    const unit = offer.powerUnit.value?.trim().toUpperCase();
    const rating = offer.powerRating.value?.trim().toUpperCase();
    const hasPowerMismatch = unit !== 'KW' || rating !== 'COP';

    if (offer.powerValue.value === null || !unit || !rating) {
      clarifications.push(
        `Confirmar potencia continua certificada en kW COP (ISO 8528-1) para cubrir el mínimo de ${formatNumberEs(requirement.minPowerKwCop)} kW COP.`
      );
    } else if (hasPowerMismatch) {
      clarifications.push(
        `La oferta indica ${formatNumberEs(offer.powerValue.value)} ${offer.powerUnit.value} ${offer.powerRating.value}. Favor confirmar por escrito la potencia continua certificada en kW COP según ISO 8528-1 (incluyendo factor de potencia nominal y ficha técnica del fabricante). No asumimos equivalencias desde kVA ni régimen ${offer.powerRating.value}.`
      );
    }

    if (entry.missingFields.includes('warrantyMonths')) {
      clarifications.push(
        'Indicar el plazo de garantía en meses (o en horas de operación, lo que ocurra primero), alcance de cobertura y exclusiones.'
      );
    }

    if (entry.missingFields.includes('deliveryDays')) {
      clarifications.push(
        'Confirmar el plazo estimado de entrega en días calendario desde la emisión de la orden de compra.'
      );
    }

    if (offer.priceAmount.value === null || offer.currency.value === null) {
      clarifications.push('Confirmar precio total y moneda de cotización.');
    } else if (entry.priceNormalizedUsd === null && offer.currency.value) {
      clarifications.push(
        `Confirmar si es posible presentar la cotización en ${requirement.baseCurrency} o indicar la referencia cambiaria aplicable para ${offer.currency.value}.`
      );
    }

    if (clarifications.length === 0) {
      continue;
    }

    const bulletLines = clarifications.map((item, idx) => `${idx + 1}. ${item}`).join('\n');
    const summaryLine =
      offer.powerValue.value && offer.powerUnit.value && offer.powerRating.value
        ? `Respecto a su cotización de ${offer.id} (${formatNumberEs(offer.powerValue.value)} ${offer.powerUnit.value} ${offer.powerRating.value}),`
        : `Respecto a su cotización de ${offer.id},`;

    const body = [
      `Estimado equipo de ${offer.supplierLabel},`,
      '',
      `Gracias por enviarnos su propuesta para el requerimiento de ${requirement.equipmentName} (mínimo ${formatNumberEs(requirement.minPowerKwCop)} kW COP).`,
      '',
      `${summaryLine} para completar la evaluación técnica y comercial en igualdad de condiciones necesitamos aclarar los siguientes puntos:`,
      '',
      bulletLines,
      '',
      'Quedamos atentos a su confirmación por escrito junto con la ficha técnica correspondiente.',
      '',
      'Saludos,',
      'Equipo de Procura',
    ].join('\n');

    drafts.push({
      offerId: offer.id,
      supplierLabel: offer.supplierLabel,
      subject: `Aclaración técnica/comercial — Oferta ${offer.id} (${requirement.equipmentName} ≥ ${formatNumberEs(requirement.minPowerKwCop)} kW COP)`,
      body,
      requiredClarifications: clarifications,
      status: 'DRAFT_ONLY',
      sendingSupported: false,
    });
  }

  return drafts;
}

export function generateMarkdownReport(
  result: Omit<AnalysisResult, 'markdownReport'>
): string {
  const { requirement, evaluatedOffers, auditLog, drafts, summary, telemetry } = result;
  const fxSummary = Object.entries(requirement.exchangeRatesToUsd)
    .filter(([currency]) => currency.toUpperCase() !== 'USD')
    .map(([currency, rate]) => `1 ${currency.toUpperCase()} = ${rate} USD`)
    .join(' · ');

  const tableRows = evaluatedOffers.map((entry) => {
    const { offer } = entry;
    const powerLabel =
      offer.powerValue.value !== null && offer.powerUnit.value && offer.powerRating.value
        ? `${formatNumberEs(offer.powerValue.value)} ${offer.powerUnit.value} ${offer.powerRating.value}`
        : 'Incompleta';
    const origPrice =
      offer.priceAmount.value !== null && offer.currency.value
        ? `${offer.currency.value} ${formatNumberEs(offer.priceAmount.value)}`
        : 'No indicado';
    const usdPrice =
      entry.priceNormalizedUsd !== null
        ? `USD ${formatNumberEs(entry.priceNormalizedUsd)}`
        : 'N/A';
    const delivery =
      offer.deliveryDays.value !== null ? `${offer.deliveryDays.value} días` : 'No indicado';
    const warranty =
      offer.warrantyMonths.value !== null ? `${offer.warrantyMonths.value} meses` : 'No indicada';
    const rankStr = entry.rank !== null ? `#${entry.rank}` : '—';
    const statusLabel = entry.duplicateOfOfferId
      ? `${STATUS_LABELS_ES[entry.status]} (de ${entry.duplicateOfOfferId})`
      : STATUS_LABELS_ES[entry.status];

    return `| ${offer.id} | ${rankStr} | ${powerLabel} | ${origPrice} | ${usdPrice} | ${delivery} | ${warranty} | ${statusLabel} |`;
  });

  const blockedSection = evaluatedOffers
    .filter((e) => e.blockingReasons.length > 0 && e.status !== 'DUPLICATE_EXCLUDED')
    .map((e) => `- **Oferta ${e.offer.id} (${e.status}):** ${e.blockingReasons.join(' ')}`)
    .join('\n');

  const duplicateSection = evaluatedOffers
    .filter((e) => e.status === 'DUPLICATE_EXCLUDED')
    .map(
      (e) =>
        `- **Oferta ${e.offer.id}:** Excluida como duplicado exacto de **${e.duplicateOfOfferId}** (SHA-256: \`${e.canonicalSpecHash.slice(0, 12)}...\`).`
    )
    .join('\n');

  const auditLines = auditLog
    .map(
      (entry) =>
        `- [${entry.severity.toUpperCase()}] \`${entry.ruleId}\` (${entry.offerId}): ${entry.message}`
    )
    .join('\n');

  const draftBlocks = drafts
    .map(
      (d) =>
        `### Proveedor ${d.offerId} — BORRADOR (NO ENVIADO)\n**Asunto:** ${d.subject}\n\n\`\`\`text\n${d.body}\n\`\`\``
    )
    .join('\n\n');

  return [
    `# Reporte Ejecutivo de Análisis de Procura`,
    '',
    `- **Requerimiento:** ${requirement.equipmentName} (mínimo **${formatNumberEs(requirement.minPowerKwCop)} kW COP**)`,
    `- **Moneda base:** ${requirement.baseCurrency}${fxSummary ? ` (${fxSummary})` : ''}`,
    `- **Modo de ejecución:** \`${telemetry.mode}\` (\`${telemetry.modelUsed}\`, prompt \`${telemetry.promptVersion}\`)`,
    `- **Ejecución ID:** \`${telemetry.executionId}\` · Latencia: ${telemetry.latencyMs} ms · Costo estimado: $${telemetry.estimatedCostUsd.toFixed(6)} USD`,
    '',
    `## Resumen y Recomendación`,
    `- Ofertas recibidas: **${summary.totalReceived}**`,
    `- Comparables válidas: **${summary.comparableCount}** (${summary.eligibleCompleteCount} completas, ${summary.eligibleWithGapsCount} con alertas)`,
    `- Requieren aclaración: **${summary.needsClarificationCount}**`,
    `- Descalificadas: **${summary.disqualifiedCount}**`,
    `- Duplicados excluidos: **${summary.duplicateCount}**`,
    '',
    `> **Recomendación:** ${summary.recommendation}`,
    '',
    `## Tabla Comparativa`,
    '| Oferta | Rank | Potencia | Precio Original | Equiv. USD | Entrega | Garantía | Estado |',
    '| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |',
    ...tableRows,
    '',
    ...(blockedSection ? [`## Bloqueos Técnicos y Aclaraciones`, blockedSection, ''] : []),
    ...(duplicateSection ? [`## Duplicados Detectados`, duplicateSection, ''] : []),
    `## Bitácora de Decisiones (Audit Log)`,
    auditLines,
    '',
    `## Borradores de Consulta (Solo borrador — envío deshabilitado)`,
    draftBlocks || '_No se requieren aclaraciones adicionales._',
    '',
  ].join('\n');
}
