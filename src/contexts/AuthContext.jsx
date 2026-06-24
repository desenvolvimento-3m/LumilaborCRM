import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { getProfile } from '../lib/auth'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [account, setAccount] = useState(null)
  const [loading, setLoading] = useState(true)
  const currentUidRef = useRef(null)

  async function loadAccount(authUser) {
    if (!authUser) {
      currentUidRef.current = null
      setUser(null)
      setAccount(null)
      return
    }
    currentUidRef.current = authUser.id
    setUser(authUser)
    // Retry up to 3x with 1s delay — accounts row may not exist yet right after email confirmation
    let profile = null
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        profile = await getProfile(authUser.id)
        if (profile) break
      } catch {
        // ignore, retry below
      }
      if (attempt < 2) await new Promise((r) => setTimeout(r, 1000))
    }
    setAccount(profile)
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      loadAccount(session?.user ?? null).finally(() => setLoading(false))
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // Skip events that don't represent an actual auth change —
      // token refresh and re-emitted SIGNED_IN on tab refocus
      // would unmount the entire app via loading state.
      if (event === 'TOKEN_REFRESHED') return
      if (event === 'SIGNED_IN' && session?.user?.id === currentUidRef.current) return

      setLoading(true)
      loadAccount(session?.user ?? null).finally(() => setLoading(false))
    })

    return () => subscription.unsubscribe()
  }, [])

  return (
    <AuthContext.Provider value={{ user, account, loading, setAccount }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
