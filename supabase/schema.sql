-- ============================================================================
-- ShuttleOS - Badminton Tournament Management Schema for Supabase (PostgreSQL)
-- Run this script in your Supabase Project -> SQL Editor
-- ============================================================================

-- 1. User Profiles (linked to Supabase Auth users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  display_name text not null,
  role text not null check (lower(role) in ('admin', 'referee')),
  assigned_court integer null check (assigned_court between 1 and 3),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. Teams (15 doubles teams)
create table if not exists public.teams (
  team_id integer primary key,
  team_number integer not null unique,
  team_name text not null,
  player_1 text not null,
  player_2 text not null
);

-- 3. Referees
create table if not exists public.referees (
  referee_id text primary key,
  name text not null,
  email text not null,
  assigned_court integer not null check (assigned_court between 1 and 3),
  role text not null default 'Court Referee',
  active boolean not null default true
);

-- 4. Matches (15 single-game matches across 5 rounds & 3 courts)
create table if not exists public.matches (
  match_id text primary key,
  round integer not null check (round >= 1),
  court integer not null check (court between 1 and 3),
  team_a_id integer not null references public.teams(team_id),
  team_b_id integer not null references public.teams(team_id),
  score_a integer not null default 0 check (score_a >= 0),
  score_b integer not null default 0 check (score_b >= 0),
  winner_team_id integer null references public.teams(team_id),
  status text not null default 'Upcoming' check (status in ('Upcoming', 'Live', 'Completed')),
  referee_id text null,
  updated_at timestamptz not null default now()
);

-- 5. Settings (key-value store)
create table if not exists public.settings (
  key text primary key,
  value text not null
);

-- 6. Audit Log
create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid null references auth.users(id) on delete set null,
  match_id text not null,
  action text not null,
  old_value jsonb null,
  new_value jsonb null,
  created_at timestamptz not null default now()
);

-- 7. Official Leaderboard View (backend source of truth)
create or replace view public.leaderboard as
with completed as (
  select * from public.matches where status = 'Completed'
),
team_stats as (
  select
    t.team_id,
    t.team_number,
    t.team_name,
    t.player_1,
    t.player_2,
    count(m.match_id)::int as matches_played,
    coalesce(sum(case when m.winner_team_id = t.team_id then 1 else 0 end), 0)::int as wins,
    coalesce(sum(case when m.winner_team_id is not null and m.winner_team_id <> t.team_id then 1 else 0 end), 0)::int as losses,
    coalesce(sum(case when m.team_a_id = t.team_id then m.score_a when m.team_b_id = t.team_id then m.score_b else 0 end), 0)::int as points_scored,
    coalesce(sum(case when m.team_a_id = t.team_id then m.score_b when m.team_b_id = t.team_id then m.score_a else 0 end), 0)::int as points_conceded
  from public.teams t
  left join completed m
    on m.team_a_id = t.team_id or m.team_b_id = t.team_id
  group by t.team_id, t.team_number, t.team_name, t.player_1, t.player_2
)
select
  row_number() over (
    order by wins desc, (points_scored - points_conceded) desc, points_scored desc, team_number asc
  )::int as rank,
  team_id,
  team_number,
  team_name,
  player_1,
  player_2,
  matches_played,
  wins,
  losses,
  points_scored,
  points_conceded,
  (points_scored - points_conceded)::int as point_difference
from team_stats;

-- ============================================================================
-- Helper Functions & Row Level Security (RLS)
-- ============================================================================

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select lower(role) from public.profiles where id = auth.uid() and active = true;
$$;

create or replace function public.current_user_court()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select assigned_court from public.profiles where id = auth.uid() and active = true;
$$;

alter table public.profiles enable row level security;
alter table public.teams enable row level security;
alter table public.referees enable row level security;
alter table public.matches enable row level security;
alter table public.settings enable row level security;
alter table public.audit_log enable row level security;

