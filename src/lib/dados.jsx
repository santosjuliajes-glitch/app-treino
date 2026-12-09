import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../supabase'
import { gerarAgenda, isoLocal, somaDias, statusPrograma, sugerirCarga, inicioSemana } from './logica'

const Ctx = createContext(null)
export const useDados = () => useContext(Ctx)

export function chk(res) {
  if (res.error) throw new Error(res.error.message)
  return res.data
}

export function DadosProvider({ user, children }) {
  const [estado, setEstado] = useState({ carregando: true })
  const [erro, setErro] = useState(null)

  const emAndamento = useRef(null)
  const carregar = useCallback(() => {
    // uma carga por vez: chamadas repetidas reaproveitam a que já está em andamento
    if (!emAndamento.current) emAndamento.current = carregarAgora().finally(() => (emAndamento.current = null))
    return emAndamento.current
  }, [])

  const carregarAgora = async () => {
    try {
      const [perfil, programa, exercicios, sessoes] = await Promise.all([
        supabase.from('perfil').select('*').maybeSingle().then(chk),
        supabase.from('programa').select('*').eq('ativo', true).order('created_at').limit(1).maybeSingle().then(chk),
        supabase.from('exercicios').select('*').order('nome').then(chk),
        supabase.from('sessoes').select('*').order('data').then(chk),
      ])
      if (!programa) {
        setEstado({ carregando: false, semPrograma: true, perfil, exercicios, exPorSlug: Object.fromEntries(exercicios.filter((e) => e.slug).map((e) => [e.slug, e])) })
        setErro(null)
        return
      }
      const treinos = chk(
        await supabase
          .from('treinos')
          .select('*, itens:treino_exercicios(*)')
          .eq('programa_id', programa.id)
          .order('ordem'),
      )
      treinos.forEach((t) => t.itens.sort((a, b) => a.ordem - b.ordem))
      setEstado({ carregando: false, perfil, programa, exercicios, sessoes, treinos })
      setErro(null)
    } catch (e) {
      setErro(e.message)
      setEstado((s) => ({ ...s, carregando: false }))
    }
  }

  useEffect(() => {
    carregar()
  }, [carregar, user?.id])

  const valor = useMemo(() => {
    if (estado.carregando || !estado.programa) return { ...estado, erro, recarregar: carregar, user }
    const { programa, treinos, sessoes, exercicios } = estado
    const hoje = isoLocal()
    const fim = somaDias(programa.inicio, programa.duracao_dias - (programa.dia_inicial || 1))
    const exPorId = Object.fromEntries(exercicios.map((e) => [e.id, e]))
    const exPorSlug = Object.fromEntries(exercicios.filter((e) => e.slug).map((e) => [e.slug, e]))
    const agendaDe = (de, ate) => gerarAgenda({ treinos, sessoes, de, ate, inicio: programa.inicio, fim, hoje })
    return {
      ...estado,
      erro,
      user,
      hoje,
      fim,
      status: statusPrograma(programa.inicio, hoje, programa.duracao_dias, programa.dia_inicial),
      etapaEm: (data) => statusPrograma(programa.inicio, data, programa.duracao_dias, programa.dia_inicial).etapa,
      exPorId,
      exPorSlug,
      agendaDe,
      semanaAtual: agendaDe(inicioSemana(hoje), somaDias(inicioSemana(hoje), 6)),
      recarregar: carregar,
    }
  }, [estado, erro, carregar, user])

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

// ---------- operações ----------

export async function abrirSessao({ treino, data, sessaoExistente }) {
  let sessao = sessaoExistente
  if (!sessao) {
    const ja = chk(
      await supabase.from('sessoes').select('*').eq('treino_id', treino.id).eq('data', data).is('remarcada_de', null).maybeSingle(),
    )
    sessao = ja || chk(await supabase.from('sessoes').insert({ treino_id: treino.id, data, status: 'em_andamento', iniciado_em: new Date().toISOString() }).select().single())
  }
  if (sessao.status === 'planejada' || sessao.status === 'falta' || !sessao.iniciado_em) {
    const patch = { status: sessao.status === 'concluida' ? 'concluida' : 'em_andamento' }
    if (!sessao.iniciado_em) patch.iniciado_em = new Date().toISOString()
    sessao = chk(await supabase.from('sessoes').update(patch).eq('id', sessao.id).select().single())
  }
  const existentes = chk(await supabase.from('sessao_exercicios').select('treino_exercicio_id').eq('sessao_id', sessao.id))
  const faltam = treino.itens.filter((i) => !existentes.some((e) => e.treino_exercicio_id === i.id))
  if (faltam.length) {
    chk(
      await supabase
        .from('sessao_exercicios')
        .insert(faltam.map((i) => ({ sessao_id: sessao.id, treino_exercicio_id: i.id, exercicio_id: i.exercicio_id }))),
    )
  }
  return sessao
}

// histórico de séries de um exercício, agrupado por sessão (mais recente primeiro)
export async function historicoExercicio(exercicioId, limite = 12) {
  const linhas = chk(
    await supabase
      .from('series_registradas')
      .select('*, sessao:sessoes(data,status)')
      .eq('exercicio_id', exercicioId)
      .order('created_at', { ascending: false })
      .limit(limite * 5),
  )
  const grupos = []
  for (const l of linhas) {
    let g = grupos.find((x) => x.sessao_id === l.sessao_id)
    if (!g) grupos.push((g = { sessao_id: l.sessao_id, data: l.sessao?.data, series: [] }))
    g.series.push(l)
  }
  grupos.forEach((g) => g.series.sort((a, b) => a.serie - b.serie))
  grupos.sort((a, b) => (a.data < b.data ? 1 : -1))
  return grupos.slice(0, limite)
}

export async function gerarSugestao({ sessaoId, item, exercicio, etapaId, nivel }) {
  if (exercicio.tipo !== 'forca') return null
  const hist = await historicoExercicio(exercicio.id, 3)
  if (!hist.length || hist[0].sessao_id !== sessaoId) return null
  const nSeries = Math.min(item.series, hist[0].series.length) || item.series
  const sug = sugerirCarga({
    sessoes: hist.map((h) => h.series),
    alvoReps: item.reps,
    nSeries,
    iniciante: nivel !== 'avancado',
    etapaId,
  })
  if (!sug) return null
  const row = chk(
    await supabase
      .from('sugestoes')
      .upsert(
        { sessao_id: sessaoId, exercicio_id: exercicio.id, treino_exercicio_id: item.id, ...sug, status: 'pendente' },
        { onConflict: 'sessao_id,exercicio_id' },
      )
      .select()
      .single(),
  )
  return row
}

export async function responderSugestao(sug, aceitar, cargaEditada) {
  chk(await supabase.from('sugestoes').update({ status: aceitar ? 'aceita' : 'recusada' }).eq('id', sug.id))
  if (aceitar && sug.treino_exercicio_id && (cargaEditada ?? sug.carga_sugerida) != null) {
    chk(await supabase.from('treino_exercicios').update({ carga_alvo: cargaEditada ?? sug.carga_sugerida }).eq('id', sug.treino_exercicio_id))
    if (sug.tipo === 'aumentar') await darConquista('primeiro_aumento', 'Primeiro aumento de carga')
  }
}

export async function darConquista(codigo, titulo) {
  await supabase.from('conquistas').upsert({ codigo, titulo }, { onConflict: 'user_id,codigo', ignoreDuplicates: true })
}

export async function checarConquistas() {
  const [sess, med, fot] = await Promise.all([
    supabase.from('sessoes').select('data,status').eq('status', 'concluida').then(chk),
    supabase.from('medidas').select('id').limit(1).then(chk),
    supabase.from('fotos').select('id').limit(1).then(chk),
  ])
  const n = sess.length
  const lista = []
  if (n >= 1) lista.push(['primeiro_treino', 'Primeiro treino concluído'])
  if (n >= 10) lista.push(['10_treinos', '10 treinos concluídos'])
  if (n >= 25) lista.push(['25_treinos', '25 treinos concluídos'])
  if (n >= 50) lista.push(['50_treinos', '50 treinos concluídos'])
  const porSemana = {}
  sess.forEach((s) => {
    const k = inicioSemana(s.data)
    porSemana[k] = (porSemana[k] || 0) + 1
  })
  if (Object.values(porSemana).some((v) => v >= 4)) lista.push(['semana_completa', 'Semana completa: 4 treinos'])
  if (med.length) lista.push(['primeira_medida', 'Primeiras medidas registradas'])
  if (fot.length) lista.push(['primeira_foto', 'Primeira foto de progresso'])
  for (const [c, t] of lista) await darConquista(c, t)
}

const cacheUrls = {}
export async function urlAssinada(bucket, path) {
  const k = bucket + path
  if (cacheUrls[k] && cacheUrls[k].exp > Date.now()) return cacheUrls[k].url
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 3600)
  if (error) return null
  cacheUrls[k] = { url: data.signedUrl, exp: Date.now() + 3500 * 1000 }
  return data.signedUrl
}

