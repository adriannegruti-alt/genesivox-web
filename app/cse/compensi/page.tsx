"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

type Cse = { cse_id: string; nome: string; email: string };
type Abb = { id: string; cliente_nome: string; piano: string | null; importo_mensile: number; stato: string; dal: string; al: string | null };
type Fatt = { id: string; cse_nome: string; anno: number; trimestre: number; importo: number; numero_fattura: string | null; data_fattura: string; pagato_il: string | null };

const card: React.CSSProperties = { background: "#fff", border: "1px solid #e5e7eb", borderRadius: 16, padding: 18, marginBottom: 14 };
const btnPieno: React.CSSProperties = { padding: "8px 16px", background: "#1a73e8", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 14 };
const btnVuoto: React.CSSProperties = { padding: "4px 12px", background: "#fff", color: "#374151", border: "1px solid #d1d5db", borderRadius: 8, cursor: "pointer", fontSize: 13 };
const campo: React.CSSProperties = { padding: 8, width: "100%", boxSizing: "border-box", border: "1px solid #ccc", borderRadius: 6, fontFamily: "inherit", fontSize: 14 };
const th: React.CSSProperties = { textAlign: "left", padding: "6px 8px", borderBottom: "2px solid #d1d5db", fontSize: 13 };
const td: React.CSSProperties = { padding: "6px 8px", borderBottom: "1px solid #eee", fontSize: 13, verticalAlign: "top" };

function euro(n: number) {
  return Number(n).toLocaleString("it-IT", { style: "currency", currency: "EUR" });
}
function g(d: string | null) {
  return d ? new Date(d).toLocaleDateString("it-IT") : "—";
}
const oggiIso = () => new Date().toISOString().slice(0, 10);

