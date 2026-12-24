-- =====================================================================
-- LOJAS DO CAJUEIRO · banco no Supabase (versão 3)
-- Cole tudo no SQL Editor do Supabase e clique em Run. É seguro rodar numa conta nova.
-- (Se já existir uma tabela "lojas" antiga, ela é renomeada para "lojas_antiga", sem perder nada.)
--
-- O que este arquivo cria:
--  1. public.lojas        a tabela, com as mesmas informações do cadastro.html
--  2. gatilho             mascara o telefone, gera o slug e transforma o horário em dados que a home lê
--  3. public.loja_mensagem(texto)
--                         função que o MacroDroid chama: recebe a mensagem do WhatsApp e faz o
--                         cadastro (C), a consulta (R), a atualização (U) e a retirada/exclusão (D)
--  4. segurança           visitantes só LEEM lojas ativas; escrever só pela função, com chave secreta
--
-- Se mudar categorias ou bairros no cadastro.html, mude também aqui (a lista abaixo e a função).
-- =====================================================================

-- Já existe uma tabela "lojas" de outra versão (ou criada à mão)? Ela é guardada como "lojas_antiga",
-- sem apagar nada, e a tabela nova é criada do zero. Depois você copia o que quiser dela.
do $$
begin
  if to_regclass('public.lojas') is not null and not exists (
       select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'lojas' and column_name = 'mensagem_original') then
    drop trigger if exists preparar_loja on public.lojas;
    alter table public.lojas rename to lojas_antiga;
    alter index if exists public.lojas_pkey rename to lojas_antiga_pkey;
    alter index if exists public.lojas_telefone_nome_uq rename to lojas_antiga_telefone_nome_uq;
    alter index if exists public.lojas_ativa_ordem rename to lojas_antiga_ativa_ordem;
    raise notice 'Tabela lojas antiga renomeada para lojas_antiga (nada foi apagado).';
  end if;
end $$;

create schema if not exists interno;                       -- área privada: o site não enxerga
revoke all on schema interno from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 1. Segredos e opções (uma linha só)
-- ---------------------------------------------------------------------
create table if not exists interno.config (
  id                  boolean primary key default true check (id),
  chave_hash          text,                    -- chave do MacroDroid (guardada só como hash)
  pin_hash            text,                    -- senha da equipe para atualizar/ocultar/excluir (hash)
  publicar_automatico boolean not null default false   -- false: cadastro novo fica PENDENTE até a equipe aprovar
);
insert into interno.config default values on conflict do nothing;
alter table interno.config enable row level security;

create or replace function interno.hash(t text) returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(coalesce(t, ''), 'UTF8')), 'hex')
$$;

-- Você roda uma vez (instruções no LEIAME-supabase.md):  select interno.definir_segredos('chave-longa', 'senha');
create or replace function interno.definir_segredos(p_chave text, p_pin text) returns text
language plpgsql set search_path = '' as $$
begin
  if char_length(coalesce(p_chave, '')) < 16 then raise exception 'A chave precisa ter 16 caracteres ou mais'; end if;
  if char_length(coalesce(p_pin, '')) < 6 then raise exception 'A senha precisa ter 6 caracteres ou mais'; end if;
  update interno.config set chave_hash = interno.hash(p_chave), pin_hash = interno.hash(p_pin);
  return 'Chave e senha gravadas.';
end $$;

