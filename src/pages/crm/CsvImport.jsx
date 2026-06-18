import { useRef, useState } from 'react'
import Papa from 'papaparse'
import { Upload, AlertTriangle, CheckCircle2, FileText, X } from 'lucide-react'
import Modal from '../../components/Modal'
import { useToast } from '../../components/Toast'
import { useAuth } from '../../contexts/AuthContext'
import { createPeople } from '../../lib/crm'

function parseRow(row) {
  return {
    full_name: (row['nome'] || row['full_name'] || row['name'] || '').trim(),
    whatsapp: (row['whatsapp'] || row['telefone'] || row['phone'] || '').replace(/\D/g, '') || null,
    email: (row['email'] || '').trim() || null,
    linkedin: (row['linkedin'] || '').trim() || null,
    niche: (row['nicho'] || row['ramo'] || row['niche'] || '').trim() || null,
    last_contact_at: (() => {
      const raw = row['ultimo_contato'] || row['last_contact'] || ''
      if (!raw) return null
      const d = new Date(raw)
      return isNaN(d.getTime()) ? null : d.toISOString()
    })(),
    notes: (row['notas'] || row['observacoes'] || row['notes'] || '').trim() || null,
  }
}

export default function CsvImport({ open, onClose, onImported }) {
  const toast = useToast()
  const fileRef = useRef(null)
  const [preview, setPreview] = useState(null) // { rows, invalid }
  const [busy, setBusy] = useState(false)

  function reset() {
    setPreview(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  function handleClose() {
    reset()
    onClose?.()
  }

  function handleFile(e) {
    const file = e.target.files?.[0]
    if (!file) return

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: ({ data }) => {
        const rows = data.map(parseRow).filter(r => r.full_name)
        const invalid = data.filter(r => !parseRow(r).full_name)
        setPreview({ rows, invalid: invalid.length, total: data.length })
      },
      error: (err) => {
        toast.error('Erro ao ler CSV: ' + err.message)
      },
    })
  }

  async function handleImport() {
    if (!preview || preview.rows.length === 0) return
    setBusy(true)
    try {
      await createPeople(preview.rows)
      toast.success(`${preview.rows.length} contato(s) importado(s).`)
      onImported?.()
      handleClose()
    } catch (err) {
      toast.error('Erro na importação: ' + err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={busy ? undefined : handleClose}
      size="lg"
      title="Importar contatos via CSV"
      subtitle="Importe múltiplos contatos de uma vez"
      footer={
        <>
          <button className="btn-secondary" onClick={handleClose} disabled={busy}>Cancelar</button>
          {preview && (
            <button
              className="btn-primary"
              onClick={handleImport}
              disabled={busy || preview.rows.length === 0}
            >
              {busy ? 'Importando…' : `Importar ${preview.rows.length} contato(s)`}
            </button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        {/* Format info */}
        <div className="bg-surface-raised border border-line rounded-lg p-4 space-y-2">
          <p className="text-sm font-medium text-ink">Formato esperado do CSV:</p>
          <p className="text-xs text-ink-faint font-mono">nome, whatsapp, email, linkedin, nicho, ultimo_contato, notas</p>
          <p className="text-xs text-ink-ghost">Apenas <code className="bg-surface px-1 rounded font-mono">nome</code> é obrigatório. Os demais campos são opcionais.</p>
        </div>

        {/* File input */}
        {!preview ? (
          <div
            className="border-2 border-dashed border-line rounded-lg p-8 text-center cursor-pointer hover:border-accent/50 transition"
            onClick={() => fileRef.current?.click()}
          >
            <Upload className="w-8 h-8 text-ink-ghost mx-auto mb-3" />
            <p className="text-sm font-medium text-ink">Clique para selecionar o arquivo</p>
            <p className="text-xs text-ink-faint mt-1">Apenas arquivos .csv</p>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={handleFile}
            />
          </div>
        ) : (
          <div className="space-y-3">
            {/* Summary */}
            <div className="flex items-center gap-4 p-3 bg-surface-raised border border-line rounded-lg">
              <FileText className="w-5 h-5 text-ink-ghost shrink-0" />
              <div className="flex-1">
                <div className="flex gap-4 text-sm">
                  <span className="text-accent font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" />
                    {preview.rows.length} válidos
                  </span>
                  {preview.invalid > 0 && (
                    <span className="text-status-failed">
                      <AlertTriangle className="w-3.5 h-3.5 inline mr-1" />
                      {preview.invalid} sem nome (serão ignorados)
                    </span>
                  )}
                </div>
              </div>
              <button
                className="btn-ghost !px-2 !py-1.5 text-ink-faint"
                onClick={reset}
                title="Trocar arquivo"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Preview table */}
            {preview.rows.length > 0 && (
              <div className="max-h-64 overflow-y-auto rounded-lg border border-line">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-surface border-b border-line">
                    <tr>
                      {['Nome', 'WhatsApp', 'Email', 'Nicho'].map(h => (
                        <th key={h} className="px-3 py-2 text-left font-medium text-ink-faint">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {preview.rows.slice(0, 50).map((r, i) => (
                      <tr key={i} className="hover:bg-surface-hover">
                        <td className="px-3 py-2 text-ink font-medium">{r.full_name}</td>
                        <td className="px-3 py-2 text-ink-muted font-mono">{r.whatsapp || '—'}</td>
                        <td className="px-3 py-2 text-ink-muted">{r.email || '—'}</td>
                        <td className="px-3 py-2 text-ink-muted">{r.niche || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {preview.rows.length > 50 && (
                  <p className="text-xs text-ink-ghost text-center py-2">
                    +{preview.rows.length - 50} mais não exibidos
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  )
}
