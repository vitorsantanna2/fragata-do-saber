import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
const rpc = vi.hoisted(() => vi.fn())
vi.mock('../lib/adminSupabase', () => ({ adminSupabase: { rpc } }))
import AdminAccessPanel from '../components/AdminAccessPanel'
afterEach(() => { cleanup(); vi.restoreAllMocks(); rpc.mockReset() })
it.each([null, '2026-12-01'])('grants access to an unauthorized or revoked account (%s)', async revoked_at => {
  const row = { user_id: 'student', email: 'student@test.com', active: false, revoked_at }
  rpc.mockResolvedValueOnce({ data: [row], error: null }).mockResolvedValueOnce({ error: null })
    .mockResolvedValueOnce({ data: [{ ...row, active: true, revoked_at: null }], error: null })
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  render(<AdminAccessPanel />)
  await userEvent.click(await screen.findByRole('button', { name: revoked_at ? 'Restabelecer acesso' : 'Conceder acesso' }))
  expect(rpc).toHaveBeenCalledWith('admin_grant_access', { p_user_id: 'student' })
  await screen.findByText('Acesso ativo')
})
it('leaves access unchanged when granting fails or is cancelled', async () => {
  const row = { user_id: 'student', email: 'student@test.com', active: false, revoked_at: null }
  rpc.mockResolvedValueOnce({ data: [row], error: null }).mockResolvedValueOnce({ error: new Error('Permissão negada') })
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  render(<AdminAccessPanel />)
  const button = await screen.findByRole('button', { name: 'Conceder acesso' })
  await userEvent.click(button)
  expect(rpc).toHaveBeenCalledTimes(1)
  await userEvent.click(button)
  expect(confirm).toHaveBeenCalledTimes(2)
  await screen.findByText('Permissão negada')
  expect(screen.queryByText('Acesso ativo')).toBeNull()
  expect(rpc).toHaveBeenCalledTimes(2)
})
it('revokes the selected account after confirmation and refreshes the list', async () => {
  const row = { user_id: 'student', email: 'student@test.com', active: true, revoked_at: null }
  rpc.mockResolvedValueOnce({ data: [row], error: null }).mockResolvedValueOnce({ error: null })
    .mockResolvedValueOnce({ data: [{ ...row, active: false, revoked_at: '2026-12-01' }], error: null })
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  render(<AdminAccessPanel />)
  await userEvent.click(await screen.findByRole('button', { name: 'Revogar acesso' }))
  expect(rpc).toHaveBeenCalledWith('admin_revoke_access', { p_user_id: 'student' })
  await screen.findByText('Acesso revogado')
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Revogar acesso' })).toBeNull())
})
it('does not revoke when the administrator cancels', async () => {
  rpc.mockResolvedValue({ data: [{ user_id: 'student', email: 'student@test.com', active: true }], error: null })
  vi.spyOn(window, 'confirm').mockReturnValue(false)
  render(<AdminAccessPanel />)
  await userEvent.click(await screen.findByRole('button', { name: 'Revogar acesso' }))
  expect(rpc).toHaveBeenCalledTimes(1)
})
