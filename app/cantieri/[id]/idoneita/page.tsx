"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";

type Riga = {
  impresa_id: string; impresa_nome: string; tipo_id: string; tipo_nome: string; riferimento: string | null; nota_tipo: string | null;
  richiede_scadenza: boolean; vincolante: boolean; documento_id: string | null; nome_file: string | null; storage_path: string | null;
  data_scadenza: string | null; caricato_il: string | null; stato: string; verifica_nota: string | null; verificato_il: string | null;
  verificato_da_nome: string | null; puo_verificare: boolean;
};

const card: React.CSSProperties = { background: "#fff", border: "1px solid #e5e7eb", borderRadius: 16, padding: 18, marginBottom: 14 };
const btnPieno: React.CSSProperties = { padding: "5px 12px", background: "#1a73e8", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 13, textDecoration: "none", display: "inline-block" };
const btnVuoto: React.CSSProperties = { padding: "5px 12px", background: "#fff", color: "#374151", border: "1px solid #d1d5db", borderRadius: 8, cursor: "pointer", fontSize: 13, textDecoration: "none", display: "inline-block" };
const campo: React.CSSProperties = { padding: 8, width: "100%", boxSizing: "border-box", border: "1px solid #ccc", borderRadius: 6, fontFamily: "inherit", fontSize: 14 };

const STATI: Record<string, { t: string; c: string; b: string }> = {
  mancante: { t: "Mancante", c: "#c0392b", b: "#fdecea" },
  scaduto: { t: "Scaduto", c: "#c0392b", b: "#fdecea" },
  respinto: { t: "Da correggere", c: "#c0392b", b: "#fdecea" },
  da_verificare: { t: "Da verificare", c: "#b45309", b: "#fff8e1" },
  in_scadenza: { t: "In scadenza", c: "#b45309", b: "#fff8e1" },
  approvato: { t: "Approvato", c: "#166534", b: "#e6f6ec" },
};

function g(d: string | null) {
  return d ? new Date(d).toLocaleDateString("it-IT") : "—";
}

function semaforo(righe: Riga[]): "verde" | "giallo" | "rosso" {
  const v = righe.filter((r) => r.vincolante);
  if (v.some((r) => ["mancante", "scaduto", "respinto"].includes(r.stato))) return "rosso";
  if (v.some((r) => ["da_verificare", "in_scadenza"].includes(r.stato))) return "giallo";
  return "verde";
}
const SEM = {
  verde: { c: "#16a34a", t: "Tutto a posto" },
  giallo: { c: "#d68a00", t: "Qualcosa da verificare o in scadenza" },
  rosso: { c: "#c0392b", t: "Manca o è scaduto un documento obbligatorio" },
};

