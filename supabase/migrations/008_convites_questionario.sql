-- Convites + questionário de primeiro acesso: cada nova usuária recebe um programa montado pelas respostas

create table public.convites (
  codigo text primary key,
  nome text,
  usado_por uuid references auth.users on delete set null,
  usado_em timestamptz,
  criado_em timestamptz not null default now()
);
alter table public.convites enable row level security; -- sem políticas: só as funções abaixo acessam

alter table public.perfil add column experiencia text, add column limitacoes text[] not null default '{}', add column tempo_treino int, add column foco text;
alter table public.programa add column dia_inicial int not null default 1;

create or replace function public.convite_valido(p_codigo text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.convites where codigo = upper(trim(p_codigo)) and usado_por is null)
$$;
revoke execute on function public.convite_valido(text) from public;
grant execute on function public.convite_valido(text) to anon, authenticated;

-- modelos de ficha: P = pernas, S = superiores
create or replace function public.fichas_modelo()
returns jsonb language sql immutable set search_path = '' as $$
select '{
 "P1":{"nome":"Pernas 1","grupos":["quadriceps","gluteos","posterior","adutores","panturrilha"],
  "itens":[["agachamento",3,12,null,null,false],["leg-press-45",3,12,null,null,false],["elevacao-pelvica",3,12,null,null,false],["mesa-flexora",3,12,null,null,false],["cadeira-adutora",3,15,null,null,false],["cadeira-abdutora",3,15,null,null,false],["panturrilha-em-pe",3,15,null,null,false],["esteira",1,null,null,10,false]]},
 "P2":{"nome":"Pernas 2","grupos":["quadriceps","gluteos","posterior","adutores","panturrilha"],
  "itens":[["elevacao-pelvica",3,12,null,null,false],["stiff-halteres",3,10,null,null,false],["cadeira-extensora",3,12,null,null,false],["gluteo-polia",3,12,null,null,true],["cadeira-adutora",3,15,null,null,false],["cadeira-abdutora",3,15,null,null,false],["panturrilha-sentada",3,15,null,null,false],["esteira",1,null,null,10,false]]},
 "P3":{"nome":"Pernas 3 · glúteos e posterior","grupos":["gluteos","posterior","adutores","panturrilha","quadriceps"],
  "itens":[["elevacao-pelvica",3,12,null,null,false],["stiff-barra",3,10,null,null,false],["agachamento-sumo",3,12,null,null,false],["cadeira-flexora",3,12,null,null,false],["gluteo-quatro-apoios",3,15,null,null,true],["cadeira-abdutora",3,15,null,null,false],["panturrilha-halter",3,15,null,null,false],["eliptico",1,null,null,10,false]]},
 "S1":{"nome":"Superiores 1","grupos":["costas","peito","ombros","biceps","triceps","abdomen"],
  "itens":[["puxada-frontal",3,12,null,null,false],["supino-maquina",3,12,null,null,false],["remada-baixa",3,12,null,null,false],["desenvolvimento-maquina",3,12,null,null,false],["rosca-direta",3,12,null,null,false],["triceps-corda",3,12,null,null,false],["abdominal",3,12,null,null,false],["prancha",3,null,20,null,false]]},
 "S2":{"nome":"Superiores 2","grupos":["costas","peito","ombros","biceps","triceps","abdomen"],
  "itens":[["remada-articulada",3,12,null,null,false],["supino-halteres",3,12,null,null,false],["elevacao-lateral",3,12,null,null,false],["rosca-martelo",3,12,null,null,false],["triceps-barra",3,12,null,null,false],["dead-bug",3,10,null,null,true],["prancha-lateral",2,null,20,null,true],["bicicleta-ergometrica",1,null,null,10,false]]},
 "S3":{"nome":"Superiores 3","grupos":["costas","peito","ombros","biceps","triceps","abdomen"],
  "itens":[["puxada-triangulo",3,12,null,null,false],["supino-smith",3,12,null,null,false],["remada-serrote",3,12,null,null,true],["desenvolvimento-halteres",3,12,null,null,false],["rosca-halteres",3,12,null,null,false],["triceps-coice",3,12,null,null,false],["abdominal-infra",3,12,null,null,false],["escalador",3,null,20,null,false]]}
}'::jsonb $$;

-- p: {convite, nome, idade, altura_cm, peso, experiencia: menos3|3a12|1a3|mais3, dias:[1..6,0],
--     foco: pernas|superiores|equilibrado, limitacoes:[...], tempo: 45|60|75, cargas:{slug: kg}}
create or replace function public.criar_programa(p jsonb)
returns uuid language plpgsql security invoker set search_path = public as $$
declare
  uid uuid := auth.uid();
  prog uuid; tr uuid; m jsonb; it jsonb;
  exp text := coalesce(nullif(p->>'experiencia', ''), 'menos3');
  nivel text; dia_ini int; peso numeric := nullif(p->>'peso', '')::numeric;
  foco text := coalesce(nullif(p->>'foco', ''), 'equilibrado');
  tempo int := coalesce(nullif(p->>'tempo', '')::int, 60);
  dias int[]; n int; i int; k int; tipo text; cp int := 0; cs int := 0; chave text;
  s int; r int; carga numeric;
