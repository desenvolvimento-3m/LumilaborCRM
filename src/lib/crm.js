import { supabase } from './supabase'

async function getAccountId() {
  const { data: { session } } = await supabase.auth.getSession()
  return session?.user?.id ?? null
}

/** Escape special ILIKE characters in search input */
function sanitizeSearch(input) {
  return input.replace(/[%_\\]/g, '\\$&')
}

function buildPersonPayload(form) {
  return {
    full_name: form.full_name?.trim() || '',
    whatsapp: form.whatsapp?.trim() || null,
    email: form.email?.trim() || null,
    linkedin: form.linkedin?.trim() || null,
    niche: form.niche?.trim() || null,
    last_contact_at: form.last_contact_at || null,
    notes: form.notes?.trim() || null,
    tags: form.tags?.length ? form.tags : null,
  }
}

/* ── People ─────────────────────────────────────────────── */

export async function listPeople(search = '') {
  const accountId = await getAccountId()
  let q = supabase.from('crm_people').select('*').eq('account_id', accountId).order('full_name')
  if (search.trim()) {
    const t = search.trim()
    const s = sanitizeSearch(t)
    q = q.or(`full_name.ilike.%${s}%,whatsapp.ilike.%${s}%,email.ilike.%${s}%`)
  }
  const { data: owned, error } = await q
  if (error) throw error

  // Shared contacts
  const { data: shares } = await supabase
    .from('shares')
    .select('owner_id')
    .eq('resource', 'people')
    .eq('shared_with', accountId)
  if (shares && shares.length > 0) {
    const ownerIds = [...new Set(shares.map(s => s.owner_id))]
    let sq = supabase.from('crm_people').select('*').in('account_id', ownerIds).order('full_name')
    if (search.trim()) {
      const t = search.trim()
      const s = sanitizeSearch(t)
      sq = sq.or(`full_name.ilike.%${s}%,whatsapp.ilike.%${s}%,email.ilike.%${s}%`)
    }
    const { data: sharedPeople } = await sq
    if (sharedPeople) {
      const ownedIds = new Set(owned.map(p => p.id))
      return [...owned, ...sharedPeople.filter(p => !ownedIds.has(p.id)).map(p => ({ ...p, _shared: true }))]
    }
  }
  return owned
}

