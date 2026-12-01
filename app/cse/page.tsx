"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";

type Semaforo = "rosso" | "giallo" | "verde";

type RigaCantiere = {
  cantiere_id: string;
  cantiere_nome: string;
  cantiere_indirizzo: string | null;
  comune: string | null;
  provincia: string | null;
  cliente_id: string;
  cliente_nome: string;
  doc_scaduti: number;
  doc_in_scadenza: number;
  attivita_aperte: number;
  attivita_scadute: number;
  ultimo_verbale: string | null;
  semaforo: Semaforo;
};

type Urgenza = {
  cantiere_id: string;
  cantiere_nome: string;
  tipo: "documento" | "attivita";
  titolo: string;
  dettaglio: string;
  scadenza: string;
  giorni: number;
};

const COLORI: Record<Semaforo, string> = { rosso: "#c0392b", giallo: "#d68a00", verde: "#2e8b57" };
const ETICHETTE: Record<Semaforo, string> = { rosso: "Da sistemare", giallo: "Da controllare", verde: "In ordine" };
const PESO: Record<Semaforo, number> = { rosso: 0, giallo: 1, verde: 2 };

function Pallino({ s }: { s: Semaforo }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, color: COLORI[s], fontWeight: 600 }}>
      <span style={{ width: 12, height: 12, borderRadius: "50%", background: COLORI[s], display: "inline-block" }} />
      {ETICHETTE[s]}
    </span>
  );
}

function testoScadenza(giorni: number): string {
  if (giorni < 0) return `scaduto da ${Math.abs(giorni)} ${Math.abs(giorni) === 1 ? "giorno" : "giorni"}`;
  if (giorni === 0) return "scade oggi";
  return `scade tra ${giorni} ${giorni === 1 ? "giorno" : "giorni"}`;
}

function formatoData(d: string | null): string {
  if (!d) return "—";
  const [a, m, g] = d.split("-");
  return `${g}/${m}/${a}`;
}

