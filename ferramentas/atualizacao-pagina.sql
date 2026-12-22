-- Rode UMA vez no SQL Editor (banco que já existe)
create or replace function public.preparar_loja() returns trigger language plpgsql set search_path = '' as $$
declare base text; cand text; n int := 1; mascarado text;
begin
  -- slug: nasce do nome e nunca repete (zé, zé-2, zé-3...)
  if tg_op = 'INSERT' and coalesce(new.slug, '') = '' then
    base := trim(both '-' from regexp_replace(interno.sem_acento(new.nome), '[^a-z0-9]+', '-', 'g'));
    if base = '' then base := 'loja'; end if;
    cand := base;
    while exists (select 1 from public.lojas where slug = cand) loop n := n + 1; cand := base || '-' || n; end loop;
    new.slug := cand;
  end if;

  -- página: todo cadastro novo aponta para parceiro?p=slug
  if tg_op = 'INSERT' and coalesce(new.pagina, '') = '' then
    new.pagina := 'parceiro?p=' || new.slug;
  end if;

  -- telefone: digitado normal vira o texto mascarado do site; já mascarado passa direto
  if new.telefone !~ '^[a-z]+$' then
    mascarado := interno.mascarar_telefone(new.telefone);
    if mascarado is null then raise exception 'Telefone inválido: informe DDD e número'; end if;
    new.telefone := mascarado;
  end if;

  -- horário: o texto vira dados por dia (o que a home usa para Aberto/Fechado)
  if tg_op = 'INSERT' then
    if new.horarios is null then new.horarios := interno.horario_json(new.horario); end if;
  elsif new.horario is distinct from old.horario and new.horarios is not distinct from old.horarios then
    new.horarios := interno.horario_json(new.horario);        -- null se for texto livre: sem selo
  end if;

  new.atualizada_em := now();
  return new;
end $$;

-- lojas já cadastradas sem página
update public.lojas set pagina = 'parceiro?p=' || slug where coalesce(pagina, '') = '';
