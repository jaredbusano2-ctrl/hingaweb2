-- Phase 15 (docs/questions.md, 2026-12-06): the guidance office approves resources. The panel asked
-- that "recommendations must be coming from the guidance". The administrator drafts and tags; only
-- a guidance account publishes, through publish_resource(). verified_by always names a guidance
-- account. Table numbers below follow the December 4 data dictionary (resources is Table 18).

-- 1. A published resource verified by a non-guidance account goes back to draft until the office
--    approves it (tg_resources_verify clears verified_at with it).
update public.resources r
   set verified_by = null
 where r.verified_by is not null
   and not exists (select 1 from public.staff_accounts s
                    where s.id = r.verified_by and s.role = 'guidance');

-- 2. Nobody writes verified_by directly any more: the administrator keeps title, url and attributes.
--    (Revoking the table privilege also revokes the old column grants.)
revoke insert, update on public.resources from authenticated;
grant insert (title, url, attributes) on public.resources to authenticated;
grant update (title, url, attributes) on public.resources to authenticated;

-- 3. Editing a published resource sends it back to the office: the approval was for what it said.
--    A verifier must be an active guidance account. verified_at is stamped as before.
create or replace function public.tg_resources_verify()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
     and (new.title, new.url, new.attributes) is distinct from (old.title, old.url, old.attributes) then
    new.verified_by := null;
  end if;
  if new.verified_by is not null
     and (tg_op = 'INSERT' or old.verified_by is distinct from new.verified_by)
     and not exists (select 1 from public.staff_accounts s
                      where s.id = new.verified_by and s.role = 'guidance' and s.is_active) then
    raise exception 'resources: only an active guidance account can verify a resource'
      using errcode = '42501';
  end if;
  if new.verified_by is null then
    new.verified_at := null;
  elsif tg_op = 'INSERT' or old.verified_by is distinct from new.verified_by then
    new.verified_at := now();
  else
    new.verified_at := old.verified_at;
  end if;
  return new;
end $$;

-- 4. The office reads every resource, drafts included, to approve them. It still writes none directly.
create policy resources_select_guidance on public.resources
  for select to authenticated using ((select public.is_guidance()));

-- 5. publish_resource(): guidance only; the resource needs its link. Publishing an already published
--    resource changes nothing. Returns verified_at.
create or replace function public.publish_resource(p_resource_id uuid)
returns timestamptz language plpgsql volatile security definer set search_path = ''
as $$
declare
  r public.resources;
begin
  if not public.is_guidance() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select * into r from public.resources where id = p_resource_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if r.verified_by is not null then
    return r.verified_at;
  end if;
  if r.url is null then
    raise exception 'needs_url' using errcode = '23514';
  end if;
  update public.resources set verified_by = (select auth.uid())
   where id = p_resource_id
  returning verified_at into r.verified_at;
  return r.verified_at;
end $$;

-- 6. unpublish_resource(): the office withdraws its approval, or the administrator takes a resource
--    down (a broken link, for example). Taking a resource away never adds an unapproved one.
create or replace function public.unpublish_resource(p_resource_id uuid)
returns void language plpgsql volatile security definer set search_path = ''
as $$
begin
  if not (public.is_guidance() or public.is_admin()) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  update public.resources set verified_by = null where id = p_resource_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
end $$;

revoke execute on function public.publish_resource(uuid) from public, anon;
revoke execute on function public.unpublish_resource(uuid) from public, anon;
grant execute on function public.publish_resource(uuid) to authenticated;
grant execute on function public.unpublish_resource(uuid) to authenticated;

comment on table public.resources is
  'Table 18. Published = verified_by (an active guidance account) and verified_at both set. The administrator drafts; guidance publishes through publish_resource() (Phase 15). Tier 1 public read.';
