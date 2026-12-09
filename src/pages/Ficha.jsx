import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../supabase'
import { chk, useDados } from '../lib/dados'
import { Miniatura, Modal, Topo, useToast } from '../ui'
import { prescricao } from './Sessao'
import { ArrowDown, ArrowUp, Pencil, Plus, Repeat, Trash2 } from 'lucide-react'

function Seletor({ titulo, onEscolher, onFechar, excluir = [] }) {
  const d = useDados()
  const [busca, setBusca] = useState('')
  const [criando, setCriando] = useState(false)
  const lista = d.exercicios
    .filter((e) => !excluir.includes(e.id))
    .filter((e) => (e.nome + ' ' + e.grupos.join(' ')).toLowerCase().includes(busca.toLowerCase()))
  if (criando) return <NovoExercicio onCriado={onEscolher} onFechar={onFechar} />
  return (
    <Modal titulo={titulo} onFechar={onFechar}>
      <input placeholder="Buscar por nome ou músculo" value={busca} onChange={(e) => setBusca(e.target.value)} autoFocus />
      <button className="btn sec" onClick={() => setCriando(true)}><Plus size={16} /> Criar exercício novo</button>
      <div className="lista">
        {lista.map((e) => (
          <button key={e.id} className="item" onClick={() => onEscolher(e)}>
            <Miniatura exercicio={e} />
            <div className="txt"><b>{e.nome}</b><span className="muted pequeno">{e.grupos.join(' · ')}</span></div>
          </button>
        ))}
      </div>
    </Modal>
  )
}

