import { supabase } from './supabase'

async function getAccountId() {
  const { data: { session } } = await supabase.auth.getSession()
  return session?.user?.id ?? null
}

export async function listAllFollowups({ status = '' } = {}) {
  let q = supabase
    .from('ai_followups')
    .select('*, ai_agents(name)')
    .order('scheduled_at')

  if (status) q = q.eq('status', status)

  const { data, error } = await q
  if (error) throw error
  return data || []
}

export async function createStandaloneFollowup({ phone, contact_name, message, scheduled_at, evolution_instance_id }) {
  const account_id = await getAccountId()
  const { data, error } = await supabase
    .from('ai_followups')
    .insert({
      account_id,
      agent_id: null,
      phone: phone.trim(),
      contact_name: contact_name?.trim() || null,
      message,
      scheduled_at,
      evolution_instance_id,
      status: 'pending',
    })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateFollowup(id, { message, scheduled_at }) {
  const { error } = await supabase
    .from('ai_followups')
    .update({ message, scheduled_at })
    .eq('id', id)
  if (error) throw error
}

export async function cancelFollowup(id) {
  const { error } = await supabase
    .from('ai_followups')
    .update({ status: 'cancelled' })
    .eq('id', id)
  if (error) throw error
}
