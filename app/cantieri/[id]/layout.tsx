"use client";

import { useEffect, useState } from "react";
import { useParams, usePathname } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";

export default function CantiereLayout({ children }: { children: React.ReactNode }) {
  const params = useParams();
  const pathname = usePathname();
  const cantiereId = params.id as string;

  const [cantiere, setCantiere] = useState<any>(null);
  const [puoVedereDirezioneLavori, setPuoVedereDirezioneLavori] = useState(false);
  const [soloDirezioneLavori, setSoloDirezioneLavori] = useState(false);
  const [soloLavoratore, setSoloLavoratore] = useState(false);
  const [puoVedereDisegni, setPuoVedereDisegni] = useState(false);
  const [eCseCollegato, setECseCollegato] = useState(false);
  const [sospese, setSospese] = useState<any[]>([]);

  useEffect(() => {
    async function caricaSospese() {
      if (!cantiereId) return;
      const { data } = await supabase.rpc("elenco_sospensioni", { p_cantiere: cantiereId });
      setSospese(((data as any[]) || []).filter((x: any) => x.attiva));
    }
    caricaSospese();
    window.addEventListener("avvisi-aggiornati", caricaSospese);
    return () => window.removeEventListener("avvisi-aggiornati", caricaSospese);
  }, [cantiereId, pathname]);

  useEffect(() => {
    async function carica() {
      const { data } = await supabase.from("cantieri").select("id, nome").eq("id", cantiereId).single();
      setCantiere(data);
    }
    if (cantiereId) carica();
  }, [cantiereId]);

  useEffect(() => {
    async function calcolaMenu() {
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData?.user?.id;
      if (!uid || !cantiereId) return;

      const { data: profiloMio } = await supabase.from("profili").select("ruolo").eq("id", uid).maybeSingle();
      if (profiloMio?.ruolo === "admin") {
        setPuoVedereDirezioneLavori(true);
        setSoloDirezioneLavori(false);
        setSoloLavoratore(false);
        setPuoVedereDisegni(true);
        return;
      }

      const { data: cantiereRiga } = await supabase.from("cantieri").select("creato_da").eq("id", cantiereId).maybeSingle();
      if (cantiereRiga?.creato_da === uid) {
        setPuoVedereDirezioneLavori(true);
        setSoloDirezioneLavori(false);
        setSoloLavoratore(false);
        setPuoVedereDisegni(true);
        return;
      }

      const { data: membroMio } = await supabase
        .from("cantiere_membri")
        .select("id, ruolo")
        .eq("cantiere_id", cantiereId)
        .eq("profilo_id", uid)
        .maybeSingle();

      let ruoliMiei: string[] = membroMio?.ruolo ? [membroMio.ruolo] : [];
      if (membroMio) {
        const { data: ruoliExtraPropri } = await supabase.from("membro_ruoli").select("ruolo").eq("membro_id", membroMio.id);
        ruoliMiei = ruoliMiei.concat((ruoliExtraPropri || []).map((r) => r.ruolo));
      }

      const haAccessoDL = ruoliMiei.some((r) =>
        ["committente", "impresa_edile", "responsabile_lavori", "direttore_lavori"].includes(r)
      );
      setPuoVedereDirezioneLavori(haAccessoDL);

      // Il Direttore Lavori (ruolo principale) NON ha pieni poteri: se non ha anche
      // committente/impresa_edile/responsabile_lavori, gli mostriamo solo Panoramica + Direzione Lavori,
      // per non confonderlo con tutte le altre voci del cantiere.
      const haPieniPoteri = ruoliMiei.some((r) => ["committente", "impresa_edile", "responsabile_lavori"].includes(r));
      const eSoloDirettoreLavori = ruoliMiei.includes("direttore_lavori") && !haPieniPoteri;
      setSoloDirezioneLavori(eSoloDirettoreLavori);

      // Chi ha SOLO il ruolo "lavoratore" (nessun altro ruolo principale o extra) non deve vedere
      // Preventivi, Imprese e subappaltatori, Visite ispettive e Verbali CSE/CSP nel menu.
      const eSoloLavoratore = ruoliMiei.length > 0 && ruoliMiei.every((r) => r === "lavoratore");
      setSoloLavoratore(eSoloLavoratore);

      // Disegni di esecuzione: pieni poteri (gestiscono) + CSE/CSP e RSPP (solo consultazione).
      const vedeDisegni = haPieniPoteri || ruoliMiei.some((r) => ["cse_csp", "rspp"].includes(r));
      setPuoVedereDisegni(vedeDisegni);

      // CSE/CSP collegato al cantiere con il collegamento approvato (non e' un "membro"):
      // gli mostriamo il menu da coordinatore, a meno che abbia anche pieni poteri.
      const { data: cseFlag } = await supabase.rpc("sono_cse_del_cantiere", { p_cantiere: cantiereId });
      const cse = cseFlag === true && !haPieniPoteri;
      setECseCollegato(cse);
      if (cse) {
        setSoloDirezioneLavori(false);
        setSoloLavoratore(false);
      }
    }
    calcolaMenu();
  }, [cantiereId]);

  const vociBase = [
    { href: `/cantieri/${cantiereId}`, label: "🏗️ Panoramica", esatto: true },
    { href: `/cantieri/${cantiereId}/persone`, label: "👥 Persone assegnate" },
    ...(soloLavoratore ? [] : [{ href: `/cantieri/${cantiereId}/lavoratori`, label: "👷 Lavoratori in cantiere" }]),
    { href: `/cantieri/${cantiereId}/documenti`, label: "📄 I miei documenti" },
    ...(soloLavoratore ? [] : [{ href: `/cantieri/${cantiereId}/preventivi`, label: "💰 Preventivi" }]),
    { href: `/cantieri/${cantiereId}/presenze`, label: "🕒 Presenze" },
    ...(soloLavoratore ? [] : [{ href: `/cantieri/${cantiereId}/imprese`, label: "🏢 Imprese e subappaltatori" }]),
    ...(soloLavoratore ? [] : [{ href: `/cantieri/${cantiereId}/visite`, label: "🪪 Visite ispettive" }]),
    ...(soloLavoratore ? [] : [{ href: `/cantieri/${cantiereId}/verbali`, label: "📝 Verbali CSE/CSP" }]),
    ...(soloLavoratore ? [] : [{ href: `/cantieri/${cantiereId}/attivita`, label: "✅ Attività e non conformità" }]),
    ...(soloLavoratore ? [] : [{ href: `/cantieri/${cantiereId}/diario`, label: "📓 Diario di cantiere" }]),
    ...(soloLavoratore ? [] : [{ href: `/cantieri/${cantiereId}/pos`, label: "🧯 POS delle imprese" }]),
    ...(soloLavoratore ? [] : [{ href: `/cantieri/${cantiereId}/idoneita`, label: "🚦 Idoneità imprese" }]),
    ...(soloLavoratore ? [] : [{ href: `/cantieri/${cantiereId}/sospensioni`, label: "⛔ Sospensione lavori" }]),
    ...(soloLavoratore ? [] : [{ href: `/cantieri/${cantiereId}/adempimenti`, label: "📋 Adempimenti CSE/CSP" }]),
    ...(soloLavoratore ? [] : [{ href: `/cantieri/${cantiereId}/report`, label: "📊 Report trimestrale" }]),
    ...(puoVedereDisegni
      ? [{ href: `/cantieri/${cantiereId}/disegni-esecuzione`, label: "📐 Disegni di esecuzione" }]
      : []),
    ...(puoVedereDirezioneLavori
      ? [{ href: `/cantieri/${cantiereId}/direzione-lavori`, label: "🏛️ Direzione Lavori" }]
      : []),
  ];

  const vociSoloDL = [
    { href: `/cantieri/${cantiereId}`, label: "🏗️ Panoramica", esatto: true },
    { href: `/cantieri/${cantiereId}/direzione-lavori`, label: "🏛️ Direzione Lavori" },
  ];

  // Menu del CSE/CSP collegato: solo cio' che gli serve per coordinare
  const vociCse = [
    { href: `/cantieri/${cantiereId}`, label: "🏗️ Panoramica", esatto: true },
    { href: `/cantieri/${cantiereId}/pos`, label: "🧯 POS delle imprese" },
    { href: `/cantieri/${cantiereId}/idoneita`, label: "🚦 Idoneità imprese" },
    { href: `/cantieri/${cantiereId}/verbali`, label: "📝 Verbali CSE/CSP" },
    { href: `/cantieri/${cantiereId}/attivita`, label: "✅ Attività e non conformità" },
    { href: `/cantieri/${cantiereId}/sospensioni`, label: "⛔ Sospensione lavori" },
    { href: `/cantieri/${cantiereId}/adempimenti`, label: "📋 Adempimenti CSE/CSP" },
    { href: `/cantieri/${cantiereId}/report`, label: "📊 Report trimestrale" },
    ...(puoVedereDirezioneLavori
      ? [{ href: `/cantieri/${cantiereId}/direzione-lavori`, label: "🏛️ Direzione Lavori" }]
      : []),
  ];

  const voci = eCseCollegato ? vociCse : soloDirezioneLavori ? vociSoloDL : vociBase;

  return (
    <div className="cantiere-body" style={{ display: "flex", minHeight: "100vh", fontFamily: "sans-serif" }}>
      <div
        className="cantiere-sidebar"
        style={{
          width: 240,
          flexShrink: 0,
          borderRight: "1px solid #eee",
          padding: 20,
          backgroundColor: "#fafafa",
        }}
      >
        <Link href="/cantieri" style={{ fontSize: 13, color: "#666", textDecoration: "none" }}>
          ← Tutti i cantieri
        </Link>
        <h2 style={{ fontSize: 18, marginTop: 8, marginBottom: 20 }}>{cantiere?.nome ?? "..."}</h2>

        {voci.map((voce) => {
          const attivo = voce.esatto ? pathname === voce.href : pathname?.startsWith(voce.href);
          return (
            <Link
              key={voce.href}
              href={voce.href}
              style={{
                display: "block",
                padding: "10px 12px",
                marginBottom: 4,
                borderRadius: 6,
                textDecoration: "none",
                color: attivo ? "#fff" : "#333",
                backgroundColor: attivo ? "#1a73e8" : "transparent",
                fontWeight: attivo ? 600 : 400,
              }}
            >
              {voce.label}
            </Link>
          );
        })}
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        {sospese.length > 0 && (
          <Link
            href={`/cantieri/${cantiereId}/sospensioni`}
            style={{ display: "block", background: "#c0392b", color: "#fff", padding: "12px 20px", textDecoration: "none", fontWeight: 700 }}
          >
            ⛔ LAVORI SOSPESI dal CSE/CSP —{" "}
            {sospese.map((x: any) => (x.impresa_nome ? x.impresa_nome : "tutto il cantiere")).join(", ")}
            <span style={{ fontWeight: 400 }}> · clicca per i dettagli</span>
          </Link>
        )}
        {children}
      </div>
    </div>
  );
}
