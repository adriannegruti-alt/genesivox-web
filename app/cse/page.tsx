"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

type Semaforo = "rosso" | "giallo" | "verde";

type RigaCantiere = {
  cantiere_id: string;
  cantiere_nome: string;
  cantiere_indirizzo: string | null;
  comune: string | null;
  provincia: string | null;
  cliente_id: string;
  cliente_nome: string;
  doc_scaduti: number;
  doc_in_scadenza: number;
  attivita_aperte: number;
  attivita_scadute: number;
  ultimo_verbale: string | null;
  semaforo: Semaforo;
};

type Urgenza = {
  cantiere_id: string;
  cantiere_nome: string;
  tipo: "documento" | "attivita";
  titolo: string;
  dettaglio: string;
  scadenza: string;
  giorni: number;
  documento_id?: string | null;
};

const COLORI: Record<Semaforo, string> = { rosso: "#c0392b", giallo: "#d68a00", verde: "#16a34a" };
const SFONDI: Record<Semaforo, string> = { rosso: "#fdecea", giallo: "#fff4d6", verde: "#e6f6ec" };
const ETICHETTE: Record<Semaforo, string> = { rosso: "Da sistemare", giallo: "Da controllare", verde: "In ordine" };
const PESO: Record<Semaforo, number> = { rosso: 0, giallo: 1, verde: 2 };
const BLU = "#1e3a5f";

const card: React.CSSProperties = {
  background: "#fff",
  border: "1px solid #e5e7eb",
  borderRadius: 16,
  padding: 20,
  boxShadow: "0 1px 2px rgba(16,24,40,0.04)",
};

function Badge({ s }: { s: Semaforo }) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        fontSize: 13,
        fontWeight: 600,
        color: COLORI[s],
        background: SFONDI[s],
        padding: "4px 10px",
        borderRadius: 999,
        whiteSpace: "nowrap",
      }}
    >
      <span style={{ width: 9, height: 9, borderRadius: "50%", background: COLORI[s], display: "inline-block" }} />
      {ETICHETTE[s]}
    </span>
  );
}

