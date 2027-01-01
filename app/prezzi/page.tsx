import Link from "next/link";
import { EMAIL_SUPPORTO } from "@/lib/contatti";

const blu = "#1e3a5f";

const PIANI = [
  {
    nome: "START",
    prezzo: 49,
    per: "Per un'impresa o un professionista che gestisce pochi cantieri",
    cantieri: "fino a 8 cantieri",
    spazio: "3 GB di documenti",
  },
  {
    nome: "PRO",
    prezzo: 149,
    per: "Per imprese e studi con più cantieri aperti in contemporanea",
    cantieri: "fino a 30 cantieri",
    spazio: "25 GB di documenti",
    evidenza: true,
  },
  {
    nome: "ENTERPRISE",
    prezzo: 499,
    per: "Per grandi imprese e committenti con molti cantieri",
    cantieri: "cantieri illimitati",
    spazio: "100 GB di documenti",
  },
];

const FUNZIONI = [
  "QR-code per ogni cantiere: i lavoratori registrano ingresso e uscita dal telefono, senza installare app",
  "Documenti di imprese e lavoratori con semaforo: verde, giallo o rosso",
  "Avvisi prima delle scadenze e pagina \"Da fare\" con tutto quello che aspetta te",
  "Approvazione dei documenti, POS esaminati dal coordinatore, verbali e non conformità",
  "Tesserino di cantiere con foto e QR per ogni lavoratore",
  "Registro degli accessi ai dati dei lavoratori",
];

const FAQ = [
  ["Posso provarlo prima di pagare?", "Sì: 30 giorni di prova per tutti i piani. Durante la prova non si paga nulla."],
  ["Chi paga e chi no?", "Pagano committenti, imprese e professionisti che creano e gestiscono i cantieri. I lavoratori usano GENESIVOX gratis, e i coordinatori della sicurezza (CSE/CSP) hanno l'account gratuito."],
  ["Cosa cambia tra i piani?", "Le funzioni sono le stesse. Cambiano il numero di cantieri e lo spazio per i documenti, pensati per un uso normale di un'azienda nell'arco di un anno."],
  ["Cosa succede se finisco lo spazio?", "I documenti già caricati restano sempre visibili. Per caricarne di nuovi puoi passare al piano superiore oppure aggiungere spazio: 10 € al mese ogni 10 GB in più."],
  ["I prezzi comprendono l'IVA?", "No: sono prezzi al mese, IVA esclusa."],
  ["Come mi assistete?", `Scrivici a ${EMAIL_SUPPORTO} (o su WhatsApp, se attivo): trovi tutti i contatti nella pagina Assistenza.`],
];

export default function PrezziPage() {
  return (
    <div style={{ fontFamily: "sans-serif", maxWidth: 1000, margin: "0 auto", padding: "32px 20px", lineHeight: 1.55, color: "#1f2937" }}>
      <div style={{ textAlign: "center", marginBottom: 32 }}>
        <h1 style={{ fontSize: 34, color: blu, margin: "0 0 8px" }}>Prezzi di GENESIVOX</h1>
        <p style={{ fontSize: 17, color: "#4b5563", margin: 0 }}>
          I documenti di sicurezza dei tuoi cantieri in ordine, con le scadenze sotto controllo.
          <br />
          <b>30 giorni di prova</b> per tutti i piani, senza impegno.
        </p>
      </div>

      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", marginBottom: 12 }}>
        {PIANI.map((p) => (
          <div
            key={p.nome}
            style={{
              border: p.evidenza ? `2px solid #1a73e8` : "1px solid #d1d5db",
              borderRadius: 14,
              padding: 22,
              background: "#fff",
              boxShadow: p.evidenza ? "0 4px 14px rgba(26,115,232,0.15)" : "none",
            }}
          >
            {p.evidenza && <div style={{ fontSize: 12, fontWeight: 700, color: "#1a73e8", marginBottom: 4 }}>IL PIÙ SCELTO</div>}
            <div style={{ fontSize: 20, fontWeight: 700, color: blu }}>{p.nome}</div>
            <div style={{ fontSize: 13, color: "#6b7280", minHeight: 40 }}>{p.per}</div>
            <div style={{ margin: "12px 0" }}>
              <span style={{ fontSize: 38, fontWeight: 800, color: blu }}>{p.prezzo} €</span>
              <span style={{ color: "#6b7280" }}> al mese + IVA</span>
            </div>
            <ul style={{ paddingLeft: 18, margin: "0 0 16px" }}>
              <li>{p.cantieri}</li>
              <li>{p.spazio}</li>
              <li>Tutte le funzioni</li>
              <li>Lavoratori e coordinatori senza costi</li>
            </ul>
            <Link
              href="/crea-account"
              style={{ display: "block", textAlign: "center", padding: "10px 14px", borderRadius: 8, background: p.evidenza ? "#1a73e8" : blu, color: "#fff", textDecoration: "none", fontWeight: 600 }}
            >
              Prova 30 giorni
            </Link>
          </div>
        ))}
      </div>
      <p style={{ textAlign: "center", color: "#6b7280", fontSize: 13, marginTop: 0 }}>
        Prezzi mensili, IVA esclusa. Hai bisogno di più spazio? 10 € al mese ogni 10 GB in più.
      </p>

      <h2 style={{ color: blu, marginTop: 36 }}>Cosa ottieni, in ogni piano</h2>
      <ul style={{ paddingLeft: 20 }}>
        {FUNZIONI.map((f) => (
          <li key={f} style={{ marginBottom: 4 }}>{f}</li>
        ))}
      </ul>

      <div style={{ background: "#f0f6ff", border: "1px solid #cfe0fb", borderRadius: 12, padding: 18, margin: "28px 0" }}>
        <b>Vuoi capire come funziona, ruolo per ruolo?</b>
        <p style={{ margin: "6px 0 10px" }}>
          La guida illustrata spiega, con disegni e passo per passo, cosa fa chi crea il cantiere, il coordinatore (CSE/CSP),
          l&apos;impresa subappaltatrice e il lavoratore.
        </p>
        <a href="/guida-genesivox-per-ruolo.pdf" style={{ color: "#1a73e8", fontWeight: 600 }}>
          Scarica la guida illustrata (PDF)
        </a>
      </div>

      <h2 style={{ color: blu }}>Domande frequenti</h2>
      {FAQ.map(([d, r]) => (
        <div key={d} style={{ marginBottom: 14 }}>
          <b>{d}</b>
          <div style={{ color: "#374151" }}>{r}</div>
        </div>
      ))}

      <div style={{ textAlign: "center", marginTop: 32, padding: 20, background: "#f9fafb", borderRadius: 12 }}>
        <div style={{ fontSize: 18, fontWeight: 700, color: blu }}>Hai un dubbio prima di iniziare?</div>
        <div style={{ margin: "6px 0 12px", color: "#4b5563" }}>Scrivici: ti rispondiamo noi, senza call center.</div>
        <Link href="/supporto" style={{ color: "#1a73e8", fontWeight: 600 }}>Vai all&apos;assistenza</Link>
      </div>

      <p style={{ textAlign: "center", fontSize: 12, color: "#9ca3af", marginTop: 24 }}>
        <Link href="/termini" style={{ color: "#9ca3af" }}>Termini</Link> · <Link href="/privacy" style={{ color: "#9ca3af" }}>Privacy</Link>
      </p>
    </div>
  );
}
