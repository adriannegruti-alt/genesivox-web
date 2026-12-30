"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { comprimiImmagine, verificaAntivirus, validaFile, ACCEPT_INPUT_FILE } from "@/lib/caricamentoFile";
import { messaggioCaricamento } from "@/lib/erroriCaricamento";

type Documento = {
  id: string;
  nome_file: string | null;
  storage_path: string;
  creato_il: string;
  data_scadenza: string | null;
};

export default function DettaglioTipoDocumentoPage() {
  const params = useParams();
  const cantiereId = params.id as string;
  const tipoId = params.tipoId as string;

  const [tipo, setTipo] = useState<any>(null);
  const [documenti, setDocumenti] = useState<Documento[]>([]);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState<string | null>(null);
  const [uploadInCorso, setUploadInCorso] = useState(false);
  const [esitoAntivirus, setEsitoAntivirus] = useState<string | null>(null);
  const [dataScadenza, setDataScadenza] = useState("");

  const oggi = new Date().toISOString().slice(0, 10);
  const dataGiaScaduta = dataScadenza !== "" && dataScadenza < oggi;

  async function carica() {
    setErrore(null);
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) return;

    const { data: t } = await supabase.from("tipi_documento").select("id, nome, obbligatorio").eq("id", tipoId).single();
    setTipo(t);

    if (!t) {
      setCaricamento(false);
      return;
    }

    const { data: docs } = await supabase
      .from("documenti")
      .select("id, nome_file, storage_path, creato_il, data_scadenza")
      .eq("cantiere_id", cantiereId)
      .eq("profilo_id", userData.user.id)
      .eq("tipo_documento", t.nome)
      .order("creato_il", { ascending: false });

    setDocumenti(docs || []);
    setCaricamento(false);
  }

  useEffect(() => {
    if (cantiereId && tipoId) carica();
  }, [cantiereId, tipoId]);

  async function caricaFile(file: File) {
    if (!tipo) return;
    setUploadInCorso(true);
    setErrore(null);
    setEsitoAntivirus(null);

    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) return;

    const fileDaCaricare = await comprimiImmagine(file);

    const validazione = validaFile(fileDaCaricare);
    if (!validazione.valido) {
      setErrore(validazione.errore || "File non valido.");
      setUploadInCorso(false);
      return;
    }

    const controllo = await verificaAntivirus(fileDaCaricare);
    if (!controllo.verificato) {
      setErrore("Il controllo antivirus non è disponibile in questo momento. Riprova tra qualche minuto.");
      setUploadInCorso(false);
      return;
    }
    if (!controllo.pulito) {
      setErrore("Questo file è stato bloccato dal controllo antivirus: potrebbe contenere una minaccia.");
      setUploadInCorso(false);
      return;
    }
    setEsitoAntivirus("✅ Controllo antivirus: nessuna minaccia rilevata.");

    const percorso = `${cantiereId}/${userData.user.id}/${Date.now()}_${fileDaCaricare.name}`;

    const { error: uploadErr } = await supabase.storage.from("documenti-cantieri").upload(percorso, fileDaCaricare);
    if (uploadErr) {
      setErrore(messaggioCaricamento(uploadErr.message));
      setUploadInCorso(false);
      return;
    }

    const { data: nuovoDocumento, error: dbErr } = await supabase
      .from("documenti")
      .insert({
        cantiere_id: cantiereId,
        profilo_id: userData.user.id,
        tipo_documento: tipo.nome,
        storage_path: percorso,
        nome_file: fileDaCaricare.name,
        data_scadenza: dataScadenza || null,
      })
      .select("id")
      .single();

    if (dbErr) {
      setErrore(dbErr.message);
    } else if (nuovoDocumento) {
      // Avvisa il server che è stato caricato un documento, così può mandare
      // le notifiche ai ruoli giusti. Se fallisce, il caricamento resta valido.
      try {
        const { data: sessione } = await supabase.auth.getSession();
        const token = sessione.session?.access_token;
        if (token) {
          fetch("/api/notifiche/documento-caricato", {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify({ documentoId: nuovoDocumento.id }),
          }).catch(() => {});
        }
      } catch {
        // nessun problema: la notifica è un extra, non deve bloccare il caricamento
      }
    }

    setDataScadenza("");
    setUploadInCorso(false);
    carica();
  }

  async function apriFile(storagePath: string) {
    const { data, error } = await supabase.storage.from("documenti-cantieri").createSignedUrl(storagePath, 60);
    if (error || !data) {
      setErrore("Impossibile aprire il file.");
      return;
    }
    window.open(data.signedUrl, "_blank");
  }

  async function eliminaFile(documento: Documento) {
    if (!confirm(`Eliminare "${documento.nome_file}"? L'operazione non è reversibile.`)) return;

    await supabase.storage.from("documenti-cantieri").remove([documento.storage_path]);
    const { error } = await supabase.from("documenti").delete().eq("id", documento.id);

    if (error) {
      setErrore(error.message);
      return;
    }
    carica();
  }

  if (caricamento) return <p style={{ padding: 24 }}>Caricamento...</p>;
  if (!tipo) return <p style={{ padding: 24 }}>Documento non trovato.</p>;

  return (
    <div style={{ padding: 24, fontFamily: "sans-serif", maxWidth: 700 }}>
      <p>
        <Link href={`/cantieri/${cantiereId}/documenti`}>← Torna ai documenti</Link>
      </p>
      <h1>{tipo.nome}</h1>
      {tipo.nome.trim().toLowerCase() === "pos" && (
        <p style={{ background: "#eef4fd", border: "1px solid #d6e6fb", borderRadius: 10, padding: 12, fontSize: 14 }}>
          Il POS viene esaminato dal CSE/CSP.{" "}
          <Link href={`/cantieri/${cantiereId}/pos`} style={{ color: "#1a73e8", fontWeight: 600 }}>
            Vedi lo stato, le note e l&apos;esito →
          </Link>
        </p>
      )}

      <div style={{ marginBottom: 12 }}>
        <label style={{ display: "block", fontSize: 13, color: "#555", marginBottom: 4 }}>
          Data di scadenza del documento (lascia vuoto se non ne ha una)
        </label>
        <input
          type="date"
          value={dataScadenza}
          onChange={(e) => setDataScadenza(e.target.value)}
          style={{ padding: 8, borderRadius: 6, border: "1px solid #d0d5dd" }}
        />
        {dataGiaScaduta && (
          <p style={{ color: "#b45309", fontSize: 13, margin: "6px 0 0" }}>
            ⚠ Questa data è già passata: il documento risulterà scaduto e verrà avvisato chi di dovere.
          </p>
        )}
      </div>

      <label
        style={{
          display: "inline-block",
          padding: "10px 20px",
          backgroundColor: "#1a73e8",
          color: "#fff",
          borderRadius: 6,
          cursor: "pointer",
          marginBottom: 16,
        }}
      >
        {uploadInCorso ? "Caricamento..." : "+ Carica nuovo file"}
        <input
          type="file"
          accept={ACCEPT_INPUT_FILE}
          style={{ display: "none" }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) caricaFile(file);
          }}
        />
      </label>

      {errore && <p style={{ color: "red" }}>{errore}</p>}
      {esitoAntivirus && (
        <p style={{ color: esitoAntivirus.startsWith("✅") ? "#1e7e34" : "#b45309", fontSize: 13 }}>
          {esitoAntivirus}
        </p>
      )}

      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "1px solid #ccc" }}>
            <th style={{ padding: 8 }}>File</th>
            <th style={{ padding: 8 }}>Caricato il</th>
            <th style={{ padding: 8 }}>Scadenza</th>
            <th style={{ padding: 8 }}></th>
          </tr>
        </thead>
        <tbody>
          {documenti.map((d) => (
            <tr key={d.id} style={{ borderBottom: "1px solid #eee" }}>
              <td style={{ padding: 8 }}>{d.nome_file}</td>
              <td style={{ padding: 8 }}>{new Date(d.creato_il).toLocaleDateString("it-IT")}</td>
              <td style={{ padding: 8, color: d.data_scadenza && d.data_scadenza < oggi ? "#c0392b" : "inherit" }}>
                {d.data_scadenza ? new Date(d.data_scadenza).toLocaleDateString("it-IT") : "—"}
              </td>
              <td style={{ padding: 8, textAlign: "right" }}>
                <button onClick={() => apriFile(d.storage_path)} style={{ marginRight: 8, padding: "4px 10px" }}>
                  Apri
                </button>
                <button
                  onClick={() => eliminaFile(d)}
                  style={{ padding: "4px 10px", color: "#c0392b", border: "1px solid #c0392b", borderRadius: 4, background: "none" }}
                >
                  Elimina
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {documenti.length === 0 && <p>Nessun file caricato ancora.</p>}
    </div>
  );
}
