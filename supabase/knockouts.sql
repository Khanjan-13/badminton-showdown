-- ============================================================================
-- Knockout Stage Tables for Supabase:
--   1. public.quarter_final_matches
--   2. public.semi_final_matches
--   3. public.final_matches
-- Run this script in Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Quarter-Final Matches (Court 1 & Court 2 only: QF1, QF2 on Court 1; QF3, QF4 on Court 2)
create table if not exists public.quarter_final_matches (
  id text primary key,
  court integer not null check (court in (1, 2)),
  team_a_id bigint not null references public.teams(id),
  team_b_id bigint not null references public.teams(id),
  score_a integer not null default 0 check (score_a >= 0),
  score_b integer not null default 0 check (score_b >= 0),
  winner_team_id bigint null references public.teams(id),
  status text not null default 'upcoming' check (lower(status) in ('upcoming', 'live', 'completed')),
  is_started boolean not null default false,
  updated_by uuid null references auth.users(id),
  updated_at timestamptz not null default now()
);

-- 2. Semi-Final Matches (SF1 on Court 1, SF2 on Court 2)
create table if not exists public.semi_final_matches (
  id text primary key,
  court integer not null check (court in (1, 2)),
  team_a_id bigint not null references public.teams(id),
  team_b_id bigint not null references public.teams(id),
  score_a integer not null default 0 check (score_a >= 0),
  score_b integer not null default 0 check (score_b >= 0),
  winner_team_id bigint null references public.teams(id),
  status text not null default 'upcoming' check (lower(status) in ('upcoming', 'live', 'completed')),
  is_started boolean not null default false,
  updated_by uuid null references auth.users(id),
  updated_at timestamptz not null default now()
);

-- 3. Championship Final Match (FINAL on Court 1)
create table if not exists public.final_matches (
  id text primary key,
  court integer not null default 1 check (court = 1),
  team_a_id bigint not null references public.teams(id),
  team_b_id bigint not null references public.teams(id),
  score_a integer not null default 0 check (score_a >= 0),
  score_b integer not null default 0 check (score_b >= 0),
  winner_team_id bigint null references public.teams(id),
  status text not null default 'upcoming' check (lower(status) in ('upcoming', 'live', 'completed')),
  is_started boolean not null default false,
  updated_by uuid null references auth.users(id),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- Helper functions using safe JSON extraction (works with assigned_court or court)
-- ============================================================================
create or replace function public.is_admin_or_referee_1()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and coalesce((to_jsonb(p)->>'is_active')::boolean, (to_jsonb(p)->>'active')::boolean, true) = true
      and (
        lower(coalesce(to_jsonb(p)->>'role', '')) = 'admin'
        or (
          lower(coalesce(to_jsonb(p)->>'role', '')) = 'referee'
          and (
            coalesce((to_jsonb(p)->>'assigned_court')::int, (to_jsonb(p)->>'court')::int) = 1
            or lower(coalesce(to_jsonb(p)->>'email', '')) like '%khanjan%'
            or lower(coalesce(to_jsonb(p)->>'display_name', to_jsonb(p)->>'name', '')) like '%khanjan%'
          )
        )
      )
  );
$$;

create or replace function public.can_score_knockout_court(target_court integer)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and coalesce((to_jsonb(p)->>'is_active')::boolean, (to_jsonb(p)->>'active')::boolean, true) = true
      and (
        lower(coalesce(to_jsonb(p)->>'role', '')) = 'admin'
        or (
          lower(coalesce(to_jsonb(p)->>'role', '')) = 'referee'
          and coalesce((to_jsonb(p)->>'assigned_court')::int, (to_jsonb(p)->>'court')::int) = target_court
        )
      )
  );
$$;

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
alter table public.quarter_final_matches enable row level security;
alter table public.semi_final_matches enable row level security;
alter table public.final_matches enable row level security;

