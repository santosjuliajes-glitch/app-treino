# Meu Treino 90

App de treino de 90 dias (hipertrofia e recomposição corporal), mobile-first.

- Front: React + Vite, publicado na Vercel
- Banco: Supabase (projeto `app-treino`), com RLS por usuária e armazenamento privado para fotos/mídias
- Mídias dos exercícios: fotos de início/fim do movimento do Free Exercise DB (domínio público), em `public/midia`
- Regras (etapas, sugestão de carga, remarcação de faltas): `src/lib/logica.js` — testes com `npm test`
- Migrations: `supabase/migrations`