-- ---------------------------------------------------------------------
-- 2. A tabela
-- ---------------------------------------------------------------------
create table if not exists public.lojas (
  -- identificação (o slug nasce do nome: "Lanchonete do Zé" -> lanchonete-do-ze)
  slug          text primary key check (slug ~ '^[a-z0-9][a-z0-9-]*$'),

  -- campos do cadastro.html
  nome          text not null check (char_length(nome) between 1 and 50),
  categoria     text not null,                                   -- nomes válidos: ver "versão 6" abaixo
  subcategoria  text not null default '' check (char_length(subcategoria) <= 40),
  bairro        text not null check (bairro in ('Pirangi do Norte','Pirangi do Sul')),
  rua           text not null check (char_length(rua) between 1 and 50),
  numero        text not null default '' check (char_length(numero) <= 8),      -- vazio = sem número
  cidade        text not null default 'Parnamirim/RN',
  telefone      text not null check (telefone ~ '^[a-z]{11,}$'),                -- mascarado ao salvar (igual ao site)
  tem_whatsapp  boolean not null default true,
  horario       text not null default '' check (char_length(horario) <= 120),   -- texto como veio: Seg a Sex, 8h às 18h
  horarios      jsonb check (horarios is null or jsonb_typeof(horarios) = 'object'),
                                         -- o MESMO horário em dados: {"seg":["08:00","18:00"],"sab":null,...}
                                         -- gerado sozinho a partir de "horario". null = sem selo Aberto/Fechado
  instagram     text not null default '' check (instagram ~ '^[A-Za-z0-9._]{0,30}$'),   -- sem o @
  descricao     text not null default '' check (char_length(descricao) <= 160),
  localizacao   text not null default '' check (localizacao = '' or
                  localizacao ~ '^https://(maps\.google\.com|www\.google\.com/maps|maps\.app\.goo\.gl)/\S{0,180}$'),

  -- campos do site (a equipe preenche; pode deixar em branco)
  slogan        text not null default '' check (char_length(slogan) <= 80),
  imagem        text not null default '' check (imagem = '' or imagem ~ '^https://\S+$'),
  pagina        text not null default '' check (pagina = '' or pagina ~ '^(parceiro\?p=[a-z0-9-]+|https://\S+)$'),
  ordem         int  not null default 100,
  ativa         boolean not null default true,        -- false = pendente ou fora do ar (não aparece no site)

  -- controle interno (o site não lê)
  mensagem_original text not null default '',
  criada_em     timestamptz not null default now(),
  atualizada_em timestamptz not null default now()
);
-- versão 4: loja gratuita ou paga, e página paga no formato /nome-da-loja
-- (rodar o arquivo inteiro de novo atualiza um banco que já existe)
do $$
begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'lojas' and column_name = 'gratis') then
    alter table public.lojas add column gratis boolean not null default true;
    -- quem já tem página fora do padrão, e a MM Artesanato, entram como pagas
    execute $u$update public.lojas set gratis = false
              where slug = 'mm-artesanato' or (pagina <> '' and pagina !~ '^/?parceiro')$u$;
  end if;
end $$;
alter table public.lojas drop constraint if exists lojas_pagina_check;
alter table public.lojas add constraint lojas_pagina_check
  check (pagina = '' or pagina ~ '^(/?parceiro\?p=[a-z0-9-]+|/[a-z0-9][a-z0-9-]*/?|https://\S+)$');

-- versão 5: até 3 produtos (nome, descrição, preço) no cadastro gratuito
alter table public.lojas add column if not exists produtos jsonb not null default '[]'
  check (jsonb_typeof(produtos) = 'array' and jsonb_array_length(produtos) <= 3);

-- versão 6: nova lista de categorias (a mesma do cadastro.html). Lojas já gravadas mudam para o nome novo.
alter table public.lojas drop constraint if exists lojas_categoria_check;
update public.lojas set
  categoria = case
    when categoria = 'Mercado e conveniência' then 'Mercados e bebidas'
    when categoria = 'Praia e passeios'       then 'Praia, passeios e turismo'
    when categoria = 'Moda e artesanato'      then 'Moda, artesanato e presentes'
    when categoria = 'Automotivo'             then 'Veículos'
    when categoria = 'Beleza e saúde' and subcategoria in ('Clínica e consultório','Farmácia') then 'Saúde'
    when categoria = 'Beleza e saúde' and subcategoria = 'Academia e esportes' then 'Esporte e fitness'
    when categoria = 'Beleza e saúde'         then 'Beleza e bem-estar'
    when categoria = 'Serviços' and subcategoria = 'Transporte'  then 'Transporte e entregas'
    when categoria = 'Serviços' and subcategoria = 'Imobiliária' then 'Profissionais e escritórios'
    else 'Serviços para casa' end,
  subcategoria = case subcategoria
    when 'Oficina' then 'Oficina mecânica'        when 'Posto' then 'Posto de combustível'
    when 'Reparos e obras' then 'Reformas e obras' when 'Limpeza' then 'Limpeza residencial'
    when 'Transporte' then 'Transporte de passageiros' when 'Academia e esportes' then 'Academia'
    else subcategoria end
 where categoria in ('Mercado e conveniência','Praia e passeios','Moda e artesanato','Automotivo','Beleza e saúde','Serviços');
alter table public.lojas add constraint lojas_categoria_check check (categoria in ('Alimentação','Mercados e bebidas','Hospedagem','Praia, passeios e turismo','Lazer e cultura','Moda, artesanato e presentes','Beleza e bem-estar','Saúde','Esporte e fitness','Casa e construção','Tecnologia e eletrônicos','Veículos','Pets','Educação e cursos','Festas e eventos','Serviços para casa','Transporte e entregas','Profissionais e escritórios','Financeiro','Utilidade pública e comunidade','Outros'));

-- versão 7: indicações e prêmios
--   indicadopor = slug da loja que indicou este cadastro
--   indicacoes  = quantos cadastros esta loja já indicou
--   parceiro    = data até quando é parceira (+30 dias ao chegar a 10 indicações): aparece primeiro na lista
--   destaque    = data até quando fica em "Lojas Destaques" (+5 dias a cada 20 indicações)
alter table public.lojas add column if not exists indicacoes  int  not null default 0 check (indicacoes >= 0);
alter table public.lojas add column if not exists indicadopor text not null default '';
alter table public.lojas add column if not exists destaque    date;
alter table public.lojas add column if not exists parceiro    date;

