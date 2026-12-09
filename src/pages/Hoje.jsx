import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../supabase'
import { abrirSessao, chk, responderSugestao, useDados } from '../lib/dados'
import { DIAS, DIAS_CURTOS, avisoPeso, diaSemana, fmtData, somaDias } from '../lib/logica'
import { Miniatura, Rodape, Topo, useToast } from '../ui'
import { useFalta } from './Falta'

const ROTULO = { concluida: ['Concluído', 'verde'], falta: ['Falta', 'vermelho'], em_andamento: ['Em andamento', 'amarelo'], planejada: ['Planejado', 'rosa'], pendente: ['Sem registro', 'amarelo'] }

export function ItemTreino({ item, falta, compacto }) {
  const nav = useNavigate()
  const toast = useToast()
  const [abrindo, setAbrindo] = useState(false)
  const [rot, cor] = ROTULO[item.status] || ROTULO.planejada
  const iniciar = async () => {
    setAbrindo(true)
    try {
      const s = await abrirSessao({ treino: item.treino, data: item.data, sessaoExistente: item.sessao })
      nav(`/sessao/${s.id}`)
    } catch (e) {
      toast(e.message)
      setAbrindo(false)
    }
  }
  return (
    <div className="card">
      <div className="linha entre">
        <div>
          <div className="muted pequeno">
            {DIAS[diaSemana(item.data)]} · {fmtData(item.data)}
            {item.remarcadaDe && ` · remarcado de ${fmtData(item.remarcadaDe)}`}
          </div>
          <h2>Treino {item.treino.letra} — {item.treino.nome}</h2>
          <div className="muted pequeno">{item.treino.itens.length} exercícios</div>
        </div>
        <span className={`chip ${cor}`}>{rot}</span>
      </div>
      {item.remarcadaPara && <p className="muted pequeno">Remarcado para {fmtData(item.remarcadaPara)}.</p>}
      {item.status !== 'falta' && (
        <div className="linha">
          <button className="btn" style={{ flex: 1 }} onClick={iniciar} disabled={abrindo}>
            {item.status === 'concluida' ? 'Ver treino' : item.status === 'em_andamento' ? 'Continuar treino' : item.status === 'pendente' ? 'Registrar que fiz' : 'Iniciar treino'}
          </button>
          {!compacto && item.status !== 'concluida' && (
            <button className="btn cinza" onClick={() => falta.registrar(item)}>
              Faltei
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export function CardSugestao({ sug, exercicio, onFeito }) {
  const [carga, setCarga] = useState(sug.carga_sugerida ?? '')
  const toast = useToast()
  const cor = { aumentar: 'verde', manter: 'rosa', reduzir: 'amarelo', trocar: 'amarelo' }[sug.tipo]
  const titulo = { aumentar: 'Sugestão: aumentar carga', manter: 'Sugestão: manter a carga', reduzir: 'Sugestão: reduzir carga', trocar: 'Sugestão: trocar exercício' }[sug.tipo]
  const responder = async (aceitar) => {
    await responderSugestao(sug, aceitar, carga === '' ? null : Number(carga))
    toast(aceitar ? 'Carga da ficha atualizada' : 'Sugestão ignorada')
    onFeito?.()
  }
  return (
    <div className="card suave">
      <div className="linha entre">
        <b>{exercicio?.nome}</b>
        <span className={`chip ${cor}`}>{titulo.replace('Sugestão: ', '')}</span>
      </div>
      <p className="pequeno">{sug.motivo}</p>
      {sug.tipo !== 'manter' && sug.carga_sugerida != null && (
        <div className="linha">
          <span className="muted pequeno">De {sug.carga_atual} kg para</span>
          <input type="number" inputMode="decimal" step="0.5" style={{ width: 96 }} value={carga} onChange={(e) => setCarga(e.target.value)} aria-label="Carga sugerida" />
          <span className="muted pequeno">kg</span>
        </div>
      )}
      <div className="linha">
        {sug.tipo === 'manter' ? (
          <button className="btn sec peq" style={{ flex: 1 }} onClick={() => responder(false)}>Ok, entendi</button>
        ) : (
          <>
            <button className="btn peq" style={{ flex: 1 }} onClick={() => responder(true)}>Aceitar</button>
            <button className="btn cinza peq" style={{ flex: 1 }} onClick={() => responder(false)}>Agora não</button>
          </>
        )}
      </div>
    </div>
  )
}

export default function Hoje() {
  const d = useDados()
  const falta = useFalta()
  const [sugs, setSugs] = useState([])
  const [medidas, setMedidas] = useState([])
  const carregarSugs = async () => {
    setSugs(chk(await supabase.from('sugestoes').select('*').eq('status', 'pendente').order('created_at', { ascending: false }).limit(10)))
  }
  useEffect(() => {
    carregarSugs()
    supabase.from('medidas').select('data,peso').order('data').then((r) => setMedidas(r.data || []))
  }, [d.sessoes])

  const { status, hoje } = d
  const doDia = d.semanaAtual.find((x) => x.data === hoje)?.itens || []
  const pendentes = d.agendaDe(somaDias(hoje, -6), somaDias(hoje, -1)).flatMap((x) => x.itens).filter((i) => i.status === 'pendente')
  const proximo = d.agendaDe(somaDias(hoje, 1), somaDias(hoje, 8)).flatMap((x) => x.itens).find((i) => i.status === 'planejada')
  const aviso = avisoPeso(medidas, d.perfil?.altura_cm)

  return (
    <>
      <Topo
        titulo={`Olá${d.perfil?.nome ? ', ' + d.perfil.nome : ''}!`}
        sub={new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
        direita={<Link to="/perfil" className="voltar" aria-label="Perfil" style={{ display: 'grid', placeItems: 'center', textDecoration: 'none' }}>⚙︎</Link>}
      />
      <div className="conteudo">
        <div className="card rosa">
          {status.antes ? (
            <p>Seu programa começa em {fmtData(d.programa.inicio)}.</p>
          ) : (
            <>
              <div className="linha entre">
                <div>
                  <div className="muted pequeno">Programa de 90 dias</div>
                  <div className="num">Dia {Math.min(status.dia, 90)} de 90</div>
                </div>
                <span className="chip" style={{ background: 'rgba(255,255,255,.25)', color: '#fff' }}>
                  Semana {status.semana} · {status.etapa.nome}
                </span>
              </div>
              <div className="barra"><div style={{ width: status.pct + '%' }} /></div>
              <p className="pequeno">{status.concluido ? 'Programa concluído! Veja seus resultados e planeje o próximo ciclo.' : status.etapa.orientacao}</p>
            </>
          )}
        </div>

        {aviso && <div className="card alerta"><p className="pequeno">{aviso}</p></div>}

        <h2>Treino de hoje</h2>
        {doDia.length ? (
          doDia.map((it) => <ItemTreino key={it.treino.id + it.data} item={it} falta={falta} />)
        ) : (
          <div className="card">
            <b>Dia de descanso 🌸</b>
            <p className="muted">Descansar também faz o músculo crescer. Hidrate-se e cuide do sono.</p>
            {proximo && <p className="pequeno">Próximo: treino {proximo.treino.letra} na {DIAS[diaSemana(proximo.data)].toLowerCase()} ({fmtData(proximo.data)}).</p>}
          </div>
        )}

        {pendentes.length > 0 && (
          <>
            <h2>Treinos sem registro</h2>
            {pendentes.map((it) => (
              <ItemTreino key={it.treino.id + it.data} item={it} falta={falta} />
            ))}
          </>
        )}

        {sugs.length > 0 && (
          <>
            <h2>Sugestões de carga</h2>
            {sugs.map((s) => (
              <CardSugestao key={s.id} sug={s} exercicio={d.exPorId[s.exercicio_id]} onFeito={carregarSugs} />
            ))}
          </>
        )}

        <h2>Esta semana</h2>
        <div className="card">
          <div className="grade3" style={{ gridTemplateColumns: 'repeat(7,1fr)', gap: 4 }}>
            {d.semanaAtual.map((dia) => {
              const it = dia.itens[0]
              const cls = it ? (it.status === 'concluida' ? 'chip verde' : it.status === 'falta' ? 'chip vermelho' : it.status === 'pendente' ? 'chip amarelo' : 'chip rosa') : 'chip'
              return (
                <div key={dia.data} style={{ display: 'grid', justifyItems: 'center', gap: 4 }}>
                  <span className="pequeno muted" style={{ fontWeight: dia.data === hoje ? 700 : 400 }}>{DIAS_CURTOS[diaSemana(dia.data)]}</span>
                  <span className={cls} style={{ minWidth: 30, justifyContent: 'center' }}>{dia.itens.map((i) => i.treino.letra).join('') || '·'}</span>
                </div>
              )
            })}
          </div>
        </div>

        {doDia[0] && doDia[0].treino.itens.length > 0 && (
          <>
            <h2>Exercícios de hoje</h2>
            <div className="lista">
              {doDia[0].treino.itens.map((i) => {
                const ex = d.exPorId[i.exercicio_id]
                return (
                  <Link key={i.id} to={`/exercicio/${ex.id}?item=${i.id}`} className="item">
                    <Miniatura exercicio={ex} />
                    <div className="txt">
                      <b>{ex.nome}</b>
                      <span className="muted pequeno">{ex.grupos.join(' · ')}</span>
                    </div>
                  </Link>
                )
              })}
            </div>
          </>
        )}
        <Rodape />
      </div>
      {falta.elemento}
    </>
  )
}