export default function IdoneitaPage() {
  const params = useParams();
  const cantiereId = params.id as string;
  const [righe, setRighe] = useState<Riga[]>([]);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState<string | null>(null);
  const [rifiutoDi, setRifiutoDi] = useState<string | null>(null);
  const [nota, setNota] = useState("");
  const [mioId, setMioId] = useState<string | null>(null);
  const [evid, setEvid] = useState<{ impresa: string; tipo: string } | null>(null);

  async function carica() {
    const { data: u } = await supabase.auth.getUser();
    setMioId(u?.user?.id || null);
    const { data, error } = await supabase.rpc("elenco_idoneita_cantiere", { p_cantiere: cantiereId });
    if (error) setErrore("Per usare questa pagina manca un aggiornamento del database (0091). " + error.message);
    else setRighe((data as Riga[]) || []);
    setCaricamento(false);
  }
  useEffect(() => {
    if (cantiereId) carica();
  }, [cantiereId]);

  // Se si arriva da "Da fare", evidenzia l'impresa e il documento giusti
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const im = q.get("impresa");
    const ti = q.get("tipo");
    if (im && ti) setEvid({ impresa: im, tipo: ti });
  }, []);
  useEffect(() => {
    if (!evid || caricamento) return;
    const el = document.getElementById("riga-evidenziata");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [evid, caricamento, righe.length]);

  async function apriFile(path: string) {
    const { data, error } = await supabase.storage.from("documenti-cantieri").createSignedUrl(path, 60);
    if (error || !data) return setErrore(error?.message || "Impossibile aprire il file.");
    window.open(data.signedUrl, "_blank");
  }

  async function verifica(docId: string, esito: "approvato" | "respinto") {
    setErrore(null);
    const { error } = await supabase.rpc("verifica_documento_impresa", { p_documento: docId, p_esito: esito, p_nota: nota });
    if (error) return setErrore(error.message);
    setRifiutoDi(null);
    setNota("");
    window.dispatchEvent(new Event("avvisi-aggiornati"));
    carica();
  }

  if (caricamento) return <p style={{ padding: 24 }}>Caricamento...</p>;

  const imprese: Record<string, Riga[]> = {};
  righe.forEach((r) => {
    (imprese[r.impresa_id] = imprese[r.impresa_id] || []).push(r);
  });
  const ids = Object.keys(imprese);
  // l'impresa indicata dall'avviso va in cima
  if (evid) ids.sort((a, b) => Number(imprese[b][0].impresa_nome === evid.impresa) - Number(imprese[a][0].impresa_nome === evid.impresa));

  return (
    <div style={{ padding: "32px 24px", fontFamily: "sans-serif", maxWidth: 960, margin: "0 auto" }}>
      <h1 style={{ margin: "0 0 4px", fontSize: 28 }}>🚦 Idoneità delle imprese</h1>
      <p style={{ color: "#6b7280", marginTop: 0 }}>
        Per ogni impresa del cantiere, i documenti richiesti e il loro stato. Il semaforo è un&apos;indicazione: non blocca l&apos;ingresso in cantiere.
        Il POS lo verifica il CSE/CSP; gli altri documenti li verificano il committente, l&apos;impresa edile o il responsabile lavori.
      </p>
      {errore && <div style={{ ...card, color: "#c0392b", background: "#fdecea", borderColor: "#f5c6c0" }}>{errore}</div>}
      {ids.length === 0 && !errore && <div style={{ ...card, color: "#6b7280" }}>In questo cantiere non ci sono ancora imprese.</div>}

      {ids.map((id) => {
        const lista = imprese[id];
        const sem = semaforo(lista);
        const mostrate = lista.filter((r) => r.vincolante || r.documento_id);
        const mie = id === mioId;
        const mancanti = lista.filter((r) => r.vincolante && ["mancante", "scaduto", "respinto"].includes(r.stato)).length;
        return (
          <div key={id} style={{ ...card, borderLeft: `8px solid ${SEM[sem].c}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10, flexWrap: "wrap" }}>
              <span style={{ width: 22, height: 22, borderRadius: 999, background: SEM[sem].c, display: "inline-block" }} />
              <div style={{ flex: 1, minWidth: 200 }}>
                <div style={{ fontSize: 19, fontWeight: 700, color: "#1e3a5f" }}>{lista[0].impresa_nome}{mie ? " (tu)" : ""}</div>
                <div style={{ fontSize: 13, color: SEM[sem].c, fontWeight: 600 }}>
                  {SEM[sem].t}
                  {mancanti > 0 ? ` · ${mancanti} da sistemare` : ""}
                </div>
              </div>
            </div>

            <div style={{ display: "grid", gap: 8 }}>
              {mostrate.map((r) => {
                const st = STATI[r.stato] || STATI.da_verificare;
                const isPos = r.tipo_nome.trim().toLowerCase() === "pos";
                const eEvid = !!evid && lista[0].impresa_nome === evid.impresa && r.tipo_nome === evid.tipo;
                return (
                  <div key={r.tipo_id} id={eEvid ? "riga-evidenziata" : undefined} style={{ border: eEvid ? "2px solid #1a73e8" : "1px solid #eee", background: eEvid ? "#eef5ff" : undefined, borderRadius: 12, padding: 10, opacity: r.vincolante ? 1 : 0.85 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                      <div style={{ flex: "1 1 260px" }}>
                        <div style={{ fontWeight: 700 }}>{r.tipo_nome}{!r.vincolante ? <span style={{ fontWeight: 400, color: "#6b7280" }}> · se applicabile</span> : null}</div>
                        {r.riferimento && <div style={{ fontSize: 12, color: "#6b7280" }}>{r.riferimento}</div>}
                        {r.documento_id && (
                          <div style={{ fontSize: 12, color: "#374151", marginTop: 2 }}>
                            {r.nome_file} · caricato il {g(r.caricato_il)}
                            {r.richiede_scadenza ? ` · scadenza ${g(r.data_scadenza)}` : ""}
                          </div>
                        )}
                        {r.verifica_nota && <div style={{ fontSize: 12, color: "#6b7280" }}>&ldquo;{r.verifica_nota}&rdquo;{r.verificato_da_nome ? ` — ${r.verificato_da_nome}` : ""}</div>}
                      </div>
                      <span style={{ alignSelf: "flex-start", padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 700, color: st.c, background: st.b }}>{st.t}</span>
                    </div>

                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                      {r.storage_path && !isPos && <button style={btnVuoto} onClick={() => apriFile(r.storage_path as string)}>Apri il file</button>}
                      {isPos && r.documento_id && <Link href={`/cantieri/${cantiereId}/pos?doc=${r.documento_id}`} style={btnVuoto}>Vai al POS</Link>}
                      {mie && (r.stato === "mancante" || r.stato === "scaduto" || r.stato === "respinto") && !isPos && (
                        <Link href={`/cantieri/${cantiereId}/documenti/${r.tipo_id}`} style={btnPieno}>Carica il documento</Link>
                      )}
                      {mie && isPos && (r.stato === "mancante" || r.stato === "respinto") && (
                        <Link href={`/cantieri/${cantiereId}/pos`} style={btnPieno}>Vai al POS</Link>
                      )}
                      {r.puo_verificare && r.documento_id && r.stato !== "approvato" && rifiutoDi !== r.documento_id && (
                        <>
                          <button style={{ ...btnVuoto, color: "#166534", borderColor: "#16a34a" }} onClick={() => verifica(r.documento_id as string, "approvato")}>Approva</button>
                          <button style={{ ...btnVuoto, color: "#c0392b", borderColor: "#c0392b" }} onClick={() => { setRifiutoDi(r.documento_id); setNota(""); }}>Rimanda da correggere</button>
                        </>
                      )}
                    </div>

                    {rifiutoDi !== null && r.documento_id !== null && rifiutoDi === r.documento_id && (
                      <div style={{ marginTop: 8 }}>
                        <input autoFocus placeholder="Cosa deve correggere l'impresa?" value={nota} onChange={(e) => setNota(e.target.value)} style={campo} />
                        <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                          <button style={btnPieno} onClick={() => verifica(r.documento_id as string, "respinto")}>Conferma</button>
                          <button style={btnVuoto} onClick={() => setRifiutoDi(null)}>Annulla</button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
