"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";

type Collegamento = {
  id: string;
  cantiere_id: string;
  cantiere_nome: string;
  cantiere_indirizzo: string | null;
  cse_id: string;
  cse_email: string;
  cse_impresa: string | null;
  origine: "invito_committente" | "richiesta_cse";
  stato: "in_attesa" | "approvato";
  creato_il: string;
  puo_rispondere: boolean;
  puo_chiudere: boolean;
};

export default function CollegamentiCsePage() {
  const [uid, setUid] = useState<string | null>(null);
  const [eCoordinatore, setECoordinatore] = useState(false);
  const [collegamenti, setCollegamenti] = useState<Collegamento[]>([]);
  const [caricamento, setCaricamento] = useState(true);
  const [codice, setCodice] = useState("");
  const [errore, setErrore] = useState<string | null>(null);
  const [messaggio, setMessaggio] = useState<string | null>(null);

  async function carica() {
    const { data: userData } = await supabase.auth.getUser();
    const id = userData?.user?.id ?? null;
    setUid(id);

    if (id) {
      const { data: profilo } = await supabase.from("profili").select("ruolo").eq("id", id).maybeSingle();
      setECoordinatore(profilo?.ruolo === "coordinatore");
    }

    const { data, error } = await supabase.rpc("elenco_collegamenti_cse", { p_cantiere: null });
    if (error) {
      setErrore("Non riesco a caricare l'elenco (" + error.message + ").");
    } else {
      setCollegamenti((data as Collegamento[]) || []);
    }
    setCaricamento(false);
  }

  useEffect(() => {
    carica();
  }, []);

  async function chiediAccesso(e: React.FormEvent) {
    e.preventDefault();
    setErrore(null);
    setMessaggio(null);
    const { error } = await supabase.rpc("chiedi_accesso_cse", { p_codice: codice.trim() });
    if (error) {
      setErrore(error.message);
      return;
    }
    setMessaggio("Richiesta inviata. Il committente o l'impresa del cantiere deve approvarla: avvisali tu.");
    setCodice("");
    carica();
  }

  async function rispondi(id: string, accetta: boolean) {
    setErrore(null);
    setMessaggio(null);
    const { error } = await supabase.rpc("rispondi_collegamento_cse", { p_id: id, p_accetta: accetta });
    if (error) {
      setErrore(error.message);
      return;
    }
    setMessaggio(accetta ? "Collegamento approvato." : "Richiesta rifiutata.");
    carica();
  }

  async function chiudi(c: Collegamento) {
    const testo =
      c.stato === "approvato"
        ? `Chiudere il collegamento con "${c.cantiere_nome}"? Il CSE/CSP non vedrà più questo cantiere.`
        : "Ritirare questa richiesta?";
    if (!confirm(testo)) return;
    setErrore(null);
    setMessaggio(null);
    const { error } = await supabase.rpc("chiudi_collegamento_cse", { p_id: c.id });
    if (error) {
      setErrore(error.message);
      return;
    }
    carica();
  }

  if (caricamento) return <p style={{ padding: 24 }}>Caricamento...</p>;

  const daRispondere = collegamenti.filter((c) => c.puo_rispondere);
  const inAttesa = collegamenti.filter((c) => c.stato === "in_attesa" && !c.puo_rispondere);
  const attivi = collegamenti.filter((c) => c.stato === "approvato");

  function descrizione(c: Collegamento) {
    const sonoIlCse = c.cse_id === uid;
    if (sonoIlCse) {
      return c.origine === "invito_committente" ? "Invito ricevuto dal committente/impresa" : "Richiesta inviata da te";
    }
    return `${c.cse_email}${c.cse_impresa ? ` (${c.cse_impresa})` : ""} — ${
      c.origine === "invito_committente" ? "invitato da te" : "ha chiesto accesso"
    }`;
  }

  const riga = (c: Collegamento, azioni: React.ReactNode) => (
    <div
      key={c.id}
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 8,
        flexWrap: "wrap",
        padding: 12,
        marginBottom: 8,
        border: "1px solid #eee",
        borderRadius: 8,
      }}
    >
      <div>
        <strong>{c.cantiere_nome}</strong>
        {c.cantiere_indirizzo && <span style={{ color: "#666" }}> — {c.cantiere_indirizzo}</span>}
        <div style={{ fontSize: 13, color: "#555" }}>{descrizione(c)}</div>
      </div>
      <div style={{ whiteSpace: "nowrap" }}>{azioni}</div>
    </div>
  );

  return (
    <div style={{ padding: 24, fontFamily: "sans-serif", maxWidth: 700 }}>
      <p style={{ margin: 0 }}>
        <Link href="/cantieri">← I miei cantieri</Link>
      </p>
      <h1>Collegamenti CSE / CSP</h1>
      <p style={{ color: "#555", fontSize: 14 }}>
        Un CSE/CSP entra in un cantiere solo dopo il sì di entrambi: chi invita aspetta la risposta dell'altro.
      </p>

      {errore && <p style={{ color: "red" }}>{errore}</p>}
      {messaggio && <p style={{ color: "green" }}>{messaggio}</p>}

      {daRispondere.length > 0 && (
        <>
          <h3>Da gestire</h3>
          {daRispondere.map((c) =>
            riga(
              c,
              <>
                <button onClick={() => rispondi(c.id, true)} style={{ padding: "4px 12px", marginRight: 6 }}>
                  {c.cse_id === uid ? "Accetta" : "Approva"}
                </button>
                <button onClick={() => rispondi(c.id, false)} style={{ padding: "4px 12px" }}>
                  Rifiuta
                </button>
              </>
            )
          )}
        </>
      )}

      {inAttesa.length > 0 && (
        <>
          <h3>In attesa della risposta dell'altra parte</h3>
          {inAttesa.map((c) =>
            riga(
              c,
              c.puo_chiudere ? (
                <button
                  onClick={() => chiudi(c)}
                  style={{ padding: "4px 12px", color: "#c0392b", border: "1px solid #c0392b", borderRadius: 4, background: "none" }}
                >
                  Ritira
                </button>
              ) : null
            )
          )}
        </>
      )}

      <h3>Collegamenti attivi</h3>
      {attivi.length === 0 && <p style={{ color: "#666" }}>Nessun collegamento attivo.</p>}
      {attivi.map((c) =>
        riga(
          c,
          <>
            {c.cse_id === uid && (
              <Link
                href={`/cantieri/${c.cantiere_id}`}
                style={{ padding: "4px 10px", border: "1px solid #1a73e8", color: "#1a73e8", borderRadius: 4, textDecoration: "none", marginRight: 6 }}
              >
                Apri
              </Link>
            )}
            {c.puo_chiudere && (
              <button
                onClick={() => chiudi(c)}
                style={{ padding: "4px 12px", color: "#c0392b", border: "1px solid #c0392b", borderRadius: 4, background: "none" }}
              >
                Chiudi
              </button>
            )}
          </>
        )
      )}

      {eCoordinatore && (
        <form onSubmit={chiediAccesso} style={{ marginTop: 24, padding: 16, border: "1px solid #ddd", borderRadius: 8 }}>
          <h3 style={{ marginTop: 0 }}>Chiedi accesso a un cantiere</h3>
          <p style={{ fontSize: 13, color: "#555", marginTop: 0 }}>
            Inserisci il codice cantiere che ti ha dato il committente o l'impresa. Poi dovrà approvare la tua richiesta.
          </p>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              placeholder="Codice cantiere"
              value={codice}
              onChange={(e) => setCodice(e.target.value)}
              required
              style={{ flex: 1, padding: 8 }}
            />
            <button type="submit" style={{ padding: "8px 16px" }}>
              Invia richiesta
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
