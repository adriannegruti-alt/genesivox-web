"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";

type Cantiere = {
  id: string;
  nome: string;
  indirizzo: string | null;
  comune: string | null;
  provincia: string | null;
  archiviato: boolean;
  caratteristiche: string[] | null;
};

// Cosa c'è in cantiere: accende i documenti "condizionali" collegati
const CARATTERISTICHE = [
  { valore: "ponteggi", etichetta: "Ponteggi o lavori in quota" },
  { valore: "macchine", etichetta: "Gru, escavatori o piattaforme elevabili" },
  { valore: "interferenze", etichetta: "Più imprese in cantiere contemporaneamente" },
  { valore: "appalto_pubblico", etichetta: "Appalto pubblico" },
  { valore: "sostanze", etichetta: "Sostanze pericolose (vernici, solventi, resine...)" },
  { valore: "strutture", etichetta: "Opere strutturali (cemento armato, acciaio, strutture temporanee)" },
];

function SelettoreCaratteristiche({ valore, onChange }: { valore: string[]; onChange: (v: string[]) => void }) {
  return (
    <div style={{ margin: "8px 0", padding: 10, background: "#f7fafe", border: "1px solid #e1eafb", borderRadius: 6 }}>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Cosa c'è in questo cantiere? (accende i documenti collegati)</div>
      {CARATTERISTICHE.map((c) => (
        <label key={c.valore} style={{ display: "block", fontSize: 13, marginBottom: 4 }}>
          <input
            type="checkbox"
            checked={valore.includes(c.valore)}
            onChange={(e) =>
              onChange(e.target.checked ? [...valore, c.valore] : valore.filter((x) => x !== c.valore))
            }
            style={{ marginRight: 6 }}
          />
          {c.etichetta}
        </label>
      ))}
    </div>
  );
}

type RichiestaCse = {
  id: string;
  cantiere_id: string;
  cantiere_nome: string;
  cse_email: string;
  cse_impresa: string | null;
  origine: "invito_committente" | "richiesta_cse";
  puo_rispondere: boolean;
  stato?: string;
  esito_da_vedere?: boolean;
};

