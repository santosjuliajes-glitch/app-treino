import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { BarChart3, CalendarDays, ChevronLeft, House, Plus, SkipForward, TrendingUp, X } from 'lucide-react'
import { supabase } from './supabase'
import { urlAssinada } from './lib/dados'

export function Topo({ titulo, sub, voltar, direita }) {
  const nav = useNavigate()
  return (
    <div className="topo">
      <div className="linha" style={{ minWidth: 0 }}>
        {voltar && (
          <button className="voltar" aria-label="Voltar" onClick={() => (typeof voltar === 'string' ? nav(voltar) : nav(-1))}>
            <ChevronLeft size={22} />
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
            <X size={20} />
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

// Gráfico de linha com área, em SVG
export function Grafico({ pontos, unidade = '', altura = 170, cor = '#e8743b' }) {
  if (!pontos?.length) return <p className="vazio">Sem registros ainda.</p>
  const W = 340, H = altura, px = 30, py = 26
  const ys = pontos.map((x) => x.y)
  let min = Math.min(...ys), max = Math.max(...ys)
  if (min === max) { min -= 1; max += 1 }
  const sx = (i) => (pontos.length === 1 ? W / 2 : px + (i * (W - 2 * px)) / (pontos.length - 1))
  const sy = (v) => H - py - ((v - min) / (max - min)) * (H - 2 * py)
  const d = pontos.map((pt, i) => `${i ? 'L' : 'M'}${sx(i)},${sy(pt.y)}`).join(' ')
  const area = `${d} L${sx(pontos.length - 1)},${H - py} L${sx(0)},${H - py} Z`
  const id = 'g' + cor.replace('#', '')
  const ult = pontos.length - 1
  return (
    <div className="grafico">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="gráfico">
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={cor} stopOpacity="0.22" />
            <stop offset="1" stopColor={cor} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((f) => (
          <line key={f} x1={px} x2={W - px} y1={py + f * (H - 2 * py)} y2={py + f * (H - 2 * py)} stroke="#e2ded5" strokeDasharray={f === 1 ? '0' : '3 4'} />
        ))}
        {pontos.length > 1 && <path d={area} fill={`url(#${id})`} />}
        <path d={d} fill="none" stroke={cor} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {pontos.map((pt, i) => (
          <g key={i}>
            <circle cx={sx(i)} cy={sy(pt.y)} r={i === ult ? 5 : 3.5} fill="#fff" stroke={cor} strokeWidth="2" />
            {(i === 0 || i === ult || pontos.length <= 6) && (
              <text x={sx(i)} y={H - 8} textAnchor="middle" fontSize="9.5" fill="#737870">{pt.x}</text>
            )}
          </g>
        ))}
        <g transform={`translate(${Math.min(Math.max(sx(ult), 40), W - 40)},${Math.max(sy(pontos[ult].y) - 22, 4)})`}>
          <rect x="-30" y="0" width="60" height="18" rx="9" fill="#1f2420" />
          <text x="0" y="12.5" textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff">{pontos[ult].y}{unidade}</text>
        </g>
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
        <div className="timer descanso" role="timer">
          <div style={{ display: 'grid' }}>
            <span className="pequeno" style={{ opacity: 0.85 }}>{restante === 0 ? 'Descanso terminou' : 'Descanso'}</span>
            <span className="tempo">{Math.floor(restante / 60)}:{String(restante % 60).padStart(2, '0')}</span>
          </div>
          <div className="linha" style={{ gap: 6 }}>
            <button onClick={() => ajustar(-15)} aria-label="Menos 15 segundos">−15</button>
            <button onClick={() => ajustar(15)} aria-label="Mais 15 segundos">+15</button>
            <button onClick={parar} aria-label={restante === 0 ? 'Fechar' : 'Pular descanso'}>{restante === 0 ? <X size={18} /> : <SkipForward size={18} />}</button>
          </div>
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
export function Nav({ onMais }) {
  const itens = [
    ['/', 'Início', House],
    ['/treinos', 'Treinos', CalendarDays],
    null,
    ['/evolucao', 'Evolução', TrendingUp],
    ['/resultados', 'Resultados', BarChart3],
  ]
  return (
    <nav className="nav">
      <div>
        {itens.map((it) => {
          if (it) {
            const [to, nome, Icone] = it
            return (
              <NavLink key={to} to={to} end={to === '/'}>
                <Icone strokeWidth={2} />
                {nome}
              </NavLink>
            )
          }
          return (
            <button key="mais" className="mais" aria-label="Iniciar treino" onClick={onMais}>
              <Plus strokeWidth={2.5} />
            </button>
          )
        })}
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
