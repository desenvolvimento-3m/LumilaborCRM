import { useState, useEffect } from 'react'
import { Download, Loader2, AlertCircle, RefreshCw, Settings } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import Modal from '../components/Modal'
import { useToast } from '../components/Toast'
import { fetchEvolutionGroups, getInstances } from '../lib/evolutionApi'
import { createGroup } from '../lib/queries'

export default function EvolutionImportModal({ open, onClose, existingGroups, onImported }) {
  const toast = useToast()
  const navigate = useNavigate()
  const [instances, setInstances] = useState([])
  const [selectedInstanceId, setSelectedInstanceId] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [evolutionGroups, setEvolutionGroups] = useState([])
  const [selected, setSelected] = useState(new Set())
  const [importing, setImporting] = useState(false)

  const existingJids = new Set((existingGroups || []).map((g) => g.whatsapp_id))

  useEffect(() => {
    if (!open) return
    setEvolutionGroups([])
    setSelected(new Set())
    setError(null)
    getInstances().then((inst) => {
      setInstances(inst)
      // Auto-select first instance
      const firstId = inst[0]?.id || ''
      setSelectedInstanceId(firstId)
    }).catch(() => {})
  }, [open])

  // Load groups when instance is selected
  useEffect(() => {
    if (!open || !selectedInstanceId) return
    loadGroups(selectedInstanceId)
  }, [selectedInstanceId, open])

  async function loadGroups(instanceId) {
    setLoading(true)
    setError(null)
    setEvolutionGroups([])
    setSelected(new Set())
    try {
      const data = await fetchEvolutionGroups(instanceId)
      const sorted = [...data].sort((a, b) => {
        const aNew = !existingJids.has(a.id)
        const bNew = !existingJids.has(b.id)
        if (aNew !== bNew) return aNew ? -1 : 1
        return (a.subject || '').localeCompare(b.subject || '', 'pt-BR')
      })
      setEvolutionGroups(sorted)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  function toggleSelect(id) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleAll() {
    const available = evolutionGroups.filter((g) => !existingJids.has(g.id))
    if (selected.size === available.length && available.length > 0) {
      setSelected(new Set())
    } else {
      setSelected(new Set(available.map((g) => g.id)))
    }
  }

  async function handleImport() {
    const toImport = evolutionGroups.filter((g) => selected.has(g.id))
    if (toImport.length === 0) return

    setImporting(true)
    let success = 0
    let failed = 0

    for (const g of toImport) {
      try {
        await createGroup({
          name: g.subject || g.id,
          whatsapp_id: g.id,
          description: g.desc || '',
          active: true,
        })
        success++
      } catch {
        failed++
      }
    }

    setImporting(false)

    if (success > 0) {
      toast.success(`${success} grupo(s) importado(s) com sucesso.`)
      onImported?.()
    }
    if (failed > 0) {
      toast.error(`${failed} grupo(s) já existiam ou falharam ao importar.`)
    }
    if (success > 0) onClose?.()
  }

  const available = evolutionGroups.filter((g) => !existingJids.has(g.id))
  const alreadyCount = evolutionGroups.length - available.length
  const allSelected = available.length > 0 && selected.size === available.length

  const noInstances = instances.length === 0

  return (
    <Modal
      open={open}
      onClose={importing ? undefined : onClose}
      title="Importar grupos da Evolution"
      subtitle="Selecione os grupos que deseja adicionar ao WhatsOp"
      size="lg"
      footer={
        <>
          <button className="btn-secondary" onClick={onClose} disabled={importing}>
            Cancelar
          </button>
          <button
            className="btn-primary"
            onClick={handleImport}
            disabled={importing || selected.size === 0 || noInstances}
          >
            {importing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Importando…
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                {selected.size > 0
                  ? `Importar ${selected.size} grupo${selected.size > 1 ? 's' : ''}`
                  : 'Importar selecionados'}
              </>
            )}
          </button>
        </>
      }
    >
      {noInstances ? (
        <div className="flex items-start gap-3 p-4 rounded-lg bg-status-failed/10 border border-status-failed/30">
          <AlertCircle className="w-5 h-5 text-status-failed shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-status-failed">Nenhuma instância configurada</p>
            <p className="text-xs text-ink-faint mt-1">
              Configure uma instância da Evolution API antes de importar grupos.
            </p>
            <button
              className="btn-ghost !px-2 !py-1 text-xs mt-2"
              onClick={() => { onClose?.(); navigate('/settings') }}
            >
              <Settings className="w-3.5 h-3.5" />
              Ir para Configurações
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Instance selector */}
          {instances.length > 1 && (
            <div className="mb-4">
              <label className="label">Instância</label>
              <select
                className="w-full"
                value={selectedInstanceId}
                onChange={(e) => setSelectedInstanceId(e.target.value)}
                disabled={loading || importing}
              >
                {instances.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name} ({inst.instance})
                  </option>
                ))}
              </select>
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center gap-3 py-14 text-ink-faint">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-sm">Buscando grupos na Evolution API…</span>
            </div>
          ) : error ? (
            <div className="space-y-3">
              <div className="flex items-start gap-3 p-4 rounded-lg bg-status-failed/10 border border-status-failed/30">
                <AlertCircle className="w-5 h-5 text-status-failed shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-status-failed">Erro ao buscar grupos</p>
                  <p className="text-xs text-ink-faint mt-1 break-words">{error}</p>
                </div>
              </div>
              <button className="btn-ghost !px-3 !py-1.5 text-sm" onClick={() => loadGroups(selectedInstanceId)}>
                <RefreshCw className="w-3.5 h-3.5" />
                Tentar novamente
              </button>
            </div>
          ) : evolutionGroups.length === 0 ? (
            <div className="text-center py-12 text-ink-faint text-sm">
              Nenhum grupo encontrado nessa instância.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-ink-faint">
                  {evolutionGroups.length} grupo(s) encontrado(s)
                  {alreadyCount > 0 && ` · ${alreadyCount} já cadastrado(s)`}
                </p>
                {available.length > 0 && (
                  <button className="btn-ghost !px-2 !py-1 text-xs" onClick={toggleAll}>
                    {allSelected ? 'Desmarcar todos' : 'Selecionar todos'}
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                {evolutionGroups.map((g) => {
                  const already = existingJids.has(g.id)
                  const checked = selected.has(g.id)
                  return (
                    <label
                      key={g.id}
                      className={`flex items-start gap-3 p-3 rounded-lg border transition select-none ${
                        already
                          ? 'border-line-soft bg-surface-raised/20 opacity-55 cursor-default'
                          : checked
                          ? 'border-accent bg-accent-soft cursor-pointer'
                          : 'border-line hover:bg-surface-hover cursor-pointer'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={already || checked}
                        disabled={already}
                        onChange={() => !already && toggleSelect(g.id)}
                        className="mt-0.5 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium text-ink truncate">
                            {g.subject || '(sem nome)'}
                          </span>
                          {already && (
                            <span className="chip text-[10px] px-1.5 py-0 bg-surface-raised text-ink-ghost border border-line whitespace-nowrap">
                              Já cadastrado
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-ink-ghost font-mono truncate mt-0.5">{g.id}</p>
                      </div>
                    </label>
                  )
                })}
              </div>
            </div>
          )}
        </>
      )}
    </Modal>
  )
}
