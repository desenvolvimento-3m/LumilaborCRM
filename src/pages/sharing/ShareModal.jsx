import { useEffect, useState } from 'react'
import { Copy, Check, Link2, UserPlus, Users, Loader, Trash2, Clock, CheckCircle2, XCircle, AlertCircle } from 'lucide-react'
import Modal from '../../components/Modal'
import { useToast } from '../../components/Toast'
import { createInvite, listMyShares, revokeShare } from '../../lib/sharing'

const PERMISSION_LABELS = {
  viewer: 'Visualizador',
  editor: 'Editor',
}

const STATUS_CONFIG = {
  pending:  { label: 'Aguardando', color: '#eab308', Icon: Clock },
  accepted: { label: 'Ativo',      color: '#22c55e', Icon: CheckCircle2 },
  expired:  { label: 'Expirado',   color: '#71717a', Icon: AlertCircle },
  declined: { label: 'Recusado',   color: '#ef4444', Icon: XCircle },
}

function StatusChip({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.pending
  return (
    <span
      className="chip px-1.5 py-0.5 text-[11px] inline-flex items-center gap-1"
      style={{ color: cfg.color, backgroundColor: `${cfg.color}1a` }}
    >
      <cfg.Icon className="w-3 h-3" />
      {cfg.label}
    </span>
  )
}

function fmt(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' })
}

export default function ShareModal({ open, onClose, resource, funnelId = null, resourceName }) {
  const toast = useToast()
  const [tab, setTab] = useState('invite')
  const [email, setEmail] = useState('')
  const [permission, setPermission] = useState('viewer')
  const [busy, setBusy] = useState(false)
  const [generatedLink, setGeneratedLink] = useState(null)
  const [copied, setCopied] = useState(false)
  const [shares, setShares] = useState([])
  const [loadingShares, setLoadingShares] = useState(false)
  const [revoking, setRevoking] = useState(null)

  async function loadShares() {
    setLoadingShares(true)
    try {
      const data = await listMyShares({ resource, funnelId })
      setShares(data)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoadingShares(false)
    }
  }

  useEffect(() => {
    if (!open) return
    setTab('invite')
    setEmail('')
    setPermission('viewer')
    setGeneratedLink(null)
    loadShares()
  }, [open, resource, funnelId]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (open && tab === 'shares') loadShares()
  }, [tab]) // eslint-disable-line react-hooks/exhaustive-deps

  async function handleCreateInvite() {
    const e = email.trim()
    if (!e) return
    setBusy(true)
    try {
      const { token } = await createInvite({
        email: e,
        resource,
        funnelId: funnelId || null,
        permission,
      })
      const link = `${window.location.origin}/invite?token=${token}`
      setGeneratedLink(link)
      setEmail('')
      toast.success('Convite criado. Copie o link e envie ao convidado.')
      loadShares()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleRevoke(share) {
    setRevoking(share.invite_id || share.share_id)
    try {
      await revokeShare(share.share_id, share.invite_id)
      toast.success('Acesso revogado.')
      loadShares()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setRevoking(null)
    }
  }

  async function copyLink() {
    if (!generatedLink) return
    try {
      await navigator.clipboard.writeText(generatedLink)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Não foi possível copiar o link.')
    }
  }

  const resourceLabel = resource === 'funnel'
    ? `Funil: ${resourceName || ''}`
    : 'Contatos (CRM)'

  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      size="md"
      title="Compartilhar acesso"
      subtitle={resourceLabel}
    >
      {/* Tabs */}
      <div className="flex border-b border-line gap-4 mb-4">
        {[
          { id: 'invite',  label: 'Convidar',           Icon: UserPlus },
          { id: 'shares',  label: 'Compartilhamentos',  Icon: Users },
        ].map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-1.5 pb-2.5 text-sm border-b-2 transition -mb-px ${
              tab === id
                ? 'border-accent text-accent font-medium'
                : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>

      {/* ── Invite tab ─────────────────────────────── */}
      {tab === 'invite' && (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-[1fr_auto] gap-3 items-end">
            <div>
              <label className="label">E-mail do convidado</label>
              <input
                type="email"
                className="w-full"
                placeholder="pessoa@email.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') handleCreateInvite() }}
                autoFocus
              />
            </div>
            <div>
              <label className="label">Permissão</label>
              <select
                className="w-full"
                value={permission}
                onChange={e => setPermission(e.target.value)}
              >
                <option value="viewer">Visualizador</option>
                <option value="editor">Editor</option>
              </select>
            </div>
          </div>

          <div className="text-xs text-ink-ghost bg-surface-raised border border-line rounded-lg px-3 py-2.5 space-y-0.5">
            <p><span className="font-medium text-ink-faint">Visualizador</span> — pode ver dados, mas não editar ou excluir.</p>
            <p><span className="font-medium text-ink-faint">Editor</span> — pode criar, editar e mover itens.</p>
          </div>

          <button
            className="btn-primary w-full justify-center"
            onClick={handleCreateInvite}
            disabled={busy || !email.trim()}
          >
            {busy ? (
              <><Loader className="w-4 h-4 animate-spin" /> Gerando link…</>
            ) : (
              <><Link2 className="w-4 h-4" /> Gerar link de convite</>
            )}
          </button>

          {generatedLink && (
            <div className="bg-accent-soft border border-accent/20 rounded-lg p-3 space-y-2">
              <p className="text-xs font-medium text-accent flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" /> Link gerado com sucesso!
              </p>
              <div className="flex items-center gap-2">
                <code className="text-[11px] text-ink-muted break-all flex-1 bg-surface rounded px-2 py-1.5 border border-line font-mono">
                  {generatedLink}
                </code>
                <button
                  className="btn-ghost !px-2 !py-1.5 shrink-0"
                  onClick={copyLink}
                  title="Copiar link"
                >
                  {copied
                    ? <Check className="w-3.5 h-3.5 text-accent" />
                    : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-[11px] text-ink-ghost">
                Envie este link ao convidado via WhatsApp, e-mail ou qualquer outro canal.
                O link expira em 7 dias.
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── Shares tab ─────────────────────────────── */}
      {tab === 'shares' && (
        <div>
          {loadingShares ? (
            <div className="flex items-center justify-center py-10 text-ink-ghost">
              <Loader className="w-5 h-5 animate-spin" />
            </div>
          ) : shares.length === 0 ? (
            <div className="text-center py-10">
              <Users className="w-8 h-8 text-ink-ghost mx-auto mb-2" />
              <p className="text-sm text-ink-faint">Nenhum compartilhamento criado ainda.</p>
            </div>
          ) : (
            <div className="divide-y divide-line">
              {shares.map((s, i) => (
                <div key={s.invite_id || i} className="flex items-center gap-3 py-3">
                  {/* Avatar */}
                  <div className="w-8 h-8 rounded-full bg-surface-raised border border-line flex items-center justify-center shrink-0">
                    <span className="text-xs font-medium text-ink-faint">
                      {(s.invited_name || s.invited_email || '?').charAt(0).toUpperCase()}
                    </span>
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    {s.invited_name && (
                      <p className="text-sm font-medium text-ink truncate">{s.invited_name}</p>
                    )}
                    <p className="text-xs text-ink-faint truncate">{s.invited_email}</p>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <span className="chip px-1.5 py-0 text-[10px] text-ink-ghost">
                        {PERMISSION_LABELS[s.permission] || s.permission}
                      </span>
                      <StatusChip status={s.status} />
                      {s.status === 'pending' && s.expires_at && (
                        <span className="text-[10px] text-ink-ghost">
                          expira {fmt(s.expires_at)}
                        </span>
                      )}
                      {s.status === 'accepted' && s.accepted_at && (
                        <span className="text-[10px] text-ink-ghost">
                          desde {fmt(s.accepted_at)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Revoke */}
                  {['pending', 'accepted'].includes(s.status) && (
                    <button
                      className="btn-ghost !px-2 !py-1.5 text-status-failed hover:bg-status-failed/10 shrink-0"
                      title="Revogar acesso"
                      onClick={() => handleRevoke(s)}
                      disabled={revoking === (s.invite_id || s.share_id)}
                    >
                      {revoking === (s.invite_id || s.share_id)
                        ? <Loader className="w-3.5 h-3.5 animate-spin" />
                        : <Trash2 className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}
