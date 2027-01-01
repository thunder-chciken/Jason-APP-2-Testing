"use client";

import { useEffect, useRef, useState } from "react";
import { groupByCategory, money, percent, type Estimate } from "@/lib/estimate";

const fileName = (name: string) =>
  `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project"}-estimate.pdf`;

export function EstimatePreview({ estimate, onClose }: { estimate: Estimate; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const guesses = estimate.items.filter((item) => item.priceIsGuess).length;
  const isEmpty = estimate.items.length === 0;

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  async function downloadPdf() {
    setBusy(true);
    setFailed(false);
    try {
      // The PDF library is large, so load it only when it is needed.
      const { renderEstimatePdf } = await import("./estimate-pdf");
      const url = URL.createObjectURL(await renderEstimatePdf(estimate));
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName(estimate.projectName);
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      console.error("PDF failed:", error);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="preview-title"
      className="m-auto h-dvh max-h-none w-full max-w-2xl bg-sheet text-ink backdrop:bg-ink/60"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-line px-4 py-3">
          <div className="min-w-0">
            <h2 id="preview-title" className="text-2xl font-bold">
              {estimate.projectName}
            </h2>
            {estimate.clientName && <p className="text-lg">{estimate.clientName}</p>}
            {estimate.address && <p className="text-lg text-muted">{estimate.address}</p>}
          </div>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="min-h-12 shrink-0 rounded-lg border-2 border-ink px-5 text-lg font-bold"
          >
            Close
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4">
          {isEmpty && <p className="text-lg">Nothing here yet. Tap Talk and describe the work first.</p>}
          {groupByCategory(estimate.items).map(([category, items]) => (
            <section key={category} className="mb-6">
              <h3 className="border-b-2 border-ink pb-1 text-xl font-bold">{category}</h3>
              <ul>
                {items.map((item) => (
                  <li key={item.id} className="flex justify-between gap-4 border-b border-line py-3">
                    <div className="min-w-0">
                      <p className="text-lg">{item.description}</p>
                      <p className="text-base text-muted tabular-nums">
                        {item.quantity.toLocaleString("en-US")} {item.unit} at {money(item.unitPrice)}
                      </p>
                      {item.notes && <p className="text-base text-muted">{item.notes}</p>}
                      {item.priceIsGuess && (
                        <p className="mt-1 inline-block rounded bg-hivis px-2 text-base font-bold">Check price</p>
                      )}
                    </div>
                    <p className="text-lg font-bold tabular-nums">{money(item.total)}</p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {estimate.notes.length > 0 && (
            <section>
              <h3 className="text-xl font-bold">Notes</h3>
              <ul className="mt-1 list-disc pl-5 text-lg">
                {estimate.notes.map((note, index) => (
                  <li key={index}>{note}</li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="border-t border-line px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <dl className="grid grid-cols-2 gap-y-1 text-lg tabular-nums">
            <dt>Subtotal</dt>
            <dd className="text-right">{money(estimate.subtotal)}</dd>
            <dt>Tax ({percent(estimate.taxRate)})</dt>
            <dd className="text-right">{money(estimate.tax)}</dd>
            <dt className="text-2xl font-bold">Total</dt>
            <dd className="text-right text-2xl font-bold">{money(estimate.total)}</dd>
          </dl>
          {guesses > 0 && (
            <p className="mt-2 text-base">
              The AI suggested {guesses === 1 ? "1 price" : `${guesses} prices`}. Check{" "}
              {guesses === 1 ? "it" : "them"} before you send this to a customer.
            </p>
          )}
          {failed && (
            <p role="alert" className="mt-2 text-base font-bold text-stop">
              The PDF could not be made. Try again.
            </p>
          )}
          <button
            type="button"
            onClick={downloadPdf}
            disabled={isEmpty || busy}
            className="mt-3 min-h-16 w-full rounded-xl bg-hivis text-2xl font-bold disabled:bg-line disabled:text-muted"
          >
            {busy ? "Making PDF…" : "Generate PDF"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
