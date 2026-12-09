import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AlertTriangle, ChevronRight, Clock, Layers, Play, RotateCcw, Target, X } from 'lucide-react'
import { abrirSessao, chk, useDados } from '../lib/dados'
import { supabase } from '../supabase'
import { Modal } from '../ui'
import MudarFoco from './FocoTreino'
import { DIAS, diaSemana, fmtData, somaDias, statusPrograma } from '../lib/logica'
import { Miniatura, Topo, useToast } from '../ui'
import { NOME_GRUPO, minutosEstimados } from './Hoje'
import { avisoRecuperacao, treinarHoje } from './Iniciar'
import { prescricao } from './Sessao'

// Prévia do treino: mostra a ficha. Só começa quando a usuária dá play.
export default function Previa() {
  const { treinoId } = useParams()
  const [qs] = useSearchParams()
  const d = useDados()
  const nav = useNavigate()
  const toast = useToast()
  const [abrindo, setAbrindo] = useState(false)
  const [tirar, setTirar] = useState(null)
  const [foco, setFoco] = useState(false)
  const data = qs.get('data') || d.hoje
  const treino = d.treinos.find((t) => t.id === treinoId)
  if (!treino) return <div className="vazio">Treino não encontrado.</div>

  const item = d
    .agendaDe(somaDias(data, -1), somaDias(data, 1))
    .flatMap((x) => x.itens)
    .find((i) => i.data === data && i.treino.id === treino.id && i.status !== 'remarcado')
  const sessao = item?.sessao || d.sessoes.find((s) => s.treino_id === treino.id && s.data === data)
  const st = sessao?.status
  const etapaId = d.etapaEm(data)?.id
  const aviso = data === d.hoje && !st ? avisoRecuperacao(d, treino) : null

  const play = async () => {
    if (sessao && (st === 'em_andamento' || st === 'concluida')) return nav(`/sessao/${sessao.id}`)
    setAbrindo(true)
    try {
      const s = data === d.hoje ? await treinarHoje({ d, treino }) : await abrirSessao({ treino, data, sessaoExistente: sessao })
      await d.recarregar()
      nav(`/sessao/${s.id}`, { replace: true })
    } catch (e) {
      toast(e.message)
      setAbrindo(false)
    }
  }

  const rotulo = st === 'concluida' ? 'Ver treino concluído' : st === 'em_andamento' ? 'Continuar treino' : data < d.hoje ? 'Registrar este treino' : 'Iniciar treino'
  const Icone = st === 'concluida' ? ChevronRight : st === 'em_andamento' ? RotateCcw : Play

  return (
    <>
      <Topo voltar titulo={treino.nome} sub={`Treino ${treino.letra} · ${data === d.hoje ? 'hoje' : `${DIAS[diaSemana(data)].toLowerCase()}, ${fmtData(data)}`}`} />
      <div className="conteudo" style={{ paddingBottom: 110 }}>
        <div className="card escuro">
          <div className="muted pequeno">{treino.grupos.map((g) => NOME_GRUPO[g] || g).join(' · ')}</div>
          <div className="linha" style={{ gap: 18 }}>
            <span className="linha" style={{ gap: 6 }}><Clock size={16} /> ~{minutosEstimados(treino, d.perfil?.descanso_padrao)} min</span>
            <span className="linha" style={{ gap: 6 }}><Layers size={16} /> {treino.itens.length} exercícios</span>
          </div>
          {etapaId === 'adaptacao' && <p className="pequeno muted">Semana de adaptação: só 2 séries por exercício, com cargas leves.</p>}
        </div>

        {aviso && (
          <div className="card alerta pequeno linha"><AlertTriangle size={16} color="var(--aviso)" /> {aviso}</div>
        )}

        <div className="secao"><h2>Exercícios</h2><button onClick={() => setFoco(true)} style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><Target size={14} /> Mudar foco</button></div>
        <div className="lista">
          {treino.itens.map((i, k) => {
            const ex = d.exPorId[i.exercicio_id]
            return (
              <div key={i.id} className="linha" style={{ gap: 8 }}>
                <Link to={`/exercicio/${ex.id}?item=${i.id}`} className="item" style={{ flex: 1 }}>
                  <Miniatura exercicio={ex} />
                  <div className="txt">
                    <b>{k + 1}. {ex.nome}</b>
                    <span className="muted pequeno">{prescricao(i, etapaId)}{i.carga_alvo ? ` · ${i.carga_alvo} kg` : ''}</span>
                  </div>
                  <ChevronRight size={18} color="var(--texto-3)" />
                </Link>
                <button className="btn cinza redondo" aria-label={`Tirar ${ex.nome} do treino`} onClick={() => setTirar({ item: i, ex })}><X size={18} /></button>
              </div>
            )
          })}
        </div>
      </div>

      {tirar && (
        <Modal titulo="Tirar exercício?" onFechar={() => setTirar(null)}>
          <p>Tirar <b>{tirar.ex.nome}</b> do treino {treino.letra}? Ele sai da ficha a partir de agora; o histórico de cargas continua salvo.</p>
          <button className="btn bloco" onClick={async () => {
            try {
              chk(await supabase.from('treino_exercicios').delete().eq('id', tirar.item.id))
              await d.recarregar()
              toast('Exercício removido do treino')
            } catch (e) { toast(e.message) }
            setTirar(null)
          }}>Tirar do treino</button>
          <button className="btn cinza bloco" onClick={() => setTirar(null)}>Manter</button>
          <p className="muted pequeno">Quer só pular hoje? Inicie o treino e use "Pular hoje" na tela do exercício.</p>
        </Modal>
      )}
      {foco && <MudarFoco treino={treino} onFechar={() => setFoco(false)} />}
      <div style={{ position: 'fixed', left: 0, right: 0, bottom: 'calc(78px + env(safe-area-inset-bottom))', display: 'flex', justifyContent: 'center', zIndex: 9, pointerEvents: 'none' }}>
        <button className="btn" style={{ width: 'min(528px, calc(100% - 32px))', minHeight: 56, fontSize: '1.02rem', pointerEvents: 'auto', boxShadow: '0 10px 26px rgba(232,116,59,.35)' }} onClick={play} disabled={abrindo}>
          <Icone size={20} fill={Icone === Play ? 'currentColor' : 'none'} /> {abrindo ? 'Iniciando…' : rotulo}
        </button>
      </div>
    </>
  )
}
