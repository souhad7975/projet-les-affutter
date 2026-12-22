create table if not exists public.allowed_registrations (
  username text primary key,
  display_name text not null,
  team text not null,
  email text,
  claimed_user_id uuid unique references auth.users(id) on delete set null,
  claimed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  display_name text not null,
  team text not null,
  role text not null default 'user' check (role in ('user', 'admin')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.system_state (
  id integer primary key check (id = 1),
  admin_setup_complete boolean not null default false
);
insert into public.system_state (id, admin_setup_complete)
values (1, false)
on conflict (id) do nothing;

insert into public.allowed_registrations (username, display_name, team) values
  ('cocou', 'Cocou Fabrice Kpogo', 'Équipe Web'),
  ('david', 'David Botcholi', 'Équipe Backend'),
  ('darryl', 'Darryl', 'Équipe Backend'),
  ('gracia', 'Gracia Etoh', 'Équipe Mobile'),
  ('germain', 'Germain', 'Équipe Backend')
on conflict (username) do nothing;

create or replace function public.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin' and active
  );
$$;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_username text;
  v_allowed public.allowed_registrations%rowtype;
  v_is_admin boolean;
begin
  v_username := lower(trim(coalesce(new.raw_user_meta_data->>'username', '')));
  v_is_admin := coalesce(new.raw_app_meta_data->>'role', '') = 'admin';

  if v_is_admin then
    insert into public.profiles (id, username, display_name, team, role, active)
    values (
      new.id,
      coalesce(nullif(v_username, ''), 'admin-' || left(new.id::text, 8)),
      coalesce(nullif(new.raw_user_meta_data->>'display_name', ''), new.email),
      'Administration',
      'admin',
      true
    )
    on conflict (id) do update set role = 'admin', active = true;
    return new;
  end if;

  update public.allowed_registrations
  set claimed_user_id = new.id, claimed_at = now()
  where username = v_username
    and claimed_at is null
    and email is not null
    and lower(email) = lower(new.email)
  returning * into v_allowed;

  if not found then
    raise exception 'This person is not authorized to register or already has an account';
  end if;

  insert into public.profiles (id, username, display_name, team, role, active)
  values (new.id, v_allowed.username, v_allowed.display_name, v_allowed.team, 'user', true);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

alter table public.allowed_registrations enable row level security;
alter table public.profiles enable row level security;
alter table public.system_state enable row level security;

drop policy if exists "Anyone can view unclaimed registration names" on public.allowed_registrations;
create policy "Anyone can view unclaimed registration names"
  on public.allowed_registrations for select
  using (claimed_at is null and email is not null);

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_active_admin()));

drop policy if exists "No direct access to system state" on public.system_state;
revoke all on public.system_state from anon, authenticated;
revoke all on public.allowed_registrations from anon, authenticated;
revoke all on public.profiles from anon, authenticated;
grant select (username, display_name) on public.allowed_registrations to anon, authenticated;
grant select on public.profiles to authenticated;
