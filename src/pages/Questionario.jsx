import { useState } from 'react'
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Sparkles, X } from 'lucide-react'
import { supabase } from '../supabase'
import { useDados } from '../lib/dados'
import { DIAS, DIAS_CURTOS } from '../lib/logica'
import { avisos48h, gruposPadrao, montarSemana, NOME } from '../lib/montar'
import { SeletorGrupos } from './FocoTreino'

const PADRAO_DIAS = { 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6] }
const EXPERIENCIA = [
  ['menos3', 'Menos de 3 meses', 'Começa pela adaptação: 2 séries e cargas leves.'],
  ['3a12', 'De 3 a 12 meses', 'Pula a adaptação e começa no condicionamento.'],
  ['1a3', 'De 1 a 3 anos', 'Começa direto na hipertrofia, com 4 séries nos principais.'],
  ['mais3', 'Mais de 3 anos', 'Começa na hipertrofia, com progressão de carga.'],
]
const DORES = ['Joelho', 'Lombar', 'Ombro', 'Punho']
const CARGAS = [
  ['leg-press-45', 'Leg press 45°'],
  ['agachamento', 'Agachamento livre'],
  ['elevacao-pelvica', 'Elevação pélvica'],
  ['puxada-frontal', 'Puxada frontal'],
  ['supino-maquina', 'Supino na máquina'],
  ['remada-baixa', 'Remada baixa'],
]

function Opcao({ on, onClick, titulo, sub }) {
  return (
    <button type="button" className="item" onClick={onClick} style={on ? { boxShadow: 'inset 0 0 0 2px var(--grafite)' } : undefined}>
      <div className="txt">
        <b style={{ whiteSpace: 'normal' }}>{titulo}</b>
        {sub && <span className="muted pequeno">{sub}</span>}
      </div>
      <span className={`check ${on ? 'on' : ''}`} style={on ? { background: 'var(--grafite)', borderColor: 'var(--grafite)' } : undefined}>{on && <Check size={16} />}</span>
    </button>
  )
}