-- soma a indicação e dá os prêmios. Data futura: soma em cima dela; vazia ou vencida: conta a partir de hoje.
create or replace function public.contar_indicacao() returns trigger
language plpgsql security definer set search_path = '' as $$
declare hoje date := (now() at time zone 'America/Fortaleza')::date;
begin
  update public.lojas set
    indicacoes = indicacoes + 1,
    parceiro = case when indicacoes + 1 = 10      then greatest(coalesce(parceiro, hoje), hoje) + 30 else parceiro end,
    destaque = case when (indicacoes + 1) % 20 = 0 then greatest(coalesce(destaque, hoje), hoje) + 5  else destaque end
  where slug = new.indicadopor and slug <> new.slug and telefone <> new.telefone;   -- ninguém indica a si mesmo
  return null;
end $$;
revoke all on function public.contar_indicacao() from public, anon, authenticated;
drop trigger if exists contar_indicacao on public.lojas;
create trigger contar_indicacao after insert on public.lojas
  for each row when (new.indicadopor <> '') execute function public.contar_indicacao();

-- impede duplicar o mesmo cadastro se o MacroDroid disparar duas vezes
create unique index if not exists lojas_telefone_nome_uq on public.lojas (telefone, lower(nome));
create index if not exists lojas_ativa_ordem on public.lojas (ativa, ordem, nome);

-- ---------------------------------------------------------------------
-- 3. Funções de apoio (privadas)
-- ---------------------------------------------------------------------
-- Telefone -> texto mascarado (mesma regra de js/comum.js). Devolve null se for inválido.
create or replace function interno.mascarar_telefone(t text) returns text
language plpgsql immutable set search_path = '' as $$
declare d text; corpo text := ''; soma int := 0; n int; i int;
begin
  d := ltrim(regexp_replace(coalesce(t, ''), '\D', '', 'g'), '0');
  if length(d) in (10, 11) then d := '55' || d; end if;
  if d !~ '^55\d{10,11}$' then return null; end if;
  for i in 1..length(d) loop
    n := substr(d, i, 1)::int;
    corpo := corpo || chr(97 + (n + ascii(substr('cajueiro', ((i - 1) % 8) + 1, 1)) + i - 1) % 26);
    soma := soma + n * i;
  end loop;
  return corpo || chr(97 + soma % 26);
end $$;

create or replace function interno.sem_acento(t text) returns text language sql immutable set search_path = '' as $$
  select translate(lower(t), 'áàâãäéêëíïóôõöúüç', 'aaaaaeeeiioooouuc')
$$;

-- Horário em texto -> dados por dia. Aceita vários trechos separados por ";"
--   "Seg a Sex, 8h às 18h"   "Seg, Qua, Sex, 9h às 13h"   "Todos os dias, 8h às 22h"
--   "Seg a Sex, 8h às 17h; Sáb, 8h às 12h"
-- Fechar antes de abrir = passa da meia-noite (ex.: 18h às 2h). Devolve null se não entender.
create or replace function interno.horario_json(txt text) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare
  nomes text[] := array['seg','ter','qua','qui','sex','sab','dom'];
  r jsonb := '{"seg":null,"ter":null,"qua":null,"qui":null,"sex":null,"sab":null,"dom":null}';
  seg text; m text[]; dias text; tok text; a int; b int; k int; i int; achou boolean := false;
  h1 int; m1 int; h2 int; m2 int; faixa jsonb; marcados int[];
begin
  if coalesce(btrim(txt), '') = '' then return null; end if;
  foreach seg in array string_to_array(txt, ';') loop
    m := regexp_match(btrim(seg), '^(.+?),\s*(\d{1,2})(?:h|:)(\d{2})?\s*(?:às|as|a)\s*(\d{1,2})(?:h|:)(\d{2})?$');
    if m is null then return null; end if;
    h1 := m[2]::int; m1 := coalesce(m[3], '00')::int; h2 := m[4]::int; m2 := coalesce(m[5], '00')::int;
    if h1 > 23 or h2 > 23 or m1 > 59 or m2 > 59 then return null; end if;
    faixa := jsonb_build_array(lpad(h1::text, 2, '0') || ':' || lpad(m1::text, 2, '0'),
                               lpad(h2::text, 2, '0') || ':' || lpad(m2::text, 2, '0'));
    dias := interno.sem_acento(btrim(m[1]));
    marcados := '{}';
    if dias ~ '^todos os dias$' then
      marcados := array[1,2,3,4,5,6,7];
    else
      foreach tok in array regexp_split_to_array(dias, '\s*(?:,|\se\s)\s*') loop
        m := regexp_match(btrim(tok), '^(seg|ter|qua|qui|sex|sab|dom)[a-z-]*(?:\s+a\s+(seg|ter|qua|qui|sex|sab|dom)[a-z-]*)?$');
        if m is null then return null; end if;
        a := array_position(nomes, m[1]);
        b := coalesce(array_position(nomes, m[2]), a);
        k := ((b - a) % 7 + 7) % 7;                           -- "Sex a Seg" dá a volta na semana
        for i in 0..k loop marcados := marcados || (((a - 1 + i) % 7) + 1); end loop;
      end loop;
    end if;
    foreach i in array marcados loop r := jsonb_set(r, array[nomes[i]], faixa); achou := true; end loop;
  end loop;
  return case when achou then r else null end;
