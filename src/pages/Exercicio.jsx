import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../supabase'
import { chk, gerarSugestao, historicoExercicio, retomarSessao, useDados } from '../lib/dados'
import { fmtData, seriesEfetivas, statusPrograma } from '../lib/logica'
import { Grafico, Midia, Miniatura, Modal, Topo, enviarArquivo, useTimer, useToast } from '../ui'
import { CardSugestao } from './Hoje'
import { AlertTriangle, Check, ChevronRight, ImagePlus, Play, Timer } from 'lucide-react'
import { prescricao } from './Sessao'

const ESFORCO = [
  [6, 'Leve'],
  [7, 'Moderado'],
  [8, 'Pesado'],
  [9, 'Muito pesado'],
  [10, 'Máximo'],
]

function LinhaSerie({ n, tipo, valor, alvo, onSalvar }) {
  const [carga, setCarga] = useState(valor?.carga ?? alvo.carga ?? '')
  const [reps, setReps] = useState(valor ? (tipo === 'cardio' ? Math.round((valor.tempo_s || 0) / 60) : tipo === 'tempo' ? valor.tempo_s : valor.reps) ?? '' : '')
  const salvo = !!valor
  useEffect(() => {
    if (valor) setCarga(valor.carga ?? '')
  }, [valor?.id])
  const salvar = () => {
    if (reps === '' || reps == null) return
    onSalvar(n, carga === '' ? null : Number(carga), Number(reps))
  }
  return (
    <div className={`serie ${salvo ? 'ok' : ''}`}>
      <span className="n">{tipo === 'cardio' ? <Timer size={18} /> : n}</span>
      {tipo === 'cardio' ? (
        <span className="muted pequeno">Minutos feitos</span>
      ) : (
        <input type="number" inputMode="decimal" step="0.5" placeholder="kg" aria-label={`Carga da série ${n}`} value={carga} onChange={(e) => setCarga(e.target.value)} />
      )}
      <input
        type="number"
        inputMode="numeric"
        placeholder={tipo === 'cardio' ? `${alvo.min} min` : tipo === 'tempo' ? `${alvo.tempo} s` : `${alvo.reps} reps`}
        aria-label={`${tipo === 'forca' ? 'Repetições' : 'Tempo'} da série ${n}`}
        value={reps}
        onChange={(e) => setReps(e.target.value)}
      />
      <button className={`btn redondo ${salvo ? 'sec' : ''}`} aria-label={`Salvar série ${n}`} onClick={salvar}>
        <Check size={18} />
      </button>
    </div>
  )
}

