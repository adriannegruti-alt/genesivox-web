"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";

type RigaPos = {
  documento_id: string | null;
  impresa_id: string;
  impresa_nome: string;
  nome_file: string | null;
  storage_path: string | null;
  caricato_il: string | null;
  data_scadenza: string | null;
  versione: number;
  stato: "da_esaminare" | "approvato" | "approvato_osservazioni" | "da_correggere" | "mancante";
  ultima_nota: string | null;
  ultima_azione_il: string | null;
  esito_da_vedere: boolean;
  puo_esaminare: boolean;
};

type Evento = {
  azione: string;
  stato_dopo: string;
  nota: string | null;
  autore_nome: string | null;
  autore_ruolo: string | null;
  nome_file: string | null;
  creato_il: string;
};

const STATI: Record<string, { testo: string; colore: string; sfondo: string }> = {
  da_esaminare: { testo: "Da esaminare", colore: "#8a5a00", sfondo: "#fff4d6" },
  approvato: { testo: "Approvato", colore: "#166534", sfondo: "#e6f6ec" },
  approvato_osservazioni: { testo: "Approvato con osservazioni", colore: "#166534", sfondo: "#e6f6ec" },
  da_correggere: { testo: "Da correggere", colore: "#c0392b", sfondo: "#fdecea" },
  mancante: { testo: "POS non caricato", colore: "#6b7280", sfondo: "#f3f4f6" },
};
const ORDINE: Record<string, number> = { da_esaminare: 0, da_correggere: 1, mancante: 2, approvato_osservazioni: 3, approvato: 4 };

const AZIONI: Record<string, string> = {
  invio: "POS caricato",
  approvato: "Approvato dal CSE/CSP",
  approvato_osservazioni: "Approvato con osservazioni",
  da_correggere: "Rimandato da correggere",
  risposta: "Risposta dell'impresa",
  commento: "Nota del CSE/CSP",
};

const card: React.CSSProperties = { background: "#fff", border: "1px solid #e5e7eb", borderRadius: 16, padding: 20 };
const btnPieno: React.CSSProperties = { padding: "8px 16px", background: "#1a73e8", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 14 };
const btnVerde: React.CSSProperties = { ...btnPieno, background: "#16a34a" };
const btnVuoto: React.CSSProperties = { padding: "8px 16px", background: "#fff", color: "#374151", border: "1px solid #d1d5db", borderRadius: 8, cursor: "pointer", fontSize: 14 };
const btnRosso: React.CSSProperties = { padding: "8px 16px", background: "#fff", color: "#c0392b", border: "1px solid #c0392b", borderRadius: 8, cursor: "pointer", fontSize: 14 };

function dataIt(d: string | null): string {
  return d ? new Date(d).toLocaleDateString("it-IT") : "—";
}

