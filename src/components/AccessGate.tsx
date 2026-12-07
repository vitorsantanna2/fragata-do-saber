import { useState } from 'react'
import { PasswordResetRequest } from './PasswordRecovery'
import type { Dispatch, FormEvent, SetStateAction } from 'react'
import { AndroidDownloadLink } from './AndroidDownloadLink'

type AccessGateProps = {
  accessCode: string
  setAccessCode: Dispatch<SetStateAction<string>>
  accessError: string
  checkingCode: boolean
  supabaseConfigured: boolean
  showAccountCreate: boolean
  setShowAccountCreate: Dispatch<SetStateAction<boolean>>
  showAccountLogin: boolean
  setShowAccountLogin: Dispatch<SetStateAction<boolean>>
  accountCreateEmail: string
  setAccountCreateEmail: Dispatch<SetStateAction<string>>
  accountCreatePassword: string
  setAccountCreatePassword: Dispatch<SetStateAction<string>>
  accountCreateConfirmPassword: string
  setAccountCreateConfirmPassword: Dispatch<SetStateAction<string>>
  creatingAccount: boolean
  onAccountCreate: (event: FormEvent<HTMLFormElement>) => void
  accountLoginEmail: string
  setAccountLoginEmail: Dispatch<SetStateAction<string>>
  accountLoginPassword: string
  setAccountLoginPassword: Dispatch<SetStateAction<string>>
  onAccountLogin: (event: FormEvent<HTMLFormElement>) => void
  publicAsset: (path: string) => string
}

export function AccessGate({
  accessCode,
  setAccessCode,
  accessError,
  checkingCode,
  supabaseConfigured,
  showAccountCreate,
  setShowAccountCreate,
  setShowAccountLogin,
  accountCreateEmail,
  setAccountCreateEmail,
  accountCreatePassword,
  setAccountCreatePassword,
  accountCreateConfirmPassword,
  setAccountCreateConfirmPassword,
  creatingAccount,
  onAccountCreate,
  accountLoginEmail,
  setAccountLoginEmail,
  accountLoginPassword,
  setAccountLoginPassword,
  onAccountLogin,
  publicAsset,
}: AccessGateProps) {
  const [forgotPassword, setForgotPassword] = useState(false)
  return (
    <main className="grid min-h-screen place-items-center bg-paper px-5 py-10 text-ink">
      <section className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-xl shadow-ink/5 sm:p-8">
        <img className="mb-6 h-14 w-24 rounded-md object-contain" src={publicAsset('logo.png')} alt="Fragata do Saber" />
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-sea">Acesso restrito</p>
        <h1 className="mt-2 font-display text-2xl font-extrabold">Entre na sua conta</h1>
        <p className="mt-2 text-sm leading-6 text-muted">Use e-mail e senha para estudar. O código é solicitado somente no cadastro.</p>
        <div className="mt-4"><AndroidDownloadLink /></div>
        {accessError && <p className="mt-4 text-sm text-red-700" role="alert">{accessError}</p>}
        {forgotPassword ? <PasswordResetRequest initialEmail={accountLoginEmail} onBack={() => setForgotPassword(false)} /> : showAccountCreate ? (
          <form className="mt-5 space-y-3 rounded-xl border border-line p-4" onSubmit={(event) => void onAccountCreate(event)}>
            <p className="text-xs leading-5 text-muted">Crie sua conta com um código válido. Seu acesso não expira, mas pode ser revogado pelo administrador.</p>
            <label className="block text-sm font-bold">Código de acesso<input autoComplete="off" className="mt-1 block w-full rounded-lg border border-line px-3 py-2.5" value={accessCode} onChange={(event) => setAccessCode(event.target.value)} required /></label>
            <label className="block text-sm font-bold">E-mail<input autoComplete="username" className="mt-1 block w-full rounded-lg border border-line px-3 py-2.5 font-medium" type="email" value={accountCreateEmail} onChange={(event) => setAccountCreateEmail(event.target.value)} required /></label>
            <label className="block text-sm font-bold">Senha<input autoComplete="new-password" className="mt-1 block w-full rounded-lg border border-line px-3 py-2.5 font-medium" type="password" value={accountCreatePassword} onChange={(event) => setAccountCreatePassword(event.target.value)} required /></label>
            <label className="block text-sm font-bold">Confirme a senha<input autoComplete="new-password" className="mt-1 block w-full rounded-lg border border-line px-3 py-2.5 font-medium" type="password" value={accountCreateConfirmPassword} onChange={(event) => setAccountCreateConfirmPassword(event.target.value)} required /></label>
            <button className="w-full rounded-lg bg-sea px-4 py-2.5 text-sm font-extrabold text-white disabled:opacity-60" type="submit" disabled={creatingAccount || !accessCode.trim() || !supabaseConfigured}>{creatingAccount ? 'Criando…' : 'Criar conta'}</button>
            <button className="mt-3 w-full text-sm font-bold text-muted underline" type="button" onClick={() => { setShowAccountCreate(false); setShowAccountLogin(false) }}>Voltar</button>
          </form>
        ) : (
          <form className="mt-5 space-y-3 rounded-xl border border-line p-4" onSubmit={(event) => void onAccountLogin(event)}>
            <p className="text-sm font-bold">Entrar</p>
            <label className="block text-sm font-bold">E-mail<input autoComplete="username" className="mt-1 block w-full rounded-lg border border-line px-3 py-2.5 font-medium" type="email" value={accountLoginEmail} onChange={(event) => setAccountLoginEmail(event.target.value)} required /></label>
            <label className="block text-sm font-bold">Senha<input autoComplete="current-password" className="mt-1 block w-full rounded-lg border border-line px-3 py-2.5 font-medium" type="password" value={accountLoginPassword} onChange={(event) => setAccountLoginPassword(event.target.value)} required /></label>
            <button className="w-full rounded-lg bg-sea px-4 py-2.5 text-sm font-extrabold text-white disabled:opacity-60" type="submit" disabled={checkingCode || !supabaseConfigured}>{checkingCode ? 'Entrando…' : 'Entrar'}</button>
            <button className="w-full text-sm font-bold text-sea underline" type="button" onClick={() => setForgotPassword(true)}>Esqueci minha senha</button>
            <button className="w-full text-sm font-bold text-sea underline" type="button" onClick={() => setShowAccountCreate(true)}>Não tem conta? Criar conta</button>
          </form>
        )}
        <a className="mt-5 block w-full rounded-lg border border-line px-4 py-2.5 text-center text-sm font-bold text-muted transition hover:border-sea hover:text-sea" href="#admin">
          Acesso administrativo
        </a>
      </section>
    </main>
  )
}