-- Public & authenticated read access (only started matches visible to anon/non-managers; Ref 1 & Admin see drafts too)
drop policy if exists "qf_select" on public.quarter_final_matches;
create policy "qf_select" on public.quarter_final_matches
  for select to anon, authenticated
  using (is_started = true or public.is_admin_or_referee_1());

drop policy if exists "sf_select" on public.semi_final_matches;
create policy "sf_select" on public.semi_final_matches
  for select to anon, authenticated
  using (is_started = true or public.is_admin_or_referee_1());

drop policy if exists "final_select" on public.final_matches;
create policy "final_select" on public.final_matches
  for select to anon, authenticated
  using (is_started = true or public.is_admin_or_referee_1());

-- Only Referee 1 (Khanjan) or Admin can insert/delete (shuffle/start)
drop policy if exists "qf_manage_insert" on public.quarter_final_matches;
create policy "qf_manage_insert" on public.quarter_final_matches
  for insert to authenticated
  with check (public.is_admin_or_referee_1());

drop policy if exists "qf_manage_delete" on public.quarter_final_matches;
create policy "qf_manage_delete" on public.quarter_final_matches
  for delete to authenticated
  using (public.is_admin_or_referee_1());

drop policy if exists "sf_manage_insert" on public.semi_final_matches;
create policy "sf_manage_insert" on public.semi_final_matches
  for insert to authenticated
  with check (public.is_admin_or_referee_1());

drop policy if exists "sf_manage_delete" on public.semi_final_matches;
create policy "sf_manage_delete" on public.semi_final_matches
  for delete to authenticated
  using (public.is_admin_or_referee_1());

drop policy if exists "final_manage_insert" on public.final_matches;
create policy "final_manage_insert" on public.final_matches
  for insert to authenticated
  with check (public.is_admin_or_referee_1());

drop policy if exists "final_manage_delete" on public.final_matches;
create policy "final_manage_delete" on public.final_matches
  for delete to authenticated
  using (public.is_admin_or_referee_1());

-- Updates: Referee 1/Admin can start/reshuffle; assigned court referee (Court 1 or 2) can score non-completed started matches
drop policy if exists "qf_update" on public.quarter_final_matches;
create policy "qf_update" on public.quarter_final_matches
  for update to authenticated
  using (
    public.is_admin_or_referee_1()
    or (is_started = true and lower(status) <> 'completed' and public.can_score_knockout_court(court))
  )
  with check (
    public.is_admin_or_referee_1()
    or (is_started = true and public.can_score_knockout_court(court))
  );

drop policy if exists "sf_update" on public.semi_final_matches;
create policy "sf_update" on public.semi_final_matches
  for update to authenticated
  using (
    public.is_admin_or_referee_1()
    or (is_started = true and lower(status) <> 'completed' and public.can_score_knockout_court(court))
  )
  with check (
    public.is_admin_or_referee_1()
    or (is_started = true and public.can_score_knockout_court(court))
  );

drop policy if exists "final_update" on public.final_matches;
create policy "final_update" on public.final_matches
  for update to authenticated
  using (
    public.is_admin_or_referee_1()
    or (is_started = true and lower(status) <> 'completed' and public.can_score_knockout_court(court))
  )
  with check (
    public.is_admin_or_referee_1()
    or (is_started = true and public.can_score_knockout_court(court))
  );

-- ============================================================================
-- Table Grants & Realtime Publication
-- ============================================================================
grant usage on schema public to anon, authenticated;
grant select on public.quarter_final_matches to anon, authenticated;
grant insert, update, delete on public.quarter_final_matches to authenticated;
grant select on public.semi_final_matches to anon, authenticated;
grant insert, update, delete on public.semi_final_matches to authenticated;
grant select on public.final_matches to anon, authenticated;
grant insert, update, delete on public.final_matches to authenticated;

do $$
begin
  alter publication supabase_realtime add table public.quarter_final_matches;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.semi_final_matches;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.final_matches;
exception when duplicate_object then null;
end $$;
