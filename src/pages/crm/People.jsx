import { useEffect, useMemo, useRef, useState } from 'react'
import { Users, Plus, Search, Upload, Pencil, Trash2, Eye, Phone, Mail, Tag, Clock, Share2 } from 'lucide-react'
import { PageHeader } from '../../components/PageHeader'
import { LoadingState, ErrorState, EmptyState } from '../../components/States'
import { useAsync } from '../../hooks/useAsync'
import ConfirmDialog from '../../components/ConfirmDialog'
import { useToast } from '../../components/Toast'
import { listPeople, deletePerson } from '../../lib/crm'
import PersonForm from './PersonForm'
import PersonDetail from './PersonDetail'
import CsvImport from './CsvImport'
import ShareModal from '../sharing/ShareModal'

function fmt(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' })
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
  const [tagFilter, setTagFilter] = useState(null)
  const [shareOpen, setShareOpen] = useState(false)

  // Cleanup debounce timer on unmount
  useEffect(() => {
    return () => clearTimeout(searchTimerRef.current)
  }, [])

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

  // Unique tags across all loaded contacts (sorted alphabetically)
  const allTags = useMemo(() => {
    const s = new Set()
    rows.forEach(p => (p.tags || []).forEach(t => s.add(t)))
    return [...s].sort()
  }, [rows])

  // Apply tag filter on top of search results
  const filtered = tagFilter ? rows.filter(p => (p.tags || []).includes(tagFilter)) : rows

  return (
    <>
      <PageHeader
        title="Contatos"
        subtitle="Gerencie seus leads e contatos do CRM"
        action={
          <div className="flex gap-2">
            <button className="btn-ghost !px-2.5 !py-1.5" onClick={() => setShareOpen(true)} title="Compartilhar acesso aos contatos">
              <Share2 className="w-4 h-4" />
            </button>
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
      <div className="relative mb-3 max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-ghost pointer-events-none" />
        <input
          type="text"
          placeholder="Buscar por nome, WhatsApp ou e-mail…"
          value={search}
          onChange={e => handleSearch(e.target.value)}
          className="w-full pl-9"
        />
      </div>

      {/* Tag filter */}
      {!people.loading && !people.error && allTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 mb-4">
          <Tag className="w-3.5 h-3.5 text-ink-ghost shrink-0" />
          <span className="text-xs text-ink-ghost mr-1">Etiqueta:</span>
          {allTags.map(tag => (
            <button
              key={tag}
              onClick={() => setTagFilter(tagFilter === tag ? null : tag)}
              className={`chip px-2 py-0.5 text-xs transition-opacity ${tagFilter === tag ? 'ring-1 ring-offset-1 ring-offset-surface ring-white/30' : tagFilter ? 'opacity-40' : ''}`}
              style={tagStyle(tag)}
            >
              {tag}
            </button>
          ))}
          {tagFilter && (
            <button
              className="text-xs text-ink-ghost hover:text-ink ml-1 transition-colors"
              onClick={() => setTagFilter(null)}
            >
              ✕ Limpar
            </button>
          )}
        </div>
      )}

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
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-sm text-ink-faint">
                      Nenhum contato com a etiqueta "{tagFilter}".
                      <button className="ml-2 text-accent hover:underline text-xs" onClick={() => setTagFilter(null)}>
                        Limpar filtro
                      </button>
                    </td>
                  </tr>
                ) : (
                  filtered.map(p => (
                    <tr
                      key={p.id}
                      className={`hover:bg-surface-hover cursor-pointer transition ${p._shared ? 'shadow-[inset_3px_0_0_rgba(59,130,246,0.4)]' : ''}`}
                      onClick={() => openDetail(p)}
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink">{p.full_name}</p>
                        {p.tags?.length > 0 && (
                          <div
                            className="flex flex-wrap gap-1 mt-1"
                            onClick={e => e.stopPropagation()}
                          >
                            {p.tags.map(tag => (
                              <button
                                key={tag}
                                className="chip px-1.5 py-0 text-[10px] transition-opacity hover:opacity-80"
                                style={tagStyle(tag)}
                                onClick={() => setTagFilter(tag === tagFilter ? null : tag)}
                                title={tag === tagFilter ? 'Remover filtro' : `Filtrar por "${tag}"`}
                              >
                                {tag}
                              </button>
                            ))}
                          </div>
                        )}
                      </td>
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
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2 border-t border-line">
            <p className="text-xs text-ink-ghost">
              {tagFilter ? `${filtered.length} de ${rows.length} contato(s)` : `${rows.length} contato(s)`}
            </p>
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

      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        resource="people"
        resourceName="Contatos (CRM)"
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