export default function PosCantierePage() {
  const params = useParams();
  const cantiereId = params.id as string;

  const [cantiere, setCantiere] = useState<any>(null);
  const [righe, setRighe] = useState<RigaPos[]>([]);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState<string | null>(null);
  const [modulo, setModulo] = useState<{ doc: string; tipo: "approvato_osservazioni" | "da_correggere" | "nota" } | null>(null);
  const [testo, setTesto] = useState("");
  const [storicoAperto, setStoricoAperto] = useState<string | null>(null);
  const [storico, setStorico] = useState<Evento[]>([]);
  const [inCorso, setInCorso] = useState(false);
  const [uid, setUid] = useState<string | null>(null);
  const [evidenziato, setEvidenziato] = useState<string | null>(null);

  async function carica() {
    const { data: u } = await supabase.auth.getUser();
    setUid(u?.user?.id ?? null);
    const { data: c } = await supabase.from("cantieri").select("id, nome").eq("id", cantiereId).maybeSingle();
    setCantiere(c);
    const { data, error } = await supabase.rpc("elenco_pos_cantiere", { p_cantiere: cantiereId });
    if (error) setErrore("Non riesco a caricare i POS (" + error.message + ").");
    else setRighe(((data as RigaPos[]) || []).sort((a, b) => (ORDINE[a.stato] ?? 9) - (ORDINE[b.stato] ?? 9) || a.impresa_nome.localeCompare(b.impresa_nome)));
    setCaricamento(false);
  }

  useEffect(() => {
    if (cantiereId) carica();
  }, [cantiereId]);

  // Se arrivi da un avviso, scorre fino al POS giusto e lo evidenzia per qualche secondo
  const [giaScorso, setGiaScorso] = useState(false);
  useEffect(() => {
    if (giaScorso || righe.length === 0) return;
    const q = new URLSearchParams(window.location.search);
    const doc = q.get("doc");
    const imp = (q.get("impresa") || "").trim().toLowerCase();
    const target = righe.find((r) => (doc && r.documento_id === doc) || (!doc && imp && r.impresa_nome.trim().toLowerCase() === imp));
    setGiaScorso(true);
    if (!target) return;
    setEvidenziato(target.impresa_id);
    setTimeout(() => document.getElementById("pos-" + target.impresa_id)?.scrollIntoView({ behavior: "smooth", block: "center" }), 150);
    setTimeout(() => setEvidenziato(null), 3500);
  }, [righe, giaScorso]);

  async function apriFile(path: string | null) {
    if (!path) return;
    const { data, error } = await supabase.storage.from("documenti-cantieri").createSignedUrl(path, 60);
    if (error || !data) {
      setErrore("Impossibile aprire il file. " + (error?.message || ""));
      return;
    }
    window.open(data.signedUrl, "_blank");
  }

  async function approva(doc: string) {
    setErrore(null);
    setInCorso(true);
    const { error } = await supabase.rpc("esamina_pos", { p_documento: doc, p_esito: "approvato", p_nota: null });
    setInCorso(false);
    if (error) return setErrore(error.message);
    carica();
  }

  async function inviaModulo() {
    if (!modulo) return;
    setErrore(null);
    setInCorso(true);
    const { error } =
      modulo.tipo === "nota"
        ? await supabase.rpc("scrivi_nota_pos", { p_documento: modulo.doc, p_testo: testo })
        : await supabase.rpc("esamina_pos", { p_documento: modulo.doc, p_esito: modulo.tipo, p_nota: testo });
    setInCorso(false);
    if (error) return setErrore(error.message);
    setModulo(null);
    setTesto("");
    if (storicoAperto) apriStorico(storicoAperto, true);
    carica();
  }

  async function segnaVisto(doc: string) {
    const { error } = await supabase.rpc("segna_pos_visto", { p_documento: doc });
    if (error) return setErrore(error.message);
    carica();
  }

  async function apriStorico(doc: string, forza = false) {
    if (storicoAperto === doc && !forza) {
      setStoricoAperto(null);
      return;
    }
    const { data } = await supabase.rpc("storico_pos", { p_documento: doc });
    setStorico((data as Evento[]) || []);
    setStoricoAperto(doc);
  }

  if (caricamento) return <p style={{ padding: 24 }}>Caricamento...</p>;

  const sonoCse = righe.some((r) => r.puo_esaminare);
  const daEsaminare = righe.filter((r) => r.stato === "da_esaminare").length;

  return (
    <div style={{ padding: 24, fontFamily: "sans-serif", maxWidth: 800 }}>
      <p>
        <Link href={`/cantieri/${cantiereId}`}>← Torna al cantiere</Link>
      </p>
      <h1 style={{ marginBottom: 4 }}>POS delle imprese</h1>
      <p style={{ color: "#6b7280", marginTop: 0 }}>
        {cantiere?.nome}
        {sonoCse && daEsaminare > 0 ? ` · ${daEsaminare} da esaminare` : ""}
      </p>
      {sonoCse && (
        <p style={{ fontSize: 14, color: "#4b5563" }}>
          Ogni impresa esecutrice (appaltatrice e subappaltatrici) ha il suo POS. Aprilo, poi approvalo oppure rimandalo con una nota su cosa correggere.
        </p>
      )}

      {errore && <div style={{ ...card, marginBottom: 12, color: "#c0392b", background: "#fdecea", borderColor: "#f5c6c0" }}>{errore}</div>}

      {righe.length === 0 && (
        <div style={card}>
          <strong>Nessun POS da mostrare.</strong>
          <p style={{ color: "#6b7280", marginBottom: 0 }}>
            Il POS si carica dalla pagina <Link href={`/cantieri/${cantiereId}/documenti`}>I miei documenti</Link>.
          </p>
        </div>
      )}

      <div style={{ display: "grid", gap: 14 }}>
        {righe.map((r) => {
          const st = STATI[r.stato] || STATI.da_esaminare;
          const sua = r.documento_id !== null && uid !== null && r.impresa_id === uid; // solo il POS della mia impresa
          return (
            <div
              key={r.impresa_id}
              id={"pos-" + r.impresa_id}
              style={{ ...card, borderLeft: `6px solid ${st.colore}`, boxShadow: evidenziato === r.impresa_id ? "0 0 0 4px #bfdbfe" : undefined, transition: "box-shadow 0.4s" }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
                <div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: "#1e3a5f" }}>{r.impresa_nome}</div>
                  {r.documento_id ? (
                    <div style={{ fontSize: 14, color: "#6b7280" }}>
                      {r.nome_file} · versione {r.versione} · caricato il {dataIt(r.caricato_il)}
                      {r.data_scadenza ? (
                        <span style={new Date(r.data_scadenza + "T23:59:59") < new Date() ? { color: "#c0392b", fontWeight: 700 } : undefined}>
                          {" · "}scadenza {dataIt(r.data_scadenza)}
                          {new Date(r.data_scadenza + "T23:59:59") < new Date() ? " (SCADUTO)" : ""}
                        </span>
                      ) : null}
                    </div>
                  ) : (
                    <div style={{ fontSize: 14, color: "#6b7280" }}>Questa impresa non ha ancora caricato il POS.</div>
                  )}
                </div>
                <span style={{ fontSize: 13, fontWeight: 600, color: st.colore, background: st.sfondo, padding: "4px 12px", borderRadius: 999 }}>{st.testo}</span>
              </div>

              {r.ultima_nota && r.stato !== "approvato" && (
                <div style={{ marginTop: 12, padding: 12, background: "#f9fafb", borderRadius: 10, fontSize: 14, color: "#374151" }}>
                  <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 4 }}>Ultima nota</div>
                  {r.ultima_nota}
                </div>
              )}

              {r.documento_id && (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
                  <button onClick={() => apriFile(r.storage_path)} style={btnVuoto}>
                    Apri il POS
                  </button>

                  {r.puo_esaminare && (
                    <>
                      {r.stato !== "approvato" && (
                        <button onClick={() => approva(r.documento_id!)} style={btnVerde} disabled={inCorso}>
                          Approva
                        </button>
                      )}
                      <button onClick={() => { setModulo({ doc: r.documento_id!, tipo: "approvato_osservazioni" }); setTesto(""); }} style={btnVuoto}>
                        Approva con osservazioni
                      </button>
                      <button onClick={() => { setModulo({ doc: r.documento_id!, tipo: "da_correggere" }); setTesto(""); }} style={btnRosso}>
                        Rimanda da correggere
                      </button>
                      <button onClick={() => { setModulo({ doc: r.documento_id!, tipo: "nota" }); setTesto(""); }} style={btnVuoto}>
                        Scrivi una nota
                      </button>
                    </>
                  )}

                  {sua && (
                    <>
                      <Link href={`/cantieri/${cantiereId}/documenti`} style={{ ...btnPieno, textDecoration: "none" }}>
                        Carica nuova versione
                      </Link>
                      <button onClick={() => { setModulo({ doc: r.documento_id!, tipo: "nota" }); setTesto(""); }} style={btnVuoto}>
                        Rispondi / scrivi una nota
                      </button>
                      {r.esito_da_vedere && (
                        <button onClick={() => segnaVisto(r.documento_id!)} style={btnVuoto}>
                          OK, ho letto
                        </button>
                      )}
                    </>
                  )}

                  <button onClick={() => apriStorico(r.documento_id!)} style={{ ...btnVuoto, border: "none", color: "#1a73e8" }}>
                    {storicoAperto === r.documento_id ? "Nascondi storico" : "Storico"}
                  </button>
                </div>
              )}

              {modulo && modulo.doc === r.documento_id && (
                <div style={{ marginTop: 14 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>
                    {modulo.tipo === "approvato_osservazioni" && "Approva con osservazioni: scrivi cosa deve tenere presente l'impresa"}
                    {modulo.tipo === "da_correggere" && "Rimanda da correggere: scrivi cosa deve sistemare l'impresa"}
                    {modulo.tipo === "nota" && "Scrivi la tua nota"}
                  </div>
                  <textarea
                    value={testo}
                    onChange={(e) => setTesto(e.target.value)}
                    rows={4}
                    style={{ width: "100%", boxSizing: "border-box", padding: 10, border: "1px solid #d1d5db", borderRadius: 8, fontSize: 15, fontFamily: "inherit" }}
                  />
                  <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                    <button onClick={inviaModulo} style={btnPieno} disabled={inCorso || testo.trim() === ""}>
                      {inCorso ? "Invio..." : "Invia"}
                    </button>
                    <button onClick={() => { setModulo(null); setTesto(""); }} style={btnVuoto}>
                      Annulla
                    </button>
                  </div>
                </div>
              )}

              {storicoAperto === r.documento_id && (
                <div style={{ marginTop: 14, borderTop: "1px solid #eef0f3", paddingTop: 10, display: "grid", gap: 8 }}>
                  {storico.map((e, i) => (
                    <div key={i} style={{ fontSize: 14 }}>
                      <strong>{AZIONI[e.azione] || e.azione}</strong>
                      <span style={{ color: "#6b7280" }}>
                        {" "}
                        · {e.autore_nome || "—"} · {new Date(e.creato_il).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" })}
                      </span>
                      {e.nota && <div style={{ color: "#374151", marginTop: 2 }}>{e.nota}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
