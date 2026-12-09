import { useState } from 'react'
import { supabase } from '../supabase'
import { chk, useDados } from '../lib/dados'
import { imc, proteinaFaixa } from '../lib/logica'
import { Rodape, Topo, useToast } from '../ui'

export default function Perfil() {
  const d = useDados()
  const toast = useToast()
  const p = d.perfil || {}
  const [f, setF] = useState({
    nome: p.nome || '', idade: p.idade ?? '', altura_cm: p.altura_cm ?? '', peso_inicial: p.peso_inicial ?? '',
    nivel: p.nivel || 'iniciante', dias_semana: p.dias_semana ?? 4, objetivos: (p.objetivos || []).join('\n'),
    proteina_meta: p.proteina_meta ?? 115, limitacoes: p.limitacoes || [], agua_meta_ml: p.agua_meta_ml ?? 2500, descanso_padrao: p.descanso_padrao ?? 90,
  })
  const [inicio, setInicio] = useState(d.programa.inicio)
  const [senha, setSenha] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const n = (v) => (v === '' ? null : Number(String(v).replace(',', '.')))
  const faixa = proteinaFaixa(n(f.peso_inicial) || 64)
  const i = imc(n(f.peso_inicial), n(f.altura_cm))

  const salvar = async (e) => {
    e.preventDefault()
    chk(
      await supabase
        .from('perfil')
        .update({
          nome: f.nome || null, idade: n(f.idade), altura_cm: n(f.altura_cm), peso_inicial: n(f.peso_inicial), nivel: f.nivel,
          dias_semana: n(f.dias_semana), objetivos: f.objetivos.split('\n').map((x) => x.trim()).filter(Boolean),
          proteina_meta: n(f.proteina_meta), limitacoes: f.limitacoes, agua_meta_ml: n(f.agua_meta_ml), descanso_padrao: Math.min(120, Math.max(60, n(f.descanso_padrao) || 90)),
        })
        .eq('user_id', d.user.id),
    )
    if (inicio !== d.programa.inicio) chk(await supabase.from('programa').update({ inicio }).eq('id', d.programa.id))
    await d.recarregar()
    toast('Perfil salvo')
  }
  const trocarSenha = async () => {
    if (senha.length < 6) return toast('A senha precisa de pelo menos 6 caracteres')
    const { error } = await supabase.auth.updateUser({ password: senha })
    toast(error ? error.message : 'Senha alterada')
    setSenha('')
  }

  return (
    <>
      <Topo voltar="/" titulo="Perfil" sub={d.user.email} />
      <form className="conteudo" onSubmit={salvar}>
        <div className="card">
          <div className="campo"><label>Nome</label><input value={f.nome} onChange={set('nome')} placeholder="Como quer ser chamada?" /></div>
          <div className="grade3">
            <div className="campo"><label>Idade</label><input type="number" inputMode="numeric" value={f.idade} onChange={set('idade')} /></div>
            <div className="campo"><label>Altura (cm)</label><input type="number" inputMode="numeric" value={f.altura_cm} onChange={set('altura_cm')} /></div>
            <div className="campo"><label>Peso (kg)</label><input type="number" inputMode="decimal" step="0.1" value={f.peso_inicial} onChange={set('peso_inicial')} /></div>
          </div>
          {i && <p className="muted pequeno">IMC {i.toFixed(1).replace('.', ',')}. Lembre: o peso é só um dos indicadores.</p>}
          <div className="grade2">
            <div className="campo">
              <label>Nível</label>
              <select value={f.nivel} onChange={set('nivel')}>
                <option value="iniciante">Iniciante</option>
                <option value="intermediario">Intermediário</option>
                <option value="avancado">Avançado</option>
              </select>
            </div>
            <div className="campo"><label>Dias por semana</label><input type="number" inputMode="numeric" min="1" max="7" value={f.dias_semana} onChange={set('dias_semana')} /></div>
          </div>
          <div className="campo">
            <label>Dores ou limitações</label>
            <div className="opcoes">
              {['Joelho', 'Lombar', 'Ombro', 'Punho'].map((x) => (
                <button type="button" key={x} className={f.limitacoes.includes(x) ? 'on' : ''} onClick={() => setF({ ...f, limitacoes: f.limitacoes.includes(x) ? f.limitacoes.filter((y) => y !== x) : [...f.limitacoes, x] })}>{x}</button>
              ))}
            </div>
          </div>
          <div className="campo"><label>Objetivos (um por linha)</label><textarea rows={4} value={f.objetivos} onChange={set('objetivos')} /></div>
        </div>
        <div className="card">
          <h2>Metas diárias e treino</h2>
          <div className="campo">
            <label>Proteína diária (g) — faixa sugerida {faixa.min}–{faixa.max} g</label>
            <input type="number" inputMode="numeric" value={f.proteina_meta} onChange={set('proteina_meta')} />
          </div>
          <div className="campo"><label>Água diária (ml)</label><input type="number" inputMode="numeric" step="250" value={f.agua_meta_ml} onChange={set('agua_meta_ml')} /></div>
          <div className="campo"><label>Descanso padrão entre séries (60–120 s)</label><input type="number" inputMode="numeric" min="60" max="120" step="15" value={f.descanso_padrao} onChange={set('descanso_padrao')} /></div>
          <div className="campo"><label>Início do programa de 90 dias</label><input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} /></div>
        </div>
        <button className="btn bloco">Salvar</button>
        <div className="card">
          <h2>Conta</h2>
          <div className="linha">
            <input type="password" placeholder="Nova senha" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
            <button type="button" className="btn sec" onClick={trocarSenha}>Trocar</button>
          </div>
          <button type="button" className="btn cinza" onClick={() => supabase.auth.signOut()}>Sair</button>
        </div>
        <Rodape />
      </form>
    </>
  )
}
