import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Activity, ArrowRight, Check, ChevronRight, Pause, Play, Square } from 'lucide-react'
import { supabase } from '../supabase'
import { checarConquistas, chk, encerrarSessao, pausarSessao, retomarSessao, segundosDeTreino, useDados } from '../lib/dados'
import { DIAS, diaSemana, fmtData, seriesEfetivas, statusPrograma } from '../lib/logica'
import { Miniatura, Modal, Topo, useTimer, useToast } from '../ui'
import { CardSugestao } from './Hoje'

export function prescricao(item, etapaId) {
  const n = seriesEfetivas(item.series, etapaId)
  const lado = item.por_lado ? ' por lado' : ''
  if (item.duracao_min) return `${item.duracao_min} min`
  if (item.tempo_s) return `${n} × ${item.tempo_s} s${lado}`
  return `${n} × ${item.reps}${lado}`
}

function Cronometro({ sessao }) {
  const [, setTique] = useState(0)
  const rodando = sessao.status !== 'concluida' && !sessao.pausado_em && sessao.iniciado_em
  useEffect(() => {
    if (!rodando) return
    const t = setInterval(() => setTique((x) => x + 1), 1000)
    return () => clearInterval(t)
  }, [rodando])
  const s = segundosDeTreino(sessao)
  const z = (n) => String(n).padStart(2, '0')
  return <span className="grande" style={{ opacity: sessao.pausado_em ? 0.45 : 1 }}>{z(Math.floor(s / 3600))}:{z(Math.floor((s % 3600) / 60))}:{z(s % 60)}</span>
}

