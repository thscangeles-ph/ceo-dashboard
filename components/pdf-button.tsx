"use client";

import { useState } from "react";
import { FileDown, Presentation } from "lucide-react";

/** Builds and downloads a tab's PDF report (or slides); the library loads on the first click. */
export function PdfButton({ make, label = "Download PDF", busyLabel = "Making PDF…", icon = "pdf" }: { make: () => Promise<void>; label?: string; busyLabel?: string; icon?: "pdf" | "slides" }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async () => {
    setBusy(true); setError("");
    try { await make(); } catch (e) { setError(e instanceof Error ? e.message : "The report could not be made."); }
    setBusy(false);
  };
  return (
    <>
      <button type="button" className="btn btn-outline" onClick={() => void run()} disabled={busy}>{icon === "slides" ? <Presentation size={16} /> : <FileDown size={16} />}{busy ? busyLabel : label}</button>
      {error && <span className="hint" role="alert">{error}</span>}
    </>
  );
}
