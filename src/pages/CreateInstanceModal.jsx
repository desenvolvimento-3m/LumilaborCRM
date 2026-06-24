import { useState, useEffect, useRef, useCallback } from 'react'
import { Loader2, CheckCircle2, AlertCircle, ChevronDown } from 'lucide-react'
import Modal from '../components/Modal'
import { useToast } from '../components/Toast'
import {
  createRemoteInstance,
  checkConnectionState,
  addInstance,
} from '../lib/evolutionApi'

const POLL_INTERVAL = 3000

export default function CreateInstanceModal({ open, onClose, onCreated, existingInstances = [] }) {
  const toast = useToast()
  const hasExisting = existingInstances.length > 0

  const [step, setStep] = useState(1)
  const [selectedId, setSelectedId] = useState('')
  const [form, setForm] = useState({ baseUrl: '', apiKey: '', instanceName: '', nickname: '' })
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [qrBase64, setQrBase64] = useState(null)
  const [pairingCode, setPairingCode] = useState(null)
  const [connectionError, setConnectionError] = useState(null)
  const pollRef = useRef(null)

  const set = (k, v) => {
    setForm(f => ({ ...f, [k]: v }))
    setErrors(e => ({ ...e, [k]: undefined }))
  }

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current)
      pollRef.current = null
    }
  }, [])

  // Auto-select first instance when opening with existing instances
  useEffect(() => {
    if (open && hasExisting) {
      const first = existingInstances[0]
      setSelectedId(first.id)
      setForm(f => ({ ...f, baseUrl: first.baseUrl, apiKey: first.apiKey }))
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) {
      stopPolling()
      setStep(1)
      setSelectedId('')
      setForm({ baseUrl: '', apiKey: '', instanceName: '', nickname: '' })
      setShowAdvanced(false)
      setErrors({})
      setQrBase64(null)
      setPairingCode(null)
      setConnectionError(null)
      setSubmitting(false)
    }
  }, [open, stopPolling])

  useEffect(() => () => stopPolling(), [stopPolling])

  function handleSelectInstance(id) {
    setSelectedId(id)
    const inst = existingInstances.find(i => i.id === id)
    if (inst) setForm(f => ({ ...f, baseUrl: inst.baseUrl, apiKey: inst.apiKey }))
  }

  function validate() {
    const e = {}
    if (!form.baseUrl.trim()) e.baseUrl = 'Informe a URL base'
    if (!form.apiKey.trim()) e.apiKey = 'Informe a API Key'
    if (!form.instanceName.trim()) e.instanceName = 'Informe o nome da instância'
    if (!form.nickname.trim()) e.nickname = 'Informe um apelido'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function handleCreate() {
    if (!validate()) return
    setSubmitting(true)
    setConnectionError(null)
    try {
      const res = await createRemoteInstance({
        baseUrl: form.baseUrl,
        apiKey: form.apiKey,
        instanceName: form.instanceName,
      })

      const qr = res?.qrcode?.base64 || res?.base64 || res?.qr || null
      const code = res?.qrcode?.pairingCode || res?.pairingCode || null
      setQrBase64(qr)
      setPairingCode(code)
      setStep(2)
      startPolling()
    } catch (e) {
      toast.error('Erro ao criar instância: ' + e.message)
    } finally {
      setSubmitting(false)
    }
  }

  function startPolling() {
    stopPolling()
    pollRef.current = setInterval(async () => {
      try {
        const res = await checkConnectionState({
          baseUrl: form.baseUrl,
          apiKey: form.apiKey,
          instanceName: form.instanceName,
        })
        const state = res?.instance?.state || res?.state || ''
        if (state === 'open') {
          stopPolling()
          await saveInstance()
        }
      } catch {
        // keep polling on transient errors
      }
    }, POLL_INTERVAL)
  }

  async function saveInstance() {
    try {
      await addInstance({
        name: form.nickname,
        instance: form.instanceName,
        baseUrl: form.baseUrl,
        apiKey: form.apiKey,
      })
      setStep(3)
      toast.success(`Instância "${form.nickname}" conectada e salva!`)
      setTimeout(() => {
        onCreated?.()
        onClose?.()
      }, 1200)
    } catch (e) {
      setConnectionError('Conectou mas erro ao salvar: ' + e.message)
    }
  }

  function handleClose() {
    stopPolling()
    onClose?.()
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Criar instância via API"
      subtitle={hasExisting
        ? 'Crie uma nova instância usando seu servidor Evolution existente'
        : 'Conecte seu primeiro servidor Evolution'
      }
      size="md"
    >
      {step === 1 && (
        <div className="space-y-4">
          {/* If existing instances: select server, hide URL/key */}
          {hasExisting ? (
            <>
              <div>
                <label className="label">Servidor Evolution</label>
                <div className="relative">
                  <select
                    className="w-full appearance-none pr-8"
                    value={selectedId}
                    onChange={e => handleSelectInstance(e.target.value)}
                  >
                    {existingInstances.map(inst => (
                      <option key={inst.id} value={inst.id}>{inst.name} — {inst.baseUrl}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-ghost pointer-events-none" />
                </div>
                <p className="text-xs text-ink-ghost mt-1">URL e API Key serão reutilizadas deste servidor</p>
              </div>

              <button
                type="button"
                className="text-xs text-ink-ghost hover:text-ink-faint transition-colors"
                onClick={() => setShowAdvanced(!showAdvanced)}
              >
                {showAdvanced ? '▾ Ocultar URL/API Key' : '▸ Usar outro servidor (avançado)'}
              </button>

              {showAdvanced && (
                <div className="space-y-3 pl-3 border-l-2 border-line">
                  <div>
                    <label className="label">URL base</label>
                    <input
                      className={`w-full ${errors.baseUrl ? 'border-status-failed' : ''}`}
                      placeholder="https://sua-evolution.exemplo.com"
                      value={form.baseUrl}
                      onChange={e => set('baseUrl', e.target.value)}
                    />
                    {errors.baseUrl && <p className="text-xs text-status-failed mt-1">{errors.baseUrl}</p>}
                  </div>
                  <div>
                    <label className="label">API Key</label>
                    <input
                      className={`w-full font-mono text-xs ${errors.apiKey ? 'border-status-failed' : ''}`}
                      type="password"
                      value={form.apiKey}
                      onChange={e => set('apiKey', e.target.value)}
                    />
                    {errors.apiKey && <p className="text-xs text-status-failed mt-1">{errors.apiKey}</p>}
                  </div>
                </div>
              )}
            </>
          ) : (
            /* No existing instances: show full form */
            <>
              <div>
                <label className="label">URL base</label>
                <input
                  className={`w-full ${errors.baseUrl ? 'border-status-failed' : ''}`}
                  placeholder="https://sua-evolution.exemplo.com"
                  value={form.baseUrl}
                  onChange={e => set('baseUrl', e.target.value)}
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
                  onChange={e => set('apiKey', e.target.value)}
                />
                {errors.apiKey && <p className="text-xs text-status-failed mt-1">{errors.apiKey}</p>}
              </div>
            </>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Nome da instância (Evolution)</label>
              <input
                className={`w-full font-mono text-xs ${errors.instanceName ? 'border-status-failed' : ''}`}
                placeholder="minha_instancia"
                value={form.instanceName}
                onChange={e => set('instanceName', e.target.value)}
              />
              {errors.instanceName && <p className="text-xs text-status-failed mt-1">{errors.instanceName}</p>}
            </div>
            <div>
              <label className="label">Apelido (exibição)</label>
              <input
                className={`w-full ${errors.nickname ? 'border-status-failed' : ''}`}
                placeholder="Ex: WhatsApp Vendas"
                value={form.nickname}
                onChange={e => set('nickname', e.target.value)}
              />
              {errors.nickname && <p className="text-xs text-status-failed mt-1">{errors.nickname}</p>}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button className="btn-secondary" onClick={handleClose}>Cancelar</button>
            <button className="btn-primary" onClick={handleCreate} disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Criando…
                </>
              ) : (
                'Criar instância'
              )}
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="flex flex-col items-center gap-4 py-4">
          <p className="text-sm text-ink-faint text-center">
            Escaneie o QR Code no WhatsApp para conectar
          </p>

          {qrBase64 ? (
            <div className="bg-white p-4 rounded-xl">
              <img
                src={qrBase64.startsWith('data:') ? qrBase64 : `data:image/png;base64,${qrBase64}`}
                alt="QR Code"
                className="w-64 h-64"
              />
            </div>
          ) : (
            <div className="w-64 h-64 bg-surface-raised rounded-xl flex items-center justify-center">
              <p className="text-xs text-ink-ghost">QR Code não disponível</p>
            </div>
          )}

          {pairingCode && (
            <div className="text-center">
              <p className="text-xs text-ink-ghost">Código de pareamento:</p>
              <p className="font-mono text-lg font-bold text-accent tracking-widest">{pairingCode}</p>
            </div>
          )}

          <div className="flex items-center gap-2 text-xs text-ink-faint">
            <Loader2 className="w-4 h-4 animate-spin text-accent" />
            Aguardando conexão…
          </div>

          {connectionError && (
            <div className="flex items-start gap-2 p-3 rounded-lg text-xs border bg-status-failed/10 border-status-failed/30 text-status-failed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{connectionError}</span>
            </div>
          )}

          <button className="btn-ghost text-xs mt-2" onClick={handleClose}>
            Cancelar
          </button>
        </div>
      )}

      {step === 3 && (
        <div className="flex flex-col items-center gap-3 py-8">
          <CheckCircle2 className="w-12 h-12 text-accent" />
          <p className="text-sm font-medium text-ink">Instância conectada!</p>
          <p className="text-xs text-ink-faint">Salvando e fechando…</p>
        </div>
      )}
    </Modal>
  )
}