export default function Questionario() {
  const d = useDados()
  const [passo, setPasso] = useState(0)
  const [r, setR] = useState({
    nome: '', idade: '', altura_cm: '', peso: '', experiencia: '', dias: PADRAO_DIAS[4], foco: 'equilibrado', tempo: 60, limitacoes: [], cargas: {},
  })
  const [codigo, setCodigo] = useState(d.user?.user_metadata?.convite || '')
  const [foco, setFoco] = useState({}) // {dia: [grupos]}
  const [removidos, setRemovidos] = useState({}) // {dia: Set(slugs)}
  const nivel = r.experiencia === '1a3' ? 'intermediario' : r.experiencia === 'mais3' ? 'avancado' : 'iniciante'
  const padrao = gruposPadrao(r.dias.length)
  const gruposDoDia = (dia, i) => foco[dia] || padrao[i]
  const plano = montarSemana(r.dias.map((dia, i) => ({ dia, grupos: gruposDoDia(dia, i) })), { nivel, tempo: r.tempo, cargas: r.cargas })
    .map((t) => ({ ...t, itens: t.itens.filter((it) => !removidos[t.dia]?.has(it.slug)) }))
  const avisos = avisos48h(plano)
  const remover = (dia, slug) => setRemovidos((x) => ({ ...x, [dia]: new Set([...(x[dia] || []), slug]) }))
  const [erro, setErro] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const set = (k, v) => setR((x) => ({ ...x, [k]: v }))
  const total = 8

  const alternaDia = (dia) => set('dias', r.dias.includes(dia) ? r.dias.filter((x) => x !== dia) : [...r.dias, dia].sort((a, b) => ((a || 7) - (b || 7))))
  const alternaDor = (x) => set('limitacoes', r.limitacoes.includes(x) ? r.limitacoes.filter((y) => y !== x) : [...r.limitacoes, x])

  const criar = async () => {
    setEnviando(true)
    setErro(null)
    const treinos = plano.map((t) => ({ dia: t.dia, grupos: t.grupos, nome: t.nome, itens: t.itens }))
    const { error } = await supabase.rpc('criar_programa', { p: { ...r, convite: codigo, treinos } })
    if (error) {
      setErro(error.message.includes('convite') ? 'Código de convite inválido ou já usado. Confira o código e tente de novo.' : error.message)
      setEnviando(false)
      return
    }
    await d.recarregar()
  }

  const passos = [
    <>
      <span className="icone-circ laranja" style={{ width: 52, height: 52 }}><Sparkles size={24} /></span>
      <h1>Vamos montar o seu programa</h1>
      <p className="muted">São 6 perguntas rápidas e uma revisão no final. Todas são opcionais: se pular, o app usa um padrão e você ajusta depois no perfil e nas fichas.</p>
    </>,
    <>
      <h2>Sobre você</h2>
      <p className="muted pequeno">Opcional. Serve para a meta de proteína e o acompanhamento de medidas.</p>
      <div className="campo"><label htmlFor="q-nome">Como quer ser chamada?</label><input id="q-nome" value={r.nome} onChange={(e) => set('nome', e.target.value)} /></div>
      <div className="grade3">
        <div className="campo"><label htmlFor="q-idade">Idade</label><input id="q-idade" type="number" inputMode="numeric" value={r.idade} onChange={(e) => set('idade', e.target.value)} /></div>
        <div className="campo"><label htmlFor="q-alt">Altura (cm)</label><input id="q-alt" type="number" inputMode="numeric" value={r.altura_cm} onChange={(e) => set('altura_cm', e.target.value)} /></div>
        <div className="campo"><label htmlFor="q-peso">Peso (kg)</label><input id="q-peso" type="number" inputMode="decimal" step="0.1" value={r.peso} onChange={(e) => set('peso', e.target.value)} /></div>
      </div>
    </>,
    <>
      <h2>Há quanto tempo você treina musculação?</h2>
      <p className="muted pequeno">Isso define a fase em que o seu programa começa.</p>
      <div className="lista">
        {EXPERIENCIA.map(([v, t, s]) => <Opcao key={v} on={r.experiencia === v} onClick={() => set('experiencia', v)} titulo={t} sub={s} />)}
      </div>
    </>,
    <>
      <h2>Quais dias você treina?</h2>
      <div className="opcoes">
        {[3, 4, 5, 6].map((n) => (
          <button key={n} type="button" className={r.dias.length === n ? 'on' : ''} onClick={() => set('dias', PADRAO_DIAS[n])}>{n} dias</button>
        ))}
      </div>
      <div className="semana" style={{ marginTop: 6 }}>
        {[1, 2, 3, 4, 5, 6, 0].map((dia) => (
          <button key={dia} type="button" className="dia" style={{ background: 'none', border: 0, cursor: 'pointer' }} onClick={() => alternaDia(dia)} aria-pressed={r.dias.includes(dia)}>
            <span>{DIAS_CURTOS[dia]}</span>
            <span className={`bola ${r.dias.includes(dia) ? 'concluida' : ''}`}>{r.dias.includes(dia) ? <Check size={15} /> : ''}</span>
          </button>
        ))}
      </div>
      <p className="muted pequeno">Os treinos alternam pernas e superiores, com pelo menos 48 h de descanso para os mesmos músculos.</p>
      <h2 style={{ marginTop: 8 }}>Tempo por treino</h2>
      <div className="opcoes">
        {[[45, 'Até 45 min'], [60, 'Cerca de 1 h'], [75, '1 h ou mais']].map(([v, t]) => (
          <button key={v} type="button" className={r.tempo === v ? 'on' : ''} onClick={() => set('tempo', v)}>{t}</button>
        ))}
      </div>
    </>,
    <>
      <h2>O que você quer treinar em cada dia?</h2>
      <p className="muted pequeno">Marque os grupos musculares de cada treino. Os atalhos selecionam pernas ou superiores inteiros.</p>
      {r.dias.map((dia, i) => (
        <div key={dia} className="card cinza" style={{ gap: 8 }}>
          <b>{DIAS[dia]}</b>
          <SeletorGrupos valor={gruposDoDia(dia, i)} onChange={(g) => setFoco({ ...foco, [dia]: g })} />
        </div>
      ))}
      {avisos.map((a, k) => (
        <div key={k} className="card alerta pequeno linha"><AlertTriangle size={16} color="var(--aviso)" /> {DIAS[a.a]} e {DIAS[a.b].toLowerCase()} trabalham {a.grupos.map((g) => NOME[g].toLowerCase()).join(', ')} em dias seguidos (menos de 48 h de descanso).</div>
      ))}
    </>,
    <>
      <h2>Sente dor ou tem alguma limitação?</h2>
      <p className="muted pequeno">Opcional. O app avisa nos exercícios que forçam essa região e mostra as alternativas.</p>
      <div className="opcoes">
        {DORES.map((x) => <button key={x} type="button" className={r.limitacoes.includes(x) ? 'on' : ''} onClick={() => alternaDor(x)}>{x}</button>)}
      </div>
    </>,
    <>
      <h2>Cargas que você já usa</h2>
      <p className="muted pequeno">Opcional. Preencha só o que lembrar; a ficha já começa com esses pesos.</p>
      <div className="lista">
        {CARGAS.map(([slug, nome]) => (
          <div key={slug} className="linha entre">
            <span>{nome}</span>
            <div className="linha" style={{ gap: 6 }}>
              <input type="number" inputMode="decimal" step="0.5" style={{ width: 96 }} aria-label={`Carga em ${nome}`} value={r.cargas[slug] ?? ''} onChange={(e) => set('cargas', { ...r.cargas, [slug]: e.target.value })} />
              <span className="muted pequeno">kg</span>
            </div>
          </div>
        ))}
      </div>
    </>,
    <>
      <h2>Revise seus treinos</h2>
      <p className="muted pequeno">Toque no X para tirar o que você não quer fazer. Dá para mudar tudo depois em Treinos.</p>
      {plano.map((t) => (
        <div key={t.dia} className="card cinza" style={{ gap: 6 }}>
          <div className="linha entre"><b>{DIAS[t.dia]}</b><span className="muted pequeno">{t.nome}</span></div>
          {t.itens.map((it) => {
            const ex = d.exPorSlug?.[it.slug]
            return (
              <div key={it.slug} className="linha entre pequeno" style={{ minHeight: 44 }}>
                <span>{ex?.nome || it.slug} <span className="muted">· {it.duracao_min ? `${it.duracao_min} min` : `${it.series}×${it.reps ?? it.tempo_s + ' s'}`}</span></span>
                <button className="btn cinza redondo" style={{ width: 36, height: 36, minHeight: 36 }} aria-label={`Tirar ${ex?.nome || it.slug}`} onClick={() => remover(t.dia, it.slug)}><X size={16} /></button>
              </div>
            )
          })}
          {!t.itens.length && <p className="muted pequeno">Nenhum exercício. Volte e escolha os grupos deste dia.</p>}
        </div>
      ))}
      {!d.user?.user_metadata?.convite && (
        <div className="campo"><label htmlFor="q-cod">Código de convite</label><input id="q-cod" value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} /></div>
      )}
    </>,
  ]

  const ultimo = passo === total - 1
  return (
    <div className="conteudo" style={{ paddingTop: 28, minHeight: '100vh', alignContent: 'start' }}>
      <div className="barra cinza laranja"><div style={{ width: ((passo + 1) / total) * 100 + '%' }} /></div>
      <div className="card" style={{ gap: 14 }}>{passos[passo]}</div>
      {erro && <div className="card alerta pequeno">{erro}</div>}
      <div className="linha">
        {passo > 0 && <button className="btn cinza redondo" aria-label="Voltar" onClick={() => setPasso(passo - 1)}><ArrowLeft size={18} /></button>}
        {ultimo ? (
          <button className="btn" style={{ flex: 1 }} onClick={criar} disabled={enviando}>{enviando ? 'Montando…' : 'Criar meu programa'} <Check size={18} /></button>
        ) : (
          <button className="btn" style={{ flex: 1 }} onClick={() => setPasso(passo + 1)}>{passo === 0 ? 'Começar' : 'Continuar'} <ArrowRight size={18} /></button>
        )}
      </div>
      {passo > 0 && !ultimo && <button className="btn contorno peq" style={{ justifySelf: 'center' }} onClick={() => setPasso(passo + 1)}>Pular esta pergunta</button>}
      <button className="btn contorno peq" style={{ justifySelf: 'center' }} onClick={() => supabase.auth.signOut()}>Sair</button>
    </div>
  )
}
