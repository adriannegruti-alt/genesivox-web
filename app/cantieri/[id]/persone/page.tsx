"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";

const RUOLI_BASE = [
  { value: "cse_csp", label: "CSE / CSP" },
  { value: "rspp", label: "RSPP" },
  { value: "capocantiere", label: "Capocantiere" },
  { value: "preposto", label: "Preposto" },
  { value: "impresa", label: "Impresa" },
  { value: "lavoratore", label: "Lavoratore" },
  { value: "asl_ispettorato", label: "ASL / Ispettorato" },
];

const RUOLI_RISERVATI = [
  { value: "responsabile_lavori", label: "Responsabile dei Lavori (RL)" },
  { value: "direttore_lavori", label: "Direttore Lavori (DL)" },
];

const ETICHETTE_TUTTI_I_RUOLI: Record<string, string> = {
  committente: "Committente",
  impresa_edile: "Impresa edile",
  ...Object.fromEntries(RUOLI_BASE.map((r) => [r.value, r.label])),
  ...Object.fromEntries(RUOLI_RISERVATI.map((r) => [r.value, r.label])),
};

type Membro = {
  id: string;
  ruolo: string;
  nome_impresa: string | null;
  attivita: string | null;
  profili: { email: string; impresa: string | null } | null;
};

function impresaVisualizzata(m: Membro): string {
  return m.nome_impresa || m.profili?.impresa || "—";
}

