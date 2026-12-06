"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";

type Trim = {
  anno: number; trimestre: number; clienti_paganti: number; clienti_in_prova: number; importo: number; stato: string;
  numero_fattura: string | null; data_fattura: string | null; pagato_il: string | null; percentuale: number;
};
type Det = { cliente_nome: string; piano: string | null; importo_mensile: number; stato: string; mesi: number; quota: number };

const card: React.CSSProperties = { background: "#fff", border: "1px solid #e5e7eb", borderRadius: 16, padding: 18 };
const btnPieno: React.CSSProperties = { padding: "8px 16px", background: "#1a73e8", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 14 };
const btnVuoto: React.CSSProperties = { padding: "6px 14px", background: "#fff", color: "#374151", border: "1px solid #d1d5db", borderRadius: 8, cursor: "pointer", fontSize: 13 };
const campo: React.CSSProperties = { padding: 8, width: "100%", boxSizing: "border-box", border: "1px solid #ccc", borderRadius: 6, fontFamily: "inherit", fontSize: 14 };
const th: React.CSSProperties = { textAlign: "left", padding: "6px 8px", borderBottom: "2px solid #d1d5db", fontSize: 13 };
const td: React.CSSProperties = { padding: "6px 8px", borderBottom: "1px solid #eee", fontSize: 13 };
const MESI = ["Gen – Mar", "Apr – Giu", "Lug – Set", "Ott – Dic"];

function euro(n: number) {
  return Number(n).toLocaleString("it-IT", { style: "currency", currency: "EUR" });
}
function g(d: string | null) {
  return d ? new Date(d).toLocaleDateString("it-IT") : "—";
}

