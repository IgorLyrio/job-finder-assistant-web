/*
 * Job Finder Assistant (web) — estrutura do banco de dados
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Sumário
 *   1. Planos de assinatura
 *   2. Perfis dos candidatos
 *   3. Famílias de vagas
 *   4. Vagas coletadas
 *   5. Entregas (vagas enviadas ao candidato)
 *   6. Candidaturas (acompanhamento feito pelo candidato)
 *   7. Buscas manuais (controle de frequência)
 *   8. Funções de apoio ao painel
 *   9. Segurança por usuário (RLS)
 *  10. Permissões de acesso pela API
 */

/* =========================================================
   1. Planos de assinatura
   ========================================================= */

create table public.planos (
  id text primary key,
  nome text not null,
  preco_centavos integer not null default 0,
  envios_por_dia_por_familia integer not null,
  max_familias integer not null default 3,
  disponivel boolean not null default false,
  ordem integer not null default 0
);

comment on table public.planos is
  'Planos de uso. Planos com disponivel = false aparecem como "em breve".';

insert into public.planos
  (id, nome, preco_centavos, envios_por_dia_por_familia, max_familias, disponivel, ordem)
values
  ('gratuito', 'Gratuito', 0, 3, 3, true, 1),
  ('essencial', 'Essencial', 2500, 9, 3, false, 2),
  ('profissional', 'Profissional', 5000, 20, 3, false, 3);

/* =========================================================
   2. Perfis dos candidatos
   As seções seguem as mesmas perguntas do profile_truth.md.
   ========================================================= */

create table public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,

  -- Identidade profissional
  nome text,
  senioridade_e_areas text,
  direcao_de_carreira jsonb not null default '[]'::jsonb, -- [{ area, cargos }]
  modalidades text[] not null default '{}',               -- remoto, hibrido, presencial
  cidade_hibrido text,
  disponibilidade text,
  estrutura_home_office text,

  -- Contato (só o que pode aparecer no currículo)
  contato jsonb not null default '{}'::jsonb, -- { email, telefone, cidade, uf, linkedin, portfolio }

  -- Seções detalhadas
  experiencias jsonb not null default '[]'::jsonb,
  formacao jsonb not null default '[]'::jsonb,
  certificacoes jsonb not null default '[]'::jsonb,
  competencias jsonb not null default
    '{"domino": [], "uso": [], "estudei": [], "outras": []}'::jsonb,
  projetos jsonb not null default '[]'::jsonb,
  idiomas jsonb not null default '[]'::jsonb,
  lacunas text[] not null default '{}',
  regras_de_comunicacao jsonb not null default
    '{"nunca_incluir": [], "nunca_citar": [], "nunca_afirmar": []}'::jsonb,
  adendos jsonb not null default '[]'::jsonb, -- [{ data, texto }]

  -- Vagas que o candidato não quer receber (equivale ao vagas_excluidas.md)
  exclusoes jsonb not null default '{"empresas": [], "palavras": []}'::jsonb,

  -- Preferências e plano
  receber_email boolean not null default true,
  plano_id text not null default 'gratuito' references public.planos (id),
  perfil_completo boolean not null default false,
  ultima_busca_automatica date, -- dia da última busca agendada (processamento em lotes)
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Cria o perfil vazio assim que a conta é criada.
create function public.criar_perfil_ao_cadastrar()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.perfis (id, contato)
  values (new.id, jsonb_build_object('email', new.email));

  return new;
end;
$$;

create trigger ao_criar_usuario
  after insert on auth.users
  for each row execute function public.criar_perfil_ao_cadastrar();

-- Mantém a data de atualização sempre correta.
create function public.marcar_atualizacao()
returns trigger
language plpgsql
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

create trigger perfis_atualizado_em
  before update on public.perfis
  for each row execute function public.marcar_atualizacao();

