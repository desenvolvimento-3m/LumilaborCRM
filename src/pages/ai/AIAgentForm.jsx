import { useEffect, useState } from 'react'
import { Copy, Check, Link } from 'lucide-react'
import Modal from '../../components/Modal'
import { useToast } from '../../components/Toast'
import { getInstances } from '../../lib/evolutionApi'
import { createAgent, updateAgent, getWebhookUrl } from '../../lib/aiAgents'

const MODELS = [
  { value: 'gpt-4.1', label: 'GPT-4.1' },
  { value: 'gpt-4o', label: 'GPT-4o' },
  { value: 'gpt-4o-mini', label: 'GPT-4o Mini' },
]

const SYSTEM_PROMPT_PLACEHOLDER = `Você é um assistente de atendimento da empresa [NOME DA EMPRESA].

Seu papel é:
- Responder dúvidas sobre produtos e serviços
- Qualificar leads e coletar informações de contato
- Agendar reuniões quando solicitado
- Encaminhar para um humano quando necessário

Tom de voz: profissional e amigável.
Idioma: Português brasileiro.`

export default function AIAgentForm({ open, onClose, agent, agents = [], onSaved }) {
  const toast = useToast()
  const editing = Boolean(agent)

  const [form, setForm] = useState({
    name: '',
    client_name: '',
    description: '',
    system_prompt: '',
    evolution_instance_id: '',
    n8n_base_url: '',
    model: 'gpt-4.1',
    active: true,
  })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [instances, setInstances] = useState([])
  const [savedAgent, setSavedAgent] = useState(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) { setSavedAgent(null); return }
    setErrors({})
    setSavedAgent(null)
    if (agent) {
      setForm({
        name: agent.name || '',
        client_name: agent.client_name || '',
        description: agent.description || '',
        system_prompt: agent.system_prompt || '',
        evolution_instance_id: agent.evolution_instance_id || '',
        n8n_base_url: agent.n8n_base_url || '',
        model: agent.model || 'gpt-4.1',
        active: agent.active ?? true,
      })
    } else {
      setForm({ name: '', client_name: '', description: '', system_prompt: '', evolution_instance_id: '', n8n_base_url: '', model: 'gpt-4.1', active: true })
    }
    getInstances().then(setInstances).catch(() => {})
  }, [open, agent])

  function set(field, value) {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  // Agente (se houver) que já usa a instância selecionada, excluindo o atual em edição
  const instanceConflict = form.evolution_instance_id
    ? agents.find(a => a.evolution_instance_id === form.evolution_instance_id && a.id !== agent?.id)
    : null

  function validate() {
    const e = {}
    if (!form.name.trim()) e.name = 'Nome é obrigatório.'
    if (instanceConflict) {
      e.evolution_instance_id = `Esta instância já está em uso pelo agente "${instanceConflict.name}". Cada instância pode ter apenas um agente.`
    }
    return e
  }

  async function handleSave() {
    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length) return

    setBusy(true)
    try {
      let result
      if (editing) {
        result = await updateAgent(agent.id, form)
        toast.success('Agente atualizado.')
      } else {
        result = await createAgent(form)
        toast.success('Agente criado.')
      }
      setSavedAgent(result)
      onSaved?.()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function copyWebhook() {
    const url = getWebhookUrl(savedAgent || agent)
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Não foi possível copiar.')
    }
  }

  const webhookUrl = getWebhookUrl(savedAgent || (editing ? agent : null))

  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      size="lg"
      title={editing ? 'Editar agente IA' : 'Novo agente IA'}
      subtitle={editing ? 'Atualize as configurações do agente' : 'Configure um novo agente de atendimento'}
      footer={
        <>
          <button className="btn-secondary" onClick={onClose} disabled={busy}>Fechar</button>
          <button className="btn-primary" onClick={handleSave} disabled={busy}>
            {busy ? 'Salvando…' : editing ? 'Salvar' : 'Criar agente'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Webhook URL after save */}
        {webhookUrl && (
          <div className="bg-accent-soft border border-accent/20 rounded-lg p-3">
            <div className="flex items-center gap-2 mb-1">
              <Link className="w-3.5 h-3.5 text-accent" />
              <span className="text-xs font-medium text-accent">URL do Webhook n8n</span>
            </div>
            <div className="flex items-center gap-2">
              <code className="text-[11px] text-ink-muted break-all flex-1 bg-surface rounded px-2 py-1.5 border border-line font-mono">
                {webhookUrl}
              </code>
              <button
                className="btn-ghost !px-2 !py-1.5 shrink-0"
                onClick={copyWebhook}
                title="Copiar URL"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
            <p className="text-[11px] text-ink-ghost mt-1.5">
              Cole essa URL no painel da Evolution API como webhook da instância.
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="label">Nome do agente *</label>
            <input
              className={`w-full ${errors.name ? 'border-status-failed' : ''}`}
              placeholder="Ex: Atendimento Vendas"
              value={form.name}
              onChange={e => set('name', e.target.value)}
              autoFocus
            />
            {errors.name && <p className="text-xs text-status-failed mt-1">{errors.name}</p>}
          </div>
          <div>
            <label className="label">Nome do cliente (opcional)</label>
            <input
              className="w-full"
              placeholder="Ex: Empresa ABC"
              value={form.client_name}
              onChange={e => set('client_name', e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="label">Descrição (opcional)</label>
          <input
            className="w-full"
            placeholder="Breve descrição do propósito do agente"
            value={form.description}
            onChange={e => set('description', e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="label">Instância Evolution</label>
            <select
              className={`w-full ${errors.evolution_instance_id ? 'border-status-failed' : ''}`}
              value={form.evolution_instance_id}
              onChange={e => {
                set('evolution_instance_id', e.target.value)
                if (errors.evolution_instance_id) setErrors(prev => ({ ...prev, evolution_instance_id: undefined }))
              }}
            >
              <option value="">— Nenhuma —</option>
              {instances.map(inst => {
                const usedBy = agents.find(a => a.evolution_instance_id === inst.id && a.id !== agent?.id)
                return (
                  <option key={inst.id} value={inst.id} disabled={Boolean(usedBy)}>
                    {inst.name || inst.instance}{usedBy ? ` — em uso por "${usedBy.name}"` : ''}
                  </option>
                )
              })}
            </select>
            {errors.evolution_instance_id && (
              <p className="text-xs text-status-failed mt-1">{errors.evolution_instance_id}</p>
            )}
          </div>
          <div>
            <label className="label">Modelo IA</label>
            <select
              className="w-full"
              value={form.model}
              onChange={e => set('model', e.target.value)}
            >
              {MODELS.map(m => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="label">URL base do n8n</label>
          <input
            className="w-full font-mono text-sm"
            placeholder="https://n8n.seudominio.com"
            value={form.n8n_base_url}
            onChange={e => set('n8n_base_url', e.target.value)}
          />
          <p className="text-[11px] text-ink-ghost mt-1">
            A URL do webhook será gerada automaticamente ao salvar.
          </p>
        </div>

        <div>
          <label className="label">System Prompt</label>
          <textarea
            className="w-full font-mono text-sm resize-y"
            rows={10}
            placeholder={SYSTEM_PROMPT_PLACEHOLDER}
            value={form.system_prompt}
            onChange={e => set('system_prompt', e.target.value)}
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={form.active}
            onClick={() => set('active', !form.active)}
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition ${form.active ? 'bg-accent' : 'bg-surface-raised border border-line'}`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition ${form.active ? 'translate-x-4' : 'translate-x-0.5'}`}
            />
          </button>
          <span className="text-sm text-ink-muted">Agente ativo</span>
        </div>
      </div>
    </Modal>
  )
}
