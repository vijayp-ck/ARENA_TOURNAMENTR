insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_user_meta_data, created_at, updated_at, is_super_admin)
values
  ('00000000-0000-0000-0000-000000000000', '11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'super.admin@example.com', '2026-01-01T00:00:00Z', jsonb_build_object('display_name', 'Avery Admin', 'role', 'super_admin'), '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', false),
  ('00000000-0000-0000-0000-000000000000', '22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'tournament.admin@example.com', '2026-01-01T00:00:00Z', jsonb_build_object('display_name', 'Blair Organizer', 'role', 'tournament_admin'), '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', false),
  ('00000000-0000-0000-0000-000000000000', '33333333-3333-4333-8333-333333333333', 'authenticated', 'authenticated', 'match.official@example.com', '2026-01-01T00:00:00Z', jsonb_build_object('display_name', 'Casey Referee', 'role', 'match_official'), '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', false),
  ('00000000-0000-0000-0000-000000000000', '44444444-4444-4444-8444-444444444444', 'authenticated', 'authenticated', 'team.manager@example.com', '2026-01-01T00:00:00Z', jsonb_build_object('display_name', 'Dana Coach', 'role', 'team_manager'), '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', false),
  ('00000000-0000-0000-0000-000000000000', '55555555-5555-4555-8555-555555555555', 'authenticated', 'authenticated', 'player.one@example.com', '2026-01-01T00:00:00Z', jsonb_build_object('display_name', 'Nova Fox', 'role', 'player'), '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', false),
  ('00000000-0000-0000-0000-000000000000', '66666666-6666-4666-8666-666666666666', 'authenticated', 'authenticated', 'public.user@example.com', '2026-01-01T00:00:00Z', jsonb_build_object('display_name', 'Public Viewer', 'role', 'public'), '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', false)
on conflict (id) do nothing;

insert into public.profiles (id, email, display_name, role, active)
values
  ('11111111-1111-4111-8111-111111111111', 'super.admin@example.com', 'Avery Admin', 'super_admin', true),
  ('22222222-2222-4222-8222-222222222222', 'tournament.admin@example.com', 'Blair Organizer', 'tournament_admin', true),
  ('33333333-3333-4333-8333-333333333333', 'match.official@example.com', 'Casey Referee', 'match_official', true),
  ('44444444-4444-4444-8444-444444444444', 'team.manager@example.com', 'Dana Coach', 'team_manager', true),
  ('55555555-5555-4555-8555-555555555555', 'player.one@example.com', 'Nova Fox', 'player', true),
  ('66666666-6666-4666-8666-666666666666', 'public.user@example.com', 'Public Viewer', 'public', true)
on conflict (id) do update set
  email = excluded.email,
  display_name = excluded.display_name,
  role = excluded.role,
  active = excluded.active,
  updated_at = now();

insert into public.games (id, name, slug, description, developer, logo_url, category, mode, min_team_size, max_team_size, scoring_config, active)
values
  ('10000000-0000-4000-8000-000000000001', 'Neon Circuit Arena', 'neon-circuit-arena', 'Synthetic arena shooter with circuit control objectives.', 'Arcade Vectors', null, 'arena', '5v5', 5, 5, '{"round_wins": 3, "objective_points": 10}'::jsonb, true),
  ('10000000-0000-4000-8000-000000000002', 'Pixel Frontier', 'pixel-frontier', 'Synthetic tactical platformer with district control.', 'Sprite Foundry', null, 'platformer', '3v3', 3, 3, '{"round_wins": 2, "zone_points": 5}'::jsonb, true),
  ('10000000-0000-4000-8000-000000000003', 'Void Tactics', 'void-tactics', 'Synthetic strategy title with asymmetric squads.', 'Orbital Works', null, 'strategy', '4v4', 4, 4, '{"round_wins": 3, "objective_points": 8}'::jsonb, true)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  developer = excluded.developer,
  category = excluded.category,
  mode = excluded.mode,
  min_team_size = excluded.min_team_size,
  max_team_size = excluded.max_team_size,
  scoring_config = excluded.scoring_config,
  active = excluded.active,
  updated_at = now();

insert into public.game_statistic_definitions (id, game_id, key, label, value_type, applies_to, required, sort_order)
values
  ('11000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'kills', 'Kills', 'number', 'player', true, 1),
  ('11000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'objectives', 'Objectives', 'number', 'team', true, 2),
  ('11000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'zones', 'Zones Captured', 'number', 'team', true, 1),
  ('11000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', 'assists', 'Assists', 'number', 'player', false, 2),
  ('11000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000003', 'sector_control', 'Sector Control', 'duration', 'team', true, 1),
  ('11000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000003', 'first_objective', 'First Objective', 'boolean', 'player', false, 2)
on conflict (game_id, key) do update set
  label = excluded.label,
  value_type = excluded.value_type,
  applies_to = excluded.applies_to,
  required = excluded.required,
  sort_order = excluded.sort_order;

insert into public.teams (id, name, slug, tag, description, game_ids, status)
values
  ('20000000-0000-4000-8000-000000000001', 'Neon Wolves', 'neon-wolves', 'NWOL', 'Synthetic squad known for fast rotations.', '{10000000-0000-4000-8000-000000000001}'::uuid[], 'active'),
  ('20000000-0000-4000-8000-000000000002', 'Quantum Circuit', 'quantum-circuit', 'QCRT', 'Synthetic squad focused on objective control.', '{10000000-0000-4000-8000-000000000001}'::uuid[], 'active'),
  ('20000000-0000-4000-8000-000000000003', 'Pixel Ronin', 'pixel-ronin', 'PRON', 'Synthetic squad with flexible formations.', '{10000000-0000-4000-8000-000000000002}'::uuid[], 'active'),
  ('20000000-0000-4000-8000-000000000004', 'Void Runners', 'void-runners', 'VRUN', 'Synthetic squad that favors late comebacks.', '{10000000-0000-4000-8000-000000000003}'::uuid[], 'active'),
  ('20000000-0000-4000-8000-000000000005', 'Solar Phantoms', 'solar-phantoms', 'SPHAN', 'Synthetic squad with disciplined defense.', '{10000000-0000-4000-8000-000000000001}'::uuid[], 'active'),
  ('20000000-0000-4000-8000-000000000006', 'Gravity Koi', 'gravity-koi', 'GRKOI', 'Synthetic squad known for calculated aggression.', '{10000000-0000-4000-8000-000000000002}'::uuid[], 'active'),
  ('20000000-0000-4000-8000-000000000007', 'Crystal Vipers', 'crystal-vipers', 'CVIP', 'Synthetic squad with precise utility timing.', '{10000000-0000-4000-8000-000000000003}'::uuid[], 'active'),
  ('20000000-0000-4000-8000-000000000008', 'Ember Pandas', 'ember-pandas', 'EMPA', 'Synthetic squad built around sustained pressure.', '{10000000-0000-4000-8000-000000000001}'::uuid[], 'active')
on conflict (slug) do update set
  name = excluded.name,
  tag = excluded.tag,
  description = excluded.description,
  game_ids = excluded.game_ids,
  status = excluded.status,
  updated_at = now();

insert into public.players (id, user_id, username, display_name, country, game_ids, game_user_id, team_id, verified, email, phone)
values
  ('30000000-0000-4000-8000-000000000001', '55555555-5555-4555-8555-555555555555', 'NovaFox', 'Nova Fox', 'US', '{10000000-0000-4000-8000-000000000001}'::uuid[], 'nova-fox-001', '20000000-0000-4000-8000-000000000001', true, 'novafox@example.com', '000-000-0001'),
  ('30000000-0000-4000-8000-000000000002', null, 'ByteTide', 'Byte Tide', 'CA', '{10000000-0000-4000-8000-000000000001}'::uuid[], 'byte-tide-002', '20000000-0000-4000-8000-000000000001', true, 'bytetide@example.com', '000-000-0002'),
  ('30000000-0000-4000-8000-000000000003', null, 'GlitchOwl', 'Glitch Owl', 'GB', '{10000000-0000-4000-8000-000000000001}'::uuid[], 'glitch-owl-003', '20000000-0000-4000-8000-000000000002', true, 'glitchowl@example.com', '000-000-0003'),
  ('30000000-0000-4000-8000-000000000004', null, 'ArcRider', 'Arc Rider', 'JP', '{10000000-0000-4000-8000-000000000001}'::uuid[], 'arc-rider-004', '20000000-0000-4000-8000-000000000002', true, 'arcrider@example.com', '000-000-0004'),
  ('30000000-0000-4000-8000-000000000005', null, 'EchoVolt', 'Echo Volt', 'KR', '{10000000-0000-4000-8000-000000000002}'::uuid[], 'echo-volt-005', '20000000-0000-4000-8000-000000000003', true, 'echovolt@example.com', '000-000-0005'),
  ('30000000-0000-4000-8000-000000000006', null, 'ZeroKite', 'Zero Kite', 'FR', '{10000000-0000-4000-8000-000000000002}'::uuid[], 'zero-kite-006', '20000000-0000-4000-8000-000000000003', true, 'zerokite@example.com', '000-000-0006'),
  ('30000000-0000-4000-8000-000000000007', null, 'LumaShark', 'Luma Shark', 'AU', '{10000000-0000-4000-8000-000000000002}'::uuid[], 'luma-shark-007', '20000000-0000-4000-8000-000000000004', true, 'lumashark@example.com', '000-000-0007'),
  ('30000000-0000-4000-8000-000000000008', null, 'IronMoth', 'Iron Moth', 'DE', '{10000000-0000-4000-8000-000000000003}'::uuid[], 'iron-moth-008', '20000000-0000-4000-8000-000000000004', true, 'ironmoth@example.com', '000-000-0008'),
  ('30000000-0000-4000-8000-000000000009', null, 'CyanComet', 'Cyan Comet', 'BR', '{10000000-0000-4000-8000-000000000003}'::uuid[], 'cyan-comet-009', '20000000-0000-4000-8000-000000000005', true, 'cyancomet@example.com', '000-000-0009'),
  ('30000000-0000-4000-8000-000000000010', null, 'DustPanda', 'Dust Panda', 'SE', '{10000000-0000-4000-8000-000000000001}'::uuid[], 'dust-panda-010', '20000000-0000-4000-8000-000000000005', true, 'dustpanda@example.com', '000-000-0010'),
  ('30000000-0000-4000-8000-000000000011', null, 'VegaCrab', 'Vega Crab', 'ES', '{10000000-0000-4000-8000-000000000003}'::uuid[], 'vega-crab-011', '20000000-0000-4000-8000-000000000006', true, 'vegacrab@example.com', '000-000-0011'),
  ('30000000-0000-4000-8000-000000000012', null, 'MoonLynx', 'Moon Lynx', 'NO', '{10000000-0000-4000-8000-000000000002}'::uuid[], 'moon-lynx-012', '20000000-0000-4000-8000-000000000007', false, 'moonlynx@example.com', '000-000-0012')
on conflict (username) do update set
  display_name = excluded.display_name,
  country = excluded.country,
  game_ids = excluded.game_ids,
  game_user_id = excluded.game_user_id,
  team_id = excluded.team_id,
  verified = excluded.verified,
  email = excluded.email,
  phone = excluded.phone,
  updated_at = now();

update public.teams
set captain_id = case id
  when '20000000-0000-4000-8000-000000000001'::uuid then '30000000-0000-4000-8000-000000000001'::uuid
  when '20000000-0000-4000-8000-000000000002'::uuid then '30000000-0000-4000-8000-000000000003'::uuid
  when '20000000-0000-4000-8000-000000000003'::uuid then '30000000-0000-4000-8000-000000000005'::uuid
  when '20000000-0000-4000-8000-000000000004'::uuid then '30000000-0000-4000-8000-000000000007'::uuid
  when '20000000-0000-4000-8000-000000000005'::uuid then '30000000-0000-4000-8000-000000000009'::uuid
  when '20000000-0000-4000-8000-000000000006'::uuid then '30000000-0000-4000-8000-000000000011'::uuid
  when '20000000-0000-4000-8000-000000000007'::uuid then '30000000-0000-4000-8000-000000000012'::uuid
  else captain_id
end;

insert into public.team_members (id, team_id, player_id, user_id, role, jersey_number)
values
  ('a1000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', null, '44444444-4444-4444-8444-444444444444', 'manager', null),
  ('a1000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', null, 'captain', 1),
  ('a1000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002', null, 'player', 2),
  ('a1000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000003', null, 'captain', 1),
  ('a1000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000004', null, 'player', 2),
  ('a1000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000005', null, 'captain', 1),
  ('a1000000-0000-4000-8000-000000000007', '20000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000006', null, 'player', 2),
  ('a1000000-0000-4000-8000-000000000008', '20000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000007', null, 'captain', 1),
  ('a1000000-0000-4000-8000-000000000009', '20000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000008', null, 'player', 2),
  ('a1000000-0000-4000-8000-000000000010', '20000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000009', null, 'captain', 1),
  ('a1000000-0000-4000-8000-000000000011', '20000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000010', null, 'player', 2),
  ('a1000000-0000-4000-8000-000000000012', '20000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000011', null, 'captain', 1),
  ('a1000000-0000-4000-8000-000000000013', '20000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000012', null, 'captain', 1)
on conflict (id) do update set
  role = excluded.role,
  jersey_number = excluded.jersey_number,
  left_at = null;

insert into public.tournaments (id, name, slug, description, game_id, format, category, individual, status, visibility, registration_start, registration_end, start_at, end_at, min_teams, max_teams, max_players, prize_pool, rules, tie_breakers, created_by)
values
  ('40000000-0000-4000-8000-000000000001', 'Neon Circuit Open', 'neon-circuit-open', 'Synthetic round robin showcase.', '10000000-0000-4000-8000-000000000001', 'round_robin', 'open', false, 'active', 'public', '2025-12-01T00:00:00Z', '2026-01-01T00:00:00Z', '2026-01-05T00:00:00Z', '2026-02-15T00:00:00Z', 4, 8, 0, 5000, 'Synthetic rules for the Neon Circuit Open.', '{points,score_difference,head_to_head}'::text[], '22222222-2222-4222-8222-222222222222'),
  ('40000000-0000-4000-8000-000000000002', 'Pixel Ronin Invitational', 'pixel-ronin-invitational', 'Synthetic single elimination invitational.', '10000000-0000-4000-8000-000000000002', 'single_elimination', 'invitational', false, 'active', 'public', '2026-01-01T00:00:00Z', '2026-02-01T00:00:00Z', '2026-02-05T00:00:00Z', '2026-03-20T00:00:00Z', 4, 8, 0, 3000, 'Synthetic rules for the Pixel Ronin Invitational.', '{points,score_difference}'::text[], '22222222-2222-4222-8222-222222222222'),
  ('40000000-0000-4000-8000-000000000003', 'Void Runners Double Bracket', 'void-runners-double-bracket', 'Synthetic double elimination bracket.', '10000000-0000-4000-8000-000000000003', 'double_elimination', 'premier', false, 'active', 'public', '2026-02-01T00:00:00Z', '2026-03-01T00:00:00Z', '2026-03-05T00:00:00Z', '2026-04-20T00:00:00Z', 4, 8, 0, 7500, 'Synthetic rules for the Void Runners Double Bracket.', '{points,score_difference,wins}'::text[], '22222222-2222-4222-8222-222222222222'),
  ('40000000-0000-4000-8000-000000000004', 'Crystal Group Cup', 'crystal-group-cup', 'Synthetic group stage and knockout event.', '10000000-0000-4000-8000-000000000001', 'group_stage_knockout', 'open', false, 'registration', 'public', '2026-03-01T00:00:00Z', '2026-04-01T00:00:00Z', '2026-04-05T00:00:00Z', '2026-05-20T00:00:00Z', 4, 8, 0, 4000, 'Synthetic rules for the Crystal Group Cup.', '{points,score_difference,head_to_head}'::text[], '11111111-1111-4111-8111-111111111111')
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  game_id = excluded.game_id,
  format = excluded.format,
  category = excluded.category,
  individual = excluded.individual,
  status = excluded.status,
  visibility = excluded.visibility,
  registration_start = excluded.registration_start,
  registration_end = excluded.registration_end,
  start_at = excluded.start_at,
  end_at = excluded.end_at,
  min_teams = excluded.min_teams,
  max_teams = excluded.max_teams,
  max_players = excluded.max_players,
  prize_pool = excluded.prize_pool,
  rules = excluded.rules,
  tie_breakers = excluded.tie_breakers,
  created_by = excluded.created_by,
  updated_at = now();

insert into public.registrations (id, tournament_id, team_id, status, decided_at, decided_by, notes)
values
  ('50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'approved', '2025-12-20T00:00:00Z', '22222222-2222-4222-8222-222222222222', 'Accepted synthetic registration.'),
  ('50000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', 'approved', '2025-12-20T00:00:00Z', '22222222-2222-4222-8222-222222222222', 'Accepted synthetic registration.'),
  ('50000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000003', 'approved', '2025-12-20T00:00:00Z', '22222222-2222-4222-8222-222222222222', 'Accepted synthetic registration.'),
  ('50000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000004', 'approved', '2025-12-20T00:00:00Z', '22222222-2222-4222-8222-222222222222', 'Accepted synthetic registration.'),
  ('50000000-0000-4000-8000-000000000005', '40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000005', 'approved', '2025-12-20T00:00:00Z', '22222222-2222-4222-8222-222222222222', 'Accepted synthetic registration.'),
  ('50000000-0000-4000-8000-000000000006', '40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000006', 'approved', '2025-12-20T00:00:00Z', '22222222-2222-4222-8222-222222222222', 'Accepted synthetic registration.'),
  ('50000000-0000-4000-8000-000000000007', '40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000007', 'approved', '2025-12-20T00:00:00Z', '22222222-2222-4222-8222-222222222222', 'Accepted synthetic registration.'),
  ('50000000-0000-4000-8000-000000000008', '40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000008', 'approved', '2025-12-20T00:00:00Z', '22222222-2222-4222-8222-222222222222', 'Accepted synthetic registration.'),
  ('50000000-0000-4000-8000-000000000009', '40000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', 'approved', '2026-01-20T00:00:00Z', '22222222-2222-4222-8222-222222222222', 'Invited synthetic team.'),
  ('50000000-0000-4000-8000-000000000010', '40000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000004', 'approved', '2026-01-20T00:00:00Z', '22222222-2222-4222-8222-222222222222', 'Invited synthetic team.'),
  ('50000000-0000-4000-8000-000000000011', '40000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'approved', '2026-01-20T00:00:00Z', '22222222-2222-4222-8222-222222222222', 'Invited synthetic team.'),
  ('50000000-0000-4000-8000-000000000012', '40000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000003', 'approved', '2026-01-20T00:00:00Z', '22222222-2222-4222-8222-222222222222', 'Invited synthetic team.'),
  ('50000000-0000-4000-8000-000000000013', '40000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', 'approved', '2026-02-20T00:00:00Z', '22222222-2222-4222-8222-222222222222', 'Accepted synthetic registration.'),
  ('50000000-0000-4000-8000-000000000014', '40000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000002', 'approved', '2026-02-20T00:00:00Z', '22222222-2222-4222-8222-222222222222', 'Accepted synthetic registration.'),
  ('50000000-0000-4000-8000-000000000015', '40000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000004', 'approved', '2026-02-20T00:00:00Z', '22222222-2222-4222-8222-222222222222', 'Accepted synthetic registration.'),
  ('50000000-0000-4000-8000-000000000016', '40000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000007', 'approved', '2026-02-20T00:00:00Z', '22222222-2222-4222-8222-222222222222', 'Accepted synthetic registration.'),
  ('50000000-0000-4000-8000-000000000017', '40000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000005', 'approved', '2026-03-20T00:00:00Z', '11111111-1111-4111-8111-111111111111', 'Accepted synthetic registration.'),
  ('50000000-0000-4000-8000-000000000018', '40000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000006', 'approved', '2026-03-20T00:00:00Z', '11111111-1111-4111-8111-111111111111', 'Accepted synthetic registration.'),
  ('50000000-0000-4000-8000-000000000019', '40000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000007', 'pending', null, null, 'Pending synthetic registration.'),
  ('50000000-0000-4000-8000-000000000020', '40000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000008', 'pending', null, null, 'Pending synthetic registration.')
on conflict (id) do update set
  status = excluded.status,
  decided_at = excluded.decided_at,
  decided_by = excluded.decided_by,
  notes = excluded.notes,
  updated_at = now();

insert into public.matches (id, tournament_id, stage, round, round_label, match_order, bracket_position, group_id, team_a_id, team_b_id, bye_team_id, scheduled_at, status, official_id, next_winner_match_id, winner_team_id, stream_url)
values
  ('60000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'league', 1, 'Round 1', 1, null, null, '20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', null, '2026-01-10T10:00:00Z', 'completed', '33333333-3333-4333-8333-333333333333', null, '20000000-0000-4000-8000-000000000001', 'https://stream.example.com/neon/001'),
  ('60000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001', 'league', 1, 'Round 1', 2, null, null, '20000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000004', null, '2026-01-10T12:00:00Z', 'completed', '33333333-3333-4333-8333-333333333333', null, null, null),
  ('60000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000001', 'league', 2, 'Round 2', 3, null, null, '20000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000006', null, '2026-01-17T10:00:00Z', 'scheduled', null, null, null, null),
  ('60000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000001', 'league', 2, 'Round 2', 4, null, null, '20000000-0000-4000-8000-000000000007', '20000000-0000-4000-8000-000000000008', null, '2026-01-17T12:00:00Z', 'scheduled', '33333333-3333-4333-8333-333333333333', null, null, null),
  ('60000000-0000-4000-8000-000000000005', '40000000-0000-4000-8000-000000000002', 'knockout', 2, 'Semifinal', 1, 1, null, '20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000004', null, '2026-02-10T10:00:00Z', 'completed', '33333333-3333-4333-8333-333333333333', '60000000-0000-4000-8000-000000000007'::uuid, '20000000-0000-4000-8000-000000000001', 'https://stream.example.com/ronin/005'),
  ('60000000-0000-4000-8000-000000000006', '40000000-0000-4000-8000-000000000002', 'knockout', 2, 'Semifinal', 2, 2, null, '20000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000003', null, '2026-02-10T12:00:00Z', 'scheduled', null, '60000000-0000-4000-8000-000000000007'::uuid, null, null),
  ('60000000-0000-4000-8000-000000000007', '40000000-0000-4000-8000-000000000002', 'knockout', 3, 'Final', 3, null, null, null, null, null, '2026-02-20T10:00:00Z', 'scheduled', null, null, null, null),
  ('60000000-0000-4000-8000-000000000008', '40000000-0000-4000-8000-000000000003', 'winners', 1, 'Winners Round 1', 1, 1, null, '20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', null, '2026-03-10T10:00:00Z', 'scheduled', '33333333-3333-4333-8333-333333333333', null, null, null),
  ('60000000-0000-4000-8000-000000000009', '40000000-0000-4000-8000-000000000004', 'group_stage', 1, 'Group A Round 1', 1, null, 'c0000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000006', null, '2026-04-10T10:00:00Z', 'scheduled', null, null, null, null)
on conflict (id) do update set
  stage = excluded.stage,
  round = excluded.round,
  round_label = excluded.round_label,
  match_order = excluded.match_order,
  bracket_position = excluded.bracket_position,
  group_id = excluded.group_id,
  team_a_id = excluded.team_a_id,
  team_b_id = excluded.team_b_id,
  bye_team_id = excluded.bye_team_id,
  scheduled_at = excluded.scheduled_at,
  status = excluded.status,
  official_id = excluded.official_id,
  next_winner_match_id = excluded.next_winner_match_id,
  winner_team_id = excluded.winner_team_id,
  stream_url = excluded.stream_url,
  updated_at = now();

insert into public.match_results (id, match_id, team_a_score, team_b_score, winner_team_id, status, submitted_by, submitted_at, verified_by, verified_at, notes, statistics)
values
  ('70000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', 2, 0, '20000000-0000-4000-8000-000000000001', 'verified', '33333333-3333-4333-8333-333333333333', '2026-01-10T11:00:00Z', '22222222-2222-4222-8222-222222222222', '2026-01-10T11:15:00Z', 'Synthetic verified result.', '{"objectives": 6, "kills": 18}'::jsonb),
  ('70000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000002', 1, 1, null, 'verified', '33333333-3333-4333-8333-333333333333', '2026-01-10T13:00:00Z', '22222222-2222-4222-8222-222222222222', '2026-01-10T13:20:00Z', 'Synthetic draw.', '{"objectives": 4, "kills": 14}'::jsonb),
  ('70000000-0000-4000-8000-000000000003', '60000000-0000-4000-8000-000000000005', 1, 0, '20000000-0000-4000-8000-000000000001', 'pending', '33333333-3333-4333-8333-333333333333', '2026-02-10T11:00:00Z', null, null, 'Synthetic pending result.', '{"zones": 3}'::jsonb)
on conflict (match_id) do update set
  team_a_score = excluded.team_a_score,
  team_b_score = excluded.team_b_score,
  winner_team_id = excluded.winner_team_id,
  status = excluded.status,
  submitted_by = excluded.submitted_by,
  submitted_at = excluded.submitted_at,
  verified_by = excluded.verified_by,
  verified_at = excluded.verified_at,
  notes = excluded.notes,
  statistics = excluded.statistics,
  updated_at = now();

insert into public.scorecards (id, match_id, game_id, team_id, player_id, statistics, created_by)
values
  ('80000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', null, '{"objectives": 6, "kills": 18}'::jsonb, '33333333-3333-4333-8333-333333333333'),
  ('80000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', null, '30000000-0000-4000-8000-000000000001', '{"kills": 7, "assists": 3}'::jsonb, '33333333-3333-4333-8333-333333333333'),
  ('80000000-0000-4000-8000-000000000003', '60000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000003', null, '{"objectives": 4, "kills": 14}'::jsonb, '33333333-3333-4333-8333-333333333333'),
  ('80000000-0000-4000-8000-000000000004', '60000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000002', null, '30000000-0000-4000-8000-000000000005', '{"assists": 5}'::jsonb, '33333333-3333-4333-8333-333333333333')
on conflict (id) do update set
  statistics = excluded.statistics,
  created_by = excluded.created_by,
  updated_at = now();

insert into public.standings (id, tournament_id, entity_type, entity_id, group_id, played, wins, draws, losses, points, score_for, score_against, score_difference, win_percentage, streak)
values
  ('90000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'team', '20000000-0000-4000-8000-000000000001', null, 1, 1, 0, 0, 3, 2, 0, 2, 100.00, 'W'),
  ('90000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001', 'team', '20000000-0000-4000-8000-000000000002', null, 1, 0, 0, 1, 0, 0, 2, -2, 0.00, 'L'),
  ('90000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000001', 'team', '20000000-0000-4000-8000-000000000003', null, 1, 0, 1, 0, 1, 1, 1, 0, 0.00, 'D'),
  ('90000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000001', 'team', '20000000-0000-4000-8000-000000000004', null, 1, 0, 1, 0, 1, 1, 1, 0, 0.00, 'D'),
  ('90000000-0000-4000-8000-000000000005', '40000000-0000-4000-8000-000000000001', 'player', '30000000-0000-4000-8000-000000000001', null, 1, 1, 0, 0, 3, 2, 0, 2, 100.00, 'W')
on conflict (tournament_id, entity_type, entity_id, coalesce(group_id, '00000000-0000-0000-0000-000000000000'::uuid)) do update set
  played = excluded.played,
  wins = excluded.wins,
  draws = excluded.draws,
  losses = excluded.losses,
  points = excluded.points,
  score_for = excluded.score_for,
  score_against = excluded.score_against,
  score_difference = excluded.score_difference,
  win_percentage = excluded.win_percentage,
  streak = excluded.streak,
  updated_at = now();

insert into public.audit_logs (id, actor_id, action, entity_type, entity_id, metadata)
values
  ('b1000000-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'match_result.verified', 'match_result', '70000000-0000-4000-8000-000000000001', '{"match_id": "60000000-0000-4000-8000-000000000001"}'::jsonb),
  ('b1000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'registration.approved', 'registration', '50000000-0000-4000-8000-000000000017', '{"tournament_id": "40000000-0000-4000-8000-000000000004"}'::jsonb)
on conflict (id) do update set
  action = excluded.action,
  entity_type = excluded.entity_type,
  entity_id = excluded.entity_id,
  metadata = excluded.metadata;

insert into public.notifications (id, user_id, title, body, is_read, read_at)
values
  ('c1000000-0000-4000-8000-000000000001', '33333333-3333-4333-8333-333333333333', 'Match result verified', 'A synthetic result was verified.', false, null),
  ('c1000000-0000-4000-8000-000000000002', '44444444-4444-4444-8444-444444444444', 'Registration approved', 'A synthetic team registration was approved.', false, null)
on conflict (id) do update set
  title = excluded.title,
  body = excluded.body,
  is_read = excluded.is_read,
  read_at = excluded.read_at;