export default function CantieriPage() {
  const [cantieri, setCantieri] = useState<Cantiere[]>([]);
  const [nome, setNome] = useState("");
  const [indirizzo, setIndirizzo] = useState("");
  const [comune, setComune] = useState("");
  const [provincia, setProvincia] = useState("");
  const [nuoveCar, setNuoveCar] = useState<string[]>([]);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState<string | null>(null);

  const [modificaId, setModificaId] = useState<string | null>(null);
  const [nomeModifica, setNomeModifica] = useState("");
  const [indirizzoModifica, setIndirizzoModifica] = useState("");
  const [comuneModifica, setComuneModifica] = useState("");
  const [provinciaModifica, setProvinciaModifica] = useState("");
  const [carModifica, setCarModifica] = useState<string[]>([]);

  const [soloCoordinatore, setSoloCoordinatore] = useState(false);
  const [eCoordinatore, setECoordinatore] = useState(false);
  const [invitiDaGestire, setInvitiDaGestire] = useState(0);
  const [richieste, setRichieste] = useState<RichiestaCse[]>([]);
  const [rifiutate, setRifiutate] = useState<RichiestaCse[]>([]);
  const [accettate, setAccettate] = useState<RichiestaCse[]>([]);
  const [esitoRichiesta, setEsitoRichiesta] = useState<string | null>(null);
  const [posEsiti, setPosEsiti] = useState<any[]>([]);
  const [prescrVedere, setPrescrVedere] = useState<any[]>([]);

  async function caricaCantieri() {
    const { data, error } = await supabase
      .from("cantieri")
      .select("id, nome, indirizzo, comune, provincia, archiviato, caratteristiche")
      .eq("archiviato", false)
      .order("creato_il", { ascending: false });
    if (!error && data) setCantieri(data);
    setCaricamento(false);
  }

  async function caricaCollegamentiCse() {
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData?.user?.id;
    if (!uid) return;

    const { data: profilo } = await supabase.from("profili").select("ruolo, tipo_account").eq("id", uid).maybeSingle();
    // Un coordinatore senza tipo account non crea cantieri: lavora nei cantieri a cui e' collegato.
    setSoloCoordinatore(profilo?.ruolo === "coordinatore" && !profilo?.tipo_account);
    setECoordinatore(profilo?.ruolo === "coordinatore");

    const { data: collegamenti } = await supabase.rpc("elenco_collegamenti_cse", { p_cantiere: null });
    const daGestire = ((collegamenti as any[]) || []).filter((x: any) => x.puo_rispondere) as RichiestaCse[];
    setRichieste(daGestire);
    setRifiutate(((collegamenti as any[]) || []).filter((x: any) => x.stato === "rifiutato") as RichiestaCse[]);
    setAccettate(((collegamenti as any[]) || []).filter((x: any) => x.stato === "approvato" && x.esito_da_vedere) as RichiestaCse[]);
    setInvitiDaGestire(daGestire.length);
    const { data: pe } = await supabase.rpc("pos_esiti_impresa");
    setPosEsiti((pe as any[]) || []);
    const { data: pv } = await supabase.rpc("prescrizioni_da_vedere_impresa");
    setPrescrVedere((pv as any[]) || []);
  }

  useEffect(() => {
    caricaCantieri();
    caricaCollegamentiCse();
  }, []);

  async function creaCantiere(e: React.FormEvent) {
    e.preventDefault();
    setErrore(null);

    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) return;

    const { error } = await supabase.from("cantieri").insert({
      nome,
      indirizzo,
      comune: comune || null,
      provincia: provincia || null,
      caratteristiche: nuoveCar,
      creato_da: userData.user.id,
    });

    if (error) {
      setErrore(error.message);
      return;
    }

    setNome("");
    setIndirizzo("");
    setComune("");
    setProvincia("");
    setNuoveCar([]);
    caricaCantieri();
  }

  function iniziaModifica(c: Cantiere) {
    setModificaId(c.id);
    setNomeModifica(c.nome);
    setIndirizzoModifica(c.indirizzo ?? "");
    setComuneModifica(c.comune ?? "");
    setProvinciaModifica(c.provincia ?? "");
    setCarModifica(c.caratteristiche ?? []);
  }

  async function salvaModifica(id: string) {
    const { data, error } = await supabase
      .from("cantieri")
      .update({
        nome: nomeModifica,
        indirizzo: indirizzoModifica,
        comune: comuneModifica || null,
        provincia: provinciaModifica || null,
        caratteristiche: carModifica,
      })
      .eq("id", id)
      .select("id");

    if (error) {
      setErrore(error.message);
      return;
    }
    if (!data || data.length === 0) {
      alert("Non hai i permessi per modificare questo cantiere (solo chi l'ha creato o ha un ruolo di gestione può farlo).");
      return;
    }
    setModificaId(null);
    caricaCantieri();
  }

  async function archiviaCantiere(id: string, nomeCantiere: string) {
    if (!confirm(`Archiviare "${nomeCantiere}"? Non apparirà più nella lista, ma i dati restano salvati.`)) return;

    const { data, error } = await supabase.from("cantieri").update({ archiviato: true }).eq("id", id).select("id");
    if (error) {
      setErrore(error.message);
      return;
    }
    if (!data || data.length === 0) {
      alert("Non hai i permessi per archiviare questo cantiere (solo chi l'ha creato o ha un ruolo di gestione può farlo).");
      return;
    }
    caricaCantieri();
  }

  async function eliminaCantiere(id: string, nomeCantiere: string) {
    // Primo livello: conferma semplice
    const primoLivello = confirm(
      `Eliminare definitivamente "${nomeCantiere}"? Verranno cancellati anche persone, documenti e visite ispettive collegate. L'azione non si può annullare.`
    );
    if (!primoLivello) return;

    // Secondo livello: bisogna scrivere il nome esatto del cantiere
    const secondoLivello = prompt(
      `Per confermare, scrivi esattamente il nome del cantiere: "${nomeCantiere}"`
    );
    if (secondoLivello !== nomeCantiere) {
      if (secondoLivello !== null) alert("Nome non corrispondente: eliminazione annullata.");
      return;
    }

    const { data, error } = await supabase.from("cantieri").delete().eq("id", id).select("id");
    if (error) {
      setErrore(error.message);
      return;
    }
    if (!data || data.length === 0) {
      alert("Non hai i permessi per eliminare questo cantiere (solo chi l'ha creato o ha un ruolo di gestione può farlo).");
      return;
    }
    caricaCantieri();
  }

  if (caricamento) return <p style={{ padding: 24 }}>Caricamento...</p>;

  async function segnaRifiutoVisto(id: string) {
    await supabase.rpc("segna_esito_visto", { p_id: id });
    caricaCollegamentiCse();
  }

  async function rispondiRichiesta(r: RichiestaCse, accetta: boolean) {
    const chi = r.cse_impresa || r.cse_email;
    const domanda = accetta
      ? r.origine === "richiesta_cse"
        ? `Approvare l'accesso di ${chi} al cantiere "${r.cantiere_nome}" come CSE/CSP?`
        : `Accettare l'invito a seguire il cantiere "${r.cantiere_nome}"?`
      : `Rifiutare questa richiesta per il cantiere "${r.cantiere_nome}"?`;
    if (!confirm(domanda)) return;
    setEsitoRichiesta(null);
    const { error } = await supabase.rpc("rispondi_collegamento_cse", { p_id: r.id, p_accetta: accetta });
    if (error) {
      setEsitoRichiesta(error.message);
      return;
    }
    setEsitoRichiesta(accetta ? "Fatto: collegamento approvato." : "Richiesta rifiutata.");
    caricaCollegamentiCse();
  }

  return (
    <div style={{ padding: 24, fontFamily: "sans-serif", maxWidth: 700 }}>
      <h1>I miei cantieri</h1>

      {eCoordinatore && (
        <Link
          href="/cse"
          style={{ display: "block", textDecoration: "none", color: "inherit", margin: "16px 0", background: "#fff", border: "1px solid #e5e7eb", borderRadius: 16, padding: 20, boxShadow: "0 1px 2px rgba(16,24,40,0.04)" }}
        >
          <div style={{ fontSize: 15, color: "#4b5563" }}>Pannello CSE / CSP</div>
          <div style={{ fontSize: 22, fontWeight: 700, color: "#1e3a5f", margin: "6px 0" }}>Clienti, scadenze, inviti e richieste</div>
          <div style={{ fontSize: 14, color: "#1a73e8", marginTop: 6 }}>Apri →</div>
        </Link>
      )}

      {esitoRichiesta && (
        <div style={{ margin: "12px 0", padding: 12, borderRadius: 12, background: "#eef4fd", border: "1px solid #d6e6fb", fontSize: 14 }}>{esitoRichiesta}</div>
      )}

      {prescrVedere.length > 0 && (
        <div style={{ margin: "16px 0", display: "grid", gap: 10 }}>
          {prescrVedere.map((p) => (
            <div
              key={p.id}
              style={{ background: "#fff", border: `1px solid ${p.stato === "chiusa" ? "#16a34a" : "#c0392b"}`, borderRadius: 16, padding: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}
            >
              <div>
                <div style={{ fontSize: 13, color: "#6b7280" }}>Prescrizione del CSE/CSP · Cantiere</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: "#1e3a5f" }}>{p.cantiere_nome}</div>
                <div style={{ fontSize: 15, fontWeight: 600, color: p.stato === "chiusa" ? "#166534" : "#c0392b", marginTop: 2 }}>
                  {p.stato === "chiusa" ? "Chiusa dal CSE/CSP: " : "Da risolvere: "}
                  {p.titolo}
                </div>
                {p.nota && <div style={{ fontSize: 14, color: "#374151", marginTop: 4 }}>&ldquo;{p.nota}&rdquo;</div>}
                {p.scadenza && p.stato !== "chiusa" && <div style={{ fontSize: 13, color: "#6b7280", marginTop: 2 }}>Da risolvere entro il {new Date(p.scadenza).toLocaleDateString("it-IT")}</div>}
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Link
                  href={`/cantieri/${p.cantiere_id}/attivita`}
                  style={{ padding: "8px 16px", background: "#1a73e8", color: "#fff", borderRadius: 8, fontSize: 14, textDecoration: "none" }}
                >
                  Apri
                </Link>
                <button
                  onClick={async () => {
                    await supabase.rpc("segna_prescrizione_vista", { p_id: p.id });
                    window.dispatchEvent(new Event("avvisi-aggiornati"));
                    caricaCollegamentiCse();
                  }}
                  style={{ padding: "8px 16px", background: "#fff", color: "#374151", border: "1px solid #d1d5db", borderRadius: 8, cursor: "pointer", fontSize: 14 }}
                >
                  OK, ho letto
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {posEsiti.length > 0 && (
        <div style={{ margin: "16px 0", display: "grid", gap: 10 }}>
          {posEsiti.map((p) => {
            const ok = p.stato === "approvato" || p.stato === "approvato_osservazioni";
            const colore = ok ? "#16a34a" : p.stato === "da_correggere" ? "#c0392b" : "#d68a00";
            return (
              <div
                key={p.documento_id}
                style={{ background: "#fff", border: `1px solid ${colore}`, borderRadius: 16, padding: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}
              >
                <div>
                  <div style={{ fontSize: 13, color: "#6b7280" }}>POS · Cantiere</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: "#1e3a5f" }}>{p.cantiere_nome}</div>
                  <div style={{ fontSize: 14, color: colore, fontWeight: 600, marginTop: 2 }}>
                    {p.stato === "approvato" && "Il CSE/CSP ha approvato il tuo POS."}
                    {p.stato === "approvato_osservazioni" && "Il CSE/CSP ha approvato il tuo POS con osservazioni."}
                    {p.stato === "da_correggere" && "Il CSE/CSP ha rimandato il tuo POS da correggere."}
                    {p.stato === "da_esaminare" && "Il CSE/CSP ha scritto una nota sul tuo POS."}
                  </div>
                  {p.nota && <div style={{ fontSize: 14, color: "#374151", marginTop: 4 }}>&ldquo;{p.nota}&rdquo;</div>}
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <Link
                    href={`/cantieri/${p.cantiere_id}/pos`}
                    style={{ padding: "8px 16px", background: "#1a73e8", color: "#fff", borderRadius: 8, fontSize: 14, textDecoration: "none" }}
                  >
                    Apri il POS
                  </Link>
                  <button
                    onClick={async () => {
                      await supabase.rpc("segna_pos_visto", { p_documento: p.documento_id });
                      window.dispatchEvent(new Event("avvisi-aggiornati"));
                      caricaCollegamentiCse();
                    }}
                    style={{ padding: "8px 16px", background: "#fff", color: "#374151", border: "1px solid #d1d5db", borderRadius: 8, cursor: "pointer", fontSize: 14 }}
                  >
                    OK, ho letto
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {accettate.length > 0 && (
        <div style={{ margin: "16px 0", display: "grid", gap: 10 }}>
          {accettate.map((r) => (
            <div
              key={r.id}
              style={{ background: "#fff", border: "1px solid #16a34a", borderRadius: 16, padding: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}
            >
              <div>
                <div style={{ fontSize: 13, color: "#6b7280" }}>Cantiere</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: "#1e3a5f" }}>{r.cantiere_nome}</div>
                <div style={{ fontSize: 14, color: "#166534", fontWeight: 600, marginTop: 2 }}>
                  {r.origine === "invito_committente"
                    ? `${r.cse_impresa || r.cse_email} ha accettato il tuo invito come CSE/CSP.`
                    : "La tua richiesta di accesso è stata approvata."}
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Link
                  href={`/cantieri/${r.cantiere_id}`}
                  style={{ padding: "8px 16px", background: "#1a73e8", color: "#fff", borderRadius: 8, fontSize: 14, textDecoration: "none" }}
                >
                  Apri cantiere
                </Link>
                <button
                  onClick={() => segnaRifiutoVisto(r.id)}
                  style={{ padding: "8px 16px", background: "#fff", color: "#374151", border: "1px solid #d1d5db", borderRadius: 8, cursor: "pointer", fontSize: 14 }}
                >
                  OK, ho capito
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {rifiutate.length > 0 && (
        <div style={{ margin: "16px 0", display: "grid", gap: 10 }}>
          {rifiutate.map((r) => (
            <div
              key={r.id}
              style={{ background: "#fff", border: "1px solid #c0392b", borderRadius: 16, padding: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}
            >
              <div>
                <div style={{ fontSize: 13, color: "#6b7280" }}>Cantiere</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: "#1e3a5f" }}>{r.cantiere_nome}</div>
                <div style={{ fontSize: 14, color: "#c0392b", fontWeight: 600, marginTop: 2 }}>
                  {r.origine === "invito_committente"
                    ? `${r.cse_impresa || r.cse_email} ha rifiutato il tuo invito come CSE/CSP.`
                    : "La tua richiesta di accesso non è stata approvata."}
                </div>
              </div>
              <button
                onClick={() => segnaRifiutoVisto(r.id)}
                style={{ padding: "8px 16px", background: "#fff", color: "#374151", border: "1px solid #d1d5db", borderRadius: 8, cursor: "pointer", fontSize: 14 }}
              >
                OK, ho capito
              </button>
            </div>
          ))}
        </div>
      )}

      {richieste.length > 0 && (
        <div style={{ margin: "16px 0" }}>
          <div style={{ fontSize: 18, fontWeight: 700, color: "#1e3a5f", marginBottom: 8 }}>
            Richieste da gestire ({richieste.length})
          </div>
          <div style={{ display: "grid", gap: 10 }}>
            {richieste.map((r) => (
              <div
                key={r.id}
                style={{ background: "#fff", border: "1px solid #d68a00", borderRadius: 16, padding: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}
              >
                <div>
                  <div style={{ fontSize: 13, color: "#6b7280" }}>Cantiere</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: "#1e3a5f" }}>{r.cantiere_nome}</div>
                  <div style={{ fontSize: 14, color: "#4b5563", marginTop: 2 }}>
                    {r.origine === "richiesta_cse"
                      ? `${r.cse_impresa || r.cse_email} chiede di seguire questo cantiere come CSE/CSP.`
                      : "Sei stato invitato a seguire questo cantiere come CSE/CSP."}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {r.origine === "richiesta_cse" && (
                    <Link
                      href={`/cantieri/${r.cantiere_id}`}
                      style={{ padding: "8px 16px", border: "1px solid #1a73e8", color: "#1a73e8", borderRadius: 8, textDecoration: "none", fontSize: 14, background: "#fff" }}
                    >
                      Apri cantiere
                    </Link>
                  )}
                  <button
                    onClick={() => rispondiRichiesta(r, true)}
                    style={{ padding: "8px 16px", background: "#1a73e8", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 14 }}
                  >
                    {r.origine === "richiesta_cse" ? "Approva" : "Accetta"}
                  </button>
                  <button
                    onClick={() => rispondiRichiesta(r, false)}
                    style={{ padding: "8px 16px", background: "#fff", color: "#374151", border: "1px solid #d1d5db", borderRadius: 8, cursor: "pointer", fontSize: 14 }}
                  >
                    Rifiuta
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {!soloCoordinatore && (
      <form onSubmit={creaCantiere} style={{ margin: "16px 0", padding: 16, border: "1px solid #ddd", borderRadius: 8 }}>
        <h3 style={{ marginTop: 0 }}>Nuovo cantiere</h3>
        <div style={{ marginBottom: 8 }}>
          <input
            placeholder="Nome cantiere"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            required
            style={{ width: "100%", padding: 8 }}
          />
        </div>
        <div style={{ marginBottom: 8 }}>
          <input
            placeholder="Indirizzo"
            value={indirizzo}
            onChange={(e) => setIndirizzo(e.target.value)}
            style={{ width: "100%", padding: 8 }}
          />
        </div>
        <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
          <input
            placeholder="Comune"
            value={comune}
            onChange={(e) => setComune(e.target.value)}
            style={{ flex: 2, padding: 8 }}
          />
          <input
            placeholder="Provincia (es. MI)"
            value={provincia}
            onChange={(e) => setProvincia(e.target.value)}
            maxLength={2}
            style={{ flex: 1, padding: 8 }}
          />
        </div>
        <SelettoreCaratteristiche valore={nuoveCar} onChange={setNuoveCar} />
        {errore && <p style={{ color: "red" }}>{errore}</p>}
        <button type="submit" style={{ padding: "8px 16px" }}>Crea cantiere</button>
      </form>
      )}

      {cantieri.map((c) => (
        <div key={c.id} style={{ padding: 12, marginBottom: 8, border: "1px solid #eee", borderRadius: 8 }}>
          {modificaId === c.id ? (
            <div>
              <input
                placeholder="Nome cantiere"
                value={nomeModifica}
                onChange={(e) => setNomeModifica(e.target.value)}
                style={{ width: "100%", padding: 6, marginBottom: 6 }}
              />
              <input
                placeholder="Indirizzo"
                value={indirizzoModifica}
                onChange={(e) => setIndirizzoModifica(e.target.value)}
                style={{ width: "100%", padding: 6, marginBottom: 6 }}
              />
              <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
                <input
                  placeholder="Comune"
                  value={comuneModifica}
                  onChange={(e) => setComuneModifica(e.target.value)}
                  style={{ flex: 2, padding: 6 }}
                />
                <input
                  placeholder="Provincia (es. MI)"
                  value={provinciaModifica}
                  onChange={(e) => setProvinciaModifica(e.target.value)}
                  maxLength={2}
                  style={{ flex: 1, padding: 6 }}
                />
              </div>
              <SelettoreCaratteristiche valore={carModifica} onChange={setCarModifica} />
              <button onClick={() => salvaModifica(c.id)} style={{ padding: "4px 12px", marginRight: 8 }}>
                Salva
              </button>
              <button onClick={() => setModificaId(null)} style={{ padding: "4px 12px" }}>
                Annulla
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <strong>{c.nome}</strong>
                {c.indirizzo && <span style={{ color: "#666" }}> — {c.indirizzo}</span>}
                {(c.comune || c.provincia) && (
                  <span style={{ color: "#666" }}>
                    {" "}
                    ({[c.comune, c.provincia].filter(Boolean).join(" ")})
                  </span>
                )}
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <Link
                  href={`/cantieri/${c.id}`}
                  style={{ padding: "4px 10px", border: "1px solid #1a73e8", color: "#1a73e8", borderRadius: 4, textDecoration: "none" }}
                >
                  Apri
                </Link>
                <button onClick={() => iniziaModifica(c)} style={{ padding: "4px 10px" }}>
                  Modifica
                </button>
                <button
                  onClick={() => archiviaCantiere(c.id, c.nome)}
                  style={{ padding: "4px 10px", color: "#a15c00", border: "1px solid #a15c00", borderRadius: 4, background: "none" }}
                >
                  Archivia
                </button>
                <button
                  onClick={() => eliminaCantiere(c.id, c.nome)}
                  style={{ padding: "4px 10px", color: "#c0392b", border: "1px solid #c0392b", borderRadius: 4, background: "none" }}
                >
                  Elimina
                </button>
              </div>
            </div>
          )}
        </div>
      ))}
      {cantieri.length === 0 && <p>Nessun cantiere ancora. Creane uno sopra.</p>}
    </div>
  );
}
