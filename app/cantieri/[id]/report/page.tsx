"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

type Elenco = { id: string; periodo_da: string; periodo_a: string; stato: string; creato_il: string; pubblicato_il: string | null; puo_gestire: boolean };
type Report = {
  id: string; cantiere_id: string; periodo_da: string; periodo_a: string; stato: string; note_cse: string | null;
  dati: any; creato_il: string; pubblicato_il: string | null; puo_gestire: boolean;
};

const card: React.CSSProperties = { background: "#fff", border: "1px solid #e5e7eb", borderRadius: 16, padding: 18 };
const btnPieno: React.CSSProperties = { padding: "8px 16px", background: "#1a73e8", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 14 };
const btnVuoto: React.CSSProperties = { padding: "8px 16px", background: "#fff", color: "#374151", border: "1px solid #d1d5db", borderRadius: 8, cursor: "pointer", fontSize: 14 };
const btnRosso: React.CSSProperties = { padding: "8px 16px", background: "#fff", color: "#c0392b", border: "1px solid #c0392b", borderRadius: 8, cursor: "pointer", fontSize: 14 };
const campo: React.CSSProperties = { padding: 8, width: "100%", boxSizing: "border-box", border: "1px solid #ccc", borderRadius: 6, fontFamily: "inherit", fontSize: 14 };
const th: React.CSSProperties = { textAlign: "left", padding: "6px 8px", borderBottom: "2px solid #d1d5db", fontSize: 13 };
const td: React.CSSProperties = { padding: "6px 8px", borderBottom: "1px solid #eee", fontSize: 13, verticalAlign: "top" };

const AZIONI: Record<string, string> = {
  invio: "POS caricato",
  approvato: "Approvato",
  approvato_osservazioni: "Approvato con osservazioni",
  da_correggere: "Rimandato da correggere",
  risposta: "Risposta dell'impresa",
  commento: "Nota del CSE/CSP",
};
const TRIM_LABEL = ["Gennaio – Marzo", "Aprile – Giugno", "Luglio – Settembre", "Ottobre – Dicembre"];

function g(d: string | null | undefined) {
  return d ? new Date(d).toLocaleDateString("it-IT") : "—";
}
function gh(d: string | null | undefined) {
  return d ? new Date(d).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" }) : "—";
}
function periodo(anno: number, t: number) {
  const m = t * 3;
  const fine = new Date(Date.UTC(anno, m + 3, 0)).getUTCDate();
  const p = (n: number) => String(n).padStart(2, "0");
  return { da: `${anno}-${p(m + 1)}-01`, a: `${anno}-${p(m + 3)}-${p(fine)}` };
}

