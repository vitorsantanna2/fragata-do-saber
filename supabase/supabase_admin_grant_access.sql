-- Execute depois de supabase_registration_access.sql.
-- Permite concessão manual a contas cadastradas e reativação de acessos revogados.
begin;
alter table public.access_grants alter column access_code_id drop not null;
alter table public.access_grants add column if not exists granted_by uuid references auth.users(id);

create or replace function public.admin_grant_access(p_user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Acesso administrativo obrigatório.'; end if;
  if not exists (
    select 1 from auth.users u where u.id = p_user_id
      and not coalesce(u.is_anonymous, false) and nullif(btrim(u.email), '') is not null
  ) then raise exception 'Selecione uma conta cadastrada com e-mail.'; end if;

  insert into public.access_grants(user_id, access_code_id, expires_at, granted_by)
  values (p_user_id, null, null, auth.uid())
  on conflict (user_id) do update
    set expires_at = null, revoked_at = null, revoked_by = null,
        granted_by = auth.uid(), created_at = now()
    where access_grants.revoked_at is not null or access_grants.expires_at is not null;
end;
$$;
revoke all on function public.admin_grant_access(uuid) from public, anon;
grant execute on function public.admin_grant_access(uuid) to authenticated;
commit;
