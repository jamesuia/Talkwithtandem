-- Voice notes and AI summary beta. Run once in the SQL Editor, after setup.sql.
-- Review requests in Table Editor: schema tandem_private, table beta_requests.
-- Set approved to true to let someone in, or false to remove them.
begin;
create table tandem_private.beta_requests (
  email text primary key check(email = lower(btrim(email)) and length(email) <= 254),
  approved boolean not null default false,
  requested_at timestamptz not null default now()
);
alter table tandem_private.beta_requests enable row level security;
revoke all on tandem_private.beta_requests from public, anon, authenticated;

-- Anyone can ask. The reply never reveals who has asked or been approved.
create function public.tandem_request_beta(address text)
returns void language plpgsql security definer set search_path = '' as $fn$
declare
  clean text := lower(btrim(address));
begin
  if clean is null or length(clean)>254 or clean !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Invalid email';
  end if;
  if (select count(*) from tandem_private.beta_requests where requested_at>now()-interval '1 hour')>=100 then
    raise exception 'Try again later';
  end if;
  insert into tandem_private.beta_requests(email) values(clean) on conflict do nothing;
end;
$fn$;
revoke all on function public.tandem_request_beta(text) from public;
grant execute on function public.tandem_request_beta(text) to anon, authenticated;

-- Tells a signed-in person only about their own verified email.
create function public.tandem_beta()
returns boolean language sql stable security definer set search_path = '' as $fn$
  select exists(
    select from tandem_private.beta_requests b join auth.users u on lower(u.email)=b.email
    where u.id=auth.uid() and u.email_confirmed_at is not null and b.approved
  );
$fn$;
revoke all on function public.tandem_beta() from public, anon;
grant execute on function public.tandem_beta() to authenticated;
commit;
