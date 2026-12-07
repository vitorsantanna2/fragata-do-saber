import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { AccessGate } from '../components/AccessGate'
vi.mock('../components/AndroidDownloadLink', () => ({ AndroidDownloadLink: () => null }))
afterEach(cleanup)

it('shows email/password login without a code and requires the code only for registration', async () => {
  const login = vi.fn(event => event.preventDefault())
  function Gate() {
    const [create, setCreate] = useState(false)
    return <AccessGate accessCode="" setAccessCode={vi.fn()} accessError="" checkingCode={false} supabaseConfigured
      showAccountCreate={create} setShowAccountCreate={setCreate} showAccountLogin setShowAccountLogin={vi.fn()}
      accountCreateEmail="" setAccountCreateEmail={vi.fn()} accountCreatePassword="" setAccountCreatePassword={vi.fn()}
      accountCreateConfirmPassword="" setAccountCreateConfirmPassword={vi.fn()} creatingAccount={false} onAccountCreate={vi.fn()}
      accountLoginEmail="student@test.com" setAccountLoginEmail={vi.fn()} accountLoginPassword="password123" setAccountLoginPassword={vi.fn()}
      onAccountLogin={login} publicAsset={value => value} />
  }
  render(<Gate />)
  expect(screen.queryByLabelText('Código de acesso')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
  expect(login).toHaveBeenCalledOnce()
  await userEvent.click(screen.getByRole('button', { name: 'Esqueci minha senha' }))
  expect((screen.getByLabelText('E-mail da conta') as HTMLInputElement).value).toBe('student@test.com')
  await userEvent.click(screen.getByRole('button', { name: 'Voltar ao login' }))
  await userEvent.click(screen.getByRole('button', { name: /Criar conta/ }))
  expect((screen.getByLabelText('Código de acesso') as HTMLInputElement).required).toBe(true)
  expect((screen.getByRole('button', { name: 'Criar conta' }) as HTMLButtonElement).disabled).toBe(true)
})
