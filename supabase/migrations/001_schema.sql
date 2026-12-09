-- Catálogo de exercícios (globais: user_id nulo; personalizados: user_id do dono)
create table public.exercicios (
  id uuid primary key default gen_random_uuid(),
  slug text unique,
  user_id uuid references auth.users on delete cascade,
  nome text not null,
  grupos text[] not null default '{}',
  tipo text not null default 'forca' check (tipo in ('forca','tempo','cardio')),
  como text[] not null default '{}',
  erros text[] not null default '{}',
  midia text[] not null default '{}',
  midia_credito text,
  alternativas text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table public.perfil (
  user_id uuid primary key references auth.users on delete cascade default auth.uid(),
  nome text,
  idade int, altura_cm numeric, peso_inicial numeric,
  nivel text default 'iniciante',
  dias_semana int default 4,
  objetivos text[] default '{}',
  proteina_meta int default 115,
  agua_meta_ml int default 2500,
  descanso_padrao int default 90 check (descanso_padrao between 60 and 120),
  created_at timestamptz default now()
);

create table public.programa (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  inicio date not null default current_date,
  duracao_dias int not null default 90,
  ativo boolean not null default true,
  created_at timestamptz default now()
);

create table public.treinos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  programa_id uuid not null references public.programa on delete cascade,
  letra text not null,
  nome text not null,
  dia_semana int not null check (dia_semana between 0 and 6),
  grupos text[] not null default '{}',
  ordem int not null default 0
);

create table public.treino_exercicios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  treino_id uuid not null references public.treinos on delete cascade,
  exercicio_id uuid not null references public.exercicios,
  ordem int not null default 0,
  series int not null default 3,
  reps int,
  tempo_s int,
  duracao_min int,
  por_lado boolean not null default false,
  descanso_s int,
  carga_alvo numeric
);

create table public.sessoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  treino_id uuid not null references public.treinos on delete cascade,
  data date not null,
  status text not null default 'planejada' check (status in ('planejada','em_andamento','concluida','falta')),
  remarcada_de date,
  concluida_em timestamptz,
  obs text,
  created_at timestamptz default now()
);
create index on public.sessoes (user_id, data);

-- exercício efetivamente feito na sessão (permite trocar só naquele dia)
create table public.sessao_exercicios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  sessao_id uuid not null references public.sessoes on delete cascade,
  treino_exercicio_id uuid not null references public.treino_exercicios on delete cascade,
  exercicio_id uuid not null references public.exercicios,
  concluido boolean not null default false,
  unique (sessao_id, treino_exercicio_id)
);

create table public.series_registradas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  sessao_id uuid not null references public.sessoes on delete cascade,
  treino_exercicio_id uuid references public.treino_exercicios on delete set null,
  exercicio_id uuid not null references public.exercicios,
  serie int not null,
  carga numeric,
  reps int,
  tempo_s int,
  rpe int check (rpe between 1 and 10),
  execucao text check (execucao in ('boa','regular','ruim')),
  dor boolean not null default false,
  created_at timestamptz default now(),
  unique (sessao_id, exercicio_id, serie)
);
create index on public.series_registradas (user_id, exercicio_id, created_at desc);

create table public.sugestoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  exercicio_id uuid not null references public.exercicios,
  treino_exercicio_id uuid references public.treino_exercicios on delete cascade,
  sessao_id uuid references public.sessoes on delete cascade,
  tipo text not null check (tipo in ('aumentar','manter','reduzir','trocar')),
  carga_atual numeric,
  carga_sugerida numeric,
  motivo text,
  status text not null default 'pendente' check (status in ('pendente','aceita','recusada')),
  created_at timestamptz default now(),
  unique (sessao_id, exercicio_id)
);

create table public.medidas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  data date not null default current_date,
  peso numeric, cintura numeric, abdomen numeric, quadril numeric,
  gluteos numeric, coxas numeric, bracos numeric,
  created_at timestamptz default now()
);

create table public.fotos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  data date not null default current_date,
  angulo text not null default 'frente' check (angulo in ('frente','lado','costas')),
  path text not null,
  created_at timestamptz default now()
);

create table public.habitos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  data date not null default current_date,
  agua_ml int, sono_h numeric, disposicao int check (disposicao between 1 and 5),
  dor int check (dor between 0 and 10), dor_local text, proteina_g int,
  unique (user_id, data)
);

create table public.metas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  titulo text not null,
  prazo date,
  concluida boolean not null default false,
  created_at timestamptz default now()
);

create table public.conquistas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  codigo text not null,
  titulo text not null,
  data timestamptz not null default now(),
  unique (user_id, codigo)
);

create table public.midias_usuario (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  exercicio_id uuid not null references public.exercicios on delete cascade,
  path text not null,
  tipo text not null default 'imagem',
  created_at timestamptz default now()
);

-- RLS
alter table public.exercicios enable row level security;
create policy exercicios_ler on public.exercicios for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));
create policy exercicios_inserir on public.exercicios for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy exercicios_alterar on public.exercicios for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy exercicios_excluir on public.exercicios for delete to authenticated
  using (user_id = (select auth.uid()));

do $$
declare t text;
begin
  foreach t in array array['perfil','programa','treinos','treino_exercicios','sessoes','sessao_exercicios',
    'series_registradas','sugestoes','medidas','fotos','habitos','metas','conquistas','midias_usuario'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy dono on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- índices de FKs
create index on public.treinos (programa_id);
create index on public.treino_exercicios (treino_id);
create index on public.treino_exercicios (exercicio_id);
create index on public.sessoes (treino_id);
create index on public.sessao_exercicios (treino_exercicio_id);
create index on public.sessao_exercicios (exercicio_id);
create index on public.series_registradas (sessao_id);
create index on public.series_registradas (treino_exercicio_id);
create index on public.series_registradas (exercicio_id);
create index on public.sugestoes (exercicio_id);
create index on public.sugestoes (treino_exercicio_id);
create index on public.sugestoes (user_id);
create index on public.programa (user_id);
create index on public.treinos (user_id);
create index on public.treino_exercicios (user_id);
create index on public.sessao_exercicios (user_id);
create index on public.medidas (user_id, data);
create index on public.fotos (user_id, data);
create index on public.metas (user_id);
create index on public.midias_usuario (user_id);
create index on public.midias_usuario (exercicio_id);
create index on public.exercicios (user_id);

-- Armazenamento privado: fotos de progresso e mídias enviadas
insert into storage.buckets (id, name, public) values ('fotos','fotos',false), ('midias','midias',false);
create policy fotos_dono on storage.objects for all to authenticated
  using (bucket_id in ('fotos','midias') and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id in ('fotos','midias') and (storage.foldername(name))[1] = (select auth.uid())::text);
