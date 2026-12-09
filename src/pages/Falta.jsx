import { useState } from 'react'
import { supabase } from '../supabase'
import { chk, useDados } from '../lib/dados'
import { fmtData, gerarAgenda, proporRemarcacao, somaDias, DIAS, diaSemana } from '../lib/logica'
import { Modal, useToast } from '../ui'

// Registrar falta de um treino e (opcionalmente) remarcar respeitando 48 h por grupo muscular
export function useFalta() {
  const d = useDados()
  const toast = useToast()
  const [modal, setModal] = useState(null)

  const registrar = async (item) => {
    let s = item.sessao
    if (s) s = chk(await supabase.from('sessoes').update({ status: 'falta' }).eq('id', s.id).select().single())
    else s = chk(await supabase.from('sessoes').insert({ treino_id: item.treino.id, data: item.data, status: 'falta' }).select().single())
    // agenda com a falta já aplicada
    const sessoes = [...d.sessoes.filter((x) => x.id !== s.id), s]
    const agenda = gerarAgenda({ treinos: d.treinos, sessoes, de: somaDias(item.data, -3), ate: somaDias(item.data, 9), inicio: d.programa.inicio, fim: d.fim, hoje: d.hoje })
    const proposta = item.remarcadaDe ? null : proporRemarcacao({ treinoFaltado: item.treino, dataFalta: item.data, agenda, hoje: d.hoje, limite: d.fim })
    setModal({ item, proposta })
    await d.recarregar()
  }

  const remarcar = async () => {
    const { item, proposta } = modal
    chk(await supabase.from('sessoes').insert({ treino_id: item.treino.id, data: proposta, status: 'planejada', remarcada_de: item.data }))
    setModal(null)
    toast(`Treino ${item.treino.letra} remarcado para ${DIAS[diaSemana(proposta)].toLowerCase()}`)
    await d.recarregar()
  }

  const elemento = modal && (
    <Modal titulo="Falta registrada" onFechar={() => setModal(null)}>
      <p>
        Tudo bem, faz parte! O treino {modal.item.treino.letra} de {fmtData(modal.item.data)} ficou como falta.
      </p>
      {modal.proposta ? (
        <>
          <div className="card salvia">
            <b>Sugestão: fazer o treino {modal.item.treino.letra} na {DIAS[diaSemana(modal.proposta)].toLowerCase()} ({fmtData(modal.proposta)})</b>
            <p className="muted pequeno">Escolhi um dia livre com pelo menos 48 h de distância dos treinos que usam os mesmos músculos.</p>
          </div>
          <button className="btn bloco" onClick={remarcar}>Remarcar</button>
          <button className="btn cinza bloco" onClick={() => setModal(null)}>Não remarcar, sigo a semana normal</button>
        </>
      ) : (
        <>
          <div className="card salvia">
            <p>
              Não há um dia livre nesta semana que respeite 48 h de recuperação para esses músculos. Siga a semana normalmente — não precisa compensar o volume no próximo treino.
            </p>
          </div>
          <button className="btn bloco" onClick={() => setModal(null)}>Entendi</button>
        </>
      )}
    </Modal>
  )
  return { registrar, elemento }
}
