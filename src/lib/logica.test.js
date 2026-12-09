import { test } from 'node:test'
import assert from 'node:assert/strict'
import { statusPrograma, seriesEfetivas, sugerirCarga, gerarAgenda, proporRemarcacao, proporAdiantar, primeiraSemana, somaDias, resumoPeriodo, avisoPeso, inicioSemana } from './logica.js'

const s = (carga, reps, extra = {}) => ({ carga, reps, rpe: 7, execucao: 'boa', dor: false, ...extra })

test('etapas', () => {
  assert.equal(statusPrograma('2026-12-07', '2026-12-07').etapa.id, 'adaptacao')
  assert.equal(statusPrograma('2026-12-07', somaDias('2026-12-07', 14)).etapa.id, 'condicionamento')
  assert.equal(statusPrograma('2026-12-07', somaDias('2026-12-07', 30)).etapa.id, 'hipertrofia')
  assert.equal(statusPrograma('2026-12-07', somaDias('2026-12-07', 60)).etapa.id, 'evolucao')
  assert.equal(statusPrograma('2026-12-07', somaDias('2026-12-07', 86)).etapa.id, 'avaliacao')
  assert.equal(seriesEfetivas(3, 'adaptacao'), 2)
  assert.equal(seriesEfetivas(3, 'hipertrofia'), 3)
  assert.equal(inicioSemana('2026-12-09'), '2026-12-07')
})

test('aumenta só com 2 sessões boas (iniciante)', () => {
  const boa = [s(20, 12), s(20, 12), s(20, 12)]
  assert.equal(sugerirCarga({ sessoes: [boa], alvoReps: 12, nSeries: 3 }).tipo, 'manter')
  const r = sugerirCarga({ sessoes: [boa, boa], alvoReps: 12, nSeries: 3 })
  assert.equal(r.tipo, 'aumentar')
  assert.equal(r.carga_sugerida, 21)
})

test('esforço alto mantém', () => {
  const dura = [s(20, 12, { rpe: 9 }), s(20, 12), s(20, 12)]
  assert.equal(sugerirCarga({ sessoes: [dura, dura], alvoReps: 12, nSeries: 3 }).tipo, 'manter')
})

test('dor reduz 10%', () => {
  const r = sugerirCarga({ sessoes: [[s(30, 12, { dor: true }), s(30, 12), s(30, 12)]], alvoReps: 12, nSeries: 3 })
  assert.equal(r.tipo, 'reduzir')
  assert.equal(r.carga_sugerida, 27)
})

test('falha em 2 sessões reduz', () => {
  const ruim = [s(30, 12), s(30, 9), s(30, 8)]
  assert.equal(sugerirCarga({ sessoes: [ruim, ruim], alvoReps: 12, nSeries: 3 }).tipo, 'reduzir')
  assert.equal(sugerirCarga({ sessoes: [ruim], alvoReps: 12, nSeries: 3 }).tipo, 'manter')
})

const treinos = [
  { id: 'A', letra: 'A', ordem: 1, dia_semana: 1, grupos: ['quadriceps', 'gluteos', 'panturrilha'] },
  { id: 'B', letra: 'B', ordem: 2, dia_semana: 2, grupos: ['costas', 'biceps', 'abdomen'] },
  { id: 'C', letra: 'C', ordem: 3, dia_semana: 4, grupos: ['gluteos', 'posterior', 'panturrilha'] },
  { id: 'D', letra: 'D', ordem: 4, dia_semana: 5, grupos: ['peito', 'ombros', 'triceps', 'abdomen'] },
]

test('falta na segunda (A) vai para quarta (48h de C na quinta? não) -> sábado', () => {
  const agenda = gerarAgenda({ treinos, sessoes: [{ treino_id: 'A', data: '2026-12-07', status: 'falta' }], de: '2026-12-07', ate: '2026-12-13', inicio: '2026-12-07', fim: '2027-03-06', hoje: '2026-12-07' })
  const d = proporRemarcacao({ treinoFaltado: treinos[0], dataFalta: '2026-12-07', agenda, hoje: '2026-12-07' })
  // terça tem B; quarta fica a 1 dia de C (quinta, pernas) -> não; sábado: 2 dias de quinta, 1 de sexta (D, sem pernas) -> ok
  assert.equal(d, '2026-12-12')
})

test('falta na terça (B) vai para quarta', () => {
  const agenda = gerarAgenda({ treinos, sessoes: [{ treino_id: 'B', data: '2026-12-08', status: 'falta' }], de: '2026-12-07', ate: '2026-12-13', inicio: '2026-12-07', fim: '2027-03-06', hoje: '2026-12-08' })
  assert.equal(proporRemarcacao({ treinoFaltado: treinos[1], dataFalta: '2026-12-08', agenda, hoje: '2026-12-08' }), '2026-12-09')
})

test('agenda marca remarcada', () => {
  const sessoes = [{ treino_id: 'A', data: '2026-12-12', status: 'planejada', remarcada_de: '2026-12-07' }]
  const ag = gerarAgenda({ treinos, sessoes, de: '2026-12-07', ate: '2026-12-13', inicio: '2026-12-07', fim: '2027-03-06', hoje: '2026-12-09' })
  assert.equal(ag[0].itens[0].status, 'remarcado')
  assert.equal(ag[0].itens[0].remarcadaPara, '2026-12-12')
  assert.equal(ag[5].itens[0].remarcadaDe, '2026-12-07')
  const r = resumoPeriodo({ agenda: ag, series: [], habitos: [], de: '2026-12-07', ate: '2026-12-13' })
  assert.equal(r.planejados, 4)
  assert.equal(r.faltas, 0)
})

test('aviso de peso', () => {
  assert.equal(avisoPeso([{ data: '2026-12-01', peso: 64 }], 180), null)
  assert.ok(avisoPeso([{ data: '2026-12-01', peso: 64 }, { data: '2026-12-15', peso: 62 }], 180))
  assert.ok(avisoPeso([{ data: '2026-12-01', peso: 59 }], 180))
})

test('programa que começa na quarta: A qua, B qui, C sex, D sáb', () => {
  const ps = primeiraSemana(treinos, '2026-12-09')
  assert.deepEqual(ps.datas, { A: '2026-12-09', B: '2026-12-10', C: '2026-12-11', D: '2026-12-12' })
  const ag = gerarAgenda({ treinos, sessoes: [], de: '2026-12-09', ate: '2026-12-15', inicio: '2026-12-09', fim: '2027-03-08', hoje: '2026-12-09' })
  assert.equal(ag[0].itens[0].treino.letra, 'A')
  assert.equal(ag[5].itens[0].treino.letra, 'A') // segunda 14: volta ao normal
  assert.equal(ag[6].itens[0].treino.letra, 'B')
})

test('adiantar treino em dia de descanso respeita 48 h', () => {
  // quarta normal (sem treino): C é quinta -> fazer C na quarta fica a 2 dias de A (segunda) — ok
  const ag = gerarAgenda({ treinos, sessoes: [{ treino_id: 'A', data: '2026-12-14', status: 'concluida' }, { treino_id: 'B', data: '2026-12-15', status: 'concluida' }], de: '2026-12-14', ate: '2026-12-20', inicio: '2026-12-09', fim: '2027-03-08', hoje: '2026-12-16' })
  const c = proporAdiantar({ agenda: ag, hoje: '2026-12-16' })
  assert.equal(c.treino.letra, 'C')
})