-- O candidato não pode trocar o próprio plano editando o perfil:
-- a troca passa pela função assinar_plano, que valida o pagamento.
create function public.proteger_plano()
returns trigger
language plpgsql
as $$
begin
  if new.plano_id is distinct from old.plano_id
     and coalesce(current_setting('jfa.trocando_plano', true), '') <> 'sim' then
    raise exception 'O plano só pode ser alterado pela assinatura.'
      using errcode = 'P0001', hint = 'plano_protegido';
  end if;

  return new;
end;
$$;

create trigger perfis_proteger_plano
  before update on public.perfis
  for each row execute function public.proteger_plano();

/* =========================================================
   3. Famílias de vagas
   Cada família é uma área de busca (ex.: Atendimento, Desenvolvimento).
   ========================================================= */

create table public.familias (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  nome text not null,
  termos_de_busca text[] not null default '{}',  -- cargos a procurar
  palavras_chave text[] not null default '{}',   -- competências que a vaga deve citar
  modalidades text[] not null default '{remoto}',
  localidade text,
  nivel text,                                     -- estagio, junior, pleno...
  idiomas_da_vaga text[] not null default '{pt}',
  -- Fontes automáticas (gupy, jobgether, remotive, jobicy) e
  -- sites com link de busca pronto (linkedin, infojobs, programathor, indeed).
  fontes text[] not null default '{gupy,jobgether,remotive,jobicy,linkedin,infojobs,programathor}',
  pontuacao_minima integer not null default 40 check (pontuacao_minima between 0 and 100),
  ativa boolean not null default true,
  criado_em timestamptz not null default now()
);

create index familias_usuario on public.familias (usuario_id);

-- Impede cadastrar mais famílias do que o plano permite.
create function public.validar_limite_de_familias()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  limite integer;
  total integer;
begin
  select planos.max_familias
    into limite
    from public.perfis
    join public.planos on planos.id = perfis.plano_id
   where perfis.id = new.usuario_id;

  select count(*)
    into total
    from public.familias
   where usuario_id = new.usuario_id;

  if total >= limite then
    raise exception 'Seu plano permite até % famílias de vagas.', limite
      using errcode = 'P0001', hint = 'limite_familias';
  end if;

  return new;
end;
$$;

create trigger familias_limite
  before insert on public.familias
  for each row execute function public.validar_limite_de_familias();

/* =========================================================
   4. Vagas coletadas
   Dados públicos das fontes, compartilhados entre os usuários.
   ========================================================= */

create table public.vagas (
  id uuid primary key default gen_random_uuid(),
  fonte text not null,
  id_externo text not null,
  titulo text not null,
  empresa text,
  local text,
  modalidade text,        -- remoto, hibrido, presencial ou null
  url text not null,
  descricao text,
  publicada_em timestamptz,
  coletada_em timestamptz not null default now(),
  unique (fonte, id_externo)
);

create index vagas_publicada_em on public.vagas (publicada_em desc);

/* =========================================================
   5. Entregas
   Cada linha é uma vaga liberada no painel e enviada por e-mail.
   O limite diário por família é garantido aqui, no banco.
   ========================================================= */

create table public.entregas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  familia_id uuid not null references public.familias (id) on delete cascade,
  vaga_id uuid not null references public.vagas (id) on delete cascade,

  -- Revisão de cobertura
  pontuacao integer not null check (pontuacao between 0 and 100),
  metodo text not null check (metodo in ('ia', 'palavras_chave')),
  cobertura_forte jsonb not null default '[]'::jsonb,   -- [{ requisito, evidencia }]
  cobertura_parcial jsonb not null default '[]'::jsonb, -- [{ requisito, evidencia }]
  lacunas jsonb not null default '[]'::jsonb,           -- [requisito]
  resumo text,

  dia date not null default (now() at time zone 'America/Sao_Paulo')::date,
  entregue_em timestamptz not null default now(),
  email_enviado boolean not null default false,
  unique (familia_id, vaga_id)
);

create index entregas_usuario_dia on public.entregas (usuario_id, dia);

-- Garante o limite de envios por dia por família, conforme o plano.
create function public.validar_limite_de_envios()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  limite integer;
  total_hoje integer;
