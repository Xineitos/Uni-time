-- Accounts, timetables and friendships.
--
-- Who can see what:
--   name        you, anyone you share a request or friendship with, and name search
--   timetable   you and accepted friends
--   student ID  you only. It lives in its own table so no friend-facing query can reach it.

create schema if not exists private;
grant usage on schema private to authenticated;

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default '' check (char_length(name) <= 100)
);

create table public.private_details (
  id uuid primary key references auth.users on delete cascade,
  student_id text not null default '' check (char_length(student_id) <= 20),
  invite_code uuid not null unique default gen_random_uuid()
);

create table public.timetables (
  owner uuid primary key references public.profiles on delete cascade,
  sessions jsonb not null default '[]'
    check (jsonb_typeof(sessions) = 'array' and jsonb_array_length(sessions) <= 2000 and pg_column_size(sessions) <= 1000000),
  updated_at timestamptz not null default now()
);

create table public.friendships (
  requester uuid not null references public.profiles on delete cascade,
  addressee uuid not null references public.profiles on delete cascade,
  accepted boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);
-- One row per pair, whichever way round it was sent.
create unique index friendships_pair on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index friendships_addressee on public.friendships (addressee);

create function private.create_account_rows() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.private_details (id) values (new.id);
  return new;
end $$;
revoke all on function private.create_account_rows() from public;
create trigger create_account_rows after insert on auth.users
  for each row execute function private.create_account_rows();

create function private.is_connected(other uuid, must_be_accepted boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.friendships f
    where (f.accepted or not must_be_accepted)
      and ((f.requester = auth.uid() and f.addressee = other) or (f.addressee = auth.uid() and f.requester = other))
  );
$$;
revoke all on function private.is_connected(uuid, boolean) from public;
grant execute on function private.is_connected(uuid, boolean) to authenticated;

alter table public.profiles enable row level security;
alter table public.private_details enable row level security;
alter table public.timetables enable row level security;
alter table public.friendships enable row level security;

revoke all on public.profiles, public.private_details, public.timetables, public.friendships from anon, authenticated;
grant select, update (name) on public.profiles to authenticated;
grant select, update (student_id) on public.private_details to authenticated;
grant select, insert, update on public.timetables to authenticated;
grant select, delete on public.friendships to authenticated;

create policy "see yourself and people you are connected to" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.is_connected(id, false));
create policy "rename yourself" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "see only your own details" on public.private_details for select to authenticated
  using (id = (select auth.uid()));
create policy "change only your own details" on public.private_details for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "see your timetable and accepted friends'" on public.timetables for select to authenticated
  using (owner = (select auth.uid()) or private.is_connected(owner, true));
create policy "add your own timetable" on public.timetables for insert to authenticated
  with check (owner = (select auth.uid()));
create policy "change your own timetable" on public.timetables for update to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));

create policy "see your own friendships" on public.friendships for select to authenticated
  using ((select auth.uid()) in (requester, addressee));
create policy "cancel, decline or remove" on public.friendships for delete to authenticated
  using ((select auth.uid()) in (requester, addressee));
-- Friendships are only created or accepted through the functions below.

create function public.search_people(term text) returns table (id uuid, name text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name from public.profiles p
  where auth.uid() is not null
    and char_length(trim(term)) >= 3
    and p.id <> auth.uid()
    and strpos(lower(p.name), lower(trim(term))) > 0
  order by p.name, p.id limit 10;
$$;

create function public.person_for_invite(code uuid) returns table (id uuid, name text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name from public.private_details d join public.profiles p using (id)
  where auth.uid() is not null and d.invite_code = code;
$$;

create function public.request_friend(target uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or target is null or target = auth.uid() then
    raise exception 'invalid request';
  end if;
  -- If they already asked you, asking back accepts it.
  update public.friendships set accepted = true where requester = target and addressee = auth.uid();
  if not found then
    insert into public.friendships (requester, addressee) values (auth.uid(), target) on conflict do nothing;
  end if;
end $$;

create function public.accept_friend(target uuid) returns void
language sql security definer set search_path = '' as $$
  update public.friendships set accepted = true where requester = target and addressee = auth.uid();
$$;

revoke all on function public.search_people(text), public.person_for_invite(uuid), public.request_friend(uuid), public.accept_friend(uuid) from public, anon;
grant execute on function public.search_people(text), public.person_for_invite(uuid), public.request_friend(uuid), public.accept_friend(uuid) to authenticated;
