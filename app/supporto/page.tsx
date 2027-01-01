import Link from "next/link";
import { EMAIL_SUPPORTO, WHATSAPP_SUPPORTO, ORARI_SUPPORTO } from "@/lib/contatti";

const blu = "#1e3a5f";
const bottone: React.CSSProperties = {
  display: "inline-block", padding: "12px 20px", borderRadius: 8, color: "#fff", textDecoration: "none", fontWeight: 600, marginRight: 10, marginBottom: 10,
};

export default function SupportoPage() {
  const mailto = `mailto:${EMAIL_SUPPORTO}?subject=${encodeURIComponent("Assistenza GENESIVOX")}`;
  const wa = WHATSAPP_SUPPORTO ? `https://wa.me/${WHATSAPP_SUPPORTO}?text=${encodeURIComponent("Buongiorno, ho bisogno di assistenza su GENESIVOX.")}` : "";
  return (
    <div style={{ fontFamily: "sans-serif", maxWidth: 720, margin: "0 auto", padding: "32px 20px", lineHeight: 1.6, color: "#1f2937" }}>
      <h1 style={{ color: blu }}>Assistenza</h1>
      <p>Se qualcosa non funziona o non capisci come fare, scrivici. Ti risponde una persona del team GENESIVOX.</p>

      <div style={{ margin: "20px 0" }}>
        <a href={mailto} style={{ ...bottone, background: "#1a73e8" }}>Scrivi una email</a>
        {wa && <a href={wa} style={{ ...bottone, background: "#16a34a" }}>Scrivi su WhatsApp</a>}
      </div>
      <p style={{ color: "#4b5563" }}>
        Email: <b>{EMAIL_SUPPORTO}</b>
        {ORARI_SUPPORTO ? <><br />Orari: {ORARI_SUPPORTO}</> : null}
      </p>

      <h2 style={{ color: blu, fontSize: 20 }}>Per avere una risposta più veloce, scrivici</h2>
      <ul>
        <li>il nome della tua impresa o del tuo studio e l&apos;email con cui accedi;</li>
        <li>il nome del cantiere, se riguarda un cantiere;</li>
        <li>cosa stavi facendo e cosa è successo (se puoi, allega una foto dello schermo).</li>
      </ul>

      <h2 style={{ color: blu, fontSize: 20 }}>Prima di scriverci</h2>
      <p>
        La <a href="/guida-genesivox-per-ruolo.pdf" style={{ color: "#1a73e8", fontWeight: 600 }}>guida illustrata</a> spiega passo per passo
        cosa fa ogni ruolo: chi crea il cantiere, il coordinatore, l&apos;impresa subappaltatrice e il lavoratore.
      </p>

      <p style={{ marginTop: 28 }}><Link href="/prezzi" style={{ color: "#1a73e8" }}>← Prezzi</Link> · <Link href="/login" style={{ color: "#1a73e8" }}>Accedi</Link></p>
    </div>
  );
}