export default function CantiereDettaglioPage() {
  const params = useParams();
  const cantiereId = params.id as string;

  const [cantiere, setCantiere] = useState<any>(null);
  const [membri, setMembri] = useState<Membro[]>([]);
  const [emailNuovo, setEmailNuovo] = useState("");
  const [ruoloNuovo, setRuoloNuovo] = useState("lavoratore");
  const [nomeImpresaNuovo, setNomeImpresaNuovo] = useState("");
  const [attivitaNuovo, setAttivitaNuovo] = useState("");
  const [impresaModificataAMano, setImpresaModificataAMano] = useState(false);
  const [attivitaModificataAMano, setAttivitaModificataAMano] = useState(false);
  const [ricercaAutocompletamento, setRicercaAutocompletamento] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  const [messaggio, setMessaggio] = useState<string | null>(null);

  const [modificaId, setModificaId] = useState<string | null>(null);
  const [ruoloModifica, setRuoloModifica] = useState("");
  const [nomeImpresaModifica, setNomeImpresaModifica] = useState("");
  const [attivitaModifica, setAttivitaModifica] = useState("");

  const [erroreCaricamento, setErroreCaricamento] = useState<string | null>(null);
  const [puoGestirePersone, setPuoGestirePersone] = useState(false);
  const [puoNominareRuoliSpeciali, setPuoNominareRuoliSpeciali] = useState(false);

  const [collegamentiCse, setCollegamentiCse] = useState<any[]>([]);
  const [emailCse, setEmailCse] = useState("");
  const [erroreCse, setErroreCse] = useState<string | null>(null);
  const [messaggioCse, setMessaggioCse] = useState<string | null>(null);

  const ruoliSelezionabili = puoNominareRuoliSpeciali ? [...RUOLI_RISERVATI, ...RUOLI_BASE] : RUOLI_BASE;
  // Il CSE/CSP non si aggiunge qui: si collega con invito e approvazione reciproca (sezione Coordinatore).
  const ruoliAggiunta = ruoliSelezionabili.filter((r) => r.value !== "cse_csp");

  async function calcolaPermessi() {
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData?.user?.id;
    if (!uid) return;

    const { data: profiloMio } = await supabase.from("profili").select("ruolo").eq("id", uid).maybeSingle();
    if (profiloMio?.ruolo === "admin") {
      setPuoGestirePersone(true);
      setPuoNominareRuoliSpeciali(true);
      return;
    }

    const { data: cantiereRiga } = await supabase.from("cantieri").select("creato_da").eq("id", cantiereId).maybeSingle();
    if (cantiereRiga?.creato_da === uid) {
      setPuoGestirePersone(true);
      setPuoNominareRuoliSpeciali(true);
      return;
    }

    const { data: membro } = await supabase
      .from("cantiere_membri")
      .select("id, ruolo")
      .eq("cantiere_id", cantiereId)
      .eq("profilo_id", uid)
      .maybeSingle();

    let ruoliMiei: string[] = membro?.ruolo ? [membro.ruolo] : [];
    if (membro) {
      const { data: ruoliExtra } = await supabase.from("membro_ruoli").select("ruolo").eq("membro_id", membro.id);
      ruoliMiei = ruoliMiei.concat((ruoliExtra || []).map((r) => r.ruolo));
    }

    const autorizzato = ruoliMiei.some((r) => ["committente", "impresa_edile", "rspp"].includes(r));
    setPuoGestirePersone(autorizzato);

    const pieniPoteri = ruoliMiei.some((r) => ["committente", "impresa_edile", "responsabile_lavori"].includes(r));
    setPuoNominareRuoliSpeciali(pieniPoteri);
  }

  async function autocompletaDaEmail() {
    if (!emailNuovo) return;

    const { data: risultati } = await supabase.rpc("cerca_profilo_per_email", {
      email_ricerca: emailNuovo.trim(),
    });
    const profilo = risultati?.[0];

    if (!profilo) return;

    setRicercaAutocompletamento(true);

    if (profilo.impresa && !impresaModificataAMano) {
      setNomeImpresaNuovo(profilo.impresa);
    }

    if (!attivitaModificataAMano) {
      if (profilo.attivita_base) {
        setAttivitaNuovo(profilo.attivita_base);
      } else {
        const { data: ultimoMembro } = await supabase
          .from("cantiere_membri")
          .select("attivita")
          .eq("profilo_id", profilo.id)
          .not("attivita", "is", null)
          .order("creato_il", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (ultimoMembro?.attivita) {
          setAttivitaNuovo(ultimoMembro.attivita);
        }
      }
    }

    setRicercaAutocompletamento(false);
  }

  async function carica() {
    setErroreCaricamento(null);

    const { data: c, error: cErr } = await supabase
      .from("cantieri")
      .select("id, nome, indirizzo, qr_token")
      .eq("id", cantiereId)
      .single();

    if (cErr) {
      console.error("Errore caricamento cantiere:", cErr);
      setErroreCaricamento(
        "Non riesco a caricare questo cantiere (" + cErr.message + "). Probabilmente non hai i permessi per vederlo."
      );
      return;
    }
    setCantiere(c);

    const { data: m, error: mErr } = await supabase
      .from("cantiere_membri")
      .select("id, ruolo, nome_impresa, attivita, stato, profili!cantiere_membri_profilo_id_fkey(email, impresa)")
      .eq("cantiere_id", cantiereId);

    if (mErr) {
      console.error("Errore caricamento membri:", mErr);
      setErroreCaricamento("Non riesco a caricare l'elenco delle persone (" + mErr.message + ").");
      return;
    }
    setMembri((m as unknown as Membro[]) || []);
    caricaCollegamentiCse();
  }

  async function caricaCollegamentiCse() {
    const { data } = await supabase.rpc("elenco_collegamenti_cse", { p_cantiere: cantiereId });
    setCollegamentiCse((data as any[]) || []);
  }

  async function invitaCse(e: React.FormEvent) {
    e.preventDefault();
    setErroreCse(null);
    setMessaggioCse(null);
    const { error } = await supabase.rpc("invita_cse", { p_cantiere: cantiereId, p_email: emailCse.trim() });
    if (error) {
      setErroreCse(error.message);
      return;
    }
    setMessaggioCse("Invito inviato. Il CSE/CSP lo vede nella sua pagina Collegamenti CSE/CSP: avvisalo anche tu.");
    setEmailCse("");
    caricaCollegamentiCse();
  }

  async function rispondiCollegamento(id: string, accetta: boolean) {
    setErroreCse(null);
    setMessaggioCse(null);
    const { error } = await supabase.rpc("rispondi_collegamento_cse", { p_id: id, p_accetta: accetta });
    if (error) {
      setErroreCse(error.message);
      return;
    }
    carica();
  }

  async function chiudiCollegamento(id: string, testo: string) {
    if (!confirm(testo)) return;
    setErroreCse(null);
    setMessaggioCse(null);
    const { error } = await supabase.rpc("chiudi_collegamento_cse", { p_id: id });
    if (error) {
      setErroreCse(error.message);
      return;
    }
    carica();
  }

  useEffect(() => {
    if (cantiereId) {
      carica();
      calcolaPermessi();
    }
  }, [cantiereId]);

  async function aggiungiPersona(e: React.FormEvent) {
    e.preventDefault();
    setErrore(null);
    setMessaggio(null);

    const { data: risultatiRicerca } = await supabase.rpc("cerca_profilo_per_email", {
      email_ricerca: emailNuovo.trim(),
    });
    const profiloEsistente = risultatiRicerca?.[0];

    if (!profiloEsistente) {
      setErrore(
        "Questa persona non ha ancora un account GENESIVOX. Creala prima da Supabase (Authentication → Add user), poi riprova qui."
      );
      return;
    }

    const { error } = await supabase.from("cantiere_membri").insert({
      cantiere_id: cantiereId,
      profilo_id: profiloEsistente.id,
      ruolo: ruoloNuovo,
      nome_impresa: nomeImpresaNuovo || null,
      attivita: attivitaNuovo || null,
    });

    if (error) {
      setErrore(error.message);
      return;
    }

    setMessaggio("Persona aggiunta al cantiere.");
    setEmailNuovo("");
    setNomeImpresaNuovo("");
    setAttivitaNuovo("");
    setImpresaModificataAMano(false);
    setAttivitaModificataAMano(false);
    carica();
  }

  if (erroreCaricamento) return <p style={{ padding: 24, color: "red" }}>{erroreCaricamento}</p>;
  if (!cantiere) return <p style={{ padding: 24 }}>Caricamento...</p>;

  const membriApprovati = membri.filter((m: any) => m.stato !== "in_attesa");
  const membriInAttesa = membri.filter((m: any) => m.stato === "in_attesa");

  async function approva(membroId: string) {
    await supabase.from("cantiere_membri").update({ stato: "approvato" }).eq("id", membroId);
    carica();
  }

  function iniziaModifica(m: Membro) {
    setModificaId(m.id);
    setRuoloModifica(m.ruolo);
    setNomeImpresaModifica(m.nome_impresa ?? "");
    setAttivitaModifica(m.attivita ?? "");
  }

  async function salvaModifica(id: string) {
    const { data, error } = await supabase
      .from("cantiere_membri")
      .update({
        ruolo: ruoloModifica,
        nome_impresa: nomeImpresaModifica || null,
        attivita: attivitaModifica || null,
      })
      .eq("id", id)
      .select("id");

    if (error) {
      alert("Errore nel salvare: " + error.message);
      return;
    }
    if (!data || data.length === 0) {
      alert("Non hai i permessi per modificare questa persona in questo cantiere.");
      return;
    }
    setModificaId(null);
    carica();
  }

  async function eliminaMembro(id: string, nomeVisualizzato: string) {
    if (!confirm(`Rimuovere "${nomeVisualizzato}" da questo cantiere? Non avrà più accesso ai suoi dati.`)) return;

    const { data, error } = await supabase.from("cantiere_membri").delete().eq("id", id).select("id");
    if (error) {
      alert("Errore nell'eliminare: " + error.message);
      return;
    }
    if (!data || data.length === 0) {
      alert("Non hai i permessi per rimuovere questa persona da questo cantiere.");
      return;
    }
    carica();
  }

  return (
    <div style={{ padding: 24, fontFamily: "sans-serif", maxWidth: 700 }}>
      <h1>Persone assegnate</h1>

      {!puoGestirePersone && (
        <p style={{ color: "#666", fontSize: 13, backgroundColor: "#f5f5f5", padding: 10, borderRadius: 6 }}>
          Puoi consultare l'elenco delle persone, ma non puoi aggiungerne, modificarle o eliminarle.
        </p>
      )}

      {membriInAttesa.length > 0 && (
        <div style={{ margin: "16px 0", padding: 16, border: "1px solid #f0ad4e", borderRadius: 8 }}>
          <h3 style={{ marginTop: 0 }}>Richieste in attesa di approvazione</h3>
          {membriInAttesa.map((m: any) => (
            <div key={m.id} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0" }}>
              <span>
                {m.profili?.email} — {ETICHETTE_TUTTI_I_RUOLI[m.ruolo] ?? m.ruolo} — {m.nome_impresa} ({m.attivita})
              </span>
              {puoGestirePersone && (
                <button onClick={() => approva(m.id)} style={{ padding: "4px 12px" }}>
                  Approva
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {(puoNominareRuoliSpeciali || collegamentiCse.length > 0) && (
        <div style={{ margin: "16px 0", padding: 16, border: "1px solid #c7d7f5", borderRadius: 8, background: "#f7fafe" }}>
          <h3 style={{ marginTop: 0 }}>Coordinatore (CSE / CSP)</h3>
          <p style={{ fontSize: 13, color: "#555", marginTop: 0 }}>
            Il CSE/CSP entra nel cantiere solo dopo il sì di entrambi: tu lo inviti e lui accetta, oppure lui chiede accesso e tu approvi.
          </p>

          {collegamentiCse.map((c: any) => (
            <div
              key={c.id}
              style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, padding: "6px 0", borderTop: "1px solid #e1eafb", flexWrap: "wrap" }}
            >
              <span style={{ fontSize: 14 }}>
                {c.cse_email}
                {c.cse_impresa ? ` (${c.cse_impresa})` : ""} —{" "}
                {c.stato === "approvato"
                  ? c.esito_da_vedere
                    ? "ha accettato: ora è collegato"
                    : "collegato"
                  : c.stato === "rifiutato"
                  ? "ha rifiutato l'invito"
                  : c.origine === "invito_committente"
                  ? "invito inviato, in attesa che accetti"
                  : "ha chiesto accesso, in attesa della tua risposta"}
              </span>
              <span style={{ whiteSpace: "nowrap" }}>
                {(c.stato === "rifiutato" || (c.stato === "approvato" && c.esito_da_vedere)) && (
                  <button
                    onClick={async () => {
                      await supabase.rpc("segna_esito_visto", { p_id: c.id });
                      caricaCollegamentiCse();
                    }}
                    style={{ padding: "4px 10px" }}
                  >
                    OK, ho capito
                  </button>
                )}
                {c.puo_rispondere && (
                  <>
                    <button onClick={() => rispondiCollegamento(c.id, true)} style={{ padding: "4px 10px", marginRight: 6 }}>
                      Approva
                    </button>
                    <button onClick={() => rispondiCollegamento(c.id, false)} style={{ padding: "4px 10px", marginRight: 6 }}>
                      Rifiuta
                    </button>
                  </>
                )}
                {c.puo_chiudere && (
                  <button
                    onClick={() =>
                      chiudiCollegamento(
                        c.id,
                        c.stato === "approvato"
                          ? `Chiudere il collegamento con ${c.cse_email}? Non vedrà più questo cantiere.`
                          : "Ritirare questa richiesta?"
                      )
                    }
                    style={{ padding: "4px 10px", color: "#c0392b", border: "1px solid #c0392b", borderRadius: 4, background: "none" }}
                  >
                    {c.stato === "approvato" ? "Chiudi collegamento" : "Ritira"}
                  </button>
                )}
              </span>
            </div>
          ))}

          {puoNominareRuoliSpeciali && (
            <form onSubmit={invitaCse} style={{ marginTop: 10 }}>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  type="email"
                  placeholder="Email del CSE/CSP (deve essere registrato come coordinatore)"
                  value={emailCse}
                  onChange={(e) => setEmailCse(e.target.value)}
                  required
                  style={{ flex: 1, padding: 8 }}
                />
                <button type="submit" style={{ padding: "8px 16px" }}>
                  Invita CSE/CSP
                </button>
              </div>
              {cantiere?.qr_token && (
                <p style={{ fontSize: 12, color: "#666", margin: "8px 0 0" }}>
                  Codice cantiere da dare al CSE/CSP se vuole chiedere lui l'accesso: <strong>{String(cantiere.qr_token)}</strong>
                </p>
              )}
            </form>
          )}
          {erroreCse && <p style={{ color: "red", marginBottom: 0 }}>{erroreCse}</p>}
          {messaggioCse && <p style={{ color: "green", marginBottom: 0 }}>{messaggioCse}</p>}
        </div>
      )}

      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 24 }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "1px solid #ccc" }}>
            <th style={{ padding: 8 }}>Email</th>
            <th style={{ padding: 8 }}>Ruolo</th>
            <th style={{ padding: 8 }}>Impresa</th>
            <th style={{ padding: 8 }}>Attività</th>
            <th style={{ padding: 8 }}></th>
          </tr>
        </thead>
        <tbody>
          {membriApprovati.map((m) =>
            modificaId === m.id ? (
              <tr key={m.id} style={{ borderBottom: "1px solid #eee", backgroundColor: "#f7fafe" }}>
                <td style={{ padding: 8 }}>{m.profili?.email}</td>
                <td style={{ padding: 8 }}>
                  <select
                    value={ruoloModifica}
                    onChange={(e) => setRuoloModifica(e.target.value)}
                    style={{ padding: 6, width: "100%" }}
                  >
                    {ruoliSelezionabili.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </td>
                <td style={{ padding: 8 }}>
                  <input
                    value={nomeImpresaModifica}
                    onChange={(e) => setNomeImpresaModifica(e.target.value)}
                    style={{ padding: 6, width: "100%" }}
                  />
                </td>
                <td style={{ padding: 8 }}>
                  <input
                    value={attivitaModifica}
                    onChange={(e) => setAttivitaModifica(e.target.value)}
                    style={{ padding: 6, width: "100%" }}
                  />
                </td>
                <td style={{ padding: 8, whiteSpace: "nowrap" }}>
                  <button onClick={() => salvaModifica(m.id)} style={{ padding: "4px 10px", marginRight: 6 }}>
                    Salva
                  </button>
                  <button onClick={() => setModificaId(null)} style={{ padding: "4px 10px" }}>
                    Annulla
                  </button>
                </td>
              </tr>
            ) : (
              <tr key={m.id} style={{ borderBottom: "1px solid #eee" }}>
                <td style={{ padding: 8 }}>{m.profili?.email}</td>
                <td style={{ padding: 8 }}>{ETICHETTE_TUTTI_I_RUOLI[m.ruolo] ?? m.ruolo}</td>
                <td style={{ padding: 8 }}>{impresaVisualizzata(m)}</td>
                <td style={{ padding: 8 }}>{m.attivita ?? "—"}</td>
                <td style={{ padding: 8, whiteSpace: "nowrap" }}>
                  <Link href={`/cantieri/${cantiereId}/persone/${m.id}`} style={{ fontSize: 13, marginRight: 10 }}>
                    Ruoli extra →
                  </Link>
                  {puoGestirePersone && (
                    <>
                      <button
                        onClick={() => iniziaModifica(m)}
                        style={{ padding: "4px 10px", marginRight: 6, fontSize: 13 }}
                      >
                        Modifica
                      </button>
                      <button
                        onClick={() => eliminaMembro(m.id, impresaVisualizzata(m) !== "—" ? impresaVisualizzata(m) : m.profili?.email || "questa persona")}
                        style={{
                          padding: "4px 10px",
                          fontSize: 13,
                          color: "#c0392b",
                          border: "1px solid #c0392b",
                          borderRadius: 4,
                          background: "none",
                        }}
                      >
                        Elimina
                      </button>
                    </>
                  )}
                </td>
              </tr>
            )
          )}
        </tbody>
      </table>

      {puoGestirePersone && (
        <form onSubmit={aggiungiPersona} style={{ padding: 16, border: "1px solid #ddd", borderRadius: 8 }}>
          <h3 style={{ marginTop: 0 }}>Aggiungi persona</h3>
          <div style={{ marginBottom: 8 }}>
            <input
              type="email"
              placeholder="Email della persona (deve avere già un account)"
              value={emailNuovo}
              onChange={(e) => setEmailNuovo(e.target.value)}
              onBlur={autocompletaDaEmail}
              required
              style={{ width: "100%", padding: 8 }}
            />
            {ricercaAutocompletamento && (
              <p style={{ fontSize: 12, color: "#666", margin: "4px 0 0" }}>Recupero dati della persona...</p>
            )}
          </div>
          <div style={{ marginBottom: 8 }}>
            <select
              value={ruoloNuovo}
              onChange={(e) => {
                const nuovoRuolo = e.target.value;
                setRuoloNuovo(nuovoRuolo);
                if (!attivitaNuovo && !attivitaModificataAMano) {
                  const etichetta = ruoliAggiunta.find((r) => r.value === nuovoRuolo)?.label;
                  if (etichetta) setAttivitaNuovo(etichetta);
                }
              }}
              style={{ width: "100%", padding: 8 }}
            >
              {ruoliAggiunta.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
            <p style={{ fontSize: 12, color: "#888", margin: "4px 0 0" }}>
              Committente e Impresa edile non sono qui: vengono assegnati automaticamente/dalla pagina delle imprese. Il CSE/CSP si collega con l'invito nella sezione Coordinatore.
            </p>
          </div>
          <div style={{ marginBottom: 8 }}>
            <input
              placeholder="Nome impresa"
              value={nomeImpresaNuovo}
              onChange={(e) => {
                setNomeImpresaNuovo(e.target.value);
                setImpresaModificataAMano(true);
              }}
              style={{ width: "100%", padding: 8 }}
            />
          </div>
          <div style={{ marginBottom: 8 }}>
            <input
              placeholder="Attività svolta (es. idraulico, elettricista, piastrellista)"
              value={attivitaNuovo}
              onChange={(e) => {
                setAttivitaNuovo(e.target.value);
                setAttivitaModificataAMano(true);
              }}
              style={{ width: "100%", padding: 8 }}
            />
          </div>
          {errore && <p style={{ color: "red" }}>{errore}</p>}
          {messaggio && <p style={{ color: "green" }}>{messaggio}</p>}
          <button type="submit" style={{ padding: "8px 16px" }}>Aggiungi</button>
        </form>
      )}
    </div>
  );
}
