"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

type Sosp = {
  id: string;
  cantiere_id: string;
  cantiere_nome: string;
  impresa_id: string | null;
  impresa_nome: string | null;
  lavorazione: string | null;
  motivo: string;
  sospesa_il: string;
  sospesa_da_nome: string | null;
  ripresa_il: string | null;
  ripresa_motivo: string | null;
  ripresa_da_nome: string | null;
  attiva: boolean;
  da_vedere: boolean;
  puo_gestire: boolean;
};
type Persona = { id: string; email: string; nome: string };

const card: React.CSSProperties = { background: "#fff", border: "1px solid #e5e7eb", borderRadius: 16, padding: 18 };
const btnPieno: React.CSSProperties = { padding: "8px 16px", background: "#1a73e8", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 14 };
const btnRosso: React.CSSProperties = { padding: "8px 16px", background: "#c0392b", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 14 };
const btnVuoto: React.CSSProperties = { padding: "8px 16px", background: "#fff", color: "#374151", border: "1px solid #d1d5db", borderRadius: 8, cursor: "pointer", fontSize: 14 };
const campo: React.CSSProperties = { padding: 8, width: "100%", boxSizing: "border-box", border: "1px solid #ccc", borderRadius: 6, fontFamily: "inherit", fontSize: 14 };

function data(t: string) {
  return new Date(t).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" });
}
function etichetta(p: Persona) {
  return p.nome && p.nome.toLowerCase() !== p.email.toLowerCase() ? `${p.nome} — ${p.email}` : p.email;
}

