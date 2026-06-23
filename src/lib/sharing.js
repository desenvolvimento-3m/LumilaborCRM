import { supabase } from './supabase'

async function getAccountId() {
  const { data: { session } } = await supabase.auth.getSession()
  return session?.user?.id ?? null
}

// Cria um convite — retorna { id, token }
export async function createInvite({ email, resource, funnelId = null, permission }) {
  const owner_id = await getAccountId()
  const { data, error } = await supabase
    .from('invites')
    .insert({
      owner_id,
      invited_email: email,
      resource,
      funnel_id: funnelId || null,
      permission,
    })
    .select('id, token')
    .single()
  if (error) throw error
  return data
}

// Lista compartilhamentos que EU criei (view meus_compartilhamentos)
export async function listMyShares({ resource = null, funnelId = null } = {}) {
  const owner_id = await getAccountId()
  let q = supabase
    .from('meus_compartilhamentos')
    .select('*')
    .eq('owner_id', owner_id)
    .order('created_at', { ascending: false })
  if (resource) q = q.eq('resource', resource)
  if (funnelId) q = q.eq('funnel_id', funnelId)
  const { data, error } = await q
  if (error) throw error
  return data || []
}

// Lista acessos compartilhados comigo (view acessos_recebidos)
export async function listReceivedAccess() {
  const shared_with = await getAccountId()
  const { data, error } = await supabase
    .from('acessos_recebidos')
    .select('*')
    .eq('shared_with', shared_with)
  if (error) throw error
  return data || []
}

// Revoga um share (e opcionalmente marca o convite como declined)
export async function revokeShare(shareId, inviteId = null) {
  const owner_id = await getAccountId()
  if (shareId) {
    const { error } = await supabase.from('shares').delete().eq('id', shareId).eq('owner_id', owner_id)
    if (error) throw error
  }
  if (inviteId) {
    const { error } = await supabase.from('invites').update({ status: 'declined' }).eq('id', inviteId).eq('owner_id', owner_id)
    if (error) throw error
  }
}

// Carrega detalhes de um convite por token (público — não requer auth)
export async function loadInviteByToken(token) {
  const { data, error } = await supabase
    .from('invites')
    .select('id, invited_email, resource, funnel_id, permission, status, expires_at, owner_id')
    .eq('token', token)
    .single()
  if (error || !data) return null
  if (data.status !== 'pending') return { ...data, invalid: true, reason: 'usado' }
  if (new Date(data.expires_at) < new Date()) return { ...data, invalid: true, reason: 'expirado' }
  return data
}

// Aceita um convite via RPC — retorna { ok, funnel_id?, resource?, error? }
export async function acceptInvite(token) {
  const account_id = await getAccountId()
  const { data, error } = await supabase.rpc('accept_invite', {
    p_token: token,
    p_account_id: account_id,
  })
  if (error) throw error
  return data
}

// Verifica a permissão do usuário logado num recurso ('owner' | 'editor' | 'viewer' | null)
export async function getPermission(resource, funnelId = null) {
  const account_id = await getAccountId()
  let q = supabase
    .from('shares')
    .select('permission')
    .eq('shared_with', account_id)
    .eq('resource', resource)
  q = funnelId ? q.eq('funnel_id', funnelId) : q.is('funnel_id', null)
  const { data } = await q.maybeSingle()
  return data?.permission || null
}
