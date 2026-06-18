import { useEffect, useState } from 'react'
import { Plus, X, ChevronUp, ChevronDown, GripVertical } from 'lucide-react'
import Modal from '../../components/Modal'
import { useToast } from '../../components/Toast'
import { createFunnel, updateFunnel } from '../../lib/crm'

const DEFAULT_COLOR = '#22c55e'
const DEFAULT_STAGE_COLOR = '#3b82f6'

const DEFAULT_STAGES = [
  { name: 'Prospecção', color: '#6b7280' },
  { name: 'Primeiro contato', color: '#3b82f6' },
  { name: 'Proposta', color: '#f59e0b' },
  { name: 'Negociação', color: '#f97316' },
  { name: 'Fechado', color: '#22c55e' },
]

const PALETTE = [
  '#22c55e', '#3b82f6', '#8b5cf6', '#ef4444',
  '#f97316', '#eab308', '#06b6d4', '#ec4899',
  '#6b7280', '#14b8a6', '#f59e0b', '#a855f7',
]

function ColorPicker({ value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1.5 mt-1">
      {PALETTE.map(c => (
        <button
          key={c}
          type="button"
          className={`w-6 h-6 rounded-full transition ring-offset-1 ring-offset-surface ${
            value === c ? 'ring-2 ring-white scale-110' : 'hover:scale-110'
          }`}
          style={{ backgroundColor: c }}
          onClick={() => onChange(c)}
        />
      ))}
    </div>
  )
}

export default function FunnelForm({ open, onClose, funnel, onSaved }) {
  const toast = useToast()
  const editing = Boolean(funnel)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [color, setColor] = useState(DEFAULT_COLOR)
  const [stages, setStages] = useState(DEFAULT_STAGES.map(s => ({ ...s })))
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setErrors({})
    if (funnel) {
      setName(funnel.name || '')
      setDescription(funnel.description || '')
      setColor(funnel.color || DEFAULT_COLOR)
    } else {
      setName('')
      setDescription('')
      setColor(DEFAULT_COLOR)
      setStages(DEFAULT_STAGES.map(s => ({ ...s })))
    }
  }, [open, funnel])

  function addStage() {
    setStages(prev => [...prev, { name: '', color: DEFAULT_STAGE_COLOR }])
  }

  function removeStage(i) {
    setStages(prev => prev.filter((_, idx) => idx !== i))
  }

  function setStageField(i, field, val) {
    setStages(prev => prev.map((s, idx) => idx === i ? { ...s, [field]: val } : s))
  }

  function moveStage(i, dir) {
    const j = i + dir
    if (j < 0 || j >= stages.length) return
    setStages(prev => {
      const arr = [...prev]
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
      return arr
    })
  }

  function validate() {
    const e = {}
    if (!name.trim()) e.name = 'Nome é obrigatório.'
    if (!editing) {
      const validStages = stages.filter(s => s.name.trim())
      if (validStages.length === 0) e.stages = 'Adicione pelo menos 1 etapa.'
    }
    return e
  }

  async function handleSave() {
    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length) return

    setBusy(true)
    try {
      if (editing) {
        await updateFunnel(funnel.id, { name, description, color })
        toast.success('Funil atualizado.')
      } else {
        const validStages = stages.filter(s => s.name.trim())
        await createFunnel({ name, description, color }, validStages)
        toast.success('Funil criado.')
      }
      onSaved?.()
      onClose?.()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      size="lg"
      title={editing ? 'Editar funil' : 'Novo funil'}
      subtitle={editing ? 'Altere nome, descrição e cor do funil' : 'Configure as etapas do seu funil de vendas'}
      footer={
        <>
          <button className="btn-secondary" onClick={onClose} disabled={busy}>Cancelar</button>
          <button className="btn-primary" onClick={handleSave} disabled={busy}>
            {busy ? 'Salvando…' : editing ? 'Salvar' : 'Criar funil'}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        {/* Funnel info */}
        <div className="space-y-3">
          <div>
            <label className="label">Nome do funil *</label>
            <input
              className={`w-full ${errors.name ? 'border-status-failed' : ''}`}
              placeholder="Ex: Vendas B2B"
              value={name}
              onChange={e => setName(e.target.value)}
              autoFocus
            />
            {errors.name && <p className="text-xs text-status-failed mt-1">{errors.name}</p>}
          </div>
          <div>
            <label className="label">Descrição (opcional)</label>
            <input
              className="w-full"
              placeholder="Breve descrição do funil"
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Cor do funil</label>
            <div className="flex items-center gap-3">
              <span
                className="w-8 h-8 rounded-lg shrink-0 border border-line"
                style={{ backgroundColor: color }}
              />
              <ColorPicker value={color} onChange={setColor} />
            </div>
          </div>
        </div>

        {/* Stages — only for creation */}
        {!editing && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="label !mb-0">Etapas do funil</label>
              <button type="button" className="btn-ghost !px-2.5 !py-1 text-xs" onClick={addStage}>
                <Plus className="w-3.5 h-3.5" /> Adicionar etapa
              </button>
            </div>
            {errors.stages && <p className="text-xs text-status-failed mb-2">{errors.stages}</p>}

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {stages.map((stage, i) => (
                <div key={i} className="flex items-center gap-2 bg-surface-raised border border-line rounded-lg px-3 py-2">
                  <GripVertical className="w-4 h-4 text-ink-ghost shrink-0" />
                  <input
                    className="flex-1 text-sm !py-1 !px-2"
                    placeholder={`Etapa ${i + 1}`}
                    value={stage.name}
                    onChange={e => setStageField(i, 'name', e.target.value)}
                  />
                  <div className="flex gap-1 shrink-0">
                    {PALETTE.slice(0, 6).map(c => (
                      <button
                        key={c}
                        type="button"
                        className={`w-4 h-4 rounded-full transition ${
                          stage.color === c ? 'ring-2 ring-white ring-offset-1 ring-offset-surface-raised scale-110' : ''
                        }`}
                        style={{ backgroundColor: c }}
                        onClick={() => setStageField(i, 'color', c)}
                      />
                    ))}
                  </div>
                  <div className="flex gap-0.5 shrink-0">
                    <button
                      type="button"
                      className="btn-ghost !px-1.5 !py-1"
                      onClick={() => moveStage(i, -1)}
                      disabled={i === 0}
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      className="btn-ghost !px-1.5 !py-1"
                      onClick={() => moveStage(i, 1)}
                      disabled={i === stages.length - 1}
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      className="btn-ghost !px-1.5 !py-1 text-ink-ghost hover:text-status-failed"
                      onClick={() => removeStage(i)}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <p className="text-xs text-ink-ghost mt-2">
              As etapas podem ser gerenciadas depois dentro do kanban.
            </p>
          </div>
        )}
      </div>
    </Modal>
  )
}
