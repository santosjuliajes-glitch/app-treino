-- cada alternativa ganha 2 opções: o exercício principal e a outra alternativa
with pares as (
  select a.slug as alt, m.slug as principal, m.alternativas
  from exercicios m, unnest(m.alternativas) as a(slug)
  where cardinality(m.alternativas) = 2
), escolha as (
  select distinct on (alt) alt, array[principal, (select x from unnest(alternativas) x where x <> alt limit 1)] as nova
  from pares order by alt, principal
)
update exercicios e set alternativas = escolha.nova
from escolha where e.slug = escolha.alt and cardinality(e.alternativas) = 0;
