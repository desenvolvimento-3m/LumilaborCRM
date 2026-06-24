import { useEffect, useState } from 'react'
import { useSearchParams, useNavigate, Link } from 'react-router-dom'
import {
  MessageCircle, CheckCircle2, AlertTriangle, Loader,
  Users, Layers, Eye, Pencil,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { loadInviteByToken, acceptInvite } from '../lib/sharing'

const PERMISSION_INFO = {
  viewer: { label: 'Visualizador', Icon: Eye,    desc: 'Poderá visualizar os dados, mas não editar.' },
  editor: { label: 'Editor',       Icon: Pencil, desc: 'Poderá criar, editar e mover itens.' },
}

const RESOURCE_INFO = {
  funnel:  { label: 'um funil de vendas', Icon: Layers },
  people:  { label: 'os Contatos do CRM', Icon: Users  },
}

export default function InvitePage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const { user, loading: authLoading } = useAuth()
  const navigate = useNavigate()

  const [invite, setInvite]     = useState(null)
  const [loading, setLoading]   = useState(true)
  const [accepting, setAccepting] = useState(false)
  const [accepted, setAccepted] = useState(false)
  const [error, setError]       = useState(null)

  // Carrega os detalhes do convite
  useEffect(() => {
    if (!token) {
      setError('Link de convite inválido.')
      setLoading(false)
      return
    }
    loadInviteByToken(token).then(data => {
      if (!data) {
        setError('Convite não encontrado.')
      } else if (data.invalid) {
        setError(
          data.reason === 'expirado'
            ? 'Este link de convite expirou. Peça um novo link ao proprietário.'
            : 'Este convite já foi utilizado ou foi cancelado.'
        )
      } else {
        setInvite(data)
      }
    }).catch(() => setError('Erro ao carregar o convite.')).finally(() => setLoading(false))
  }, [token])

  // Clear invite token from sessionStorage after use or on unmount
  useEffect(() => {
    return () => sessionStorage.removeItem('invite_token')
  }, [])

  // Aceita o convite
  async function handleAccept() {
    setAccepting(true)
    try {
      const result = await acceptInvite(token)
      if (result?.ok === false) throw new Error(result.error || 'Erro ao aceitar convite.')
      sessionStorage.removeItem('invite_token')
      setAccepted(true)
      // Redireciona após 2 s
      setTimeout(() => {
        if (invite?.resource === 'funnel' && invite?.funnel_id) {
          navigate(`/crm/funnels/${invite.funnel_id}`)
        } else {
          navigate('/crm/people')
        }
      }, 2000)
    } catch (err) {
      setError(err.message)
    } finally {
      setAccepting(false)
    }
  }

  // Salva o token e redireciona para login
  function goToLogin() {
    sessionStorage.setItem('invite_token', token)
    navigate('/login')
  }

  function goToSignup() {
    sessionStorage.setItem('invite_token', token)
    navigate('/signup')
  }

  const permInfo = PERMISSION_INFO[invite?.permission] || PERMISSION_INFO.viewer
  const resInfo  = RESOURCE_INFO[invite?.resource]    || RESOURCE_INFO.people

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md animate-fade-in">

        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-accent flex items-center justify-center shadow-glow mb-4">
            <MessageCircle className="w-8 h-8 text-[#0a0a0b]" strokeWidth={2.5} />
          </div>
          <h1 className="text-xl font-semibold text-ink">WhatsOp</h1>
          <p className="text-sm text-ink-faint mt-1">Convite de acesso</p>
        </div>

        <div className="card p-6 space-y-5">

          {/* Loading */}
          {(loading || authLoading) && (
            <div className="flex flex-col items-center py-6 gap-3 text-ink-ghost">
              <Loader className="w-6 h-6 animate-spin" />
              <p className="text-sm">Carregando convite…</p>
            </div>
          )}

          {/* Error state */}
          {!loading && !authLoading && error && (
            <div className="flex flex-col items-center py-6 gap-3 text-center">
              <div className="w-12 h-12 rounded-full bg-status-failed/10 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 text-status-failed" />
              </div>
              <p className="text-sm font-medium text-ink">{error}</p>
              <Link to="/" className="btn-secondary text-sm">
                Ir para o início
              </Link>
            </div>
          )}

          {/* Accepted state */}
          {accepted && (
            <div className="flex flex-col items-center py-6 gap-3 text-center">
              <div className="w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6 text-accent" />
              </div>
              <p className="text-sm font-medium text-ink">Acesso aceito com sucesso!</p>
              <p className="text-xs text-ink-ghost">Redirecionando…</p>
            </div>
          )}

          {/* Invite details */}
          {!loading && !authLoading && !error && !accepted && invite && (
            <>
              {/* Resource info */}
              <div className="flex items-center gap-4 p-4 bg-surface-raised border border-line rounded-xl">
                <div className="w-11 h-11 rounded-xl bg-accent-soft flex items-center justify-center shrink-0">
                  <resInfo.Icon className="w-5 h-5 text-accent" />
                </div>
                <div>
                  <p className="text-xs text-ink-ghost uppercase tracking-wider mb-0.5">Você recebeu acesso a</p>
                  <p className="text-sm font-semibold text-ink">{resInfo.label}</p>
                </div>
              </div>

              {/* Permission */}
              <div className="flex items-center gap-3 px-4 py-3 bg-surface-raised border border-line rounded-lg">
                <permInfo.Icon className="w-4 h-4 text-ink-ghost shrink-0" />
                <div>
                  <p className="text-sm font-medium text-ink">{permInfo.label}</p>
                  <p className="text-xs text-ink-ghost">{permInfo.desc}</p>
                </div>
              </div>

              {/* Email match hint */}
              {invite.invited_email && (
                <p className="text-xs text-ink-ghost text-center">
                  Este convite foi enviado para{' '}
                  <span className="font-medium text-ink-faint">{invite.invited_email}</span>
                </p>
              )}

              {/* Actions */}
              {!user ? (
                /* Not logged in */
                <div className="space-y-3 pt-2">
                  <p className="text-sm text-ink-muted text-center">
                    Faça login ou crie uma conta para aceitar o convite.
                  </p>
                  <button className="btn-primary w-full justify-center" onClick={goToLogin}>
                    Fazer login
                  </button>
                  <button className="btn-secondary w-full justify-center" onClick={goToSignup}>
                    Criar conta
                  </button>
                </div>
              ) : (
                /* Logged in */
                <div className="space-y-3 pt-2">
                  <p className="text-xs text-ink-ghost text-center">
                    Logado como <span className="font-medium text-ink-faint">{user.email}</span>
                  </p>
                  <button
                    className="btn-primary w-full justify-center"
                    onClick={handleAccept}
                    disabled={accepting}
                  >
                    {accepting
                      ? <><Loader className="w-4 h-4 animate-spin" /> Aceitando…</>
                      : 'Aceitar convite'}
                  </button>
                  <button className="btn-ghost w-full justify-center text-sm" onClick={() => navigate('/')}>
                    Recusar
                  </button>
                </div>
              )}
            </>
          )}

        </div>
      </div>
    </div>
  )
}