export default function ReportPage() {
  const params = useParams();
  const cantiereId = params.id as string;

  const [elenco, setElenco] = useState<Elenco[]>([]);
  const [eCse, setECse] = useState(false);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState<string | null>(null);
  const [aperto, setAperto] = useState<Report | null>(null);

  const oggi = new Date();
  const [anno, setAnno] = useState(oggi.getFullYear());
  const [trim, setTrim] = useState(Math.floor(oggi.getMonth() / 3));
  const [noteNuovo, setNoteNuovo] = useState("");
  const [noteMod, setNoteMod] = useState("");
  const [lavoro, setLavoro] = useState(false);

  async function carica() {
    const { data, error } = await supabase.rpc("elenco_report_trimestrali", { p_cantiere: cantiereId });
    if (error) setErrore("Per usare il report manca un aggiornamento del database (0081). " + error.message);
    else setElenco((data as Elenco[]) || []);
    const { data: flag } = await supabase.rpc("sono_cse_del_cantiere", { p_cantiere: cantiereId });
    setECse(flag === true);
    setCaricamento(false);
  }
  useEffect(() => {
    if (cantiereId) carica();
  }, [cantiereId]);

  async function apri(id: string) {
    setErrore(null);
    const { data, error } = await supabase.rpc("leggi_report_trimestrale", { p_id: id });
    if (error) return setErrore(error.message);
    const r = ((data as Report[]) || [])[0];
    if (!r) return setErrore("Report non trovato.");
    setAperto(r);
    setNoteMod(r.note_cse || "");
  }

  async function genera() {
    setErrore(null);
    setLavoro(true);
    const p = periodo(anno, trim);
    const { data, error } = await supabase.rpc("crea_report_trimestrale", { p_cantiere: cantiereId, p_da: p.da, p_a: p.a, p_note: noteNuovo });
    setLavoro(false);
    if (error) return setErrore(error.message);
    setNoteNuovo("");
    await carica();
    apri(data as string);
  }

  async function salva(ricalcola: boolean) {
    if (!aperto) return;
    setErrore(null);
    const { error } = await supabase.rpc("aggiorna_report_trimestrale", { p_id: aperto.id, p_note: noteMod, p_ricalcola: ricalcola });
    if (error) return setErrore(error.message);
    await apri(aperto.id);
  }

  async function pubblica() {
    if (!aperto) return;
    if (!window.confirm("Pubblicando, il committente potrà vedere il report e non sarà più modificabile. Continuare?")) return;
    setErrore(null);
    const { error: e1 } = await supabase.rpc("aggiorna_report_trimestrale", { p_id: aperto.id, p_note: noteMod, p_ricalcola: false });
    if (e1) return setErrore(e1.message);
    const { error } = await supabase.rpc("pubblica_report_trimestrale", { p_id: aperto.id });
    if (error) return setErrore(error.message);
    await carica();
    apri(aperto.id);
  }

  async function elimina() {
    if (!aperto) return;
    if (!window.confirm("Eliminare questa bozza?")) return;
    const { error } = await supabase.rpc("elimina_report_bozza", { p_id: aperto.id });
    if (error) return setErrore(error.message);
    setAperto(null);
    carica();
  }

  if (caricamento) return <p style={{ padding: 24 }}>Caricamento...</p>;

  // ---------- Vista del singolo report ----------
  if (aperto) {
    const d = aperto.dati || {};
    const pos: any[] = d.pos || [];
    const presc: any[] = d.prescrizioni || [];
    const sosp: any[] = d.sospensioni || [];
    const verb: any[] = d.verbali || [];
    const vis: any[] = d.visite_ispettive || [];
    const bozza = aperto.stato === "bozza";
    const giudizi = pos.filter((x) => ["approvato", "approvato_osservazioni", "da_correggere"].includes(x.azione));
    const n = (az: string) => giudizi.filter((x) => x.azione === az).length;
    const aperte = presc.filter((x) => x.stato !== "chiusa").length;
    const chiuse = presc.length - aperte;
    const perImpresa: Record<string, any[]> = {};
    pos.forEach((x) => {
      const k = x.impresa || "—";
      (perImpresa[k] = perImpresa[k] || []).push(x);
    });

    return (
      <div style={{ padding: "24px", fontFamily: "sans-serif", maxWidth: 900, margin: "0 auto" }}>
        <style>{`@media print { body * { visibility: hidden !important; } #report-stampa, #report-stampa * { visibility: visible !important; } #report-stampa { position: absolute; left: 0; top: 0; width: 100%; } .no-stampa { display: none !important; } }`}</style>

        <div className="no-stampa" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
          <button style={btnVuoto} onClick={() => { setAperto(null); carica(); }}>← Tutti i report</button>
          <button style={btnPieno} onClick={() => window.print()}>🖨️ Stampa / Salva in PDF</button>
          {bozza && aperto.puo_gestire && (
            <>
              <button style={btnVuoto} onClick={() => salva(true)}>↻ Aggiorna i dati</button>
              <button style={{ ...btnPieno, background: "#16a34a" }} onClick={pubblica}>Pubblica per il committente</button>
              <button style={btnRosso} onClick={elimina}>Elimina bozza</button>
            </>
          )}
        </div>
        {errore && <div className="no-stampa" style={{ ...card, marginBottom: 12, color: "#c0392b", background: "#fdecea", borderColor: "#f5c6c0" }}>{errore}</div>}

        {bozza && aperto.puo_gestire && (
          <div className="no-stampa" style={{ ...card, marginBottom: 12, background: "#fff8e1", borderColor: "#f0d78c" }}>
            <b>BOZZA</b> — il committente non la vede ancora. Rileggila, scrivi l&apos;eventuale nota e poi pubblicala.
            <textarea rows={4} placeholder="Note / osservazioni del CSE/CSP sull'andamento del trimestre (facoltativo)" value={noteMod} onChange={(e) => setNoteMod(e.target.value)} style={{ ...campo, marginTop: 8 }} />
            <button style={{ ...btnVuoto, marginTop: 8 }} onClick={() => salva(false)}>Salva la nota</button>
          </div>
        )}

        <div id="report-stampa" style={{ ...card }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, borderBottom: "2px solid #1e3a5f", paddingBottom: 12, marginBottom: 12 }}>
            <div>
              <div style={{ fontSize: 22, fontWeight: 700, color: "#1e3a5f" }}>{d.studio || "Studio CSE/CSP"}</div>
              {d.telefono && <div style={{ fontSize: 13, color: "#4b5563" }}>Tel. {d.telefono}</div>}
              <div style={{ fontSize: 18, fontWeight: 700, marginTop: 10 }}>Report trimestrale di coordinamento</div>
              <div style={{ fontSize: 14 }}>Periodo: {g(aperto.periodo_da)} – {g(aperto.periodo_a)}</div>
              {bozza && <div style={{ fontSize: 13, color: "#b45309", fontWeight: 700 }}>BOZZA — non ancora pubblicato</div>}
            </div>
            {d.logo_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={d.logo_url} alt="Logo" style={{ maxHeight: 80, maxWidth: 160, objectFit: "contain" }} />
            )}
          </div>

          <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 14 }}>
            <tbody>
              {[
                ["Cantiere", d.cantiere],
                ["Committente", d.committente],
                ["CSE/CSP", d.cse],
                ["Report generato il", gh(d.generato_il)],
                aperto.pubblicato_il ? ["Pubblicato il", gh(aperto.pubblicato_il)] : null,
                ["Verbali/visite del CSE/CSP nel periodo", String(d.totale_verbali ?? 0)],
                ["Visite ispettive di enti nel periodo", String(d.totale_visite_ispettive ?? 0)],
              ]
                .filter(Boolean)
                .map((r: any) => (
                  <tr key={r[0]}>
                    <td style={{ ...td, width: "45%", fontWeight: 600 }}>{r[0]}</td>
                    <td style={td}>{r[1] || "—"}</td>
                  </tr>
                ))}
            </tbody>
          </table>

          {aperto.note_cse && (
            <div style={{ background: "#f3f4f6", borderRadius: 8, padding: 12, marginBottom: 14, fontSize: 14 }}>
              <b>Note del CSE/CSP</b>
              <div style={{ whiteSpace: "pre-wrap", marginTop: 4 }}>{aperto.note_cse}</div>
            </div>
          )}

          <h3 style={{ marginBottom: 4 }}>1. POS delle imprese</h3>
          <p style={{ fontSize: 13, marginTop: 0 }}>
            Esami nel periodo: {giudizi.length} · approvati {n("approvato")} · con osservazioni {n("approvato_osservazioni")} · rimandati da correggere {n("da_correggere")}
          </p>
          {pos.length === 0 ? (
            <p style={{ fontSize: 13, color: "#6b7280" }}>Nessuna attività sui POS nel periodo.</p>
          ) : (
            Object.keys(perImpresa).map((imp) => (
              <div key={imp} style={{ marginBottom: 10 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{imp}</div>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead><tr><th style={th}>Data</th><th style={th}>Evento</th><th style={th}>Nota</th></tr></thead>
                  <tbody>
                    {perImpresa[imp].map((x, i) => (
                      <tr key={i}><td style={td}>{gh(x.quando)}</td><td style={td}>{AZIONI[x.azione] || x.azione}</td><td style={td}>{x.nota || ""}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))
          )}

          <h3 style={{ marginBottom: 4 }}>2. Prescrizioni</h3>
          <p style={{ fontSize: 13, marginTop: 0 }}>Totale {presc.length} · chiuse {chiuse} · ancora aperte {aperte}</p>
          {presc.length === 0 ? (
            <p style={{ fontSize: 13, color: "#6b7280" }}>Nessuna prescrizione nel periodo.</p>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr><th style={th}>Prescrizione</th><th style={th}>Impresa</th><th style={th}>Gravità</th><th style={th}>Scadenza</th><th style={th}>Stato</th></tr></thead>
              <tbody>
                {presc.map((x, i) => (
                  <tr key={i}>
                    <td style={td}><b>{x.titolo}</b>{x.descrizione ? <div>{x.descrizione}</div> : null}{x.nota_chiusura ? <div style={{ color: "#6b7280" }}>Chiusura: {x.nota_chiusura}</div> : null}</td>
                    <td style={td}>{x.impresa || "—"}</td>
                    <td style={td}>{x.gravita || "—"}</td>
                    <td style={td}>{g(x.scadenza)}</td>
                    <td style={td}>{x.stato === "chiusa" ? `Chiusa il ${g(x.chiusa_il)}` : "Aperta"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <h3 style={{ marginBottom: 4 }}>3. Sospensioni dei lavori</h3>
          {sosp.length === 0 ? (
            <p style={{ fontSize: 13, color: "#6b7280" }}>Nessuna sospensione nel periodo.</p>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr><th style={th}>Ambito</th><th style={th}>Sospesi il</th><th style={th}>Motivo</th><th style={th}>Ripresa</th></tr></thead>
              <tbody>
                {sosp.map((x, i) => (
                  <tr key={i}>
                    <td style={td}>{x.impresa || "Tutto il cantiere"}{x.lavorazione ? <div>{x.lavorazione}</div> : null}</td>
                    <td style={td}>{gh(x.sospesa_il)}</td>
                    <td style={td}>{x.motivo}</td>
                    <td style={td}>{x.ripresa_il ? <>{gh(x.ripresa_il)}<div>{x.ripresa_motivo}</div></> : <b style={{ color: "#c0392b" }}>Ancora sospesi</b>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <h3 style={{ marginBottom: 4 }}>4. Verbali e visite del CSE/CSP</h3>
          {verb.length === 0 ? (
            <p style={{ fontSize: 13, color: "#6b7280" }}>Nessun verbale nel periodo.</p>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr><th style={th}>Data</th><th style={th}>Ora</th><th style={th}>Tipo</th></tr></thead>
              <tbody>
                {verb.map((x, i) => (
                  <tr key={i}><td style={td}>{g(x.data)}</td><td style={td}>{x.ora ? String(x.ora).slice(0, 5) : "—"}</td><td style={td}>{x.tipo}</td></tr>
                ))}
              </tbody>
            </table>
          )}

          <h3 style={{ marginBottom: 4 }}>5. Visite ispettive di enti</h3>
          {vis.length === 0 ? (
            <p style={{ fontSize: 13, color: "#6b7280" }}>Nessuna visita ispettiva nel periodo.</p>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr><th style={th}>Data</th><th style={th}>Ente</th><th style={th}>Ispettore</th><th style={th}>Motivo</th></tr></thead>
              <tbody>
                {vis.map((x, i) => (
                  <tr key={i}><td style={td}>{gh(x.quando)}</td><td style={td}>{x.ente || "—"}</td><td style={td}>{x.persona || "—"}</td><td style={td}>{x.motivo || ""}</td></tr>
                ))}
              </tbody>
            </table>
          )}

          <p style={{ fontSize: 11, color: "#6b7280", marginTop: 18 }}>
            Report generato da GENESIVOX con i dati registrati nel cantiere. Riporta solo fatti registrati; le valutazioni sono quelle del CSE/CSP.
          </p>
        </div>
      </div>
    );
  }

  // ---------- Elenco ----------
  const anni = [oggi.getFullYear() - 1, oggi.getFullYear(), oggi.getFullYear() + 1];
  return (
    <div style={{ padding: "32px 24px", fontFamily: "sans-serif", maxWidth: 860, margin: "0 auto" }}>
      <h1 style={{ margin: "0 0 4px", fontSize: 28 }}>📊 Report trimestrale</h1>
      <p style={{ color: "#6b7280", marginTop: 0 }}>
        {eCse
          ? "Genera il report del trimestre, rileggilo e pubblicalo per il committente."
          : "Qui trovi i report pubblicati dal CSE/CSP del cantiere."}
      </p>
      {errore && <div style={{ ...card, marginBottom: 12, color: "#c0392b", background: "#fdecea", borderColor: "#f5c6c0" }}>{errore}</div>}

      {eCse && (
        <div style={{ ...card, marginBottom: 20 }}>
          <h3 style={{ marginTop: 0 }}>Nuovo report</h3>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <select value={anno} onChange={(e) => setAnno(Number(e.target.value))} style={{ ...campo, width: 110 }}>
              {anni.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
            <select value={trim} onChange={(e) => setTrim(Number(e.target.value))} style={{ ...campo, width: 200 }}>
              {TRIM_LABEL.map((t, i) => <option key={t} value={i}>{t}</option>)}
            </select>
          </div>
          <textarea rows={3} placeholder="Note / osservazioni del CSE/CSP sull'andamento del trimestre (facoltativo, si può scrivere anche dopo)" value={noteNuovo} onChange={(e) => setNoteNuovo(e.target.value)} style={campo} />
          <button style={{ ...btnPieno, marginTop: 8 }} disabled={lavoro} onClick={genera}>
            {lavoro ? "Generazione..." : "Genera la bozza"}
          </button>
        </div>
      )}

      {elenco.length === 0 ? (
        <div style={{ ...card, color: "#6b7280" }}>{eCse ? "Nessun report ancora." : "Nessun report pubblicato per ora."}</div>
      ) : (
        <div style={{ display: "grid", gap: 10 }}>
          {elenco.map((r) => (
            <div key={r.id} style={{ ...card, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <div>
                <div style={{ fontWeight: 700, color: "#1e3a5f" }}>{g(r.periodo_da)} – {g(r.periodo_a)}</div>
                <div style={{ fontSize: 13, color: r.stato === "bozza" ? "#b45309" : "#166534", fontWeight: 600 }}>
                  {r.stato === "bozza" ? "Bozza (il committente non la vede)" : `Pubblicato il ${g(r.pubblicato_il)}`}
                </div>
              </div>
              <button style={btnPieno} onClick={() => apri(r.id)}>Apri</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
