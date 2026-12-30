"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { messaggioCaricamento } from "@/lib/erroriCaricamento";

type Riga = {
  documento_id: string | null; tipo: string; etichetta: string; riferimento: string; versione: number | null; versione_id: string | null;
  nome_file: string | null; storage_path: string | null; caricato_il: string | null; nota: string | null;
  firmato_il: string | null; firmato_da_nome: string | null; prossima_revisione: string | null; stato: string; puo_gestire: boolean;
};
type Versione = {
  versione_id: string; versione: number; nome_file: string; storage_path: string; nota: string | null;
  caricato_da_nome: string | null; creato_il: string; firmato_il: string | null; firmato_da_nome: string | null;
};

const card: React.CSSProperties = { background: "#fff", border: "1px solid #e5e7eb", borderRadius: 16, padding: 16 };
const btnPieno: React.CSSProperties = { padding: "7px 14px", background: "#1a73e8", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 13 };
const btnVuoto: React.CSSProperties = { padding: "7px 14px", background: "#fff", color: "#374151", border: "1px solid #d1d5db", borderRadius: 8, cursor: "pointer", fontSize: 13 };
const campo: React.CSSProperties = { padding: 8, width: "100%", boxSizing: "border-box", border: "1px solid #ccc", borderRadius: 6, fontFamily: "inherit", fontSize: 14 };

const STATI: Record<string, { testo: string; colore: string; sfondo: string }> = {
  mancante: { testo: "Da caricare", colore: "#b45309", sfondo: "#fff8e1" },
  caricato: { testo: "Caricato, da firmare", colore: "#1d4ed8", sfondo: "#e8f0fe" },
  firmato: { testo: "Firmato", colore: "#166534", sfondo: "#e6f6ec" },
  da_aggiornare: { testo: "Da aggiornare", colore: "#c0392b", sfondo: "#fdecea" },
};

function g(d: string | null) {
  return d ? new Date(d).toLocaleDateString("it-IT") : "—";
}
function gh(d: string | null) {
  return d ? new Date(d).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" }) : "—";
}

