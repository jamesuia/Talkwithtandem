-- Tandem v1. Run once in a fresh Supabase project as the database owner.
begin;
create schema tandem_private;
revoke all on schema tandem_private from public, anon, authenticated;

create table tandem_private.spaces (
  id uuid primary key default gen_random_uuid(),
  personal uuid unique references auth.users(id) on delete cascade,
  first_name text,
  second_name text,
  check ((first_name is null) = (second_name is null))
);
create table tandem_private.members (
  person uuid primary key references auth.users(id) on delete cascade,
  space uuid not null references tandem_private.spaces(id) on delete cascade
);
create table tandem_private.invites (
  sender uuid primary key references auth.users(id) on delete cascade,
  recipient text not null,
  code uuid unique not null default gen_random_uuid(),
  expires timestamptz not null default (now()+interval '24 hours')
);
create table tandem_private.entries (
  space uuid references tandem_private.spaces(id) on delete cascade,
  month text not null check(month ~ '^20[0-9]{2}-(0[1-9]|1[0-2])$'),
  notes jsonb,
  revision uuid,
  primary key(space,month)
);
alter table tandem_private.spaces enable row level security;
alter table tandem_private.members enable row level security;
alter table tandem_private.invites enable row level security;
alter table tandem_private.entries enable row level security;
revoke all on all tables in schema tandem_private from public, anon, authenticated;