// ---------- cronômetro da sessão (play / pause / stop) ----------
export function segundosDeTreino(s, agora = Date.now()) {
  if (!s?.iniciado_em) return 0
  const fim = s.status === 'concluida' && s.concluida_em ? new Date(s.concluida_em).getTime() : s.pausado_em ? new Date(s.pausado_em).getTime() : agora
  return Math.max(0, Math.floor((fim - new Date(s.iniciado_em).getTime()) / 1000) - (s.pausa_s || 0))
}

export async function pausarSessao(s) {
  if (s.pausado_em) return s
  return chk(await supabase.from('sessoes').update({ pausado_em: new Date().toISOString() }).eq('id', s.id).select().single())
}

export async function retomarSessao(s) {
  if (!s.pausado_em) return s
  const extra = Math.max(0, Math.floor((Date.now() - new Date(s.pausado_em).getTime()) / 1000))
  return chk(await supabase.from('sessoes').update({ pausado_em: null, pausa_s: (s.pausa_s || 0) + extra }).eq('id', s.id).select().single())
}

export async function encerrarSessao(s) {
  const r = s.pausado_em ? await retomarSessao(s) : s
  return chk(await supabase.from('sessoes').update({ status: 'concluida', concluida_em: new Date().toISOString() }).eq('id', r.id).select().single())
}
