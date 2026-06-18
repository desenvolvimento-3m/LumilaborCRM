import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MessageCircle, Mail, Lock, Eye, EyeOff, User, Building2 } from 'lucide-react'
import { signUp } from '../lib/auth'

export default function Signup() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', company: '', password: '', confirm: '' })
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  function set(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (form.password !== form.confirm) {
      setError('As senhas não coincidem.')
      return
    }
    if (form.password.length < 6) {
      setError('A senha deve ter pelo menos 6 caracteres.')
      return
    }

    setLoading(true)
    try {
      const { session } = await signUp(form.email, form.password, form.name, form.company)
      if (session) {
        // E-mail confirmation disabled — directly signed in
        navigate('/')
      } else {
        // E-mail confirmation enabled
        setSuccess(true)
      }
    } catch (err) {
      setError(err.message || 'Erro ao criar conta')
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-sm animate-fade-in text-center">
          <div className="w-14 h-14 rounded-2xl bg-accent flex items-center justify-center shadow-glow mb-4 mx-auto">
            <MessageCircle className="w-8 h-8 text-[#0a0a0b]" strokeWidth={2.5} />
          </div>
          <div className="card p-6">
            <div className="w-12 h-12 rounded-full bg-accent-soft flex items-center justify-center mx-auto mb-4">
              <Mail className="w-6 h-6 text-accent" />
            </div>
            <h2 className="text-base font-semibold text-ink mb-2">Verifique seu e-mail</h2>
            <p className="text-sm text-ink-faint">
              Enviamos um link de confirmação para <span className="text-ink font-medium">{form.email}</span>.
              Clique no link para ativar sua conta.
            </p>
            <Link to="/login" className="btn-secondary w-full justify-center mt-5 text-sm">
              Ir para o login
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-sm animate-fade-in">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-accent flex items-center justify-center shadow-glow mb-4">
            <MessageCircle className="w-8 h-8 text-[#0a0a0b]" strokeWidth={2.5} />
          </div>
          <h1 className="text-xl font-semibold text-ink">WhatsOp</h1>
          <p className="text-sm text-ink-faint mt-1">Crie sua conta</p>
        </div>

        <form onSubmit={handleSubmit} className="card p-6 space-y-4">
          {error && (
            <div className="bg-status-failed/10 border border-status-failed/30 text-status-failed text-sm rounded-lg px-3 py-2.5">
              {error}
            </div>
          )}

          <div>
            <label className="label">Nome *</label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-ghost pointer-events-none" />
              <input
                type="text"
                value={form.name}
                onChange={set('name')}
                placeholder="Seu nome"
                required
                autoFocus
                className="w-full pl-9"
              />
            </div>
          </div>

          <div>
            <label className="label">E-mail *</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-ghost pointer-events-none" />
              <input
                type="email"
                value={form.email}
                onChange={set('email')}
                placeholder="seu@email.com"
                required
                className="w-full pl-9"
              />
            </div>
          </div>

          <div>
            <label className="label">Empresa <span className="text-ink-ghost font-normal">(opcional)</span></label>
            <div className="relative">
              <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-ghost pointer-events-none" />
              <input
                type="text"
                value={form.company}
                onChange={set('company')}
                placeholder="Nome da empresa"
                className="w-full pl-9"
              />
            </div>
          </div>

          <div>
            <label className="label">Senha *</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-ghost pointer-events-none" />
              <input
                type={showPass ? 'text' : 'password'}
                value={form.password}
                onChange={set('password')}
                placeholder="Mínimo 6 caracteres"
                required
                minLength={6}
                className="w-full pl-9 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPass((p) => !p)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-ghost hover:text-ink transition"
                tabIndex={-1}
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="label">Confirmar senha *</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-ghost pointer-events-none" />
              <input
                type={showPass ? 'text' : 'password'}
                value={form.confirm}
                onChange={set('confirm')}
                placeholder="Repita a senha"
                required
                className="w-full pl-9"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full justify-center mt-2"
          >
            {loading ? (
              <span className="w-4 h-4 border-2 border-[#0a0a0b] border-t-transparent rounded-full animate-spin" />
            ) : (
              'Criar conta'
            )}
          </button>
        </form>

        <p className="text-center text-sm text-ink-faint mt-5">
          Já tem conta?{' '}
          <Link to="/login" className="text-accent hover:underline font-medium">
            Entrar
          </Link>
        </p>
      </div>
    </div>
  )
}
