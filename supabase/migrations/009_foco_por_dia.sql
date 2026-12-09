-- Foco por dia: o app manda os treinos já montados (grupos escolhidos + exercícios revisados)
alter table public.sessao_exercicios add column pulado boolean not null default false;

create or replace function public.criar_programa(p jsonb)
returns uuid language plpgsql security invoker set search_path = public as $$
declare
  uid uuid := auth.uid();
  prog uuid; tr uuid; t jsonb; it jsonb;
  exp text := coalesce(nullif(p->>'experiencia', ''), 'menos3');
  nivel text; dia_ini int; peso numeric := nullif(p->>'peso', '')::numeric;
  i int := 0; k int;
begin
  if uid is null then raise exception 'não autenticado'; end if;
  perform pg_advisory_xact_lock(hashtext('programa:' || uid::text));
  select id into prog from programa where user_id = uid and ativo limit 1;
  if prog is not null then return prog; end if;
  if jsonb_array_length(coalesce(p->'treinos', '[]'::jsonb)) < 1 then raise exception 'sem_treinos'; end if;
  if not public.resgatar_convite(p->>'convite') then raise exception 'convite_invalido'; end if;

  nivel := case exp when '1a3' then 'intermediario' when 'mais3' then 'avancado' else 'iniciante' end;
  dia_ini := case exp when 'menos3' then 1 when '3a12' then 15 else 29 end;

  insert into perfil (user_id, nome, idade, altura_cm, peso_inicial, nivel, dias_semana, objetivos, proteina_meta, experiencia, limitacoes, tempo_treino, foco)
  values (uid, nullif(trim(p->>'nome'), ''), nullif(p->>'idade', '')::int, nullif(p->>'altura_cm', '')::numeric, peso, nivel,
    jsonb_array_length(p->'treinos'), array['Ganhar massa muscular'], case when peso is not null then round(peso * 1.8) else 110 end, exp,
    coalesce(array(select jsonb_array_elements_text(p->'limitacoes')), '{}'), nullif(p->>'tempo', '')::int, 'por_dia')
  on conflict (user_id) do update set nome = excluded.nome, idade = excluded.idade, altura_cm = excluded.altura_cm,
    peso_inicial = excluded.peso_inicial, nivel = excluded.nivel, dias_semana = excluded.dias_semana, proteina_meta = excluded.proteina_meta,
    experiencia = excluded.experiencia, limitacoes = excluded.limitacoes, tempo_treino = excluded.tempo_treino, foco = excluded.foco;

  insert into programa (user_id, inicio, dia_inicial) values (uid, current_date, dia_ini) returning id into prog;

  for t in select value from jsonb_array_elements(p->'treinos') loop
    i := i + 1;
    exit when i > 7;
    insert into treinos (user_id, programa_id, letra, nome, dia_semana, grupos, ordem)
    values (uid, prog, chr(64 + i), left(coalesce(nullif(t->>'nome', ''), 'Treino ' || chr(64 + i)), 80), (t->>'dia')::int % 7,
      coalesce(array(select jsonb_array_elements_text(t->'grupos')), '{}'), i)
    returning id into tr;
    k := 0;
    for it in select value from jsonb_array_elements(coalesce(t->'itens', '[]'::jsonb)) loop
      k := k + 1;
      exit when k > 15;
      insert into treino_exercicios (user_id, treino_id, exercicio_id, ordem, series, reps, tempo_s, duracao_min, por_lado, carga_alvo)
      select uid, tr, x.id, k, greatest(1, least(coalesce((it->>'series')::int, 3), 8)), nullif(it->>'reps', '')::int,
        nullif(it->>'tempo_s', '')::int, nullif(it->>'duracao_min', '')::int, coalesce((it->>'por_lado')::boolean, false), nullif(it->>'carga_alvo', '')::numeric
      from exercicios x where x.slug = it->>'slug' and x.user_id is null;
    end loop;
  end loop;
  return prog;
end $$;
revoke execute on function public.criar_programa(jsonb) from public, anon;
grant execute on function public.criar_programa(jsonb) to authenticated;
