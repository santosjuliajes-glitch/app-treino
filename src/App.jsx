import { useEffect, useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import { supabase } from './supabase'
import { DadosProvider, useDados } from './lib/dados'
import { Nav, TimerProvider, ToastProvider } from './ui'
import Login from './pages/Login'
import Hoje from './pages/Hoje'
import Sessao from './pages/Sessao'
import Exercicio from './pages/Exercicio'
import Treinos from './pages/Treinos'
import Ficha from './pages/Ficha'
import Evolucao from './pages/Evolucao'
import Habitos from './pages/Habitos'
import Resultados from './pages/Resultados'
import Perfil from './pages/Perfil'
import Iniciar from './pages/Iniciar'
import Previa from './pages/Previa'
import Questionario from './pages/Questionario'

function Conteudo() {
  const d = useDados()
  const [iniciar, setIniciar] = useState(false)
  if (d.carregando) return <div className="vazio" style={{ paddingTop: 80 }}>Carregando seu programa…</div>
  if (d.semPrograma) return <Questionario />
  if (d.erro && !d.programa)
    return (
      <div className="conteudo" style={{ paddingTop: 60 }}>
        <div className="card alerta">
          <b>Não consegui carregar seus dados.</b>
          <p className="muted">{d.erro}</p>
          <button className="btn" onClick={d.recarregar}>Tentar de novo</button>
        </div>
      </div>
    )
  return (
    <>
      <Routes>
        <Route path="/" element={<Hoje onIniciar={() => setIniciar(true)} />} />
        <Route path="/treino/:treinoId" element={<Previa />} />
        <Route path="/sessao/:id" element={<Sessao />} />
        <Route path="/exercicio/:exId" element={<Exercicio />} />
        <Route path="/treinos" element={<Treinos />} />
        <Route path="/ficha/:id" element={<Ficha />} />
        <Route path="/evolucao" element={<Evolucao />} />
        <Route path="/habitos" element={<Habitos />} />
        <Route path="/resultados" element={<Resultados />} />
        <Route path="/perfil" element={<Perfil />} />
        <Route path="*" element={<Hoje />} />
      </Routes>
      <Nav onMais={() => setIniciar(true)} />
      {iniciar && <Iniciar onFechar={() => setIniciar(false)} />}
    </>
  )
}

export default function App() {
  const [sessao, setSessao] = useState(undefined)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSessao(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSessao((atual) => (atual?.user?.id === s?.user?.id && atual ? atual : s)))
    return () => data.subscription.unsubscribe()
  }, [])
  if (sessao === undefined) return <div className="vazio" style={{ paddingTop: 80 }}>Carregando…</div>
  return (
    <ToastProvider>
      <div className="app">
        {!sessao ? (
          <Login />
        ) : (
          <DadosProvider user={sessao.user}>
            <TimerProvider>
              <Conteudo />
            </TimerProvider>
          </DadosProvider>
        )}
      </div>
    </ToastProvider>
  )
}
