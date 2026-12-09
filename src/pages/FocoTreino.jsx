import { useState } from 'react'
import { X } from 'lucide-react'
import { supabase } from '../supabase'
import { chk, useDados } from '../lib/dados'
import { GRUPOS, PERNAS, SUPERIORES, montarTreino, nomeDoTreino } from '../lib/montar'
import { Modal, useToast } from '../ui'

export function SeletorGrupos({ valor, onChange }) {
  const alterna = (g) => onChange(valor.includes(g) ? valor.filter((x) => x !== g) : [...valor, g])
  const igual = (lista) => lista.length === valor.length && lista.every((x) => valor.includes(x))
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <div className="opcoes">
        <button type="button" className={igual(PERNAS) ? 'on' : ''} onClick={() => onChange([...PERNAS])}>Pernas (tudo)</button>
        <button type="button" className={igual(SUPERIORES) ? 'on' : ''} onClick={() => onChange([...SUPERIORES])}>Superiores (tudo)</button>
      </div>
      <div className="opcoes">
        {GRUPOS.map(([g, nome]) => (
          <button type="button" key={g} className={valor.includes(g) ? 'on' : ''} onClick={() => alterna(g)} aria-pressed={valor.includes(g)}>{nome}</button>
        ))}
      </div>
    </div>
  )
}

// Remonta uma ficha a partir dos grupos escolhidos; a usuária revisa e tira o que não quiser
export default function MudarFoco({ treino, onFechar }) {
  const d = useDados()
  const toast = useToast()
  const [grupos, setGrupos] = useState(treino.grupos.filter((g) => GRUPOS.some(([x]) => x === g)))
  const [fora, setFora] = useState(new Set())
  const [salvando, setSalvando] = useState(false)
  const outras = d.treinos.filter((t) => t.id !== treino.id && t.ordem < treino.ordem)
  const usados = {}
  outras.forEach((t) => t.grupos.forEach((g) => (usados[g] = (usados[g] || 0) + 1)))
  const itens = montarTreino(grupos, { nivel: d.perfil?.nivel, tempo: d.perfil?.tempo_treino || 60, usados }).filter((i) => !fora.has(i.slug))

  const aplicar = async () => {
    if (!itens.length) return toast('Escolha pelo menos um grupo muscular')
    setSalvando(true)
    try {
      chk(await supabase.from('treino_exercicios').delete().eq('treino_id', treino.id))
      chk(
        await supabase.from('treino_exercicios').insert(
          itens.map((it, k) => ({
            treino_id: treino.id,
            exercicio_id: d.exPorSlug[it.slug].id,
            ordem: k + 1,
            series: it.series,
            reps: it.reps,
            tempo_s: it.tempo_s,
            duracao_min: it.duracao_min,
            por_lado: it.por_lado,
          })),
        ),
      )
      chk(await supabase.from('treinos').update({ nome: nomeDoTreino(grupos), grupos }).eq('id', treino.id))
      await d.recarregar()
      toast('Treino remontado')
      onFechar()
    } catch (e) {
      toast(e.message)
      setSalvando(false)
    }
  }

  return (
    <Modal titulo={`Foco do treino ${treino.letra}`} onFechar={onFechar}>
      <p className="muted pequeno">Escolha os grupos musculares deste treino. O app monta os exercícios e você tira o que não quiser.</p>
      <SeletorGrupos valor={grupos} onChange={(g) => { setGrupos(g); setFora(new Set()) }} />
      <div className="card cinza" style={{ gap: 4 }}>
        <b>{grupos.length ? nomeDoTreino(grupos) : 'Nenhum grupo escolhido'}</b>
        {itens.map((it) => (
          <div key={it.slug} className="linha entre pequeno" style={{ minHeight: 44 }}>
            <span>{d.exPorSlug[it.slug]?.nome} <span className="muted">· {it.duracao_min ? `${it.duracao_min} min` : `${it.series}×${it.reps ?? it.tempo_s + ' s'}`}</span></span>
            <button className="btn cinza redondo" style={{ width: 36, height: 36, minHeight: 36 }} aria-label={`Tirar ${d.exPorSlug[it.slug]?.nome}`} onClick={() => setFora(new Set([...fora, it.slug]))}><X size={16} /></button>
          </div>
        ))}
      </div>
      <p className="muted pequeno">Os exercícios atuais desta ficha serão trocados por estes. O histórico de cargas continua salvo.</p>
      <button className="btn bloco" onClick={aplicar} disabled={salvando || !itens.length}>{salvando ? 'Salvando…' : 'Aplicar ao treino'}</button>
    </Modal>
  )
}
