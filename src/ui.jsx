import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { supabase } from './supabase'
import { urlAssinada } from './lib/dados'

export function Topo({ titulo, sub, voltar, direita }) {
  const nav = useNavigate()
  return (
    <div className="topo">
      <div className="linha" style={{ minWidth: 0 }}>
        {voltar && (
          <button className="voltar" aria-label="Voltar" onClick={() => (typeof voltar === 'string' ? nav(voltar) : nav(-1))}>
            ‹
          </button>
        )}
        <div style={{ minWidth: 0 }}>
          <h1>{titulo}</h1>
          {sub && <div className="sub">{sub}</div>}
        </div>
      </div>
      {direita}
    </div>
  )
}

export function Modal({ titulo, onFechar, children }) {
  return (
    <div className="modal-fundo" onClick={onFechar}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={titulo}>
        <div className="linha entre">
          <h2>{titulo}</h2>
          <button className="voltar" aria-label="Fechar" onClick={onFechar}>
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

// Mídia: mídia enviada pela usuária (se houver) ou as fotos de início e fim do movimento alternando
export function Midia({ exercicio, minhas = [] }) {
  const [quadro, setQuadro] = useState(0)
  const [pausado, setPausado] = useState(false)
  const [urlMinha, setUrlMinha] = useState(null)
  const minha = minhas[0]
  useEffect(() => {
    let vivo = true
    if (minha) urlAssinada('midias', minha.path).then((u) => vivo && setUrlMinha(u))
    else setUrlMinha(null)
    return () => (vivo = false)
  }, [minha?.path])
  useEffect(() => {
    if (pausado || minha || (exercicio.midia || []).length < 2) return
    const t = setInterval(() => setQuadro((q) => (q + 1) % exercicio.midia.length), 1100)
    return () => clearInterval(t)
  }, [pausado, minha, exercicio.midia])
  if (minha && urlMinha) {
    return (
      <div className="midia">
        {minha.tipo === 'video' ? <video src={urlMinha} controls playsInline loop muted autoPlay /> : <img src={urlMinha} alt={exercicio.nome} />}
        <span className="rot">Sua mídia</span>
      </div>
    )
  }
  if (!exercicio.midia?.length) {
    return (
      <div className="midia" style={{ display: 'grid', placeItems: 'center' }}>
        <span className="muted">Sem demonstração ainda</span>
      </div>
    )
  }
  return (
    <div className="midia" onClick={() => setPausado((p) => !p)}>
      <img src={exercicio.midia[quadro]} alt={`${exercicio.nome} — ${quadro === 0 ? 'início' : 'fim'} do movimento`} />
      <span className="rot">{pausado ? 'Pausado · toque para animar' : quadro === 0 ? 'Início do movimento' : 'Fim do movimento'}</span>
      {exercicio.midia_credito && <span className="cred">{exercicio.midia_credito}</span>}
    </div>
  )
}

export function Miniatura({ exercicio }) {
  return exercicio?.midia?.[0] ? <img className="thumb" src={exercicio.midia[0]} alt="" loading="lazy" /> : <div className="thumb" />
}

// Gráfico de linha simples em SVG
export function Grafico({ pontos, unidade = '', altura = 160 }) {
  if (!pontos?.length) return <p className="vazio">Sem registros ainda.</p>
  const W = 340, H = altura, p = 28
  const ys = pontos.map((x) => x.y)
  let min = Math.min(...ys), max = Math.max(...ys)
  if (min === max) { min -= 1; max += 1 }
  const sx = (i) => (pontos.length === 1 ? W / 2 : p + (i * (W - 2 * p)) / (pontos.length - 1))
  const sy = (v) => H - p - ((v - min) / (max - min)) * (H - 2 * p)
  const d = pontos.map((pt, i) => `${i ? 'L' : 'M'}${sx(i)},${sy(pt.y)}`).join(' ')
  return (
    <div className="grafico">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="gráfico">
        <line x1={p} x2={W - p} y1={H - p} y2={H - p} stroke="#e6e3e8" />
        <path d={d} fill="none" stroke="#e8789a" strokeWidth="2.5" strokeLinejoin="round" />
        {pontos.map((pt, i) => (
          <g key={i}>
            <circle cx={sx(i)} cy={sy(pt.y)} r="4" fill="#fff" stroke="#e8789a" strokeWidth="2" />
            {(i === 0 || i === pontos.length - 1 || pontos.length <= 6) && (
              <>
                <text x={sx(i)} y={sy(pt.y) - 9} textAnchor="middle" fontSize="10" fill="#2f2a31" fontWeight="600">
                  {pt.y}{unidade}
                </text>
                <text x={sx(i)} y={H - 10} textAnchor="middle" fontSize="9" fill="#6f6873">
                  {pt.x}
                </text>
              </>
            )}
          </g>
        ))}
      </svg>
    </div>
  )
}

// ---------- cronômetro de descanso (global, continua ao trocar de tela) ----------
const TimerCtx = createContext(null)
export const useTimer = () => useContext(TimerCtx)

function bip() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    ;[0, 0.25, 0.5].forEach((t) => {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.frequency.value = 880
      o.connect(g); g.connect(ctx.destination)
      g.gain.setValueAtTime(0.2, ctx.currentTime + t)
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.15)
    })
  } catch { /* sem áudio */ }
  navigator.vibrate?.([200, 100, 200])
}

