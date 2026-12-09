// Monta um treino a partir dos grupos musculares escolhidos para o dia (funções puras, testadas em montar.test.js)

export const GRUPOS = [
  ['gluteos', 'Glúteos'],
  ['quadriceps', 'Quadríceps'],
  ['posterior', 'Posterior de coxa'],
  ['adutores', 'Adutores e abdutores'],
  ['panturrilha', 'Panturrilhas'],
  ['costas', 'Costas'],
  ['peito', 'Peitoral'],
  ['ombros', 'Ombros'],
  ['biceps', 'Bíceps'],
  ['triceps', 'Tríceps'],
  ['abdomen', 'Abdômen'],
]
export const NOME = Object.fromEntries(GRUPOS)
export const PERNAS = ['gluteos', 'quadriceps', 'posterior', 'adutores', 'panturrilha']
export const SUPERIORES = ['costas', 'peito', 'ombros', 'biceps', 'triceps', 'abdomen']

// exercícios por grupo, do mais importante para o complementar
export const POOL = {
  gluteos: ['elevacao-pelvica', 'gluteo-polia', 'agachamento-sumo', 'gluteo-quatro-apoios'],
  quadriceps: ['agachamento', 'leg-press-45', 'cadeira-extensora', 'afundo-halteres'],
  posterior: ['stiff-halteres', 'mesa-flexora', 'cadeira-flexora'],
  adutores: ['cadeira-adutora', 'cadeira-abdutora', 'aducao-elastico'],
  panturrilha: ['panturrilha-em-pe', 'panturrilha-sentada'],
  costas: ['puxada-frontal', 'remada-baixa', 'remada-articulada', 'puxada-triangulo'],
  peito: ['supino-maquina', 'supino-halteres', 'supino-smith'],
  ombros: ['desenvolvimento-maquina', 'elevacao-lateral', 'desenvolvimento-halteres'],
  biceps: ['rosca-direta', 'rosca-martelo', 'rosca-halteres'],
  triceps: ['triceps-corda', 'triceps-barra', 'triceps-coice'],
  abdomen: ['abdominal', 'prancha', 'dead-bug', 'prancha-lateral'],
}

// [séries, reps, segundos, minutos, por lado]
const PRESC = {
  'adutores': [3, 15], 'cadeira-adutora': [3, 15], 'cadeira-abdutora': [3, 15], 'aducao-elastico': [3, 15, null, null, true],
  'panturrilha-em-pe': [3, 15], 'panturrilha-sentada': [3, 15],
  'stiff-halteres': [3, 10], 'gluteo-polia': [3, 12, null, null, true], 'gluteo-quatro-apoios': [3, 15, null, null, true],
  'afundo-halteres': [3, 10, null, null, true],
  'prancha': [3, null, 20], 'prancha-lateral': [2, null, 20, null, true], 'dead-bug': [3, 10, null, null, true],
  'esteira': [1, null, null, 10], 'bicicleta-ergometrica': [1, null, null, 10],
}
const COMPOSTOS = ['agachamento', 'leg-press-45', 'elevacao-pelvica', 'stiff-halteres', 'puxada-frontal', 'remada-baixa', 'remada-articulada', 'supino-maquina', 'supino-halteres', 'desenvolvimento-maquina', 'agachamento-sumo']

export function prescricaoPadrao(slug, nivel = 'iniciante') {
  const [s, r, t, m, lado] = PRESC[slug] || [3, 12]
  const avancada = nivel !== 'iniciante' && COMPOSTOS.includes(slug)
  return { slug, series: avancada ? 4 : s, reps: r == null ? null : avancada ? 10 : r, tempo_s: t ?? null, duracao_min: m ?? null, por_lado: !!lado }
}

