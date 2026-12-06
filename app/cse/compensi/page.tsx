"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";

type Riga = {
  id: string; cantiere_id: string | null; cantiere_nome: string | null; cliente: string; importo: number; data_fattura: string;
  numero_fattura: string | null; note: string | null; annullato: boolean; annullato_il: string | null; annullato_motivo: string | null; creato_il: string;
  scadenza_pagamento: string | null; incassato_il: string | null;
};
type Cant = { id: string; nome: string };

const card: React.CSSProperties = { background: "#fff", border: "1px solid #e5e7eb", borderRadius: 16, padding: 18 };
const btnPieno: React.CSSProperties = { padding: "8px 16px", background: "#1a73e8", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 14 };
const btnVuoto: React.CSSProperties = { padding: "8px 16px", background: "#fff", color: "#374151", border: "1px solid #d1d5db", borderRadius: 8, cursor: "pointer", fontSize: 14 };
const campo: React.CSSProperties = { padding: 8, width: "100%", boxSizing: "border-box", border: "1px solid #ccc", borderRadius: 6, fontFamily: "inherit", fontSize: 14 };
const th: React.CSSProperties = { textAlign: "left", padding: "6px 8px", borderBottom: "2px solid #d1d5db", fontSize: 13 };
const td: React.CSSProperties = { padding: "6px 8px", borderBottom: "1px solid #eee", fontSize: 13, verticalAlign: "top" };
const TRIM = ["Gen – Mar", "Apr – Giu", "Lug – Set", "Ott – Dic"];

function euro(n: number) {
  return Number(n).toLocaleString("it-IT", { style: "currency", currency: "EUR" });
}
function stato(r: Riga): "annullato" | "incassato" | "ritardo" | "da_incassare" {
  if (r.annullato) return "annullato";
  if (r.incassato_il) return "incassato";
  if (r.scadenza_pagamento && new Date(r.scadenza_pagamento + "T23:59:59") < new Date()) return "ritardo";
  return "da_incassare";
}
function giorni(d: string) {
  return new Date(d).toLocaleDateString("it-IT");
}

function periodo(anno: number, t: number) {
  const m = t * 3;
  const fine = new Date(Date.UTC(anno, m + 3, 0)).getUTCDate();
  const p = (n: number) => String(n).padStart(2, "0");
  return { da: `${anno}-${p(m + 1)}-01`, a: `${anno}-${p(m + 3)}-${p(fine)}` };
}

