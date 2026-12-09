import { useState } from 'react'
import { supabase } from '../supabase'

export default function Login() {
  const conviteUrl = new URLSearchParams(window.location.search).get('convite') || ''
  const [modo, setModo] = useState(conviteUrl ? 'convite' : 'entrar')
  const [codigo, setCodigo] = useState(conviteUrl)
  const [senha2, setSenha2] = useState('')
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
      } else if (modo === 'convite') {
        if (senha !== senha2) throw new Error('As duas senhas não são iguais.')
        const { data: ok, error: e1 } = await supabase.rpc('convite_valido', { p_codigo: codigo })
        if (e1) throw e1
        if (!ok) throw new Error('Código de convite inválido ou já usado.')
        const { data, error } = await supabase.auth.signUp({ email, password: senha, options: { emailRedirectTo: window.location.origin, data: { convite: codigo.trim().toUpperCase() } } })
        if (error) throw error
        window.history.replaceState(null, '', '/')
        if (!data.session) {
          setMsg({ ok: true, t: 'Conta criada! Abra o e-mail de confirmação e toque no link (se abrir uma página com erro, pode ignorar: a conta fica confirmada). Depois volte aqui e entre com seu e-mail e senha.' })
          setModo('entrar')
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + '/perfil' })
        if (error) throw error
        setMsg({ ok: true, t: 'Enviamos um link para redefinir a senha.' })
      }
    } catch (err) {
      const m = err.message || ''
      const t = m.includes('Invalid login')
        ? 'E-mail ou senha incorretos.'
        : m.includes('not confirmed')
          ? 'Falta confirmar o e-mail: abra a mensagem que enviamos (veja também o spam) e toque no link. Depois volte aqui e entre.'
          : m.includes('only request this after') || m.includes('rate limit')
            ? 'Esse cadastro já foi enviado há instantes. Abra o e-mail de confirmação (veja também o spam), toque no link e depois entre aqui com seu e-mail e senha.'
            : m.includes('already registered')
              ? 'Esse e-mail já tem conta. Toque em "Voltar para entrar" e entre com sua senha.'
              : m.includes('Password should')
                ? 'A senha precisa ter pelo menos 6 caracteres.'
                : m
      if (modo === 'convite' && (m.includes('only request this after') || m.includes('already registered'))) setModo('entrar')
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
        {modo === 'convite' && (
          <div className="campo">
            <label htmlFor="codigo">Código de convite</label>
            <input id="codigo" required value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} autoCapitalize="characters" />
          </div>
        )}
        {modo !== 'recuperar' && (
          <div className="campo">
            <label htmlFor="senha">Senha</label>
            <input id="senha" type="password" minLength={6} autoComplete={modo === 'convite' ? 'new-password' : 'current-password'} required value={senha} onChange={(e) => setSenha(e.target.value)} />
          </div>
        )}
        {modo === 'convite' && (
          <div className="campo">
            <label htmlFor="senha2">Repita a senha</label>
            <input id="senha2" type="password" minLength={6} autoComplete="new-password" required value={senha2} onChange={(e) => setSenha2(e.target.value)} />
          </div>
        )}
        {msg && <p style={{ color: msg.ok ? 'var(--ok)' : 'var(--erro)' }}>{msg.t}</p>}
        <button className="btn bloco" disabled={enviando}>
          {enviando ? 'Aguarde…' : modo === 'entrar' ? 'Entrar' : modo === 'convite' ? 'Criar minha conta' : 'Enviar link'}
        </button>
        <div className="linha entre wrap">
          {modo !== 'entrar' && (
            <button type="button" className="btn cinza peq" onClick={() => { setModo('entrar'); setMsg(null) }}>
              Voltar para entrar
            </button>
          )}
          {modo === 'entrar' && (
            <>
              <button type="button" className="btn cinza peq" onClick={() => { setModo('convite'); setMsg(null) }}>
                Tenho um convite
              </button>
              <button type="button" className="btn cinza peq" onClick={() => { setModo('recuperar'); setMsg(null) }}>
                Esqueci a senha
              </button>
            </>
          )}
        </div>
      </form>
    </div>
  )
}
