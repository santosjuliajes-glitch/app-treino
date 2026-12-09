import { useState } from 'react'
import { supabase } from '../supabase'

export default function Login() {
  const [modo, setModo] = useState('entrar')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [msg, setMsg] = useState(null)
  const [enviando, setEnviando] = useState(false)

  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    setMsg(null)
    try {
      if (modo === 'entrar') {
        const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
        if (error) throw error
      } else if (modo === 'criar') {
        const { data, error } = await supabase.auth.signUp({ email, password: senha, options: { emailRedirectTo: window.location.origin } })
        if (error) throw error
        if (!data.session) setMsg({ ok: true, t: 'Conta criada! Abra o e-mail de confirmação e clique no link. Depois volte aqui e entre com seu e-mail e senha.' })
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + '/perfil' })
        if (error) throw error
        setMsg({ ok: true, t: 'Enviamos um link para redefinir a senha.' })
      }
    } catch (err) {
      const t = err.message.includes('Invalid login') ? 'E-mail ou senha incorretos.' : err.message.includes('not confirmed') ? 'Confirme seu e-mail pelo link que enviamos antes de entrar.' : err.message
      setMsg({ ok: false, t })
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="conteudo" style={{ paddingTop: 48 }}>
      <div style={{ textAlign: 'center', display: 'grid', gap: 8, justifyItems: 'center' }}>
        <img src="/icone.svg" width="64" height="64" alt="" style={{ borderRadius: 18 }} />
        <h1>Meu Treino 90</h1>
        <p className="muted">Seu programa de 90 dias de hipertrofia e recomposição corporal</p>
      </div>
      <form className="card" onSubmit={enviar}>
        <div className="campo">
          <label htmlFor="email">E-mail</label>
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        {modo !== 'recuperar' && (
          <div className="campo">
            <label htmlFor="senha">Senha</label>
            <input id="senha" type="password" minLength={6} autoComplete={modo === 'criar' ? 'new-password' : 'current-password'} required value={senha} onChange={(e) => setSenha(e.target.value)} />
          </div>
        )}
        {msg && <p style={{ color: msg.ok ? 'var(--ok)' : 'var(--erro)' }}>{msg.t}</p>}
        <button className="btn bloco" disabled={enviando}>
          {enviando ? 'Aguarde…' : modo === 'entrar' ? 'Entrar' : modo === 'criar' ? 'Criar minha conta' : 'Enviar link'}
        </button>
        <div className="linha entre wrap">
          {modo !== 'entrar' && (
            <button type="button" className="btn cinza peq" onClick={() => { setModo('entrar'); setMsg(null) }}>
              Voltar para entrar
            </button>
          )}
          {modo === 'entrar' && (
            <button type="button" className="btn cinza peq" onClick={() => { setModo('recuperar'); setMsg(null) }}>
              Esqueci a senha
            </button>
          )}
        </div>
      </form>
    </div>
  )
}
