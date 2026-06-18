import { useState, useEffect } from 'react'
import { User, Building2, Mail, ShieldCheck } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { useAuth } from '../contexts/AuthContext'
import { updateProfile } from '../lib/auth'
import { useToast } from '../components/Toast'

export default function Profile() {
  const { user, account, setAccount } = useAuth()
  const toast = useToast()
  const [form, setForm] = useState({ name: '', company: '' })
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (account) {
      setForm({ name: account.name || '', company: account.company || '' })
    }
  }, [account])

  function set(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.name.trim()) return
    setLoading(true)
    try {
      const updated = await updateProfile(user.id, form)
      setAccount(updated)
      toast.success('Perfil atualizado com sucesso.')
    } catch (err) {
      toast.error(err.message || 'Erro ao salvar perfil.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <PageHeader title="Perfil" subtitle="Gerencie seus dados de conta" />

      <div className="max-w-md space-y-5 animate-fade-in">
        {/* Info card */}
        <div className="card p-4 flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-accent-soft flex items-center justify-center text-accent text-lg font-semibold shrink-0">
            {account?.name?.charAt(0)?.toUpperCase() || 'U'}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink truncate">{account?.name}</p>
            <p className="text-xs text-ink-faint truncate">{user?.email}</p>
            {account?.role === 'admin' && (
              <span className="chip bg-accent-soft text-accent mt-1">
                <ShieldCheck className="w-3 h-3" /> admin
              </span>
            )}
          </div>
        </div>

        {/* Edit form */}
        <form onSubmit={handleSubmit} className="card p-5 space-y-4">
          <h2 className="text-sm font-semibold text-ink mb-1">Editar perfil</h2>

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
                className="w-full pl-9"
              />
            </div>
          </div>

          <div>
            <label className="label">
              Empresa <span className="text-ink-ghost font-normal">(opcional)</span>
            </label>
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
            <label className="label">E-mail</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-ghost pointer-events-none" />
              <input
                type="email"
                value={user?.email || ''}
                disabled
                className="w-full pl-9 opacity-50 cursor-not-allowed"
              />
            </div>
            <p className="text-[11px] text-ink-ghost mt-1">O e-mail não pode ser alterado por aqui.</p>
          </div>

          <div className="flex justify-end pt-1">
            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? (
                <span className="w-4 h-4 border-2 border-[#0a0a0b] border-t-transparent rounded-full animate-spin" />
              ) : (
                'Salvar alterações'
              )}
            </button>
          </div>
        </form>
      </div>
    </>
  )
}
