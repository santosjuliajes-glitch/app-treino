import { Fragment, useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { chk, useDados } from '../lib/dados'
import { DIAS_CURTOS, diaSemana, fmtData, somaDias } from '../lib/logica'
import { Topo, useToast } from '../ui'
import { Activity, AlertTriangle, ChevronLeft, ChevronRight, Droplet, Egg, Moon, Zap } from 'lucide-react'

const DISPOSICAO = ['Muito baixa', 'Baixa', 'Ok', 'Boa', 'Ótima']
const Tit = ({ ic: Ic, children }) => <h3 className="linha" style={{ gap: 8 }}><span className="icone-circ" style={{ width: 34, height: 34 }}><Ic size={17} /></span>{children}</h3>

export default function Habitos() {
  const d = useDados()
  const toast = useToast()
  const [data, setData] = useState(d.hoje)
  const [h, setH] = useState({})
  const [semana, setSemana] = useState([])
  const metaProt = d.perfil?.proteina_meta || 115
  const metaAgua = d.perfil?.agua_meta_ml || 2500

  const carregar = async () => {
    const r = chk(await supabase.from('habitos').select('*').eq('data', data).maybeSingle())
    setH(r || { data })
    setSemana(chk(await supabase.from('habitos').select('*').gte('data', somaDias(d.hoje, -6)).lte('data', d.hoje).order('data')))
  }
  useEffect(() => { carregar() }, [data])

  const salvar = async (patch) => {
    const novo = { ...h, ...patch, data }
    setH(novo)
    const { id, user_id, ...row } = novo
    const r = await supabase.from('habitos').upsert(row, { onConflict: 'user_id,data' }).select().single()
    if (r.error) return toast(r.error.message)
    setH(r.data)
    setSemana((s) => [...s.filter((x) => x.data !== data), r.data].sort((a, b) => (a.data < b.data ? -1 : 1)))
  }
  const num = (v) => (v === '' ? null : Number(v))

  return (
    <>
      <Topo titulo="Hábitos e recuperação" sub={data === d.hoje ? 'Hoje' : fmtData(data)} />
      <div className="conteudo">
        <div className="linha">
          <button className="btn cinza peq icone" aria-label="Dia anterior" onClick={() => setData(somaDias(data, -1))}><ChevronLeft size={18} /></button>
          <input type="date" value={data} max={d.hoje} onChange={(e) => setData(e.target.value)} />
          <button className="btn cinza peq icone" aria-label="Próximo dia" disabled={data >= d.hoje} onClick={() => setData(somaDias(data, 1))}><ChevronRight size={18} /></button>
        </div>

        <div className="card">
          <div className="linha entre"><Tit ic={Droplet}>Água</Tit><b>{((h.agua_ml || 0) / 1000).toFixed(2).replace('.', ',')} / {(metaAgua / 1000).toFixed(1).replace('.', ',')} L</b></div>
          <div className="barra cinza"><div style={{ width: Math.min(100, ((h.agua_ml || 0) / metaAgua) * 100) + '%' }} /></div>
          <div className="linha">
            <button className="btn sec" style={{ flex: 1 }} onClick={() => salvar({ agua_ml: (h.agua_ml || 0) + 250 })}>+250 ml</button>
            <button className="btn sec" style={{ flex: 1 }} onClick={() => salvar({ agua_ml: (h.agua_ml || 0) + 500 })}>+ 500 ml</button>
            <button className="btn cinza icone" aria-label="Desfazer 250 ml" onClick={() => salvar({ agua_ml: Math.max(0, (h.agua_ml || 0) - 250) })}>−</button>
          </div>
        </div>

        <div className="card">
          <div className="linha entre"><Tit ic={Egg}>Proteína</Tit><b>{h.proteina_g || 0} / {metaProt} g</b></div>
          <div className="barra cinza"><div style={{ width: Math.min(100, ((h.proteina_g || 0) / metaProt) * 100) + '%' }} /></div>
          <div className="linha">
            {[10, 20, 30].map((g) => (
              <button key={g} className="btn sec" style={{ flex: 1 }} onClick={() => salvar({ proteina_g: (h.proteina_g || 0) + g })}>+{g} g</button>
            ))}
            <input type="number" inputMode="numeric" placeholder="total" style={{ width: 84 }} aria-label="Proteína total em gramas" value={h.proteina_g ?? ''} onChange={(e) => setH({ ...h, proteina_g: num(e.target.value) })} onBlur={(e) => salvar({ proteina_g: num(e.target.value) })} />
          </div>
          <p className="muted pequeno">Referência: 1 ovo ≈ 6 g · 100 g de frango ≈ 31 g · 1 pote de iogurte proteico ≈ 10–15 g. A meta é editável no perfil; o app não substitui nutricionista.</p>
        </div>

        <div className="card">
          <Tit ic={Moon}>Sono</Tit>
          <div className="opcoes">
            {[5, 6, 7, 8, 9].map((v) => (
              <button key={v} className={Number(h.sono_h) === v ? 'on' : ''} onClick={() => salvar({ sono_h: v })}>{v} h</button>
            ))}
            <input type="number" inputMode="decimal" step="0.5" placeholder="outro" style={{ width: 84, minHeight: 42, borderRadius: 999 }} aria-label="Horas de sono" value={h.sono_h ?? ''} onChange={(e) => setH({ ...h, sono_h: e.target.value })} onBlur={(e) => salvar({ sono_h: num(e.target.value) })} />
          </div>
        </div>

        <div className="card">
          <Tit ic={Zap}>Disposição</Tit>
          <div className="opcoes">
            {DISPOSICAO.map((e, i) => (
              <button key={i} className={h.disposicao === i + 1 ? 'on' : ''} style={{ flex: 1 }} aria-label={`Disposição: ${e}`} onClick={() => salvar({ disposicao: i + 1 })}>{e}</button>
            ))}
          </div>
        </div>

        <div className="card">
          <Tit ic={Activity}>Dores</Tit>
          <div className="opcoes">
            {[0, 2, 4, 6, 8, 10].map((v) => (
              <button key={v} className={h.dor === v ? 'on' : ''} onClick={() => salvar({ dor: v })}>{v === 0 ? 'Nenhuma' : v}</button>
            ))}
          </div>
          {(h.dor ?? 0) > 0 && (
            <input placeholder="Onde? (ex.: posterior de coxa, lombar)" value={h.dor_local ?? ''} onChange={(e) => setH({ ...h, dor_local: e.target.value })} onBlur={(e) => salvar({ dor_local: e.target.value })} />
          )}
          {(h.dor ?? 0) >= 6 && <p className="pequeno" style={{ color: 'var(--erro)' }}>Dor forte: evite treinar a região dolorida hoje e, se persistir, procure um profissional.</p>}
        </div>

        <div className="card">
          <h2>Últimos 7 dias</h2>
          <div className="grade3" style={{ gridTemplateColumns: 'auto repeat(7,1fr)', fontSize: '0.75rem', textAlign: 'center' }}>
            <span />
            {Array.from({ length: 7 }, (_, i) => somaDias(d.hoje, i - 6)).map((dt) => <b key={dt}>{DIAS_CURTOS[diaSemana(dt)]}</b>)}
            {[['Água (L)', (x) => (x?.agua_ml ? (x.agua_ml / 1000).toFixed(1) : '·')], ['Prot. (g)', (x) => x?.proteina_g ?? '·'], ['Sono (h)', (x) => x?.sono_h ?? '·'], ['Dispos.', (x) => x?.disposicao ?? '·'], ['Dor', (x) => x?.dor ?? '·']].map(([ic, f]) => (
              <Fragment key={ic}>
                <span style={{ textAlign: 'left', color: 'var(--texto-2)' }}>{ic}</span>
                {Array.from({ length: 7 }, (_, i) => somaDias(d.hoje, i - 6)).map((dt) => <span key={ic + dt}>{f(semana.find((s) => s.data === dt))}</span>)}
              </Fragment>
            ))}
          </div>
        </div>

        <div className="card salvia">
          <h2>Desconfortos comuns</h2>
          <p className="pequeno">
            <b>Dor muscular tardia</b> (24–72 h depois do treino, músculo sensível ao toque) é normal, principalmente nas primeiras semanas. Ajuda: caminhar leve, dormir bem, beber água e comer proteína. Você pode treinar outros grupos musculares.
          </p>
          <p className="pequeno"><b>Cansaço nas primeiras semanas</b> também é esperado enquanto o corpo se adapta.</p>
        </div>
        <div className="card alerta">
          <h2 className="linha" style={{ gap: 8 }}><AlertTriangle size={18} color="var(--aviso)" />Sinais de alerta: pare e procure um profissional</h2>
          <ul className="limpa pequeno">
            <li>Dor aguda ou em pontada durante o exercício</li>
            <li>Dor nas articulações (joelho, ombro, lombar) que não passa</li>
            <li>Tontura, visão escura ou desmaio</li>
            <li>Falta de ar fora do normal ou dor no peito</li>
            <li>Formigamento, dormência ou inchaço</li>
          </ul>
        </div>
      </div>
    </>
  )
}
