import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { chk, useDados } from '../lib/dados'
import { ETAPAS, deIso, fmtData, inicioSemana, isoLocal, resumoPeriodo, somaDias } from '../lib/logica'
import { Grafico, Topo, useToast } from '../ui'
import { Award, Check, ChevronLeft, ChevronRight, Circle, Droplet, Egg, Lock, Moon, X, Zap } from 'lucide-react'

const TODAS = [
  ['primeiro_treino', 'Primeiro treino concluído'],
  ['semana_completa', 'Semana completa: 4 treinos'],
  ['10_treinos', '10 treinos concluídos'],
  ['25_treinos', '25 treinos concluídos'],
  ['50_treinos', '50 treinos concluídos'],
  ['primeiro_aumento', 'Primeiro aumento de carga'],
  ['primeira_medida', 'Primeiras medidas registradas'],
  ['primeira_foto', 'Primeira foto de progresso'],
]

function periodo(tipo, ref) {
  if (tipo === 'semana') {
    const de = inicioSemana(ref)
    return { de, ate: somaDias(de, 6), titulo: `${fmtData(de)} a ${fmtData(somaDias(de, 6))}` }
  }
  const x = deIso(ref)
  const de = isoLocal(new Date(x.getFullYear(), x.getMonth(), 1))
  const ate = isoLocal(new Date(x.getFullYear(), x.getMonth() + 1, 0))
  return { de, ate, titulo: (t => t[0].toUpperCase() + t.slice(1))(x.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })) }
}