export default function CompensiGenesivoxPage() {
  const [righe, setRighe] = useState<Trim[]>([]);
  const [errore, setErrore] = useState<string | null>(null);
  const [caricamento, setCaricamento] = useState(true);
  const [aperto, setAperto] = useState<string | null>(null);
  const [dettaglio, setDettaglio] = useState<Det[]>([]);
  const [fattDi, setFattDi] = useState<string | null>(null);
  const [numero, setNumero] = useState("");
  const [dataF, setDataF] = useState(new Date().toISOString().slice(0, 10));

  async function carica() {
    const { data, error } = await supabase.rpc("riepilogo_genesivox_cse");
    if (error) setErrore("Per usare questa pagina manca un aggiornamento del database (0086). " + error.message);
    else setRighe((data as Trim[]) || []);
    setCaricamento(false);
  }
  useEffect(() => {
    carica();
  }, []);

  const chiave = (r: Trim) => `${r.anno}-${r.trimestre}`;

  async function apri(r: Trim) {
    const k = chiave(r);
    if (aperto === k) return setAperto(null);
    const { data, error } = await supabase.rpc("dettaglio_genesivox_cse", { p_anno: r.anno, p_trim: r.trimestre });
    if (error) return setErrore(error.message);
    setDettaglio((data as Det[]) || []);
    setAperto(k);
  }

  async function fattura(r: Trim) {
    setErrore(null);
    const { error } = await supabase.rpc("fattura_genesivox_cse", { p_anno: r.anno, p_trim: r.trimestre, p_numero: numero, p_data: dataF });
    if (error) return setErrore(error.message);
    setFattDi(null); setNumero("");
    window.dispatchEvent(new Event("avvisi-aggiornati"));
    carica();
  }

  if (caricamento) return <p style={{ padding: 24 }}>Caricamento...</p>;

  const corrente = righe.find((r) => r.stato === "in_corso");
  const daFatt = righe.filter((r) => r.stato === "da_fatturare" && r.importo > 0);
  const totFatturato = righe.filter((r) => r.stato === "fatturato").reduce((s, r) => s + Number(r.importo), 0);
  const pct = righe[0]?.percentuale ?? 40;

  return (
    <div style={{ padding: "32px 24px", fontFamily: "sans-serif", maxWidth: 960, margin: "0 auto" }}>
      <Link href="/cse" style={{ color: "#1a73e8", textDecoration: "none", fontSize: 14 }}>← Il tuo pannello</Link>
      <h1 style={{ margin: "8px 0 4px", fontSize: 28 }}>🧾 Compensi GENESIVOX</h1>
      <p style={{ color: "#6b7280", marginTop: 0 }}>
        GENESIVOX ti riconosce il <b>{pct}%</b> di ciò che paga ogni cliente che hai portato, per la consulenza che gli dai. Durante la prova il cliente vale 0 €: il conteggio parte quando passa a pagante.
        Ogni trimestre, a trimestre finito, registri qui la fattura che emetti a GENESIVOX. Un trimestre fatturato resta nello storico e non si modifica.
      </p>
      {errore && <div style={{ ...card, marginBottom: 12, color: "#c0392b", background: "#fdecea", borderColor: "#f5c6c0" }}>{errore}</div>}

      <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", marginBottom: 16 }}>
        <div style={card}>
          <div style={{ fontSize: 12, color: "#6b7280" }}>TRIMESTRE IN CORSO (PROGRESSIVO)</div>
          <div style={{ fontSize: 26, fontWeight: 700, color: "#1e3a5f" }}>{euro(corrente?.importo ?? 0)}</div>
          <div style={{ fontSize: 12, color: "#6b7280" }}>{corrente ? `${corrente.clienti_paganti} clienti paganti · ${corrente.clienti_in_prova} in prova` : "Nessun cliente ancora"}</div>
        </div>
        <div style={{ ...card, borderColor: daFatt.length ? "#d68a00" : "#e5e7eb" }}>
          <div style={{ fontSize: 12, color: "#6b7280" }}>DA FATTURARE A GENESIVOX</div>
          <div style={{ fontSize: 26, fontWeight: 700, color: daFatt.length ? "#b45309" : "#166534" }}>{euro(daFatt.reduce((s, r) => s + Number(r.importo), 0))}</div>
          <div style={{ fontSize: 12, color: "#6b7280" }}>{daFatt.length} trimestri</div>
        </div>
        <div style={card}>
          <div style={{ fontSize: 12, color: "#6b7280" }}>GIÀ FATTURATO</div>
          <div style={{ fontSize: 26, fontWeight: 700, color: "#1e3a5f" }}>{euro(totFatturato)}</div>
        </div>
      </div>

      {righe.length === 0 ? (
        <div style={{ ...card, color: "#6b7280" }}>Non c&apos;è ancora nessun cliente registrato. Quando un cliente che hai portato inizia la prova o l&apos;abbonamento, comparirà qui.</div>
      ) : (
        <div style={{ display: "grid", gap: 10 }}>
          {righe.map((r) => {
            const k = chiave(r);
            const colore = r.stato === "fatturato" ? "#16a34a" : r.stato === "da_fatturare" ? "#d68a00" : "#1a73e8";
            const etichetta = r.stato === "fatturato" ? (r.pagato_il ? `Fatturato e pagato il ${g(r.pagato_il)}` : "Fatturato") : r.stato === "da_fatturare" ? "Da fatturare" : "In corso";
            return (
              <div key={k} style={{ ...card, borderLeft: `6px solid ${colore}` }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                  <div>
                    <div style={{ fontSize: 17, fontWeight: 700, color: "#1e3a5f" }}>{MESI[r.trimestre - 1]} {r.anno}</div>
                    <div style={{ fontSize: 13, color: colore, fontWeight: 600 }}>{etichetta}</div>
                    {r.stato === "fatturato" && <div style={{ fontSize: 12, color: "#6b7280" }}>Fattura {r.numero_fattura || "—"} del {g(r.data_fattura)}</div>}
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 22, fontWeight: 700 }}>{euro(r.importo)}</div>
                    <div style={{ fontSize: 12, color: "#6b7280" }}>{r.clienti_paganti} paganti · {r.clienti_in_prova} in prova</div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                  <button style={btnVuoto} onClick={() => apri(r)}>{aperto === k ? "Chiudi il dettaglio" : "Vedi i clienti"}</button>
                  {r.stato === "da_fatturare" && r.importo > 0 && (
                    <button style={{ ...btnVuoto, color: "#166534", borderColor: "#16a34a" }} onClick={() => setFattDi(fattDi === k ? null : k)}>Ho fatturato a GENESIVOX</button>
                  )}
                </div>
                {fattDi === k && (
                  <div style={{ marginTop: 10, padding: 12, background: "#f9fafb", borderRadius: 10 }}>
                    <div style={{ fontSize: 13, marginBottom: 8 }}>Importo da fatturare: <b>{euro(r.importo)}</b>. Una volta registrato non si modifica.</div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <input placeholder="Numero fattura" value={numero} onChange={(e) => setNumero(e.target.value)} style={{ ...campo, width: 200 }} />
                      <input type="date" value={dataF} onChange={(e) => setDataF(e.target.value)} style={{ ...campo, width: 170 }} />
                      <button style={btnPieno} onClick={() => fattura(r)}>Registra</button>
                    </div>
                  </div>
                )}
                {aperto === k && (
                  <div style={{ marginTop: 10, overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse" }}>
                      <thead><tr><th style={th}>Cliente</th><th style={th}>Piano</th><th style={th}>Paga al mese</th><th style={th}>Stato</th><th style={th}>Mesi</th><th style={{ ...th, textAlign: "right" }}>Tua quota</th></tr></thead>
                      <tbody>
                        {dettaglio.map((d, i) => (
                          <tr key={i}>
                            <td style={td}>{d.cliente_nome}</td><td style={td}>{d.piano || "—"}</td><td style={td}>{euro(d.importo_mensile)}</td>
                            <td style={td}>{d.stato === "prova" ? "In prova (0 €)" : "Pagante"}</td><td style={td}>{d.mesi}</td>
                            <td style={{ ...td, textAlign: "right" }}>{euro(d.quota)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
