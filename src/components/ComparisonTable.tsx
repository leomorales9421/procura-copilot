'use client';

import type { EvaluatedOffer, SourceCitation } from '@/lib/schemas';
import {
  formatNumberEs,
  formatUsdEs,
  getStatusMeta,
  type SelectedCitation,
} from '@/lib/ui-format';

interface ComparisonTableProps {
  offers: EvaluatedOffer[];
  selectedCitation: SelectedCitation | null;
  onSelectCitation: (item: SelectedCitation) => void;
}

function CitationCell({
  offerId,
  fieldLabel,
  displayValue,
  secondary,
  citation,
  isSelected,
  onSelect,
  tone = 'default',
}: {
  offerId: string;
  fieldLabel: string;
  displayValue: string;
  secondary?: string;
  citation: SourceCitation | null;
  isSelected: boolean;
  onSelect: (item: SelectedCitation) => void;
  tone?: 'default' | 'warning' | 'muted';
}) {
  const toneClass =
    tone === 'warning'
      ? 'text-orange-800'
      : tone === 'muted'
        ? 'text-zinc-500'
        : 'text-zinc-900';

  if (!citation) {
    return (
      <div className="text-xs">
        <div className={`font-medium tabular-nums ${toneClass}`}>{displayValue}</div>
        {secondary && <div className="font-mono text-[10px] text-zinc-500">{secondary}</div>}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onSelect({ offerId, fieldLabel, displayValue, citation })}
      className={`group -mx-1.5 -my-1 flex flex-col items-start rounded-md px-1.5 py-1 text-left transition ${
        isSelected
          ? 'bg-zinc-100 ring-1 ring-zinc-900/20'
          : 'hover:bg-zinc-100/70'
      }`}
    >
      <span className={`inline-flex items-center gap-1.5 text-xs font-medium tabular-nums ${toneClass}`}>
        {displayValue}
        {!citation.verified && (
          <span
            className="h-1.5 w-1.5 rounded-[1px] bg-rose-600"
            aria-label="Cita no verificada"
          />
        )}
      </span>
      <span
        className={`font-mono text-[10px] transition ${
          isSelected
            ? 'text-zinc-700'
            : 'text-zinc-400 group-hover:text-zinc-600'
        }`}
      >
        {secondary ? `${secondary} · ` : ''}L{citation.lineNumber}
      </span>
    </button>
  );
}