export async function createPerson(form) {
  const account_id = await getAccountId()
  const { data, error } = await supabase
    .from('crm_people')
    .insert({ account_id, ...buildPersonPayload(form) })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function createPeople(rows) {
  const account_id = await getAccountId()
  const payload = rows.map(r => ({ account_id, ...r }))
  const { data, error } = await supabase.from('crm_people').insert(payload).select()
  if (error) throw error
  return data
}

export async function updatePerson(id, form) {
  const account_id = await getAccountId()
  const { data, error } = await supabase
    .from('crm_people')
    .update(buildPersonPayload(form))
    .eq('id', id)
    .eq('account_id', account_id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deletePerson(id) {
  const account_id = await getAccountId()
  const { error } = await supabase.from('crm_people').delete().eq('id', id).eq('account_id', account_id)
  if (error) throw error
}

export async function getPersonFunnels(personId) {
  const { data, error } = await supabase
    .from('crm_funnel_leads')
    .select(`
      id, funnel_id, stage_id, position, entered_at, notes,
      crm_funnels ( id, name, color ),
      crm_funnel_stages ( id, name, color )
    `)
    .eq('person_id', personId)
  if (error) throw error
  return data
}

/* ── Funnels ─────────────────────────────────────────────── */

export async function listFunnels() {
  const accountId = await getAccountId()
  // Owned funnels
  const { data: owned, error } = await supabase
    .from('crm_funnels_summary')
    .select('*')
    .eq('account_id', accountId)
    .order('created_at', { ascending: false })
  if (error) throw error

  // Shared funnels
  const { data: shares } = await supabase
    .from('shares')
    .select('funnel_id')
    .eq('resource', 'funnel')
    .eq('shared_with', accountId)
  if (shares && shares.length > 0) {
    const ownedIds = new Set(owned.map(f => f.id))
    const sharedIds = shares.map(s => s.funnel_id).filter(id => id && !ownedIds.has(id))
    if (sharedIds.length > 0) {
      const { data: sharedFunnels } = await supabase
        .from('crm_funnels_summary')
        .select('*')
        .in('id', sharedIds)
        .order('created_at', { ascending: false })
      if (sharedFunnels) return [...owned, ...sharedFunnels.map(f => ({ ...f, _shared: true }))]
    }
  }
  return owned
}

export async function getFunnel(id) {
  const account_id = await getAccountId()
  // Try as owner first
  const { data: owned, error: ownErr } = await supabase
    .from('crm_funnels')
    .select('*')
    .eq('id', id)
    .eq('account_id', account_id)
    .maybeSingle()
  if (ownErr) throw ownErr
  if (owned) return owned
  // Fallback: check if user has a share for this funnel before allowing access
  const { data: share } = await supabase
    .from('shares')
    .select('id')
    .eq('resource', 'funnel')
    .eq('funnel_id', id)
    .eq('shared_with', account_id)
    .maybeSingle()
  if (!share) throw new Error('Funil não encontrado.')

  const { data, error } = await supabase
    .from('crm_funnels')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  if (!data) throw new Error('Funil não encontrado.')
  return data
}

export async function createFunnel(funnelData, stages) {
  const account_id = await getAccountId()
  const { data: funnel, error } = await supabase
    .from('crm_funnels')
    .insert({
      account_id,
      name: funnelData.name.trim(),
      description: funnelData.description?.trim() || null,
      color: funnelData.color || '#22c55e',
    })
    .select()
    .single()
  if (error) throw error

  if (stages && stages.length > 0) {
    const stageRows = stages.map((s, i) => ({
      funnel_id: funnel.id,
      account_id,
      name: s.name.trim(),
      color: s.color || '#3b82f6',
      position: i,
    }))
    const { error: stErr } = await supabase.from('crm_funnel_stages').insert(stageRows)
    if (stErr) throw stErr
  }

  return funnel
}

export async function updateFunnel(id, form) {
  const account_id = await getAccountId()
  const { error } = await supabase
    .from('crm_funnels')
    .update({
      name: form.name?.trim(),
      description: form.description?.trim() || null,
      color: form.color || '#22c55e',
    })
    .eq('id', id)
    .eq('account_id', account_id)
  if (error) throw error
}

export async function deleteFunnel(id) {
  const account_id = await getAccountId()
  const { error } = await supabase.from('crm_funnels').delete().eq('id', id).eq('account_id', account_id)
  if (error) throw error
}

/* ── Stages ─────────────────────────────────────────────── */

export async function listStages(funnelId) {
  const { data, error } = await supabase
    .from('crm_funnel_stages')
    .select('*')
    .eq('funnel_id', funnelId)
    .order('position', { ascending: true })
  if (error) throw error
  return data
}

export async function createStage(funnelId, name, color, position) {
  const account_id = await getAccountId()
  const { data, error } = await supabase
    .from('crm_funnel_stages')
    .insert({ funnel_id: funnelId, account_id, name: name.trim(), color: color || '#3b82f6', position })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateStage(id, updates) {
  const account_id = await getAccountId()
  const { error } = await supabase.from('crm_funnel_stages').update(updates).eq('id', id).eq('account_id', account_id)
  if (error) throw error
}

export async function deleteStage(id) {
  const account_id = await getAccountId()
  const { error } = await supabase.from('crm_funnel_stages').delete().eq('id', id).eq('account_id', account_id)
  if (error) throw error
}

export async function reorderStages(stages) {
  const account_id = await getAccountId()
  await Promise.all(
    stages.map((s, i) =>
      supabase.from('crm_funnel_stages').update({ position: i }).eq('id', s.id).eq('account_id', account_id)
    )
  )
}

/* ── Kanban / Leads ─────────────────────────────────────── */

export async function loadKanban(funnelId) {
  const { data, error } = await supabase
    .from('crm_leads_full')
    .select('*')
    .eq('funnel_id', funnelId)
    .order('stage_position', { ascending: true })
    .order('position', { ascending: true })
  if (error) throw error
  return data
}

export async function addLeadToFunnel(funnelId, stageId, personId, position = 0) {
  // Use funnel owner's account_id so shared editors insert under correct owner
  const { data: funnel, error: fErr } = await supabase
    .from('crm_funnels')
    .select('account_id')
    .eq('id', funnelId)
    .single()
  if (fErr) throw fErr
  const { data, error } = await supabase
    .from('crm_funnel_leads')
    .insert({ funnel_id: funnelId, stage_id: stageId, person_id: personId, account_id: funnel.account_id, position })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateLead(id, updates) {
  const { error } = await supabase.from('crm_funnel_leads').update(updates).eq('id', id)
  if (error) throw error
}

export async function removeLeadFromFunnel(funnelId, personId) {
  const account_id = await getAccountId()
  const { error } = await supabase
    .from('crm_funnel_leads')
    .delete()
    .eq('funnel_id', funnelId)
    .eq('person_id', personId)
    .eq('account_id', account_id)
  if (error) throw error
}

export async function persistLeadsOrder(leads) {
  if (!leads || leads.length === 0) return
  await Promise.all(
    leads.map((l, i) =>
      supabase.from('crm_funnel_leads').update({ position: i }).eq('id', l.id)
    )
  )
}