function NovoExercicio({ onCriado, onFechar }) {
  const d = useDados()
  const toast = useToast()
  const [f, setF] = useState({ nome: '', grupos: '', tipo: 'forca', como: '', alt1: '', alt2: '' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const base = d.exercicios.filter((e) => e.slug)
  const salvar = async () => {
    if (!f.nome.trim()) return toast('Dê um nome ao exercício')
    const alternativas = [f.alt1, f.alt2].filter(Boolean)
    const ex = chk(
      await supabase
        .from('exercicios')
        .insert({
          user_id: d.user.id,
          nome: f.nome.trim(),
          grupos: f.grupos.split(',').map((x) => x.trim()).filter(Boolean),
          tipo: f.tipo,
          como: f.como.split('\n').map((x) => x.trim()).filter(Boolean),
          alternativas,
        })
        .select()
        .single(),
    )
    await d.recarregar()
    toast('Exercício criado. Adicione a mídia na tela dele.')
    onCriado(ex)
  }
  return (
    <Modal titulo="Novo exercício" onFechar={onFechar}>
      <div className="campo"><label>Nome</label><input value={f.nome} onChange={set('nome')} /></div>
      <div className="campo"><label>Músculos (separados por vírgula)</label><input value={f.grupos} onChange={set('grupos')} placeholder="Glúteos, Posterior de coxa" /></div>
      <div className="campo">
        <label>Tipo</label>
        <select value={f.tipo} onChange={set('tipo')}>
          <option value="forca">Séries e repetições</option>
          <option value="tempo">Por tempo (segundos)</option>
          <option value="cardio">Cardio (minutos)</option>
        </select>
      </div>
      <div className="campo"><label>Como executar (um passo por linha)</label><textarea value={f.como} onChange={set('como')} /></div>
      <div className="grade2">
        {['alt1', 'alt2'].map((k, i) => (
          <div className="campo" key={k}>
            <label>Alternativa {i + 1}</label>
            <select value={f[k]} onChange={set(k)}>
              <option value="">—</option>
              {base.map((e) => <option key={e.id} value={e.slug}>{e.nome}</option>)}
            </select>
          </div>
        ))}
      </div>
      <button className="btn bloco" onClick={salvar}>Criar</button>
    </Modal>
  )
}

function EditarItem({ item, onFechar }) {
  const d = useDados()
  const ex = d.exPorId[item.exercicio_id]
  const [f, setF] = useState({ series: item.series, reps: item.reps ?? '', tempo_s: item.tempo_s ?? '', duracao_min: item.duracao_min ?? '', por_lado: item.por_lado, carga_alvo: item.carga_alvo ?? '' })
  const n = (v) => (v === '' ? null : Number(v))
  const salvar = async () => {
    chk(
      await supabase
        .from('treino_exercicios')
        .update({ series: Number(f.series) || 1, reps: n(f.reps), tempo_s: n(f.tempo_s), duracao_min: n(f.duracao_min), por_lado: f.por_lado, carga_alvo: n(f.carga_alvo) })
        .eq('id', item.id),
    )
    await d.recarregar()
    onFechar()
  }
  return (
    <Modal titulo={ex.nome} onFechar={onFechar}>
      {ex.tipo === 'cardio' ? (
        <div className="campo"><label>Minutos</label><input type="number" inputMode="numeric" value={f.duracao_min} onChange={(e) => setF({ ...f, duracao_min: e.target.value })} /></div>
      ) : (
        <div className="grade2">
          <div className="campo"><label>Séries</label><input type="number" inputMode="numeric" value={f.series} onChange={(e) => setF({ ...f, series: e.target.value })} /></div>
          {ex.tipo === 'tempo' ? (
            <div className="campo"><label>Segundos</label><input type="number" inputMode="numeric" value={f.tempo_s} onChange={(e) => setF({ ...f, tempo_s: e.target.value })} /></div>
          ) : (
            <div className="campo"><label>Repetições</label><input type="number" inputMode="numeric" value={f.reps} onChange={(e) => setF({ ...f, reps: e.target.value })} /></div>
          )}
          {ex.tipo === 'forca' && <div className="campo"><label>Carga da ficha (kg)</label><input type="number" inputMode="decimal" step="0.5" value={f.carga_alvo} onChange={(e) => setF({ ...f, carga_alvo: e.target.value })} /></div>}
          <label className="linha" style={{ alignSelf: 'end', minHeight: 48 }}>
            <input type="checkbox" style={{ width: 24, minHeight: 24 }} checked={f.por_lado} onChange={(e) => setF({ ...f, por_lado: e.target.checked })} /> Por lado
          </label>
        </div>
      )}
      <button className="btn bloco" onClick={salvar}>Salvar</button>
    </Modal>
  )
}

export default function Ficha() {
  const { id } = useParams()
  const d = useDados()
  const toast = useToast()
  const [seletor, setSeletor] = useState(null) // {modo:'add'} | {modo:'troca', item}
  const [editando, setEditando] = useState(null)
  const treino = d.treinos.find((t) => t.id === id)
  if (!treino) return <div className="vazio">Ficha não encontrada.</div>
  const etapaId = d.status.etapa?.id

  const mover = async (idx, dir) => {
    const a = treino.itens[idx], b = treino.itens[idx + dir]
    if (!b) return
    await Promise.all([
      supabase.from('treino_exercicios').update({ ordem: b.ordem }).eq('id', a.id),
      supabase.from('treino_exercicios').update({ ordem: a.ordem }).eq('id', b.id),
    ])
    d.recarregar()
  }
  const excluir = async (item) => {
    if (!window.confirm(`Excluir ${d.exPorId[item.exercicio_id].nome} desta ficha? O histórico registrado continua salvo.`)) return
    chk(await supabase.from('treino_exercicios').delete().eq('id', item.id))
    await d.recarregar()
    toast('Exercício removido da ficha')
  }
  const escolher = async (ex) => {
    if (seletor.modo === 'troca') {
      chk(await supabase.from('treino_exercicios').update({ exercicio_id: ex.id, carga_alvo: null }).eq('id', seletor.item.id))
      toast('Exercício substituído')
    } else {
      const ordem = Math.max(0, ...treino.itens.map((i) => i.ordem)) + 1
      const padrao = ex.tipo === 'cardio' ? { series: 1, duracao_min: 10 } : ex.tipo === 'tempo' ? { series: 3, tempo_s: 20 } : { series: 3, reps: 12 }
      chk(await supabase.from('treino_exercicios').insert({ treino_id: treino.id, exercicio_id: ex.id, ordem, ...padrao }))
      toast('Exercício adicionado')
    }
    setSeletor(null)
    await d.recarregar()
  }
  const renomear = async () => {
    const nome = window.prompt('Nome do treino', treino.nome)
    if (!nome) return
    chk(await supabase.from('treinos').update({ nome }).eq('id', treino.id))
    d.recarregar()
  }

  return (
    <>
      <Topo voltar="/treinos" titulo={`Ficha ${treino.letra}`} sub={treino.nome} direita={<button className="btn cinza peq" onClick={renomear}>Renomear</button>} />
      <div className="conteudo">
        <div className="lista">
          {treino.itens.map((item, idx) => {
            const ex = d.exPorId[item.exercicio_id]
            return (
              <div key={item.id} className="card" style={{ gap: 8 }}>
                <Link to={`/exercicio/${ex.id}?item=${item.id}`} className="linha" style={{ textDecoration: 'none', color: 'inherit' }}>
                  <Miniatura exercicio={ex} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b>{ex.nome}</b>
                    <div className="muted pequeno">{prescricao(item, 'condicionamento')}{item.carga_alvo ? ` · ${item.carga_alvo} kg` : ''}{!ex.midia.length ? ' · mídia pendente' : ''}</div>
                  </div>
                </Link>
                <div className="linha wrap">
                  <button className="btn cinza peq" onClick={() => setEditando(item)}><Pencil size={15} /> Editar</button>
                  <button className="btn cinza peq" onClick={() => setSeletor({ modo: 'troca', item })}><Repeat size={15} /> Trocar</button>
                  <button className="btn cinza peq icone" aria-label="Subir" onClick={() => mover(idx, -1)} disabled={idx === 0}>
<ArrowUp size={16} /></button>
                  <button className="btn cinza peq icone" aria-label="Descer" onClick={() => mover(idx, 1)} disabled={idx === treino.itens.length - 1}>
<ArrowDown size={16} /></button>
                  <button className="btn perigo peq icone" aria-label="Excluir" onClick={() => excluir(item)}>
<Trash2 size={16} /></button>
                </div>
              </div>
            )
          })}
        </div>
        <button className="btn bloco" onClick={() => setSeletor({ modo: 'add' })}><Plus size={18} /> Adicionar exercício</button>
        {etapaId === 'adaptacao' && <p className="muted pequeno">Nas semanas 1 e 2 o app mostra no máximo 2 séries por exercício durante o treino; a ficha guarda o número completo.</p>}
      </div>
      {seletor && <Seletor titulo={seletor.modo === 'add' ? 'Adicionar exercício' : 'Substituir por'} onEscolher={escolher} onFechar={() => setSeletor(null)} excluir={seletor.item ? [seletor.item.exercicio_id] : []} />}
      {editando && <EditarItem item={editando} onFechar={() => setEditando(null)} />}
    </>
  )
}