-- All access passes through this authenticated, narrowly scoped function.
-- A specific space ID must match the signed-in user on every operation.
create function public.tandem(action text, payload jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $fn$
declare
  me uuid := auth.uid();
  email text;
  personal_id uuid;
  shared_id uuid;
  sid uuid;
  first_n text;
  second_n text;
  recipient_email text;
  invitation tandem_private.invites%rowtype;
  result jsonb;
  m text := payload->>'month';
  body jsonb := payload->'notes';
  expected uuid;
  updated uuid;
begin
  select lower(u.email) into email from auth.users u where u.id=me and u.email_confirmed_at is not null;
  if email is null then raise exception 'Sign in with a verified email'; end if;
  if payload is null or jsonb_typeof(payload)<>'object' or octet_length(payload::text)>300000 then
    raise exception 'Invalid input';
  end if;
  if action='account' then
    insert into tandem_private.spaces(personal) values(me) on conflict(personal) do nothing;
  end if;
  select id into personal_id from tandem_private.spaces where personal=me;
  select space into shared_id from tandem_private.members where person=me;
  if action='account' then
    select jsonb_build_object('personal',personal_id,'shared',shared_id,'pending',
      (select recipient from tandem_private.invites where sender=me and expires>now()))
      into result;
    return result;
  end if;
  sid := (payload->>'space')::uuid;
  if sid is null or (sid is distinct from personal_id and sid is distinct from shared_id) then
    raise exception 'Space unavailable';
  end if;
  -- Recheck membership under the space lock so revoked sessions cannot write.
  perform 1 from tandem_private.spaces where id=sid for update;
  if not found or (sid is distinct from personal_id and not exists(
    select from tandem_private.members where person=me and space=sid
  )) then raise exception 'Space unavailable'; end if;

  if action='invite' then
    recipient_email:=lower(btrim(payload->>'email'));
    if sid<>personal_id or shared_id is not null or recipient_email is null or
      length(recipient_email)>254 or recipient_email=email or recipient_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
      then raise exception 'Invalid invitation'; end if;
    if not exists(select from tandem_private.spaces where id=sid and first_name is not null) then
      raise exception 'Add names first';
    end if;
    delete from tandem_private.invites where sender=me;
    insert into tandem_private.invites(sender,recipient) values(me,recipient_email) returning * into invitation;
    return jsonb_build_object('code',invitation.code,'expires',invitation.expires);
  elsif action='cancel' then
    delete from tandem_private.invites where sender=me;
    return '{}'::jsonb;
  elsif action='join' then
    select * into invitation from tandem_private.invites where code=(payload->>'code')::uuid
      and recipient=email and expires>now() and sender<>me for update;
    if not found or shared_id is not null or exists(
      select from tandem_private.members where person=invitation.sender
    ) then raise exception 'Invitation unavailable'; end if;
    insert into tandem_private.spaces(first_name,second_name)
      select first_name,second_name from tandem_private.spaces where personal=invitation.sender
      returning id into shared_id;
    if shared_id is null then raise exception 'Invitation unavailable'; end if;
    insert into tandem_private.members(person,space) values(me,shared_id),(invitation.sender,shared_id);
    delete from tandem_private.invites where sender in (me,invitation.sender);
    return jsonb_build_object('shared',shared_id);
  elsif action='disconnect' then
    if shared_id is null or shared_id<>sid or (payload->>'confirm') is distinct from 'DELETE SHARED' then
      raise exception 'Confirmation required';
    end if;
    delete from tandem_private.spaces where id=shared_id;
    return '{}'::jsonb;
  elsif action='erase' then
    if sid<>personal_id or (payload->>'confirm') is distinct from 'DELETE PERSONAL' then
      raise exception 'Confirmation required';
    end if;
    delete from tandem_private.invites where sender=me;
    delete from tandem_private.spaces where id=personal_id;
    return '{}'::jsonb;
  elsif action='profile' then
    if payload ? 'profile' then
      first_n:=btrim(payload#>>'{profile,first}');
      second_n:=btrim(payload#>>'{profile,second}');
      if first_n is null or second_n is null or length(first_n) not between 1 and 32 or
        length(second_n) not between 1 and 32 or (first_n||second_n) ~ '[[:cntrl:]]' or
        jsonb_typeof(payload#>'{profile,first}')<>'string' or jsonb_typeof(payload#>'{profile,second}')<>'string'
        then raise exception 'Invalid names'; end if;
      update tandem_private.spaces set first_name=first_n,second_name=second_n where id=sid;
    end if;
    select case when first_name is not null then jsonb_build_object('first',first_name,'second',second_name) end
      into result from tandem_private.spaces where id=sid;
    return jsonb_build_object('profile',result);
  elsif action='list' then
    select jsonb_build_object('months',coalesce(jsonb_agg(month order by month),'[]'::jsonb),
      'withNotes',coalesce(jsonb_agg(month order by month) filter(where notes is not null),'[]'::jsonb))
      into result from tandem_private.entries where space=sid;
    return result;
  elsif action='export' then
    select coalesce(jsonb_agg(jsonb_build_object('month',month,'notes',notes) order by month),'[]'::jsonb)
      into result from tandem_private.entries where space=sid;
    return result;
  end if;
  if m is null or m !~ '^20[0-9]{2}-(0[1-9]|1[0-2])$' or
     m>to_char((now() at time zone 'UTC')+interval '14 hours','YYYY-MM') then raise exception 'Invalid month'; end if;
  if action='read' then
    select jsonb_build_object('month',m,'notes',coalesce(notes,'{}'::jsonb),'revision',revision)
      into result from tandem_private.entries where space=sid and month=m;
    return coalesce(result,jsonb_build_object('month',m,'notes','{}'::jsonb,'revision',null));
  end if;
  if action is distinct from 'save' or jsonb_typeof(payload->'completed') is distinct from 'boolean' then
    raise exception 'Invalid action';
  end if;
  if body is not null then
    if payload->>'completed'<>'true' or jsonb_typeof(body)<>'object' or not (payload ? 'revision') then
      raise exception 'Invalid note update';
    end if;
    if exists(select from jsonb_each(body) x where x.key not in
      ('plan','appreciate','talk','romance','intimacy','personal','work','home','money','fun','next','surprise')
      or jsonb_typeof(x.value)<>'string' or length(x.value#>>'{}') not between 1 and 4000 or
      btrim(x.value#>>'{}')='') then raise exception 'Invalid note'; end if;
    expected:=(payload->>'revision')::uuid;
    select revision into updated from tandem_private.entries where space=sid and month=m;
    if updated is distinct from expected or (expected is null and body='{}'::jsonb) then
      return jsonb_build_object('conflict',true);
    end if;
    body:=nullif(body,'{}'::jsonb);
    insert into tandem_private.entries(space,month,notes,revision) values(sid,m,body,
      case when body is not null then gen_random_uuid() end)
      on conflict(space,month) do update set notes=excluded.notes,revision=excluded.revision;
  elsif payload->>'completed'='true' then
    insert into tandem_private.entries(space,month) values(sid,m) on conflict do nothing;
  else
    if exists(select from tandem_private.entries where space=sid and month=m and notes is not null) then
      return jsonb_build_object('conflict',true);
    end if;
    delete from tandem_private.entries where space=sid and month=m;
  end if;
  return jsonb_build_object('month',m,'completed',payload->'completed','withNotes',
    exists(select from tandem_private.entries where space=sid and month=m and notes is not null));
end;
$fn$;
revoke all on function public.tandem(text,jsonb) from public, anon;
grant execute on function public.tandem(text,jsonb) to authenticated;
commit;
