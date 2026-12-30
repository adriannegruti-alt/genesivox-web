// Traduce l'errore tecnico di Supabase in una frase chiara quando un caricamento viene rifiutato.
// Il blocco per limite di spazio arriva come errore "row-level security": per questo il messaggio
// dice "se hai raggiunto il limite" (potrebbe essere anche un altro permesso mancante).
export function messaggioCaricamento(messaggioTecnico: string): string {
  const m = (messaggioTecnico || "").toLowerCase();
  if (m.includes("row-level security") || m.includes("violates") || m.includes("unauthorized")) {
    return "Non è stato possibile caricare il file. Se hai raggiunto il limite di spazio del tuo piano (lo vedi in Account), scrivi a info@genesivox.com per passare al piano superiore o aggiungere spazio. I documenti già caricati restano disponibili.";
  }
  return messaggioTecnico;
}
