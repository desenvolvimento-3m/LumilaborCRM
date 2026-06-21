import { supabase } from './supabase'

async function getAccountId() {
  const { data: { session } } = await supabase.auth.getSession()
  return session?.user?.id ?? null
}

function buildPayload(form, account_id) {
  const base = {
    name: form.name.trim(),
    description: form.description?.trim() || null,
    message_type: form.message_type,
    timezone: 'America/Sao_Paulo',
    evolution_instance_id: form.evolution_instance_id || null,
  }
  if (account_id) base.account_id = account_id

  switch (form.message_type) {
    case 'text':
      return { ...base, content: form.content?.trim() }
    case 'image':
    case 'video':
      return { ...base, media_url: form.media_url?.trim(), content: form.content?.trim() || null }
    case 'audio':
      return { ...base, media_url: form.media_url?.trim() }
    case 'document':
      return {
        ...base,
        media_url: form.media_url?.trim(),
        media_filename: form.media_filename?.trim() || null,
        content: form.content?.trim() || null,
      }
    case 'poll':
      return {
        ...base,
        poll_question: form.poll_question?.trim(),
        poll_options: (form.poll_options || []).map((o) => o.trim()).filter(Boolean),
        poll_multiple: !!form.poll_multiple,
      }
    default:
      return base
  }
}

/* ── Campaigns ──────────────────────────────────────────────── */

export async function listCampaigns() {
  const accountId = await getAccountId()
  const { data, error } = await supabase
    .from('campaigns_progress')
    .select('*')
    .eq('account_id', accountId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export async function createCampaign(form) {
  const account_id = await getAccountId()
  const { data, error } = await supabase
    .from('campaigns')
    .insert({ ...buildPayload(form, account_id), status: 'draft' })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateCampaign(id, form) {
  const account_id = await getAccountId()
  const payload = buildPayload(form)
  const { data, error } = await supabase
    .from('campaigns')
    .update(payload)
    .eq('id', id)
    .eq('account_id', account_id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function setCampaignStatus(id, status, extra = {}) {
  const account_id = await getAccountId()
  const { error } = await supabase
    .from('campaigns')
    .update({ status, ...extra })
    .eq('id', id)
    .eq('account_id', account_id)
  if (error) throw error
}

export async function deleteCampaign(id) {
  const account_id = await getAccountId()
  const { error } = await supabase.from('campaigns').delete().eq('id', id).eq('account_id', account_id)
  if (error) throw error
}

/* ── Contacts ───────────────────────────────────────────────── */

export async function addContacts(campaignId, contacts) {
  const account_id = await getAccountId()
  const rows = contacts.map((c) => ({
    campaign_id: campaignId,
    account_id,
    phone: c.phone,
    name: c.name || null,
  }))
  const { error } = await supabase.from('campaign_contacts').insert(rows)
  if (error) throw error
}

export async function listContacts(campaignId) {
  const { data, error } = await supabase
    .from('campaign_contacts')
    .select('*')
    .eq('campaign_id', campaignId)
    .order('created_at')
  if (error) throw error
  return data
}

export async function updateContactStatus(id, status, extra = {}) {
  const account_id = await getAccountId()
  const { error } = await supabase
    .from('campaign_contacts')
    .update({ status, ...extra })
    .eq('id', id)
    .eq('account_id', account_id)
  if (error) throw error
}

/* ── Executions ─────────────────────────────────────────────── */

export async function listExecutions(campaignId) {
  const { data, error } = await supabase
    .from('campaign_executions')
    .select('*')
    .eq('campaign_id', campaignId)
    .order('started_at', { ascending: false })
  if (error) throw error
  return data
}

export async function createExecution(campaignId, triggeredBy = 'manual') {
  const account_id = await getAccountId()
  const { data, error } = await supabase
    .from('campaign_executions')
    .insert({ campaign_id: campaignId, account_id, triggered_by: triggeredBy, status: 'running' })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function finishExecution(executionId, stats) {
  const account_id = await getAccountId()
  const { error } = await supabase
    .from('campaign_executions')
    .update({ status: 'completed', completed_at: new Date().toISOString(), ...stats })
    .eq('id', executionId)
    .eq('account_id', account_id)
  if (error) throw error
}

/* ── Phone parser ───────────────────────────────────────────── */

/**
 * Parse a freeform text block into contact objects.
 * Accepts: one contact per line, with optional name.
 * Formats: "5598999999999", "5598999999999,João", "João,5598999999999",
 *          "+55 98 99999-9999", CSV with header (skipped if no digits).
 * Returns { contacts: [{phone, name}], failed: [string] }
 */
export function parseContacts(rawText) {
  const seen = new Set()
  const contacts = []
  const failed = []

  for (const rawLine of rawText.split('\n')) {
    const line = rawLine.trim()
    if (!line) continue

    // Split by comma or tab for CSV-style input
    const parts = line.split(/[,\t]/).map((p) => p.trim())

    let phone = null
    const nameParts = []

    for (const part of parts) {
      const digits = part.replace(/\D/g, '')
      if (!phone && digits.length >= 8) {
        phone = digits
      } else if (part && isNaN(Number(part.replace(/\D/g, '')))) {
        nameParts.push(part)
      } else if (part && !phone) {
        nameParts.push(part)
      }
    }

    if (!phone) {
      // Skip header lines or unparseable lines (but don't add 1-2 char lines as errors)
      if (line.length > 3) failed.push(line)
      continue
    }
    if (seen.has(phone)) continue
    seen.add(phone)
    contacts.push({ phone, name: nameParts.join(' ').trim() || null })
  }

  return { contacts, failed }
}

/** Validate campaign form. Returns object with field → error string. */
export function validateCampaign(form, contacts) {
  const errors = {}
  if (!form.name?.trim()) errors.name = 'Nome é obrigatório.'
  if (!form.evolution_instance_id) errors.evolution_instance_id = 'Selecione uma instância.'

  switch (form.message_type) {
    case 'text':
      if (!form.content?.trim()) errors.content = 'Texto é obrigatório.'
      break
    case 'image':
    case 'video':
    case 'audio':
    case 'document':
      if (!form.media_url?.trim()) errors.media_url = 'URL da mídia é obrigatória.'
      break
    case 'poll':
      if (!form.poll_question?.trim()) errors.poll_question = 'Pergunta é obrigatória.'
      const validOpts = (form.poll_options || []).filter((o) => o.trim())
      if (validOpts.length < 2) errors.poll_options = 'Mínimo 2 opções preenchidas.'
      break
  }

  if (contacts !== undefined && contacts.length === 0) {
    errors.contacts = 'Adicione pelo menos 1 contato.'
  }

  return errors
}