export default function AdempimentiPage() {
  const params = useParams();
  const cantiereId = params.id as string;

  const [righe, setRighe] = useState<Riga[]>([]);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState<string | null>(null);

  const [formDi, setFormDi] = useState<string | null>(null); // chiave della riga con il modulo aperto
  const [titoloAltro, setTitoloAltro] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [nota, setNota] = useState("");
  const [revisione, setRevisione] = useState("");
  const [invio, setInvio] = useState(false);

  const [storicoDi, setStoricoDi] = useState<string | null>(null);
  const [storico, setStorico] = useState<Versione[]>([]);

  async function carica() {
    const { data, error } = await supabase.rpc("elenco_documenti_cse", { p_cantiere: cantiereId });
    if (error) setErrore("Per usare questa pagina manca un aggiornamento del database (0082). " + error.message);
    else setRighe((data as Riga[]) || []);
    setCaricamento(false);
  }
  useEffect(() => {
    if (cantiereId) carica();
  }, [cantiereId]);

  function chiave(r: Riga) {
    return r.documento_id || r.tipo;
  }

  async function apriFile(path: string) {
    const { data, error } = await supabase.storage.from("documenti-cantieri").createSignedUrl(path, 60);
    if (error || !data) return setErrore(error?.message || "Impossibile aprire il file.");
    window.open(data.signedUrl, "_blank");
  }

  async function caricaVersione(tipo: string) {
    setErrore(null);
    if (!file) return setErrore("Scegli il file da caricare.");
    if (tipo === "altro" && !titoloAltro.trim()) return setErrore("Scrivi il titolo del documento.");
    setInvio(true);
    const { data: u } = await supabase.auth.getUser();
    const uid = u?.user?.id;
    const nomePulito = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const percorso = `${cantiereId}/${uid}/cse_${Date.now()}_${nomePulito}`;
    const { error: e1 } = await supabase.storage.from("documenti-cantieri").upload(percorso, file);
    if (e1) {
      setInvio(false);
      return setErrore("Caricamento del file non riuscito: " + messaggioCaricamento(e1.message));
    }
    const { error: e2 } = await supabase.rpc("registra_documento_cse", {
      p_cantiere: cantiereId, p_tipo: tipo, p_titolo: titoloAltro, p_path: percorso, p_nome: file.name,
      p_nota: nota, p_prossima_revisione: revisione || null,
    });
    setInvio(false);
    if (e2) return setErrore(e2.message);
    setFormDi(null); setFile(null); setNota(""); setRevisione(""); setTitoloAltro("");
    window.dispatchEvent(new Event("avvisi-aggiornati"));
    carica();
  }

  async function firma(versioneId: string) {
    if (!window.confirm("Confermi di firmare questa versione? Data e ora restano registrate e non si cambiano.")) return;
    setErrore(null);
    const { error } = await supabase.rpc("firma_documento_cse", { p_versione: versioneId });
    if (error) return setErrore(error.message);
    carica();
    if (storicoDi) apriStorico(storicoDi);
  }

  async function apriStorico(did: string) {
    if (storicoDi === did) return setStoricoDi(null);
    const { data, error } = await supabase.rpc("storico_documento_cse", { p_documento: did });
    if (error) return setErrore(error.message);
    setStorico((data as Versione[]) || []);
    setStoricoDi(did);
  }

  async function cambiaRevisione(did: string, valore: string) {
    const { error } = await supabase.rpc("imposta_revisione_documento_cse", { p_documento: did, p_data: valore || null });
    if (error) return setErrore(error.message);
    window.dispatchEvent(new Event("avvisi-aggiornati"));
    carica();
  }

  if (caricamento) return <p style={{ padding: 24 }}>Caricamento...</p>;
  const gestisco = righe.some((r) => r.puo_gestire);

  function modulo(tipo: string) {
    return (
      <div style={{ marginTop: 10, padding: 12, background: "#f9fafb", borderRadius: 10 }}>
        {tipo === "altro" && (
          <input placeholder="Titolo del documento" value={titoloAltro} onChange={(e) => setTitoloAltro(e.target.value)} style={{ ...campo, marginBottom: 8 }} />
        )}
        <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} style={{ marginBottom: 8, fontSize: 13 }} />
        <input placeholder="Nota sulla versione (es. aggiornato per nuova impresa) — facoltativa" value={nota} onChange={(e) => setNota(e.target.value)} style={{ ...campo, marginBottom: 8 }} />
        <label style={{ fontSize: 13, color: "#4b5563" }}>
          Prossima revisione (facoltativa): <input type="date" value={revisione} onChange={(e) => setRevisione(e.target.value)} style={{ padding: 4 }} />
        </label>
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <button style={btnPieno} disabled={invio} onClick={() => caricaVersione(tipo)}>{invio ? "Caricamento..." : "Carica"}</button>
          <button style={btnVuoto} onClick={() => setFormDi(null)}>Annulla</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: "32px 24px", fontFamily: "sans-serif", maxWidth: 900, margin: "0 auto" }}>
      <h1 style={{ margin: "0 0 4px", fontSize: 28 }}>📋 Adempimenti CSE/CSP</h1>
      <p style={{ color: "#6b7280", marginTop: 0 }}>
        {gestisco
          ? "I documenti che la legge ti chiede di redigere, aggiornare e firmare per questo cantiere. Ogni caricamento crea una nuova versione e le precedenti restano nello storico."
          : "Documenti del coordinamento per la sicurezza di questo cantiere, in sola consultazione."}
      </p>
      {errore && <div style={{ ...card, marginBottom: 12, color: "#c0392b", background: "#fdecea", borderColor: "#f5c6c0" }}>{errore}</div>}

      <div style={{ display: "grid", gap: 12 }}>
        {righe.length === 0 && <div style={{ ...card, color: "#6b7280" }}>Nessun documento disponibile.</div>}
        {righe.map((r) => {
          const k = chiave(r);
          const st = STATI[r.stato] || STATI.caricato;
          return (
            <div key={k} style={{ ...card, borderLeft: `6px solid ${st.colore}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                <div style={{ flex: "1 1 320px" }}>
                  <div style={{ fontSize: 17, fontWeight: 700, color: "#1e3a5f" }}>{r.etichetta}</div>
                  <div style={{ fontSize: 12, color: "#6b7280" }}>{r.riferimento}</div>
                </div>
                <span style={{ alignSelf: "flex-start", padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 700, color: st.colore, background: st.sfondo }}>{st.testo}</span>
              </div>

              {r.versione_id && (
                <div style={{ fontSize: 13, marginTop: 8, color: "#374151" }}>
                  Versione {r.versione} · <b>{r.nome_file}</b> · aggiornato il {gh(r.caricato_il)}
                  {r.nota ? <div style={{ color: "#6b7280" }}>&ldquo;{r.nota}&rdquo;</div> : null}
                  {r.firmato_il ? <div style={{ color: "#166534" }}>✓ Firmato il {gh(r.firmato_il)}{r.firmato_da_nome ? ` da ${r.firmato_da_nome}` : ""}</div> : null}
                </div>
              )}
              {r.documento_id && (
                <div style={{ fontSize: 13, marginTop: 4, color: r.stato === "da_aggiornare" ? "#c0392b" : "#6b7280" }}>
                  Prossima revisione: {g(r.prossima_revisione)}
                  {r.puo_gestire && (
                    <input type="date" value={r.prossima_revisione || ""} onChange={(e) => cambiaRevisione(r.documento_id as string, e.target.value)} style={{ marginLeft: 8, padding: 3 }} />
                  )}
                </div>
              )}

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
                {r.storage_path && <button style={btnPieno} onClick={() => apriFile(r.storage_path as string)}>Apri il file</button>}
                {r.puo_gestire && (
                  <button style={btnVuoto} onClick={() => { setFormDi(formDi === k ? null : k); setFile(null); setNota(""); setRevisione(""); }}>
                    {r.versione_id ? "Carica nuova versione" : "Carica il documento"}
                  </button>
                )}
                {r.puo_gestire && r.versione_id && !r.firmato_il && (
                  <button style={{ ...btnVuoto, color: "#166534", borderColor: "#16a34a" }} onClick={() => firma(r.versione_id as string)}>Firma questa versione</button>
                )}
                {r.documento_id && r.versione_id && (
                  <button style={btnVuoto} onClick={() => apriStorico(r.documento_id as string)}>{storicoDi === r.documento_id ? "Chiudi lo storico" : "Storico versioni"}</button>
                )}
              </div>

              {formDi === k && modulo(r.tipo)}

              {storicoDi && storicoDi === r.documento_id && (
                <div style={{ marginTop: 10, borderTop: "1px solid #eee", paddingTop: 8 }}>
                  {storico.map((v) => (
                    <div key={v.versione_id} style={{ fontSize: 13, padding: "6px 0", borderBottom: "1px solid #f3f4f6" }}>
                      <b>v{v.versione}</b> · {v.nome_file} · {gh(v.creato_il)}{v.caricato_da_nome ? ` · ${v.caricato_da_nome}` : ""}
                      {v.nota ? ` — ${v.nota}` : ""}
                      <div style={{ color: v.firmato_il ? "#166534" : "#6b7280" }}>{v.firmato_il ? `✓ Firmato il ${gh(v.firmato_il)}${v.firmato_da_nome ? ` da ${v.firmato_da_nome}` : ""}` : "Non firmata"}</div>
                      <button style={{ ...btnVuoto, marginTop: 4, padding: "3px 10px" }} onClick={() => apriFile(v.storage_path)}>Apri</button>
                      {gestisco && !v.firmato_il && <button style={{ ...btnVuoto, marginTop: 4, marginLeft: 6, padding: "3px 10px" }} onClick={() => firma(v.versione_id)}>Firma</button>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {gestisco && (
        <div style={{ ...card, marginTop: 14 }}>
          {formDi === "altro-nuovo" ? (
            <>
              <b>Nuovo documento libero</b>
              {modulo("altro")}
            </>
          ) : (
            <button style={btnVuoto} onClick={() => { setFormDi("altro-nuovo"); setFile(null); setNota(""); setRevisione(""); setTitoloAltro(""); }}>+ Aggiungi un altro documento</button>
          )}
        </div>
      )}

      <p style={{ fontSize: 12, color: "#6b7280", marginTop: 16 }}>
        &ldquo;Firma&rdquo; registra chi ha confermato la versione, con data e ora: è una registrazione interna all&apos;app, non una firma digitale con valore legale.
      </p>
    </div>
  );
}
