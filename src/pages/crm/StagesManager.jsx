import { useEffect, useState } from 'react'
import { Plus, X, ChevronUp, ChevronDown, Pencil, Check } from 'lucide-react'
import Modal from '../../components/Modal'
import { useToast } from '../../components/Toast'
import { listStages, createStage, updateStage, deleteStage, reorderStages } from '../../lib/crm'

const PALETTE = [
  '#22c55e', '#3b82f6', '#8b5cf6', '#ef4444',
  '#f97316', '#eab308', '#06b6d4', '#ec4899',
  '#6b7280', '#14b8a6', '#f59e0b', '#a855f7',
]

function MiniColorPicker({ value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1">
      {PALETTE.map(c => (
        <button
          key={c}
          type="button"
          className={`w-4 h-4 rounded-full transition ${
            value === c ? 'ring-2 ring-white ring-offset-1 ring-offset-surface scale-110' : 'hover:scale-110'
          }`}
          style={{ backgroundColor: c }}
          onClick={() => onChange(c)}
        />
      ))}
    </div>
  )
}

export default function StagesManager({ open, onClose, funnel, onChanged }) {
  const toast = useToast()
  const [stages, setStages] = useState([])
  const [loading, setLoading] = useState(false)

  // Editing an existing stage
  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState('')
  const [editColor, setEditColor] = useState('#3b82f6')

  // New stage form
  const [newName, setNewName] = useState('')
  const [newColor, setNewColor] = useState('#3b82f6')
  const [addBusy, setAddBusy] = useState(false)

  async function load() {
    if (!funnel) return
    setLoading(true)
    try {
      const data = await listStages(funnel.id)
      setStages(data)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (open && funnel) {
      setEditingId(null)
      setNewName('')
      setNewColor('#3b82f6')
      load()
    }
  }, [open, funnel?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  function startEdit(stage) {
    setEditingId(stage.id)
    setEditName(stage.name)
    setEditColor(stage.color)
  }

  async function saveEdit(id) {
    if (!editName.trim()) return
    try {
      await updateStage(id, { name: editName.trim(), color: editColor })
      setStages(prev => prev.map(s => s.id === id ? { ...s, name: editName.trim(), color: editColor } : s))
      setEditingId(null)
      onChanged?.()
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function handleDelete(stage) {
    try {
      await deleteStage(stage.id)
      setStages(prev => prev.filter(s => s.id !== stage.id))
      onChanged?.()
    } catch (err) {
      const msg = err.message?.includes('violates foreign key') || err.message?.includes('RESTRICT')
        ? `"${stage.name}" tem leads. Mova-os antes de excluir.`
        : err.message
      toast.error(msg)
    }
  }

  async function handleMove(i, dir) {
    const j = i + dir
    if (j < 0 || j >= stages.length) return
    const updated = [...stages]
    ;[updated[i], updated[j]] = [updated[j], updated[i]]
    setStages(updated)
    try {
      await reorderStages(updated)
      onChanged?.()
    } catch (err) {
      toast.error(err.message)
      load() // revert on error
    }
  }

  async function handleAdd() {
    if (!newName.trim()) return
    setAddBusy(true)
    try {
      const stage = await createStage(funnel.id, newName.trim(), newColor, stages.length)
      setStages(prev => [...prev, stage])
      setNewName('')
      setNewColor('#3b82f6')
      onChanged?.()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setAddBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Gerenciar etapas"
      subtitle={funnel?.name || ''}
      footer={
        <button className="btn-secondary" onClick={onClose}>Fechar</button>
      }
    >
      <div className="space-y-4">
        {loading ? (
          <p className="text-sm text-ink-ghost text-center py-8">Carregando…</p>
        ) : (
          <div className="space-y-2">
            {stages.length === 0 && (
              <p className="text-sm text-ink-faint text-center py-4">Nenhuma etapa criada ainda.</p>
            )}

            {stages.map((stage, i) => (
              <div
                key={stage.id}
                className="bg-surface-raised border border-line rounded-lg px-3 py-2.5 flex items-center gap-3"
              >
                <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: stage.color }} />

                {editingId === stage.id ? (
                  <div className="flex-1 space-y-2">
                    <input
                      className="w-full text-sm !py-1 !px-2"
                      value={editName}
                      onChange={e => setEditName(e.target.value)}
                      autoFocus
                    />
                    <MiniColorPicker value={editColor} onChange={setEditColor} />
                  </div>
                ) : (
                  <span className="flex-1 text-sm text-ink">{stage.name}</span>
                )}

                <div className="flex items-center gap-1 shrink-0">
                  {editingId === stage.id ? (
                    <>
                      <button
                        className="btn-ghost !px-2 !py-1.5 text-accent"
                        onClick={() => saveEdit(stage.id)}
                        title="Salvar"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        className="btn-ghost !px-2 !py-1.5"
                        onClick={() => setEditingId(null)}
                        title="Cancelar"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <button
                      className="btn-ghost !px-2 !py-1.5"
                      onClick={() => startEdit(stage)}
                      title="Editar"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    className="btn-ghost !px-1.5 !py-1"
                    onClick={() => handleMove(i, -1)}
                    disabled={i === 0}
                    title="Subir"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    className="btn-ghost !px-1.5 !py-1"
                    onClick={() => handleMove(i, 1)}
                    disabled={i === stages.length - 1}
                    title="Descer"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    className="btn-ghost !px-2 !py-1.5 text-ink-ghost hover:text-status-failed"
                    onClick={() => handleDelete(stage)}
                    title="Excluir"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Add new stage */}
        <div className="border-t border-line pt-4">
          <p className="text-xs font-medium text-ink-faint mb-2">Nova etapa</p>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: newColor }} />
            <input
              className="flex-1 text-sm !py-1.5 !px-2"
              placeholder="Nome da etapa"
              value={newName}
              onChange={e => setNewName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleAdd()}
            />
            <button
              className="btn-primary !px-3 !py-1.5 text-xs shrink-0"
              onClick={handleAdd}
              disabled={addBusy || !newName.trim()}
            >
              {addBusy ? '…' : <><Plus className="w-3.5 h-3.5" /> Adicionar</>}
            </button>
          </div>
          <div className="mt-2 pl-5">
            <MiniColorPicker value={newColor} onChange={setNewColor} />
          </div>
        </div>
      </div>
    </Modal>
  )
}