export default function Sessao() {
  const { id } = useParams()
  const d = useDados()
  const nav = useNavigate()
  const toast = useToast()
  const [sessao, setSessao] = useState(null)
  const [se, setSe] = useState([])
  const [series, setSeries] = useState([])
  const [sugs, setSugs] = useState([])
  const [parar, setParar] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const timer = useTimer()

  const carregar = async () => {
    const s = chk(await supabase.from('sessoes').select('*').eq('id', id).single())
    setSessao(s)
    setSe(chk(await supabase.from('sessao_exercicios').select('*').eq('sessao_id', id)))
    setSeries(chk(await supabase.from('series_registradas').select('*').eq('sessao_id', id)))
    setSugs(chk(await supabase.from('sugestoes').select('*').eq('sessao_id', id)))
  }
  useEffect(() => { carregar() }, [id])

  if (!sessao) return <div className="vazio" style={{ paddingTop: 80 }}>Carregando…</div>
  const treino = d.treinos.find((t) => t.id === sessao.treino_id)
  if (!treino) return <div className="vazio">Treino não encontrado.</div>
  const etapaId = d.etapaEm(sessao.data)?.id
  const itens = treino.itens.map((i) => ({ item: i, reg: se.find((x) => x.treino_exercicio_id === i.id) }))
  const feitos = itens.filter((x) => x.reg?.concluido).length
  const pulados = itens.filter((x) => x.reg?.pulado).length
  const volume = series.reduce((a, x) => a + (Number(x.carga) || 0) * (x.reps || 0), 0)
  const atual = itens.find((x) => !x.reg?.concluido)
  const concluida = sessao.status === 'concluida'
  const exAtual = atual && d.exPorId[atual.reg?.exercicio_id || atual.item.exercicio_id]

  const acao = async (fn) => {
    setOcupado(true)
    try {
      setSessao(await fn(sessao))
    } catch (e) {
      toast(e.message)
    } finally {
      setOcupado(false)
    }
  }
  const pausar = () => { timer.parar(); acao(pausarSessao) }
  const retomar = () => acao(retomarSessao)
  const salvarEncerrar = async () => {
    setParar(false)
    timer.parar()
    await acao(encerrarSessao)
    await checarConquistas()
    toast('Treino salvo!')
    await carregar()
    d.recarregar()
  }
  const descartar = async () => {
    setParar(false)
    timer.parar()
    chk(await supabase.from('sessoes').delete().eq('id', id))
    await d.recarregar()
    toast('Treino descartado')
    nav('/', { replace: true })
  }
  const reabrir = async () => {
    chk(await supabase.from('sessoes').update({ status: 'em_andamento', concluida_em: null }).eq('id', id))
    await carregar()
    d.recarregar()
  }
  const abrir = (x) => nav(`/exercicio/${x.reg?.exercicio_id || x.item.exercicio_id}?sessao=${id}&item=${x.item.id}`)

  return (
    <>
      <Topo voltar="/" titulo={`Treino ${treino.letra}`} sub={`${treino.nome} · ${DIAS[diaSemana(sessao.data)]}, ${fmtData(sessao.data)}`} />
      <div className="conteudo">
        <div style={{ textAlign: 'center', display: 'grid', gap: 8, padding: '6px 0 4px', justifyItems: 'center' }}>
          <Cronometro sessao={sessao} />
          <span className="pequeno" style={{ color: concluida ? 'var(--ok)' : sessao.pausado_em ? 'var(--texto-2)' : 'var(--laranja-escuro)', fontWeight: 600, display: 'inline-flex', gap: 6, alignItems: 'center' }}>
            {concluida ? <><Check size={15} /> Treino concluído</> : sessao.pausado_em ? <><Pause size={15} /> Pausado · {feitos} de {itens.length} exercícios</> : <><Activity size={15} /> Treinando · {feitos} de {itens.length} exercícios</>}
          </span>
          {!concluida && (
            <div className="linha" style={{ gap: 18, marginTop: 6 }}>
              {sessao.pausado_em ? (
                <button className="btn" style={{ width: 64, height: 64, borderRadius: '50%', padding: 0 }} aria-label="Retomar treino" onClick={retomar} disabled={ocupado}>
                  <Play size={26} fill="currentColor" />
                </button>
              ) : (
                <button className="btn cinza" style={{ width: 64, height: 64, borderRadius: '50%', padding: 0 }} aria-label="Pausar treino" onClick={pausar} disabled={ocupado}>
                  <Pause size={26} fill="currentColor" />
                </button>
              )}
              <button className="btn" style={{ width: 64, height: 64, borderRadius: '50%', padding: 0, background: 'var(--grafite)' }} aria-label="Parar treino" onClick={() => setParar(true)} disabled={ocupado}>
                <Square size={22} fill="currentColor" />
              </button>
            </div>
          )}
          {!concluida && <span className="muted pequeno">{sessao.pausado_em ? 'Retomar' : 'Pausar'} · Encerrar</span>}
        </div>

        {etapaId === 'adaptacao' && !concluida && (
          <div className="card salvia"><p className="pequeno"><b>Semana de adaptação:</b> só 2 séries por exercício, com cargas leves. O foco agora é aprender a execução.</p></div>
        )}

        {atual && exAtual && !concluida && (
          <button className="card" style={{ border: 0, textAlign: 'left', cursor: 'pointer' }} onClick={() => abrir(atual)}>
            <div className="linha entre">
              <div>
                <h2>{exAtual.nome}</h2>
                <span className="muted pequeno">{prescricao(atual.item, etapaId)}</span>
              </div>
              <span className="chip laranja">Agora</span>
            </div>
            {exAtual.midia?.[0] && <div className="midia"><img src={exAtual.midia[0]} alt={exAtual.nome} /></div>}
            <div className="grade2">
              <div>
                <div className="muted pequeno">Carga</div>
                <div className="num">{atual.item.carga_alvo ?? '—'}<span className="muted pequeno"> kg</span></div>
              </div>
              <div style={{ borderLeft: '1px solid var(--linha)', paddingLeft: 14 }}>
                <div className="muted pequeno">{atual.item.duracao_min ? 'Tempo' : atual.item.tempo_s ? 'Segundos' : 'Repetições'}</div>
                <div className="num">{atual.item.duracao_min ?? atual.item.tempo_s ?? atual.item.reps}<span className="muted pequeno"> {atual.item.duracao_min ? 'min' : atual.item.tempo_s ? 's' : 'reps'}</span></div>
              </div>
            </div>
            <span className="btn bloco">Registrar séries <ArrowRight size={18} /></span>
          </button>
        )}

        {sugs.filter((s) => s.status === 'pendente').map((s) => (
          <CardSugestao key={s.id} sug={s} exercicio={d.exPorId[s.exercicio_id]} onFeito={carregar} />
        ))}

        <div className="secao"><h2>{concluida ? 'Exercícios' : 'Sequência'}</h2></div>
        <div className="lista">
          {itens.map((x) => {
            const ex = d.exPorId[x.reg?.exercicio_id || x.item.exercicio_id]
            const trocado = x.reg && x.reg.exercicio_id !== x.item.exercicio_id
            return (
              <Link key={x.item.id} to={`/exercicio/${ex.id}?sessao=${id}&item=${x.item.id}`} className={`item ${x.reg?.concluido ? 'feito' : ''}`}>
                <Miniatura exercicio={ex} />
                <div className="txt">
                  <b>{ex.nome}</b>
                  <span className="muted pequeno">
                    {prescricao(x.item, etapaId)}
                    {x.item.carga_alvo ? ` · ${x.item.carga_alvo} kg` : ''}
                    {trocado ? ' · trocado hoje' : ''}
                    {x.reg?.pulado ? ' · pulado hoje' : ''}
                  </span>
                </div>
                {x.reg?.pulado ? <span className="chip">Pulado</span> : x.reg?.concluido ? <span className="check on"><Check size={16} /></span> : <ChevronRight size={18} color="var(--texto-3)" />}
              </Link>
            )
          })}
        </div>

        {concluida && (
          <div className="card">
            <h2>Resumo</h2>
            <div className="grade3">
              <div><div className="num">{feitos - pulados}</div><div className="muted pequeno">exercícios{pulados ? ` (${pulados} pulado${pulados > 1 ? 's' : ''})` : ''}</div></div>
              <div><div className="num">{series.length}</div><div className="muted pequeno">séries</div></div>
              <div><div className="num">{Math.round(volume).toLocaleString('pt-BR')}</div><div className="muted pequeno">kg levantados</div></div>
            </div>
            <button className="btn cinza" onClick={reabrir}>Reabrir treino</button>
          </div>
        )}
      </div>
      {parar && (
        <Modal titulo="Encerrar treino?" onFechar={() => setParar(false)}>
          <p className="muted">
            {series.length
              ? `Você fez ${feitos} de ${itens.length} exercícios (${series.length} séries registradas).`
              : 'Nenhuma série foi registrada neste treino.'}
          </p>
          {series.length > 0 && <button className="btn bloco" onClick={salvarEncerrar}><Check size={18} /> Salvar e encerrar</button>}
          <button className="btn cinza bloco" onClick={() => setParar(false)}>Continuar treinando</button>
          <button className="btn perigo bloco" onClick={descartar}>Descartar treino</button>
          {series.length > 0 && <p className="muted pequeno">Descartar apaga as séries registradas hoje neste treino.</p>}
        </Modal>
      )}
    </>
  )
}
