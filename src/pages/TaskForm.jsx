import { useEffect, useMemo, useState } from 'react'
import { Plus, X, CheckSquare, Square, Clock, PlayCircle } from 'lucide-react'
import Modal from '../components/Modal'
import { useToast } from '../components/Toast'
import { MessageTypeIcon } from '../components/Badges'
import { MESSAGE_TYPE_LIST, MESSAGE_TYPES } from '../lib/constants'
import { createTask, updateTask, listGroups, listTaskGroups } from '../lib/queries'
import { validateTask } from '../lib/validation'
import { localInputToISO, isoToLocalInput } from '../lib/format'
import { getInstances } from '../lib/evolutionApi'

const EMPTY = {
  message_type: 'text',
  send_mode: 'scheduled',
  scheduled_at: '',
  evolution_instance_id: '',
  content: '',
  media_url: '',
  media_filename: '',
  poll_question: '',
  poll_options: ['', ''],
  poll_multiple: false,
}

export default function TaskForm({ open, onClose, task, onSaved }) {
  const toast = useToast()
  const editing = Boolean(task)
  const [form, setForm] = useState(EMPTY)
  const [selectedGroups, setSelectedGroups] = useState([])
  const [groups, setGroups] = useState([])
  const [instances, setInstances] = useState([])
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  useEffect(() => {
    if (!open) return
    setErrors({})

    getInstances().then((inst) => {
      setInstances(inst)

      if (task) {
        setForm({
          ...EMPTY,
          message_type: task.message_type,
          send_mode: task.send_mode || 'scheduled',
          scheduled_at: task.scheduled_at ? isoToLocalInput(task.scheduled_at) : '',
          evolution_instance_id: task.evolution_instance_id || (inst[0]?.id || ''),
          content: task.content || '',
          media_url: task.media_url || '',
          media_filename: task.media_filename || '',
          poll_question: task.poll_question || '',
          poll_options: task.poll_options?.length ? task.poll_options : ['', ''],
          poll_multiple: !!task.poll_multiple,
        })
        listTaskGroups(task.id)
          .then((tg) => setSelectedGroups(tg.map((x) => x.groups.id)))
          .catch(() => {})
      } else {
        setForm({ ...EMPTY, evolution_instance_id: inst[0]?.id || '' })
        setSelectedGroups([])
      }
    }).catch((e) => toast.error('Erro ao carregar instâncias: ' + e.message))

    listGroups({ onlyActive: true })
      .then(setGroups)
      .catch((e) => toast.error('Erro ao carregar grupos: ' + e.message))
  }, [open, task]) // eslint-disable-line react-hooks/exhaustive-deps

  const activeType = MESSAGE_TYPES[form.message_type]
  const allSelected = groups.length > 0 && selectedGroups.length === groups.length

  function toggleGroup(id) {
    setSelectedGroups((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  }
  function toggleAll() {
    setSelectedGroups(allSelected ? [] : groups.map((g) => g.id))
  }

  function setOption(i, value) {
    setForm((f) => {
      const opts = [...f.poll_options]
      opts[i] = value
      return { ...f, poll_options: opts }
    })
  }
  function addOption() {
    setForm((f) => ({ ...f, poll_options: [...f.poll_options, ''] }))
  }
  function removeOption(i) {
    setForm((f) => ({
      ...f,
      poll_options: f.poll_options.filter((_, idx) => idx !== i),
    }))
  }

  async function handleSave() {
    const scheduledISO = form.send_mode === 'manual' ? null : localInputToISO(form.scheduled_at)
    const payload = { ...form, scheduled_at: scheduledISO }
    const errs = validateTask(payload, selectedGroups)
    setErrors(errs)
    if (Object.keys(errs).length > 0) return

    setBusy(true)
    try {
      if (editing) {
        await updateTask(task.id, payload, selectedGroups)
        toast.success('Disparo atualizado.')
      } else {
        await createTask(payload, selectedGroups)
        toast.success(
          form.send_mode === 'manual'
            ? 'Disparo criado. Use o botão ▶ na lista para enviar quando quiser.'
            : 'Disparo agendado com sucesso.'
        )
      }
      onSaved?.()
      onClose?.()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  const minDateTime = useMemo(() => isoToLocalInput(new Date().toISOString()), [open])

  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      size="lg"
      title={editing ? 'Editar disparo' : 'Novo disparo'}
      subtitle="Configure uma mensagem para um ou mais grupos"
      footer={
        <>
          <button className="btn-secondary" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button className="btn-primary" onClick={handleSave} disabled={busy}>
            {busy
              ? 'Salvando…'
              : editing
              ? 'Salvar alterações'
              : form.send_mode === 'manual'
              ? 'Criar (envio manual)'
              : 'Agendar disparo'}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        {/* Tipo de mensagem */}
        <div>
          <label className="label">Tipo de mensagem</label>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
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
            <Field label="Texto da mensagem" error={errors.content}>
              <textarea
                className="w-full resize-none"
                rows={4}
                placeholder="Bom dia pessoal! Hoje tem novidade…"
                value={form.content}
                onChange={(e) => set('content', e.target.value)}
              />
            </Field>
          )}

          {(form.message_type === 'image' ||
            form.message_type === 'video' ||
            form.message_type === 'audio' ||
            form.message_type === 'document') && (
            <Field label="URL da mídia (pública)" error={errors.media_url}>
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

          {(form.message_type === 'image' ||
            form.message_type === 'video' ||
            form.message_type === 'document') && (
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
              <Field label="Pergunta da enquete" error={errors.poll_question}>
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
                          onClick={() => removeOption(i)}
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
                <button type="button" className="btn-ghost !px-2 !py-1.5 mt-2 text-xs" onClick={addOption}>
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

        {/* Modo de envio */}
        <div>
          <label className="label">Modo de envio</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => set('send_mode', 'scheduled')}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-lg border text-sm transition ${
                form.send_mode === 'scheduled'
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-line text-ink-muted hover:bg-surface-hover'
              }`}
            >
              <Clock className="w-4 h-4" />
              Agendar
            </button>
            <button
              type="button"
              onClick={() => set('send_mode', 'manual')}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-lg border text-sm transition ${
                form.send_mode === 'manual'
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-line text-ink-muted hover:bg-surface-hover'
              }`}
            >
              <PlayCircle className="w-4 h-4" />
              Envio manual
            </button>
          </div>
          <p className="text-xs text-ink-ghost mt-1.5">
            {form.send_mode === 'manual'
              ? 'Sem horário — clique em ▶ na lista de disparos para enviar quando quiser.'
              : 'O disparo será enviado automaticamente no horário definido.'}
          </p>
        </div>

        {/* Data/hora — só quando agendado */}
        {form.send_mode === 'scheduled' && (
          <Field label="Data e hora do disparo" error={errors.scheduled_at}>
            <input
              type="datetime-local"
              className="w-full"
              min={minDateTime}
              value={form.scheduled_at}
              onChange={(e) => set('scheduled_at', e.target.value)}
            />
            <p className="text-xs text-ink-ghost mt-1">Fuso: America/Sao_Paulo (BRT)</p>
          </Field>
        )}

        {/* Instância Evolution */}
        <div>
          <label className="label">Instância Evolution</label>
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
          {errors.evolution_instance_id && (
            <p className="text-xs text-status-failed mt-1">{errors.evolution_instance_id}</p>
          )}
        </div>

        {/* Grupos */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="label !mb-0">Grupos de destino</label>
            <button
              type="button"
              className="text-xs text-accent hover:text-accent-hover transition flex items-center gap-1.5"
              onClick={toggleAll}
              disabled={!groups.length}
            >
              {allSelected ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
              Todos os grupos ativos
            </button>
          </div>

          {groups.length === 0 ? (
            <p className="text-sm text-ink-faint py-3">
              Nenhum grupo ativo. Cadastre/ative um grupo primeiro.
            </p>
          ) : (
            <div className="grid sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-1">
              {groups.map((g) => {
                const checked = selectedGroups.includes(g.id)
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => toggleGroup(g.id)}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left transition ${
                      checked
                        ? 'border-accent/50 bg-accent-soft'
                        : 'border-line hover:bg-surface-hover'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-accent shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-ink-ghost shrink-0" />
                    )}
                    <span className="text-sm text-ink truncate">{g.name}</span>
                  </button>
                )
              })}
            </div>
          )}
          {errors.groups && <p className="text-xs text-status-failed mt-1">{errors.groups}</p>}
          {selectedGroups.length > 0 && (
            <p className="text-xs text-ink-ghost mt-1.5">
              {selectedGroups.length} grupo(s) selecionado(s)
            </p>
          )}
        </div>
      </div>
    </Modal>
  )
}

function Field({ label, error, children }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
      {error && <p className="text-xs text-status-failed mt-1">{error}</p>}
    </div>
  )
}
