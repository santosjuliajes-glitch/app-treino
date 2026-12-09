alter table public.sessoes
  add column iniciado_em timestamptz,
  add column pausado_em timestamptz,
  add column pausa_s integer not null default 0;
