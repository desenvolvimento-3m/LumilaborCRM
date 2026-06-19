import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bot, Plus, Pencil, Trash2, Power, ChevronRight } from 'lucide-react'
import { PageHeader } from '../../components/PageHeader'
import { LoadingState, ErrorState, EmptyState } from '../../components/States'
import { useAsync } from '../../hooks/useAsync'
import ConfirmDialog from '../../components/ConfirmDialog'
import { useToast } from '../../components/Toast'
import { listAgents, deleteAgent, setAgentActive } from '../../lib/aiAgents'
import AIAgentForm from './AIAgentForm'

export default function AIAgents() {
  const toast = useToast()
  const navigate = useNavigate()
  const agents = useAsync(() => listAgents(), [])

  const [formOpen, setFormOpen] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)

  function refresh() { agents.refetch() }
  function openCreate() { setEditTarget(null); setFormOpen(true) }
  function openEdit(a, e) { e.stopPropagation(); setEditTarget(a); setFormOpen(true) }

  async function handleDelete() {
    try {
      await deleteAgent(deleteTarget.id)
      toast.success('Agente excluído.')
      refresh()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setDeleteTarget(null)
    }
  }

  async function handleToggleActive(a, e) {
    e.stopPropagation()
    try {
      await setAgentActive(a.id, !a.active)
      toast.success(a.active ? 'Agente desativado.' : 'Agente ativado.')
      refresh()
    } catch (err) {
      toast.error(err.message)
    }
  }

  const data = agents.data || []

  return (
    <>
      <PageHeader
        title="Agentes IA"
        subtitle="Gerencie agentes de atendimento por WhatsApp com IA"
        action={
          <button className="btn-primary" onClick={openCreate}>
            <Plus className="w-4 h-4" /> Novo agente
          </button>
        }
      />

      {agents.loading ? (
        <LoadingState />
      ) : agents.error ? (
        <ErrorState error={agents.error} onRetry={refresh} />
      ) : data.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Bot}
            title="Nenhum agente criado"
            message="Crie seu primeiro agente IA para automatizar o atendimento no WhatsApp."
            action={<button className="btn-primary" onClick={openCreate}><Plus className="w-4 h-4" /> Novo agente</button>}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {data.map(agent => (
            <div
              key={agent.id}
              className="card hover:bg-surface-hover cursor-pointer transition group"
              onClick={() => navigate(`/ai-agents/${agent.id}`)}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${agent.active ? 'bg-accent-soft' : 'bg-surface-raised'}`}>
                    <Bot className={`w-5 h-5 ${agent.active ? 'text-accent' : 'text-ink-ghost'}`} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{agent.name}</p>
                    {agent.client_name && (
                      <p className="text-xs text-ink-faint truncate">{agent.client_name}</p>
                    )}
                  </div>
                </div>
                <span className={`chip shrink-0 text-[11px] ${agent.active ? 'text-accent bg-accent-soft' : 'text-ink-ghost bg-surface-raised'}`}>
                  {agent.active ? 'Ativo' : 'Inativo'}
                </span>
              </div>

              {agent.description && (
                <p className="text-xs text-ink-muted mt-3 line-clamp-2">{agent.description}</p>
              )}

              <div className="mt-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {agent.evolution_instances ? (
                    <span className="text-[11px] text-ink-ghost bg-surface-raised px-2 py-0.5 rounded">
                      {agent.evolution_instances.name || agent.evolution_instances.instance}
                    </span>
                  ) : (
                    <span className="text-[11px] text-ink-ghost">Sem instância</span>
                  )}
                  <span className="text-[11px] text-ink-ghost">{agent.model}</span>
                </div>

                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                  <button
                    className="btn-ghost !px-1.5 !py-1"
                    title={agent.active ? 'Desativar' : 'Ativar'}
                    onClick={e => handleToggleActive(agent, e)}
                  >
                    <Power className="w-3.5 h-3.5" />
                  </button>
                  <button
                    className="btn-ghost !px-1.5 !py-1"
                    title="Editar"
                    onClick={e => openEdit(agent, e)}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    className="btn-ghost !px-1.5 !py-1 hover:text-status-failed"
                    title="Excluir"
                    onClick={e => { e.stopPropagation(); setDeleteTarget(agent) }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <ChevronRight className="w-4 h-4 text-ink-ghost" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <AIAgentForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        agent={editTarget}
        agents={data}
        onSaved={refresh}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Excluir agente"
        message={`Tem certeza que deseja excluir "${deleteTarget?.name}"? Esta ação não pode ser desfeita.`}
        confirmLabel="Excluir"
        danger
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </>
  )
}