export default function CompensiPage() {
  const oggi = new Date();
  const [anno, setAnno] = useState(oggi.getFullYear());
  const [trim, setTrim] = useState(Math.floor(oggi.getMonth() / 3));
  const [righe, setRighe] = useState<Riga[]>([]);
  const [aperti, setAperti] = useState<Riga[]>([]);
  const [vista, setVista] = useState<"elenco" | "cliente" | "cantiere" | "aperti">("elenco");
  const [scadenza, setScadenza] = useState("");
  const [incassaDi, setIncassaDi] = useState<string | null>(null);
  const [dataIncasso, setDataIncasso] = useState(new Date().toISOString().slice(0, 10));
  const [cantieri, setCantieri] = useState<Cant[]>([]);
  const [errore, setErrore] = useState<string | null>(null);
  const [caricamento, setCaricamento] = useState(true);

  const [aperto, setAperto] = useState(false);
  const [cliente, setCliente] = useState("");
  const [cantiere, setCantiere] = useState("");
  const [importo, setImporto] = useState("");
  const [dataF, setDataF] = useState(new Date().toISOString().slice(0, 10));
  const [numero, setNumero] = useState("");
  const [note, setNote] = useState("");

  const [annullaDi, setAnnullaDi] = useState<string | null>(null);
  const [motivo, setMotivo] = useState("");

  async function carica() {
    const p = periodo(anno, trim);
    const { data, error } = await supabase.rpc("elenco_compensi_cse", { p_da: p.da, p_a: p.a });
    if (error) setErrore("Per usare il registro manca un aggiornamento del database (0085). " + error.message);
    else setRighe((data as Riga[]) || []);
    const { data: ap } = await supabase.rpc("elenco_compensi_cse", { p_da: p.da, p_a: p.a, p_solo_aperti: true });
    setAperti((ap as Riga[]) || []);
    setCaricamento(false);
  }

  useEffect(() => {
    async function cant() {
      const { data: u } = await supabase.auth.getUser();
      const uid = u?.user?.id;
      const { data } = await supabase.rpc("elenco_collegamenti_cse", { p_cantiere: null });
      const lis = ((data as any[]) || [])
        .filter((c: any) => c.cse_id === uid && c.stato === "approvato")
        .map((c: any) => ({ id: c.cantiere_id, nome: c.cantiere_nome })) as Cant[];
      setCantieri(lis);
    }
    cant();
  }, []);
  useEffect(() => {
    carica();
  }, [anno, trim]);

  async function aggiungi() {
    setErrore(null);
    const val = Number(importo.replace(",", "."));
    if (!cliente.trim()) return setErrore("Scrivi il nome del cliente.");
    if (!val || val <= 0) return setErrore("Scrivi un importo maggiore di zero.");
    const { error } = await supabase.rpc("aggiungi_compenso_cse", {
      p_cliente: cliente, p_cantiere: cantiere || null, p_importo: val, p_data: dataF, p_numero: numero, p_note: note, p_scadenza: scadenza || null,
    });
    if (error) return setErrore(error.message);
    setAperto(false); setCliente(""); setCantiere(""); setImporto(""); setNumero(""); setNote(""); setScadenza("");
    window.dispatchEvent(new Event("avvisi-aggiornati"));
    carica();
  }

  async function incassa(id: string) {
    setErrore(null);
    const { error } = await supabase.rpc("segna_incassato_cse", { p_id: id, p_data: dataIncasso });
    if (error) return setErrore(error.message);
    setIncassaDi(null);
    window.dispatchEvent(new Event("avvisi-aggiornati"));
    carica();
  }

  async function annulla(id: string) {
    setErrore(null);
    const { error } = await supabase.rpc("annulla_compenso_cse", { p_id: id, p_motivo: motivo });
    if (error) return setErrore(error.message);
    setAnnullaDi(null); setMotivo("");
    window.dispatchEvent(new Event("avvisi-aggiornati"));
    carica();
  }

  const valide = righe.filter((r) => !r.annullato);
  const totale = valide.reduce((s, r) => s + Number(r.importo), 0);
  const incassatoTrim = valide.filter((r) => r.incassato_il).reduce((s, r) => s + Number(r.importo), 0);
  const daIncassare = aperti.reduce((s, r) => s + Number(r.importo), 0);
  const inRitardo = aperti.filter((r) => stato(r) === "ritardo");
  const trenta = new Date();
  trenta.setDate(trenta.getDate() + 30);
  const inScadenza = aperti.filter((r) => stato(r) === "da_incassare" && r.scadenza_pagamento && new Date(r.scadenza_pagamento + "T00:00:00") <= trenta);
  const somma = (l: Riga[]) => l.reduce((s, r) => s + Number(r.importo), 0);

  function scaricaCsv() {
    const esc = (v: any) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lista = vista === "aperti" ? aperti : righe;
    const righeCsv = [["Data fattura", "Numero", "Cliente", "Cantiere", "Importo", "Scadenza pagamento", "Stato", "Incassato il", "Note"].map(esc).join(";")];
    lista.forEach((r) => {
      const s = stato(r);
      const et = s === "annullato" ? `ANNULLATO: ${r.annullato_motivo || ""}` : s === "incassato" ? "Incassato" : s === "ritardo" ? "In ritardo" : "Da incassare";
      righeCsv.push(
        [
          giorni(r.data_fattura), r.numero_fattura, r.cliente, r.cantiere_nome, Number(r.importo).toFixed(2).replace(".", ","),
          r.scadenza_pagamento ? giorni(r.scadenza_pagamento) : "", et, r.incassato_il ? giorni(r.incassato_il) : "", r.note,
        ].map(esc).join(";")
      );
    });
    const blob = new Blob(["﻿" + righeCsv.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = vista === "aperti" ? "da_incassare.csv" : `compensi_clienti_${anno}_T${trim + 1}.csv`;
    a.click();
  }

  if (caricamento) return <p style={{ padding: 24 }}>Caricamento...</p>;

  const colori: Record<string, { t: string; c: string; b: string }> = {
    incassato: { t: "Incassato", c: "#166534", b: "#e6f6ec" },
    ritardo: { t: "In ritardo", c: "#c0392b", b: "#fdecea" },
    da_incassare: { t: "Da incassare", c: "#1d4ed8", b: "#e8f0fe" },
    annullato: { t: "Annullato", c: "#6b7280", b: "#f3f4f6" },
  };

  function azioni(r: Riga) {
    const s = stato(r);
    if (s === "annullato") return <span style={{ color: "#c0392b" }}>Annullato: {r.annullato_motivo}</span>;
    if (incassaDi === r.id)
      return (
        <div>
          <label style={{ fontSize: 12 }}>Incassato il <input type="date" value={dataIncasso} onChange={(e) => setDataIncasso(e.target.value)} style={{ padding: 3 }} /></label>
          <div style={{ marginTop: 4 }}>
            <button style={{ ...btnPieno, padding: "3px 10px" }} onClick={() => incassa(r.id)}>Conferma</button>{" "}
            <button style={{ ...btnVuoto, padding: "3px 10px" }} onClick={() => setIncassaDi(null)}>Indietro</button>
          </div>
        </div>
      );
    if (annullaDi === r.id)
      return (
        <div>
          <input placeholder="Motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} style={{ ...campo, marginBottom: 4 }} />
          <button style={{ ...btnVuoto, padding: "3px 10px" }} onClick={() => annulla(r.id)}>Conferma</button>{" "}
          <button style={{ ...btnVuoto, padding: "3px 10px" }} onClick={() => setAnnullaDi(null)}>Indietro</button>
        </div>
      );
    return (
      <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
        {s !== "incassato" && <button style={{ ...btnVuoto, padding: "3px 10px", color: "#166534", borderColor: "#16a34a" }} onClick={() => { setIncassaDi(r.id); setAnnullaDi(null); }}>Segna incassato</button>}
        <button style={{ ...btnVuoto, padding: "3px 10px" }} onClick={() => { setAnnullaDi(r.id); setIncassaDi(null); setMotivo(""); }}>Annulla</button>
      </div>
    );
  }

  function tabella(lista: Riga[], mostraCliente = true) {
    return (
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={th}>Fattura</th>
            {mostraCliente && <th style={th}>Cliente</th>}
            <th style={th}>Cantiere</th>
            <th style={th}>Scadenza</th>
            <th style={th}>Stato</th>
            <th style={{ ...th, textAlign: "right" }}>Importo</th>
            <th style={th}></th>
          </tr>
        </thead>
        <tbody>
          {lista.map((r) => {
            const s = stato(r);
            const k = colori[s];
            return (
              <tr key={r.id} style={s === "annullato" ? { opacity: 0.55 } : undefined}>
                <td style={td}>{r.numero_fattura || "—"}<div style={{ color: "#6b7280" }}>{giorni(r.data_fattura)}</div></td>
                {mostraCliente && <td style={td}>{r.cliente}{r.note ? <div style={{ color: "#6b7280" }}>{r.note}</div> : null}</td>}
                <td style={td}>{r.cantiere_nome || "—"}</td>
                <td style={{ ...td, color: s === "ritardo" ? "#c0392b" : undefined, fontWeight: s === "ritardo" ? 700 : 400 }}>{r.scadenza_pagamento ? giorni(r.scadenza_pagamento) : "—"}</td>
                <td style={td}>
                  <span style={{ padding: "2px 8px", borderRadius: 999, fontSize: 12, fontWeight: 700, color: k.c, background: k.b }}>{k.t}</span>
                  {r.incassato_il && <div style={{ color: "#166534" }}>il {giorni(r.incassato_il)}</div>}
                </td>
                <td style={{ ...td, textAlign: "right", textDecoration: s === "annullato" ? "line-through" : "none" }}>{euro(r.importo)}</td>
                <td style={td}>{azioni(r)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  }

  function raggruppa(lista: Riga[], chiave: (r: Riga) => string) {
    const m: Record<string, Riga[]> = {};
    lista.filter((r) => !r.annullato).forEach((r) => {
      const k = chiave(r);
      (m[k] = m[k] || []).push(r);
    });
    return Object.keys(m).sort().map((k) => {
      const l = m[k];
      const tot = somma(l);
      const inc = somma(l.filter((r) => r.incassato_il));
      return (
        <div key={k} style={{ ...card, marginBottom: 12, overflowX: "auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
            <div style={{ fontSize: 17, fontWeight: 700, color: "#1e3a5f" }}>{k}</div>
            <div style={{ fontSize: 13, color: "#4b5563" }}>
              Fatturato {euro(tot)} · incassato {euro(inc)} · <b style={{ color: tot - inc > 0 ? "#c0392b" : "#166534" }}>da incassare {euro(tot - inc)}</b>
            </div>
          </div>
          {tabella(l, vista !== "cliente")}
        </div>
      );
    });
  }

  const tabs: [typeof vista, string][] = [["elenco", "Elenco del trimestre"], ["cliente", "Per cliente"], ["cantiere", "Per cantiere"], ["aperti", "Tutto da incassare"]];
  const baseLista = vista === "aperti" ? aperti : righe;

  return (
    <div style={{ padding: "32px 24px", fontFamily: "sans-serif", maxWidth: 1000, margin: "0 auto" }}>
      <Link href="/cse" style={{ color: "#1a73e8", textDecoration: "none", fontSize: 14 }}>← Il tuo pannello</Link>
      <h1 style={{ margin: "8px 0 4px", fontSize: 28 }}>💶 Compensi clienti</h1>
      <p style={{ color: "#6b7280", marginTop: 0 }}>
        Quanto fatturi ai tuoi clienti, chi deve ancora pagare e quando scade. Lo vedi solo tu. Le righe non si cancellano: se sbagli, le annulli con un motivo e ne scrivi una nuova.
      </p>
      {errore && <div style={{ ...card, marginBottom: 12, color: "#c0392b", background: "#fdecea", borderColor: "#f5c6c0" }}>{errore}</div>}

      <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", marginBottom: 14 }}>
        <div style={card}><div style={{ fontSize: 12, color: "#6b7280" }}>DA INCASSARE IN TOTALE</div><div style={{ fontSize: 24, fontWeight: 700, color: "#1e3a5f" }}>{euro(daIncassare)}</div></div>
        <div style={{ ...card, borderColor: inRitardo.length ? "#c0392b" : "#e5e7eb" }}><div style={{ fontSize: 12, color: "#6b7280" }}>IN RITARDO ({inRitardo.length})</div><div style={{ fontSize: 24, fontWeight: 700, color: inRitardo.length ? "#c0392b" : "#166534" }}>{euro(somma(inRitardo))}</div></div>
        <div style={card}><div style={{ fontSize: 12, color: "#6b7280" }}>SCADE NEI PROSSIMI 30 GIORNI ({inScadenza.length})</div><div style={{ fontSize: 24, fontWeight: 700, color: "#1e3a5f" }}>{euro(somma(inScadenza))}</div></div>
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
        {vista !== "aperti" && (
          <>
            <select value={anno} onChange={(e) => setAnno(Number(e.target.value))} style={{ ...campo, width: 100 }}>
              {[oggi.getFullYear() - 1, oggi.getFullYear(), oggi.getFullYear() + 1].map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
            <select value={trim} onChange={(e) => setTrim(Number(e.target.value))} style={{ ...campo, width: 140 }}>
              {TRIM.map((t, i) => <option key={t} value={i}>{t}</option>)}
            </select>
          </>
        )}
        <button style={btnPieno} onClick={() => setAperto(!aperto)}>+ Registra una fattura</button>
        <button style={btnVuoto} onClick={scaricaCsv} disabled={baseLista.length === 0}>⬇ Scarica (Excel/CSV)</button>
      </div>

      {aperto && (
        <div style={{ ...card, marginBottom: 14 }}>
          <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
            <input placeholder="Cliente (committente o impresa)" value={cliente} onChange={(e) => setCliente(e.target.value)} style={campo} />
            <select value={cantiere} onChange={(e) => setCantiere(e.target.value)} style={campo}>
              <option value="">Cantiere (facoltativo)</option>
              {cantieri.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
            <input placeholder="Importo in € (es. 1500,00)" value={importo} onChange={(e) => setImporto(e.target.value)} style={campo} inputMode="decimal" />
            <label style={{ fontSize: 12, color: "#6b7280" }}>Data fattura<input type="date" value={dataF} onChange={(e) => setDataF(e.target.value)} style={campo} /></label>
            <label style={{ fontSize: 12, color: "#6b7280" }}>Scadenza pagamento<input type="date" value={scadenza} onChange={(e) => setScadenza(e.target.value)} style={campo} /></label>
            <input placeholder="Numero fattura (facoltativo)" value={numero} onChange={(e) => setNumero(e.target.value)} style={campo} />
            <input placeholder="Note (facoltativo)" value={note} onChange={(e) => setNote(e.target.value)} style={campo} />
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <button style={btnPieno} onClick={aggiungi}>Salva</button>
            <button style={btnVuoto} onClick={() => setAperto(false)}>Annulla</button>
          </div>
        </div>
      )}

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
        {tabs.map(([k, et]) => (
          <button key={k} onClick={() => setVista(k)} style={{ ...btnVuoto, padding: "6px 14px", ...(vista === k ? { background: "#1e3a5f", color: "#fff", borderColor: "#1e3a5f" } : {}) }}>{et}</button>
        ))}
      </div>

      {vista !== "aperti" && (
        <div style={{ fontSize: 13, color: "#4b5563", marginBottom: 8 }}>
          Fatturato nel trimestre: <b>{euro(totale)}</b> · di cui incassato <b>{euro(incassatoTrim)}</b>
        </div>
      )}

      {baseLista.length === 0 ? (
        <div style={{ ...card, color: "#6b7280" }}>{vista === "aperti" ? "Niente da incassare: tutto in regola." : "Nessuna fattura registrata in questo trimestre."}</div>
      ) : vista === "cliente" ? (
        raggruppa(righe, (r) => r.cliente)
      ) : vista === "cantiere" ? (
        raggruppa(righe, (r) => r.cantiere_nome || "Senza cantiere")
      ) : (
        <div style={{ ...card, overflowX: "auto" }}>{tabella(baseLista)}</div>
      )}
    </div>
  );
}
