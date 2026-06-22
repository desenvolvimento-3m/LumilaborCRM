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

// Admin only
export async function listAccounts() {
  const { data, error } = await supabase
    .from('accounts')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export async function setAccountActive(id, active) {
  const { error } = await supabase.from('accounts').update({ active }).eq('id', id)
  if (error) throw error
}
