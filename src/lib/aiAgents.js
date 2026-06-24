import { supabase } from './supabase'

async function getAccountId() {
  const { data: { session } } = await supabase.auth.getSession()
  return session?.user?.id ?? null
}

/* ── Agents ─────────────────────────────────────────────────── */

export async function listAgents() {
  const accountId = await getAccountId()
  const { data, error } = await supabase
    .from('ai_agents')
    .select('*, evolution_instances(name, instance)')
    .eq('account_id', accountId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data || []
}

export async function createAgent(form) {
  const account_id = await getAccountId()
  const { data, error } = await supabase
    .from('ai_agents')
    .insert({
      account_id,
      name: form.name.trim(),
      client_name: form.client_name?.trim() || null,
      description: form.description?.trim() || null,
      system_prompt: form.system_prompt || '',
      evolution_instance_id: form.evolution_instance_id || null,
      n8n_base_url: form.n8n_base_url?.trim() || null,
      model: form.model || 'gpt-4.1',
      active: form.active ?? true,
    })
    .select('*, evolution_instances(name, instance)')
    .single()
  if (error) throw error
  return data
}

export async function updateAgent(id, form) {
  const { data, error } = await supabase
    .from('ai_agents')
    .update({
      name: form.name.trim(),
      client_name: form.client_name?.trim() || null,
      description: form.description?.trim() || null,
      system_prompt: form.system_prompt || '',
      evolution_instance_id: form.evolution_instance_id || null,
      n8n_base_url: form.n8n_base_url?.trim() || null,
      model: form.model || 'gpt-4.1',
      active: form.active ?? true,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select('*, evolution_instances(name, instance)')
    .single()
  if (error) throw error
  return data
}

export async function setAgentActive(id, active) {
  const { error } = await supabase
    .from('ai_agents')
    .update({ active, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

export async function deleteAgent(id) {
  const { error } = await supabase.from('ai_agents').delete().eq('id', id)
  if (error) throw error
}

/* ── Conversations ──────────────────────────────────────────── */

export async function listConversations(agentId, { search = '' } = {}) {
  let q = supabase
    .from('ai_conversations')
    .select('*')
    .eq('agent_id', agentId)
    .order('last_message_at', { ascending: false, nullsFirst: false })

  if (search.trim()) {
    const s = sanitizeSearch(search.trim())
    q = q.or(`phone.ilike.%${s}%,contact_name.ilike.%${s}%`)
  }

  const { data, error } = await q
  if (error) throw error

  const convs = data || []

  // Cross-reference phones with CRM people to show registered name
  const phones = convs.map(c => c.phone).filter(Boolean)
  if (phones.length > 0) {
    const { data: people } = await supabase
      .from('crm_people')
      .select('full_name, whatsapp')
      .in('whatsapp', phones)
    const nameByPhone = Object.fromEntries((people || []).map(p => [p.whatsapp, p.full_name]))
    return convs.map(c => ({ ...c, crm_name: nameByPhone[c.phone] || null }))
  }

  return convs
}

/* ── Follow-ups ─────────────────────────────────────────────── */

export async function listFollowups(agentId, { status = '' } = {}) {
  let q = supabase
    .from('ai_followups')
    .select('*')
    .eq('agent_id', agentId)
    .order('scheduled_at')

  if (status) q = q.eq('status', status)

  const { data, error } = await q
  if (error) throw error
  return data || []
}

export async function createFollowup(agentId, { phone, contact_name, message, scheduled_at }) {
  const account_id = await getAccountId()
  const { data, error } = await supabase
    .from('ai_followups')
    .insert({
      agent_id: agentId,
      account_id,
      phone: phone.trim(),
      contact_name: contact_name?.trim() || null,
      message,
      scheduled_at,
      status: 'pending',
    })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function cancelFollowup(id) {
  const { error } = await supabase
    .from('ai_followups')
    .update({ status: 'cancelled' })
    .eq('id', id)
  if (error) throw error
}

export async function updateFollowup(id, { message, scheduled_at }) {
  const { error } = await supabase
    .from('ai_followups')
    .update({ message, scheduled_at })
    .eq('id', id)
  if (error) throw error
}

/* ── Messages ───────────────────────────────────────────────── */

export async function listMessages(conversationId) {
  const { data, error } = await supabase
    .from('ai_messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return data || []
}

/* ── Conversation AI toggle ─────────────────────────────────── */

export async function getConvAiStatus(agentId, phone) {
  const { data, error } = await supabase
    .from('ai_conversations')
    .select('is_on')
    .eq('agent_id', agentId)
    .eq('phone', phone)
    .maybeSingle()
  if (error) throw error
  // null row = never interacted → treat as true (n8n default)
  return data?.is_on ?? true
}

export async function setConvAiStatus(agentId, phone, isOn) {
  const { error } = await supabase
    .from('ai_conversations')
    .update({ is_on: isOn })
    .eq('agent_id', agentId)
    .eq('phone', phone)
  if (error) throw error
}

/* ── Dashboard stats ───────────────────────────────────────── */

export async function getDailyConversationStats() {
  const accountId = await getAccountId()
  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)
  const iso = todayStart.toISOString()

  // All agents for this account
  const { data: agents, error: aErr } = await supabase
    .from('ai_agents')
    .select('id, name')
    .eq('account_id', accountId)
  if (aErr) throw aErr
  if (!agents?.length) return { conversations: [], newContacts: 0, totalMessages: 0, escalated: 0 }

  const agentIds = agents.map(a => a.id)
  const agentMap = Object.fromEntries(agents.map(a => [a.id, a.name]))

  const { data: convs, error: cErr } = await supabase
    .from('ai_conversations')
    .select('*')
    .in('agent_id', agentIds)
    .gte('created_at', iso)
    .order('last_message_at', { ascending: false, nullsFirst: false })
  if (cErr) throw cErr

  const conversations = (convs || []).map(c => ({
    ...c,
    agent_name: agentMap[c.agent_id] || '—',
  }))

  return {
    conversations,
    newContacts: conversations.filter(c => c.is_new_contact).length,
    totalMessages: conversations.reduce((s, c) => s + (c.message_count || 0), 0),
    escalated: conversations.filter(c => c.status === 'escalated').length,
  }
}

/* ── Helpers ────────────────────────────────────────────────── */

/** Escape special ILIKE characters in search input */
function sanitizeSearch(input) {
  return input.replace(/[%_\\]/g, '\\$&')
}

/** Validate that a URL uses http/https protocol */
function validateUrl(url) {
  try {
    const parsed = new URL(url)
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new Error('URL deve usar protocolo http:// ou https://')
    }
    return parsed.href
  } catch (e) {
    if (e.message.includes('protocolo')) throw e
    throw new Error('URL inválida. Verifique o formato (ex: https://api.exemplo.com)')
  }
}

export function getWebhookUrl(agent) {
  if (!agent?.n8n_base_url || !agent?.id) return null
  const base = validateUrl(agent.n8n_base_url)
  return `${base.replace(/\/$/, '')}/webhook/ai-agent?agent=${agent.id}`
}