begin
  select planos.envios_por_dia_por_familia
    into limite
    from public.perfis
    join public.planos on planos.id = perfis.plano_id
   where perfis.id = new.usuario_id;

  -- Trava a família para que duas buscas simultâneas não passem do limite.
  perform 1 from public.familias where id = new.familia_id for update;

  select count(*)
    into total_hoje
    from public.entregas
   where familia_id = new.familia_id
     and dia = new.dia;

  if total_hoje >= limite then
    raise exception 'Limite de % envios por dia nesta família atingido.', limite
      using errcode = 'P0001', hint = 'limite_envios';
  end if;

  return new;
end;
$$;

create trigger entregas_limite
  before insert on public.entregas
  for each row execute function public.validar_limite_de_envios();

/* =========================================================
   6. Candidaturas
   O candidato se candidata por conta própria e registra aqui.
   ========================================================= */

create table public.candidaturas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  entrega_id uuid references public.entregas (id) on delete set null,
  titulo text not null,
  empresa text,
  url text,
  status text not null default 'salva'
    check (status in ('salva', 'candidatei', 'entrevista', 'proposta', 'recusada', 'encerrada')),
  proximo_passo text,
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index candidaturas_usuario on public.candidaturas (usuario_id);

create trigger candidaturas_atualizado_em
  before update on public.candidaturas
  for each row execute function public.marcar_atualizacao();

/* =========================================================
   7. Buscas manuais
   Registra quando o candidato pede "buscar agora", para limitar a frequência.
   ========================================================= */

create table public.buscas_manuais (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  feita_em timestamptz not null default now()
);

create index buscas_manuais_usuario on public.buscas_manuais (usuario_id, feita_em desc);

-- Cache das consultas às fontes, reaproveitado entre todos os usuários.
-- Evita repetir a mesma busca e respeita o limite de uso de cada fonte.
create table public.cache_de_fontes (
  chave text primary key,          -- fonte + termo + filtros
  vagas jsonb not null,
  buscado_em timestamptz not null default now()
);

/* =========================================================
   8. Funções de apoio ao painel
   ========================================================= */

-- Quantos envios restam hoje em cada família do usuário logado.
create function public.envios_restantes_hoje()
returns table (familia_id uuid, nome text, limite integer, usados integer, restantes integer)
language sql
stable
security definer
set search_path = public
as $$
  select
    familias.id,
    familias.nome,
    planos.envios_por_dia_por_familia,
    count(entregas.id)::integer,
    greatest(planos.envios_por_dia_por_familia - count(entregas.id)::integer, 0)
  from public.familias
  join public.perfis on perfis.id = familias.usuario_id
  join public.planos on planos.id = perfis.plano_id
  left join public.entregas
    on entregas.familia_id = familias.id
   and entregas.dia = (now() at time zone 'America/Sao_Paulo')::date
  where familias.usuario_id = auth.uid()
  group by familias.id, familias.nome, planos.envios_por_dia_por_familia
  order by familias.criado_em;
$$;

