import { supabase } from './supabase'

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

export async function signUp(email, password, name, company) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { name, company: company || null },
    },
  })
  if (error) throw error
  return data
}

export async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function getProfile(userId) {
  const { data, error } = await supabase
    .from('accounts')
    .select('*')
    .eq('id', userId)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function updateProfile(userId, { name, company }) {
  const { data, error } = await supabase
    .from('accounts')
    .update({ name, company: company || null })
    .eq('id', userId)
    .select()
    .single()
  if (error) throw error
  return data
}

// Admin only — verifies caller has admin role before executing
async function requireAdmin() {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.user?.id) throw new Error('Não autenticado.')
  const { data: account } = await supabase
    .from('accounts')
    .select('role')
    .eq('id', session.user.id)
    .single()
  if (account?.role !== 'admin') throw new Error('Acesso restrito a administradores.')
}

export async function listAccounts() {
  await requireAdmin()
  const { data, error } = await supabase
    .from('accounts')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export async function setAccountActive(id, active) {
  await requireAdmin()
  const { error } = await supabase.from('accounts').update({ active }).eq('id', id)
  if (error) throw error
}
