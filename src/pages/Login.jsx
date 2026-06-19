import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MessageCircle, Mail, Lock, Eye, EyeOff } from 'lucide-react'
import { signIn } from '../lib/auth'

export default function Login() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await signIn(email, password)
      // Se havia um convite pendente, redireciona de volta para aceitar
      const pendingToken = sessionStorage.getItem('invite_token')
      if (pendingToken) {
        sessionStorage.removeItem('invite_token')
        navigate(`/invite?token=${pendingToken}`)
      } else {
        navigate('/')
      }
    } catch (err) {
      setError(err.message || 'Erro ao fazer login')
    } finally {
      setLoading(false)
    }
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
          <p className="text-sm text-ink-faint mt-1">Entre na sua conta</p>
        </div>

        <form onSubmit={handleSubmit} className="card p-6 space-y-4">
          {error && (
            <div className="bg-status-failed/10 border border-status-failed/30 text-status-failed text-sm rounded-lg px-3 py-2.5">
              {error}
            </div>
          )}

          <div>
            <label className="label">E-mail</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-ghost pointer-events-none" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                required
                autoFocus
                className="w-full pl-9"
              />
            </div>
          </div>

          <div>
            <label className="label">Senha</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-ghost pointer-events-none" />
              <input
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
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

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full justify-center mt-2"
          >
            {loading ? (
              <span className="w-4 h-4 border-2 border-[#0a0a0b] border-t-transparent rounded-full animate-spin" />
            ) : (
              'Entrar'
            )}
          </button>
        </form>

        <p className="text-center text-sm text-ink-faint mt-5">
          Não tem conta?{' '}
          <Link to="/signup" className="text-accent hover:underline font-medium">
            Criar conta
          </Link>
        </p>
      </div>
    </div>
  )
}
