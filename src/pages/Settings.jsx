import { useState, useEffect } from 'react'
import { Key, Plus, Pencil, Trash2, CheckCircle2, AlertCircle, Loader2, X, Save, Zap } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { useToast } from '../components/Toast'
import CreateInstanceModal from './CreateInstanceModal'
import {
  getInstances,
  addInstance,
  updateInstance,
  deleteInstance,
  testConnection,
  migrateFromLocalStorage,
} from '../lib/evolutionApi'

const EMPTY_FORM = { name: '', baseUrl: '', instance: '', apiKey: '' }

function InstanceForm({ initial = EMPTY_FORM, onSave, onCancel, isNew }) {
  const [form, setForm] = useState(initial)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState(null)
  const [testMessage, setTestMessage] = useState('')
  const [errors, setErrors] = useState({})

  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }))
    setTestResult(null)
    setErrors((e) => ({ ...e, [k]: undefined }))
  }

  function validate() {
    const e = {}
    if (!form.name.trim()) e.name = 'Informe um nome'
    if (!form.baseUrl.trim()) e.baseUrl = 'Informe a URL base'
    if (!form.instance.trim()) e.instance = 'Informe o nome da instância'
    if (!form.apiKey.trim()) e.apiKey = 'Informe a API Key'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function handleTest() {
    if (!validate()) return
    setTesting(true)
    setTestResult(null)
    try {
      const count = await testConnection(form)
      setTestResult('ok')
      setTestMessage(`Conexão bem-sucedida! ${count} grupo(s) encontrado(s).`)
    } catch (e) {
      setTestResult('error')
      setTestMessage(e.message)
    } finally {
      setTesting(false)
    }
  }

  function handleSave() {
    if (!validate()) return
    onSave(form)
  }

  return (
    <div className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="label">Nome da instância (apelido)</label>
          <input
            className={`w-full ${errors.name ? 'border-status-failed' : ''}`}
            placeholder="Ex: Raimund Teste"
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
          />
          {errors.name && <p className="text-xs text-status-failed mt-1">{errors.name}</p>}
        </div>
        <div>
          <label className="label">Nome da instância (Evolution)</label>
          <input
            className={`w-full font-mono text-xs ${errors.instance ? 'border-status-failed' : ''}`}
            placeholder="raimund_teste"
            value={form.instance}
            onChange={(e) => set('instance', e.target.value)}
          />
          {errors.instance && <p className="text-xs text-status-failed mt-1">{errors.instance}</p>}
        </div>
      </div>

      <div>
        <label className="label">URL base</label>
        <input
          className={`w-full ${errors.baseUrl ? 'border-status-failed' : ''}`}
          placeholder="https://sua-evolution.exemplo.com"
          value={form.baseUrl}
          onChange={(e) => set('baseUrl', e.target.value)}
        />
        {errors.baseUrl && <p className="text-xs text-status-failed mt-1">{errors.baseUrl}</p>}
        <p className="text-xs text-ink-ghost mt-1">Sem barra no final</p>
      </div>

      <div>
        <label className="label">API Key</label>
        <input
          className={`w-full font-mono text-xs ${errors.apiKey ? 'border-status-failed' : ''}`}
          type="password"
          placeholder="••••••••••••••••••••••••"
          value={form.apiKey}
          onChange={(e) => set('apiKey', e.target.value)}
        />
        {errors.apiKey && <p className="text-xs text-status-failed mt-1">{errors.apiKey}</p>}
      </div>

      {testResult && (
        <div
          className={`flex items-start gap-2.5 p-3 rounded-lg text-xs border ${
            testResult === 'ok'
              ? 'bg-accent-soft border-accent/30 text-accent'
              : 'bg-status-failed/10 border-status-failed/30 text-status-failed'
          }`}
        >
          {testResult === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span className="break-words">{testMessage}</span>
        </div>
      )}

      <div className="flex items-center gap-2 pt-1">
        <button className="btn-secondary" onClick={handleTest} disabled={testing}>
          {testing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Testando…
            </>
          ) : (
            'Testar conexão'
          )}
        </button>
        <button className="btn-primary" onClick={handleSave}>
          <Save className="w-4 h-4" />
          {isNew ? 'Adicionar' : 'Salvar'}
        </button>
        <button className="btn-ghost !px-2" onClick={onCancel}>
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}

export default function Settings() {
  const toast = useToast()
  const [instances, setInstances] = useState([])
  const [showAddForm, setShowAddForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [showCreateModal, setShowCreateModal] = useState(false)

  useEffect(() => {
    migrateFromLocalStorage().then(() => refresh())
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function refresh() {
    try {
      setInstances(await getInstances())
    } catch (e) {
      toast.error('Erro ao carregar instâncias: ' + e.message)
    }
  }

  async function handleAdd(form) {
    try {
      await addInstance(form)
      await refresh()
      setShowAddForm(false)
      toast.success(`Instância "${form.name}" adicionada.`)
    } catch (e) {
      toast.error('Erro ao adicionar instância: ' + e.message)
    }
  }

  async function handleEdit(id, form) {
    try {
      await updateInstance(id, form)
      await refresh()
      setEditingId(null)
      toast.success('Instância atualizada.')
    } catch (e) {
      toast.error('Erro ao atualizar instância: ' + e.message)
    }
  }

  function handleDelete(inst) {
    setConfirmDelete(inst)
  }

  async function confirmDeleteInstance() {
    if (!confirmDelete) return
    try {
      await deleteInstance(confirmDelete.id)
      await refresh()
      setConfirmDelete(null)
      toast.success(`Instância "${confirmDelete.name}" removida.`)
    } catch (e) {
      toast.error('Erro ao remover instância: ' + e.message)
    }
  }

  return (
    <>
      <PageHeader
        title="Configurações"
        subtitle="Integrações e preferências do WhatsOp"
      />

      <div className="max-w-2xl space-y-6">
        {/* Evolution API Instances */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-accent-soft flex items-center justify-center">
                <Key className="w-4 h-4 text-accent" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-ink">Evolution API</h3>
                <p className="text-xs text-ink-faint">Instâncias para envio e importação de grupos</p>
              </div>
            </div>
            {!showAddForm && (
              <div className="flex items-center gap-2">
                <button className="btn-secondary !py-1.5 !px-3 text-xs" onClick={() => setShowCreateModal(true)}>
                  <Zap className="w-3.5 h-3.5" />
                  Criar via API
                </button>
                <button className="btn-secondary !py-1.5 !px-3 text-xs" onClick={() => setShowAddForm(true)}>
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar
                </button>
              </div>
            )}
          </div>

          {/* Add form */}
          {showAddForm && (
            <div className="p-4 rounded-lg border border-accent/30 bg-accent-soft/20 mb-4">
              <p className="text-xs font-medium text-ink mb-3">Nova instância</p>
              <InstanceForm
                isNew
                onSave={handleAdd}
                onCancel={() => setShowAddForm(false)}
              />
            </div>
          )}

          {/* Instances list */}
          {instances.length === 0 && !showAddForm ? (
            <div className="text-center py-8">
              <p className="text-sm text-ink-faint mb-1">Nenhuma instância configurada</p>
              <p className="text-xs text-ink-ghost">
                Adicione uma instância para importar grupos e enviar mensagens.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {instances.map((inst) => (
                <div key={inst.id} className="rounded-lg border border-line bg-surface-raised/30">
                  {editingId === inst.id ? (
                    <div className="p-4">
                      <p className="text-xs font-medium text-ink mb-3">Editando: {inst.name}</p>
                      <InstanceForm
                        initial={inst}
                        onSave={(form) => handleEdit(inst.id, form)}
                        onCancel={() => setEditingId(null)}
                      />
                    </div>
                  ) : (
                    <div className="flex items-start gap-3 p-4">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-ink">{inst.name}</p>
                        <p className="text-xs text-ink-ghost font-mono truncate mt-0.5">
                          {inst.baseUrl}/{inst.instance}
                        </p>
                        <p className="text-xs text-ink-ghost mt-0.5">
                          API Key: <span className="font-mono">{'•'.repeat(Math.min(12, inst.apiKey.length))}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          className="btn-ghost !px-2 !py-1.5 text-xs"
                          onClick={() => setEditingId(inst.id)}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          className="btn-ghost !px-2 !py-1.5 text-xs text-ink-faint hover:!text-status-failed"
                          onClick={() => handleDelete(inst)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <CreateInstanceModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreated={refresh}
        existingInstances={instances}
      />

      {/* Delete confirm */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setConfirmDelete(null)} />
          <div className="relative card shadow-pop p-6 max-w-sm w-full animate-scale-in">
            <h3 className="text-base font-semibold text-ink mb-2">Remover instância</h3>
            <p className="text-sm text-ink-faint mb-4">
              Tem certeza que deseja remover <strong>"{confirmDelete.name}"</strong>? Disparos que usam
              essa instância perderão a referência.
            </p>
            <div className="flex gap-2 justify-end">
              <button className="btn-secondary" onClick={() => setConfirmDelete(null)}>
                Cancelar
              </button>
              <button className="btn-primary bg-status-failed border-status-failed hover:bg-status-failed/90" onClick={confirmDeleteInstance}>
                Remover
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