export default function Exercicio() {
  const { exId } = useParams()
  const [qs] = useSearchParams()
  const sessaoId = qs.get('sessao')
  const itemId = qs.get('item')
  const d = useDados()
  const nav = useNavigate()
  const timer = useTimer()
  const toast = useToast()
  const ex = d.exPorId[exId]
  const treino = d.treinos.find((t) => t.itens.some((i) => i.id === itemId))
  const item = treino?.itens.find((i) => i.id === itemId)

  const [sessao, setSessao] = useState(null)
  const [regSe, setRegSe] = useState(null)
  const [minhas, setMinhas] = useState([])
  const [series, setSeries] = useState([])
  const [hist, setHist] = useState([])
  const [extra, setExtra] = useState(0)
  const [feedback, setFeedback] = useState({ execucao: 'boa', rpe: 7, dor: false })
  const [sug, setSug] = useState(null)
  const [altAberta, setAltAberta] = useState(null)
  const [enviando, setEnviando] = useState(false)

  const carregar = async () => {
    if (!ex) return
    setMinhas(chk(await supabase.from('midias_usuario').select('*').eq('exercicio_id', ex.id).order('created_at', { ascending: false })))
    setHist(await historicoExercicio(ex.id, 10))
    if (sessaoId) {
      setSessao(chk(await supabase.from('sessoes').select('*').eq('id', sessaoId).single()))
      setRegSe(chk(await supabase.from('sessao_exercicios').select('*').eq('sessao_id', sessaoId).eq('treino_exercicio_id', itemId).maybeSingle()))
      const ss = chk(await supabase.from('series_registradas').select('*').eq('sessao_id', sessaoId).eq('exercicio_id', ex.id).order('serie'))
      setSeries(ss)
      if (ss.length) setFeedback({ execucao: ss[0].execucao || 'boa', rpe: ss[0].rpe || 7, dor: ss.some((x) => x.dor) })
      setSug(chk(await supabase.from('sugestoes').select('*').eq('sessao_id', sessaoId).eq('exercicio_id', ex.id).maybeSingle()))
    }
  }
  useEffect(() => {
    carregar()
    window.scrollTo(0, 0)
  }, [exId, sessaoId, itemId])

  const etapaId = d.etapaEm(sessao?.data || d.hoje)?.id
  const anteriores = hist.filter((h) => h.sessao_id !== sessaoId)
  const ultima = anteriores[0]
  const ultimaCarga = ultima ? Math.max(0, ...ultima.series.map((s) => Number(s.carga) || 0)) : null
  const pontos = useMemo(
    () =>
      [...hist]
        .reverse()
        .map((h) => ({ x: fmtData(h.data), y: Math.max(0, ...h.series.map((s) => Number(s.carga) || 0)) }))
        .filter((p) => p.y > 0),
    [hist],
  )

  if (!ex) return <div className="vazio">Exercício não encontrado.</div>
  const tipo = ex.tipo
  const nSeries = item ? (tipo === 'cardio' ? 1 : seriesEfetivas(item.series, etapaId)) + extra : 0
  const descanso = item?.descanso_s || d.perfil?.descanso_padrao || 90
  const alternativas = (ex.alternativas || []).map((s) => d.exPorSlug[s]).filter(Boolean)
  const daFicha = item && item.exercicio_id !== ex.id ? d.exPorId[item.exercicio_id] : null
  const altsDoItem = daFicha && !alternativas.some((a) => a.id === daFicha.id) ? [daFicha, ...alternativas] : alternativas

  const salvarSerie = async (n, carga, valor) => {
    const row = {
      sessao_id: sessaoId,
      treino_exercicio_id: itemId,
      exercicio_id: ex.id,
      serie: n,
      carga: tipo === 'cardio' ? null : carga,
      reps: tipo === 'forca' ? valor : null,
      tempo_s: tipo === 'cardio' ? valor * 60 : tipo === 'tempo' ? valor : null,
      execucao: feedback.execucao,
      rpe: feedback.rpe,
      dor: feedback.dor,
    }
    try {
      chk(await supabase.from('series_registradas').upsert(row, { onConflict: 'sessao_id,exercicio_id,serie' }))
      if (sessao?.status === 'planejada') chk(await supabase.from('sessoes').update({ status: 'em_andamento' }).eq('id', sessaoId))
      if (sessao?.pausado_em) {
        await retomarSessao(sessao)
        toast('Treino retomado')
      }
      await carregar()
      if (tipo !== 'cardio' && n < nSeries) timer.iniciar(descanso)
    } catch (e) {
      toast(e.message)
    }
  }

  const concluirExercicio = async () => {
    try {
      if (series.length) {
        chk(await supabase.from('series_registradas').update({ execucao: feedback.execucao, rpe: feedback.rpe, dor: feedback.dor }).eq('sessao_id', sessaoId).eq('exercicio_id', ex.id))
      }
      chk(await supabase.from('sessao_exercicios').update({ concluido: true }).eq('sessao_id', sessaoId).eq('treino_exercicio_id', itemId))
      timer.parar()
      const s = await gerarSugestao({ sessaoId, item, exercicio: ex, etapaId, nivel: d.perfil?.nivel })
      setSug(s)
      await carregar()
      if (!s) proximo()
      else toast('Exercício concluído')
    } catch (e) {
      toast(e.message)
    }
  }

  const proximo = () => {
    const idx = treino.itens.findIndex((i) => i.id === itemId)
    const prox = treino.itens[idx + 1]
    if (prox) nav(`/exercicio/${prox.exercicio_id}?sessao=${sessaoId}&item=${prox.id}`, { replace: true })
    else nav(`/sessao/${sessaoId}`, { replace: true })
  }

  const trocar = async (alt, ficha) => {
    try {
      if (ficha) {
        chk(await supabase.from('treino_exercicios').update({ exercicio_id: alt.id, carga_alvo: null }).eq('id', itemId))
        await d.recarregar()
      }
      if (sessaoId) chk(await supabase.from('sessao_exercicios').update({ exercicio_id: alt.id }).eq('sessao_id', sessaoId).eq('treino_exercicio_id', itemId))
      setAltAberta(null)
      toast(ficha ? 'Ficha atualizada' : 'Trocado só neste treino')
      nav(`/exercicio/${alt.id}?${sessaoId ? `sessao=${sessaoId}&` : ''}item=${itemId}`, { replace: true })
    } catch (e) {
      toast(e.message)
    }
  }

  const enviarMidia = async (file) => {
    if (!file) return
    setEnviando(true)
    try {
      const path = await enviarArquivo('midias', d.user.id, file)
      chk(await supabase.from('midias_usuario').insert({ exercicio_id: ex.id, path, tipo: file.type.startsWith('video') ? 'video' : 'imagem' }))
      await carregar()
      toast('Mídia adicionada')
    } catch (e) {
      toast(e.message)
    } finally {
      setEnviando(false)
    }
  }
  const removerMinha = async () => {
    const m = minhas[0]
    await supabase.storage.from('midias').remove([m.path])
    chk(await supabase.from('midias_usuario').delete().eq('id', m.id))
    await carregar()
  }

  const mudarDescanso = async (s) => {
    chk(await supabase.from('treino_exercicios').update({ descanso_s: s }).eq('id', itemId))
    d.recarregar()
  }

  const valorSerie = (n) => series.find((s) => s.serie === n)
  const cargaInicial = (n) => item?.carga_alvo ?? ultima?.series.find((s) => s.serie === n)?.carga ?? ultimaCarga ?? ''

  return (
    <>
      <Topo voltar titulo={ex.nome} sub={ex.grupos.join(' · ')} />
      <div className="conteudo">
        {(() => {
          const lim = d.perfil?.limitacoes || []
          const g = ex.grupos
          const regioes = { Joelho: g.includes('Quadríceps') || ['agachamento-sumo', 'afundo-halteres', 'afundo-estatico'].includes(ex.slug), Lombar: ['agachamento', 'agachamento-smith', 'stiff-halteres', 'stiff-barra', 'remada-cavalinho', 'pull-through'].includes(ex.slug), Ombro: g.includes('Ombros') || g.includes('Peito'), Punho: g.includes('Bíceps') || g.includes('Tríceps') }
          const marcadas = lim.filter((x) => regioes[x])
          return marcadas.length ? (
            <div className="card alerta pequeno">Você marcou desconforto em: {marcadas.join(', ').toLowerCase()}. Faça com carga leve e amplitude confortável; se incomodar, troque por uma das alternativas abaixo.</div>
          ) : null
        })()}
        <Midia exercicio={ex} minhas={minhas} />
        <div className="linha wrap">
          <label className="btn sec peq" style={{ cursor: 'pointer' }}>
            <ImagePlus size={16} /> {enviando ? 'Enviando…' : minhas.length ? 'Trocar minha mídia' : 'Adicionar minha foto ou vídeo'}
            <input type="file" accept="image/*,video/*" hidden onChange={(e) => enviarMidia(e.target.files[0])} />
          </label>
          {minhas.length > 0 && <button className="btn cinza peq" onClick={removerMinha}>Voltar à demonstração padrão</button>}
        </div>

        {item && (
          <div className="card">
            <div className="grade3">
              <div><div className="muted pequeno">Séries × reps</div><b>{prescricao(item, etapaId)}</b></div>
              <div><div className="muted pequeno">Carga da ficha</div><b>{item.carga_alvo ? `${item.carga_alvo} kg` : '—'}</b></div>
              <div><div className="muted pequeno">Última carga</div><b>{ultimaCarga ? `${ultimaCarga} kg` : '—'}</b></div>
            </div>
            {tipo !== 'cardio' && (
              <>
                <div className="rotulo">Descanso entre séries</div>
                <div className="opcoes">
                  {[60, 75, 90, 105, 120].map((s) => (
                    <button key={s} className={descanso === s ? 'on' : ''} onClick={() => mudarDescanso(s)}>{s} s</button>
                  ))}
                  <button onClick={() => timer.iniciar(descanso)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Play size={14} /> Iniciar descanso</button>
                </div>
              </>
            )}
          </div>
        )}

        {sessaoId && item && (
          <div className="card">
            <div className="linha entre">
              <h2>Registro</h2>
              {regSe?.concluido && <span className="chip ok">Concluído</span>}
            </div>
            {tipo !== 'cardio' && (
              <div className="serie muted pequeno">
                <span>Série</span><span>Carga</span><span>{tipo === 'tempo' ? 'Segundos' : 'Repetições'}</span><span />
              </div>
            )}
            {Array.from({ length: nSeries }, (_, k) => k + 1).map((n) => (
              <LinhaSerie
                key={n + '-' + (valorSerie(n)?.id || 'novo')}
                n={n}
                tipo={tipo}
                valor={valorSerie(n)}
                alvo={{ carga: cargaInicial(n), reps: item.reps, tempo: item.tempo_s, min: item.duracao_min }}
                onSalvar={salvarSerie}
              />
            ))}
            {tipo !== 'cardio' && (
              <button className="btn cinza peq" onClick={() => setExtra((x) => x + 1)}>+ Série extra</button>
            )}

            {tipo !== 'cardio' && (
              <>
                <div className="sep" />
                <div className="rotulo">Como foi a execução?</div>
                <div className="opcoes">
                  {[['boa', 'Boa'], ['regular', 'Regular'], ['ruim', 'Ruim']].map(([v, t]) => (
                    <button key={v} className={feedback.execucao === v ? 'on' : ''} onClick={() => setFeedback((f) => ({ ...f, execucao: v }))}>{t}</button>
                  ))}
                </div>
                <div className="rotulo">Esforço (quanto pesou)</div>
                <div className="opcoes">
                  {ESFORCO.map(([v, t]) => (
                    <button key={v} className={feedback.rpe === v ? 'on' : ''} onClick={() => setFeedback((f) => ({ ...f, rpe: v }))}>{t}</button>
                  ))}
                </div>
                <div className="opcoes">
                  <button className={feedback.dor ? 'on' : ''} onClick={() => setFeedback((f) => ({ ...f, dor: !f.dor }))}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><AlertTriangle size={14} />{feedback.dor ? 'Senti dor' : 'Senti dor?'}</span>
                  </button>
                </div>
                {feedback.dor && (
                  <p className="pequeno" style={{ color: 'var(--erro)' }}>
                    Dor aguda, em pontada, na articulação, com formigamento ou inchaço: pare o exercício e procure um profissional.
                  </p>
                )}
              </>
            )}
            {!regSe?.concluido ? (
              <>
                <button className="btn bloco" onClick={concluirExercicio} disabled={!series.length}>Concluir exercício</button>
                <button className="btn contorno bloco" onClick={async () => {
                  try {
                    chk(await supabase.from('sessao_exercicios').update({ concluido: true, pulado: true }).eq('sessao_id', sessaoId).eq('treino_exercicio_id', itemId))
                    timer.parar()
                    toast('Exercício pulado hoje')
                    proximo()
                  } catch (e) { toast(e.message) }
                }}>Pular hoje</button>
              </>
            ) : (
              <button className="btn bloco" onClick={proximo}>Próximo exercício <ChevronRight size={18} /></button>
            )}
          </div>
        )}

        {sug && sug.status === 'pendente' && <CardSugestao sug={sug} exercicio={ex} onFeito={() => { carregar(); d.recarregar() }} />}

        <div className="card">
          <h2>Como executar</h2>
          <ol className="limpa">{ex.como.map((c, i) => <li key={i}>{c}</li>)}</ol>
          {ex.erros.length > 0 && (
            <>
              <h3>Erros comuns</h3>
              <ul className="limpa">{ex.erros.map((c, i) => <li key={i}>{c}</li>)}</ul>
            </>
          )}
        </div>

        {altsDoItem.length > 0 && (
          <div className="card">
            <h2>Alternativas de substituição</h2>
            <p className="muted pequeno">Aparelho ocupado ou desconforto? Troque por uma destas opções.</p>
            <div className="lista">
              {altsDoItem.map((a) => (
                <button key={a.id} className="item" style={{ background: 'var(--superficie-2)', boxShadow: 'none' }} onClick={() => setAltAberta(a)}>
                  <Miniatura exercicio={a} />
                  <div className="txt"><b>{a.nome}</b><span className="muted pequeno">{a.grupos.join(' · ')}</span></div>
                  <ChevronRight size={18} color="var(--texto-3)" />
                </button>
              ))}
            </div>
          </div>
        )}

        {tipo === 'forca' && (
          <div className="card">
            <h2>Evolução da carga</h2>
            <Grafico pontos={pontos} unidade="kg" />
          </div>
        )}
        <div className="card">
          <h2>Histórico</h2>
          {hist.length === 0 && <p className="vazio">Nenhum registro ainda.</p>}
          {hist.map((h) => (
            <div key={h.sessao_id} className="linha entre pequeno">
              <span className="muted">{h.data ? fmtData(h.data) : ''}</span>
              <span>
                {h.series
                  .map((s) => (tipo === 'cardio' ? `${Math.round((s.tempo_s || 0) / 60)} min` : tipo === 'tempo' ? `${s.tempo_s}s` : `${s.carga ?? 0}kg×${s.reps}`))
                  .join('  ·  ')}
                {h.series.some((s) => s.dor) ? ' · dor' : ''}
              </span>
            </div>
          ))}
        </div>
      </div>

      {altAberta && (
        <Modal titulo={altAberta.nome} onFechar={() => setAltAberta(null)}>
          <Midia exercicio={altAberta} />
          <ol className="limpa pequeno">{altAberta.como.map((c, i) => <li key={i}>{c}</li>)}</ol>
          {item && (
            <>
              {sessaoId && <button className="btn bloco" onClick={() => trocar(altAberta, false)}>Trocar só neste treino</button>}
              <button className={`btn bloco ${sessaoId ? 'sec' : ''}`} onClick={() => trocar(altAberta, true)}>Trocar na ficha (definitivo)</button>
            </>
          )}
        </Modal>
      )}
    </>
  )
}
