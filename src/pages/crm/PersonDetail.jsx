import { useEffect, useState } from 'react'
import {
  Phone, Mail, Linkedin, Tag, Clock, FileText,
  Plus, Trash2, Pencil, X, ChevronUp,
  GitBranch, ExternalLink, Hash,
} from 'lucide-react'
import Modal from '../../components/Modal'
import { useToast } from '../../components/Toast'
import {
  getPersonFunnels, deletePerson, removeLeadFromFunnel,
  addLeadToFunnel, listFunnels, listStages,
} from '../../lib/crm'

function fmt(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function tagStyle(tag) {
  let h = 0
  for (let i = 0; i < tag.length; i++) h = tag.charCodeAt(i) + ((h << 5) - h)
  h = Math.abs(h) % 360
  return {
    color: `hsl(${h},80%,70%)`,
    backgroundColor: `hsl(${h},50%,18%)`,
    boxShadow: `inset 0 0 0 1px hsl(${h},45%,30%)`,
  }
}

function InfoRow({ icon: Icon, label, value, href }) {
  if (!value) return null
  return (
    <div className="flex items-start gap-3">
      <Icon className="w-4 h-4 text-ink-ghost mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] text-ink-ghost uppercase tracking-wider mb-0.5">{label}</p>
        {href ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-accent hover:underline truncate block"
          >
            {value} <ExternalLink className="w-3 h-3 inline" />
          </a>
        ) : (
          <p className="text-sm text-ink break-all">{value}</p>
        )}
      </div>
    </div>
  )
}

