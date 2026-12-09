import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, CalendarDays, Clock, Droplet, Dumbbell, Flame, Layers, ListChecks, TrendingDown, TrendingUp, UserRound, Minus } from 'lucide-react'
import { supabase } from '../supabase'
import { abrirSessao, chk, responderSugestao, useDados } from '../lib/dados'
import { DIAS, DIAS_CURTOS, avisoPeso, diaSemana, fmtData, inicioSemana, proporAdiantar, somaDias } from '../lib/logica'
import { Rodape, useToast } from '../ui'
import { useFalta } from './Falta'
import { treinarHoje } from './Iniciar'

const ROTULO = {
  concluida: ['Concluído', 'ok'],
  falta: ['Falta', 'erro'],
  em_andamento: ['Em andamento', 'laranja'],
  planejada: ['Planejado', 'salvia'],
  pendente: ['Sem registro', 'aviso'],
  remarcado: ['Remarcado', ''],
}

export const NOME_GRUPO = { quadriceps: 'Quadríceps', gluteos: 'Glúteos', posterior: 'Posterior de coxa', adutores: 'Adutores e abdutores', panturrilha: 'Panturrilhas', costas: 'Costas', peito: 'Peitoral', ombros: 'Ombros', biceps: 'Bíceps', triceps: 'Tríceps', abdomen: 'Abdômen' }

export function minutosEstimados(treino, descansoPadrao = 90) {
  const s = treino.itens.reduce((acc, i) => acc + (i.duracao_min ? i.duracao_min * 60 : i.series * (45 + (i.descanso_s || descansoPadrao))), 0)
  return Math.max(5, Math.round(s / 60 / 5) * 5)
}

function Anel({ pct }) {
  const r = 32, c = 2 * Math.PI * r
  return (
    <div className="anel" aria-label={`${pct}% da meta`}>
      <svg viewBox="0 0 76 76">
        <circle cx="38" cy="38" r={r} fill="none" stroke="rgba(255,255,255,.3)" strokeWidth="7" />
        <circle cx="38" cy="38" r={r} fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} />
      </svg>
      <span>{pct}%</span>
    </div>
  )
}

// Card escuro "plano do dia", no estilo da referência
export function CardPlano({ item, onIniciar, abrindo, d }) {
  const ex = d.exPorId[item.treino.itens[0]?.exercicio_id]
  const grupos = item.treino.grupos.map((g) => NOME_GRUPO[g] || g)
  const [rot] = ROTULO[item.status] || ROTULO.planejada
  return (
    <div className="plano">
      {ex?.midia?.[0] ? <img src={ex.midia[0]} alt="" /> : <div />}
      <div className="info">
        <div style={{ display: 'grid', gap: 6 }}>
          <span className="chip vidro" style={{ justifySelf: 'start' }}>Treino {item.treino.letra} · {rot}</span>
          <h2>{item.treino.nome}</h2>
          <div className="pequeno" style={{ color: 'rgba(255,255,255,.7)' }}>{grupos.join(' · ')}</div>
        </div>
        <div className="meta">
          <span><Clock size={14} /> ~{minutosEstimados(item.treino, d.perfil?.descanso_padrao)} min</span>
          <span><Layers size={14} /> {item.treino.itens.length} exercícios</span>
        </div>
      </div>
      {item.status !== 'falta' && item.status !== 'remarcado' && (
        <button className="btn redondo ir" aria-label={item.status === 'concluida' ? 'Ver treino' : 'Começar treino'} onClick={onIniciar} disabled={abrindo}>
          <ArrowRight size={20} />
        </button>
      )}
    </div>
  )
}

export function ItemTreino({ item, falta }) {
  const nav = useNavigate()
  const toast = useToast()
  const d = useDados()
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
  const ex = d.exPorId[item.treino.itens[0]?.exercicio_id]
  return (
    <div className="card" style={{ gap: 10 }}>
      <div className="linha">
        {ex?.midia?.[0] ? <img className="thumb" src={ex.midia[0]} alt="" /> : <div className="thumb" />}
        <div style={{ flex: 1 }}>
          <div className="muted pequeno">
            {DIAS[diaSemana(item.data)]}, {fmtData(item.data)}
            {item.remarcadaDe && ` · remarcado de ${fmtData(item.remarcadaDe)}`}
          </div>
          <b>Treino {item.treino.letra} · {item.treino.nome}</b>
        </div>
        <span className={`chip ${cor}`}>{rot}</span>
      </div>
      {item.remarcadaPara && <p className="muted pequeno">Remarcado para {DIAS[diaSemana(item.remarcadaPara)].toLowerCase()}, {fmtData(item.remarcadaPara)}.</p>}
      {item.status !== 'falta' && item.status !== 'remarcado' && (
        <div className="linha">
          <button className="btn peq" style={{ flex: 1 }} onClick={iniciar} disabled={abrindo}>
            {item.status === 'concluida' ? 'Ver treino' : item.status === 'em_andamento' ? 'Continuar' : item.status === 'pendente' ? 'Registrar que fiz' : 'Começar'}
          </button>
          {item.status !== 'concluida' && falta && (
            <button className="btn contorno peq" onClick={() => falta.registrar(item)}>Faltei</button>
          )}
        </div>
      )}
    </div>
  )
}

