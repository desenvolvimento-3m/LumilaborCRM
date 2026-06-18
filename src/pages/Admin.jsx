import { useState } from 'react'
import { ShieldCheck, Users, ToggleLeft, ToggleRight, Search } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { LoadingState, ErrorState, EmptyState } from '../components/States'
import { useAsync } from '../hooks/useAsync'
import { listAccounts, setAccountActive } from '../lib/auth'
import { useToast } from '../components/Toast'

function fmtDate(ts) {
  if (!ts) return '—'
  return new Date(ts).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' })
}

export default function Admin() {
  const toast = useToast()
  const accounts = useAsync(() => listAccounts(), [])
  const [search, setSearch] = useState('')
  const [toggling, setToggling] = useState(null)

  async function handleToggleActive(acc) {
    setToggling(acc.id)
    try {
      await setAccountActive(acc.id, !acc.active)
      toast.success(`${acc.name} ${acc.active ? 'desativado' : 'ativado'} com sucesso.`)
      accounts.refetch()
    } catch (err) {
      toast.error(err.message || 'Erro ao atualizar conta.')
    } finally {
      setToggling(null)
    }
  }

  const filtered = (accounts.data || []).filter((a) => {
    const q = search.toLowerCase()
    return (
      !q ||
      a.name?.toLowerCase().includes(q) ||
      a.email?.toLowerCase().includes(q) ||
      a.company?.toLowerCase().includes(q)
    )
  })

  return (
    <>
      <PageHeader
        title="Administração"
        subtitle="Gerencie todas as contas do sistema"
        action={
          <div className="chip bg-accent-soft text-accent">
            <ShieldCheck className="w-3.5 h-3.5" />
            Área restrita
          </div>
        }
      />

      {accounts.loading ? (
        <LoadingState />
      ) : accounts.error ? (
        <ErrorState error={accounts.error} onRetry={accounts.refetch} />
      ) : (
        <div className="space-y-4 animate-fade-in">
          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="card p-4">
              <p className="text-2xl font-semibold text-ink tabular-nums">{accounts.data?.length ?? 0}</p>
              <p className="text-xs text-ink-faint mt-0.5">Total de contas</p>
            </div>
            <div className="card p-4">
              <p className="text-2xl font-semibold text-accent tabular-nums">
                {accounts.data?.filter((a) => a.active).length ?? 0}
              </p>
              <p className="text-xs text-ink-faint mt-0.5">Contas ativas</p>
            </div>
            <div className="card p-4">
              <p className="text-2xl font-semibold text-ink tabular-nums">
                {accounts.data?.filter((a) => a.role === 'admin').length ?? 0}
              </p>
              <p className="text-xs text-ink-faint mt-0.5">Administradores</p>
            </div>
          </div>

          {/* Search */}
          <div className="relative max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-ghost pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar conta..."
              className="w-full pl-9"
            />
          </div>

          {/* Table */}
          {!filtered.length ? (
            <div className="card">
              <EmptyState icon={Users} title="Nenhuma conta" message="Nenhuma conta encontrada." />
            </div>
          ) : (
            <div className="card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line">
                      <th className="px-4 py-3 text-left text-xs font-medium text-ink-faint">Usuário</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-ink-faint hidden sm:table-cell">Empresa</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-ink-faint">Role</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-ink-faint hidden md:table-cell">Criado</th>
                      <th className="px-4 py-3 text-center text-xs font-medium text-ink-faint">Ativo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filtered.map((acc) => (
                      <tr key={acc.id} className="hover:bg-surface-hover transition">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-accent-soft flex items-center justify-center text-accent text-xs font-semibold shrink-0">
                              {acc.name?.charAt(0)?.toUpperCase() || 'U'}
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium text-ink truncate max-w-[140px]">{acc.name}</p>
                              <p className="text-xs text-ink-ghost truncate max-w-[140px]">{acc.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-ink-muted hidden sm:table-cell">
                          {acc.company || <span className="text-ink-ghost">—</span>}
                        </td>
                        <td className="px-4 py-3">
                          {acc.role === 'admin' ? (
                            <span className="chip bg-accent-soft text-accent">
                              <ShieldCheck className="w-3 h-3" /> admin
                            </span>
                          ) : (
                            <span className="chip bg-surface-hover text-ink-muted">client</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-ink-ghost text-xs hidden md:table-cell">
                          {fmtDate(acc.created_at)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button
                            onClick={() => handleToggleActive(acc)}
                            disabled={toggling === acc.id || acc.role === 'admin'}
                            title={acc.role === 'admin' ? 'Não é possível desativar admin' : acc.active ? 'Desativar' : 'Ativar'}
                            className="inline-flex items-center justify-center disabled:opacity-40 disabled:pointer-events-none transition hover:opacity-80"
                          >
                            {toggling === acc.id ? (
                              <span className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                            ) : acc.active ? (
                              <ToggleRight className="w-6 h-6 text-accent" />
                            ) : (
                              <ToggleLeft className="w-6 h-6 text-ink-ghost" />
                            )}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  )
}
