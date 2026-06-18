import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Aviso amigável no console caso o .env não esteja configurado
export const isConfigured = Boolean(url && anonKey && !anonKey.startsWith('COLE_AQUI'))

if (!isConfigured) {
  // eslint-disable-next-line no-console
  console.warn(
    '[Supabase] Credenciais ausentes ou incompletas. ' +
      'Crie um arquivo .env (baseado em .env.example) com VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.'
  )
}

export const supabase = createClient(
  url || 'https://placeholder.supabase.co',
  anonKey || 'placeholder-anon-key',
  {
    auth: { persistSession: true },
  }
)
