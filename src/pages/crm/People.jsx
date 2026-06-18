import { useRef, useState } from 'react'
import { Users, Plus, Search, Upload, Pencil, Trash2, Eye, Phone, Mail, Tag, Clock } from 'lucide-react'
import { PageHeader } from '../../components/PageHeader'
import { LoadingState, ErrorState, EmptyState } from '../../components/States'
import { useAsync } from '../../hooks/useAsync'
import ConfirmDialog from '../../components/ConfirmDialog'
import { useToast } from '../../components/Toast'
import { listPeople, deletePerson } from '../../lib/crm'
import PersonForm from './PersonForm'
import PersonDetail from './PersonDetail'
import CsvImport from './CsvImport'

function fmt(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' })
}

export default function People() {
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const people = useAsync(() => listPeople(debouncedSearch), [debouncedSearch])
  const searchTimerRef = useRef(null)

  const [formOpen, setFormOpen] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [detailTarget, setDetailTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [csvOpen, setCsvOpen] = useState(false)

  function handleSearch(val) {
    setSearch(val)
    clearTimeout(searchTimerRef.current)
    searchTimerRef.current = setTimeout(() => setDebouncedSearch(val), 400)
  }

  function refresh() { people.refetch() }

  function openCreate() { setEditTarget(null); setFormOpen(true) }
  function openEdit(p) { setEditTarget(p); setFormOpen(true) }
  function openDetail(p) { setDetailTarget(p) }

  async function handleDelete() {
    try {
      await deletePerson(deleteTarget.id)
      toast.success('Contato excluído.')
      refresh()
      if (detailTarget?.id === deleteTarget.id) setDetailTarget(null)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setDeleteTarget(null)
    }
  }

  const rows = people.data || []

  return (
    <>
      <PageHeader
        title="Contatos"
        subtitle="Gerencie seus leads e contatos do CRM"
        action={
          <div className="flex gap-2">
            <button className="btn-secondary" onClick={() => setCsvOpen(true)}>
              <Upload className="w-4 h-4" /> Importar CSV
            </button>
            <button className="btn-primary" onClick={openCreate}>
              <Plus className="w-4 h-4" /> Novo contato
            </button>
          </div>
        }
      />

      {/* Search */}
      <div className="relative mb-4 max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-ghost pointer-events-none" />
        <input
          type="text"
          placeholder="Buscar por nome, WhatsApp ou e-mail…"
          value={search}
          onChange={e => handleSearch(e.target.value)}
          className="w-full pl-9"
        />
      </div>

      {people.loading ? (
        <LoadingState />
      ) : people.error ? (
        <ErrorState error={people.error} onRetry={refresh} />
      ) : rows.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Users}
            title={debouncedSearch ? 'Nenhum contato encontrado' : 'Sem contatos'}
            message={debouncedSearch ? 'Tente outro termo de busca.' : 'Adicione seu primeiro contato.'}
            action={!debouncedSearch && (
              <button className="btn-primary" onClick={openCreate}>
                <Plus className="w-4 h-4" /> Novo contato
              </button>
            )}
          />
        </div>
      ) : (
        <div className="card overflow-hidden animate-fade-in">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-line">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-ink-faint">Nome</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-ink-faint hidden sm:table-cell">
                    <Phone className="w-3.5 h-3.5 inline mr-1" />WhatsApp
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-ink-faint hidden md:table-cell">
                    <Mail className="w-3.5 h-3.5 inline mr-1" />E-mail
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-ink-faint hidden lg:table-cell">
                    <Tag className="w-3.5 h-3.5 inline mr-1" />Nicho
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-ink-faint hidden xl:table-cell">
                    <Clock className="w-3.5 h-3.5 inline mr-1" />Último contato
                  </th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map(p => (
                  <tr
                    key={p.id}
                    className="hover:bg-surface-hover cursor-pointer transition"
                    onClick={() => openDetail(p)}
                  >
                    <td className="px-4 py-3 font-medium text-ink">{p.full_name}</td>
                    <td className="px-4 py-3 text-ink-muted font-mono text-xs hidden sm:table-cell">
                      {p.whatsapp || '—'}
                    </td>
                    <td className="px-4 py-3 text-ink-muted hidden md:table-cell">
                      {p.email || '—'}
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell">
                      {p.niche ? (
                        <span className="chip px-2 py-0.5 text-xs">{p.niche}</span>
                      ) : <span className="text-ink-ghost">—</span>}
                    </td>
                    <td className="px-4 py-3 text-ink-ghost text-xs hidden xl:table-cell">
                      {fmt(p.last_contact_at)}
                    </td>
                    <td className="px-4 py-3">
                      <div
                        className="flex items-center gap-1 justify-end"
                        onClick={e => e.stopPropagation()}
                      >
                        <button
                          className="btn-ghost !px-2 !py-1.5"
                          title="Ver detalhes"
                          onClick={() => openDetail(p)}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          className="btn-ghost !px-2 !py-1.5"
                          title="Editar"
                          onClick={() => openEdit(p)}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          className="btn-ghost !px-2 !py-1.5 text-status-failed hover:bg-status-failed/10"
                          title="Excluir"
                          onClick={() => setDeleteTarget(p)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2 border-t border-line">
            <p className="text-xs text-ink-ghost">{rows.length} contato(s)</p>
          </div>
        </div>
      )}

      <PersonForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        person={editTarget}
        onSaved={() => { refresh(); setFormOpen(false) }}
      />

      {detailTarget && (
        <PersonDetail
          open={Boolean(detailTarget)}
          onClose={() => setDetailTarget(null)}
          person={detailTarget}
          onEdit={() => { openEdit(detailTarget) }}
          onDeleted={() => { setDetailTarget(null); refresh() }}
        />
      )}

      <CsvImport
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        onImported={refresh}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Excluir contato"
        message={`Tem certeza? "${deleteTarget?.full_name}" será removido de todos os funis automaticamente.`}
        danger
      />
    </>
  )
}
