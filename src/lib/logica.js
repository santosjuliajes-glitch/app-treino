// Regras do programa — funções puras (testadas em logica.test.js)

export const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
export const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

// ---------- datas (sempre no fuso local, formato AAAA-MM-DD) ----------
export function isoLocal(d = new Date()) {
  const z = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`
}
export function deIso(s) {
  const [a, m, d] = s.split('-').map(Number)
  return new Date(a, m - 1, d)
}
export function somaDias(iso, n) {
  const d = deIso(iso)
  d.setDate(d.getDate() + n)
  return isoLocal(d)
}
export function difDias(a, b) {
  return Math.round((deIso(b) - deIso(a)) / 86400000)
}
export function diaSemana(iso) {
  return deIso(iso).getDay()
}
export function inicioSemana(iso) {
  // semana de segunda a domingo
  const dw = diaSemana(iso)
  return somaDias(iso, dw === 0 ? -6 : 1 - dw)
}
export function fmtData(iso, opts = { day: '2-digit', month: '2-digit' }) {
  return deIso(iso).toLocaleDateString('pt-BR', opts)
}

// ---------- etapas dos 90 dias ----------
export const ETAPAS = [
  { id: 'adaptacao', nome: 'Adaptação', de: 1, ate: 14, orientacao: 'Só 2 séries por exercício, cargas leves. Foco em aprender a execução.' },
  { id: 'condicionamento', nome: 'Condicionamento', de: 15, ate: 28, orientacao: 'Volume sobe aos poucos: todas as séries da ficha.' },
  { id: 'hipertrofia', nome: 'Hipertrofia', de: 29, ate: 56, orientacao: 'Progressão de cargas quando todas as séries saírem bem.' },
  { id: 'evolucao', nome: 'Evolução', de: 57, ate: 84, orientacao: 'Intensidade ajustada ao seu desempenho e recuperação.' },
  { id: 'avaliacao', nome: 'Avaliação', de: 85, ate: 90, orientacao: 'Reavalie medidas, fotos e cargas e planeje o próximo ciclo.' },
]

export function statusPrograma(inicio, hoje = isoLocal(), duracao = 90, diaInicial = 1) {
  const dia = difDias(inicio, hoje) + (diaInicial || 1)
  if (dia < 1) return { dia, semana: 0, etapa: null, antes: true, pct: 0 }
  const d = Math.min(dia, duracao)
  const etapa = ETAPAS.find((e) => d >= e.de && d <= e.ate) || ETAPAS[ETAPAS.length - 1]
  return {
    dia,
    semana: Math.ceil(d / 7),
    etapa,
    concluido: dia > duracao,
    pct: Math.round((d / duracao) * 100),
  }
}

export function seriesEfetivas(series, etapaId) {
  return etapaId === 'adaptacao' ? Math.min(series, 2) : series
}

// ---------- sugestão de carga ----------
// sessoes: da mais recente para a mais antiga; cada uma = array de séries {carga, reps, tempo_s, rpe, execucao, dor}
export function arredonda(c) {
  return Math.round(c * 2) / 2
}

function avaliaSessao(series, alvoReps, nSeries) {
  const validas = series.filter((s) => s.reps != null || s.tempo_s != null)
  const completa = validas.length >= nSeries
  const bateu = completa && validas.every((s) => (alvoReps ? (s.reps ?? 0) >= alvoReps : true))
  const boaExecucao = validas.every((s) => (s.execucao ?? 'boa') === 'boa')
  const rpeMax = Math.max(0, ...validas.map((s) => s.rpe ?? 0))
  const dor = series.some((s) => s.dor)
  const carga = Math.max(0, ...validas.map((s) => Number(s.carga) || 0))
  const falhou = validas.length > 0 && (!completa || validas.some((s) => alvoReps && (s.reps ?? 0) < alvoReps))
  return { bateu, boaExecucao, rpeMax, dor, carga, falhou, regular: validas.some((s) => s.execucao && s.execucao !== 'boa') }
}

export function sugerirCarga({ sessoes, alvoReps, nSeries, iniciante = true, etapaId = 'hipertrofia' }) {
  if (!sessoes?.length || !sessoes[0]?.length) return null
  const ult = avaliaSessao(sessoes[0], alvoReps, nSeries)
  const ant = sessoes[1] ? avaliaSessao(sessoes[1], alvoReps, nSeries) : null
  const carga = ult.carga

  if (ult.dor) {
    return {
      tipo: 'reduzir',
      carga_atual: carga,
      carga_sugerida: carga ? arredonda(carga * 0.9) : null,
      motivo: 'Você marcou dor. Reduza cerca de 10% ou troque por uma alternativa. Se a dor for aguda, em pontada ou na articulação, pare e procure um profissional.',
    }
  }
  if (ult.falhou && ant?.falhou) {
    return {
      tipo: 'reduzir',
      carga_atual: carga,
      carga_sugerida: carga ? arredonda(carga * 0.9) : null,
      motivo: 'Faltaram repetições em 2 treinos seguidos. Reduzir cerca de 10% ajuda a manter a técnica e voltar a progredir.',
    }
  }
  const okUlt = ult.bateu && ult.boaExecucao && ult.rpeMax <= 8
  const okAnt = !iniciante || (ant && ant.bateu && ant.boaExecucao && ant.rpeMax <= 8 && !ant.dor)
  if (carga > 0 && okUlt && okAnt) {
    let nova = arredonda(carga * 1.05)
    if (nova <= carga) nova = carga + (carga < 20 ? 1 : 2)
    if (etapaId === 'adaptacao') nova = Math.min(nova, carga + 1)
    return {
      tipo: 'aumentar',
      carga_atual: carga,
      carga_sugerida: nova,
      motivo: iniciante
        ? 'Todas as séries saíram completas, com boa execução e esforço adequado nos 2 últimos treinos.'
        : 'Todas as séries saíram completas, com boa execução e esforço adequado.',
    }
  }
  let motivo = 'Mantenha a carga e busque completar todas as séries com boa execução.'
  if (ult.bateu && ult.rpeMax > 8) motivo = 'Você completou as séries, mas com esforço alto. Mantenha a carga até ficar mais confortável.'
  else if (ult.bateu && ult.regular) motivo = 'Repetições completas, mas a execução ficou regular. Mantenha a carga e capriche na técnica.'
  else if (ult.bateu && iniciante && !ant) motivo = 'Ótimo treino! Se repetir esse desempenho no próximo, o app sugere aumentar.'
  else if (ult.falhou) motivo = 'Faltaram algumas repetições. Mantenha a carga; se acontecer de novo, o app sugere reduzir.'
  return { tipo: 'manter', carga_atual: carga, carga_sugerida: carga || null, motivo }
}

// ---------- agenda e faltas ----------
const PERNAS = ['quadriceps', 'gluteos', 'posterior']
const ehPerna = (g) => g.some((x) => PERNAS.includes(x))
export function conflitam(gA, gB, dist) {
  if (dist >= 2) return false
  return gA.some((g) => gB.includes(g)) || (ehPerna(gA) && ehPerna(gB))
}

// Primeira semana: se o programa começa no meio da semana, os treinos seguem a ordem A→D
// a partir do dia de início (um por dia, >= 48 h entre treinos dos mesmos músculos).
export function primeiraSemana(treinos, inicio) {
  const fimSemana = somaDias(inicioSemana(inicio), 6)
  if (diaSemana(inicio) === 1) return { ate: null, datas: {} }
  const datas = {}
  const usados = []
  let d = inicio
  for (const t of [...treinos].sort((a, b) => a.ordem - b.ordem)) {
    while (d <= fimSemana && usados.some((u) => conflitam(u.grupos, t.grupos, Math.abs(difDias(u.data, d))))) d = somaDias(d, 1)
    if (d > fimSemana) break
    datas[t.id] = d
    usados.push({ data: d, grupos: t.grupos })
    d = somaDias(d, 1)
  }
  return { ate: fimSemana, datas }
}

// treinos: [{id, letra, dia_semana, grupos, ordem}] ; sessoes: [{id, treino_id, data, status, remarcada_de}]
export function gerarAgenda({ treinos, sessoes, de, ate, inicio, fim, hoje = isoLocal() }) {
  const ps = primeiraSemana(treinos, inicio)
  const dias = []
  for (let d = de; d <= ate; d = somaDias(d, 1)) {
    const itens = []
    if (d >= inicio && d <= fim) {
      for (const t of treinos) {
        const noDia = ps.ate && d <= ps.ate ? ps.datas[t.id] === d : t.dia_semana === diaSemana(d)
        if (!noDia) continue
        const s = sessoes.find((x) => x.treino_id === t.id && x.data === d && !x.remarcada_de)
        const movida = sessoes.find((x) => x.treino_id === t.id && x.remarcada_de === d)
        let status = s?.status || (d < hoje ? 'pendente' : 'planejada')
        if (movida && status !== 'concluida') status = s?.status === 'falta' ? 'falta' : 'remarcado'
        itens.push({ treino: t, data: d, status, sessao: s, remarcadaPara: movida?.data })
      }
    }
    for (const s of sessoes) {
      if (s.data !== d) continue
      const t = treinos.find((x) => x.id === s.treino_id)
      if (!t) continue
      if (s.remarcada_de) itens.push({ treino: t, data: d, status: s.status, sessao: s, remarcadaDe: s.remarcada_de })
      else if (!itens.some((i) => i.treino.id === t.id)) itens.push({ treino: t, data: d, status: s.status, sessao: s, extra: true })
    }
    dias.push({ data: d, itens })
  }
  return dias
}

const ATIVO = (i) => i.status !== 'falta' && i.status !== 'remarcado'

// Procura nova data para um treino faltado: até 6 dias depois,
// sem outro treino no dia e com >= 48 h de distância de qualquer treino que use os mesmos grupos.
export function proporRemarcacao({ treinoFaltado, dataFalta, agenda, hoje = isoLocal(), limite }) {
  const ocupados = agenda.flatMap((d) => d.itens.filter(ATIVO).map((i) => ({ data: d.data, grupos: i.treino.grupos })))
  const inicioBusca = hoje > dataFalta ? hoje : somaDias(dataFalta, 1)
  for (let k = 0; k < 7; k++) {
    const d = somaDias(inicioBusca, k)
    if (limite && d > limite) break
    if (difDias(dataFalta, d) > 6) break
    if (ocupados.some((o) => o.data === d)) continue
    if (!ocupados.some((o) => conflitam(o.grupos, treinoFaltado.grupos, Math.abs(difDias(o.data, d))))) return d
  }
  return null
}

// Dia de descanso: qual treino dos próximos dias pode ser feito hoje sem quebrar as 48 h?
export function proporAdiantar({ agenda, hoje = isoLocal() }) {
  const itens = agenda.flatMap((d) => d.itens.map((i) => ({ ...i, data: d.data })))
  if (itens.some((i) => i.data === hoje && ATIVO(i))) return null
  const candidatos = itens.filter((i) => i.data > hoje && i.status === 'planejada' && !i.remarcadaDe).sort((a, b) => (a.data < b.data ? -1 : 1))
  for (const c of candidatos) {
    const outros = itens.filter((i) => i !== c && ATIVO(i) && i.data !== c.data)
    const ok = !outros.some((o) => conflitam(o.treino.grupos, c.treino.grupos, Math.abs(difDias(o.data, hoje))))
    if (ok) return c
  }
  return null
}

// ---------- relatórios ----------
export function resumoPeriodo({ agenda, series, habitos, de, ate }) {
  const itens = agenda.filter((d) => d.data >= de && d.data <= ate).flatMap((d) => d.itens)
  const planejados = itens.filter((i) => !i.remarcadaPara).length
  const feitos = itens.filter((i) => i.status === 'concluida').length
  const faltas = itens.filter((i) => i.status === 'falta').length
  const s = series.filter((x) => x.data >= de && x.data <= ate)
  const volume = s.reduce((acc, x) => acc + (Number(x.carga) || 0) * (x.reps || 0), 0)
  const h = habitos.filter((x) => x.data >= de && x.data <= ate)
  const media = (k) => {
    const v = h.map((x) => x[k]).filter((x) => x != null)
    return v.length ? v.reduce((a, b) => a + Number(b), 0) / v.length : null
  }
  return {
    planejados, feitos, faltas,
    adesao: planejados ? Math.round((feitos / planejados) * 100) : 0,
    series: s.length, volume: Math.round(volume),
    agua: media('agua_ml'), sono: media('sono_h'), proteina: media('proteina_g'), disposicao: media('disposicao'),
    diasDor: h.filter((x) => (x.dor ?? 0) >= 4).length,
  }
}

export function proteinaFaixa(peso) {
  return { min: Math.round(peso * 1.6), max: Math.round(peso * 2.0) }
}

export function imc(pesoKg, alturaCm) {
  if (!pesoKg || !alturaCm) return null
  const m = alturaCm / 100
  return pesoKg / (m * m)
}

// aviso gentil se o peso cair rápido (> 1% por semana nas últimas medições) ou IMC < 18,5
export function avisoPeso(medidas, alturaCm) {
  const ps = medidas.filter((m) => m.peso != null).sort((a, b) => (a.data < b.data ? -1 : 1))
  if (!ps.length) return null
  const ult = ps[ps.length - 1]
  const i = imc(Number(ult.peso), alturaCm)
  if (i && i < 18.5) return 'Seu IMC ficou abaixo de 18,5. O objetivo aqui é ganhar força e massa muscular, não emagrecer. Vale conversar com um nutricionista ou médico.'
  const ref = ps.find((m) => difDias(m.data, ult.data) <= 21 && difDias(m.data, ult.data) >= 7)
  if (ref) {
    const semanas = difDias(ref.data, ult.data) / 7
    const perda = (Number(ref.peso) - Number(ult.peso)) / Number(ref.peso) / semanas
    if (perda > 0.01) return 'Seu peso caiu mais de 1% por semana. Para ganhar massa muscular, coma o suficiente e confira a proteína do dia. Se continuar, procure acompanhamento profissional.'
  }
  return null
}