export function ComparisonTable({
  offers,
  selectedCitation,
  onSelectCitation,
}: ComparisonTableProps) {
  const isFieldSelected = (offerId: string, fieldLabel: string) =>
    selectedCitation?.offerId === offerId && selectedCitation?.fieldLabel === fieldLabel;

  return (
    <div className="overflow-hidden rounded-md border border-zinc-200 bg-white">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-zinc-200 px-4 py-3">
        <h2 className="text-sm font-semibold text-zinc-950">
          Comparativo Técnico y Comercial
        </h2>
        <span className="font-mono text-[10px] text-zinc-400">
          Clic en cualquier celda con línea (L#) para inspeccionar fuente
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] border-collapse text-left">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50/70 font-mono text-[10px] font-medium uppercase tracking-wider text-zinc-500">
              <th className="px-4 py-2.5">Oferta</th>
              <th className="px-4 py-2.5">Potencia</th>
              <th className="px-4 py-2.5">Precio orig.</th>
              <th className="px-4 py-2.5">Equiv. USD</th>
              <th className="px-4 py-2.5">Entrega</th>
              <th className="px-4 py-2.5">Garantía</th>
              <th className="px-4 py-2.5">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200/70">
            {offers.map((entry) => {
              const { offer } = entry;
              const statusMeta = getStatusMeta(entry.status);
              const isDuplicate = entry.status === 'DUPLICATE_EXCLUDED';
              const hasPowerMismatch = entry.blockingReasons.some(
                (reason) =>
                  reason.toLowerCase().includes('potencia ofertada') ||
                  reason.toLowerCase().includes('inferior al mínimo')
              );

              const powerLabel =
                offer.powerValue.value !== null &&
                offer.powerUnit.value &&
                offer.powerRating.value
                  ? `${formatNumberEs(offer.powerValue.value)} ${offer.powerUnit.value} ${offer.powerRating.value}`
                  : offer.powerValue.value !== null && offer.powerUnit.value
                    ? `${formatNumberEs(offer.powerValue.value)} ${offer.powerUnit.value} (régimen N/D)`
                    : 'Incompleta';

              const priceLabel =
                offer.priceAmount.value !== null && offer.currency.value
                  ? `${offer.currency.value} ${formatNumberEs(offer.priceAmount.value)}`
                  : offer.currency.value
                    ? `${offer.currency.value} (monto N/D)`
                    : offer.priceAmount.value !== null
                      ? `${formatNumberEs(offer.priceAmount.value)} (moneda N/D)`
                      : 'No indicado';

              const deliveryLabel =
                offer.deliveryDays.value !== null
                  ? `${offer.deliveryDays.value} días`
                  : 'No indicado';

              const warrantyLabel =
                offer.warrantyMonths.value !== null
                  ? `${offer.warrantyMonths.value} meses`
                  : 'No indicada';

              const details = [...entry.blockingReasons, ...entry.warnings];

              return (
                <tr
                  key={offer.id}
                  className={`align-top transition ${
                    isDuplicate
                      ? 'bg-zinc-50/60 opacity-55'
                      : 'hover:bg-zinc-50/50'
                  }`}
                >
                  {/* Oferta */}
                  <td className="px-4 py-3">
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 font-mono text-[11px] font-semibold text-zinc-900">
                        {offer.id}
                      </span>
                      <div>
                        <div className="flex items-center gap-2 text-xs font-medium text-zinc-900">
                          {offer.supplierLabel}
                          {entry.rank !== null && (
                            <span className="font-mono text-[10px] font-semibold text-zinc-500">
                              #{String(entry.rank).padStart(2, '0')}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 font-mono text-[10px] text-zinc-400">
                          {entry.canonicalSpecHash.slice(0, 8)} · {offer.sourceBlockRef}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Potencia */}
                  <td className="px-4 py-3">
                    <CitationCell
                      offerId={offer.id}
                      fieldLabel="Potencia"
                      displayValue={powerLabel}
                      citation={offer.powerValue.citation ?? offer.powerUnit.citation}
                      isSelected={isFieldSelected(offer.id, 'Potencia')}
                      onSelect={onSelectCitation}
                      tone={hasPowerMismatch ? 'warning' : 'default'}
                    />
                  </td>

                  {/* Precio original */}
                  <td className="px-4 py-3">
                    <CitationCell
                      offerId={offer.id}
                      fieldLabel="Precio original"
                      displayValue={priceLabel}
                      citation={offer.priceAmount.citation ?? offer.currency.citation}
                      isSelected={isFieldSelected(offer.id, 'Precio original')}
                      onSelect={onSelectCitation}
                    />
                  </td>

                  {/* Equiv. USD */}
                  <td className="px-4 py-3">
                    <div className="text-xs font-semibold text-zinc-900 tabular-nums">
                      {entry.priceNormalizedUsd !== null
                        ? formatUsdEs(entry.priceNormalizedUsd)
                        : '—'}
                    </div>
                    {entry.fxRateApplied && entry.fxRateApplied !== 1 && (
                      <div className="mt-0.5 font-mono text-[10px] text-zinc-500">
                        ×{formatNumberEs(entry.fxRateApplied)}
                      </div>
                    )}
                    {entry.deltaVsLeaderUsd !== null && entry.deltaVsLeaderUsd > 0 && (
                      <div className="mt-0.5 font-mono text-[10px] text-zinc-500 tabular-nums">
                        +{formatUsdEs(entry.deltaVsLeaderUsd)}
                      </div>
                    )}
                    {entry.status === 'NEEDS_CLARIFICATION' && entry.priceNormalizedUsd !== null && (
                      <div className="mt-0.5 font-mono text-[10px] text-orange-700">
                        no rankeable
                      </div>
                    )}
                  </td>

                  {/* Entrega */}
                  <td className="px-4 py-3">
                    <CitationCell
                      offerId={offer.id}
                      fieldLabel="Plazo de entrega"
                      displayValue={deliveryLabel}
                      secondary={
                        entry.deltaVsLeaderDays !== null && entry.deltaVsLeaderDays > 0
                          ? `+${entry.deltaVsLeaderDays}d`
                          : undefined
                      }
                      citation={offer.deliveryDays.citation}
                      isSelected={isFieldSelected(offer.id, 'Plazo de entrega')}
                      onSelect={onSelectCitation}
                    />
                  </td>

                  {/* Garantía */}
                  <td className="px-4 py-3">
                    <CitationCell
                      offerId={offer.id}
                      fieldLabel="Garantía"
                      displayValue={warrantyLabel}
                      citation={offer.warrantyMonths.citation}
                      isSelected={isFieldSelected(offer.id, 'Garantía')}
                      onSelect={onSelectCitation}
                      tone={offer.warrantyMonths.value === null ? 'warning' : 'default'}
                    />
                  </td>

                  {/* Estado */}
                  <td className="px-4 py-3">
                    <div
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium ${statusMeta.textClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-[1px] ${statusMeta.indicatorClass}`} />
                      {entry.duplicateOfOfferId
                        ? `Duplicado de ${entry.duplicateOfOfferId}`
                        : statusMeta.label}
                    </div>
                    {details.length > 0 && (
                      <p className="mt-1 max-w-[235px] text-[11px] leading-snug text-zinc-500">
                        {details[0]}
                      </p>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