export default function PersonDetail({
  open, onClose, person,
  onEdit, onDeleted,
}) {
  const toast = useToast()
  const [funnelMemberships, setFunnelMemberships] = useState([])
  const [loadingFunnels, setLoadingFunnels] = useState(false)

  // Add to funnel sub-form
  const [showAdd, setShowAdd] = useState(false)
  const [allFunnels, setAllFunnels] = useState([])
  const [selectedFunnel, setSelectedFunnel] = useState('')
  const [stages, setStages] = useState([])
  const [selectedStage, setSelectedStage] = useState('')
  const [addBusy, setAddBusy] = useState(false)

  // Delete confirm
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [delBusy, setDelBusy] = useState(false)

  async function loadMemberships() {
    if (!person) return
    setLoadingFunnels(true)
    try {
      const data = await getPersonFunnels(person.id)
      setFunnelMemberships(data)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoadingFunnels(false)
    }
  }

  useEffect(() => {
    if (open && person) {
      setShowAdd(false)
      setConfirmDelete(false)
      setSelectedFunnel('')
      setSelectedStage('')
      loadMemberships()
    }
  }, [open, person?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Load all funnels when add form opens
  useEffect(() => {
    if (!showAdd) return
    listFunnels().then(setAllFunnels).catch(() => {})
  }, [showAdd])

  // Load stages when funnel selected
  useEffect(() => {
    setSelectedStage('')
    setStages([])
    if (!selectedFunnel) return
    listStages(selectedFunnel).then(setStages).catch(() => {})
  }, [selectedFunnel])

  async function handleRemoveFromFunnel(funnelId) {
    try {
      await removeLeadFromFunnel(funnelId, person.id)
      toast.success('Removido do funil.')
      loadMemberships()
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function handleAddToFunnel() {
    if (!selectedFunnel || !selectedStage) return
    setAddBusy(true)
    try {
      await addLeadToFunnel(selectedFunnel, selectedStage, person.id, 0)
      toast.success('Adicionado ao funil.')
      setShowAdd(false)
      setSelectedFunnel('')
      setSelectedStage('')
      loadMemberships()
    } catch (err) {
      const msg = err.message?.includes('duplicate')
        ? 'Esta pessoa já está neste funil.'
        : err.message
      toast.error(msg)
    } finally {
      setAddBusy(false)
    }
  }

  async function handleDelete() {
    setDelBusy(true)
    try {
      await deletePerson(person.id)
      toast.success('Contato excluído.')
      onDeleted?.()
      onClose?.()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setDelBusy(false)
    }
  }

  if (!person) return null

  const existingFunnelIds = new Set(funnelMemberships.map(f => f.funnel_id))
  const availableFunnels = allFunnels.filter(f => !existingFunnelIds.has(f.id))

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={person.full_name}
      subtitle="Detalhes do contato"
      footer={
        <div className="flex items-center gap-2 flex-wrap">
          <button className="btn-secondary" onClick={onClose}>Fechar</button>
          {!confirmDelete ? (
            <button
              className="btn-ghost !px-2.5 !py-1.5 text-status-failed hover:bg-status-failed/10"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="w-4 h-4" /> Excluir
            </button>
          ) : (
            <div className="flex items-center gap-2 bg-status-failed/10 border border-status-failed/30 rounded-lg px-3 py-1.5">
              <span className="text-xs text-status-failed">Confirmar exclusão?</span>
              <button className="btn-ghost !px-2 !py-1 text-xs text-status-failed" onClick={handleDelete} disabled={delBusy}>
                {delBusy ? '…' : 'Sim'}
              </button>
              <button className="btn-ghost !px-2 !py-1 text-xs" onClick={() => setConfirmDelete(false)}>Não</button>
            </div>
          )}
          <button className="btn-primary ml-auto" onClick={onEdit}>
            <Pencil className="w-4 h-4" /> Editar
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Person data */}
        <div className="grid sm:grid-cols-2 gap-3">
            <InfoRow icon={Phone} label="WhatsApp" value={person.whatsapp} />

          <InfoRow icon={Mail} label="E-mail" value={person.email} />
          <InfoRow icon={Linkedin} label="LinkedIn" value={person.linkedin ? 'Ver perfil' : null} href={person.linkedin} />
          <InfoRow icon={Tag} label="Nicho" value={person.niche} />
          <InfoRow icon={Clock} label="Último contato" value={fmt(person.last_contact_at)} />
        </div>

        {person.tags?.length > 0 && (
          <div className="flex items-start gap-3">
            <Hash className="w-4 h-4 text-ink-ghost mt-0.5 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-ink-ghost uppercase tracking-wider mb-1.5">Etiquetas</p>
              <div className="flex flex-wrap gap-1.5">
                {person.tags.map(tag => (
                  <span key={tag} className="chip px-2 py-0.5 text-xs" style={tagStyle(tag)}>
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {person.notes && (
          <div className="bg-surface-raised border border-line rounded-lg p-3">
            <div className="flex items-center gap-2 mb-1.5">
              <FileText className="w-3.5 h-3.5 text-ink-ghost" />
              <span className="text-xs text-ink-ghost uppercase tracking-wider">Observações</span>
            </div>
            <p className="text-sm text-ink-muted whitespace-pre-wrap">{person.notes}</p>
          </div>
        )}

        {/* Funnel memberships */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-ink flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-ink-ghost" />
              Funis
              {funnelMemberships.length > 0 && (
                <span className="chip px-1.5 py-0.5 text-[11px]">{funnelMemberships.length}</span>
              )}
            </h3>
            <button
              className="btn-ghost !px-2.5 !py-1 text-xs"
              onClick={() => setShowAdd(v => !v)}
            >
              {showAdd ? <ChevronUp className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {showAdd ? 'Fechar' : 'Adicionar'}
            </button>
          </div>

          {/* Add to funnel inline form */}
          {showAdd && (
            <div className="bg-surface-raised border border-line rounded-lg p-3 mb-3 space-y-2">
              <select
                className="w-full text-sm"
                value={selectedFunnel}
                onChange={e => setSelectedFunnel(e.target.value)}
              >
                <option value="">Selecione um funil…</option>
                {availableFunnels.map(f => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
              {selectedFunnel && (
                <select
                  className="w-full text-sm"
                  value={selectedStage}
                  onChange={e => setSelectedStage(e.target.value)}
                >
                  <option value="">Selecione a etapa…</option>
                  {stages.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              )}
              <div className="flex justify-end gap-2">
                <button className="btn-secondary text-xs !py-1" onClick={() => setShowAdd(false)}>Cancelar</button>
                <button
                  className="btn-primary text-xs !py-1"
                  onClick={handleAddToFunnel}
                  disabled={addBusy || !selectedFunnel || !selectedStage}
                >
                  {addBusy ? 'Adicionando…' : 'Adicionar'}
                </button>
              </div>
            </div>
          )}

          {loadingFunnels ? (
            <p className="text-xs text-ink-ghost py-4 text-center">Carregando…</p>
          ) : funnelMemberships.length === 0 ? (
            <p className="text-xs text-ink-faint py-3 text-center">Não está em nenhum funil.</p>
          ) : (
            <div className="space-y-1.5">
              {funnelMemberships.map(m => (
                <div key={m.id} className="flex items-center gap-3 px-3 py-2 bg-surface-raised border border-line rounded-lg group">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: m.crm_funnels?.color || '#22c55e' }}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-ink font-medium truncate">{m.crm_funnels?.name}</p>
                    <p className="text-xs text-ink-ghost">
                      <span
                        className="inline-block px-1.5 py-0.5 rounded text-[10px] mr-1"
                        style={{ backgroundColor: `${m.crm_funnel_stages?.color}22`, color: m.crm_funnel_stages?.color }}
                      >
                        {m.crm_funnel_stages?.name}
                      </span>
                      desde {fmt(m.entered_at)}
                    </p>
                  </div>
                  <button
                    className="btn-ghost !px-1.5 !py-1 text-ink-ghost hover:text-status-failed opacity-0 group-hover:opacity-100 transition"
                    onClick={() => handleRemoveFromFunnel(m.funnel_id)}
                    title="Remover do funil"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}
