import { useEffect, useState } from 'react'
import Modal from '../components/Modal'
import { useToast } from '../components/Toast'
import { createGroup, updateGroup } from '../lib/queries'
import { validateGroup } from '../lib/validation'

const EMPTY = { name: '', whatsapp_id: '', description: '', active: true }

export default function GroupForm({ open, onClose, group, onSaved }) {
  const toast = useToast()
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const editing = Boolean(group)

  useEffect(() => {
    if (open) {
      setForm(group ? { ...EMPTY, ...group } : EMPTY)
      setErrors({})
    }
  }, [open, group])

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  async function handleSave() {
    const errs = validateGroup(form)
    setErrors(errs)
    if (Object.keys(errs).length > 0) return

    setBusy(true)
    try {
      if (editing) {
        await updateGroup(group.id, form)
        toast.success('Grupo atualizado.')
      } else {
        await createGroup(form)
        toast.success('Grupo criado com sucesso.')
      }
      onSaved?.()
      onClose?.()
    } catch (e) {
      const msg = /unique|duplicate/i.test(e.message)
        ? 'Já existe um grupo com esse JID (whatsapp_id).'
        : e.message
      toast.error(msg)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      title={editing ? 'Editar grupo' : 'Novo grupo'}
      subtitle="Grupos de WhatsApp que receberão os disparos"
      footer={
        <>
          <button className="btn-secondary" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button className="btn-primary" onClick={handleSave} disabled={busy}>
            {busy ? 'Salvando…' : editing ? 'Salvar alterações' : 'Criar grupo'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="label">Nome do grupo</label>
          <input
            className="w-full"
            placeholder="Ex: Clientes VIP"
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
          />
          {errors.name && <p className="text-xs text-status-failed mt-1">{errors.name}</p>}
        </div>

        <div>
          <label className="label">JID do grupo (whatsapp_id)</label>
          <input
            className="w-full font-mono text-xs"
            placeholder="120363XXXXXXXXXXXX@g.us"
            value={form.whatsapp_id}
            onChange={(e) => set('whatsapp_id', e.target.value)}
          />
          {errors.whatsapp_id ? (
            <p className="text-xs text-status-failed mt-1">{errors.whatsapp_id}</p>
          ) : (
            <p className="text-xs text-ink-ghost mt-1">
              Identificador do grupo na Evolution API. Deve ser único.
            </p>
          )}
        </div>

        <div>
          <label className="label">Descrição (opcional)</label>
          <textarea
            className="w-full resize-none"
            rows={2}
            placeholder="Anotações sobre o grupo"
            value={form.description || ''}
            onChange={(e) => set('description', e.target.value)}
          />
        </div>

        <label className="flex items-center gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={form.active}
            onChange={(e) => set('active', e.target.checked)}
          />
          <span className="text-sm text-ink-muted">Grupo ativo (recebe disparos)</span>
        </label>
      </div>
    </Modal>
  )
}