export function nomeDoTreino(grupos) {
  const g = grupos.filter((x) => NOME[x])
  if (g.length && g.every((x) => PERNAS.includes(x)) && g.length >= 4) return 'Pernas'
  if (g.length && g.every((x) => SUPERIORES.includes(x)) && g.length >= 5) return 'Superiores'
  const nomes = g.map((x) => NOME[x])
  if (nomes.length <= 2) return nomes.join(' e ')
  return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`
}

// grupos: na ordem de prioridade. usados: {grupo: quantas vezes já apareceu em dias anteriores} para variar exercícios
export function montarTreino(grupos, { nivel = 'iniciante', tempo = 60, cargas = {}, usados = {} } = {}) {
  const g = grupos.filter((x) => POOL[x])
  if (!g.length) return []
  const alvo = tempo <= 45 ? 6 : tempo >= 75 ? 8 : 7
  const total = Math.max(alvo, g.length)
  const quantos = Object.fromEntries(g.map((x) => [x, 0]))
  // grupos grandes recebem um exercício a mais antes dos pequenos
  const grandes = ['gluteos', 'quadriceps', 'costas', 'peito', 'posterior']
  let restante = total
  for (const x of g) { quantos[x] = 1; restante-- }
  const ordemExtra = [...g.filter((x) => grandes.includes(x)), ...g.filter((x) => !grandes.includes(x))]
  let i = 0, guarda = 0
  while (restante > 0 && guarda < 100) {
    const x = ordemExtra[i % ordemExtra.length]
    if (quantos[x] < POOL[x].length && quantos[x] < 3) { quantos[x]++; restante-- }
    i++; guarda++
  }
  const itens = []
  const escolhidos = new Set()
  for (const x of g) {
    const pool = POOL[x]
    const desloc = (usados[x] || 0) % pool.length
    let k = 0
    for (let j = 0; j < pool.length && k < quantos[x]; j++) {
      const slug = pool[(j + desloc) % pool.length]
      if (escolhidos.has(slug)) continue
      escolhidos.add(slug)
      itens.push({ ...prescricaoPadrao(slug, nivel), carga_alvo: cargas[slug] ? Number(cargas[slug]) : null, grupo: x })
      k++
    }
  }
  // abdômen e panturrilha ao fim; cardio leve no final se houver tempo
  const fim = ['panturrilha', 'abdomen']
  itens.sort((a, b) => fim.indexOf(a.grupo) - fim.indexOf(b.grupo))
  if (tempo > 45) {
    const cardio = g.some((x) => PERNAS.includes(x)) ? 'esteira' : 'bicicleta-ergometrica'
    itens.push({ ...prescricaoPadrao(cardio), carga_alvo: null, grupo: 'cardio' })
  }
  return itens
}

// plano da semana: [{dia, grupos}] -> [{dia, grupos, nome, itens}]
export function montarSemana(dias, opts = {}) {
  const usados = {}
  return dias.map((d) => {
    const itens = montarTreino(d.grupos, { ...opts, usados })
    d.grupos.forEach((x) => (usados[x] = (usados[x] || 0) + 1))
    return { ...d, nome: nomeDoTreino(d.grupos), itens }
  })
}

// padrão: alterna pernas e superiores
export function gruposPadrao(n, foco = 'pernas') {
  return Array.from({ length: n }, (_, i) => ((i % 2 === 0) === (foco !== 'superiores') ? [...PERNAS] : [...SUPERIORES]))
}

// dias consecutivos com o mesmo grupo (menos de 48 h)
export function avisos48h(plano) {
  const lista = []
  const ord = (d) => (d === 0 ? 7 : d)
  const ps = [...plano].sort((a, b) => ord(a.dia) - ord(b.dia))
  for (let i = 0; i < ps.length; i++) {
    const a = ps[i], b = ps[(i + 1) % ps.length]
    if (a === b) continue
    const dist = (ord(b.dia) - ord(a.dia) + 7) % 7
    if (dist !== 1) continue
    const comum = a.grupos.filter((x) => b.grupos.includes(x))
    if (comum.length) lista.push({ a: a.dia, b: b.dia, grupos: comum })
  }
  return lista
}
