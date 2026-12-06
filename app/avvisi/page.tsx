"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";

type Azione = { testo: string; stile: "pieno" | "vuoto" | "rosso"; fn: () => Promise<void> };
type Voce = {
  key: string;
  gruppo: string;
  colore: string;
  titolo: string;
  dettaglio?: string;
  messaggio?: string;
  messaggioColore?: string;
  nota?: string | null;
  href?: string;
  labelHref?: string;
  urgente: boolean;
  azioni: Azione[];
};

const card: React.CSSProperties = { background: "#fff", border: "1px solid #e5e7eb", borderRadius: 16, padding: 18 };
const btn: Record<string, React.CSSProperties> = {
  pieno: { padding: "8px 16px", background: "#1a73e8", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 14 },
  vuoto: { padding: "8px 16px", background: "#fff", color: "#374151", border: "1px solid #d1d5db", borderRadius: 8, cursor: "pointer", fontSize: 14 },
  rosso: { padding: "8px 16px", background: "#fff", color: "#c0392b", border: "1px solid #c0392b", borderRadius: 8, cursor: "pointer", fontSize: 14 },
};

export default function AvvisiPage() {
  const [voci, setVoci] = useState<Voce[]>([]);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState<string | null>(null);

  async function esegui(fn: () => PromiseLike<any>) {
    setErrore(null);
    const r: any = await fn();
    if (r?.error) {
      setErrore(r.error.message || "Operazione non riuscita");
      return;
    }
    window.dispatchEvent(new Event("avvisi-aggiornati"));
    carica();
  }

  async function carica() {
    const { data: u } = await supabase.auth.getUser();
    const uid = u?.user?.id;
    const [col, posCse, posImp, prCse, prImp, sosp, docScad, ritardi, daFatt, idon] = await Promise.all([
      supabase.rpc("elenco_collegamenti_cse", { p_cantiere: null }),
      supabase.rpc("pos_da_esaminare_cse"),
      supabase.rpc("pos_esiti_impresa"),
      supabase.rpc("prescrizioni_da_verificare_cse"),
      supabase.rpc("prescrizioni_da_vedere_impresa"),
      supabase.rpc("elenco_sospensioni", { p_cantiere: null }),
      supabase.rpc("documenti_cse_scaduti"),
      supabase.rpc("compensi_in_ritardo"),
      supabase.rpc("genesivox_da_fatturare"),
      supabase.rpc("idoneita_da_fare"),
    ]);
    const lista: Voce[] = [];

    ((col.data as any[]) || []).forEach((c) => {
      if (c.puo_rispondere) {
        const mioInvito = c.cse_id === uid;
        lista.push({
          key: "col-" + c.id,
          gruppo: "Collegamento CSE/CSP",
          colore: "#d68a00",
          titolo: c.cantiere_nome,
          dettaglio: mioInvito ? "Sei stato invitato a seguire questo cantiere come CSE/CSP." : `${c.cse_impresa || c.cse_email} chiede di seguire questo cantiere come CSE/CSP.`,
          urgente: true,
          href: `/cantieri/${c.cantiere_id}`,
          labelHref: "Apri il cantiere",
          azioni: [
            { testo: mioInvito ? "Accetta" : "Approva", stile: "pieno", fn: () => esegui(() => supabase.rpc("rispondi_collegamento_cse", { p_id: c.id, p_accetta: true })) },
            { testo: "Rifiuta", stile: "vuoto", fn: () => esegui(() => supabase.rpc("rispondi_collegamento_cse", { p_id: c.id, p_accetta: false })) },
          ],
        });
      } else if (c.esito_da_vedere) {
        const ok = c.stato === "approvato";
        lista.push({
          key: "esito-" + c.id,
          gruppo: "Collegamento CSE/CSP",
          colore: ok ? "#16a34a" : "#c0392b",
          titolo: c.cantiere_nome,
          messaggio: ok
            ? c.origine === "richiesta_cse"
              ? "La tua richiesta di accesso è stata approvata."
              : `${c.cse_impresa || c.cse_email} ha accettato il tuo invito.`
            : c.origine === "richiesta_cse"
            ? "La tua richiesta di accesso non è stata approvata."
            : `${c.cse_impresa || c.cse_email} ha rifiutato il tuo invito.`,
          messaggioColore: ok ? "#166534" : "#c0392b",
          urgente: false,
          href: ok ? `/cantieri/${c.cantiere_id}` : undefined,
          labelHref: "Apri il cantiere",
          azioni: [{ testo: "OK, ho capito", stile: "vuoto", fn: () => esegui(() => supabase.rpc("segna_esito_visto", { p_id: c.id })) }],
        });
      }
    });

    ((posCse.data as any[]) || []).forEach((p) =>
      lista.push({
        key: "poscse-" + p.documento_id,
        gruppo: "POS da esaminare",
        colore: "#d68a00",
        titolo: `POS di ${p.impresa_nome}`,
        dettaglio: `Cantiere: ${p.cantiere_nome}`,
        messaggio: p.rinvio ? "Ha risposto alla tua nota o caricato una nuova versione." : "Nuovo POS caricato.",
        urgente: true,
        href: `/cantieri/${p.cantiere_id}/pos?doc=${p.documento_id}`,
        labelHref: "Esamina il POS",
        azioni: [],
      })
    );

    ((posImp.data as any[]) || []).forEach((p) => {
      const ok = p.stato === "approvato" || p.stato === "approvato_osservazioni";
      lista.push({
        key: "posimp-" + p.documento_id,
        gruppo: "Esito del tuo POS",
        colore: ok ? "#16a34a" : p.stato === "da_correggere" ? "#c0392b" : "#d68a00",
        titolo: `POS · ${p.cantiere_nome}`,
        messaggio:
          p.stato === "approvato"
            ? "Il CSE/CSP ha approvato il tuo POS."
            : p.stato === "approvato_osservazioni"
            ? "Il CSE/CSP ha approvato il tuo POS con osservazioni."
            : p.stato === "da_correggere"
            ? "Il CSE/CSP ha rimandato il tuo POS da correggere."
            : "Il CSE/CSP ha scritto una nota sul tuo POS.",
        messaggioColore: ok ? "#166534" : p.stato === "da_correggere" ? "#c0392b" : "#8a5a00",
        nota: p.nota,
        urgente: p.stato === "da_correggere",
        href: `/cantieri/${p.cantiere_id}/pos`,
        labelHref: p.stato === "da_correggere" ? "Rispondi o carica la nuova versione" : "Apri il POS",
        azioni: [{ testo: "OK, ho letto", stile: "vuoto", fn: () => esegui(() => supabase.rpc("segna_pos_visto", { p_documento: p.documento_id })) }],
      });
    });

    ((prCse.data as any[]) || []).forEach((p) =>
      lista.push({
        key: "prcse-" + p.id,
        gruppo: "Prescrizione da verificare",
        colore: "#d68a00",
        titolo: p.titolo,
        dettaglio: `${p.impresa_nome} · Cantiere: ${p.cantiere_nome}`,
        messaggio: "L'impresa l'ha segnalata come risolta.",
        nota: p.risolta_nota,
        urgente: true,
        href: `/cantieri/${p.cantiere_id}/attivita`,
        labelHref: "Verifica",
        azioni: [],
      })
    );

    ((prImp.data as any[]) || []).forEach((p) => {
      const chiusa = p.stato === "chiusa";
      lista.push({
        key: "primp-" + p.id,
        gruppo: "Prescrizione del CSE/CSP",
        colore: chiusa ? "#16a34a" : "#c0392b",
        titolo: p.titolo,
        dettaglio: `Cantiere: ${p.cantiere_nome}${p.scadenza && !chiusa ? ` · da risolvere entro il ${new Date(p.scadenza).toLocaleDateString("it-IT")}` : ""}`,
        messaggio: chiusa ? "Il CSE/CSP ha chiuso la prescrizione." : "Da risolvere.",
        messaggioColore: chiusa ? "#166534" : "#c0392b",
        nota: p.nota,
        urgente: !chiusa,
        href: `/cantieri/${p.cantiere_id}/attivita`,
        labelHref: chiusa ? "Apri" : "Risolvi",
        azioni: [{ testo: "OK, ho letto", stile: "vuoto", fn: () => esegui(() => supabase.rpc("segna_prescrizione_vista", { p_id: p.id })) }],
      });
    });

    ((sosp.data as any[]) || []).forEach((x) => {
      if (!x.da_vedere) return;
      const ripresa = !x.attiva;
      const dove = x.impresa_nome ? `Impresa: ${x.impresa_nome}` : "Tutto il cantiere";
      lista.push({
        key: "sosp-" + x.id + (ripresa ? "-r" : ""),
        gruppo: ripresa ? "Ripresa dei lavori" : "LAVORI SOSPESI",
        colore: ripresa ? "#16a34a" : "#c0392b",
        titolo: x.cantiere_nome,
        dettaglio: `${dove}${x.lavorazione ? ` · Lavorazione: ${x.lavorazione}` : ""}`,
        messaggio: ripresa ? "Il CSE/CSP ha autorizzato la ripresa dei lavori." : "Il CSE/CSP ha sospeso i lavori.",
        messaggioColore: ripresa ? "#166534" : "#c0392b",
        nota: ripresa ? x.ripresa_motivo : x.motivo,
        urgente: !ripresa,
        href: `/cantieri/${x.cantiere_id}/sospensioni`,
        labelHref: "Apri",
        azioni: [{ testo: "Presa visione", stile: ripresa ? "vuoto" : "rosso", fn: () => esegui(() => supabase.rpc("presa_visione_sospensione", { p_id: x.id })) }],
      });
    });

    ((docScad.data as any[]) || []).forEach((x) =>
      lista.push({
        key: "doccse-" + x.documento_id,
        gruppo: "Documento da aggiornare",
        colore: "#c0392b",
        titolo: x.etichetta,
        dettaglio: `Cantiere: ${x.cantiere_nome}`,
        messaggio: `Revisione scaduta il ${new Date(x.prossima_revisione).toLocaleDateString("it-IT")}.`,
        messaggioColore: "#c0392b",
        urgente: true,
        href: `/cantieri/${x.cantiere_id}/adempimenti`,
        labelHref: "Aggiorna",
        azioni: [],
      })
    );

    ((ritardi.data as any[]) || []).forEach((x) =>
      lista.push({
        key: "ritardo-" + x.id,
        gruppo: "Pagamento in ritardo",
        colore: "#c0392b",
        titolo: x.cliente,
        dettaglio: `${x.cantiere_nome ? x.cantiere_nome + " · " : ""}${x.numero_fattura ? "Fattura " + x.numero_fattura + " · " : ""}${Number(x.importo).toLocaleString("it-IT", { style: "currency", currency: "EUR" })}`,
        messaggio: `Scaduto il ${new Date(x.scadenza_pagamento).toLocaleDateString("it-IT")}.`,
        messaggioColore: "#c0392b",
        urgente: false,
        href: "/cse/compensi",
        labelHref: "Apri i compensi",
        azioni: [],
      })
    );

    ((daFatt.data as any[]) || []).forEach((x) =>
      lista.push({
        key: "gvx-" + x.anno + "-" + x.trimestre,
        gruppo: "Da fatturare a GENESIVOX",
        colore: "#d68a00",
        titolo: `Trimestre ${x.trimestre} del ${x.anno}`,
        dettaglio: `Quota maturata: ${Number(x.importo).toLocaleString("it-IT", { style: "currency", currency: "EUR" })}`,
        messaggio: "Il trimestre è finito: emetti la fattura a GENESIVOX e registrala.",
        urgente: false,
        href: "/cse/compensi-genesivox",
        labelHref: "Apri i compensi GENESIVOX",
        azioni: [],
      })
    );

    ((idon.data as any[]) || []).forEach((x, i) => {
      const daVerificare = x.motivo === "da_verificare";
      lista.push({
        key: "idon-" + i + "-" + x.cantiere_id + x.tipo_nome + x.impresa_nome,
        gruppo: daVerificare ? "Documento da verificare" : "Documento dell'impresa da sistemare",
        colore: daVerificare ? "#d68a00" : "#c0392b",
        titolo: x.tipo_nome,
        dettaglio: `${x.impresa_nome} · Cantiere: ${x.cantiere_nome}`,
        messaggio: daVerificare ? "Caricato: controllalo e approvalo o rimandalo." : x.motivo === "scaduto" ? "Il documento è scaduto: caricane uno nuovo." : "Rimandato da correggere: caricane uno nuovo.",
        messaggioColore: daVerificare ? "#8a5a00" : "#c0392b",
        nota: daVerificare ? null : x.nota,
        urgente: !daVerificare,
        href: `/cantieri/${x.cantiere_id}/idoneita?impresa=${encodeURIComponent(x.impresa_nome)}&tipo=${encodeURIComponent(x.tipo_nome)}`,
        labelHref: daVerificare ? "Verifica" : "Sistema",
        azioni: [],
      });
    });

    lista.sort((a, b) => Number(b.urgente) - Number(a.urgente));
    setVoci(lista);
    setCaricamento(false);
  }

  useEffect(() => {
    carica();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") carica();
    }, 60000);
    return () => clearInterval(t);
  }, []);

  if (caricamento) return <p style={{ padding: 24 }}>Caricamento...</p>;

  return (
    <div style={{ padding: "32px 24px", fontFamily: "sans-serif", maxWidth: 860, margin: "0 auto" }}>
      <h1 style={{ margin: "0 0 4px", fontSize: 30 }}>Da fare</h1>
      <p style={{ color: "#6b7280", marginTop: 0 }}>
        {voci.length === 0 ? "Non c'è niente che richieda la tua attenzione." : `${voci.length} ${voci.length === 1 ? "cosa richiede" : "cose richiedono"} la tua attenzione.`}
      </p>

      {errore && <div style={{ ...card, marginBottom: 12, color: "#c0392b", background: "#fdecea", borderColor: "#f5c6c0" }}>{errore}</div>}

      {voci.length === 0 && <div style={{ ...card, color: "#16a34a", fontWeight: 600 }}>Tutto fatto: nessun avviso da gestire.</div>}

      <div style={{ display: "grid", gap: 12 }}>
        {voci.map((v) => (
          <div key={v.key} style={{ ...card, borderLeft: `6px solid ${v.colore}`, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <div style={{ flex: "1 1 320px" }}>
              <div style={{ fontSize: 12, color: "#6b7280", textTransform: "uppercase", letterSpacing: 0.4 }}>{v.gruppo}</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: "#1e3a5f" }}>{v.titolo}</div>
              {v.dettaglio && <div style={{ fontSize: 14, color: "#4b5563", marginTop: 2 }}>{v.dettaglio}</div>}
              {v.messaggio && <div style={{ fontSize: 14, fontWeight: 600, color: v.messaggioColore || "#8a5a00", marginTop: 4 }}>{v.messaggio}</div>}
              {v.nota && <div style={{ fontSize: 14, color: "#374151", marginTop: 4 }}>&ldquo;{v.nota}&rdquo;</div>}
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {v.href && (
                <Link href={v.href} style={{ ...btn.pieno, textDecoration: "none" }}>
                  {v.labelHref || "Apri"}
                </Link>
              )}
              {v.azioni.map((a) => (
                <button key={a.testo} onClick={a.fn} style={btn[a.stile]}>
                  {a.testo}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
