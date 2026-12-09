-- um programa ativo por usuária; a função de criação usa trava para não duplicar
create unique index programa_um_ativo on public.programa (user_id) where ativo;
-- (criar_programa_inicial recriada com pg_advisory_xact_lock — ver 003 + trava)