export function CardSugestao({ sug, exercicio, onFeito }) {
  const [carga, setCarga] = useState(sug.carga_sugerida ?? '')
  const toast = useToast()
  const cfg = {
    aumentar: ['Aumentar carga', 'ok', TrendingUp],
    manter: ['Manter carga', 'salvia', Minus],
    reduzir: ['Reduzir carga', 'aviso', TrendingDown],
    trocar: ['Trocar exercício', 'aviso', TrendingDown],
  }[sug.tipo]
  const Icone = cfg[2]
  const responder = async (aceitar) => {
    await responderSugestao(sug, aceitar, carga === '' ? null : Number(carga))
    toast(aceitar ? 'Carga da ficha atualizada' : 'Sugestão dispensada')
    onFeito?.()
  }
  return (
    <div className="card">
      <div className="linha">
        <span className={`icone-circ ${sug.tipo === 'aumentar' ? 'laranja' : ''}`}><Icone size={18} /></span>
        <div style={{ flex: 1 }}>
          <b>{exercicio?.nome}</b>
          <div className="muted pequeno">{cfg[0]}</div>
        </div>
        {sug.tipo !== 'manter' && sug.carga_sugerida != null && <span className={`chip ${cfg[1]}`}>{sug.carga_atual} → {sug.carga_sugerida} kg</span>}
      </div>
      <p className="pequeno muted">{sug.motivo}</p>
      {sug.tipo !== 'manter' && sug.carga_sugerida != null && (
        <div className="linha">
          <span className="muted pequeno" style={{ flex: 1 }}>Nova carga da ficha</span>
          <input type="number" inputMode="decimal" step="0.5" style={{ width: 100 }} value={carga} onChange={(e) => setCarga(e.target.value)} aria-label="Carga sugerida em kg" />
          <span className="muted pequeno">kg</span>
        </div>
      )}
      <div className="linha">
        {sug.tipo === 'manter' ? (
          <button className="btn cinza peq" style={{ flex: 1 }} onClick={() => responder(false)}>Entendi</button>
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

function saudacao() {
  const h = new Date().getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

export default function Hoje({ onIniciar }) {
  const d = useDados()
  const nav = useNavigate()
  const toast = useToast()
  const falta = useFalta()
  const [sugs, setSugs] = useState([])
  const [medidas, setMedidas] = useState([])
  const [volume, setVolume] = useState(0)
  const [abrindo, setAbrindo] = useState(false)
  const carregarSugs = async () => {
    setSugs(chk(await supabase.from('sugestoes').select('*').eq('status', 'pendente').order('created_at', { ascending: false }).limit(10)))
  }
  useEffect(() => {
    carregarSugs()
    supabase.from('medidas').select('data,peso').order('data').then((r) => setMedidas(r.data || []))
    supabase
      .from('series_registradas')
      .select('carga,reps,sessao:sessoes!inner(data)')
      .gte('sessao.data', inicioSemana(d.hoje))
      .then((r) => setVolume((r.data || []).reduce((a, x) => a + (Number(x.carga) || 0) * (x.reps || 0), 0)))
  }, [d.sessoes])

  const { status, hoje } = d
  const semana = d.semanaAtual
  const itensSemana = semana.flatMap((x) => x.itens).filter((i) => i.status !== 'remarcado')
  const feitosSemana = itensSemana.filter((i) => i.status === 'concluida').length
  const metaSemana = Math.max(itensSemana.length, 1)
  const pct = Math.round((feitosSemana / metaSemana) * 100)
  const totalFeitos = d.sessoes.filter((s) => s.status === 'concluida').length
  const doDia = (semana.find((x) => x.data === hoje)?.itens || []).filter((i) => i.status !== 'remarcado')
  const principal = doDia.find((i) => i.status !== 'falta') || doDia[0]
  const pendentes = d.agendaDe(somaDias(hoje, -6), somaDias(hoje, -1)).flatMap((x) => x.itens).filter((i) => i.status === 'pendente')
  const adiantar = !principal ? proporAdiantar({ agenda: d.agendaDe(somaDias(hoje, -2), somaDias(hoje, 7)), hoje }) : null
  const aviso = avisoPeso(medidas, d.perfil?.altura_cm)

  const iniciar = async (item) => {
    setAbrindo(true)
    try {
      const s = await abrirSessao({ treino: item.treino, data: item.data, sessaoExistente: item.sessao })
      nav(`/sessao/${s.id}`)
    } catch (e) {
      toast(e.message)
      setAbrindo(false)
    }
  }
  const fazerAdiantado = async () => {
    setAbrindo(true)
    try {
      const s = await treinarHoje({ d, treino: adiantar.treino })
      await d.recarregar()
      nav(`/sessao/${s.id}`)
    } catch (e) {
      toast(e.message)
      setAbrindo(false)
    }
  }

  return (
    <>
      <div className="topo" style={{ alignItems: 'flex-start', paddingTop: 26 }}>
        <div>
          <div className="muted" style={{ fontSize: '1rem' }}>{saudacao()},</div>
          <h1>{d.perfil?.nome || new Date().toLocaleDateString('pt-BR', { weekday: 'long' }).replace(/^./, (c) => c.toUpperCase())}</h1>
          <div className="sub">{d.perfil?.nome ? 'Pronta para o treino de hoje?' : new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}</div>
        </div>
        <Link to="/perfil" className="voltar" aria-label="Perfil"><UserRound size={20} /></Link>
      </div>
      <div className="conteudo">
        <div className="card laranja">
          <div className="linha entre">
            <div style={{ display: 'grid', gap: 6 }}>
              <span className="muted pequeno" style={{ fontWeight: 600 }}>Meta da semana</span>
              <b style={{ fontSize: '1.15rem' }}>{feitosSemana} de {itensSemana.length} treinos</b>
              <div className="barra" style={{ width: 170 }}><div style={{ width: pct + '%' }} /></div>
            </div>
            <Anel pct={pct} />
          </div>
        </div>

        <div className="grade2">
          <div className="stat">
            <span className="rot">Programa</span>
            <span className="valor">Dia {Math.max(1, Math.min(status.dia, 90))}</span>
            <span className="unid">de 90 · {status.etapa?.nome || 'começa em breve'}</span>
            <span className="icone-bolha"><CalendarDays size={18} /></span>
          </div>
          <div className="stat">
            <span className="rot">Volume na semana</span>
            <span className="valor">{Math.round(volume).toLocaleString('pt-BR')}</span>
            <span className="unid">kg · {totalFeitos} treino{totalFeitos === 1 ? '' : 's'} no total</span>
            <span className="icone-bolha"><Flame size={18} /></span>
          </div>
        </div>

        {aviso && <div className="card alerta"><p className="pequeno">{aviso}</p></div>}

        <div className="secao"><h2>Treino de hoje</h2><Link to="/treinos">Ver agenda</Link></div>
        {principal ? (
          <>
            <CardPlano item={principal} d={d} abrindo={abrindo} onIniciar={() => iniciar(principal)} />
            {status.etapa && principal.status !== 'concluida' && <p className="muted pequeno" style={{ marginTop: -4 }}>{status.etapa.nome}: {status.etapa.orientacao}</p>}
            {principal.status !== 'concluida' && principal.status !== 'falta' && (
              <button className="btn contorno peq" style={{ justifySelf: 'start' }} onClick={() => falta.registrar(principal)}>Não vou conseguir treinar hoje</button>
            )}
          </>
        ) : (
          <div className="card cinza">
            <b>Hoje é dia de descanso</b>
            <p className="muted">Descansar faz parte do ganho de massa muscular. Se quiser treinar mesmo assim:</p>
            {adiantar ? (
              <button className="btn" onClick={fazerAdiantado} disabled={abrindo}>
                Fazer o treino {adiantar.treino.letra} hoje <ArrowRight size={18} />
              </button>
            ) : (
              <p className="pequeno muted">Nenhum treino desta semana pode ser feito hoje sem quebrar as 48 h de recuperação.</p>
            )}
            <button className="btn branco peq" onClick={onIniciar}>Escolher outro treino</button>
          </div>
        )}

        <div className="card">
          <div className="semana">
            {semana.map((dia) => {
              const it = dia.itens.find((i) => i.status !== 'remarcado')
              const cls = it ? it.status : ''
              return (
                <div key={dia.data} className="dia">
                  <span style={{ color: dia.data === hoje ? 'var(--texto)' : undefined }}>{DIAS_CURTOS[diaSemana(dia.data)]}</span>
                  <span className={`bola ${cls} ${dia.data === hoje ? 'hoje' : ''}`}>{it ? it.treino.letra : '·'}</span>
                </div>
              )
            })}
          </div>
        </div>

        {pendentes.length > 0 && (
          <>
            <div className="secao"><h2>Sem registro</h2></div>
            {pendentes.map((it) => <ItemTreino key={it.treino.id + it.data} item={it} falta={falta} />)}
          </>
        )}

        {sugs.length > 0 && (
          <>
            <div className="secao"><h2>Sugestões de carga</h2></div>
            {sugs.map((s) => <CardSugestao key={s.id} sug={s} exercicio={d.exPorId[s.exercicio_id]} onFeito={carregarSugs} />)}
          </>
        )}

        <div className="secao"><h2>Atalhos</h2></div>
        <div className="acoes">
          <button className="acao" onClick={onIniciar}><Dumbbell />Iniciar treino</button>
          <Link className="acao" to="/treinos"><ListChecks />Fichas</Link>
          <Link className="acao" to="/habitos"><Droplet />Hábitos</Link>
          <Link className="acao" to="/evolucao"><TrendingUp />Evolução</Link>
        </div>
        <Rodape />
      </div>
      {falta.elemento}
    </>
  )
}