end $$;

-- ---------------------------------------------------------------------
-- 4. Gatilho da tabela
-- ---------------------------------------------------------------------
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

drop trigger if exists preparar_loja on public.lojas;
create trigger preparar_loja before insert or update on public.lojas
  for each row execute function public.preparar_loja();
revoke all on function public.preparar_loja() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 5. Ler os campos "Rótulo: valor" de uma mensagem  ->  jsonb {rotulo_sem_acento: valor}
--    Funciona mesmo se o celular juntar tudo numa linha só.
-- ---------------------------------------------------------------------
create or replace function interno.campos(txt text, equipe boolean) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare
  rot text := 'Estabelecimento|Categoria|Subcategoria|Rua|N[úu]mero|Bairro|Cidade|Telefone|WhatsApp|Hor[áa]rio|Instagram|Descri[çc][ãa]o|Localiza[çc][ãa]o|Indicado por'
              || case when equipe then '|Nome|Slogan|Imagem|P[áa]gina|Ordem|Gr[áa]tis|Loja|Senha' else '' end;
  s text; parte text; k text; v text; r jsonb := '{}';
begin
  s := regexp_replace(replace(coalesce(txt, ''), E'\r', ''), '(^|\s)(' || rot || ')\s*:', chr(1) || '\2' || chr(2), 'gi');
  for parte in select unnest(string_to_array(s, chr(1))) offset 1 loop
    k := interno.sem_acento(btrim(split_part(parte, chr(2), 1)));
    if k = 'nome' then k := 'estabelecimento'; end if;
    v := btrim(regexp_replace(substr(parte, position(chr(2) in parte) + 1), '\s+', ' ', 'g'));
    if not r ? k then r := r || jsonb_build_object(k, v); end if;
  end loop;
  return r;
end $$;

-- ---------------------------------------------------------------------
-- 6. Validar os campos que vieram (mesmas regras do formulário)
--    Devolve {"dados": {coluna: valor}, "erros": [...], "avisos": [...]}  (só com as colunas presentes)
-- ---------------------------------------------------------------------
create or replace function interno.validar(f jsonb, equipe boolean) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare
  cats text[] := array['Alimentação','Mercados e bebidas','Hospedagem','Praia, passeios e turismo','Lazer e cultura','Moda, artesanato e presentes','Beleza e bem-estar','Saúde','Esporte e fitness','Casa e construção','Tecnologia e eletrônicos','Veículos','Pets','Educação e cursos','Festas e eventos','Serviços para casa','Transporte e entregas','Profissionais e escritórios','Financeiro','Utilidade pública e comunidade','Outros'];
  bairros text[] := array['Pirangi do Norte','Pirangi do Sul'];
  d jsonb := '{}'; e text[] := '{}'; av text[] := '{}'; v text; c text; x text;
