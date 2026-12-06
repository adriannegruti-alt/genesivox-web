-- =========================================================
-- TAPPA 5 - Registro compensi del CSE/CSP
-- Ogni CSE registra i compensi fatturati ai suoi clienti. Lo vede solo lui.
-- Le righe non si cancellano e non si modificano: si possono solo ANNULLARE (con motivo).
-- NON calcola nessuna quota: la regola si decide con commercialista e avvocato.
-- ESEGUIRE DOPO 0083. Si annulla con 0084_ANNULLA_compensi_cse.sql
-- =========================================================

create table if not exists compensi_cse (
  id uuid primary key default gen_random_uuid(),
  cse_id uuid not null,
  cantiere_id uuid references cantieri(id) on delete set null,
  cliente text not null,
  importo numeric(12,2) not null check (importo > 0),
  data_fattura date not null,
  numero_fattura text,
  note text,
  annullato boolean not null default false,
  annullato_il timestamptz,
  annullato_motivo text,
  creato_il timestamptz not null default now()
);
create index if not exists compensi_cse_idx on compensi_cse(cse_id, data_fattura desc);
alter table compensi_cse enable row level security;
revoke all on compensi_cse from anon, authenticated;

create or replace function compensi_cse_immutabile()
returns trigger language plpgsql as $function$
begin
  if tg_op = 'DELETE' then
    if pg_trigger_depth() = 1 then raise exception 'Un compenso registrato non si puo'' cancellare: annullalo'; end if;
    return old;
  end if;
  if old.cse_id is distinct from new.cse_id or old.cantiere_id is distinct from new.cantiere_id
     or old.cliente is distinct from new.cliente or old.importo is distinct from new.importo
     or old.data_fattura is distinct from new.data_fattura or old.numero_fattura is distinct from new.numero_fattura
     or old.note is distinct from new.note or old.creato_il is distinct from new.creato_il then
    raise exception 'Un compenso registrato non si puo'' modificare: annullalo e registrane uno nuovo';
  end if;
  if old.annullato then raise exception 'Compenso gia'' annullato'; end if;
  return new;
end;
$function$;
drop trigger if exists compensi_cse_immutabile_trg on compensi_cse;
create trigger compensi_cse_immutabile_trg
before update or delete on compensi_cse
for each row execute function compensi_cse_immutabile();

create or replace function aggiungi_compenso_cse(
  p_cliente text, p_cantiere uuid, p_importo numeric, p_data date, p_numero text, p_note text
) returns uuid language plpgsql security definer set search_path to 'public' as $function$
declare nuovo uuid;
begin
  if coalesce(trim(p_cliente), '') = '' then raise exception 'Scrivi il nome del cliente'; end if;
  if p_importo is null or p_importo <= 0 then raise exception 'Scrivi un importo maggiore di zero'; end if;
  if p_data is null then raise exception 'Scrivi la data della fattura'; end if;
  if p_cantiere is not null and not sono_cse_del_cantiere(p_cantiere) then
    raise exception 'Il cantiere scelto non e'' tra quelli che segui';
  end if;
  insert into compensi_cse (cse_id, cantiere_id, cliente, importo, data_fattura, numero_fattura, note)
  values (auth.uid(), p_cantiere, trim(p_cliente), round(p_importo, 2), p_data,
          nullif(trim(coalesce(p_numero,'')), ''), nullif(trim(coalesce(p_note,'')), ''))
  returning id into nuovo;
  return nuovo;
end;
$function$;

create or replace function annulla_compenso_cse(p_id uuid, p_motivo text)
returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  if coalesce(trim(p_motivo), '') = '' then raise exception 'Scrivi il motivo dell''annullamento'; end if;
  update compensi_cse set annullato = true, annullato_il = now(), annullato_motivo = trim(p_motivo)
   where id = p_id and cse_id = auth.uid() and annullato = false;
  if not found then raise exception 'Compenso non trovato o gia'' annullato'; end if;
end;
$function$;

create or replace function elenco_compensi_cse(p_da date, p_a date)
returns table (id uuid, cantiere_id uuid, cantiere_nome text, cliente text, importo numeric, data_fattura date,
               numero_fattura text, note text, annullato boolean, annullato_il timestamptz, annullato_motivo text, creato_il timestamptz)
language sql stable security definer set search_path to 'public' as $function$
  select c.id, c.cantiere_id, ca.nome, c.cliente, c.importo, c.data_fattura, c.numero_fattura, c.note,
         c.annullato, c.annullato_il, c.annullato_motivo, c.creato_il
  from compensi_cse c left join cantieri ca on ca.id = c.cantiere_id
  where c.cse_id = auth.uid() and c.data_fattura >= p_da and c.data_fattura <= p_a
  order by c.data_fattura desc, c.creato_il desc;
$function$;

revoke all on function aggiungi_compenso_cse(text,uuid,numeric,date,text,text), annulla_compenso_cse(uuid,text),
  elenco_compensi_cse(date,date) from public;
grant execute on function aggiungi_compenso_cse(text,uuid,numeric,date,text,text), annulla_compenso_cse(uuid,text),
  elenco_compensi_cse(date,date) to authenticated;