function Tessera({ titolo, valore, nota, colore, onClick }: { titolo: string; valore: number; nota?: string; colore?: string; onClick?: () => void }) {
  return (
    <div
      onClick={onClick}
      role={onClick ? "button" : undefined}
      style={{ ...card, flex: "1 1 200px", minWidth: 180, cursor: onClick ? "pointer" : "default" }}
    >
      <div style={{ fontSize: 15, color: "#4b5563" }}>{titolo}</div>
      <div style={{ fontSize: 44, fontWeight: 700, color: colore || BLU, lineHeight: 1.2, marginTop: 6 }}>{valore}</div>
      {nota && <div style={{ fontSize: 14, color: "#6b7280", marginTop: 2 }}>{nota}</div>}
      {onClick && <div style={{ fontSize: 13, color: "#1a73e8", marginTop: 8 }}>Apri l'elenco →</div>}
    </div>
  );
}

function Piccolo({ n, label, rosso }: { n: number; label: string; rosso?: boolean }) {
  const colore = rosso && n > 0 ? COLORI.rosso : BLU;
  return (
    <div style={{ background: "#f9fafb", border: "1px solid #eef0f3", borderRadius: 12, padding: "10px 12px", flex: "1 1 120px" }}>
      <div style={{ fontSize: 22, fontWeight: 700, color: colore }}>{n}</div>
      <div style={{ fontSize: 12, color: "#6b7280" }}>{label}</div>
    </div>
  );
}

function testoScadenza(giorni: number): string {
  if (giorni < 0) return `scaduto da ${Math.abs(giorni)} ${Math.abs(giorni) === 1 ? "giorno" : "giorni"}`;
  if (giorni === 0) return "scade oggi";
  return `scade tra ${giorni} ${giorni === 1 ? "giorno" : "giorni"}`;
}

function formatoData(d: string | null): string {
  if (!d) return "—";
  const [a, m, g] = d.split("-");
  return `${g}/${m}/${a}`;
}

const linkBtn: React.CSSProperties = {
  padding: "6px 14px",
  border: "1px solid #1a73e8",
  color: "#1a73e8",
  borderRadius: 8,
  textDecoration: "none",
  fontSize: 14,
  background: "#fff",
};

type Collegamento = {
  id: string;
  cantiere_id: string;
  cantiere_nome: string;
  cantiere_indirizzo: string | null;
  cse_id: string;
  cse_email: string;
  cse_impresa: string | null;
  origine: "invito_committente" | "richiesta_cse";
  stato: "in_attesa" | "approvato" | "rifiutato";
  puo_rispondere: boolean;
  puo_chiudere: boolean;
  esito_da_vedere?: boolean;
};

const btnPieno: React.CSSProperties = { padding: "8px 16px", background: "#1a73e8", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 14 };
const btnVuoto: React.CSSProperties = { padding: "8px 16px", background: "#fff", color: "#374151", border: "1px solid #d1d5db", borderRadius: 8, cursor: "pointer", fontSize: 14 };
const btnRosso: React.CSSProperties = { padding: "8px 16px", background: "#fff", color: "#c0392b", border: "1px solid #c0392b", borderRadius: 8, cursor: "pointer", fontSize: 14 };

type InvitoCliente = {
  id: string;
  email: string;
  nome: string | null;
  creato_il: string;
  stato: "invitato" | "registrato" | "con_cantieri" | "collegato";
  cse_email: string | null;
  ultimo_invio: string | null;
  cantieri_collegati: number;
};

const STATO_INVITO: Record<InvitoCliente["stato"], { testo: string; colore: string; sfondo: string }> = {
  invitato: { testo: "Invitato", colore: "#6b7280", sfondo: "#f1f2f4" },
  registrato: { testo: "Registrato", colore: "#8a5a00", sfondo: "#fff4d6" },
  con_cantieri: { testo: "Usa GENESIVOX", colore: "#16a34a", sfondo: "#e6f6ec" },
  collegato: { testo: "Collegato", colore: "#166534", sfondo: "#c9efd6" },
};

export default function PannelloCsePage() {
  const router = useRouter();
  const [inviti, setInviti] = useState<InvitoCliente[]>([]);
  const [invEmail, setInvEmail] = useState("");
  const [invNome, setInvNome] = useState("");
  const [ultimoInvito, setUltimoInvito] = useState<{ id: string; email: string; nome: string } | null>(null);
  const [esitoEmail, setEsitoEmail] = useState<Record<string, { ok: boolean; testo: string } | "invio">>({});
  const [copiato, setCopiato] = useState(false);
  const [nomeProf, setNomeProf] = useState("");
  const [logoOk, setLogoOk] = useState(true);
  const [marchio, setMarchio] = useState<{ nome: string; telefono: string; logo: string }>({ nome: "", telefono: "", logo: "" });
  const [modificaMarchio, setModificaMarchio] = useState(false);
  const [mNome, setMNome] = useState("");
  const [mTel, setMTel] = useState("");
  const [mLogo, setMLogo] = useState("");
  const [caricaLogo, setCaricaLogo] = useState(false);
  const [uid, setUid] = useState<string | null>(null);
  const [collegamenti, setCollegamenti] = useState<Collegamento[]>([]);
  const [codice, setCodice] = useState("");
  const [messaggio, setMessaggio] = useState<string | null>(null);
  const [cantieri, setCantieri] = useState<RigaCantiere[]>([]);
  const [urgenze, setUrgenze] = useState<Urgenza[]>([]);
  const [aperto, setAperto] = useState<string | null>(null);
  const [vista, setVista] = useState<"pannello" | "clienti" | "rossi" | "gialli" | "collegamenti">("pannello");
  const [ricerca, setRicerca] = useState("");
  const [posDaEsaminare, setPosDaEsaminare] = useState<any[]>([]);
  const [prescrDaVerificare, setPrescrDaVerificare] = useState<any[]>([]);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState<string | null>(null);

  async function carica() {
    const { data: userData } = await supabase.auth.getUser();
    setUid(userData?.user?.id ?? null);
    if (userData?.user?.id) {
      const { data: prof } = await supabase.from("profili").select("impresa, email, ruolo").eq("id", userData.user.id).maybeSingle();
      // Questa pagina e' solo per CSE/CSP (e admin): tutti gli altri tornano alla loro pagina
      if (prof?.ruolo !== "coordinatore" && prof?.ruolo !== "admin") {
        router.replace("/dashboard");
        return;
      }
      const imp = (prof?.impresa || "").trim();
      const mail = (prof?.email || userData.user.email || "").trim();
      setNomeProf(imp || mail.split("@")[0]);
    }
    const rm = await supabase.rpc("mio_marchio_cse");
    const m = ((rm.data as any[]) || [])[0];
    if (m) setMarchio({ nome: m.nome_studio || "", telefono: m.telefono || "", logo: m.logo_url || "" });
    const ri = await supabase.rpc("elenco_inviti_clienti_cse");
    if (!ri.error) setInviti((ri.data as InvitoCliente[]) || []);
    const rl = await supabase.rpc("elenco_collegamenti_cse", { p_cantiere: null });
    if (!rl.error) setCollegamenti((rl.data as Collegamento[]) || []);
    const [rc, ru] = await Promise.all([supabase.rpc("pannello_cse"), supabase.rpc("urgenze_cse")]);
    if (rc.error) {
      setErrore("Non riesco a caricare il pannello (" + rc.error.message + ").");
    } else {
      setCantieri((rc.data as RigaCantiere[]) || []);
    }
    if (!ru.error) setUrgenze((ru.data as Urgenza[]) || []);
    const rp = await supabase.rpc("pos_da_esaminare_cse");
    if (!rp.error) setPosDaEsaminare((rp.data as any[]) || []);
    const rpr = await supabase.rpc("prescrizioni_da_verificare_cse");
    if (!rpr.error) setPrescrDaVerificare((rpr.data as any[]) || []);
    setCaricamento(false);
  }

  useEffect(() => {
    carica();
    // Si aggiorna da solo: ogni minuto e quando torni su questa scheda del browser
    const ogni = setInterval(() => {
      if (document.visibilityState === "visible") carica();
    }, 60000);
    function alRitorno() {
      if (document.visibilityState === "visible") carica();
    }
    document.addEventListener("visibilitychange", alRitorno);
    return () => {
      clearInterval(ogni);
      document.removeEventListener("visibilitychange", alRitorno);
    };
  }, []);

  function nomeVisibile(): string {
    return marchio.nome || nomeProf || "il suo CSE/CSP";
  }

  function testoInvito(nome: string): string {
    const saluto = nome ? `Buongiorno ${nome}` : "Buongiorno";
    const sito = typeof window !== "undefined" ? window.location.origin : "https://app.genesivox.com";
    const tel = marchio.telefono ? ` Per qualsiasi dubbio mi trova al ${marchio.telefono}.` : "";
    return (
      `${saluto}, sono ${nomeVisibile()}. Per seguire la sicurezza dei suoi cantieri le propongo GENESIVOX, la piattaforma che uso per tenere documenti, scadenze e verbali in un unico posto. ` +
      `Può registrarsi qui: ${sito} . Poi crea il cantiere e mi invita come CSE/CSP dalla scheda "Persone": potrò seguirlo senza scambi di email e carte.${tel}`
    );
  }

  function apriModificaMarchio() {
    setMNome(marchio.nome || nomeProf);
    setMTel(marchio.telefono);
    setMLogo(marchio.logo);
    setModificaMarchio(true);
  }

  async function caricaFileLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f || !uid) return;
    setErrore(null);
    if (!["image/png", "image/jpeg", "image/webp"].includes(f.type)) {
      setErrore("Il logo deve essere un'immagine PNG, JPG o WEBP.");
      return;
    }
    if (f.size > 1024 * 1024) {
      setErrore("Il logo è troppo pesante: massimo 1 MB.");
      return;
    }
    setCaricaLogo(true);
    const est = f.type === "image/png" ? "png" : f.type === "image/webp" ? "webp" : "jpg";
    const percorso = `${uid}/logo-${Date.now()}.${est}`;
    const { error } = await supabase.storage.from("loghi-studio").upload(percorso, f, { upsert: true, contentType: f.type });
    if (error) {
      setErrore("Non riesco a caricare il logo (" + error.message + ").");
    } else {
      const { data } = supabase.storage.from("loghi-studio").getPublicUrl(percorso);
      setMLogo(data.publicUrl);
    }
    setCaricaLogo(false);
  }

  async function salvaMarchio(e: React.FormEvent) {
    e.preventDefault();
    setErrore(null);
    const { error } = await supabase.rpc("salva_marchio_cse", { p_nome: mNome, p_telefono: mTel, p_logo_url: mLogo });
    if (error) {
      setErrore(error.message);
      return;
    }
    setModificaMarchio(false);
    setLogoOk(true);
    window.dispatchEvent(new Event("marchio-cse-aggiornato"));
    setMessaggio("Il tuo ambiente è stato aggiornato.");
    carica();
  }

  async function invitaCliente(e: React.FormEvent) {
    e.preventDefault();
    setErrore(null);
    setMessaggio(null);
    const { data: nuovoId, error } = await supabase.rpc("invita_cliente_cse", { p_email: invEmail, p_nome: invNome });
    if (error) {
      setErrore(error.message);
      return;
    }
    setUltimoInvito({ id: String(nuovoId), email: invEmail.trim(), nome: invNome.trim() });
    setInvEmail("");
    setInvNome("");
    setCopiato(false);
    carica();
  }

  async function inviaEmailInvito(id: string, email: string) {
    if (!confirm(`Mandare ora l'email di invito a ${email}? Partirà da notifiche@genesivox.com con il nome del tuo studio.`)) return;
    setEsitoEmail((p) => ({ ...p, [id]: "invio" }));
    const { data: sess } = await supabase.auth.getSession();
    try {
      const r = await fetch("/api/invia-invito", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${sess.session?.access_token ?? ""}` },
        body: JSON.stringify({ id }),
      });
      const j = await r.json().catch(() => ({}));
      setEsitoEmail((p) => ({ ...p, [id]: r.ok && j.ok ? { ok: true, testo: "Email inviata" } : { ok: false, testo: j.errore || "Invio non riuscito" } }));
      if (r.ok) carica();
    } catch {
      setEsitoEmail((p) => ({ ...p, [id]: { ok: false, testo: "Nessuna connessione. Riprova." } }));
    }
  }

  function vaiAChiediAccesso() {
    document.getElementById("chiedi-accesso")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  const MESSAGGIO_GIA_REGISTRATO =
    "Ha già un account GENESIVOX, quindi non serve invitarlo. Per seguire il suo cantiere chiedigli il codice del cantiere e fai richiesta di accesso, oppure fatti invitare da lui dalla scheda Persone. Il cantiere comparirà nel tuo pannello dopo l'approvazione di entrambi.";

  async function eliminaInvito(id: string) {
    if (!confirm("Togliere questo invito dall'elenco?")) return;
    await supabase.rpc("elimina_invito_cliente_cse", { p_id: id });
    carica();
  }

  async function copiaTesto(t: string) {
    try {
      await navigator.clipboard.writeText(t);
      setCopiato(true);
    } catch {
      setErrore("Non riesco a copiare: seleziona il testo e copialo a mano.");
    }
  }

  async function chiediAccesso(e: React.FormEvent) {
    e.preventDefault();
    setErrore(null);
    setMessaggio(null);
    const { error } = await supabase.rpc("chiedi_accesso_cse", { p_codice: codice.trim() });
    if (error) {
      setErrore(error.message);
      return;
    }
    setMessaggio("Richiesta inviata. Il committente o l'impresa del cantiere deve approvarla: avvisali tu.");
    setCodice("");
    carica();
  }

  async function segnaRifiutoVisto(id: string) {
    const { error } = await supabase.rpc("segna_esito_visto", { p_id: id });
    if (error) {
      setErrore("Non riesco a registrare il tuo OK (" + error.message + "). Riprova tra poco o scrivimi.");
      window.scrollTo(0, 0);
      return;
    }
    setErrore(null);
    carica();
  }

  async function rispondi(id: string, accetta: boolean) {
    setErrore(null);
    setMessaggio(null);
    const { error } = await supabase.rpc("rispondi_collegamento_cse", { p_id: id, p_accetta: accetta });
    if (error) {
      setErrore(error.message);
      return;
    }
    setMessaggio(accetta ? "Collegamento approvato." : "Richiesta rifiutata.");
    carica();
  }

  async function chiudi(c: Collegamento) {
    const testo = c.stato === "approvato" ? `Chiudere il collegamento con "${c.cantiere_nome}"? Il cantiere sparirà dal tuo pannello.` : "Ritirare questa richiesta?";
    if (!confirm(testo)) return;
    setErrore(null);
    setMessaggio(null);
    const { error } = await supabase.rpc("chiudi_collegamento_cse", { p_id: c.id });
    if (error) {
      setErrore(error.message);
      return;
    }
    carica();
  }

  if (caricamento) return <p style={{ padding: 24 }}>Caricamento...</p>;

  const daRispondere = collegamenti.filter((c) => c.puo_rispondere);
  const inAttesa = collegamenti.filter((c) => c.stato === "in_attesa" && !c.puo_rispondere);
  const rifiutate = collegamenti.filter((c) => c.stato === "rifiutato");
  const accettate = collegamenti.filter((c) => c.stato === "approvato" && c.esito_da_vedere);
  const attivi = collegamenti.filter((c) => c.stato === "approvato");

  function descrizione(c: Collegamento) {
    if (c.cse_id === uid) return c.origine === "invito_committente" ? "Invito ricevuto dal committente/impresa" : "Richiesta inviata da te";
    return `${c.cse_email}${c.cse_impresa ? ` (${c.cse_impresa})` : ""} — ${c.origine === "invito_committente" ? "invitato da te" : "ha chiesto accesso"}`;
  }

  const clientiMappa = new Map<string, { id: string; nome: string; cantieri: RigaCantiere[] }>();
  for (const c of cantieri) {
    if (!clientiMappa.has(c.cliente_id)) clientiMappa.set(c.cliente_id, { id: c.cliente_id, nome: c.cliente_nome, cantieri: [] });
    clientiMappa.get(c.cliente_id)!.cantieri.push(c);
  }
  const clienti = Array.from(clientiMappa.values()).map((cl) => {
    const peggiore = cl.cantieri.reduce<Semaforo>((p, c) => (PESO[c.semaforo] < PESO[p] ? c.semaforo : p), "verde");
    return { ...cl, semaforo: peggiore };
  });
  clienti.sort((a, b) => PESO[a.semaforo] - PESO[b.semaforo] || a.nome.localeCompare(b.nome));

  const totRossi = cantieri.filter((c) => c.semaforo === "rosso").length;
  const totGialli = cantieri.filter((c) => c.semaforo === "giallo").length;

  const titoloSezione: React.CSSProperties = { fontSize: 22, margin: "32px 0 12px", color: "#111827" };

  function vai(v: "pannello" | "clienti" | "rossi" | "gialli" | "collegamenti") {
    setRicerca("");
    setAperto(null);
    setVista(v);
    window.scrollTo(0, 0);
  }

  function schedaCantiere(c: RigaCantiere) {
    const col = attivi.find((x) => x.cantiere_id === c.cantiere_id && x.puo_chiudere);
    return (
      <div key={c.cantiere_id} style={{ border: "1px solid #e5e7eb", borderRadius: 14, padding: 16, background: "#fff" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, flexWrap: "wrap" }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700 }}>{c.cantiere_nome}</div>
            <div style={{ fontSize: 13, color: "#6b7280" }}>Cliente: {c.cliente_nome}</div>
            <div style={{ fontSize: 14, color: "#6b7280" }}>
              {[c.cantiere_indirizzo, [c.comune, c.provincia].filter(Boolean).join(" ")].filter(Boolean).join(" — ")}
            </div>
          </div>
          <Badge s={c.semaforo} />
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", margin: "14px 0" }}>
          <Piccolo n={c.doc_scaduti} label="documenti scaduti" rosso />
          <Piccolo n={c.doc_in_scadenza} label="in scadenza (30 gg)" />
          <Piccolo n={c.attivita_aperte} label="attività aperte" />
          <Piccolo n={c.attivita_scadute} label="attività scadute" rosso />
        </div>
        <div style={{ fontSize: 13, color: "#6b7280", marginBottom: 12 }}>
          Ultimo verbale: <strong>{formatoData(c.ultimo_verbale)}</strong>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href={`/cantieri/${c.cantiere_id}`} style={linkBtn}>Apri cantiere</Link>
          <Link href={`/cantieri/${c.cantiere_id}/verbali`} style={linkBtn}>Verbali</Link>
          <Link href={`/cantieri/${c.cantiere_id}/attivita`} style={linkBtn}>Attività</Link>
          {col && (
            <button onClick={() => chiudi(col)} style={{ ...btnRosso, padding: "6px 14px" }}>
              Chiudi collegamento
            </button>
          )}
        </div>
      </div>
    );
  }

  if (vista !== "pannello") {
    const q = ricerca.trim().toLowerCase();
    const trova = (c: RigaCantiere) =>
      !q || [c.cantiere_nome, c.cliente_nome, c.cantiere_indirizzo, c.comune].filter(Boolean).join(" ").toLowerCase().includes(q);
    const titoli = {
      clienti: "Clienti",
      rossi: "Cantieri da sistemare",
      gialli: "Cantieri da controllare",
      collegamenti: "Gestione collegamenti",
    } as const;
    const lista = cantieri.filter(trova);
    const invitatiCollegati = inviti.filter((i) => i.stato === "collegato");
    return (
      <div style={{ padding: "32px 24px", fontFamily: "sans-serif", maxWidth: 1000, margin: "0 auto" }}>
        <button onClick={() => vai("pannello")} style={{ background: "none", border: "none", color: "#1a73e8", fontSize: 15, cursor: "pointer", padding: 0 }}>
          ← Torna al Pannello CSE
        </button>
        <h1 style={{ fontSize: 28, margin: "12px 0 4px", color: "#111827" }}>{titoli[vista]}</h1>
        {vista === "collegamenti" && (
          <p style={{ color: "#6b7280", marginTop: 0 }}>Qui chiudi un collegamento con un cantiere o togli un cliente invitato. Il lavoro di tutti i giorni resta nel Pannello.</p>
        )}
        {errore && <div style={{ ...card, marginTop: 16, color: "#c0392b", background: "#fdecea", borderColor: "#f5c6c0" }}>{errore}</div>}
        <input
          placeholder="Cerca per cantiere, cliente o indirizzo"
          value={ricerca}
          onChange={(e) => setRicerca(e.target.value)}
          style={{ width: "100%", boxSizing: "border-box", padding: "10px 12px", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 15, margin: "12px 0 16px" }}
        />

        {(vista === "rossi" || vista === "gialli") && (
          <div style={{ display: "grid", gap: 12 }}>
            {lista.filter((c) => c.semaforo === (vista === "rossi" ? "rosso" : "giallo")).length === 0 ? (
              <div style={{ ...card, color: COLORI.verde, fontWeight: 600 }}>Nessun cantiere in questa lista.</div>
            ) : (
              lista.filter((c) => c.semaforo === (vista === "rossi" ? "rosso" : "giallo")).map((c) => schedaCantiere(c))
            )}
          </div>
        )}

        {vista === "clienti" && (
          <div style={{ display: "grid", gap: 14 }}>
            {clienti
              .map((cl) => ({ ...cl, cantieri: cl.cantieri.filter(trova) }))
              .filter((cl) => cl.cantieri.length > 0)
              .map((cl) => (
                <div key={cl.id} style={{ ...card, padding: 0, overflow: "hidden" }}>
                  <button
                    onClick={() => setAperto(aperto === cl.id ? null : cl.id)}
                    style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: 20, background: "none", border: "none", cursor: "pointer", textAlign: "left" }}
                  >
                    <span>
                      <span style={{ fontSize: 18, fontWeight: 700, color: BLU }}>{cl.nome}</span>
                      <span style={{ display: "block", fontSize: 14, color: "#6b7280", marginTop: 2 }}>
                        {cl.cantieri.length} {cl.cantieri.length === 1 ? "cantiere" : "cantieri"}
                      </span>
                    </span>
                    <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <Badge s={cl.semaforo} />
                      <span style={{ color: "#9ca3af", fontSize: 14 }}>{aperto === cl.id || q ? "▲" : "▼"}</span>
                    </span>
                  </button>
                  {(aperto === cl.id || q) && <div style={{ padding: "0 20px 20px", display: "grid", gap: 12 }}>{cl.cantieri.map((c) => schedaCantiere(c))}</div>}
                </div>
              ))}
          </div>
        )}

        {vista === "collegamenti" && (
          <>
            <h2 style={{ fontSize: 20, margin: "8px 0 10px", color: "#111827" }}>Cantieri collegati ({lista.length})</h2>
            <div style={{ display: "grid", gap: 8 }}>
              {lista.map((c) => {
                const col = attivi.find((x) => x.cantiere_id === c.cantiere_id && x.puo_chiudere);
                return (
                  <div key={c.cantiere_id} style={{ ...card, padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <div>
                      <div style={{ fontWeight: 700, color: BLU }}>{c.cantiere_nome}</div>
                      <div style={{ fontSize: 13, color: "#6b7280" }}>Cliente: {c.cliente_nome}</div>
                    </div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <Link href={`/cantieri/${c.cantiere_id}`} style={linkBtn}>Apri</Link>
                      {col && (
                        <button onClick={() => chiudi(col)} style={{ ...btnRosso, padding: "6px 14px" }}>
                          Chiudi collegamento
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <h2 style={{ fontSize: 20, margin: "28px 0 10px", color: "#111827" }}>Clienti invitati e collegati ({invitatiCollegati.length})</h2>
            <div style={{ display: "grid", gap: 8 }}>
              {invitatiCollegati
                .filter((i) => !q || `${i.nome || ""} ${i.email}`.toLowerCase().includes(q))
                .map((i) => (
                  <div key={i.id} style={{ ...card, padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <div>
                      <div style={{ fontWeight: 600 }}>{i.nome || i.email}</div>
                      <div style={{ fontSize: 13, color: "#6b7280" }}>
                        {i.nome ? `${i.email} · ` : ""}
                        {i.cantieri_collegati} {i.cantieri_collegati === 1 ? "cantiere collegato" : "cantieri collegati"}
                      </div>
                    </div>
                    <button onClick={() => eliminaInvito(i.id)} style={{ ...btnVuoto, padding: "6px 14px" }}>
                      Togli dall'elenco
                    </button>
                  </div>
                ))}
              {invitatiCollegati.length === 0 && <div style={{ ...card, color: "#6b7280" }}>Nessun cliente invitato risulta collegato.</div>}
            </div>
          </>
        )}
      </div>
    );
  }


  return (
    <div style={{ padding: "32px 24px", fontFamily: "sans-serif", maxWidth: 1000, margin: "0 auto" }}>
      <p style={{ margin: 0 }}>
        <Link href="/cantieri" style={{ color: "#1a73e8", textDecoration: "none" }}>
          ← I miei cantieri
        </Link>
      </p>
      <div style={{ ...card, marginTop: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          {logoOk && (
            <img
              src={marchio.logo || "/logo-256.png"}
              alt={nomeVisibile()}
              width={56}
              height={56}
              style={{ borderRadius: 12, objectFit: "contain" }}
              onError={() => setLogoOk(false)}
            />
          )}
          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ fontSize: 13, color: "#6b7280", letterSpacing: 0.5 }}>AMBIENTE DI LAVORO CSE / CSP</div>
            <div style={{ fontSize: 30, fontWeight: 700, color: BLU, lineHeight: 1.2 }}>{marchio.nome || nomeProf || "Il tuo studio"}</div>
            {marchio.telefono && <div style={{ fontSize: 14, color: "#6b7280" }}>Tel. {marchio.telefono}</div>}
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 13, color: "#6b7280" }}>
              con <strong style={{ color: BLU }}>GENESIVOX</strong>
            </div>
            <button onClick={apriModificaMarchio} style={{ ...btnVuoto, marginTop: 6, padding: "4px 12px", fontSize: 13 }}>
              Personalizza
            </button>
            <Link href="/cse/compensi" style={{ ...btnVuoto, marginTop: 6, marginLeft: 6, padding: "4px 12px", fontSize: 13, textDecoration: "none", display: "inline-block" }}>
              💶 Compensi clienti
            </Link>
            <Link href="/cse/compensi-genesivox" style={{ ...btnVuoto, marginTop: 6, marginLeft: 6, padding: "4px 12px", fontSize: 13, textDecoration: "none", display: "inline-block" }}>
              🧾 Compensi GENESIVOX
            </Link>
          </div>
        </div>

        {modificaMarchio && (
          <form onSubmit={salvaMarchio} style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid #e5e7eb", display: "grid", gap: 12 }}>
            <div style={{ fontSize: 14, color: "#4b5563" }}>
              Nome e logo li vedono i tuoi clienti: nel loro cantiere compare "Il tuo CSE/CSP" con il tuo marchio.
            </div>
            <input
              placeholder="Nome del tuo studio o il tuo nome"
              value={mNome}
              onChange={(e) => setMNome(e.target.value)}
              required
              maxLength={80}
              style={{ padding: "10px 12px", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 15 }}
            />
            <input
              placeholder="Telefono (facoltativo)"
              value={mTel}
              onChange={(e) => setMTel(e.target.value)}
              maxLength={30}
              style={{ padding: "10px 12px", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 15 }}
            />
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              {mLogo && <img src={mLogo} alt="Anteprima logo" width={56} height={56} style={{ borderRadius: 12, objectFit: "contain", border: "1px solid #e5e7eb" }} />}
              <label style={{ ...btnVuoto, display: "inline-block" }}>
                {caricaLogo ? "Carico..." : mLogo ? "Cambia logo" : "Carica il tuo logo"}
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={caricaFileLogo} style={{ display: "none" }} />
              </label>
              {mLogo && (
                <button type="button" onClick={() => setMLogo("")} style={btnVuoto}>
                  Togli logo
                </button>
              )}
              <span style={{ fontSize: 12, color: "#6b7280" }}>PNG, JPG o WEBP, massimo 1 MB. Meglio quadrato.</span>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="submit" style={btnPieno} disabled={caricaLogo}>
                Salva
              </button>
              <button type="button" onClick={() => setModificaMarchio(false)} style={btnVuoto}>
                Annulla
              </button>
            </div>
          </form>
        )}
      </div>
      <p style={{ fontSize: 18, color: "#6b7280", margin: "16px 0 0" }}>Cosa richiede la tua attenzione oggi.</p>

      <div style={{ ...card, marginTop: 24, borderColor: "#c7d7f5", background: "#f7fafe" }}>
        <div style={{ fontSize: 20, fontWeight: 700, color: BLU }}>Invita i tuoi clienti</div>
        <p style={{ fontSize: 14, color: "#4b5563", margin: "4px 0 14px" }}>
          Inserisci l'email del cliente (committente o impresa). Poi mandagli l'invito con WhatsApp o email: quando si registra e ti collega ai suoi cantieri, lo vedi qui sotto.
        </p>
        <form onSubmit={invitaCliente} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input
            type="email"
            placeholder="Email del cliente"
            value={invEmail}
            onChange={(e) => setInvEmail(e.target.value)}
            required
            style={{ flex: "2 1 220px", padding: "10px 12px", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 15 }}
          />
          <input
            placeholder="Nome (facoltativo)"
            value={invNome}
            onChange={(e) => setInvNome(e.target.value)}
            style={{ flex: "1 1 160px", padding: "10px 12px", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 15 }}
          />
          <button type="submit" style={btnPieno}>
            Salva invito
          </button>
        </form>

        {ultimoInvito && inviti.find((x) => x.id === ultimoInvito.id && x.stato !== "invitato") && (
          <div style={{ marginTop: 14, padding: 14, background: "#fff", border: "1px solid #f3d38a", borderRadius: 12 }}>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>{ultimoInvito.nome || ultimoInvito.email} ha già un account</div>
            <div style={{ fontSize: 14, color: "#4b5563", marginBottom: 10 }}>{MESSAGGIO_GIA_REGISTRATO}</div>
            <button type="button" onClick={vaiAChiediAccesso} style={btnPieno}>
              Chiedi accesso a un cantiere
            </button>
          </div>
        )}

        {ultimoInvito && !inviti.find((x) => x.id === ultimoInvito.id && x.stato !== "invitato") && (
          <div style={{ marginTop: 14, padding: 14, background: "#fff", border: "1px solid #e5e7eb", borderRadius: 12 }}>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>Invito salvato. Ora mandalo a {ultimoInvito.nome || ultimoInvito.email}:</div>
            <div style={{ fontSize: 13, color: "#4b5563", marginBottom: 10 }}>{testoInvito(ultimoInvito.nome)}</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(testoInvito(ultimoInvito.nome))}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{ ...btnPieno, textDecoration: "none", background: "#16a34a" }}
              >
                Invia con WhatsApp
              </a>
              <a
                href={`mailto:${encodeURIComponent(ultimoInvito.email)}?subject=${encodeURIComponent("Invito a GENESIVOX")}&body=${encodeURIComponent(testoInvito(ultimoInvito.nome))}`}
                style={{ ...btnPieno, textDecoration: "none" }}
              >
                Invia con email
              </a>
              <button
                type="button"
                onClick={() => inviaEmailInvito(ultimoInvito.id, ultimoInvito.email)}
                style={btnVuoto}
                disabled={esitoEmail[ultimoInvito.id] === "invio"}
              >
                {esitoEmail[ultimoInvito.id] === "invio" ? "Invio..." : "Invia email da GENESIVOX"}
              </button>
              <button type="button" onClick={() => copiaTesto(testoInvito(ultimoInvito.nome))} style={btnVuoto}>
                {copiato ? "Copiato" : "Copia testo"}
              </button>
            </div>
            {esitoEmail[ultimoInvito.id] && esitoEmail[ultimoInvito.id] !== "invio" && (
              <div style={{ marginTop: 8, fontSize: 13, fontWeight: 600, color: (esitoEmail[ultimoInvito.id] as any).ok ? "#16a34a" : "#c0392b" }}>
                {(esitoEmail[ultimoInvito.id] as any).testo}
              </div>
            )}
          </div>
        )}

        {inviti.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <div style={{ fontSize: 14, color: "#4b5563", marginBottom: 8 }}>
              {inviti.length} {inviti.length === 1 ? "invito" : "inviti"} · {inviti.filter((i) => i.stato !== "invitato").length} registrati ·{" "}
              {inviti.filter((i) => i.stato === "con_cantieri" || i.stato === "collegato").length} già al lavoro · {inviti.filter((i) => i.stato === "collegato").length} collegati a te
            </div>
            {inviti.some((i) => i.stato === "collegato") && (
              <div style={{ marginBottom: 10 }}>
                <button onClick={() => vai("collegamenti")} style={{ ...btnVuoto, fontSize: 13, padding: "6px 12px" }}>
                  {inviti.filter((i) => i.stato === "collegato").length} già collegati: gestisci i collegamenti →
                </button>
              </div>
            )}
            <div style={{ display: "grid", gap: 8 }}>
              {inviti.filter((i) => i.stato !== "collegato").map((i) => (
                <div
                  key={i.id}
                  style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", background: "#fff", border: "1px solid #e5e7eb", borderRadius: 12, padding: "10px 14px" }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{i.nome || i.email}</div>
                    <div style={{ fontSize: 13, color: "#6b7280" }}>
                      {i.nome ? `${i.email} · ` : ""}
                      {formatoData(i.creato_il.slice(0, 10))}
                      {i.cse_email ? ` · invitato da ${i.cse_email}` : ""}
                    </div>
                    {i.stato === "collegato" && (
                      <div style={{ fontSize: 12, color: "#166534", marginTop: 4 }}>
                        {i.cantieri_collegati} {i.cantieri_collegati === 1 ? "cantiere collegato" : "cantieri collegati"}: li trovi nel tuo pannello, qui sotto.
                      </div>
                    )}
                    {(i.stato === "registrato" || i.stato === "con_cantieri") && (
                      <div style={{ fontSize: 12, color: "#8a5a00", marginTop: 4 }}>
                        Ha già un account: per seguire il suo cantiere chiedi il codice e{" "}
                        <a href="#chiedi-accesso" onClick={(e) => { e.preventDefault(); vaiAChiediAccesso(); }} style={{ color: "#1a73e8" }}>
                          fai richiesta di accesso
                        </a>
                        .
                      </div>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: STATO_INVITO[i.stato].colore, background: STATO_INVITO[i.stato].sfondo, padding: "4px 10px", borderRadius: 999 }}>
                      {STATO_INVITO[i.stato].testo}
                    </span>
                    {i.stato === "invitato" && (
                      <button
                        onClick={() => inviaEmailInvito(i.id, i.email)}
                        style={{ ...btnVuoto, padding: "4px 10px", fontSize: 13 }}
                        disabled={esitoEmail[i.id] === "invio"}
                      >
                        {esitoEmail[i.id] === "invio" ? "Invio..." : i.ultimo_invio ? "Reinvia email" : "Invia email"}
                      </button>
                    )}
                    {esitoEmail[i.id] && esitoEmail[i.id] !== "invio" && (
                      <span style={{ fontSize: 12, color: (esitoEmail[i.id] as any).ok ? "#16a34a" : "#c0392b" }}>{(esitoEmail[i.id] as any).testo}</span>
                    )}
                    <button onClick={() => eliminaInvito(i.id)} style={{ ...btnVuoto, padding: "4px 10px", fontSize: 13 }} aria-label="Togli invito">
                      Togli
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {errore && <div style={{ ...card, marginTop: 16, color: "#c0392b", background: "#fdecea", borderColor: "#f5c6c0" }}>{errore}</div>}
      {messaggio && <div style={{ ...card, marginTop: 16, color: "#166534", background: "#e6f6ec", borderColor: "#b7e4c7" }}>{messaggio}</div>}

      {(daRispondere.length > 0 || inAttesa.length > 0 || rifiutate.length > 0 || accettate.length > 0) && (
        <>
          <h2 style={{ fontSize: 22, margin: "32px 0 12px", color: "#111827" }}>Inviti e richieste</h2>
          <div style={{ display: "grid", gap: 12 }}>
            {[...accettate, ...daRispondere, ...inAttesa, ...rifiutate].map((c) => (
              <div key={c.id} style={{ ...card, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", borderLeft: `6px solid ${c.stato === "rifiutato" ? COLORI.rosso : c.stato === "approvato" ? "#16a34a" : c.puo_rispondere ? COLORI.giallo : "#9ca3af"}` }}>
                <div>
                  <div style={{ fontSize: 17, fontWeight: 700, color: BLU }}>{c.cantiere_nome}</div>
                  {c.cantiere_indirizzo && <div style={{ fontSize: 14, color: "#6b7280" }}>{c.cantiere_indirizzo}</div>}
                  <div style={{ fontSize: 14, color: "#4b5563", marginTop: 4 }}>
                    {c.stato === "approvato" ? (
                      <span style={{ color: "#166534", fontWeight: 600 }}>
                        {c.origine === "richiesta_cse"
                          ? "La tua richiesta di accesso è stata approvata: ora segui questo cantiere."
                          : `${c.cse_impresa || c.cse_email} ha accettato il tuo invito: ora è collegato a questo cantiere.`}
                      </span>
                    ) : c.stato === "rifiutato" ? (
                      <span style={{ color: COLORI.rosso, fontWeight: 600 }}>
                        {c.cse_id === uid
                          ? "La tua richiesta di accesso non è stata approvata. Se è un errore, senti il committente o l'impresa e rifai la richiesta con il codice del cantiere."
                          : `${c.cse_impresa || c.cse_email} ha rifiutato il tuo invito.`}
                      </span>
                    ) : (
                      <>
                        {descrizione(c)}
                        {!c.puo_rispondere && " · in attesa dell'altra parte"}
                      </>
                    )}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {c.stato === "approvato" ? (
                    <button onClick={() => segnaRifiutoVisto(c.id)} style={btnVuoto}>
                      OK, ho capito
                    </button>
                  ) : c.stato === "rifiutato" ? (
                    <button onClick={() => segnaRifiutoVisto(c.id)} style={btnVuoto}>
                      OK, ho capito
                    </button>
                  ) : c.puo_rispondere ? (
                    <>
                      <button onClick={() => rispondi(c.id, true)} style={btnPieno}>
                        {c.cse_id === uid ? "Accetta" : "Approva"}
                      </button>
                      <button onClick={() => rispondi(c.id, false)} style={btnVuoto}>
                        Rifiuta
                      </button>
                    </>
                  ) : (
                    c.puo_chiudere && (
                      <button onClick={() => chiudi(c)} style={btnRosso}>
                        Ritira
                      </button>
                    )
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {posDaEsaminare.length > 0 && (
        <>
          <h2 style={{ fontSize: 22, margin: "32px 0 12px", color: "#111827" }}>POS da esaminare ({posDaEsaminare.length})</h2>
          <div style={{ display: "grid", gap: 12 }}>
            {posDaEsaminare.map((p) => (
              <div key={p.documento_id} style={{ ...card, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", borderLeft: `6px solid ${COLORI.giallo}` }}>
                <div>
                  <div style={{ fontSize: 17, fontWeight: 700, color: BLU }}>{p.impresa_nome}</div>
                  <div style={{ fontSize: 14, color: "#6b7280" }}>Cantiere: {p.cantiere_nome}</div>
                  <div style={{ fontSize: 14, color: "#4b5563", marginTop: 4 }}>
                    {p.rinvio ? "Ha risposto alla tua nota o caricato una nuova versione" : "Nuovo POS caricato"} · {formatoData(String(p.caricato_il).slice(0, 10))}
                  </div>
                </div>
                <Link href={`/cantieri/${p.cantiere_id}/pos?doc=${p.documento_id}`} style={{ ...btnPieno, textDecoration: "none" }}>
                  Esamina il POS
                </Link>
              </div>
            ))}
          </div>
        </>
      )}

      {prescrDaVerificare.length > 0 && (
        <>
          <h2 style={{ fontSize: 22, margin: "32px 0 12px", color: "#111827" }}>Prescrizioni da verificare ({prescrDaVerificare.length})</h2>
          <div style={{ display: "grid", gap: 12 }}>
            {prescrDaVerificare.map((p) => (
              <div key={p.id} style={{ ...card, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", borderLeft: `6px solid ${COLORI.giallo}` }}>
                <div>
                  <div style={{ fontSize: 17, fontWeight: 700, color: BLU }}>{p.titolo}</div>
                  <div style={{ fontSize: 14, color: "#6b7280" }}>
                    {p.impresa_nome} · Cantiere: {p.cantiere_nome}
                  </div>
                  {p.risolta_nota && <div style={{ fontSize: 14, color: "#4b5563", marginTop: 4 }}>L&apos;impresa scrive: &ldquo;{p.risolta_nota}&rdquo;</div>}
                </div>
                <Link href={`/cantieri/${p.cantiere_id}/attivita`} style={{ ...btnPieno, textDecoration: "none" }}>
                  Verifica
                </Link>
              </div>
            ))}
          </div>
        </>
      )}

      {cantieri.length === 0 && !errore && (
        <div style={{ ...card, marginTop: 24 }}>
          <div style={{ fontSize: 18, fontWeight: 600 }}>Non hai ancora cantieri collegati</div>
          <p style={{ color: "#6b7280", marginBottom: 0 }}>Accetta un invito qui sopra oppure chiedi accesso con il codice del cantiere (in fondo alla pagina).</p>
        </div>
      )}

      {cantieri.length > 0 && (
        <>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 24 }}>
            <Tessera titolo="Cantieri collegati" valore={cantieri.length} nota="Gestisci i collegamenti" onClick={() => vai("collegamenti")} />
            <Tessera titolo="Clienti" valore={clienti.length} nota="Cantieri divisi per cliente" onClick={() => vai("clienti")} />
            <Tessera
              titolo="Da sistemare"
              valore={totRossi}
              nota={totRossi === 0 ? "Nessun cantiere in rosso" : "documenti o attività scaduti"}
              colore={totRossi > 0 ? COLORI.rosso : COLORI.verde}
              onClick={() => vai("rossi")}
            />
            <Tessera
              titolo="Da controllare"
              valore={totGialli}
              nota={totGialli === 0 ? "Tutto sotto controllo" : "scadenze vicine o attività aperte"}
              colore={totGialli > 0 ? COLORI.giallo : COLORI.verde}
              onClick={() => vai("gialli")}
            />
          </div>

          <h2 style={titoloSezione}>Oggi</h2>
          {urgenze.length === 0 ? (
            <div style={{ ...card, color: COLORI.verde, fontWeight: 600 }}>Nessuna scadenza urgente: tutto in ordine.</div>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {urgenze.map((u, i) => (
                <div
                  key={i}
                  style={{
                    ...card,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                    flexWrap: "wrap",
                    borderLeft: `6px solid ${u.giorni < 0 ? COLORI.rosso : COLORI.giallo}`,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 16 }}>
                      <strong>{u.titolo}</strong>
                      <span style={{ color: "#6b7280" }}>
                        {" "}
                        · {u.tipo === "documento" ? "documento" : "attività"}
                        {u.dettaglio ? ` (${u.dettaglio})` : ""}
                      </span>
                    </div>
                    <div style={{ fontSize: 14, color: "#4b5563", marginTop: 4 }}>
                      {u.cantiere_nome} ·{" "}
                      <span style={{ color: u.giorni < 0 ? COLORI.rosso : "#8a5a00", fontWeight: 600 }}>{testoScadenza(u.giorni)}</span>{" "}
                      ({formatoData(u.scadenza)})
                    </div>
                  </div>
                  <Link href={u.tipo === "attivita" ? `/cantieri/${u.cantiere_id}/attivita` : String(u.titolo).trim().toLowerCase() === "pos" ? `/cantieri/${u.cantiere_id}/pos?${u.documento_id ? "doc=" + u.documento_id : "impresa=" + encodeURIComponent(u.dettaglio || "")}` : `/cantieri/${u.cantiere_id}`} style={linkBtn}>
                    Apri
                  </Link>
                </div>
              ))}
              {urgenze.length >= 60 && <p style={{ fontSize: 12, color: "#888" }}>Mostrate le 60 scadenze più vicine.</p>}
            </div>
          )}

          <p style={{ fontSize: 13, color: "#6b7280", marginTop: 24 }}>
            Rosso = documenti o attività scaduti · Giallo = scadenze entro 30 giorni o attività aperte · Verde = niente da segnalare.
          </p>
        </>
      )}

      <form id="chiedi-accesso" onSubmit={chiediAccesso} style={{ ...card, marginTop: 32 }}>
        <h2 style={{ fontSize: 22, margin: "0 0 6px", color: "#111827" }}>Chiedi accesso a un cantiere</h2>
        <p style={{ fontSize: 14, color: "#6b7280", marginTop: 0 }}>
          Inserisci il codice cantiere che ti ha dato il committente o l'impresa. Poi dovrà approvare la tua richiesta.
        </p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input
            placeholder="Codice cantiere"
            value={codice}
            onChange={(e) => setCodice(e.target.value)}
            required
            style={{ flex: "1 1 240px", padding: "10px 12px", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 15 }}
          />
          <button type="submit" style={btnPieno}>
            Invia richiesta
          </button>
        </div>
      </form>
    </div>
  );
}