begin
  if uid is null then raise exception 'não autenticado'; end if;
  perform pg_advisory_xact_lock(hashtext('programa:' || uid::text));
  select id into prog from programa where user_id = uid and ativo limit 1;
  if prog is not null then return prog; end if;

  if not public.resgatar_convite(p->>'convite') then raise exception 'convite_invalido'; end if;

  nivel := case exp when '1a3' then 'intermediario' when 'mais3' then 'avancado' else 'iniciante' end;
  dia_ini := case exp when 'menos3' then 1 when '3a12' then 15 else 29 end;

  select coalesce(array_agg(x::int order by case when x::int = 0 then 7 else x::int end), '{}')
    into dias from jsonb_array_elements_text(coalesce(p->'dias', '[]'::jsonb)) x;
  if cardinality(dias) < 2 then dias := array[1, 2, 4, 5]; end if;
  n := least(cardinality(dias), 6);

  insert into perfil (user_id, nome, idade, altura_cm, peso_inicial, nivel, dias_semana, objetivos, proteina_meta, experiencia, limitacoes, tempo_treino, foco)
  values (uid, nullif(trim(p->>'nome'), ''), nullif(p->>'idade', '')::int, nullif(p->>'altura_cm', '')::numeric, peso, nivel, n,
    array['Ganhar massa muscular'], case when peso is not null then round(peso * 1.8) else 110 end, exp,
    coalesce(array(select jsonb_array_elements_text(p->'limitacoes')), '{}'), tempo, foco)
  on conflict (user_id) do update set nome = excluded.nome, idade = excluded.idade, altura_cm = excluded.altura_cm,
    peso_inicial = excluded.peso_inicial, nivel = excluded.nivel, dias_semana = excluded.dias_semana, proteina_meta = excluded.proteina_meta,
    experiencia = excluded.experiencia, limitacoes = excluded.limitacoes, tempo_treino = excluded.tempo_treino, foco = excluded.foco;

  insert into programa (user_id, inicio, dia_inicial) values (uid, current_date, dia_ini) returning id into prog;

  for i in 1..n loop
    -- alterna pernas e superiores, começando pelo foco
    tipo := case when foco = 'superiores' then (case when i % 2 = 1 then 'S' else 'P' end) else (case when i % 2 = 1 then 'P' else 'S' end) end;
    if tipo = 'P' then cp := cp + 1; chave := 'P' || least(cp, 3); else cs := cs + 1; chave := 'S' || least(cs, 3); end if;
    m := fichas_modelo() -> chave;
    insert into treinos (user_id, programa_id, letra, nome, dia_semana, grupos, ordem)
    values (uid, prog, chr(64 + i), m->>'nome', dias[i], array(select jsonb_array_elements_text(m->'grupos')), i)
    returning id into tr;
    k := 0;
    for it in select value from jsonb_array_elements(m->'itens') loop
      k := k + 1;
      if tempo <= 45 and (it->>4) is not null then k := k - 1; continue; end if; -- treino curto: sem cardio
      s := (it->>1)::int; r := (it->>2)::int;
      if nivel <> 'iniciante' and k <= 3 and r is not null then s := 4; r := 10; end if;
      carga := nullif(p->'cargas'->>(it->>0), '')::numeric;
      insert into treino_exercicios (user_id, treino_id, exercicio_id, ordem, series, reps, tempo_s, duracao_min, por_lado, carga_alvo)
      select uid, tr, x.id, k, s, r, (it->>3)::int, (it->>4)::int, (it->>5)::boolean, carga
      from exercicios x where x.slug = it->>0;
    end loop;
  end loop;
  return prog;
end $$;

-- marca o convite como usado pela usuária logada (security definer: a tabela não é visível às usuárias)
create or replace function public.resgatar_convite(p_codigo text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare ok boolean;
begin
  update public.convites set usado_por = auth.uid(), usado_em = now()
   where codigo = upper(trim(coalesce(p_codigo, ''))) and (usado_por is null or usado_por = auth.uid())
  returning true into ok;
  return coalesce(ok, false);
end $$;
revoke execute on function public.resgatar_convite(text) from public, anon;
grant execute on function public.resgatar_convite(text) to authenticated;
revoke execute on function public.criar_programa(jsonb) from public, anon;
grant execute on function public.criar_programa(jsonb) to authenticated;

-- o programa padrão sem convite deixa de ser criado pelo app
revoke execute on function public.criar_programa_inicial(date) from authenticated;
