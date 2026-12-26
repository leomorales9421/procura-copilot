'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Lock } from 'lucide-react';
import type { SupplierDraft } from '@/lib/schemas';

interface DraftsTabProps {
  drafts: SupplierDraft[];
}

export function DraftsTab({ drafts }: DraftsTabProps) {
  const [edited, setEdited] = useState<Record<string, { subject: string; body: string }>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const initial: Record<string, { subject: string; body: string }> = {};
    for (const draft of drafts) {
      initial[draft.offerId] = {
        subject: draft.subject,
        body: draft.body,
      };
    }
    setEdited(initial);
    setCopiedId(null);
  }, [drafts]);

  const handleCopy = async (offerId: string, subject: string, body: string) => {
    const text = `Asunto: ${subject}\n\n${body}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(offerId);
      setTimeout(() => setCopiedId((prev) => (prev === offerId ? null : prev)), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  if (drafts.length === 0) {
    return (
      <div className="rounded-md border border-zinc-200 bg-zinc-50 p-8 text-center text-xs text-zinc-500">
        No se requieren borradores de aclaración para las ofertas evaluadas.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-md border border-zinc-200 border-l-2 border-l-zinc-900 bg-zinc-50/70 px-4 py-2.5 text-xs text-zinc-700">
        <span className="mr-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-900">
          Human-in-the-Loop
        </span>
        No existen credenciales SMTP ni endpoints de envío automático. Revisa, ajusta y copia cada
        borrador manualmente.
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {drafts.map((draft) => {
          const draftState = edited[draft.offerId] ?? {
            subject: draft.subject,
            body: draft.body,
          };
          const isCopied = copiedId === draft.offerId;

          return (
            <article
              key={draft.offerId}
              className="flex flex-col rounded-md border border-zinc-200 bg-white p-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-zinc-200 pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-950">
                    {draft.supplierLabel}
                  </h3>
                  <p className="font-mono text-[10px] text-zinc-400">Oferta {draft.offerId}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                  <Lock className="h-3 w-3" />
                  Solo borrador · Sin envío
                </span>
              </div>

              <div className="mt-3 border-l-2 border-zinc-200 pl-3">
                <p className="mb-1 font-mono text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                  Puntos a aclarar
                </p>
                <ul className="list-inside list-disc space-y-1 text-[11px] leading-snug text-zinc-600">
                  {draft.requiredClarifications.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="mt-3 space-y-2.5">
                <div>
                  <label
                    htmlFor={`draft-subject-${draft.offerId}`}
                    className="mb-1 block text-[11px] font-medium text-zinc-600"
                  >
                    Asunto
                  </label>
                  <input
                    id={`draft-subject-${draft.offerId}`}
                    type="text"
                    value={draftState.subject}
                    onChange={(event) =>
                      setEdited((prev) => ({
                        ...prev,
                        [draft.offerId]: {
                          ...draftState,
                          subject: event.target.value,
                        },
                      }))
                    }
                    className="w-full rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 outline-none focus:border-zinc-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`draft-body-${draft.offerId}`}
                    className="mb-1 block text-[11px] font-medium text-zinc-600"
                  >
                    Cuerpo del correo (editable localmente)
                  </label>
                  <textarea
                    id={`draft-body-${draft.offerId}`}
                    rows={9}
                    value={draftState.body}
                    onChange={(event) =>
                      setEdited((prev) => ({
                        ...prev,
                        [draft.offerId]: {
                          ...draftState,
                          body: event.target.value,
                        },
                      }))
                    }
                    className="subtle-scroll w-full rounded-md border border-zinc-200 bg-zinc-50/50 p-2.5 text-xs leading-relaxed text-zinc-800 outline-none focus:border-zinc-400 focus:bg-white"
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-zinc-200/80 pt-3">
                <button
                  type="button"
                  disabled
                  className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-400"
                >
                  <Lock className="h-3 w-3" />
                  Envío deshabilitado
                </button>

                <button
                  type="button"
                  onClick={() => handleCopy(draft.offerId, draftState.subject, draftState.body)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-zinc-950 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800"
                >
                  {isCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copiar correo
                    </>
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
