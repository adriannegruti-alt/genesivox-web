-- =========================================================
-- Idoneita' delle imprese: documenti richiesti per impresa, stato e semaforo
-- - Elenco = documenti del catalogo "tipi_documento" con ruolo 'impresa', per ogni impresa/subappaltatore del cantiere.
-- - Stato: mancante / da_verificare / approvato / respinto / scaduto / in_scadenza.
-- - Verifica: committente, impresa edile o responsabile lavori (pieni poteri) approvano o respingono con nota;
--   mai i propri documenti. Il POS resta verificato dal CSE/CSP (flusso gia' esistente).
-- - Le verifiche non si modificano ne' si cancellano. Un nuovo caricamento riporta il documento "da verificare".
-- - Il semaforo e' solo un'informazione: non blocca nessuno.
-- ESEGUIRE DOPO 0090. Si annulla con 0091_ANNULLA_idoneita_imprese.sql
-- =========================================================

create table if not exists verifiche_documenti_impresa (
  id uuid primary key default gen_random_uuid(),
  documento_id uuid not null references documenti(id) on delete cascade,
  cantiere_id uuid not null,
  impresa_id uuid not null,
  esito text not null check (esito in ('approvato','respinto')),
  nota text,
  verificato_da uuid not null,
  creato_il timestamptz not null default now()
);
create index if not exists verifiche_documenti_impresa_idx on verifiche_documenti_impresa(documento_id, creato_il desc);
alter table verifiche_documenti_impresa enable row level security;
revoke all on verifiche_documenti_impresa from anon, authenticated;

create or replace function verifiche_documenti_immutabile()
returns trigger language plpgsql as $function$
begin
  if tg_op = 'DELETE' then
    if pg_trigger_depth() = 1 then raise exception 'Una verifica non si puo'' cancellare'; end if;
    return old;
  end if;
  raise exception 'Una verifica non si puo'' modificare: registrane una nuova';
end;
$function$;
drop trigger if exists verifiche_documenti_immutabile_trg on verifiche_documenti_impresa;
create trigger verifiche_documenti_immutabile_trg
before update or delete on verifiche_documenti_impresa
for each row execute function verifiche_documenti_immutabile();

create or replace function elenco_idoneita_cantiere(p_cantiere uuid)
returns table (
  impresa_id uuid, impresa_nome text, tipo_id uuid, tipo_nome text, riferimento text, nota_tipo text,
  richiede_scadenza boolean, vincolante boolean, documento_id uuid, nome_file text, storage_path text,
  data_scadenza date, caricato_il timestamptz, stato text, verifica_nota text, verificato_il timestamptz,
  verificato_da_nome text, puo_verificare boolean
)
language sql stable security definer set search_path to 'public' as $function$
  with ctx as (
    select (sono_cse_del_cantiere(p_cantiere) or ha_pieni_poteri_cantiere(p_cantiere) or is_admin()) as vedo_tutto,
           (ha_pieni_poteri_cantiere(p_cantiere) or is_admin()) as posso_verificare
  ),
  imprese as (
    select distinct on (cm.profilo_id) cm.profilo_id as pid, (cm.ruolo::text = 'subappaltatore') as sub
    from cantiere_membri cm
    where cm.cantiere_id = p_cantiere and cm.ruolo::text in ('impresa','subappaltatore') and cm.stato = 'approvato'
    order by cm.profilo_id, (cm.ruolo::text = 'subappaltatore') desc
  ),
  base as (
    select i.pid, i.sub, t.id as tid, t.nome, t.riferimento, t.nota, t.richiede_scadenza, t.obbligatorio
    from imprese i
    join tipi_documento t on t.ruolo = 'impresa'
    where (select vedo_tutto from ctx) or i.pid = auth.uid()
  )
  select b.pid, nome_impresa_pos(p_cantiere, b.pid), b.tid, b.nome, b.riferimento, b.nota, b.richiede_scadenza,
         (b.obbligatorio and (lower(trim(b.nome)) <> 'contratto subappalto' or b.sub)),
         d.id, d.nome_file, d.storage_path, d.data_scadenza, d.creato_il,
         case
           when d.id is null then 'mancante'
           when b.richiede_scadenza and d.data_scadenza is not null and d.data_scadenza < current_date then 'scaduto'
           when lower(trim(b.nome)) = 'pos' then
             case coalesce(stato_pos_documento(d.id), 'da_esaminare')
               when 'approvato' then 'approvato' when 'approvato_osservazioni' then 'approvato'
               when 'da_correggere' then 'respinto' else 'da_verificare' end
           when v.esito = 'approvato' then
             case when b.richiede_scadenza and d.data_scadenza is not null and d.data_scadenza <= current_date + 30 then 'in_scadenza' else 'approvato' end
           when v.esito = 'respinto' then 'respinto'
           else 'da_verificare'
         end,
         v.nota, v.creato_il,
         (select coalesce(nullif(trim(p.impresa), ''), p.email) from profili p where p.id = v.verificato_da),
         ((select posso_verificare from ctx) and b.pid <> auth.uid() and d.id is not null and lower(trim(b.nome)) <> 'pos')
  from base b
  left join lateral (
    select x.* from documenti x
    where x.cantiere_id = p_cantiere and x.profilo_id = b.pid and lower(trim(x.tipo_documento)) = lower(trim(b.nome))
    order by x.creato_il desc limit 1
  ) d on true
  left join lateral (
    select y.* from verifiche_documenti_impresa y where y.documento_id = d.id order by y.creato_il desc limit 1
  ) v on true
  order by 2, b.obbligatorio desc, b.nome;
$function$;

create or replace function verifica_documento_impresa(p_documento uuid, p_esito text, p_nota text default null)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare d record;
begin
  select * into d from documenti where id = p_documento;
  if not found then raise exception 'Documento non trovato'; end if;
  if not (ha_pieni_poteri_cantiere(d.cantiere_id) or is_admin()) then
    raise exception 'Solo il committente, l''impresa edile o il responsabile lavori possono verificare i documenti';
  end if;
  if d.profilo_id = auth.uid() then raise exception 'Non puoi verificare un tuo documento'; end if;
  if lower(trim(d.tipo_documento)) = 'pos' then raise exception 'Il POS lo verifica il CSE/CSP'; end if;
  if p_esito not in ('approvato','respinto') then raise exception 'Esito non valido'; end if;
  if p_esito = 'respinto' and coalesce(trim(p_nota), '') = '' then raise exception 'Scrivi il motivo del rifiuto'; end if;
  insert into verifiche_documenti_impresa (documento_id, cantiere_id, impresa_id, esito, nota, verificato_da)
  values (p_documento, d.cantiere_id, d.profilo_id, p_esito, nullif(trim(coalesce(p_nota,'')), ''), auth.uid());
end;
$function$;

-- "Da fare": chi verifica vede i documenti da verificare, l'impresa vede i propri respinti e scaduti
create or replace function idoneita_da_fare()
returns table (cantiere_id uuid, cantiere_nome text, impresa_nome text, tipo_nome text, motivo text, nota text)
language plpgsql stable security definer set search_path to 'public' as $function$
declare c record;
begin
  for c in
    select distinct x.cid, ca.nome as cnome
    from (select cm.cantiere_id as cid from cantiere_membri cm where cm.profilo_id = auth.uid() and cm.stato = 'approvato'
          union select ca2.id from cantieri ca2 where ca2.creato_da = auth.uid()) x
    join cantieri ca on ca.id = x.cid
  loop
    return query
    select c.cid, c.cnome, e.impresa_nome, e.tipo_nome,
           case when e.puo_verificare and e.stato = 'da_verificare' then 'da_verificare' else e.stato end,
           e.verifica_nota
    from elenco_idoneita_cantiere(c.cid) e
    where (e.puo_verificare and e.stato = 'da_verificare' and e.vincolante)
       or (e.impresa_id = auth.uid() and e.vincolante and e.stato in ('respinto','scaduto'));
  end loop;
end;
$function$;

create or replace function idoneita_avvisi()
returns table (n integer)
language sql stable security definer set search_path to 'public' as $function$
  select count(*)::int from idoneita_da_fare();
$function$;

revoke all on function elenco_idoneita_cantiere(uuid), verifica_documento_impresa(uuid,text,text), idoneita_da_fare(), idoneita_avvisi() from public, anon;
grant execute on function elenco_idoneita_cantiere(uuid), verifica_documento_impresa(uuid,text,text), idoneita_da_fare(), idoneita_avvisi() to authenticated;
