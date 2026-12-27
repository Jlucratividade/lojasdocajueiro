-- CONTADOR DE VISITAS E CLIQUES. Rode no SQL Editor DEPOIS de supabase-lojas.sql. Pode rodar de novo sem perder dados.
-- Para retirar tudo, veja o final deste arquivo.
create table if not exists public.metricas (
  loja text not null, data date not null, recurso text not null, cidade text not null default '', total int not null default 0,
  primary key (loja, data, recurso, cidade));
create table if not exists public.metricas_totais (        -- soma pronta das visualizações (o que o site mostra)
  loja text not null, recurso text not null, total bigint not null default 0, primary key (loja, recurso));
create table if not exists public.metricas_lotes (         -- envios recebidos: não conta duas vezes e barra envios muito próximos
  lote text primary key, aparelho text not null, em timestamptz not null default now());
create index if not exists metricas_lotes_aparelho on public.metricas_lotes (aparelho, em);
drop table if exists public.metricas_aparelhos;

alter table public.metricas enable row level security;
alter table public.metricas_totais enable row level security;
alter table public.metricas_lotes enable row level security;
revoke all on public.metricas, public.metricas_totais, public.metricas_lotes from anon, authenticated;

create or replace function public.metricas(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  intervalo constant interval := '45 seconds';              -- mínimo entre dois envios do mesmo aparelho
  hoje date := (now() at time zone 'America/Fortaleza')::date;
  ap text := p->>'aparelho'; lt text := p->>'lote'; cid text := left(coalesce(p->>'cidade', ''), 60);
  e jsonb; d date; lj text; rc text; q int; ok boolean := true;
begin
  if jsonb_typeof(p->'eventos') = 'array' then
    if coalesce(ap, '') !~ '^[a-z0-9]{8,40}$' or coalesce(lt, '') !~ '^[a-z0-9-]{8,80}$'
       or jsonb_array_length(p->'eventos') > 150 then return '{"ok": false, "motivo": "inválido"}'; end if;
    perform pg_advisory_xact_lock(hashtext(ap));
    if exists (select 1 from public.metricas_lotes where lote = lt) then ok := true;   -- já contado (a resposta se perdeu)
    elsif exists (select 1 from public.metricas_lotes where aparelho = ap and em > now() - intervalo)
      then ok := false;                                      -- cedo demais: o app guarda e manda depois
    else
      for e in select * from jsonb_array_elements(p->'eventos') loop
        begin
          d := (e->>0)::date; lj := e->>1; rc := e->>2; q := least(greatest((e->>3)::int, 1), 200);
        exception when others then continue; end;
        continue when d is null or d > hoje or d < hoje - 60;
        continue when coalesce(rc, '') !~ '^[a-z0-9:-]{1,40}$';
        continue when not (coalesce(lj, '') in ('_home', '_cadastro', '_termos', '_politica')
                           or exists (select 1 from public.lojas where slug = lj));
        if rc like 'ver:%' then q := 1; end if;              -- visualização: no máximo 1 por aparelho/dia/página
        insert into public.metricas values (lj, d, rc, cid, q)
          on conflict (loja, data, recurso, cidade) do update set total = public.metricas.total + excluded.total;
        if rc like 'ver:%' then
          insert into public.metricas_totais values (lj, rc, q)
            on conflict (loja, recurso) do update set total = public.metricas_totais.total + excluded.total;
        end if;
      end loop;
      insert into public.metricas_lotes (lote, aparelho) values (lt, ap);
      delete from public.metricas_lotes where em < now() - interval '62 days';   -- eventos com mais de 60 dias já são recusados
    end if;
  end if;
  return jsonb_build_object('ok', ok, 'totais',
    (select coalesce(jsonb_object_agg(loja || '/' || recurso, total), '{}') from public.metricas_totais));
end $$;
revoke all on function public.metricas(jsonb) from public;
grant execute on function public.metricas(jsonb) to anon;
notify pgrst, 'reload schema';                              -- faz a API enxergar a função na hora

-- Exemplo de consulta (visualizações e cliques no WhatsApp por loja e dia):
--   select loja, data, sum(total) filter (where recurso like 'ver:%') as visualizacoes,
--          coalesce(sum(total) filter (where recurso = 'whatsapp'), 0) as cliques_whatsapp
--     from public.metricas group by loja, data order by data desc, loja;

-- PARA RETIRAR (apaga os números):
--   drop function if exists public.metricas(jsonb);
--   drop table if exists public.metricas, public.metricas_totais, public.metricas_lotes;
