import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabase'
import { chk, useDados } from '../lib/dados'
import { DIAS, DIAS_CURTOS, deIso, diaSemana, fmtData, isoLocal } from '../lib/logica'
import { Modal, Topo, useToast } from '../ui'
import { ItemTreino, NOME_GRUPO } from './Hoje'
import { useFalta } from './Falta'
import { ChevronLeft, ChevronRight, Target } from 'lucide-react'
import MudarFoco from './FocoTreino'

const PERNAS = ['quadriceps', 'gluteos', 'posterior']

function conflitos(treinos) {
  const avisos = []
  for (const a of treinos)
    for (const b of treinos) {
      if (a.ordem >= b.ordem) continue
      const dist = Math.min((a.dia_semana - b.dia_semana + 7) % 7, (b.dia_semana - a.dia_semana + 7) % 7)
      if (dist === 0) avisos.push(`Treinos ${a.letra} e ${b.letra} estão no mesmo dia.`)
      else if (dist === 1) {
        const comum = a.grupos.filter((g) => b.grupos.includes(g))
        const pernas = a.grupos.some((g) => PERNAS.includes(g)) && b.grupos.some((g) => PERNAS.includes(g))
        if (comum.length || pernas) avisos.push(`Treinos ${a.letra} e ${b.letra} ficaram em dias seguidos e trabalham os mesmos músculos (menos de 48 h de recuperação).`)
      }
    }
  return avisos
}

export default function Treinos() {
  const d = useDados()
  const toast = useToast()
  const falta = useFalta()
  const [mes, setMes] = useState(() => d.hoje.slice(0, 7))
  const [diaAberto, setDiaAberto] = useState(null)
  const [foco, setFoco] = useState(null)

  const primeiro = mes + '-01'
  const ultimo = isoLocal(new Date(deIso(primeiro).getFullYear(), deIso(primeiro).getMonth() + 1, 0))
  const offset = (diaSemana(primeiro) + 6) % 7
  const agenda = d.agendaDe(primeiro, ultimo)
  const mudaMes = (n) => {
    const x = deIso(primeiro)
    setMes(isoLocal(new Date(x.getFullYear(), x.getMonth() + n, 1)).slice(0, 7))
  }
  const todos = d.agendaDe(d.programa.inicio, d.hoje).flatMap((x) => x.itens)
  const nFeitos = todos.filter((i) => i.status === 'concluida').length
  const nFaltas = todos.filter((i) => i.status === 'falta').length

  const mudarDia = async (t, dia) => {
    chk(await supabase.from('treinos').update({ dia_semana: Number(dia) }).eq('id', t.id))
    await d.recarregar()
    toast(`Treino ${t.letra} agora é na ${DIAS[dia].toLowerCase()}`)
  }
  const avisos = conflitos(d.treinos)
  const dAberto = diaAberto && agenda.find((x) => x.data === diaAberto)

  return (
    <>
      <Topo titulo="Treinos" sub={`${nFeitos} concluídos · ${nFaltas} faltas`} />
      <div className="conteudo">
        <div className="card">
          <div className="linha entre">
            <button className="voltar" aria-label="Mês anterior" onClick={() => mudaMes(-1)}>
<ChevronLeft size={20} /></button>
            <h2 >{(() => { const t = deIso(primeiro).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); return t[0].toUpperCase() + t.slice(1) })()}</h2>
            <button className="voltar" aria-label="Próximo mês" onClick={() => mudaMes(1)}>
<ChevronRight size={20} /></button>
          </div>
          <div className="cal">
            {['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((x, i) => <div key={i} className="cab">{x}</div>)}
            {Array.from({ length: offset }, (_, i) => <div key={'f' + i} />)}
            {agenda.map((dia) => {
              const it = dia.itens
              const st = it.find((i) => i.status === 'concluida') ? 'concluida' : it.find((i) => i.status === 'falta') ? 'falta' : it.find((i) => i.status === 'pendente') ? 'pendente' : it.find((i) => i.status === 'planejada' || i.status === 'em_andamento') ? 'planejada' : it.length ? 'remarcado' : ''
              return (
                <button key={dia.data} className={`d ${st} ${dia.data === d.hoje ? 'hoje' : ''}`} onClick={() => it.length && setDiaAberto(dia.data)} aria-label={`${fmtData(dia.data)} ${it.map((i) => 'treino ' + i.treino.letra).join(', ')}`}>
                  {Number(dia.data.slice(8))}
                  {it.length > 0 && <span className="p">{it.filter((i) => i.status !== 'remarcado').map((i) => i.treino.letra).join('')}</span>}
                </button>
              )
            })}
          </div>
          <div className="linha wrap pequeno">
            <span className="chip ok">Feito</span><span className="chip erro">Falta</span><span className="chip">Planejado</span><span className="chip aviso">Sem registro</span>
          </div>
        </div>

        <h2>Fichas e dias da semana</h2>
        {avisos.map((a, i) => <div key={i} className="card alerta pequeno">{a}</div>)}
        {d.treinos.map((t) => (
          <div key={t.id} className="card">
            <div className="linha entre">
              <div>
                <h3>Treino {t.letra}</h3>
                <div className="muted pequeno">{t.nome} · {t.itens.length} exercícios</div>
                <div className="muted pequeno">{t.grupos.map((g) => NOME_GRUPO[g] || g).join(' · ')}</div>
              </div>
              <div className="linha" style={{ gap: 6 }}>
                <button className="btn sec peq" onClick={() => setFoco(t)}><Target size={15} /> Mudar foco</button>
                <Link className="btn cinza peq" to={`/ficha/${t.id}`}>Editar</Link>
              </div>
            </div>
            <div className="campo">
              <label htmlFor={'dia' + t.id}>Dia da semana</label>
              <select id={'dia' + t.id} value={t.dia_semana} onChange={(e) => mudarDia(t, e.target.value)}>
                {DIAS.map((n, i) => <option key={i} value={i}>{n}</option>)}
              </select>
            </div>
          </div>
        ))}
        <p className="muted pequeno">Programa: {fmtData(d.programa.inicio, { day: '2-digit', month: 'short' })} a {fmtData(d.fim, { day: '2-digit', month: 'short', year: 'numeric' })}. Dias de treino: {d.treinos.map((t) => DIAS_CURTOS[t.dia_semana]).join(', ')}.</p>
      </div>
      {dAberto && (
        <Modal titulo={`${DIAS[diaSemana(dAberto.data)]}, ${fmtData(dAberto.data)}`} onFechar={() => setDiaAberto(null)}>
          {dAberto.itens.map((it) => (
            <ItemTreino key={it.treino.id} item={it} falta={{ registrar: (x) => { setDiaAberto(null); falta.registrar(x) } }} />
          ))}
        </Modal>
      )}
      {falta.elemento}
      {foco && <MudarFoco treino={foco} onFechar={() => setFoco(null)} />}
    </>
  )
}
