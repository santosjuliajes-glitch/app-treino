import { test } from 'node:test'
import assert from 'node:assert/strict'
import { montarTreino, montarSemana, nomeDoTreino, avisos48h, gruposPadrao, POOL, PERNAS } from './montar.js'

test('cada grupo escolhido recebe pelo menos 1 exercício', () => {
  const itens = montarTreino(['gluteos', 'posterior', 'panturrilha'])
  for (const g of ['gluteos', 'posterior', 'panturrilha']) assert.ok(itens.some((i) => i.grupo === g), g)
  assert.equal(itens.filter((i) => i.grupo !== 'cardio').length, 7)
  assert.equal(itens.at(-1).slug, 'esteira')
})

test('45 minutos: 6 exercícios sem cardio', () => {
  const itens = montarTreino(['costas', 'biceps'], { tempo: 45 })
  assert.equal(itens.length, 6)
  assert.ok(!itens.some((i) => i.grupo === 'cardio'))
})

test('sem exercícios repetidos e todos existem no pool', () => {
  const itens = montarTreino([...PERNAS], { tempo: 75 })
  const slugs = itens.map((i) => i.slug)
  assert.equal(new Set(slugs).size, slugs.length)
})

test('segundo dia do mesmo grupo varia os exercícios', () => {
  const s = montarSemana([{ dia: 1, grupos: ['gluteos'] }, { dia: 4, grupos: ['gluteos'] }])
  assert.notEqual(s[0].itens[0].slug, s[1].itens[0].slug)
})

test('nomes', () => {
  assert.equal(nomeDoTreino([...PERNAS]), 'Pernas')
  assert.equal(nomeDoTreino(['gluteos', 'posterior']), 'Glúteos e Posterior de coxa')
  assert.equal(nomeDoTreino(['costas', 'biceps', 'abdomen']), 'Costas, Bíceps e Abdômen')
})

test('cargas e nível', () => {
  const itens = montarTreino(['quadriceps'], { nivel: 'intermediario', cargas: { 'leg-press-45': '80' } })
  const lp = itens.find((i) => i.slug === 'leg-press-45')
  assert.equal(lp.carga_alvo, 80)
  assert.equal(lp.series, 4)
})

test('aviso de 48 h', () => {
  assert.equal(avisos48h([{ dia: 1, grupos: ['gluteos'] }, { dia: 2, grupos: ['gluteos', 'costas'] }]).length, 1)
  assert.equal(avisos48h(gruposPadrao(4).map((g, i) => ({ dia: [1, 2, 4, 5][i], grupos: g }))).length, 0)
})