-- Troca de plano. Os planos pagos já estão validados, mas ficam
-- bloqueados como "em breve" até o pagamento ser integrado.
create function public.assinar_plano(plano_escolhido text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  plano record;
begin
  if auth.uid() is null then
    raise exception 'É preciso entrar na conta para assinar um plano.'
      using errcode = 'P0001', hint = 'sem_login';
  end if;

  select * into plano from public.planos where id = plano_escolhido;

  if not found then
    raise exception 'Plano inexistente.'
      using errcode = 'P0001', hint = 'plano_inexistente';
  end if;

  if not plano.disponivel then
    raise exception 'O plano % estará disponível em breve.', plano.nome
      using errcode = 'P0001', hint = 'em_breve';
  end if;

  if plano.preco_centavos > 0 then
    -- Ponto de integração futura com o meio de pagamento.
    raise exception 'Pagamento ainda não configurado.'
      using errcode = 'P0001', hint = 'pagamento_pendente';
  end if;

  perform set_config('jfa.trocando_plano', 'sim', true);

  update public.perfis
     set plano_id = plano.id
   where id = auth.uid();

  return plano.id;
end;
$$;

/* =========================================================
   9. Segurança por usuário (RLS)
   Cada candidato só enxerga e altera os próprios dados.
   Entregas e vagas são gravadas apenas pelo servidor (service role).
   ========================================================= */

alter table public.planos enable row level security;
alter table public.perfis enable row level security;
alter table public.familias enable row level security;
alter table public.vagas enable row level security;
alter table public.entregas enable row level security;
alter table public.candidaturas enable row level security;
alter table public.buscas_manuais enable row level security;
alter table public.cache_de_fontes enable row level security; -- sem políticas: só o servidor acessa

-- Planos: qualquer pessoa pode ler (página de preços).
create policy "planos: leitura pública"
  on public.planos for select
  using (true);

-- Perfis
create policy "perfis: ler o próprio"
  on public.perfis for select
  using (id = auth.uid());

create policy "perfis: editar o próprio"
  on public.perfis for update
  using (id = auth.uid())
  with check (id = auth.uid());

-- Famílias
create policy "familias: ler as próprias"
  on public.familias for select
  using (usuario_id = auth.uid());

create policy "familias: criar as próprias"
  on public.familias for insert
  with check (usuario_id = auth.uid());

create policy "familias: editar as próprias"
  on public.familias for update
  using (usuario_id = auth.uid())
  with check (usuario_id = auth.uid());

create policy "familias: apagar as próprias"
  on public.familias for delete
  using (usuario_id = auth.uid());

-- Vagas: o usuário lê as vagas que foram entregues a ele.
create policy "vagas: ler as entregues"
  on public.vagas for select
  using (
    exists (
      select 1
        from public.entregas
       where entregas.vaga_id = vagas.id
         and entregas.usuario_id = auth.uid()
    )
  );

-- Entregas: só leitura para o usuário.
create policy "entregas: ler as próprias"
  on public.entregas for select
  using (usuario_id = auth.uid());

-- Candidaturas: controle total sobre as próprias.
create policy "candidaturas: ler as próprias"
  on public.candidaturas for select
  using (usuario_id = auth.uid());

create policy "candidaturas: criar as próprias"
  on public.candidaturas for insert
  with check (usuario_id = auth.uid());

create policy "candidaturas: editar as próprias"
  on public.candidaturas for update
  using (usuario_id = auth.uid())
  with check (usuario_id = auth.uid());

create policy "candidaturas: apagar as próprias"
  on public.candidaturas for delete
  using (usuario_id = auth.uid());

-- Buscas manuais: só leitura (o servidor registra).
create policy "buscas_manuais: ler as próprias"
  on public.buscas_manuais for select
  using (usuario_id = auth.uid());

/* =========================================================
   10. Permissões de acesso pela API
   O projeto não expõe tabelas novas automaticamente; aqui cada
   papel recebe só o que o site precisa. As regras de RLS acima
   continuam limitando cada usuário aos próprios dados.
     anon           visitante sem login
     authenticated  candidato logado
     service_role   função do servidor (busca e envio de vagas)
   ========================================================= */

grant usage on schema public to anon, authenticated, service_role;

-- Visitante: só a tabela de planos (página de preços).
grant select on public.planos to anon;

-- Candidato logado.
grant select on public.planos to authenticated;
grant select, update on public.perfis to authenticated;
grant select, insert, update, delete on public.familias to authenticated;
grant select, insert, update, delete on public.candidaturas to authenticated;
grant select on public.vagas, public.entregas, public.buscas_manuais to authenticated;

revoke execute on function public.envios_restantes_hoje() from public, anon;
revoke execute on function public.assinar_plano(text) from public, anon;
grant execute on function public.envios_restantes_hoje() to authenticated;
grant execute on function public.assinar_plano(text) to authenticated;

-- Servidor: acesso completo às tabelas.
grant all on all tables in schema public to service_role;
grant usage on all sequences in schema public to service_role;
