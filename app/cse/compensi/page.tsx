"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";

type Riga = {
  id: string; cantiere_id: string | null; cantiere_nome: string | null; cliente: string; importo: number; data_fattura: string;
  numero_fattura: string | null; note: string | null; annullato: boolean; annullato_il: string | null; annullato_motivo: string | null; creato_il: string;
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
    if (error) setErrore("Per usare il registro manca un aggiornamento del database (0084). " + error.message);
    else setRighe((data as Riga[]) || []);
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
      p_cliente: cliente, p_cantiere: cantiere || null, p_importo: val, p_data: dataF, p_numero: numero, p_note: note,
    });
    if (error) return setErrore(error.message);
    setAperto(false); setCliente(""); setCantiere(""); setImporto(""); setNumero(""); setNote("");
    carica();
  }

  async function annulla(id: string) {
    setErrore(null);
    const { error } = await supabase.rpc("annulla_compenso_cse", { p_id: id, p_motivo: motivo });
    if (error) return setErrore(error.message);
    setAnnullaDi(null); setMotivo("");
    carica();
  }

  const valide = righe.filter((r) => !r.annullato);
  const totale = valide.reduce((s, r) => s + Number(r.importo), 0);

  function scaricaCsv() {
    const esc = (v: any) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const righeCsv = [["Data fattura", "Numero", "Cliente", "Cantiere", "Importo", "Stato", "Note"].map(esc).join(";")];
    righe.forEach((r) =>
      righeCsv.push(
        [
          new Date(r.data_fattura).toLocaleDateString("it-IT"), r.numero_fattura, r.cliente, r.cantiere_nome,
          Number(r.importo).toFixed(2).replace(".", ","), r.annullato ? `ANNULLATO: ${r.annullato_motivo || ""}` : "Valido", r.note,
        ].map(esc).join(";")
      )
    );
    righeCsv.push(["", "", "", "Totale (esclusi annullati)", totale.toFixed(2).replace(".", ","), "", ""].map(esc).join(";"));
    const blob = new Blob(["﻿" + righeCsv.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `compensi_${anno}_T${trim + 1}.csv`;
    a.click();
  }

  if (caricamento) return <p style={{ padding: 24 }}>Caricamento...</p>;

  return (
    <div style={{ padding: "32px 24px", fontFamily: "sans-serif", maxWidth: 960, margin: "0 auto" }}>
      <Link href="/cse" style={{ color: "#1a73e8", textDecoration: "none", fontSize: 14 }}>← Il tuo pannello</Link>
      <h1 style={{ margin: "8px 0 4px", fontSize: 28 }}>💶 Registro compensi</h1>
      <p style={{ color: "#6b7280", marginTop: 0 }}>
        Qui registri i compensi fatturati ai tuoi clienti. Lo vedi solo tu. Le righe non si cancellano: se sbagli, le annulli con un motivo e ne scrivi una nuova.
      </p>
      {errore && <div style={{ ...card, marginBottom: 12, color: "#c0392b", background: "#fdecea", borderColor: "#f5c6c0" }}>{errore}</div>}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 14 }}>
        <select value={anno} onChange={(e) => setAnno(Number(e.target.value))} style={{ ...campo, width: 100 }}>
          {[oggi.getFullYear() - 1, oggi.getFullYear(), oggi.getFullYear() + 1].map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <select value={trim} onChange={(e) => setTrim(Number(e.target.value))} style={{ ...campo, width: 140 }}>
          {TRIM.map((t, i) => <option key={t} value={i}>{t}</option>)}
        </select>
        <button style={btnPieno} onClick={() => setAperto(!aperto)}>+ Registra un compenso</button>
        <button style={btnVuoto} onClick={scaricaCsv} disabled={righe.length === 0}>⬇ Scarica (Excel/CSV)</button>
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
            <input type="date" value={dataF} onChange={(e) => setDataF(e.target.value)} style={campo} />
            <input placeholder="Numero fattura (facoltativo)" value={numero} onChange={(e) => setNumero(e.target.value)} style={campo} />
            <input placeholder="Note (facoltativo)" value={note} onChange={(e) => setNote(e.target.value)} style={campo} />
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <button style={btnPieno} onClick={aggiungi}>Salva</button>
            <button style={btnVuoto} onClick={() => setAperto(false)}>Annulla</button>
          </div>
        </div>
      )}

      <div style={{ ...card, marginBottom: 14, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <div><div style={{ fontSize: 12, color: "#6b7280" }}>TOTALE FATTURATO NEL TRIMESTRE</div><div style={{ fontSize: 28, fontWeight: 700, color: "#1e3a5f" }}>{euro(totale)}</div></div>
        <div style={{ fontSize: 13, color: "#6b7280", alignSelf: "flex-end" }}>{valide.length} compensi validi · gli annullati non sono nel totale</div>
      </div>

      <div style={{ ...card, overflowX: "auto" }}>
        {righe.length === 0 ? (
          <div style={{ color: "#6b7280" }}>Nessun compenso registrato in questo trimestre.</div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr><th style={th}>Data</th><th style={th}>Fattura</th><th style={th}>Cliente</th><th style={th}>Cantiere</th><th style={{ ...th, textAlign: "right" }}>Importo</th><th style={th}></th></tr></thead>
            <tbody>
              {righe.map((r) => (
                <tr key={r.id} style={r.annullato ? { opacity: 0.55, textDecoration: "line-through" } : undefined}>
                  <td style={td}>{new Date(r.data_fattura).toLocaleDateString("it-IT")}</td>
                  <td style={td}>{r.numero_fattura || "—"}</td>
                  <td style={td}>{r.cliente}{r.note ? <div style={{ color: "#6b7280" }}>{r.note}</div> : null}</td>
                  <td style={td}>{r.cantiere_nome || "—"}</td>
                  <td style={{ ...td, textAlign: "right" }}>{euro(r.importo)}</td>
                  <td style={{ ...td, textDecoration: "none" }}>
                    {r.annullato ? (
                      <span style={{ color: "#c0392b", textDecoration: "none", display: "inline-block" }}>Annullato: {r.annullato_motivo}</span>
                    ) : annullaDi === r.id ? (
                      <div>
                        <input placeholder="Motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} style={{ ...campo, marginBottom: 4 }} />
                        <button style={{ ...btnVuoto, padding: "3px 10px" }} onClick={() => annulla(r.id)}>Conferma</button>{" "}
                        <button style={{ ...btnVuoto, padding: "3px 10px" }} onClick={() => setAnnullaDi(null)}>Indietro</button>
                      </div>
                    ) : (
                      <button style={{ ...btnVuoto, padding: "3px 10px" }} onClick={() => { setAnnullaDi(r.id); setMotivo(""); }}>Annulla</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
