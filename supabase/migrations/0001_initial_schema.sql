create type public.user_roles as enum ('super_admin', 'tournament_admin', 'match_official', 'team_manager', 'player', 'public');

create type public.tournament_format as enum ('single_elimination', 'double_elimination', 'round_robin', 'group_stage_knockout');
create type public.tournament_status as enum ('draft', 'registration', 'active', 'completed', 'cancelled');
create type public.visibility as enum ('public', 'private');
create type public.registration_status as enum ('pending', 'approved', 'rejected', 'cancelled');
create type public.match_status as enum ('scheduled', 'live', 'completed', 'cancelled', 'walkover');
create type public.result_status as enum ('pending', 'verified', 'rejected');
create type public.team_status as enum ('active', 'inactive', 'suspended');
create type public.team_member_role as enum ('manager', 'captain', 'player', 'coach');
create type public.statistic_value_type as enum ('number', 'duration', 'boolean');
create type public.statistic_applies_to as enum ('team', 'player');
create type public.standing_entity_type as enum ('team', 'player');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null check (email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
  display_name text not null check (char_length(display_name) between 2 and 80),
  avatar_url text,
  phone text check (phone is null or char_length(phone) between 7 and 30),
  role public.user_roles not null default 'public',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.games (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  developer text,
  logo_url text,
  category text,
  mode text,
  min_team_size integer not null default 1 check (min_team_size >= 1),
  max_team_size integer not null check (max_team_size >= min_team_size),
  scoring_config jsonb not null default '{}'::jsonb check (jsonb_typeof(scoring_config) = 'object'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint games_slug_key unique (slug)
);

create table public.game_statistic_definitions (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  key text not null check (key ~ '^[a-z][a-z0-9_]*$'),
  label text not null check (char_length(label) between 1 and 80),
  value_type public.statistic_value_type not null,
  applies_to public.statistic_applies_to not null,
  required boolean not null default false,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(),
  constraint game_statistic_definitions_game_id_key_key unique (game_id, key)
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  tag text not null check (tag ~ '^[A-Z0-9]{2,6}$'),
  description text,
  logo_url text,
  captain_id uuid,
  game_ids uuid[] not null default '{}'::uuid[],
  status public.team_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint teams_slug_key unique (slug)
);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles(id) on delete set null,
  username text not null check (char_length(username) between 2 and 60),
  display_name text not null check (char_length(display_name) between 2 and 80),
  avatar_url text,
  country text check (country ~ '^[A-Z]{2,3}$'),
  game_ids uuid[] not null default '{}'::uuid[],
  game_user_id text,
  team_id uuid references public.teams(id) on delete set null,
  verified boolean not null default false,
  email text check (email is null or email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
  phone text check (phone is null or char_length(phone) between 7 and 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.teams
  add constraint teams_captain_id_fkey
  foreign key (captain_id) references public.players(id) on delete set null;

create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  player_id uuid references public.players(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  role public.team_member_role not null default 'player',
  jersey_number integer check (jersey_number between 0 and 999),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  constraint team_members_entity_check check (player_id is not null or user_id is not null),
  constraint team_members_period_check check (left_at is null or left_at >= joined_at)
);

create table public.tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 160),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  game_id uuid not null references public.games(id) on delete restrict,
  format public.tournament_format not null,
  category text,
  individual boolean not null default false,
  logo_url text,
  banner_url text,
  status public.tournament_status not null default 'draft',
  visibility public.visibility not null default 'public',
  registration_start timestamptz not null default now(),
  registration_end timestamptz not null default (now() + interval '30 days'),
  start_at timestamptz not null default (now() + interval '31 days'),
  end_at timestamptz not null default (now() + interval '35 days'),
  min_teams integer not null default 2 check (min_teams >= 1),
  max_teams integer not null default 16 check (max_teams >= min_teams),
  max_players integer not null default 0 check (max_players >= 0),
  prize_pool numeric(14, 2) not null default 0 check (prize_pool >= 0),
  rules text,
  tie_breakers text[] not null default '{}'::text[],
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tournaments_slug_key unique (slug),
  constraint tournaments_registration_period_check check (registration_end > registration_start),
  constraint tournaments_event_period_check check (end_at > start_at)
);

create table public.registrations (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  team_id uuid references public.teams(id) on delete cascade,
  player_id uuid references public.players(id) on delete cascade,
  status public.registration_status not null default 'pending',
  submitted_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint registrations_entity_check check ((team_id is not null) <> (player_id is not null)),
  constraint registrations_decision_check check (
    (status in ('approved', 'rejected') and decided_at is not null and decided_by is not null)
    or (status in ('pending', 'cancelled'))
  )
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  stage text not null check (char_length(stage) between 2 and 40),
  round integer not null check (round >= 0),
  round_label text not null check (char_length(round_label) between 1 and 80),
  match_order integer not null check (match_order >= 0),
  bracket_position integer check (bracket_position >= 0),
  group_id uuid,
  team_a_id uuid references public.teams(id) on delete set null,
  team_b_id uuid references public.teams(id) on delete set null,
  bye_team_id uuid references public.teams(id) on delete set null,
  scheduled_at timestamptz not null default now(),
  status public.match_status not null default 'scheduled',
  official_id uuid references public.profiles(id) on delete set null,
  next_winner_match_id uuid references public.matches(id) on delete set null,
  next_loser_match_id uuid references public.matches(id) on delete set null,
  winner_team_id uuid references public.teams(id) on delete set null,
  stream_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint matches_distinct_teams_check check (team_a_id is null or team_b_id is null or team_a_id <> team_b_id),
  constraint matches_stream_check check (stream_url is null or stream_url ~ '^https://')
);

create table public.match_results (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null unique references public.matches(id) on delete cascade,
  team_a_score integer not null check (team_a_score >= 0),
  team_b_score integer not null check (team_b_score >= 0),
  winner_team_id uuid references public.teams(id) on delete set null,
  status public.result_status not null default 'pending',
  submitted_by uuid not null references public.profiles(id) on delete restrict,
  submitted_at timestamptz not null default now(),
  verified_by uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  notes text,
  statistics jsonb not null default '{}'::jsonb check (jsonb_typeof(statistics) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint match_results_winner_score_check check (team_a_score <> team_b_score or winner_team_id is null),
  constraint match_results_verification_check check (
    (status = 'pending' and verified_by is null and verified_at is null)
    or (status in ('verified', 'rejected') and verified_by is not null and verified_at is not null)
  )
);

create table public.scorecards (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  game_id uuid not null references public.games(id) on delete restrict,
  team_id uuid references public.teams(id) on delete cascade,
  player_id uuid references public.players(id) on delete cascade,
  statistics jsonb not null default '{}'::jsonb check (jsonb_typeof(statistics) = 'object'),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint scorecards_entity_check check ((team_id is not null) <> (player_id is not null))
);

create table public.standings (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  entity_type public.standing_entity_type not null,
  entity_id uuid not null,
  group_id uuid,
  played integer not null default 0 check (played >= 0),
  wins integer not null default 0 check (wins >= 0),
  draws integer not null default 0 check (draws >= 0),
  losses integer not null default 0 check (losses >= 0),
  points integer not null default 0,
  score_for integer not null default 0,
  score_against integer not null default 0,
  score_difference integer not null default 0,
  win_percentage numeric(5, 2) not null default 0 check (win_percentage between 0 and 100),
  streak text not null default '',
  updated_at timestamptz not null default now(),
  constraint standings_record_check check (played = wins + draws + losses),
  constraint standings_difference_check check (score_difference = score_for - score_against)
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null check (char_length(action) between 2 and 120),
  entity_type text not null check (char_length(entity_type) between 2 and 80),
  entity_id uuid not null,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  body text not null check (char_length(body) between 1 and 2000),
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index profiles_email_lower_key on public.profiles (lower(email));
create unique index games_name_lower_key on public.games (lower(name));
create unique index teams_name_lower_key on public.teams (lower(name));
create unique index teams_tag_upper_key on public.teams (upper(tag));
create unique index players_username_lower_key on public.players (lower(username));
create unique index players_email_lower_key on public.players (lower(email)) where email is not null;

create unique index team_members_team_player_key on public.team_members (team_id, player_id) where player_id is not null;
create unique index team_members_team_user_key on public.team_members (team_id, user_id) where user_id is not null;
create index team_members_user_id_idx on public.team_members (user_id);
create index team_members_player_id_idx on public.team_members (player_id);

create index games_active_idx on public.games (active);
create index games_created_at_idx on public.games (created_at desc);
create index statistic_definitions_game_sort_idx on public.game_statistic_definitions (game_id, sort_order);
create index teams_status_idx on public.teams (status);
create index players_user_id_idx on public.players (user_id);
create index players_team_id_idx on public.players (team_id);
create index players_verified_idx on public.players (verified);

create index tournaments_game_status_idx on public.tournaments (game_id, status);
create index tournaments_visibility_status_idx on public.tournaments (visibility, status);
create index tournaments_created_by_idx on public.tournaments (created_by);
create index registrations_tournament_status_idx on public.registrations (tournament_id, status);
create index registrations_team_id_idx on public.registrations (team_id);
create index registrations_player_id_idx on public.registrations (player_id);
create index registrations_decided_by_idx on public.registrations (decided_by);

create unique index matches_fixture_key on public.matches (
  tournament_id,
  stage,
  round,
  match_order,
  coalesce(group_id, '00000000-0000-0000-0000-000000000000'::uuid)
);
create index matches_tournament_schedule_idx on public.matches (tournament_id, scheduled_at, match_order);
create index matches_tournament_stage_round_idx on public.matches (tournament_id, stage, round);
create index matches_official_id_idx on public.matches (official_id);
create index matches_next_winner_idx on public.matches (next_winner_match_id);
create index matches_next_loser_idx on public.matches (next_loser_match_id);
create index matches_team_a_idx on public.matches (team_a_id);
create index matches_team_b_idx on public.matches (team_b_id);
create index matches_group_id_idx on public.matches (group_id);

create index match_results_status_idx on public.match_results (status, submitted_at desc);
create index match_results_submitted_by_idx on public.match_results (submitted_by);
create index match_results_verified_by_idx on public.match_results (verified_by);
create unique index scorecards_team_key on public.scorecards (match_id, game_id, team_id) where team_id is not null;
create unique index scorecards_player_key on public.scorecards (match_id, game_id, player_id) where player_id is not null;
create index scorecards_match_id_idx on public.scorecards (match_id);
create index scorecards_player_id_idx on public.scorecards (player_id);

create unique index standings_unique_key on public.standings (
  tournament_id,
  entity_type,
  entity_id,
  coalesce(group_id, '00000000-0000-0000-0000-000000000000'::uuid)
);
create index standings_tournament_entity_idx on public.standings (tournament_id, entity_type, points desc, score_difference desc);
create index standings_group_idx on public.standings (tournament_id, group_id);

create index audit_logs_actor_created_idx on public.audit_logs (actor_id, created_at desc);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id, created_at desc);
create index notifications_user_unread_idx on public.notifications (user_id, is_read, created_at desc);
