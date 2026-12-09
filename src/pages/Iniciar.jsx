import { useNavigate } from 'react-router-dom'
import { AlertTriangle, ChevronRight } from 'lucide-react'
import { supabase } from '../supabase'
import { abrirSessao, chk, useDados } from '../lib/dados'
import { DIAS, conflitam, diaSemana, difDias, fmtData, somaDias } from '../lib/logica'
import { Modal } from '../ui'

// Começa qualquer treino hoje. Se ele estava marcado para outro dia, vira uma remarcação.
export async function treinarHoje({ d, treino }) {
  const hoje = d.hoje
  const agenda = d.agendaDe(somaDias(hoje, -3), somaDias(hoje, 7)).flatMap((x) => x.itens)
  const deHoje = agenda.find((i) => i.data === hoje && i.treino.id === treino.id && i.status !== 'remarcado')
  if (deHoje) return abrirSessao({ treino, data: hoje, sessaoExistente: deHoje.sessao })
  const slot = agenda.find((i) => i.data > hoje && i.treino.id === treino.id && i.status === 'planejada' && !i.remarcadaDe)
  if (!slot) return abrirSessao({ treino, data: hoje })
  const s = chk(await supabase.from('sessoes').insert({ treino_id: treino.id, data: hoje, status: 'em_andamento', remarcada_de: slot.data, iniciado_em: new Date().toISOString() }).select().single())
  return abrirSessao({ treino, data: hoje, sessaoExistente: s })
}

export function avisoRecuperacao(d, treino) {
  const hoje = d.hoje
  const perto = d
    .agendaDe(somaDias(hoje, -1), somaDias(hoje, 1))
    .flatMap((x) => x.itens)
    .filter((i) => i.treino.id !== treino.id && (i.status === 'concluida' || (i.status === 'planejada' && i.data !== hoje)))
  const c = perto.find((i) => conflitam(i.treino.grupos, treino.grupos, Math.abs(difDias(i.data, hoje))))
  return c ? `Menos de 48 h do treino ${c.treino.letra} (${fmtData(c.data)}), que usa os mesmos músculos.` : null
}

export default function Iniciar({ onFechar }) {
  const d = useDados()
  const nav = useNavigate()
  const proximas = d.agendaDe(d.hoje, somaDias(d.hoje, 7)).flatMap((x) => x.itens)
  const escolher = (t) => {
    onFechar()
    nav(`/treino/${t.id}?data=${d.hoje}`)
  }
  return (
    <Modal titulo="Iniciar treino" onFechar={onFechar}>
      <p className="muted">Escolha a ficha para ver os exercícios. O treino só começa quando você tocar em Iniciar.</p>
      <div className="lista">
        {d.treinos.map((t) => {
          const prox = proximas.find((i) => i.treino.id === t.id && (i.status === 'planejada' || i.status === 'em_andamento'))
          const aviso = avisoRecuperacao(d, t)
          const ex = d.exPorId[t.itens[0]?.exercicio_id]
          return (
            <button key={t.id} className="item" onClick={() => escolher(t)}>
              {ex?.midia?.[0] ? <img className="thumb" src={ex.midia[0]} alt="" /> : <div className="thumb" />}
              <div className="txt">
                <b>Treino {t.letra} · {t.nome}</b>
                <span className="muted pequeno">
                  {prox ? (prox.data === d.hoje ? 'Marcado para hoje' : `Marcado: ${DIAS[diaSemana(prox.data)].toLowerCase()}, ${fmtData(prox.data)}`) : `${t.itens.length} exercícios`}
                </span>
                {aviso && (
                  <span className="pequeno" style={{ color: 'var(--aviso)', display: 'flex', gap: 4, alignItems: 'center' }}>
                    <AlertTriangle size={13} /> {aviso}
                  </span>
                )}
              </div>
              <ChevronRight size={18} color="var(--texto-3)" />
            </button>
          )
        })}
      </div>
    </Modal>
  )
}
