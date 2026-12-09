-- Divisão pernas / superiores (4x por semana: Pernas 1, Superiores 1, Pernas 2, Superiores 2)

insert into public.exercicios (slug,nome,grupos,tipo,como,erros,midia,midia_credito,alternativas) values
('cadeira-adutora','Cadeira adutora',array['Adutores'],'forca',
  array['Costas apoiadas, almofadas na parte de dentro dos joelhos.','Feche as pernas com controle e segure 1 segundo.','Volte devagar até sentir alongar a parte interna da coxa.'],
  array['Abrir demais as pernas na volta','Fechar com tranco','Tirar o quadril do banco'],
  array['/midia/cadeira-adutora/0.webp','/midia/cadeira-adutora/1.webp'],'Free Exercise DB (domínio público)',array['aducao-elastico','agachamento-sumo']),
('aducao-elastico','Adução de quadril com elástico',array['Adutores'],'forca',
  array['Elástico preso de lado, na altura do tornozelo da perna de dentro.','Puxe a perna cruzando em frente à outra, sem girar o tronco.','Volte devagar e troque de lado.'],
  array['Inclinar o tronco','Usar impulso'],
  array['/midia/aducao-elastico/0.webp','/midia/aducao-elastico/1.webp'],'Free Exercise DB (domínio público)',array['cadeira-adutora','agachamento-sumo']),
('agachamento-sumo','Agachamento sumô com halter',array['Adutores','Glúteos','Quadríceps'],'forca',
  array['Pés bem afastados, pontas para fora, halter seguro entre as pernas.','Desça mantendo o tronco ereto e os joelhos na direção dos pés.','Suba contraindo glúteos e parte interna da coxa.'],
  array['Joelhos para dentro','Tronco caindo para frente'],
  array['/midia/agachamento-sumo/0.webp','/midia/agachamento-sumo/1.webp'],'Free Exercise DB (domínio público)',array['cadeira-adutora','aducao-elastico'])
on conflict (slug) do nothing;

-- fichas padrão: [letra, nome, dia_semana, grupos, ordem, itens[slug, séries, reps, segundos, minutos, por_lado]]
create or replace function public.fichas_padrao()
returns jsonb language sql immutable set search_path = '' as $$
select '[
 {"letra":"A","nome":"Pernas 1","dia":1,"ordem":1,"grupos":["quadriceps","gluteos","posterior","adutores","panturrilha"],
  "itens":[["agachamento",3,12,null,null,false],["leg-press-45",3,12,null,null,false],["elevacao-pelvica",3,12,null,null,false],["mesa-flexora",3,12,null,null,false],["cadeira-adutora",3,15,null,null,false],["cadeira-abdutora",3,15,null,null,false],["panturrilha-em-pe",3,15,null,null,false],["esteira",1,null,null,10,false]]},
 {"letra":"B","nome":"Superiores 1","dia":2,"ordem":2,"grupos":["costas","peito","ombros","biceps","triceps","abdomen"],
  "itens":[["puxada-frontal",3,12,null,null,false],["supino-maquina",3,12,null,null,false],["remada-baixa",3,12,null,null,false],["desenvolvimento-maquina",3,12,null,null,false],["rosca-direta",3,12,null,null,false],["triceps-corda",3,12,null,null,false],["abdominal",3,12,null,null,false],["prancha",3,null,20,null,false]]},
 {"letra":"C","nome":"Pernas 2","dia":4,"ordem":3,"grupos":["quadriceps","gluteos","posterior","adutores","panturrilha"],
  "itens":[["elevacao-pelvica",3,12,null,null,false],["stiff-halteres",3,10,null,null,false],["cadeira-extensora",3,12,null,null,false],["gluteo-polia",3,12,null,null,true],["cadeira-adutora",3,15,null,null,false],["cadeira-abdutora",3,15,null,null,false],["panturrilha-sentada",3,15,null,null,false],["esteira",1,null,null,10,false]]},
 {"letra":"D","nome":"Superiores 2","dia":5,"ordem":4,"grupos":["costas","peito","ombros","biceps","triceps","abdomen"],
  "itens":[["remada-articulada",3,12,null,null,false],["supino-halteres",3,12,null,null,false],["elevacao-lateral",3,12,null,null,false],["rosca-martelo",3,12,null,null,false],["triceps-barra",3,12,null,null,false],["dead-bug",3,10,null,null,true],["prancha-lateral",2,null,20,null,true],["bicicleta-ergometrica",1,null,null,10,false]]}
]'::jsonb $$;

create or replace function public.preencher_ficha(p_treino uuid, p_uid uuid, p_itens jsonb)
returns void language plpgsql security invoker set search_path = public as $$
declare e record; i int := 0;
begin
  for e in select value as it from jsonb_array_elements(p_itens) loop
    i := i + 1;
    insert into treino_exercicios (user_id, treino_id, exercicio_id, ordem, series, reps, tempo_s, duracao_min, por_lado)
    select p_uid, p_treino, x.id, i, (e.it->>1)::int, (e.it->>2)::int, (e.it->>3)::int, (e.it->>4)::int, (e.it->>5)::boolean
    from exercicios x where x.slug = e.it->>0;
  end loop;
end $$;

create or replace function public.criar_programa_inicial(p_inicio date default current_date)
returns uuid language plpgsql security invoker set search_path = public as $$
declare uid uuid := auth.uid(); prog uuid; tr uuid; f jsonb;
begin
  if uid is null then raise exception 'não autenticado'; end if;
  perform pg_advisory_xact_lock(hashtext('programa:' || uid::text));
  select id into prog from programa where user_id = uid and ativo limit 1;
  if prog is not null then return prog; end if;
  insert into perfil (user_id, idade, altura_cm, peso_inicial, nivel, dias_semana, objetivos, proteina_meta)
  values (uid, 24, 180, 64, 'iniciante', 4,
    array['Ganhar massa muscular','Desenvolver pernas e glúteos','Fortalecer braços, costas e abdômen','Reduzir gordura abdominal'], 115)
  on conflict (user_id) do nothing;
  insert into programa (user_id, inicio) values (uid, p_inicio) returning id into prog;
  for f in select * from jsonb_array_elements(fichas_padrao()) loop
    insert into treinos (user_id, programa_id, letra, nome, dia_semana, grupos, ordem)
    values (uid, prog, f->>'letra', f->>'nome', (f->>'dia')::int, array(select jsonb_array_elements_text(f->'grupos')), (f->>'ordem')::int)
    returning id into tr;
    perform preencher_ficha(tr, uid, f->'itens');
  end loop;
  return prog;
end $$;
revoke execute on function public.criar_programa_inicial(date) from public, anon;
grant execute on function public.criar_programa_inicial(date) to authenticated;
revoke execute on function public.preencher_ficha(uuid, uuid, jsonb) from public, anon;
grant execute on function public.preencher_ficha(uuid, uuid, jsonb) to authenticated;

-- atualiza os programas já criados (ainda sem treinos registrados)
do $$
declare t record; f jsonb;
begin
  for t in select tr.* from treinos tr join programa p on p.id = tr.programa_id where p.ativo loop
    select x into f from jsonb_array_elements(fichas_padrao()) x where (x->>'ordem')::int = t.ordem;
    if f is null then continue; end if;
    update treinos set letra = f->>'letra', nome = f->>'nome', dia_semana = (f->>'dia')::int,
      grupos = array(select jsonb_array_elements_text(f->'grupos')) where id = t.id;
    delete from treino_exercicios where treino_id = t.id;
    perform preencher_ficha(t.id, t.user_id, f->'itens');
  end loop;
end $$;