export default function Resultados() {
  const d = useDados()
  const toast = useToast()
  const [tipo, setTipo] = useState('semana')
  const [ref, setRef] = useState(d.hoje)
  const [series, setSeries] = useState([])
  const [habitos, setHabitos] = useState([])
  const [medidas, setMedidas] = useState([])
  const [conquistas, setConquistas] = useState([])
  const [metas, setMetas] = useState([])
  const [novaMeta, setNovaMeta] = useState({ titulo: '', prazo: '' })

  const carregar = async () => {
    const [s, h, m, c, mt] = await Promise.all([
      supabase.from('series_registradas').select('exercicio_id,carga,reps,sessao:sessoes(data)').then(chk),
      supabase.from('habitos').select('*').then(chk),
      supabase.from('medidas').select('*').order('data').then(chk),
      supabase.from('conquistas').select('*').then(chk),
      supabase.from('metas').select('*').order('created_at').then(chk),
    ])
    setSeries(s.map((x) => ({ ...x, data: x.sessao?.data })))
    setHabitos(h)
    setMedidas(m)
    setConquistas(c)
    setMetas(mt)
  }
  useEffect(() => { carregar() }, [])

  const p = periodo(tipo, ref)
  const agenda = d.agendaDe(p.de, p.ate)
  const r = resumoPeriodo({ agenda, series, habitos, de: p.de, ate: p.ate })
  const andar = (n) => {
    if (tipo === 'semana') setRef(somaDias(ref, 7 * n))
    else { const x = deIso(ref); setRef(isoLocal(new Date(x.getFullYear(), x.getMonth() + n, 1))) }
  }

  // exercícios cuja maior carga no período superou a de antes do período
  const subiram = []
  const porEx = {}
  series.forEach((s) => {
    if (!s.carga || !s.data) return
    const e = (porEx[s.exercicio_id] ||= { antes: 0, periodo: 0 })
    if (s.data < p.de) e.antes = Math.max(e.antes, Number(s.carga))
    else if (s.data <= p.ate) e.periodo = Math.max(e.periodo, Number(s.carga))
  })
  Object.entries(porEx).forEach(([k, v]) => {
    if (v.antes && v.periodo > v.antes && d.exPorId[k]) subiram.push(`${d.exPorId[k].nome}: ${v.antes} → ${v.periodo} kg`)
  })

  const addMeta = async (e) => {
    e.preventDefault()
    if (!novaMeta.titulo.trim()) return
    chk(await supabase.from('metas').insert({ titulo: novaMeta.titulo.trim(), prazo: novaMeta.prazo || null }))
    setNovaMeta({ titulo: '', prazo: '' })
    carregar()
  }
  const alternarMeta = async (m) => {
    chk(await supabase.from('metas').update({ concluida: !m.concluida }).eq('id', m.id))
    if (!m.concluida) toast('Meta concluída!')
    carregar()
  }
  const excluirMeta = async (m) => {
    chk(await supabase.from('metas').delete().eq('id', m.id))
    carregar()
  }

  const fmt = (v, dec = 0) => (v == null ? '—' : v.toFixed(dec).replace('.', ','))
  const st = d.status
  const mPrim = (k) => medidas.find((m) => m[k] != null)?.[k]
  const mUlt = (k) => [...medidas].reverse().find((m) => m[k] != null)?.[k]

  return (
    <>
      <Topo titulo="Resultados" sub="Relatórios, conquistas e metas" />
      <div className="conteudo">
        <div className="card">
          <h2>Progresso dos 90 dias</h2>
          <div className="barra cinza"><div style={{ width: st.pct + '%' }} /></div>
          <div className="linha entre pequeno"><span>Dia {Math.max(0, Math.min(st.dia, 90))} de 90</span><span>{st.pct}%</span></div>
          <div className="lista">
            {ETAPAS.map((e) => {
              const atual = st.etapa?.id === e.id
              const passou = st.dia > e.ate
              return (
                <div key={e.id} className="linha entre pequeno">
                  <span className="linha" style={{ gap: 8 }}>{passou ? <Check size={16} color="var(--ok)" /> : atual ? <Circle size={16} fill="var(--laranja)" color="var(--laranja)" /> : <Circle size={16} color="var(--texto-3)" />}<b>{e.nome}</b><span className="muted">dias {e.de}–{e.ate}</span></span>
                  {atual && <span className="chip laranja">agora</span>}
                </div>
              )
            })}
          </div>
        </div>

        <div className="abas">
          {[['semana', 'Semanal'], ['mes', 'Mensal']].map(([v, t]) => (
            <button key={v} className={tipo === v ? 'on' : ''} onClick={() => { setTipo(v); setRef(d.hoje) }}>{t}</button>
          ))}
        </div>
        <div className="card">
          <div className="linha entre">
            <button className="voltar" aria-label="Período anterior" onClick={() => andar(-1)}><ChevronLeft size={20} /></button>
            <h2 style={{ textAlign: 'center' }}>{p.titulo}</h2>
            <button className="voltar" aria-label="Próximo período" onClick={() => andar(1)}><ChevronRight size={20} /></button>
          </div>
          <div className="grade3">
            <div><div className="num">{r.feitos}/{r.planejados}</div><div className="muted pequeno">treinos feitos</div></div>
            <div><div className="num">{r.adesao}%</div><div className="muted pequeno">adesão</div></div>
            <div><div className="num">{r.faltas}</div><div className="muted pequeno">faltas</div></div>
            <div><div className="num">{r.series}</div><div className="muted pequeno">séries</div></div>
            <div><div className="num">{r.volume.toLocaleString('pt-BR')}</div><div className="muted pequeno">kg levantados</div></div>
            <div><div className="num">{r.diasDor}</div><div className="muted pequeno">dias com dor ≥ 4</div></div>
          </div>
          <div className="sep" />
          <div className="grade2 pequeno">
            <span className="linha" style={{ gap: 6 }}><Droplet size={15} color="var(--salvia-escuro)" />Água: <b>{r.agua ? fmt(r.agua / 1000, 1) + ' L' : '—'}</b></span>
            <span className="linha" style={{ gap: 6 }}><Egg size={15} color="var(--salvia-escuro)" />Proteína: <b>{r.proteina ? fmt(r.proteina) + ' g' : '—'}</b></span>
            <span className="linha" style={{ gap: 6 }}><Moon size={15} color="var(--salvia-escuro)" />Sono: <b>{r.sono ? fmt(r.sono, 1) + ' h' : '—'}</b></span>
            <span className="linha" style={{ gap: 6 }}><Zap size={15} color="var(--salvia-escuro)" />Disposição: <b>{r.disposicao ? fmt(r.disposicao, 1) + '/5' : '—'}</b></span>
          </div>
          {subiram.length > 0 && (
            <>
              <div className="sep" />
              <b>Cargas que subiram</b>
              <ul className="limpa pequeno">{subiram.map((s) => <li key={s}>{s}</li>)}</ul>
            </>
          )}
          {r.planejados > 0 && (
            <p className="muted pequeno">
              {r.adesao >= 75 ? 'Ótima constância! É ela que traz resultado.' : r.adesao >= 50 ? 'Bom caminho. Se a semana estiver apertada, remarque os treinos em vez de pular.' : 'Semana difícil acontece. Retome no próximo treino, sem tentar compensar o volume.'}
            </p>
          )}
        </div>

        {st.dia >= 85 && (
          <div className="card salvia">
            <h2>Avaliação dos 90 dias</h2>
            <ul className="limpa pequeno">
              {['cintura', 'abdomen', 'quadril', 'gluteos', 'coxas', 'bracos', 'peso'].map((k) =>
                mPrim(k) != null && mUlt(k) != null ? <li key={k}>{k[0].toUpperCase() + k.slice(1)}: {mPrim(k)} → {mUlt(k)}</li> : null,
              )}
            </ul>
            <p className="pequeno">Compare as fotos em Evolução e as cargas de cada exercício. Para o próximo ciclo, mantenha as fichas que funcionaram, troque exercícios que incomodaram e defina novas metas abaixo.</p>
          </div>
        )}

        <div className="card">
          <h2>Conquistas</h2>
          <div className="lista">
            {TODAS.map(([c, t]) => {
              const ok = conquistas.find((x) => x.codigo === c)
              return (
                <div key={c} className="linha entre pequeno" style={{ opacity: ok ? 1 : 0.45 }}>
                  <span className="linha" style={{ gap: 8 }}>{ok ? <Award size={16} color="var(--laranja)" /> : <Lock size={15} color="var(--texto-3)" />}{t}</span>
                  {ok && <span className="muted">{new Date(ok.data).toLocaleDateString('pt-BR')}</span>}
                </div>
              )
            })}
          </div>
        </div>

        <div className="card">
          <h2>Metas</h2>
          {metas.length === 0 && <p className="muted pequeno">Ex.: “Fazer 4 treinos por semana em janeiro”, “Elevação pélvica com 40 kg”.</p>}
          {metas.map((m) => (
            <div key={m.id} className="linha entre">
              <label className="linha" style={{ flex: 1, cursor: 'pointer' }}>
                <input type="checkbox" style={{ width: 24, minHeight: 24 }} checked={m.concluida} onChange={() => alternarMeta(m)} />
                <span style={{ textDecoration: m.concluida ? 'line-through' : 'none' }}>{m.titulo}{m.prazo && <span className="muted pequeno"> · até {fmtData(m.prazo)}</span>}</span>
              </label>
              <button className="btn cinza peq icone" aria-label="Excluir meta" onClick={() => excluirMeta(m)}><X size={16} /></button>
            </div>
          ))}
          <form onSubmit={addMeta} className="lista">
            <input placeholder="Nova meta" value={novaMeta.titulo} onChange={(e) => setNovaMeta({ ...novaMeta, titulo: e.target.value })} />
            <div className="linha">
              <input type="date" aria-label="Prazo" value={novaMeta.prazo} onChange={(e) => setNovaMeta({ ...novaMeta, prazo: e.target.value })} />
              <button className="btn">Adicionar</button>
            </div>
          </form>
        </div>
      </div>
    </>
  )
}
