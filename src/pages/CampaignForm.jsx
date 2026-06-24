import { useEffect, useMemo, useState } from 'react'
import { Plus, X, Upload, Info } from 'lucide-react'
import Modal from '../components/Modal'
import { useToast } from '../components/Toast'
import { MessageTypeIcon } from '../components/Badges'
import { MESSAGE_TYPE_LIST, MESSAGE_TYPES } from '../lib/constants'
import { getInstances } from '../lib/evolutionApi'
import {
  createCampaign,
  updateCampaign,
  addContacts,
  parseContacts,
  validateCampaign,
} from '../lib/campaigns'

const EMPTY = {
  name: '',
  description: '',
  message_type: 'text',
  evolution_instance_id: '',
  content: '',
  media_url: '',
  media_filename: '',
  poll_question: '',
  poll_options: ['', ''],
  poll_multiple: false,
}

export default function CampaignForm({ open, onClose, campaign, onSaved }) {
  const toast = useToast()
  const editing = Boolean(campaign)
  const [form, setForm] = useState(EMPTY)
  const [contactsText, setContactsText] = useState('')
  const [instances, setInstances] = useState([])
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  useEffect(() => {
    if (!open) return
    let stale = false
    setErrors({})
    setContactsText('')
    if (campaign) {
      setForm({
        ...EMPTY,
        name: campaign.name || '',
        description: campaign.description || '',
        message_type: campaign.message_type || 'text',
        evolution_instance_id: campaign.evolution_instance_id || '',
        content: campaign.content || '',
        media_url: campaign.media_url || '',
        media_filename: campaign.media_filename || '',
        poll_question: campaign.poll_question || '',
        poll_options: campaign.poll_options?.length ? campaign.poll_options : ['', ''],
        poll_multiple: !!campaign.poll_multiple,
      })
    } else {
      setForm(EMPTY)
    }

    getInstances().then((inst) => {
      if (stale) return
      setInstances(inst)
      // Set first instance as default if none selected
      setForm((f) => ({
        ...f,
        evolution_instance_id: f.evolution_instance_id || inst[0]?.id || '',
      }))
    }).catch(() => {})

    return () => { stale = true }
  }, [open, campaign]) // eslint-disable-line react-hooks/exhaustive-deps

  const parsed = useMemo(() => {
    if (!contactsText.trim()) return null
    return parseContacts(contactsText)
  }, [contactsText])

  function setOption(i, value) {
    setForm((f) => {
      const opts = [...f.poll_options]
      opts[i] = value
      return { ...f, poll_options: opts }
    })
  }

  async function handleSave() {
    const contacts = editing ? undefined : (parsed?.contacts || [])
    const errs = validateCampaign(form, contacts)
    setErrors(errs)
    if (Object.keys(errs).length > 0) return

    setBusy(true)
    try {
      if (editing) {
        await updateCampaign(campaign.id, form)
        toast.success('Campanha atualizada.')
      } else {
        const created = await createCampaign(form)
        if (contacts.length > 0) {
          await addContacts(created.id, contacts)
        }
        toast.success(`Campanha criada com ${contacts.length} contato(s).`)
      }
      onSaved?.()
      onClose?.()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  const activeType = MESSAGE_TYPES[form.message_type]

  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      size="lg"
      title={editing ? 'Editar campanha' : 'Nova campanha'}
      subtitle={editing ? 'Altere as configurações da campanha' : 'Configure e adicione os contatos'}
      footer={
        <>
          <button className="btn-secondary" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button className="btn-primary" onClick={handleSave} disabled={busy}>
            {busy ? 'Salvando…' : editing ? 'Salvar alterações' : 'Criar campanha'}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        {/* Nome + descrição */}
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Nome da campanha *" error={errors.name} className="sm:col-span-2">
            <input
              className="w-full"
              placeholder="Ex: Black Friday 2026"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              autoFocus
            />
          </Field>
          <Field label="Descrição (opcional)" className="sm:col-span-2">
            <input
              className="w-full"
              placeholder="Descrição interna da campanha"
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
            />
          </Field>
        </div>

        {/* Tipo de mensagem */}
        <div>
          <label className="label">Tipo de mensagem</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {MESSAGE_TYPE_LIST.map((t) => {
              const active = form.message_type === t.value
              return (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => set('message_type', t.value)}
                  className={`flex flex-col items-center gap-1.5 py-2.5 rounded-lg border text-xs transition ${
                    active
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-line text-ink-muted hover:border-line hover:bg-surface-hover'
                  }`}
                >
                  <MessageTypeIcon type={t.value} className="w-4 h-4" />
                  {t.label}
                </button>
              )
            })}
          </div>
          <p className="text-xs text-ink-ghost mt-1.5">{activeType?.description}</p>
        </div>

        {/* Campos dinâmicos */}
        <div className="space-y-4">
          {form.message_type === 'text' && (
            <Field label="Texto da mensagem *" error={errors.content}>
              <textarea
                className="w-full resize-none"
                rows={4}
                placeholder="Olá {nome}! Temos uma oferta especial para você…"
                value={form.content}
                onChange={(e) => set('content', e.target.value)}
              />
            </Field>
          )}

          {['image', 'video', 'audio', 'document'].includes(form.message_type) && (
            <Field label="URL da mídia (pública) *" error={errors.media_url}>
              <input
                className="w-full font-mono text-xs"
                placeholder="https://seusite.com/midia/arquivo.jpg"
                value={form.media_url}
                onChange={(e) => set('media_url', e.target.value)}
              />
            </Field>
          )}

          {form.message_type === 'document' && (
            <Field label="Nome do arquivo (opcional)">
              <input
                className="w-full"
                placeholder="Catálogo Junho 2026.pdf"
                value={form.media_filename}
                onChange={(e) => set('media_filename', e.target.value)}
              />
            </Field>
          )}

          {['image', 'video', 'document'].includes(form.message_type) && (
            <Field label="Legenda (opcional)">
              <textarea
                className="w-full resize-none"
                rows={2}
                placeholder="Texto que acompanha a mídia"
                value={form.content}
                onChange={(e) => set('content', e.target.value)}
              />
            </Field>
          )}

          {form.message_type === 'poll' && (
            <>
              <Field label="Pergunta da enquete *" error={errors.poll_question}>
                <input
                  className="w-full"
                  placeholder="Qual horário vocês preferem?"
                  value={form.poll_question}
                  onChange={(e) => set('poll_question', e.target.value)}
                />
              </Field>
              <div>
                <label className="label">Opções (mínimo 2)</label>
                <div className="space-y-2">
                  {form.poll_options.map((opt, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        className="w-full"
                        placeholder={`Opção ${i + 1}`}
                        value={opt}
                        onChange={(e) => setOption(i, e.target.value)}
                      />
                      {form.poll_options.length > 2 && (
                        <button
                          type="button"
                          className="btn-ghost !px-2 !py-2 shrink-0"
                          onClick={() =>
                            setForm((f) => ({
                              ...f,
                              poll_options: f.poll_options.filter((_, idx) => idx !== i),
                            }))
                          }
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {errors.poll_options && (
                  <p className="text-xs text-status-failed mt-1">{errors.poll_options}</p>
                )}
                <button
                  type="button"
                  className="btn-ghost !px-2 !py-1.5 mt-2 text-xs"
                  onClick={() => setForm((f) => ({ ...f, poll_options: [...f.poll_options, ''] }))}
                >
                  <Plus className="w-3.5 h-3.5" /> Adicionar opção
                </button>
              </div>
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.poll_multiple}
                  onChange={(e) => set('poll_multiple', e.target.checked)}
                />
                <span className="text-sm text-ink-muted">Permitir múltiplas respostas</span>
              </label>
            </>
          )}
        </div>

        {/* Instância Evolution */}
        <Field label="Instância Evolution *" error={errors.evolution_instance_id}>
          {instances.length === 0 ? (
            <p className="text-sm text-ink-faint py-2">
              Nenhuma instância configurada.{' '}
              <a href="/settings" className="text-accent text-xs underline">
                Ir para Configurações
              </a>
            </p>
          ) : (
            <select
              className={`w-full ${errors.evolution_instance_id ? 'border-status-failed' : ''}`}
              value={form.evolution_instance_id}
              onChange={(e) => set('evolution_instance_id', e.target.value)}
            >
              <option value="">Selecione uma instância…</option>
              {instances.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.name} ({inst.instance})
                </option>
              ))}
            </select>
          )}
        </Field>

        {/* Contatos — apenas na criação */}
        {!editing && (
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="label !mb-0">Lista de contatos *</label>
              {parsed && (
                <span
                  className={`text-xs font-medium ${
                    parsed.contacts.length > 0 ? 'text-accent' : 'text-status-failed'
                  }`}
                >
                  {parsed.contacts.length} contato(s) válido(s)
                  {parsed.failed.length > 0 && ` · ${parsed.failed.length} inválido(s)`}
                </span>
              )}
            </div>

            <div className="bg-surface-raised border border-line rounded-lg p-3 mb-2 flex items-start gap-2">
              <Info className="w-3.5 h-3.5 text-ink-ghost shrink-0 mt-0.5" />
              <p className="text-xs text-ink-ghost leading-relaxed">
                Um número por linha. Formatos aceitos:{' '}
                <code className="font-mono bg-surface px-1 rounded">5598999999999</code>,{' '}
                <code className="font-mono bg-surface px-1 rounded">5598999999999,Nome</code> ou{' '}
                <code className="font-mono bg-surface px-1 rounded">Nome,5598999999999</code>.
                DDI+DDD+número (sem traços ou espaços).
              </p>
            </div>

            <textarea
              className={`w-full font-mono text-xs resize-none ${errors.contacts ? 'border-status-failed' : ''}`}
              rows={8}
              placeholder={`5598999990001\n5598999990002,João Silva\nMaria,5511999990003\n+55 98 99999-0004`}
              value={contactsText}
              onChange={(e) => setContactsText(e.target.value)}
            />
            {errors.contacts && (
              <p className="text-xs text-status-failed mt-1">{errors.contacts}</p>
            )}

            {parsed?.failed.length > 0 && (
              <div className="mt-2 bg-status-failed/5 border border-status-failed/20 rounded-lg px-3 py-2">
                <p className="text-xs text-status-failed font-medium mb-1">
                  Linhas não reconhecidas (serão ignoradas):
                </p>
                <p className="text-xs text-status-failed/70 font-mono leading-relaxed">
                  {parsed.failed.slice(0, 5).join(' · ')}
                  {parsed.failed.length > 5 && ` · +${parsed.failed.length - 5} mais`}
                </p>
              </div>
            )}

            {parsed?.contacts.length > 0 && (
              <div className="mt-2 bg-accent-soft border border-accent/20 rounded-lg px-3 py-2">
                <p className="text-xs text-accent font-medium mb-1">
                  Prévia — primeiros contatos:
                </p>
                <div className="space-y-0.5">
                  {parsed.contacts.slice(0, 4).map((c, i) => (
                    <p key={i} className="text-xs text-accent/80 font-mono">
                      {c.phone}{c.name ? ` · ${c.name}` : ''}
                    </p>
                  ))}
                  {parsed.contacts.length > 4 && (
                    <p className="text-xs text-accent/60">
                      +{parsed.contacts.length - 4} mais…
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {editing && (
          <div className="bg-surface-raised border border-line rounded-lg px-3 py-2.5 flex items-start gap-2">
            <Info className="w-3.5 h-3.5 text-ink-ghost shrink-0 mt-0.5" />
            <p className="text-xs text-ink-ghost">
              Para gerenciar os contatos desta campanha, abra o detalhe da campanha clicando em "Ver detalhes".
            </p>
          </div>
        )}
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
