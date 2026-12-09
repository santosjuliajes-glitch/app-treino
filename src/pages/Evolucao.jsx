import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../supabase'
import { checarConquistas, chk, urlAssinada, useDados } from '../lib/dados'
import { avisoPeso, fmtData, somaDias } from '../lib/logica'
import { Clock, Dumbbell, Layers, X } from 'lucide-react'
import MapaMuscular, { seriesPorRegiao } from './MapaMuscular'
import { Grafico, Topo, enviarArquivo, useToast } from '../ui'

const CAMPOS = [
  ['peso', 'Peso', 'kg'],
  ['cintura', 'Cintura', 'cm'],
  ['abdomen', 'Abdômen', 'cm'],
  ['quadril', 'Quadril', 'cm'],
  ['gluteos', 'Glúteos', 'cm'],
  ['coxas', 'Coxas', 'cm'],
  ['bracos', 'Braços', 'cm'],
]

function Medidas() {
  const d = useDados()
  const toast = useToast()
  const [lista, setLista] = useState([])
  const [form, setForm] = useState({ data: d.hoje })
  const [campo, setCampo] = useState('cintura')
  const carregar = async () => setLista(chk(await supabase.from('medidas').select('*').order('data')))
  useEffect(() => { carregar() }, [])
  const salvar = async (e) => {
    e.preventDefault()
    const row = { data: form.data }
    CAMPOS.forEach(([k]) => (row[k] = form[k] === '' || form[k] == null ? null : Number(String(form[k]).replace(',', '.'))))
    if (CAMPOS.every(([k]) => row[k] == null)) return toast('Preencha ao menos uma medida')
    chk(await supabase.from('medidas').insert(row))
    setForm({ data: d.hoje })
    await carregar()
    await checarConquistas()
    toast('Medidas salvas')
  }
  const excluir = async (m) => {
    if (!window.confirm(`Excluir as medidas de ${fmtData(m.data)}?`)) return
    chk(await supabase.from('medidas').delete().eq('id', m.id))
    carregar()
  }
  const pontos = lista.filter((m) => m[campo] != null).map((m) => ({ x: fmtData(m.data), y: Number(m[campo]) }))
  const aviso = avisoPeso(lista, d.perfil?.altura_cm)
  const primeira = (k) => lista.find((m) => m[k] != null)?.[k]
  const ultima = (k) => [...lista].reverse().find((m) => m[k] != null)?.[k]

  return (
    <>
      {aviso && <div className="card alerta pequeno">{aviso}</div>}
      <div className="card">
        <h2>Desde o início</h2>
        <div className="grade3">
          {CAMPOS.map(([k, n, u]) => {
            const a = primeira(k), b = ultima(k)
            const dif = a != null && b != null ? Math.round((b - a) * 10) / 10 : null
            return (
              <div key={k}>
                <div className="muted pequeno">{n}</div>
                <b>{b != null ? `${b} ${u}` : '—'}</b>
                {dif != null && dif !== 0 && <div className="pequeno" style={{ color: 'var(--texto-2)' }}>{dif > 0 ? '+' : ''}{dif} {u}</div>}
              </div>
            )
          })}
        </div>
        <p className="muted pequeno">O peso é só um dos indicadores. Em recomposição, é comum o peso ficar parecido enquanto as medidas e as cargas mudam.</p>
      </div>
      <div className="card">
        <div className="linha entre">
          <h2>Gráfico</h2>
          <select style={{ width: 'auto' }} value={campo} onChange={(e) => setCampo(e.target.value)} aria-label="Medida do gráfico">
            {CAMPOS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
          </select>
        </div>
        <Grafico pontos={pontos} unidade={campo === 'peso' ? 'kg' : 'cm'} cor="#7f9576" />
      </div>
      <form className="card" onSubmit={salvar}>
        <h2>Registrar medidas</h2>
        <div className="campo"><label>Data</label><input type="date" value={form.data} onChange={(e) => setForm({ ...form, data: e.target.value })} /></div>
        <div className="grade2">
          {CAMPOS.map(([k, n, u]) => (
            <div className="campo" key={k}>
              <label htmlFor={'m-' + k}>{n} ({u})</label>
              <input id={'m-' + k} type="number" inputMode="decimal" step="0.1" value={form[k] ?? ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
            </div>
          ))}
        </div>
        <p className="muted pequeno">Meça sempre no mesmo horário (de manhã, antes de comer) e no mesmo ponto do corpo.</p>
        <button className="btn bloco">Salvar medidas</button>
      </form>
      {lista.length > 0 && (
        <div className="card">
          <h2>Registros</h2>
          {[...lista].reverse().map((m) => (
            <div key={m.id} className="linha entre pequeno">
              <span><b>{fmtData(m.data)}</b> · {CAMPOS.filter(([k]) => m[k] != null).map(([k, n, u]) => `${n} ${m[k]}${u}`).join(' · ')}</span>
              <button className="btn cinza peq icone" aria-label="Excluir" onClick={() => excluir(m)}><X size={16} /></button>
            </div>
          ))}
        </div>
      )}
    </>
  )
}

function Foto({ path, alt }) {
  const [url, setUrl] = useState(null)
  useEffect(() => { urlAssinada('fotos', path).then(setUrl) }, [path])
  return url ? <img src={url} alt={alt} /> : <div style={{ aspectRatio: '3/4', background: 'var(--cinza)', borderRadius: 12 }} />
}

function Fotos() {
  const d = useDados()
  const toast = useToast()
  const [lista, setLista] = useState([])
  const [angulo, setAngulo] = useState('frente')
  const [data, setData] = useState(d.hoje)
  const [enviando, setEnviando] = useState(false)
  const [comp, setComp] = useState({ a: null, b: null })
  const carregar = async () => setLista(chk(await supabase.from('fotos').select('*').order('data')))
  useEffect(() => { carregar() }, [])
  const doAngulo = lista.filter((f) => f.angulo === angulo)
  const a = doAngulo.find((f) => f.id === comp.a) || doAngulo[0]
  const b = doAngulo.find((f) => f.id === comp.b) || doAngulo[doAngulo.length - 1]
  const enviar = async (file) => {
    if (!file) return
    setEnviando(true)
    try {
      const path = await enviarArquivo('fotos', d.user.id, file)
      chk(await supabase.from('fotos').insert({ path, angulo, data }))
      await carregar()
      await checarConquistas()
      toast('Foto salva (só você vê)')
    } catch (e) { toast(e.message) } finally { setEnviando(false) }
  }
  const excluir = async (f) => {
    if (!window.confirm('Excluir esta foto?')) return
    await supabase.storage.from('fotos').remove([f.path])
    chk(await supabase.from('fotos').delete().eq('id', f.id))
    carregar()
  }
  return (
    <>
      <div className="opcoes">
        {[['frente', 'Frente'], ['lado', 'Lado'], ['costas', 'Costas']].map(([v, t]) => (
          <button key={v} className={angulo === v ? 'on' : ''} onClick={() => { setAngulo(v); setComp({ a: null, b: null }) }}>{t}</button>
        ))}
      </div>
      <div className="card">
        <h2>Comparar</h2>
        {doAngulo.length < 2 ? (
          <p className="muted">Adicione pelo menos 2 fotos deste ângulo para comparar lado a lado.</p>
        ) : (
          <>
            <div className="lado">
              <Foto path={a.path} alt={`Antes ${fmtData(a.data)}`} />
              <Foto path={b.path} alt={`Depois ${fmtData(b.data)}`} />
            </div>
            <div className="grade2">
              {[['a', a], ['b', b]].map(([k, f]) => (
                <select key={k} value={f.id} onChange={(e) => setComp({ ...comp, [k]: e.target.value })} aria-label={k === 'a' ? 'Foto antes' : 'Foto depois'}>
                  {doAngulo.map((x) => <option key={x.id} value={x.id}>{fmtData(x.data, { day: '2-digit', month: 'short', year: '2-digit' })}</option>)}
                </select>
              ))}
            </div>
          </>
        )}
      </div>
      <div className="card">
        <h2>Nova foto ({angulo})</h2>
        <div className="campo"><label>Data</label><input type="date" value={data} onChange={(e) => setData(e.target.value)} /></div>
        <label className="btn bloco" style={{ cursor: 'pointer' }}>
          {enviando ? 'Enviando…' : 'Tirar ou escolher foto'}
          <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => enviar(e.target.files[0])} />
        </label>
        <p className="muted pequeno">As fotos ficam num armazenamento privado: só você, logada, consegue vê-las. Dica: mesma luz, mesma roupa e mesma distância.</p>
      </div>
      {doAngulo.length > 0 && (
        <div className="fotos">
          {[...doAngulo].reverse().map((f) => (
            <div key={f.id} style={{ display: 'grid', gap: 4 }}>
              <Foto path={f.path} alt={fmtData(f.data)} />
              <div className="linha entre pequeno"><span>{fmtData(f.data)}</span><button className="btn cinza peq icone" style={{ minHeight: 32, width: 32 }} aria-label="Excluir foto" onClick={() => excluir(f)}><X size={14} /></button></div>
            </div>
          ))}
        </div>
      )}
    </>
  )
}

function Cargas() {
  const d = useDados()
  const [linhas, setLinhas] = useState([])
  const [exId, setExId] = useState('')
  useEffect(() => {
    supabase.from('series_registradas').select('exercicio_id,carga,reps,sessao_id,sessao:sessoes(data)').not('carga', 'is', null).then((r) => setLinhas(r.data || []))
  }, [])
  const porEx = useMemo(() => {
    const m = {}
    linhas.forEach((l) => {
      const k = l.exercicio_id
      m[k] = m[k] || {}
      const dt = l.sessao?.data
      m[k][dt] = Math.max(m[k][dt] || 0, Number(l.carga) || 0)
    })
    return m
  }, [linhas])
  const ids = Object.keys(porEx).filter((k) => d.exPorId[k])
  const sel = exId || ids[0]
  const pontos = sel ? Object.entries(porEx[sel]).sort().map(([dt, y]) => ({ x: fmtData(dt), y })) : []
  if (!ids.length) return <div className="card"><p className="vazio">Registre cargas nos treinos para ver a evolução aqui.</p></div>
  return (
    <>
      <div className="card">
        <select value={sel} onChange={(e) => setExId(e.target.value)} aria-label="Exercício">
          {ids.map((k) => <option key={k} value={k}>{d.exPorId[k].nome}</option>)}
        </select>
        <Grafico pontos={pontos} unidade="kg" />
      </div>
      <div className="card">
        <h2>Maior carga por exercício</h2>
        {ids.map((k) => {
          const vals = Object.entries(porEx[k]).sort()
          const primeira = vals[0][1], maior = Math.max(...vals.map((v) => v[1]))
          return (
            <div key={k} className="linha entre pequeno">
              <span>{d.exPorId[k].nome}</span>
              <b>{maior} kg {maior > primeira && <span className="chip ok">+{Math.round((maior - primeira) * 10) / 10}</span>}</b>
            </div>
          )
        })}
      </div>
    </>
  )
}

function VisaoGeral() {
  const d = useDados()
  const [series, setSeries] = useState([])
  useEffect(() => {
    supabase
      .from('series_registradas')
      .select('exercicio_id,carga,reps,sessao:sessoes!inner(data)')
      .gte('sessao.data', somaDias(d.hoje, -29))
      .then((r) => setSeries(r.data || []))
  }, [])
  const sess = d.sessoes.filter((s) => s.status === 'concluida' && s.data >= somaDias(d.hoje, -29))
  const horas = sess.reduce((a, s) => a + (s.concluida_em ? Math.min(3, Math.max(0, (new Date(s.concluida_em) - new Date(s.created_at)) / 3600000)) : 0), 0)
  return (
    <>
      <div className="card cinza">
        <span className="muted pequeno" style={{ fontWeight: 600 }}>Últimos 30 dias</span>
        <div className="grade3" style={{ textAlign: 'center' }}>
          <div><Dumbbell size={20} color="var(--salvia-escuro)" /><div className="muted pequeno">Treinos</div><div className="num">{sess.length}</div></div>
          <div style={{ borderInline: '1px solid var(--linha)' }}><Layers size={20} color="var(--salvia-escuro)" /><div className="muted pequeno">Séries</div><div className="num">{series.length}</div></div>
          <div><Clock size={20} color="var(--salvia-escuro)" /><div className="muted pequeno">Horas</div><div className="num">{horas.toFixed(1).replace('.', ',')}</div></div>
        </div>
      </div>
      <div className="card">
        <h2>Mapa muscular</h2>
        <MapaMuscular contagem={seriesPorRegiao(series, d.exPorId)} />
      </div>
    </>
  )
}

export default function Evolucao() {
  const [aba, setAba] = useState('medidas')
  return (
    <>
      <Topo titulo="Evolução" sub="Corpo, cargas e fotos" />
      <div className="conteudo">
        <VisaoGeral />
        <div className="abas">
          {[['medidas', 'Medidas'], ['cargas', 'Cargas'], ['fotos', 'Fotos']].map(([v, t]) => (
            <button key={v} className={aba === v ? 'on' : ''} onClick={() => setAba(v)}>{t}</button>
          ))}
        </div>
        {aba === 'medidas' && <Medidas />}
        {aba === 'fotos' && <Fotos />}
        {aba === 'cargas' && <Cargas />}
      </div>
    </>
  )
}