begin
  if f ? 'estabelecimento' then
    v := f->>'estabelecimento';
    if char_length(v) not between 1 and 50 then e := array_append(e, 'nome do estabelecimento (1 a 50 letras)'); else d := d || jsonb_build_object('nome', v); end if;
  end if;
  if f ? 'categoria' then
    x := null; foreach c in array cats loop if interno.sem_acento(c) = interno.sem_acento(f->>'categoria') then x := c; end if; end loop;
    if x is null then e := array_append(e, ('categoria "' || (f->>'categoria') || '" não existe')); else d := d || jsonb_build_object('categoria', x); end if;
  end if;
  if f ? 'subcategoria' then
    if char_length(f->>'subcategoria') > 40 then e := array_append(e, 'subcategoria muito longa'); else d := d || jsonb_build_object('subcategoria', f->>'subcategoria'); end if;
  end if;
  if f ? 'bairro' then
    x := null; foreach c in array bairros loop if interno.sem_acento(c) = interno.sem_acento(f->>'bairro') then x := c; end if; end loop;
    if x is null then e := array_append(e, ('bairro "' || (f->>'bairro') || '" não atendido')); else d := d || jsonb_build_object('bairro', x); end if;
  end if;
  if f ? 'rua' then
    if char_length(f->>'rua') not between 1 and 50 then e := array_append(e, 'rua (1 a 50 letras)'); else d := d || jsonb_build_object('rua', f->>'rua'); end if;
  end if;
  if f ? 'numero' then
    v := f->>'numero'; if interno.sem_acento(v) in ('s/n', 'sn', 's n') then v := ''; end if;
    if char_length(v) > 8 then e := array_append(e, 'número muito longo'); else d := d || jsonb_build_object('numero', v); end if;
  end if;
  if f ? 'cidade' and f->>'cidade' <> '' then
    if char_length(f->>'cidade') > 40 then e := array_append(e, 'cidade muito longa'); else d := d || jsonb_build_object('cidade', f->>'cidade'); end if;
  end if;
  if f ? 'telefone' then
    x := interno.mascarar_telefone(f->>'telefone');
    if x is null then e := array_append(e, 'telefone com DDD'); else d := d || jsonb_build_object('telefone', x); end if;
  end if;
  if f ? 'whatsapp' then
    v := interno.sem_acento(f->>'whatsapp');
    if v in ('sim', 's', 'true', '1') then d := d || '{"tem_whatsapp": true}';
    elsif v in ('nao', 'n', 'false', '0') then d := d || '{"tem_whatsapp": false}';
    else e := array_append(e, 'WhatsApp deve ser Sim ou Não'); end if;
  end if;
  if f ? 'horario' then
    v := f->>'horario';
    if char_length(v) > 120 then e := array_append(e, 'horário muito longo');
    else
      d := d || jsonb_build_object('horario', v);
      if v <> '' and interno.horario_json(v) is null then
        av := array_append(av, 'horário não reconhecido: a loja aparece sem o selo Aberto/Fechado');
      end if;
    end if;
  end if;
  if f ? 'instagram' then
    v := regexp_replace(regexp_replace(regexp_replace(f->>'instagram', '^https?://(www\.)?instagram\.com/', '', 'i'), '[?#].*$', ''), '/+$|^@', '', 'g');
    if v !~ '^[A-Za-z0-9._]{0,30}$' then e := array_append(e, 'Instagram inválido'); else d := d || jsonb_build_object('instagram', v); end if;
  end if;
  if f ? 'descricao' then
    if char_length(f->>'descricao') > 160 then e := array_append(e, 'descrição acima de 160 letras'); else d := d || jsonb_build_object('descricao', f->>'descricao'); end if;
  end if;
  if f ? 'localizacao' then
    v := f->>'localizacao';
    if v <> '' and v !~ '^https://(maps\.google\.com|www\.google\.com/maps|maps\.app\.goo\.gl)/\S{0,180}$' then e := array_append(e, 'link de localização inválido');
    else d := d || jsonb_build_object('localizacao', v); end if;
  end if;
  if equipe then
    if f ? 'slogan' then
      if char_length(f->>'slogan') > 80 then e := array_append(e, 'slogan acima de 80 letras'); else d := d || jsonb_build_object('slogan', f->>'slogan'); end if;
    end if;
    if f ? 'imagem' then
      if f->>'imagem' <> '' and f->>'imagem' !~ '^https://\S+$' then e := array_append(e, 'imagem precisa começar com https://'); else d := d || jsonb_build_object('imagem', f->>'imagem'); end if;
    end if;
    if f ? 'pagina' then
      if f->>'pagina' <> '' and f->>'pagina' !~ '^(/?parceiro\?p=[a-z0-9-]+|/[a-z0-9][a-z0-9-]*/?|https://\S+)$' then e := array_append(e, 'página inválida'); else d := d || jsonb_build_object('pagina', f->>'pagina'); end if;
    end if;
    if f ? 'gratis' then
      v := interno.sem_acento(f->>'gratis');
      if v in ('sim', 's', 'true', '1') then d := d || '{"gratis": true}';
      elsif v in ('nao', 'n', 'false', '0') then d := d || '{"gratis": false}';
      else e := array_append(e, 'Grátis deve ser Sim ou Não'); end if;
    end if;
    if f ? 'ordem' then
      if f->>'ordem' !~ '^\d{1,4}$' then e := array_append(e, 'ordem deve ser um número'); else d := d || jsonb_build_object('ordem', (f->>'ordem')::int); end if;
    end if;
  end if;
  return jsonb_build_object('dados', d, 'erros', to_jsonb(e), 'avisos', to_jsonb(av));
end $$;

-- Produtos da mensagem:  "Itens: 2" ... "Item 1: nome | R$ 12,00 | descrição" ... "Fim dos itens"
-- Devolve {"resto": mensagem sem os produtos, "itens": [...] ou null se a mensagem não fala deles, "erro": texto ou null}
create or replace function interno.itens(txt text) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare t text := replace(coalesce(txt, ''), E'\r', ''); m text[]; total int; bloco text := ''; resto text;
        parte text; nome text; preco text; descr text; r jsonb := '[]'; i int; f int;