export default function GestioneCompensiPage() {
  const [cse, setCse] = useState<Cse[]>([]);
  const [scelto, setScelto] = useState("");
  const [abb, setAbb] = useState<Abb[]>([]);
  const [fatt, setFatt] = useState<Fatt[]>([]);
  const [pct, setPct] = useState("");
  const [errore, setErrore] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [caricamento, setCaricamento] = useState(true);

  const [cliente, setCliente] = useState("");
  const [piano, setPiano] = useState("");
  const [importo, setImporto] = useState("");
  const [stato, setStato] = useState("prova");
  const [dal, setDal] = useState(oggiIso());

  const [azioneDi, setAzioneDi] = useState<string | null>(null);
  const [azPiano, setAzPiano] = useState("");
  const [azImporto, setAzImporto] = useState("");
  const [azData, setAzData] = useState(oggiIso());

  async function caricaBase() {
    await supabase.rpc("sincronizza_clienti_cse", { p_tutti: true });
    const { data, error } = await supabase.rpc("admin_elenco_cse");
    if (error) setErrore("Manca l'aggiornamento 0086 oppure non sei amministratore. " + error.message);
    else setCse((data as Cse[]) || []);
    const { data: p } = await supabase.rpc("admin_percentuale");
    if (p !== null && p !== undefined) setPct(String(p));
    const { data: f } = await supabase.rpc("admin_riepilogo_fatture_genesivox");
    setFatt((f as Fatt[]) || []);
    setCaricamento(false);
  }
  async function caricaAbb(id: string) {
    const { data, error } = await supabase.rpc("admin_elenco_abbonamenti_cse", { p_cse: id });
    if (error) return setErrore(error.message);
    setAbb((data as Abb[]) || []);
  }
  useEffect(() => {
    caricaBase();
  }, []);
  useEffect(() => {
    if (scelto) caricaAbb(scelto);
    else setAbb([]);
  }, [scelto]);

  async function esegui(fn: () => PromiseLike<any>, messaggio: string) {
    setErrore(null);
    setOk(null);
    const r: any = await fn();
    if (r?.error) return setErrore(r.error.message);
    setOk(messaggio);
    window.dispatchEvent(new Event("avvisi-aggiornati"));
    if (scelto) caricaAbb(scelto);
    caricaBase();
  }

  if (caricamento) return <p style={{ padding: 24 }}>Caricamento...</p>;

  return (
    <div style={{ padding: "32px 24px", fontFamily: "sans-serif", maxWidth: 980, margin: "0 auto" }}>
      <h1 style={{ margin: "0 0 4px", fontSize: 28 }}>Gestione compensi CSE/CSP</h1>
      <p style={{ color: "#6b7280", marginTop: 0 }}>Pagina riservata all&apos;amministratore GENESIVOX. Qui registri gli abbonamenti dei clienti portati da ogni CSE/CSP; la quota si calcola da sola.</p>
      {errore && <div style={{ ...card, color: "#c0392b", background: "#fdecea", borderColor: "#f5c6c0" }}>{errore}</div>}
      {ok && <div style={{ ...card, color: "#166534", background: "#e6f6ec", borderColor: "#b7e4c7" }}>{ok}</div>}

      <div style={card}>
        <b>Percentuale di riserva</b> <span style={{ fontSize: 12, color: "#6b7280" }}>(usata solo se un cliente paga un importo diverso da 49/149/499 € o dalla metà. Per i piani normali il compenso è fisso: START 20, PRO 60, ENTERPRISE 200 € al mese, metà con offerta 50%)</span>
        <div style={{ display: "flex", gap: 8, marginTop: 8, alignItems: "center" }}>
          <input value={pct} onChange={(e) => setPct(e.target.value)} style={{ ...campo, width: 90 }} inputMode="decimal" /> %
          <button style={btnPieno} onClick={() => esegui(() => supabase.rpc("admin_imposta_percentuale", { p_pct: Number(pct.replace(",", ".")) }), "Percentuale salvata. Vale per i calcoli dei trimestri non ancora fatturati.")}>Salva</button>
        </div>
      </div>

      <div style={card}>
        <b>Abbonamenti dei clienti</b>
        <div style={{ fontSize: 12, color: "#6b7280", marginTop: 4 }}>I clienti invitati dal CSE/CSP compaiono qui da soli, in prova, appena si registrano. Per passarli a pagante usa "Passa a pagante". Il modulo "Aggiungi" serve solo per le eccezioni.</div>
        <div style={{ marginTop: 8 }}>
          <select value={scelto} onChange={(e) => setScelto(e.target.value)} style={campo}>
            <option value="">Scegli il CSE/CSP...</option>
            {cse.map((c) => <option key={c.cse_id} value={c.cse_id}>{c.nome} — {c.email}</option>)}
          </select>
        </div>

        {scelto && (
          <>
            <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", marginTop: 12 }}>
              <input placeholder="Cliente" value={cliente} onChange={(e) => setCliente(e.target.value)} style={campo} />
              <input placeholder="Piano (es. 149)" value={piano} onChange={(e) => setPiano(e.target.value)} style={campo} />
              <select value={stato} onChange={(e) => setStato(e.target.value)} style={campo}>
                <option value="prova">In prova (0 €)</option>
                <option value="pagante">Pagante</option>
              </select>
              <input placeholder="Paga al mese € (se pagante)" value={importo} onChange={(e) => setImporto(e.target.value)} style={campo} inputMode="decimal" />
              <input type="date" value={dal} onChange={(e) => setDal(e.target.value)} style={campo} />
              <button
                style={btnPieno}
                onClick={() =>
                  esegui(
                    () => supabase.rpc("admin_registra_abbonamento", { p_cse: scelto, p_cliente: cliente, p_piano: piano, p_importo: Number(importo.replace(",", ".")) || 0, p_stato: stato, p_dal: dal }),
                    "Abbonamento registrato."
                  )
                }
              >
                Aggiungi
              </button>
            </div>
            <p style={{ fontSize: 12, color: "#6b7280" }}>Importo = quanto il cliente paga davvero al mese (se ha lo sconto del 50%, scrivi l&apos;importo scontato).</p>

            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr><th style={th}>Cliente</th><th style={th}>Piano</th><th style={th}>Paga/mese</th><th style={th}>Stato</th><th style={th}>Dal</th><th style={th}>Al</th><th style={th}></th></tr></thead>
              <tbody>
                {abb.map((a) => (
                  <tr key={a.id}>
                    <td style={td}>{a.cliente_nome}</td><td style={td}>{a.piano || "—"}</td><td style={td}>{euro(a.importo_mensile)}</td>
                    <td style={td}>{a.stato === "prova" ? "Prova" : "Pagante"}</td><td style={td}>{g(a.dal)}</td><td style={td}>{a.al ? g(a.al) : "in corso"}</td>
                    <td style={td}>
                      {!a.al && azioneDi !== a.id && (
                        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                          {a.stato === "prova" && <button style={btnVuoto} onClick={() => { setAzioneDi(a.id + ":paga"); setAzPiano(a.piano || ""); setAzImporto(""); }}>Passa a pagante</button>}
                          <button style={btnVuoto} onClick={() => { setAzioneDi(a.id + ":chiudi"); }}>Chiudi</button>
                        </div>
                      )}
                      {azioneDi === a.id + ":paga" && (
                        <div>
                          <input placeholder="Piano" value={azPiano} onChange={(e) => setAzPiano(e.target.value)} style={{ ...campo, marginBottom: 4 }} />
                          <input placeholder="Paga al mese €" value={azImporto} onChange={(e) => setAzImporto(e.target.value)} style={{ ...campo, marginBottom: 4 }} inputMode="decimal" />
                          <input type="date" value={azData} onChange={(e) => setAzData(e.target.value)} style={{ ...campo, marginBottom: 4 }} />
                          <button style={btnVuoto} onClick={() => { esegui(() => supabase.rpc("admin_passa_a_pagante", { p_id: a.id, p_piano: azPiano, p_importo: Number(azImporto.replace(",", ".")) || 0, p_dal: azData }), "Il cliente ora risulta pagante."); setAzioneDi(null); }}>Conferma</button>{" "}
                          <button style={btnVuoto} onClick={() => setAzioneDi(null)}>Indietro</button>
                        </div>
                      )}
                      {azioneDi === a.id + ":chiudi" && (
                        <div>
                          <label style={{ fontSize: 12 }}>Fino al <input type="date" value={azData} onChange={(e) => setAzData(e.target.value)} style={{ padding: 3 }} /></label>
                          <div style={{ marginTop: 4 }}>
                            <button style={btnVuoto} onClick={() => { esegui(() => supabase.rpc("admin_chiudi_abbonamento", { p_id: a.id, p_al: azData }), "Abbonamento chiuso."); setAzioneDi(null); }}>Conferma</button>{" "}
                            <button style={btnVuoto} onClick={() => setAzioneDi(null)}>Indietro</button>
                          </div>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {abb.length === 0 && <tr><td style={td} colSpan={7}>Nessun abbonamento registrato per questo CSE/CSP.</td></tr>}
              </tbody>
            </table>
          </>
        )}
      </div>

      <div style={card}>
        <b>Fatture ricevute dai CSE/CSP</b>
        <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 8 }}>
          <thead><tr><th style={th}>CSE/CSP</th><th style={th}>Trimestre</th><th style={th}>Fattura</th><th style={th}>Importo</th><th style={th}>Pagato</th></tr></thead>
          <tbody>
            {fatt.map((f) => (
              <tr key={f.id}>
                <td style={td}>{f.cse_nome}</td><td style={td}>T{f.trimestre} {f.anno}</td>
                <td style={td}>{f.numero_fattura || "—"} del {g(f.data_fattura)}</td><td style={td}>{euro(f.importo)}</td>
                <td style={td}>
                  {f.pagato_il ? `Pagato il ${g(f.pagato_il)}` : (
                    <button style={btnVuoto} onClick={() => esegui(() => supabase.rpc("admin_segna_pagato_genesivox", { p_id: f.id, p_data: oggiIso() }), "Segnata come pagata oggi.")}>Segna pagato oggi</button>
                  )}
                </td>
              </tr>
            ))}
            {fatt.length === 0 && <tr><td style={td} colSpan={5}>Nessuna fattura ricevuta.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
