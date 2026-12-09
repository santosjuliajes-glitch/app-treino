import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../supabase'
import { checarConquistas, chk, useDados } from '../lib/dados'
import { DIAS, diaSemana, fmtData, seriesEfetivas, statusPrograma } from '../lib/logica'
import { Miniatura, Topo, useToast } from '../ui'
import { CardSugestao } from './Hoje'

export function prescricao(item, etapaId) {
  const n = seriesEfetivas(item.series, etapaId)
  const lado = item.por_lado ? ' por lado' : ''
  if (item.duracao_min) return `${item.duracao_min} min`
  if (item.tempo_s) return `${n} × ${item.tempo_s} s${lado}`
  return `${n} × ${item.reps}${lado}`
}

export default function Sessao() {
  const { id } = useParams()
  const d = useDados()
  const toast = useToast()
  const [sessao, setSessao] = useState(null)
  const [se, setSe] = useState([])
  const [series, setSeries] = useState([])
  const [sugs, setSugs] = useState([])

  const carregar = async () => {
    const s = chk(await supabase.from('sessoes').select('*').eq('id', id).single())
    setSessao(s)
    setSe(chk(await supabase.from('sessao_exercicios').select('*').eq('sessao_id', id)))
    setSeries(chk(await supabase.from('series_registradas').select('*').eq('sessao_id', id)))
    setSugs(chk(await supabase.from('sugestoes').select('*').eq('sessao_id', id)))
  }
  useEffect(() => {
    carregar()
  }, [id])

  if (!sessao) return <div className="vazio" style={{ paddingTop: 80 }}>Carregando…</div>
  const treino = d.treinos.find((t) => t.id === sessao.treino_id)
  if (!treino) return <div className="vazio">Treino não encontrado.</div>
  const etapaId = statusPrograma(d.programa.inicio, sessao.data).etapa?.id
  const itens = treino.itens.map((i) => ({ item: i, reg: se.find((x) => x.treino_exercicio_id === i.id) }))
  const feitos = itens.filter((x) => x.reg?.concluido).length
  const volume = series.reduce((a, x) => a + (Number(x.carga) || 0) * (x.reps || 0), 0)

  const concluir = async () => {
    chk(await supabase.from('sessoes').update({ status: 'concluida', concluida_em: new Date().toISOString() }).eq('id', id))
    await checarConquistas()
    toast('Treino concluído! 💪')
    await carregar()
    d.recarregar()
  }
  const reabrir = async () => {
    chk(await supabase.from('sessoes').update({ status: 'em_andamento' }).eq('id', id))
    await carregar()
    d.recarregar()
  }

  return (
    <>
      <Topo voltar="/" titulo={`Treino ${treino.letra}`} sub={`${treino.nome} · ${DIAS[diaSemana(sessao.data)]}, ${fmtData(sessao.data)}`} />
      <div className="conteudo">
        <div className="card suave">
          <div className="linha entre">
            <b>{feitos} de {itens.length} exercícios</b>
            <span className={`chip ${sessao.status === 'concluida' ? 'verde' : 'amarelo'}`}>{sessao.status === 'concluida' ? 'Concluído' : 'Em andamento'}</span>
          </div>
          <div className="barra cinza"><div style={{ width: (itens.length ? (feitos / itens.length) * 100 : 0) + '%' }} /></div>
          {etapaId === 'adaptacao' && <p className="pequeno">Semana de adaptação: faça só 2 séries de cada exercício, com cargas leves.</p>}
        </div>

        <div className="lista">
          {itens.map(({ item, reg }) => {
            const ex = d.exPorId[reg?.exercicio_id || item.exercicio_id]
            const trocado = reg && reg.exercicio_id !== item.exercicio_id
            return (
              <Link key={item.id} to={`/exercicio/${ex.id}?sessao=${id}&item=${item.id}`} className={`item ${reg?.concluido ? 'feito' : ''}`}>
                <Miniatura exercicio={ex} />
                <div className="txt">
                  <b>{ex.nome}</b>
                  <span className="muted pequeno">
                    {prescricao(item, etapaId)}
                    {item.carga_alvo ? ` · ${item.carga_alvo} kg` : ''}
                    {trocado ? ' · trocado hoje' : ''}
                  </span>
                </div>
                <span className={`check ${reg?.concluido ? 'on' : ''}`}>{reg?.concluido ? '✓' : ''}</span>
              </Link>
            )
          })}
        </div>

        {sugs.filter((s) => s.status === 'pendente').map((s) => (
          <CardSugestao key={s.id} sug={s} exercicio={d.exPorId[s.exercicio_id]} onFeito={carregar} />
        ))}

        {sessao.status === 'concluida' ? (
          <div className="card">
            <h2>Resumo</h2>
            <div className="grade3">
              <div><div className="num">{feitos}</div><div className="muted pequeno">exercícios</div></div>
              <div><div className="num">{series.length}</div><div className="muted pequeno">séries</div></div>
              <div><div className="num">{Math.round(volume)}</div><div className="muted pequeno">kg levantados</div></div>
            </div>
            <button className="btn cinza" onClick={reabrir}>Reabrir treino</button>
          </div>
        ) : (
          <button className="btn bloco" onClick={concluir} disabled={feitos === 0}>
            {feitos < itens.length ? `Concluir treino (${itens.length - feitos} pendentes)` : 'Concluir treino'}
          </button>
        )}
      </div>
    </>
  )
}