begin
  m := regexp_match(t, '(?:^|\s)Itens\s*:\s*(\d+)', 'i');
  if m is null then return jsonb_build_object('resto', t, 'itens', null, 'erro', null); end if;
  total := least(m[1]::numeric, 99)::int;
  resto := regexp_replace(t, '(^|\s)Itens\s*:\s*\d+', '\1', 'i');
  f := position('fim dos itens' in lower(resto));
  if f = 0 then return jsonb_build_object('resto', resto, 'itens', null, 'erro', 'mensagem cortada (falta "Fim dos itens"): envie de novo, completa'); end if;
  i := regexp_instr(resto, 'Item\s*1\s*:', 1, 1, 0, 'i');
  if i > 0 and i < f then
    bloco := substr(resto, i, f - i);
    resto := left(resto, i - 1) || substr(resto, f + length('fim dos itens'));
  else
    resto := left(resto, f - 1) || substr(resto, f + length('fim dos itens'));
  end if;
  for parte in select p from regexp_split_to_table(bloco, 'Item\s*\d\s*:', 'i') p where btrim(p, E' \n\t') <> '' loop
    parte := btrim(regexp_replace(parte, '\s+', ' ', 'g'));
    nome := btrim(split_part(parte, '|', 1));
    preco := regexp_replace(split_part(parte, '|', 2), 'R\$|\s', '', 'g');
    preco := regexp_replace(preco, '\.(?=\d{3}(\D|$))', '', 'g');   -- 1.200,00: ponto de milhar
    preco := replace(preco, '.', ',');                                  -- 12.50 digitado pela equipe
    descr := btrim(split_part(parte, '|', 3));
    if char_length(nome) not between 1 and 40 then return jsonb_build_object('resto', resto, 'itens', null, 'erro', 'nome do produto (1 a 40 letras)'); end if;
    if char_length(descr) > 80 then return jsonb_build_object('resto', resto, 'itens', null, 'erro', 'descrição do produto acima de 80 letras'); end if;
    if preco !~ '^(\d{1,6}(,\d{1,2})?)?$' then return jsonb_build_object('resto', resto, 'itens', null, 'erro', 'preço do produto "' || nome || '" inválido'); end if;
    r := r || jsonb_build_array(jsonb_build_object('nome', nome, 'descricao', descr,
           'preco', coalesce(nullif(replace(preco, ',', '.'), '')::numeric, 0)));
  end loop;
  if total > 3 or jsonb_array_length(r) <> total then
    return jsonb_build_object('resto', resto, 'itens', null, 'erro', 'produtos: no máximo 3, e todos precisam chegar');
  end if;
  return jsonb_build_object('resto', resto, 'itens', r, 'erro', null);
end $$;

