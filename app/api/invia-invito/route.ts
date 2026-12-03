import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Invia per email l'invito di un CSE/CSP a un suo cliente.
// Parte SOLO se il CSE preme "Invia email" e SOLO verso l'indirizzo che ha salvato lui.
// Al massimo una email ogni 24 ore per lo stesso invito.

const MITTENTE_EMAIL = "notifiche@genesivox.com";
const SITO = "https://app.genesivox.com";

function esc(t: string): string {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export async function POST(request: Request) {
  const chiave = process.env.RESEND_API_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!chiave || !url || !anon) {
    return NextResponse.json({ ok: false, errore: "Servizio email non configurato." }, { status: 500 });
  }

  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ ok: false, errore: "Accesso non valido." }, { status: 401 });

  let body: any = null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, errore: "Richiesta non valida." }, { status: 400 });
  }
  const id = String(body?.id || "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ ok: false, errore: "Invito non valido." }, { status: 400 });

  // Il database riconosce l'utente dal suo token: nessuno puo' usare inviti altrui
  const supabase = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } } });

  const { data: lista, error: errLista } = await supabase.rpc("elenco_inviti_clienti_cse");
  if (errLista) return NextResponse.json({ ok: false, errore: "Accesso non valido." }, { status: 401 });
  const invito = ((lista as any[]) || []).find((x: any) => x.id === id);
  if (!invito) return NextResponse.json({ ok: false, errore: "Invito non trovato." }, { status: 404 });
  if (invito.stato !== "invitato") {
    return NextResponse.json({ ok: false, errore: "Questa persona si è già registrata." }, { status: 409 });
  }

  const { data: prenotato, error: errPren } = await supabase.rpc("prenota_invio_invito_cliente", { p_id: id });
  if (errPren) return NextResponse.json({ ok: false, errore: "Non riesco a preparare l'invio." }, { status: 500 });
  if (!prenotato) {
    return NextResponse.json({ ok: false, errore: "Hai già inviato l'email a questo indirizzo nelle ultime 24 ore." }, { status: 429 });
  }

  const { data: m } = await supabase.rpc("mio_marchio_cse");
  const marchio = ((m as any[]) || [])[0];
  const studio: string = (marchio?.nome_studio || "").trim() || "Il tuo CSE/CSP";
  const telefono: string = (marchio?.telefono || "").trim();
  const nome: string = (invito.nome || "").trim();

  const saluto = nome ? `Buongiorno ${nome},` : "Buongiorno,";
  const righe = [
    saluto,
    `${studio} la invita a usare GENESIVOX, la piattaforma per tenere documenti, scadenze e verbali di sicurezza dei suoi cantieri in un unico posto.`,
    `Si registra qui: ${SITO}/crea-account . Poi crea il cantiere e invita ${studio} come CSE/CSP dalla scheda "Persone": potrà seguirlo senza scambi di email e carte.`,
  ];
  if (telefono) righe.push(`Per qualsiasi dubbio puoi contattarci al cellulare: ${telefono}`);
  const testo = righe.join("\n\n");

  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#1f2937;max-width:560px;margin:auto;line-height:1.5">
<p>${esc(saluto)}</p>
<p><strong>${esc(studio)}</strong> la invita a usare <strong>GENESIVOX</strong>, la piattaforma per tenere documenti, scadenze e verbali di sicurezza dei suoi cantieri in un unico posto.</p>
<p>Si registra con il pulsante qui sotto, poi crea il cantiere e invita ${esc(studio)} come CSE/CSP dalla scheda &quot;Persone&quot;: potr&agrave; seguirlo senza scambi di email e carte.</p>
<p style="margin:24px 0"><a href="${SITO}/crea-account" style="background:#1a73e8;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;display:inline-block">Registrati su GENESIVOX</a></p>
${telefono ? `<p>Per qualsiasi dubbio puoi contattarci al cellulare: <strong>${esc(telefono)}</strong></p>` : ""}
<p style="font-size:12px;color:#6b7280;border-top:1px solid #e5e7eb;padding-top:12px;margin-top:24px">Ricevi questo messaggio perch&eacute; ${esc(studio)} ha inserito il tuo indirizzo per invitarti. Se non ti riguarda, ignora questo messaggio.</p>
</div>`;

  const risposta = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${chiave}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: `${studio.replace(/[<>"]/g, "")} tramite GENESIVOX <${MITTENTE_EMAIL}>`,
      to: [invito.email],
      reply_to: invito.cse_email || undefined,
      subject: `${studio} la invita su GENESIVOX`,
      html,
      text: testo,
    }),
  });

  if (!risposta.ok) {
    console.error("Resend ha rifiutato l'invio:", risposta.status, await risposta.text());
    await supabase.rpc("annulla_prenotazione_invio_cliente", { p_id: id });
    return NextResponse.json({ ok: false, errore: "L'email non è partita. Riprova tra poco." }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
