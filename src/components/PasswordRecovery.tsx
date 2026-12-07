import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { passwordRecoveryRedirect } from '../lib/passwordRecovery'

export function PasswordResetRequest({ initialEmail = '', onBack }: { initialEmail?: string; onBack: () => void }) {
  const [email, setEmail] = useState(initialEmail)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!supabase || busy) return
    setBusy(true); setError('')
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: passwordRecoveryRedirect() })
      if (error) throw error
      setSent(true)
    } catch { setError('Não foi possível enviar o link agora. Aguarde um pouco e tente novamente.') }
    finally { setBusy(false) }
  }
  return <section className="mt-5 space-y-4">
    <h2 className="font-display text-xl font-bold">Esqueci minha senha</h2>
    {sent ? <p role="status">Se houver uma conta com esse e-mail, você receberá um link para redefinir a senha. Confira também o spam. O link abre o site; depois, use a nova senha no aplicativo.</p>
      : <form className="space-y-3" onSubmit={submit}>
        <label className="block font-bold">E-mail da conta<input className="mt-1 block w-full rounded-lg border p-3" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required /></label>
        <button className="w-full rounded-lg bg-sea p-3 font-bold text-white disabled:opacity-60" disabled={busy || !supabase} type="submit">{busy ? 'Enviando...' : 'Enviar link de redefinição'}</button>
      </form>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    <button type="button" className="font-bold text-sea underline" disabled={busy} onClick={onBack}>Voltar ao login</button>
  </section>
}

export function PasswordRecoveryScreen({ ready, checking, onClose }: { ready: boolean; checking: boolean; onClose: () => void }) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  async function finish() {
    if (!supabase) return
    setBusy(true)
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    setBusy(false)
    if (error) { setError('A senha foi alterada, mas não foi possível encerrar a sessão. Tente voltar ao login novamente.'); return }
    onClose()
  }
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!ready || !supabase || busy) return
    if (password.length < 8) { setError('A senha deve ter pelo menos 8 caracteres.'); return }
    if (password !== confirm) { setError('A senha e a confirmação não coincidem.'); return }
    setBusy(true); setError('')
    try {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) throw error
      setPassword(''); setConfirm(''); setSaved(true)
      // The recovery session must not silently open the study area.
      const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' })
      if (signOutError) setError('Senha alterada. Ao voltar ao login, tentaremos encerrar a sessão novamente.')
    } catch { setError('Não foi possível salvar a senha. Verifique se ela é diferente da anterior ou solicite outro link.') }
    finally { setBusy(false) }
  }
  return <main className="grid min-h-screen place-items-center bg-paper p-5"><section className="w-full max-w-md space-y-4 rounded-2xl border bg-white p-6 text-ink">
    <h1 className="font-display text-2xl font-extrabold">Redefinir senha</h1>
    {saved ? <><p role="status">Senha alterada. Entre com sua nova senha no site ou aplicativo.</p><button className="font-bold text-sea underline" disabled={busy} onClick={() => void finish()}>Voltar ao login</button></>
      : checking ? <p role="status">Validando link...</p>
      : !ready ? <><p role="alert">Este link é inválido, expirou ou já foi utilizado. Solicite outro link.</p><PasswordResetRequest onBack={onClose} /></>
      : <form className="space-y-4" onSubmit={submit}>
        <label className="block font-bold">Nova senha<input className="mt-1 block w-full rounded-lg border p-3" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={event => setPassword(event.target.value)} /></label>
        <label className="block font-bold">Confirme a nova senha<input className="mt-1 block w-full rounded-lg border p-3" type="password" autoComplete="new-password" minLength={8} required value={confirm} onChange={event => setConfirm(event.target.value)} /></label>
        <button className="w-full rounded-lg bg-sea p-3 font-bold text-white disabled:opacity-60" disabled={busy} type="submit">{busy ? 'Salvando...' : 'Salvar nova senha'}</button>
      </form>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
  </section></main>
}