-- ---------------------------------------------------------------------
-- 7. A FUNÇÃO DO MACRODROID
--    Recebe o texto cru da mensagem (POST /rest/v1/rpc/loja_mensagem, Content-Type: text/plain)
--    e devolve uma frase curta dizendo o que aconteceu (o MacroDroid pode mostrar numa notificação).
--
--    Mensagens que entende (a primeira linha decide):
--      Novo cadastro grátis ...   (a do formulário; qualquer pessoa)             -> cria
--      Atualizar cadastro         (equipe: Senha + Loja + campos que mudam)       -> altera
--      Aprovar / Ocultar / Excluir  (equipe: Senha + Loja)                        -> publica / tira do ar / apaga
--      Consultar                  (equipe: Senha, e Loja se quiser uma só)        -> responde
-- ---------------------------------------------------------------------
create or replace function public.loja_mensagem(text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  texto text := $1;
  cfg interno.config%rowtype;
  cab text; verbo text; chave_env text;
  f jsonb; val jsonb; dados jsonb; r public.lojas%rowtype;
  alvo text; n int; col text; sets text := ''; avisos text; erros text;
  novo_slug text; tel text; auto boolean; it jsonb; ind text; ind_slug text := '';
begin
  select * into cfg from interno.config limit 1;

  -- quem chama: o SQL Editor (postgres) passa; pela internet precisa da chave do MacroDroid
  if session_user not in ('postgres', 'supabase_admin') then
    chave_env := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json ->> 'x-chave';
    if cfg.chave_hash is null or chave_env is null or interno.hash(chave_env) <> cfg.chave_hash then
      return '❌ Chave inválida ou não configurada';
    end if;
  end if;
  if btrim(coalesce(texto, '')) = '' then return '❌ Mensagem vazia'; end if;

  cab := interno.sem_acento(left(split_part(replace(texto, E'\r', ''), E'\n', 1), 80));
  if cab ~ 'novo cadastro' then verbo := 'novo';
  elsif cab ~ 'atualizar' then verbo := 'atualizar';
  elsif cab ~ 'aprovar' then verbo := 'aprovar';
  elsif cab ~ 'ocultar' then verbo := 'ocultar';
  elsif cab ~ 'excluir' then verbo := 'excluir';
  elsif cab ~ 'consultar' then verbo := 'consultar';
  else return '❌ Não reconheci o comando na primeira linha'; end if;

  it := interno.itens(texto);
  f := interno.campos(it->>'resto', verbo <> 'novo');

  -- comandos da equipe pedem a senha
  if verbo <> 'novo' then
    if cfg.pin_hash is null then return '❌ Senha da equipe não configurada'; end if;
    if interno.hash(f->>'senha') <> cfg.pin_hash then return '❌ Senha incorreta'; end if;
  end if;

  val := interno.validar(f, verbo <> 'novo');
  dados := val->'dados';
  select coalesce(string_agg(x, '; '), '') into erros from jsonb_array_elements_text(val->'erros') x;
  select coalesce(string_agg(x, '; '), '') into avisos from jsonb_array_elements_text(val->'avisos') x;

  if verbo in ('novo', 'atualizar') then
    if it->>'erro' is not null then return '❌ Corrija: ' || (it->>'erro'); end if;
    if jsonb_typeof(it->'itens') = 'array' then dados := dados || jsonb_build_object('produtos', it->'itens'); end if;
  end if;

  -- ===== CRIAR =====
  if verbo = 'novo' then
    if erros <> '' then return '❌ Corrija: ' || erros; end if;
    foreach col in array array['estabelecimento','categoria','bairro','rua','telefone'] loop
      if coalesce(f->>col, '') = '' then return '❌ Falta o campo ' || col; end if;
    end loop;
    tel := dados->>'telefone';
    -- um telefone, um cadastro (proteção contra cadastros falsos repetidos). Vale também para loja pendente ou fora do ar.
    perform pg_advisory_xact_lock(hashtext(tel));           -- duas mensagens ao mesmo tempo não passam juntas
    -- celular com e sem o 9 depois do DDD é o mesmo número
    ind := regexp_replace(ltrim(regexp_replace(coalesce(f->>'telefone', ''), '\D', '', 'g'), '0'), '^55(?=\d{10,11}$)', '');
    ind := case when ind ~ '^\d\d9[6-9]\d{7}$' then left(ind, 2) || substr(ind, 4)
                when ind ~ '^\d\d[6-9]\d{7}$'  then left(ind, 2) || '9' || substr(ind, 3) end;
    select * into r from public.lojas where telefone = tel or telefone = interno.mascarar_telefone(ind) order by criada_em limit 1;
    if found then
      return '❌ Cadastro recusado: este telefone já está cadastrado em ' || r.nome || ' (' || r.slug || '). Nada foi gravado.';
    end if;
    auto := cfg.publicar_automatico;

    -- quem indicou: aceita o slug, o link da loja ou o nome exato
    ind := lower(btrim(coalesce(f->>'indicado por', '')));
    if ind <> '' then
      ind := coalesce(substring(ind from '[?&](?:p|indicadopor)=([a-z0-9-]+)'), ind);
      ind := regexp_replace(regexp_replace(ind, '/+$', ''), '^.*/', '');
      select min(slug), count(*) into ind_slug, n from public.lojas where slug = ind;
      if n = 0 then
        select min(slug), count(*) into ind_slug, n from public.lojas where interno.sem_acento(nome) = interno.sem_acento(ind);
      end if;
      if n <> 1 then ind_slug := ''; avisos := concat_ws('; ', nullif(avisos, ''), 'loja que indicou não encontrada: ' || left(ind, 40));
      end if;
    end if;
    insert into public.lojas (nome, categoria, subcategoria, bairro, rua, numero, cidade, telefone, tem_whatsapp,
                              horario, instagram, descricao, localizacao, ativa, mensagem_original, slug, produtos, indicadopor)
    values (dados->>'nome', dados->>'categoria', coalesce(dados->>'subcategoria', ''), dados->>'bairro', dados->>'rua',
            coalesce(dados->>'numero', ''), coalesce(dados->>'cidade', 'Parnamirim/RN'), tel,
            coalesce((dados->>'tem_whatsapp')::boolean, true), coalesce(dados->>'horario', ''),
            coalesce(dados->>'instagram', ''), coalesce(dados->>'descricao', ''), coalesce(dados->>'localizacao', ''),
            auto, left(texto, 2000), '', coalesce(dados->'produtos', '[]'::jsonb), ind_slug)
    returning * into r;
    return '✅ Cadastro recebido: ' || r.nome || ' (' || r.slug || ') · ' ||
           case when r.ativa then 'já no ar' else 'PENDENTE de aprovação' end ||
           ' · ' || jsonb_array_length(r.produtos) || ' produto(s)' ||
           case when ind_slug <> '' then ' · indicado por ' || ind_slug else '' end ||
           case when avisos <> '' then ' · ⚠️ ' || avisos else '' end;
  end if;

  -- ===== CONSULTAR sem loja: resumo =====
  if verbo = 'consultar' and coalesce(f->>'loja', '') = '' then
    select format('📋 %s no ar · %s pendentes%s', count(*) filter (where ativa), count(*) filter (where not ativa),
                  coalesce(' (' || (select string_agg(slug, ', ') from (select slug from public.lojas where not ativa order by criada_em limit 10) p) || ')', ''))
      into erros from public.lojas;
    return erros;
  end if;

  -- ===== daqui para baixo precisa de "Loja:" =====
  alvo := f->>'loja';
  if coalesce(alvo, '') = '' then return '❌ Informe "Loja:" (slug, telefone ou nome)'; end if;
  tel := interno.mascarar_telefone(alvo);
  select count(*) into n from public.lojas
   where slug = lower(alvo) or lower(nome) = lower(alvo) or (tel is not null and telefone = tel);
  if n = 0 then return '❌ Loja não encontrada: ' || alvo; end if;
  if n > 1 then return '❌ Mais de uma loja combina com "' || alvo || '". Use o slug.'; end if;
  select * into r from public.lojas
   where slug = lower(alvo) or lower(nome) = lower(alvo) or (tel is not null and telefone = tel);

  if verbo = 'consultar' then
    return '📋 ' || r.nome || ' (' || r.slug || ') · ' || case when r.ativa then 'NO AR' else 'FORA DO AR' end ||
           ' · ' || r.categoria || ' · ' || r.rua || ', ' || coalesce(nullif(r.numero, ''), 's/n') || ' · ' || r.bairro ||
           ' · horário: ' || coalesce(nullif(r.horario, ''), 'não informado') ||
           case when r.horario <> '' and r.horarios is null then ' (sem selo)' else '' end;
  elsif verbo = 'aprovar' then
    update public.lojas set ativa = true where slug = r.slug;
    return '✅ No ar: ' || r.nome || ' (' || r.slug || ')';
  elsif verbo = 'ocultar' then
    update public.lojas set ativa = false where slug = r.slug;
    return '✅ Fora do ar: ' || r.nome || ' (' || r.slug || '). Para voltar: Aprovar';
  elsif verbo = 'excluir' then
    delete from public.lojas where slug = r.slug;
    return '🗑️ Excluída para sempre: ' || r.nome || ' (' || r.slug || ')';
  end if;

  -- ===== ATUALIZAR =====
  if erros <> '' then return '❌ Corrija: ' || erros; end if;
  for col, novo_slug in select key, value from jsonb_each_text(dados) loop      -- colunas vêm só de interno.validar
    if col in ('nome','categoria','bairro','rua','telefone') and novo_slug = '' then return '❌ ' || col || ' não pode ficar vazio'; end if;
    sets := sets || case when sets = '' then '' else ', ' end || format('%I = %L', col, novo_slug);
  end loop;
  if sets = '' then return '❌ Nenhum campo para atualizar'; end if;
  execute format('update public.lojas set %s where slug = %L', sets, r.slug);
  return '✅ Atualizado: ' || r.nome || ' (' || r.slug || ') · ' || (select string_agg(key, ', ') from jsonb_object_keys(dados) key) ||
         case when avisos <> '' then ' · ⚠️ ' || avisos else '' end;

exception when others then
  return '❌ Erro: ' || sqlerrm;
end $$;

-- ---------------------------------------------------------------------
-- 8. Segurança
-- ---------------------------------------------------------------------
alter table public.lojas enable row level security;
revoke all on public.lojas from anon, authenticated;
-- visitantes leem só lojas ativas e só as colunas públicas (nada de mensagem_original, datas, etc.)
grant select (slug, nome, categoria, subcategoria, bairro, rua, numero, cidade, telefone, tem_whatsapp, horario, horarios,
              instagram, descricao, localizacao, slogan, imagem, pagina, ordem, gratis, produtos, destaque, parceiro) on public.lojas to anon;
drop policy if exists "visitantes leem lojas ativas" on public.lojas;
create policy "visitantes leem lojas ativas" on public.lojas for select to anon using (ativa);

-- a função do MacroDroid é a ÚNICA porta de escrita pela internet (e exige a chave)
revoke all on function public.loja_mensagem(text) from public, anon, authenticated;
grant execute on function public.loja_mensagem(text) to anon;
-- (o Table Editor e o SQL Editor do Supabase continuam funcionando: usam o papel de administrador)

-- ---------------------------------------------------------------------
-- 9. A loja que já existe (dados do loja.json dela)
-- ---------------------------------------------------------------------
insert into public.lojas (slug, nome, categoria, subcategoria, bairro, rua, numero, telefone, horario, slogan, pagina, ordem, gratis)
values ('mm-artesanato', 'MM Artesanato', 'Moda, artesanato e presentes', 'Artesanato', 'Pirangi do Norte', 'Avenida Deputado Márcio Marinho', '2271',
        'azmukpzthltbnc', 'Seg a Sex, 8h às 17h; Sáb, 8h às 12h', 'Feito à Mão com Amor', 'parceiro?p=mm-artesanato', 1, false)
on conflict (slug) do nothing;
