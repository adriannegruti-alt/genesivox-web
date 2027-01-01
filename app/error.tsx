"use client";

import { useEffect } from "react";

// Pagina mostrata quando qualcosa si rompe dentro l'app.
// Al posto della pagina bianca l'utente vede un messaggio chiaro e un pulsante per riprovare.
export default function Errore({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div style={{ padding: 24, fontFamily: "sans-serif", maxWidth: 480, margin: "48px auto", textAlign: "center" }}>
      <h1 style={{ fontSize: 22 }}>Qualcosa non ha funzionato</h1>
      <p style={{ color: "#444" }}>
        C&apos;è stato un problema inatteso. I tuoi dati non sono stati cancellati.
      </p>
      <p style={{ color: "#444" }}>Prova a ricaricare la pagina. Se il problema continua, scrivici.</p>

      <div style={{ display: "flex", gap: 12, justifyContent: "center", marginTop: 20, flexWrap: "wrap" }}>
        <button
          onClick={() => reset()}
          style={{
            padding: "10px 18px",
            background: "#1a73e8",
            color: "#fff",
            border: "none",
            borderRadius: 6,
            fontSize: 16,
            cursor: "pointer",
          }}
        >
          Riprova
        </button>
        <a
          href="/cantieri"
          style={{
            padding: "10px 18px",
            border: "1px solid #1a73e8",
            color: "#1a73e8",
            borderRadius: 6,
            fontSize: 16,
            textDecoration: "none",
          }}
        >
          Torna ai miei cantieri
        </a>
      </div>

      <p style={{ marginTop: 24, fontSize: 14, color: "#666" }}>
        Assistenza: <a href="/supporto" style={{ color: "#1a73e8" }}>come contattarci</a> · <a href="mailto:info@genesivox.com" style={{ color: "#1a73e8" }}>info@genesivox.com</a>
        {error.digest ? <><br />Codice errore: {error.digest}</> : null}
      </p>
    </div>
  );
}
