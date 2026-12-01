-- Execute depois dos scripts de acesso e administração existentes.
-- Depois, desative Anonymous Sign-ins em Authentication no Supabase.
-- Novos cadastros exigem código; contas permanentes com acesso válido são preservadas.
-- A validade do código limita novos cadastros, não a duração do acesso já concedido.
-- Publique o aplicativo atualizado junto desta migração. Não reaplique o script legado
-- supabase_access_gate.sql depois dela, pois ele restaura o modelo antigo de acesso.
-- A revogação bloqueia a API na próxima chamada. O app verifica também ao retomar,
-- reconectar e a cada 5 minutos enquanto on-line. Conteúdo já baixado não é apagado.
begin;
alter table public.access_grants alter column expires_at drop not null;
alter table public.access_grants add column if not exists revoked_at timestamptz;
alter table public.access_grants add column if not exists revoked_by uuid references auth.users(id);

-- Converte apenas autorizações ainda válidas de contas cadastradas.
update public.access_grants g set expires_at = null
from auth.users u, public.access_codes c
where u.id = g.user_id and not coalesce(u.is_anonymous, false)
  and c.id = g.access_code_id and c.is_active and c.expires_at > now()
  and g.expires_at > now() and g.revoked_at is null;

create or replace function public.has_active_access() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.access_grants g join auth.users u on u.id = g.user_id
    where g.user_id = auth.uid() and not coalesce(u.is_anonymous, false)
      and g.revoked_at is null and (g.expires_at is null or g.expires_at > now())
  );
$$;
revoke all on function public.has_active_access() from public, anon;
grant execute on function public.has_active_access() to authenticated;

-- Bloqueia o fluxo legado, inclusive em APKs antigos. Não permite reativar revogados.
create or replace function public.redeem_access_code(p_code text) returns boolean
language sql security definer set search_path = '' as $$ select false; $$;
revoke all on function public.redeem_access_code(text) from public, anon, authenticated;

create or replace function public.validate_registration_access() returns trigger
language plpgsql security definer set search_path = '' as $$
declare matched uuid;
begin
  if coalesce(new.is_anonymous, false) then
    raise exception 'Cadastro com e-mail e senha obrigatório.';
  end if;
  select c.id into matched from public.access_codes c
  where c.is_active and c.expires_at > now()
    and length(btrim(coalesce(new.raw_user_meta_data ->> 'registration_access_code', ''))) > 0
    and c.code_hash = extensions.crypt(btrim(new.raw_user_meta_data ->> 'registration_access_code'), c.code_hash)
  limit 1;
  if matched is null then raise exception 'Código de cadastro inválido ou expirado.'; end if;
  -- O cliente fornece o código, mas só este trigger atribui o identificador validado.
  new.raw_user_meta_data = coalesce(new.raw_user_meta_data, '{}'::jsonb) - 'registration_access_code' - 'validated_registration_code';
  new.raw_user_meta_data = new.raw_user_meta_data || jsonb_build_object('validated_registration_code', matched);
  return new;
end;
$$;
create or replace function public.grant_registration_access() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.access_grants(user_id, access_code_id, expires_at)
  values (new.id, (new.raw_user_meta_data ->> 'validated_registration_code')::uuid, null);
  update auth.users set raw_user_meta_data = raw_user_meta_data - 'validated_registration_code' where id = new.id;
  return new;
end;
$$;
revoke all on function public.validate_registration_access() from public, anon, authenticated;
revoke all on function public.grant_registration_access() from public, anon, authenticated;
drop trigger if exists validate_registration_access on auth.users;
create trigger validate_registration_access before insert on auth.users
for each row execute function public.validate_registration_access();
drop trigger if exists grant_registration_access on auth.users;
create trigger grant_registration_access after insert on auth.users
for each row execute function public.grant_registration_access();

create or replace function public.admin_list_access(p_search text default '', p_offset integer default 0)
returns table(user_id uuid, email text, granted_at timestamptz, revoked_at timestamptz, active boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Acesso administrativo obrigatório.'; end if;
  return query select u.id, u.email::text, g.created_at, g.revoked_at,
    g.user_id is not null and g.revoked_at is null and (g.expires_at is null or g.expires_at > now())
  from auth.users u left join public.access_grants g on g.user_id = u.id
  where not coalesce(u.is_anonymous, false) and u.email ilike '%' || coalesce(p_search, '') || '%'
  order by u.created_at desc, u.id limit 50 offset greatest(p_offset, 0);
end;
$$;
create or replace function public.admin_revoke_access(p_user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Acesso administrativo obrigatório.'; end if;
  update public.access_grants set revoked_at = now(), revoked_by = auth.uid()
  where user_id = p_user_id and revoked_at is null;
end;
$$;
revoke all on function public.admin_list_access(text, integer) from public, anon;
revoke all on function public.admin_revoke_access(uuid) from public, anon;
grant execute on function public.admin_list_access(text, integer) to authenticated;
grant execute on function public.admin_revoke_access(uuid) to authenticated;
-- Políticas restritivas também fecham permissões antigas que aceitam apenas auth.uid().
do $$
declare target text;
begin
  foreach target in array array['questions', 'mind_maps', 'question_answer_attempts',
    'simulation_answer_attempts', 'user_question_progress', 'user_simulation_results',
    'user_review_schedules', 'user_track_progress', 'user_offensive_state'] loop
    if to_regclass('public.' || target) is not null then
      execute format('drop policy if exists "Registered access required" on public.%I', target);
      execute format('create policy "Registered access required" on public.%I as restrictive for all to authenticated using (public.has_active_access() or public.is_admin()) with check (public.has_active_access() or public.is_admin())', target);
    end if;
  end loop;
end;
$$;
-- Esta RPC antiga é SECURITY DEFINER e precisa verificar a autorização também.
do $$
declare definition text;
begin
  if to_regprocedure('public.record_simulation_offensive()') is not null then
    select pg_get_functiondef('public.record_simulation_offensive()'::regprocedure) into definition;
    if position('public.has_active_access()' in definition) = 0 then
      definition := regexp_replace(definition, E'\nbegin\n', E'\nbegin\n  if not public.has_active_access() then raise exception ''Acesso revogado ou não autorizado.''; end if;\n', 'i');
      execute definition;
    end if;
  end if;
end;
$$;
commit;