export default function SospensioniPage() {
  const params = useParams();
  const cantiereId = params.id as string;

  const [righe, setRighe] = useState<Sosp[]>([]);
  const [persone, setPersone] = useState<Persona[]>([]);
  const [eCse, setECse] = useState(false);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState<string | null>(null);

  const [apriForm, setApriForm] = useState(false);
  const [tutto, setTutto] = useState(true);
  const [impresaId, setImpresaId] = useState("");
  const [cerca, setCerca] = useState("");
  const [lavorazione, setLavorazione] = useState("");
  const [motivo, setMotivo] = useState("");
  const [invio, setInvio] = useState(false);

  const [ripresaDi, setRipresaDi] = useState<string | null>(null);
  const [motivoRipresa, setMotivoRipresa] = useState("");

  async function carica() {
    const { data: elenco, error } = await supabase.rpc("elenco_sospensioni", { p_cantiere: cantiereId });
    if (error) {
      setErrore("Per usare le sospensioni manca un aggiornamento del database (0080). " + error.message);
    } else {
      setRighe((elenco as Sosp[]) || []);
    }
    const { data: flag } = await supabase.rpc("sono_cse_del_cantiere", { p_cantiere: cantiereId });
    setECse(flag === true);
    if (flag === true) {
      const { data: pc } = await supabase.rpc("persone_assegnabili_cse", { p_cantiere: cantiereId });
      setPersone(((pc as any[]) || []).map((p: any) => ({ id: p.id, email: p.email, nome: p.impresa || "" })));
    }
    setCaricamento(false);
  }

  useEffect(() => {
    if (cantiereId) carica();
  }, [cantiereId]);

  function aggiornaAvvisi() {
    window.dispatchEvent(new Event("avvisi-aggiornati"));
  }

  async function sospendi() {
    setErrore(null);
    if (!motivo.trim()) return setErrore("Scrivi il motivo della sospensione.");
    if (!tutto && !impresaId) return setErrore("Scegli l'impresa, oppure seleziona \"Tutto il cantiere\".");
    setInvio(true);
    const { error } = await supabase.rpc("sospendi_lavori", {
      p_cantiere: cantiereId,
      p_impresa: tutto ? null : impresaId,
      p_lavorazione: lavorazione,
      p_motivo: motivo,
    });
    setInvio(false);
    if (error) return setErrore(error.message);
    setApriForm(false);
    setMotivo("");
    setLavorazione("");
    setImpresaId("");
    setCerca("");
    setTutto(true);
    aggiornaAvvisi();
    carica();
  }

  async function riprendi(id: string) {
    setErrore(null);
    if (!motivoRipresa.trim()) return setErrore("Scrivi il motivo della ripresa.");
    const { error } = await supabase.rpc("riprendi_lavori", { p_id: id, p_motivo: motivoRipresa });
    if (error) return setErrore(error.message);
    setRipresaDi(null);
    setMotivoRipresa("");
    aggiornaAvvisi();
    carica();
  }

  async function presaVisione(id: string) {
    setErrore(null);
    const { error } = await supabase.rpc("presa_visione_sospensione", { p_id: id });
    if (error) return setErrore(error.message);
    aggiornaAvvisi();
    carica();
  }

  if (caricamento) return <p style={{ padding: 24 }}>Caricamento...</p>;

  const attive = righe.filter((r) => r.attiva);
  const storico = righe.filter((r) => !r.attiva);
  const q = cerca.trim().toLowerCase();
  const trovate = persone.filter((p) => !q || etichetta(p).toLowerCase().includes(q));
  const scelta = persone.find((p) => p.id === impresaId);

  function scheda(r: Sosp) {
    const dove = r.impresa_nome ? `Impresa: ${r.impresa_nome}` : "Tutto il cantiere";
    return (
      <div key={r.id} style={{ ...card, borderLeft: `6px solid ${r.attiva ? "#c0392b" : "#16a34a"}` }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: r.attiva ? "#c0392b" : "#166534", textTransform: "uppercase" }}>
          {r.attiva ? "⛔ Lavori sospesi" : "✓ Lavori ripresi"}
        </div>
        <div style={{ fontSize: 18, fontWeight: 700, color: "#1e3a5f", marginTop: 2 }}>{dove}</div>
        {r.lavorazione && <div style={{ fontSize: 14, color: "#4b5563" }}>Lavorazione: {r.lavorazione}</div>}
        <div style={{ fontSize: 14, marginTop: 6 }}>
          <b>Motivo:</b> {r.motivo}
        </div>
        <div style={{ fontSize: 12, color: "#6b7280", marginTop: 4 }}>
          Sospesi il {data(r.sospesa_il)}
          {r.sospesa_da_nome ? ` da ${r.sospesa_da_nome}` : ""}
        </div>
        {!r.attiva && r.ripresa_il && (
          <div style={{ marginTop: 8, fontSize: 14, background: "#e6f6ec", borderRadius: 8, padding: 8 }}>
            <b>Ripresa il {data(r.ripresa_il)}</b>
            {r.ripresa_da_nome ? ` · ${r.ripresa_da_nome}` : ""}
            <div>{r.ripresa_motivo}</div>
          </div>
        )}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
          {r.da_vedere && (
            <button style={r.attiva ? btnRosso : btnVuoto} onClick={() => presaVisione(r.id)}>
              Presa visione
            </button>
          )}
          {r.attiva && r.puo_gestire && ripresaDi !== r.id && (
            <button style={btnPieno} onClick={() => { setRipresaDi(r.id); setMotivoRipresa(""); }}>
              Riprendi i lavori
            </button>
          )}
        </div>
        {r.attiva && r.puo_gestire && ripresaDi === r.id && (
          <div style={{ marginTop: 10 }}>
            <textarea
              rows={3}
              placeholder="Motivo della ripresa (cosa è stato sistemato)"
              value={motivoRipresa}
              onChange={(e) => setMotivoRipresa(e.target.value)}
              style={campo}
            />
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button style={btnPieno} onClick={() => riprendi(r.id)}>Conferma la ripresa</button>
              <button style={btnVuoto} onClick={() => setRipresaDi(null)}>Annulla</button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={{ padding: "32px 24px", fontFamily: "sans-serif", maxWidth: 860, margin: "0 auto" }}>
      <h1 style={{ margin: "0 0 4px", fontSize: 28 }}>⛔ Sospensione dei lavori</h1>
      <p style={{ color: "#6b7280", marginTop: 0 }}>
        Solo il CSE/CSP del cantiere può sospendere e riprendere i lavori. Ogni sospensione resta nello storico e non si può modificare né cancellare.
      </p>

      {errore && <div style={{ ...card, marginBottom: 12, color: "#c0392b", background: "#fdecea", borderColor: "#f5c6c0" }}>{errore}</div>}

      {eCse && !apriForm && (
        <button style={btnRosso} onClick={() => setApriForm(true)}>
          Sospendi i lavori
        </button>
      )}

      {eCse && apriForm && (
        <div style={{ ...card, borderColor: "#c0392b", marginBottom: 16 }}>
          <h3 style={{ marginTop: 0 }}>Nuova sospensione</h3>
          <div style={{ display: "flex", gap: 16, marginBottom: 10, flexWrap: "wrap" }}>
            <label style={{ fontSize: 14 }}>
              <input type="radio" checked={tutto} onChange={() => setTutto(true)} /> Tutto il cantiere
            </label>
            <label style={{ fontSize: 14 }}>
              <input type="radio" checked={!tutto} onChange={() => setTutto(false)} /> Una sola impresa
            </label>
          </div>

          {!tutto &&
            (scelta ? (
              <div style={{ display: "flex", alignItems: "center", gap: 8, border: "2px solid #16a34a", background: "#e6f6ec", borderRadius: 8, padding: "6px 10px", maxWidth: 360, marginBottom: 10 }}>
                <span style={{ flex: 1, fontSize: 14, color: "#166534", fontWeight: 600 }}>✓ {etichetta(scelta)}</span>
                <button type="button" onClick={() => { setImpresaId(""); setCerca(""); }} style={{ padding: "3px 8px", fontSize: 12, border: "1px solid #ccc", borderRadius: 6, background: "#fff", cursor: "pointer" }}>
                  Cambia
                </button>
              </div>
            ) : (
              <div style={{ maxWidth: 360, marginBottom: 10 }}>
                <input placeholder="Cerca impresa o email" value={cerca} onChange={(e) => setCerca(e.target.value)} style={campo} />
                <div style={{ maxHeight: 180, overflowY: "auto", border: "1px solid #e4e7ec", borderRadius: 6, marginTop: 4 }}>
                  {trovate.map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => { setImpresaId(p.id); setCerca(""); }}
                      style={{ display: "block", width: "100%", textAlign: "left", padding: "8px 10px", background: "#fff", border: "none", borderBottom: "1px solid #f0f0f0", cursor: "pointer", fontSize: 14 }}
                    >
                      {etichetta(p)}
                    </button>
                  ))}
                  {trovate.length === 0 && <div style={{ padding: 10, fontSize: 13, color: "#888" }}>Nessuna impresa trovata.</div>}
                </div>
              </div>
            ))}

          <input placeholder="Lavorazione interessata (facoltativo, es. ponteggio lato nord)" value={lavorazione} onChange={(e) => setLavorazione(e.target.value)} style={{ ...campo, marginBottom: 8 }} />
          <textarea rows={4} placeholder="Motivo della sospensione (obbligatorio): quale pericolo grave e imminente hai riscontrato" value={motivo} onChange={(e) => setMotivo(e.target.value)} style={campo} />
          <p style={{ fontSize: 12, color: "#6b7280" }}>La data e l'ora si registrano da sole al momento della conferma.</p>
          <div style={{ display: "flex", gap: 8 }}>
            <button style={btnRosso} disabled={invio} onClick={sospendi}>
              {invio ? "Invio..." : "Conferma la sospensione"}
            </button>
            <button style={btnVuoto} onClick={() => setApriForm(false)}>Annulla</button>
          </div>
        </div>
      )}

      <h2 style={{ fontSize: 18, marginTop: 24 }}>In corso</h2>
      {attive.length === 0 && <div style={{ ...card, color: "#16a34a", fontWeight: 600 }}>Nessuna sospensione in corso.</div>}
      <div style={{ display: "grid", gap: 12 }}>
        {attive.map((r) => scheda(r))}
      </div>

      {storico.length > 0 && (
        <>
          <h2 style={{ fontSize: 18, marginTop: 28 }}>Storico</h2>
          <div style={{ display: "grid", gap: 12 }}>
            {storico.map((r) => scheda(r))}
          </div>
        </>
      )}
    </div>
  );
}
