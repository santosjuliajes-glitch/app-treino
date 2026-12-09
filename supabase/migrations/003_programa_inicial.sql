-- Cria perfil, programa de 90 dias e as fichas A–D para a usuária logada (idempotente)
create or replace function public.criar_programa_inicial(p_inicio date default current_date)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  prog uuid;
  tr uuid;
  f record;
  e record;
  i int;
begin
  if uid is null then raise exception 'não autenticado'; end if;
  select id into prog from programa where user_id = uid and ativo limit 1;
  if prog is not null then return prog; end if;

  insert into perfil (user_id, idade, altura_cm, peso_inicial, nivel, dias_semana, objetivos, proteina_meta)
  values (uid, 24, 180, 64, 'iniciante', 4,
    array['Ganhar massa muscular','Desenvolver pernas e glúteos','Fortalecer braços, costas e abdômen','Reduzir gordura abdominal'], 115)
  on conflict (user_id) do nothing;

  insert into programa (user_id, inicio) values (uid, p_inicio) returning id into prog;

  for f in select * from (values
    ('A','Glúteos e quadríceps',1,array['quadriceps','gluteos','panturrilha'],1,
      '[["agachamento",3,12,null,null,false],["leg-press-45",3,12,null,null,false],["cadeira-extensora",3,12,null,null,false],["elevacao-pelvica",3,12,null,null,false],["cadeira-abdutora",3,15,null,null,false],["panturrilha-sentada",3,15,null,null,false],["esteira",1,null,null,10,false]]'::jsonb),
    ('B','Costas, bíceps e abdômen',2,array['costas','biceps','abdomen'],2,
      '[["puxada-frontal",3,12,null,null,false],["remada-baixa",3,12,null,null,false],["remada-articulada",3,12,null,null,false],["rosca-direta",3,12,null,null,false],["rosca-martelo",2,12,null,null,false],["abdominal",3,12,null,null,false],["prancha",3,null,20,null,false],["bicicleta-ergometrica",1,null,null,10,false]]'::jsonb),
    ('C','Glúteos e posterior de coxa',4,array['gluteos','posterior','panturrilha'],3,
      '[["elevacao-pelvica",3,12,null,null,false],["stiff-halteres",3,10,null,null,false],["mesa-flexora",3,12,null,null,false],["gluteo-polia",3,12,null,null,true],["cadeira-abdutora",3,15,null,null,false],["panturrilha-em-pe",3,15,null,null,false],["esteira",1,null,null,10,false]]'::jsonb),
    ('D','Peito, ombros, tríceps e abdômen',5,array['peito','ombros','triceps','abdomen'],4,
      '[["supino-maquina",3,12,null,null,false],["desenvolvimento-maquina",3,12,null,null,false],["elevacao-lateral",3,12,null,null,false],["triceps-corda",3,12,null,null,false],["triceps-barra",2,12,null,null,false],["dead-bug",3,10,null,null,true],["prancha-lateral",2,null,20,null,true],["esteira",1,null,null,15,false]]'::jsonb)
  ) as v(letra,nome,dia,grupos,ordem,itens) loop
    insert into treinos (user_id, programa_id, letra, nome, dia_semana, grupos, ordem)
    values (uid, prog, f.letra, f.nome, f.dia, f.grupos, f.ordem) returning id into tr;
    i := 0;
    for e in select value as it from jsonb_array_elements(f.itens) loop
      i := i + 1;
      insert into treino_exercicios (user_id, treino_id, exercicio_id, ordem, series, reps, tempo_s, duracao_min, por_lado)
      select uid, tr, x.id, i, (e.it->>1)::int, (e.it->>2)::int, (e.it->>3)::int, (e.it->>4)::int, (e.it->>5)::boolean
      from exercicios x where x.slug = e.it->>0;
    end loop;
  end loop;
  return prog;
end $$;

revoke execute on function public.criar_programa_inicial(date) from public, anon;
grant execute on function public.criar_programa_inicial(date) to authenticated;

