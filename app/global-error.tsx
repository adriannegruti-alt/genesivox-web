"use client";

// Ultima rete di sicurezza: si attiva solo se si rompe l'intera struttura dell'app.
// Deve avere i propri tag html e body perché sostituisce tutta la pagina.
export default function ErroreGlobale({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="it">
      <body style={{ margin: 0, fontFamily: "sans-serif" }}>
        <div style={{ padding: 24, maxWidth: 480, margin: "48px auto", textAlign: "center" }}>
          <h1 style={{ fontSize: 22 }}>GENESIVOX non riesce ad aprirsi</h1>
          <p style={{ color: "#444" }}>
            C&apos;è stato un problema inatteso. I tuoi dati non sono stati cancellati.
          </p>
          <p style={{ color: "#444" }}>Prova a ricaricare. Se il problema continua, scrivici.</p>

          <button
            onClick={() => reset()}
            style={{
              marginTop: 16,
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

          <p style={{ marginTop: 24, fontSize: 14, color: "#666" }}>
            Assistenza: <a href="/supporto" style={{ color: "#1a73e8" }}>come contattarci</a> · <a href="mailto:info@genesivox.com" style={{ color: "#1a73e8" }}>info@genesivox.com</a>
            {error.digest ? <><br />Codice errore: {error.digest}</> : null}
          </p>
        </div>
      </body>
    </html>
  );
}