-- Profiles: users read their own profile; admins read all
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.current_user_role() = 'admin');

-- Public read access for Live Scoreboard (teams, matches, settings)
drop policy if exists "teams_public_read" on public.teams;
create policy "teams_public_read" on public.teams
  for select to anon, authenticated
  using (true);

drop policy if exists "matches_public_read" on public.matches;
create policy "matches_public_read" on public.matches
  for select to anon, authenticated
  using (true);

drop policy if exists "settings_public_read" on public.settings;
create policy "settings_public_read" on public.settings
  for select to anon, authenticated
  using (true);

-- Referees directory readable by authenticated users
drop policy if exists "referees_auth_read" on public.referees;
create policy "referees_auth_read" on public.referees
  for select to authenticated
  using (true);

-- Settings writable by Admin only
drop policy if exists "settings_admin_write" on public.settings;
create policy "settings_admin_write" on public.settings
  for all to authenticated
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

drop policy if exists "settings_knockout_referee_write" on public.settings;
create policy "settings_knockout_referee_write" on public.settings
  for all to authenticated
  using (
    key = 'knockout_state_json'
    and public.current_user_role() = 'referee'
    and public.current_user_court() in (1, 2)
  )
  with check (
    key = 'knockout_state_json'
    and public.current_user_role() = 'referee'
    and public.current_user_court() in (1, 2)
  );

-- Matches updatable by Admin (any match) or Referee (assigned court, including editing completed matches) or Referee 1 (reset)
drop policy if exists "matches_admin_update" on public.matches;
create policy "matches_admin_update" on public.matches
  for update to authenticated
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

drop policy if exists "matches_referee_update" on public.matches;
create policy "matches_referee_update" on public.matches
  for update to authenticated
  using (
    public.current_user_role() = 'referee'
    and (court = public.current_user_court() or public.current_user_court() = 1)
  )
  with check (
    public.current_user_role() = 'referee'
    and (court = public.current_user_court() or public.current_user_court() = 1)
  );

-- Audit log insertable by authenticated officials, readable by admin
drop policy if exists "audit_insert_auth" on public.audit_log;
create policy "audit_insert_auth" on public.audit_log
  for insert to authenticated
  with check (true);

drop policy if exists "audit_select_admin" on public.audit_log;
create policy "audit_select_admin" on public.audit_log
  for select to authenticated
  using (public.current_user_role() = 'admin');

-- Grant access on leaderboard view
grant select on public.leaderboard to anon, authenticated;

-- ============================================================================
-- Seed Data: 15 Teams, 7 Referees, 15 Matches, Default Settings
-- ============================================================================

insert into public.teams (team_id, team_number, team_name, player_1, player_2) values
  (1, 1, 'Team 1', 'Khanjan', 'Riddhi'),
  (2, 2, 'Team 2', 'Twinkle', 'Chhaya'),
  (3, 3, 'Team 3', 'Anushka', 'Rohan'),
  (4, 4, 'Team 4', 'Dipen', 'Kashyap'),
  (5, 5, 'Team 5', 'Jaimin', 'Mehul'),
  (6, 6, 'Team 6', 'Chintu', 'Lokesh'),
  (7, 7, 'Team 7', 'Abhishek', 'Dhyey'),
  (8, 8, 'Team 8', 'Pratik', 'Kushal'),
  (9, 9, 'Team 9', 'Jaydev', 'Nikhil'),
  (10, 10, 'Team 10', 'Vinita', 'Vaisakh'),
  (11, 11, 'Team 11', 'Divyesh', 'Vivek'),
  (12, 12, 'Team 12', 'Vraj', 'Dishank'),
  (13, 13, 'Team 13', 'Bhavik', 'Shubham'),
  (14, 14, 'Team 14', 'Bhaumik', 'Musaib'),
  (15, 15, 'Team 15', 'Gajendra', 'Vaisakh')
on conflict (team_id) do nothing;

