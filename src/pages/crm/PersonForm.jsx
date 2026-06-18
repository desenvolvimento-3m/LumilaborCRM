import { useEffect, useState } from 'react'
import Modal from '../../components/Modal'
import { useToast } from '../../components/Toast'
import { createPerson, updatePerson } from '../../lib/crm'

const EMPTY = {
  full_name: '',
  whatsapp: '',
  email: '',
  linkedin: '',
  niche: '',
  last_contact_at: '',
  notes: '',
}

function toDatetimeLocal(iso) {
  if (!iso) return ''
  // Convert ISO → datetime-local format (YYYY-MM-DDTHH:mm)
  return iso.slice(0, 16)
}

function fromDatetimeLocal(val) {
  if (!val) return null
  return new Date(val).toISOString()
}

export default function PersonForm({ open, onClose, person, onSaved }) {
  const toast = useToast()
  const editing = Boolean(person)
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setErrors({})
    if (person) {
      setForm({
        full_name: person.full_name || '',
        whatsapp: person.whatsapp || '',
        email: person.email || '',
        linkedin: person.linkedin || '',
        niche: person.niche || '',
        last_contact_at: toDatetimeLocal(person.last_contact_at),
        notes: person.notes || '',
      })
    } else {
      setForm(EMPTY)
    }
  }, [open, person])

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  function validate() {
    const e = {}
    if (!form.full_name.trim()) e.full_name = 'Nome é obrigatório.'
    return e
  }

  async function handleSave() {
    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length) return

    setBusy(true)
    try {
      const payload = { ...form, last_contact_at: fromDatetimeLocal(form.last_contact_at) }
      if (editing) {
        await updatePerson(person.id, payload)
        toast.success('Contato atualizado.')
      } else {
        await createPerson(payload)
        toast.success('Contato criado.')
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
      title={editing ? 'Editar contato' : 'Novo contato'}
      subtitle={editing ? 'Atualize os dados da pessoa' : 'Preencha os dados do novo contato'}
      footer={
        <>
          <button className="btn-secondary" onClick={onClose} disabled={busy}>Cancelar</button>
          <button className="btn-primary" onClick={handleSave} disabled={busy}>
            {busy ? 'Salvando…' : editing ? 'Salvar' : 'Criar contato'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Nome completo *" error={errors.full_name} className="sm:col-span-2">
            <input
              className="w-full"
              placeholder="João Silva"
              value={form.full_name}
              onChange={e => set('full_name', e.target.value)}
              autoFocus
            />
          </Field>

          <Field label="WhatsApp">
            <input
              className="w-full"
              placeholder="5511999999999"
              value={form.whatsapp}
              onChange={e => set('whatsapp', e.target.value)}
            />
          </Field>

          <Field label="E-mail">
            <input
              type="email"
              className="w-full"
              placeholder="joao@email.com"
              value={form.email}
              onChange={e => set('email', e.target.value)}
            />
          </Field>

          <Field label="LinkedIn">
            <input
              className="w-full"
              placeholder="https://linkedin.com/in/joaosilva"
              value={form.linkedin}
              onChange={e => set('linkedin', e.target.value)}
            />
          </Field>

          <Field label="Nicho / Ramo">
            <input
              className="w-full"
              placeholder="Marketing Digital"
              value={form.niche}
              onChange={e => set('niche', e.target.value)}
            />
          </Field>

          <Field label="Último contato" className="sm:col-span-2">
            <input
              type="datetime-local"
              className="w-full"
              value={form.last_contact_at}
              onChange={e => set('last_contact_at', e.target.value)}
            />
          </Field>
        </div>

        <Field label="Observações">
          <textarea
            className="w-full resize-none"
            rows={3}
            placeholder="Anotações sobre esta pessoa…"
            value={form.notes}
            onChange={e => set('notes', e.target.value)}
          />
        </Field>
      </div>
    </Modal>
  )
}

function Field({ label, error, children, className = '' }) {
  return (
    <div className={className}>
      <label className="label">{label}</label>
      {children}
      {error && <p className="text-xs text-status-failed mt-1">{error}</p>}
    </div>
  )
}
