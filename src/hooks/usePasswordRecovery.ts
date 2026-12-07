import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

function isRecoveryUrl() {
  return new URLSearchParams(window.location.search).get('reset') === 'password'
    || new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery'
}

export function usePasswordRecovery() {
  const [open, setOpen] = useState(isRecoveryUrl)
  const [ready, setReady] = useState(false)
  const [checking, setChecking] = useState(true)
  useEffect(() => {
    if (!supabase) { setChecking(false); return }
    let active = true
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return
      if (event === 'PASSWORD_RECOVERY' && session && !session.user.is_anonymous) {
        setOpen(true)
        setReady(true)
        setChecking(false)
        // Tokens have already been consumed by Supabase. Do not retain them in the URL.
        window.history.replaceState(null, '', window.location.pathname + '?reset=password')
      }
      if (event === 'SIGNED_OUT') setReady(false)
    })
    // Initialization processes the recovery URL before getSession resolves.
    void supabase.auth.getSession().then(() => { if (active) setChecking(false) })
    return () => { active = false; subscription.unsubscribe() }
  }, [])
  function close() {
    window.history.replaceState(null, '', window.location.pathname)
    setReady(false)
    setOpen(false)
  }
  return { open, ready, checking, close }
}
