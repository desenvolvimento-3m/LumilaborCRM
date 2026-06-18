import { useEffect, useState } from 'react'
import { Phone, Mail, Linkedin, Tag, Clock, FileText, Save, ExternalLink } from 'lucide-react'
import Modal from '../../components/Modal'
import { useToast } from '../../components/Toast'
import { updatePerson, updateLead } from '../../lib/crm'

function toDatetimeLocal(iso) {
  if (!iso) return ''
  return iso.slice(0, 16)
}

function fromDatetimeLocal(val) {
  if (!val) return null
  return new Date(val).toISOString()
}

export default function LeadDetail({ open, onClose, lead, onChanged }) {
  const toast = useToast()
  const [tab, setTab] = useState('person')

  // Person data fields
  const [person, setPerson] = useState({})
  const [personBusy, setPersonBusy] = useState(false)

  // Lead-specific fields
  const [leadNotes, setLeadNotes] = useState('')
  const [leadLastContact, setLeadLastContact] = useState('')
  const [leadBusy, setLeadBusy] = useState(false)

  useEffect(() => {
    if (!open || !lead) return
    setTab('person')
    setPerson({
      full_name: lead.full_name || '',
      whatsapp: lead.whatsapp || '',
      email: lead.email || '',
      linkedin: lead.linkedin || '',
      niche: lead.niche || '',
      last_contact_at: toDatetimeLocal(lead.person_last_contact_at),
      notes: lead.person_notes || '',
    })
    setLeadNotes(lead.lead_notes || '')
    setLeadLastContact(toDatetimeLocal(lead.lead_last_contact_at))
  }, [open, lead?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!lead) return null

  async function handleSavePerson() {
    if (!person.full_name?.trim()) {
      toast.error('Nome é obrigatório.')
      return
    }
    setPersonBusy(true)
    try {
      await updatePerson(lead.person_id, {
        ...person,
        last_contact_at: fromDatetimeLocal(person.last_contact_at),
      })
      toast.success('Dados salvos.')
      onChanged?.()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setPersonBusy(false)
    }
  }

  async function handleSaveLead() {
    setLeadBusy(true)
    try {
      await updateLead(lead.id, {
        notes: leadNotes?.trim() || null,
        last_contact_at: fromDatetimeLocal(leadLastContact),
      })
      toast.success('Notas salvas.')
      onChanged?.()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLeadBusy(false)
    }
  }

  const setP = (k, v) => setPerson(f => ({ ...f, [k]: v }))

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={lead.full_name}
      subtitle={
        <span className="flex items-center gap-1.5 text-xs">
          <span
            className="inline-block w-2 h-2 rounded-full"
            style={{ backgroundColor: lead.stage_color }}
          />
          {lead.stage_name} · {lead.funnel_name}
        </span>
      }
      footer={
        <>
          <button className="btn-secondary" onClick={onClose}>Fechar</button>
          {tab === 'person' ? (
            <button className="btn-primary" onClick={handleSavePerson} disabled={personBusy}>
              <Save className="w-4 h-4" />
              {personBusy ? 'Salvando…' : 'Salvar dados'}
            </button>
          ) : (
            <button className="btn-primary" onClick={handleSaveLead} disabled={leadBusy}>
              <Save className="w-4 h-4" />
              {leadBusy ? 'Salvando…' : 'Salvar notas'}
            </button>
          )}
        </>
      }
    >
      {/* Tabs */}
      <div className="flex border-b border-line gap-4 mb-4">
        {[
          { id: 'person', label: 'Dados da Pessoa' },
          { id: 'lead', label: 'Notas do Funil' },
        ].map(({ id, label }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`pb-2.5 text-sm border-b-2 transition -mb-px ${
              tab === id
                ? 'border-accent text-accent font-medium'
                : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'person' && (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="label">Nome completo *</label>
              <input
                className="w-full"
                value={person.full_name}
                onChange={e => setP('full_name', e.target.value)}
                autoFocus
              />
            </div>
            <div>
              <label className="label">
                <Phone className="w-3.5 h-3.5 inline mr-1" />WhatsApp
              </label>
              <input
                className="w-full font-mono text-sm"
                placeholder="5511999999999"
                value={person.whatsapp}
                onChange={e => setP('whatsapp', e.target.value)}
              />
            </div>
            <div>
              <label className="label">
                <Mail className="w-3.5 h-3.5 inline mr-1" />E-mail
              </label>
              <input
                type="email"
                className="w-full"
                value={person.email}
                onChange={e => setP('email', e.target.value)}
              />
            </div>
            <div>
              <label className="label">
                <Linkedin className="w-3.5 h-3.5 inline mr-1" />LinkedIn
              </label>
              <div className="relative">
                <input
                  className="w-full pr-8"
                  placeholder="https://linkedin.com/in/…"
                  value={person.linkedin}
                  onChange={e => setP('linkedin', e.target.value)}
                />
                {person.linkedin && (
                  <a
                    href={person.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-ghost hover:text-accent"
                    onClick={e => e.stopPropagation()}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
            <div>
              <label className="label">
                <Tag className="w-3.5 h-3.5 inline mr-1" />Nicho
              </label>
              <input
                className="w-full"
                value={person.niche}
                onChange={e => setP('niche', e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label">
                <Clock className="w-3.5 h-3.5 inline mr-1" />Último contato geral
              </label>
              <input
                type="datetime-local"
                className="w-full"
                value={person.last_contact_at}
                onChange={e => setP('last_contact_at', e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="label">
              <FileText className="w-3.5 h-3.5 inline mr-1" />Observações gerais
            </label>
            <textarea
              className="w-full resize-none"
              rows={3}
              value={person.notes}
              onChange={e => setP('notes', e.target.value)}
            />
          </div>
        </div>
      )}

      {tab === 'lead' && (
        <div className="space-y-4">
          <div>
            <label className="label">
              <Clock className="w-3.5 h-3.5 inline mr-1" />Último contato neste funil
            </label>
            <input
              type="datetime-local"
              className="w-full"
              value={leadLastContact}
              onChange={e => setLeadLastContact(e.target.value)}
            />
          </div>
          <div>
            <label className="label">
              <FileText className="w-3.5 h-3.5 inline mr-1" />Notas do funil
            </label>
            <textarea
              className="w-full resize-none"
              rows={6}
              placeholder="Anotações específicas deste lead neste funil…"
              value={leadNotes}
              onChange={e => setLeadNotes(e.target.value)}
              autoFocus={tab === 'lead'}
            />
          </div>

          {/* Info: entered_at */}
          <div className="flex items-center gap-2 text-xs text-ink-ghost bg-surface-raised border border-line rounded-lg px-3 py-2">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>
              Entrou no funil em{' '}
              {lead.entered_at
                ? new Date(lead.entered_at).toLocaleDateString('pt-BR', {
                    day: '2-digit', month: '2-digit', year: 'numeric',
                  })
                : '—'
              }
            </span>
          </div>
        </div>
      )}
    </Modal>
  )
}
