"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

export default function AccountPage() {
  const [email, setEmail] = useState("");
  const [nome, setNome] = useState("");
  const [cognome, setCognome] = useState("");
  const [impresa, setImpresa] = useState("");
  const [nomeUtente, setNomeUtente] = useState("");
  const [attivitaBase, setAttivitaBase] = useState("");
  const [caricamento, setCaricamento] = useState(true);
  const [spazio, setSpazio] = useState<{ usato_gb: number; limite_gb: number | null; piano: string | null } | null>(null);

  const [nuovaParola, setNuovaParola] = useState("");
  const [confermaNuovaParola, setConfermaNuovaParola] = useState("");

  const [messaggioProfilo, setMessaggioProfilo] = useState<string | null>(null);
  const [erroreProfilo, setErroreProfilo] = useState<string | null>(null);
  const [messaggioParola, setMessaggioParola] = useState<string | null>(null);
  const [erroreParola, setErroreParola] = useState<string | null>(null);

  async function carica() {
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) {
      setCaricamento(false);
      return;
    }
    setEmail(userData.user.email ?? "");

    const { data: profilo } = await supabase
      .from("profili")
      .select("nome, cognome, impresa, nome_utente, attivita_base")
      .eq("id", userData.user.id)
      .maybeSingle();

    setNome(profilo?.nome ?? "");
    setCognome(profilo?.cognome ?? "");
    setImpresa(profilo?.impresa ?? "");
    setNomeUtente(profilo?.nome_utente ?? "");
    setAttivitaBase(profilo?.attivita_base ?? "");
    const { data: sp } = await supabase.rpc("mio_spazio");
    if (Array.isArray(sp) && sp[0]) setSpazio(sp[0]);
    setCaricamento(false);
  }

  useEffect(() => {
    carica();
  }, []);

  async function salvaProfilo(e: React.FormEvent) {
    e.preventDefault();
    setErroreProfilo(null);
    setMessaggioProfilo(null);

    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) return;

    const { error } = await supabase
      .from("profili")
      .update({
        nome,
        cognome,
        impresa,
        nome_utente: nomeUtente,
        attivita_base: attivitaBase,
      })
      .eq("id", userData.user.id);

    if (error) {
      setErroreProfilo(error.message);
      return;
    }
    setMessaggioProfilo("Dati salvati.");
  }

  async function cambiaPassword(e: React.FormEvent) {
    e.preventDefault();
    setErroreParola(null);
    setMessaggioParola(null);

    if (nuovaParola.length < 6) {
      setErroreParola("La password deve avere almeno 6 caratteri.");
      return;
    }
    if (nuovaParola !== confermaNuovaParola) {
      setErroreParola("Le due password non coincidono.");
      return;
    }

    const { error } = await supabase.auth.updateUser({ password: nuovaParola });

    if (error) {
      setErroreParola(error.message);
      return;
    }

    setMessaggioParola("Password aggiornata.");
    setNuovaParola("");
    setConfermaNuovaParola("");
  }

  if (caricamento) return <p style={{ padding: 24 }}>Caricamento...</p>;

  return (
    <div style={{ padding: 24, fontFamily: "sans-serif", maxWidth: 500 }}>
      <h1>Impostazioni account</h1>

      <div style={{ padding: 16, border: "1px solid #ddd", borderRadius: 8, marginBottom: 20 }}>
        <h3 style={{ marginTop: 0 }}>Dati account</h3>
        <p style={{ fontSize: 13, color: "#666" }}>Email: {email}</p>
        <form onSubmit={salvaProfilo}>
          <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
            <div style={{ flex: 1 }}>
              <label style={{ display: "block", fontSize: 13, marginBottom: 4 }}>Nome</label>
              <input value={nome} onChange={(e) => setNome(e.target.value)} style={{ width: "100%", padding: 8 }} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ display: "block", fontSize: 13, marginBottom: 4 }}>Cognome</label>
              <input value={cognome} onChange={(e) => setCognome(e.target.value)} style={{ width: "100%", padding: 8 }} />
            </div>
          </div>
          <p style={{ fontSize: 12, color: "#888", marginTop: -4, marginBottom: 12 }}>
            Servono per riconoscerti nel registro presenze del cantiere.
          </p>
          <div style={{ marginBottom: 8 }}>
            <label style={{ display: "block", fontSize: 13, marginBottom: 4 }}>Nome azienda</label>
            <input value={impresa} onChange={(e) => setImpresa(e.target.value)} style={{ width: "100%", padding: 8 }} />
          </div>
          <div style={{ marginBottom: 8 }}>
            <label style={{ display: "block", fontSize: 13, marginBottom: 4 }}>Nome utente</label>
            <input value={nomeUtente} onChange={(e) => setNomeUtente(e.target.value)} style={{ width: "100%", padding: 8 }} />
          </div>
          <div style={{ marginBottom: 8 }}>
            <label style={{ display: "block", fontSize: 13, marginBottom: 4 }}>Attività</label>
            <input value={attivitaBase} onChange={(e) => setAttivitaBase(e.target.value)} style={{ width: "100%", padding: 8 }} />
          </div>
          {erroreProfilo && <p style={{ color: "red" }}>{erroreProfilo}</p>}
          {messaggioProfilo && <p style={{ color: "green" }}>{messaggioProfilo}</p>}
          <button type="submit" style={{ padding: "8px 16px" }}>Salva</button>
        </form>
      </div>

      <div style={{ padding: 16, border: "1px solid #ddd", borderRadius: 8, marginBottom: 20 }}>
        <h3 style={{ marginTop: 0 }}>Cambia password</h3>
        <form onSubmit={cambiaPassword}>
          <div style={{ marginBottom: 8 }}>
            <label style={{ display: "block", fontSize: 13, marginBottom: 4 }}>Nuova password</label>
            <input
              type="password"
              value={nuovaParola}
              onChange={(e) => setNuovaParola(e.target.value)}
              style={{ width: "100%", padding: 8 }}
            />
          </div>
          <div style={{ marginBottom: 8 }}>
            <label style={{ display: "block", fontSize: 13, marginBottom: 4 }}>Conferma nuova password</label>
            <input
              type="password"
              value={confermaNuovaParola}
              onChange={(e) => setConfermaNuovaParola(e.target.value)}
              style={{ width: "100%", padding: 8 }}
            />
          </div>
          {erroreParola && <p style={{ color: "red" }}>{erroreParola}</p>}
          {messaggioParola && <p style={{ color: "green" }}>{messaggioParola}</p>}
          <button type="submit" style={{ padding: "8px 16px" }}>Aggiorna password</button>
        </form>
      </div>

      <div style={{ padding: 16, border: "1px solid #ddd", borderRadius: 8 }}>
        <h3 style={{ marginTop: 0 }}>Abbonamento</h3>
        <p style={{ fontSize: 13, color: "#666" }}>Per rinnovare o modificare il tuo piano, contattaci.</p>
        {spazio && spazio.limite_gb != null && (
          <div style={{ margin: "12px 0" }}>
            <div style={{ fontSize: 13, marginBottom: 4 }}>
              Spazio documenti{spazio.piano ? ` (piano ${spazio.piano})` : ""}: <b>{Number(spazio.usato_gb).toFixed(2)} GB</b> su {spazio.limite_gb} GB
            </div>
            <div style={{ height: 10, background: "#eee", borderRadius: 6, overflow: "hidden" }}>
              <div style={{ height: 10, width: `${Math.min(100, (Number(spazio.usato_gb) / spazio.limite_gb) * 100)}%`, background: Number(spazio.usato_gb) / spazio.limite_gb >= 0.8 ? "#d97706" : "#1a73e8" }} />
            </div>
            {Number(spazio.usato_gb) / spazio.limite_gb >= 1 ? (
              <p style={{ fontSize: 12, color: "#c0392b" }}>Hai raggiunto il limite: non puoi caricare nuovi file. I documenti già presenti restano disponibili. Scrivici per passare al piano superiore o aggiungere spazio (10 € al mese ogni 10 GB).</p>
            ) : Number(spazio.usato_gb) / spazio.limite_gb >= 0.8 ? (
              <p style={{ fontSize: 12, color: "#b45309" }}>Stai finendo lo spazio incluso. Scrivici per aggiungere spazio (10 € al mese ogni 10 GB) o passare al piano superiore.</p>
            ) : null}
          </div>
        )}
        <a
          href="mailto:info@genesivox.com?subject=Rinnovo abbonamento"
          style={{
            display: "inline-block",
            padding: "8px 16px",
            backgroundColor: "#1a73e8",
            color: "#fff",
            borderRadius: 6,
            textDecoration: "none",
          }}
        >
          Rinnova il mio abbonamento
        </a>
        <p style={{ fontSize: 13, color: "#666", marginBottom: 0 }}>
          Hai bisogno di aiuto? <a href="/supporto" style={{ color: "#1a73e8" }}>Vai all&apos;assistenza</a>
        </p>
      </div>
    </div>
  );
}