export function TimerProvider({ children }) {
  const [fim, setFim] = useState(null)
  const [total, setTotal] = useState(90)
  const [agora, setAgora] = useState(Date.now())
  const avisou = useRef(false)
  useEffect(() => {
    if (!fim) return
    const t = setInterval(() => setAgora(Date.now()), 250)
    return () => clearInterval(t)
  }, [fim])
  const restante = fim ? Math.max(0, Math.ceil((fim - agora) / 1000)) : 0
  useEffect(() => {
    if (fim && restante === 0 && !avisou.current) {
      avisou.current = true
      bip()
    }
  }, [restante, fim])
  const iniciar = (seg) => {
    avisou.current = false
    setTotal(seg)
    setAgora(Date.now())
    setFim(Date.now() + seg * 1000)
  }
  const ajustar = (d) => setFim((f) => (f ? Math.max(Date.now(), f + d * 1000) : f))
  const parar = () => setFim(null)
  return (
    <TimerCtx.Provider value={{ iniciar, parar, ajustar, restante, ativo: !!fim, total }}>
      {children}
      {fim && (
        <div className="timer" role="timer">
          <div style={{ flex: 1 }}>
            <div className="pequeno" style={{ opacity: 0.7 }}>{restante === 0 ? 'Descanso terminou!' : 'Descanso'}</div>
            <div className="tempo">
              {Math.floor(restante / 60)}:{String(restante % 60).padStart(2, '0')}
            </div>
          </div>
          <button onClick={() => ajustar(-15)}>−15</button>
          <button onClick={() => ajustar(15)}>+15</button>
          <button onClick={parar}>{restante === 0 ? 'OK' : 'Pular'}</button>
        </div>
      )}
    </TimerCtx.Provider>
  )
}

// ---------- aviso rápido ----------
const ToastCtx = createContext(() => {})
export const useToast = () => useContext(ToastCtx)
export function ToastProvider({ children }) {
  const [msg, setMsg] = useState(null)
  const mostrar = (m) => {
    setMsg(m)
    setTimeout(() => setMsg(null), 2600)
  }
  return (
    <ToastCtx.Provider value={mostrar}>
      {children}
      {msg && <div className="toast" role="status">{msg}</div>}
    </ToastCtx.Provider>
  )
}

// ---------- navegação inferior ----------
const I = {
  hoje: <path d="M12 3l9 8h-3v9h-5v-6h-2v6H6v-9H3z" />,
  treino: <path d="M4 9h2V7h2v10H6v-2H4zM16 7h2v2h2v6h-2v2h-2zM8 11h8v2H8z" />,
  evolucao: <path d="M3 18l6-6 4 4 7-8v4h2V4h-8v2h4l-5 6-4-4-8 8z" />,
  habitos: <path d="M12 2s6 7 6 12a6 6 0 01-12 0c0-5 6-12 6-12z" />,
  resultados: <path d="M5 20V10h3v10zm5.5 0V4h3v16zM16 20v-7h3v7z" />,
}
export function Nav() {
  const itens = [
    ['/', 'Hoje', I.hoje],
    ['/treinos', 'Treinos', I.treino],
    ['/evolucao', 'Evolução', I.evolucao],
    ['/habitos', 'Hábitos', I.habitos],
    ['/resultados', 'Resultados', I.resultados],
  ]
  return (
    <nav className="nav">
      <div>
        {itens.map(([to, nome, ic]) => (
          <NavLink key={to} to={to} end={to === '/'}>
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{ic}</svg>
            {nome}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

export function Rodape() {
  return <p className="rodape">Este programa não substitui a avaliação de um profissional de educação física, médico ou nutricionista.</p>
}

export async function enviarArquivo(bucket, userId, file) {
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
  const path = `${userId}/${Date.now()}.${ext}`
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw new Error(error.message)
  return path
}