insert into public.referees (referee_id, name, email, assigned_court, role, active) values
  ('REF-01', 'Jaydev Sir', 'jaydev@showdown.app', 1, 'Lead Court Referee', true),
  ('REF-02', 'Kashyap Bhai', 'kashyap@showdown.app', 1, 'Court Referee', true),
  ('REF-03', 'Khanjan', 'khanjan@showdown.app', 1, 'Court Referee', true),
  ('REF-04', 'Abhishek Bhai', 'abhishek@showdown.app', 2, 'Lead Court Referee', true),
  ('REF-05', 'Bhavik Bhai', 'bhavik@showdown.app', 2, 'Court Referee', true),
  ('REF-06', 'Vraj Bhai', 'vraj@showdown.app', 3, 'Lead Court Referee', true),
  ('REF-07', 'Lokesh Bhai', 'lokesh@showdown.app', 3, 'Court Referee', true)
on conflict (referee_id) do nothing;

insert into public.matches (match_id, round, court, team_a_id, team_b_id, score_a, score_b, winner_team_id, status) values
  ('M01', 1, 1, 4, 9, 0, 0, null, 'Upcoming'),
  ('M02', 1, 2, 7, 10, 0, 0, null, 'Upcoming'),
  ('M03', 1, 3, 6, 12, 0, 0, null, 'Upcoming'),
  ('M04', 2, 1, 1, 8, 0, 0, null, 'Upcoming'),
  ('M05', 2, 2, 3, 5, 0, 0, null, 'Upcoming'),
  ('M06', 2, 3, 15, 11, 0, 0, null, 'Upcoming'),
  ('M07', 3, 1, 4, 1, 0, 0, null, 'Upcoming'),
  ('M08', 3, 2, 13, 2, 0, 0, null, 'Upcoming'),
  ('M09', 3, 3, 12, 14, 0, 0, null, 'Upcoming'),
  ('M10', 4, 1, 15, 2, 0, 0, null, 'Upcoming'),
  ('M11', 4, 2, 7, 3, 0, 0, null, 'Upcoming'),
  ('M12', 4, 3, 14, 6, 0, 0, null, 'Upcoming'),
  ('M13', 5, 1, 9, 8, 0, 0, null, 'Upcoming'),
  ('M14', 5, 2, 13, 11, 0, 0, null, 'Upcoming'),
  ('M15', 5, 3, 10, 5, 0, 0, null, 'Upcoming')
on conflict (match_id) do nothing;

insert into public.settings (key, value) values
  ('tournament_name', 'Badminton Showdown 2026'),
  ('subtitle', 'Annual Doubles Championship'),
  ('venue', 'Main Indoor Sports Complex'),
  ('total_courts', '3'),
  ('total_rounds', '5'),
  ('scoring_rule_label', 'Single Game • Standard Rally Scoring'),
  ('scoring_rule_note', 'Each match consists of a single game. Scoring limit and tie-break rules are managed by tournament officials.'),
  ('allow_score_correction', 'true'),
  ('public_refresh_interval_sec', '5')
on conflict (key) do nothing;

-- ============================================================================
-- Example: After creating Auth users in Supabase Authentication -> Users,
-- insert matching rows into public.profiles:
--
-- insert into public.profiles (id, email, display_name, role, assigned_court, active)
-- values
--   ('<ADMIN_AUTH_UUID>', 'admin@showdown.app', 'Tournament Admin', 'Admin', null, true),
--   ('<REF1_AUTH_UUID>', 'khanjan@gmail.com', 'Khanjan', 'Referee', 1, true),
--   ('<REF2_AUTH_UUID>', 'bhavik@gmail.com', 'Bhavik Bhai', 'Referee', 2, true),
--   ('<REF3_AUTH_UUID>', 'lokesh@gmail.com', 'Lokesh Bhai', 'Referee', 3, true);
-- ============================================================================
