import { useEffect, useState, type FormEvent } from 'react'
import { adminSupabase } from '../lib/adminSupabase'

type AccessRow = { user_id: string; email: string; granted_at: string | null; revoked_at: string | null; active: boolean }

export default function AdminAccessPanel() {
  const [rows, setRows] = useState<AccessRow[]>([])
  const [input, setInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    setBusy(true)
    void adminSupabase?.rpc('admin_list_access', { p_search: search, p_offset: page * 50 }).then(({ data, error }) => {
      if (!active) return
      setRows(error ? [] : (data ?? []) as AccessRow[])
      setError(error ? `Não foi possível consultar os acessos: ${error.message}` : '')
      setBusy(false)
    })
    return () => { active = false }
  }, [search, page, revision])
  async function revoke(row: AccessRow) {
    if (!window.confirm(`Revogar o acesso de ${row.email}? A conta e o progresso serão preservados.`) || !adminSupabase) return
    setBusy(true)
    try {
      const { error } = await adminSupabase.rpc('admin_revoke_access', { p_user_id: row.user_id })
      if (error) throw error
      setRevision(value => value + 1)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível revogar o acesso.') }
    finally { setBusy(false) }
  }
  async function grant(row: AccessRow) {
    if (!window.confirm(`Conceder acesso sem vencimento a ${row.email}?`) || !adminSupabase) return
    setBusy(true)
    setError('')
    try {
      const { error } = await adminSupabase.rpc('admin_grant_access', { p_user_id: row.user_id })
      if (error) throw error
      setRevision(value => value + 1)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível conceder o acesso.') }
    finally { setBusy(false) }
  }
  function submit(event: FormEvent) { event.preventDefault(); setPage(0); setSearch(input.trim()) }
  return <section className="mx-auto max-w-5xl space-y-4 p-6">
    <h2 className="font-display text-xl font-extrabold">Acessos dos alunos</h2>
    <p>O acesso das contas cadastradas não expira. A revogação bloqueia os estudos sem apagar a conta ou o progresso.</p>
    <form className="flex gap-2" onSubmit={submit}><input aria-label="Buscar e-mail" className="rounded-lg border p-2" type="search" value={input} onChange={event => setInput(event.target.value)} /><button disabled={busy} type="submit">Buscar</button></form>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {busy && <p role="status">Carregando...</p>}
    {rows.map(row => <article className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4" key={row.user_id}>
      <div><p className="font-bold">{row.email}</p><p>{row.active ? 'Acesso ativo' : row.revoked_at ? 'Acesso revogado' : 'Sem autorização ativa'}</p></div>
      {row.active ? <button className="rounded-lg border px-3 py-2 font-bold text-red-700" disabled={busy} onClick={() => void revoke(row)}>Revogar acesso</button>
        : <button className="rounded-lg border px-3 py-2 font-bold text-sea" disabled={busy} onClick={() => void grant(row)}>{row.revoked_at ? 'Restabelecer acesso' : 'Conceder acesso'}</button>}
    </article>)}
    {!busy && !rows.length && <p>Nenhuma conta encontrada.</p>}
    <div className="flex gap-4"><button disabled={busy || page === 0} onClick={() => setPage(value => value - 1)}>Anterior</button><span>Página {page + 1}</span><button disabled={busy || rows.length < 50} onClick={() => setPage(value => value + 1)}>Próxima</button></div>
  </section>
}