export default function PannelloCsePage() {
  const [cantieri, setCantieri] = useState<RigaCantiere[]>([]);
  const [urgenze, setUrgenze] = useState<Urgenza[]>([]);
  const [aperto, setAperto] = useState<string | null>(null);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState<string | null>(null);

  async function carica() {
    const [rc, ru] = await Promise.all([supabase.rpc("pannello_cse"), supabase.rpc("urgenze_cse")]);
    if (rc.error) {
      setErrore("Non riesco a caricare il pannello (" + rc.error.message + ").");
    } else {
      setCantieri((rc.data as RigaCantiere[]) || []);
    }
    if (!ru.error) setUrgenze((ru.data as Urgenza[]) || []);
    setCaricamento(false);
  }

  useEffect(() => {
    carica();
  }, []);

  if (caricamento) return <p style={{ padding: 24 }}>Caricamento...</p>;

  // Raggruppa i cantieri per cliente (chi ha creato il cantiere)
  const clientiMappa = new Map<string, { id: string; nome: string; cantieri: RigaCantiere[] }>();
  for (const c of cantieri) {
    if (!clientiMappa.has(c.cliente_id)) clientiMappa.set(c.cliente_id, { id: c.cliente_id, nome: c.cliente_nome, cantieri: [] });
    clientiMappa.get(c.cliente_id)!.cantieri.push(c);
  }
  const clienti = Array.from(clientiMappa.values()).map((cl) => {
    const peggiore = cl.cantieri.reduce<Semaforo>((p, c) => (PESO[c.semaforo] < PESO[p] ? c.semaforo : p), "verde");
    return { ...cl, semaforo: peggiore };
  });
  clienti.sort((a, b) => PESO[a.semaforo] - PESO[b.semaforo] || a.nome.localeCompare(b.nome));

  const totRossi = cantieri.filter((c) => c.semaforo === "rosso").length;
  const totGialli = cantieri.filter((c) => c.semaforo === "giallo").length;

  return (
    <div style={{ padding: 24, fontFamily: "sans-serif", maxWidth: 800 }}>
      <p style={{ margin: 0 }}>
        <Link href="/cantieri">← I miei cantieri</Link>
      </p>
      <h1>Pannello CSE / CSP</h1>

      {errore && <p style={{ color: "red" }}>{errore}</p>}

      {cantieri.length === 0 && !errore && (
        <div style={{ padding: 16, border: "1px solid #ddd", borderRadius: 8 }}>
          <p style={{ marginTop: 0 }}>Non hai ancora cantieri collegati.</p>
          <Link href="/collegamenti-cse" style={{ color: "#1a73e8" }}>
            Accetta un invito o chiedi accesso a un cantiere →
          </Link>
        </div>
      )}

      {cantieri.length > 0 && (
        <>
          <p style={{ color: "#555", fontSize: 14 }}>
            {cantieri.length} {cantieri.length === 1 ? "cantiere" : "cantieri"} · {clienti.length}{" "}
            {clienti.length === 1 ? "cliente" : "clienti"} ·{" "}
            <span style={{ color: COLORI.rosso, fontWeight: 600 }}>{totRossi} da sistemare</span> ·{" "}
            <span style={{ color: COLORI.giallo, fontWeight: 600 }}>{totGialli} da controllare</span>
          </p>

          <h2 style={{ marginBottom: 8 }}>Oggi</h2>
          {urgenze.length === 0 ? (
            <p style={{ color: "#2e8b57" }}>Nessuna scadenza urgente: tutto in ordine.</p>
          ) : (
            <div style={{ marginBottom: 8 }}>
              {urgenze.map((u, i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                    flexWrap: "wrap",
                    padding: "8px 12px",
                    marginBottom: 6,
                    border: "1px solid #eee",
                    borderLeft: `4px solid ${u.giorni < 0 ? COLORI.rosso : COLORI.giallo}`,
                    borderRadius: 6,
                  }}
                >
                  <div>
                    <strong>{u.titolo}</strong>
                    <span style={{ color: "#666" }}>
                      {" "}
                      — {u.tipo === "documento" ? "documento" : "attività"}
                      {u.dettaglio ? ` (${u.dettaglio})` : ""}
                    </span>
                    <div style={{ fontSize: 13, color: "#555" }}>
                      {u.cantiere_nome} ·{" "}
                      <span style={{ color: u.giorni < 0 ? COLORI.rosso : "#8a5a00", fontWeight: 600 }}>
                        {testoScadenza(u.giorni)}
                      </span>{" "}
                      ({formatoData(u.scadenza)})
                    </div>
                  </div>
                  <Link
                    href={u.tipo === "attivita" ? `/cantieri/${u.cantiere_id}/attivita` : `/cantieri/${u.cantiere_id}`}
                    style={{ color: "#1a73e8", fontSize: 14 }}
                  >
                    Apri →
                  </Link>
                </div>
              ))}
              {urgenze.length >= 60 && <p style={{ fontSize: 12, color: "#888" }}>Mostrate le 60 scadenze più vicine.</p>}
            </div>
          )}

          <h2 style={{ marginBottom: 8 }}>Clienti</h2>
          {clienti.map((cl) => (
            <div key={cl.id} style={{ marginBottom: 10, border: "1px solid #eee", borderRadius: 8 }}>
              <button
                onClick={() => setAperto(aperto === cl.id ? null : cl.id)}
                style={{
                  width: "100%",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: 12,
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  textAlign: "left",
                  fontSize: 15,
                }}
              >
                <span>
                  <strong>{cl.nome}</strong>
                  <span style={{ color: "#666", fontSize: 13 }}>
                    {" "}
                    · {cl.cantieri.length} {cl.cantieri.length === 1 ? "cantiere" : "cantieri"}
                  </span>
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Pallino s={cl.semaforo} />
                  <span style={{ color: "#888" }}>{aperto === cl.id ? "▲" : "▼"}</span>
                </span>
              </button>

              {aperto === cl.id && (
                <div style={{ padding: "0 12px 12px" }}>
                  {cl.cantieri.map((c) => (
                    <div
                      key={c.cantiere_id}
                      style={{ padding: 10, marginTop: 8, background: "#f9fafb", borderRadius: 6 }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <div>
                          <strong>{c.cantiere_nome}</strong>
                          {c.cantiere_indirizzo && <span style={{ color: "#666" }}> — {c.cantiere_indirizzo}</span>}
                          {(c.comune || c.provincia) && (
                            <span style={{ color: "#666" }}> ({[c.comune, c.provincia].filter(Boolean).join(" ")})</span>
                          )}
                        </div>
                        <Pallino s={c.semaforo} />
                      </div>
                      <div style={{ fontSize: 13, color: "#555", margin: "6px 0" }}>
                        Documenti scaduti: <strong>{c.doc_scaduti}</strong> · in scadenza (30 giorni):{" "}
                        <strong>{c.doc_in_scadenza}</strong> · attività aperte: <strong>{c.attivita_aperte}</strong> (scadute:{" "}
                        <strong>{c.attivita_scadute}</strong>) · ultimo verbale: <strong>{formatoData(c.ultimo_verbale)}</strong>
                      </div>
                      <div style={{ display: "flex", gap: 10, fontSize: 14 }}>
                        <Link href={`/cantieri/${c.cantiere_id}`} style={{ color: "#1a73e8" }}>
                          Apri cantiere
                        </Link>
                        <Link href={`/cantieri/${c.cantiere_id}/verbali`} style={{ color: "#1a73e8" }}>
                          Verbali
                        </Link>
                        <Link href={`/cantieri/${c.cantiere_id}/attivita`} style={{ color: "#1a73e8" }}>
                          Attività
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}

          <p style={{ fontSize: 12, color: "#888", marginTop: 16 }}>
            Semaforo: <strong>rosso</strong> = documenti o attività scaduti; <strong>giallo</strong> = scadenze entro 30 giorni o attività
            aperte; <strong>verde</strong> = niente da segnalare.
          </p>
        </>
      )}
    </div>
  );
}
