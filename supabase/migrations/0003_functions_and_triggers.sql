create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role public.user_roles := 'public'::public.user_roles;
  v_display_name text;
begin
  if new.raw_user_meta_data ? 'role' then
    begin
      v_role := (new.raw_user_meta_data ->> 'role')::public.user_roles;
    exception when others then
      v_role := 'public'::public.user_roles;
    end;
  end if;

  v_display_name := coalesce(
    nullif(new.raw_user_meta_data ->> 'display_name', ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Player'
  );

  if char_length(v_display_name) < 2 then
    v_display_name := 'Player ' || left(new.id::text, 4);
  end if;

  if char_length(v_display_name) > 80 then
    v_display_name := left(v_display_name, 80);
  end if;

  insert into public.profiles (id, email, display_name, avatar_url, role, active)
  values (
    new.id,
    coalesce(new.email, new.id::text || '@example.com'),
    v_display_name,
    nullif(new.raw_user_meta_data ->> 'avatar_url', ''),
    v_role,
    true
  )
  on conflict (id) do update set
    email = excluded.email,
    display_name = excluded.display_name,
    avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url),
    role = excluded.role,
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger games_set_updated_at before update on public.games for each row execute function public.set_updated_at();
create trigger statistic_definitions_set_updated_at before update on public.game_statistic_definitions for each row execute function public.set_updated_at();
create trigger teams_set_updated_at before update on public.teams for each row execute function public.set_updated_at();
create trigger players_set_updated_at before update on public.players for each row execute function public.set_updated_at();
create trigger tournaments_set_updated_at before update on public.tournaments for each row execute function public.set_updated_at();
create trigger registrations_set_updated_at before update on public.registrations for each row execute function public.set_updated_at();
create trigger matches_set_updated_at before update on public.matches for each row execute function public.set_updated_at();
create trigger match_results_set_updated_at before update on public.match_results for each row execute function public.set_updated_at();
create trigger scorecards_set_updated_at before update on public.scorecards for each row execute function public.set_updated_at();
create trigger standings_set_updated_at before update on public.standings for each row execute function public.set_updated_at();

create or replace function public.protect_player_updates()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    if new.user_id is distinct from old.user_id or new.verified is distinct from old.verified then
      raise exception 'Only administrators may change player ownership or verification'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists players_protect_updates on public.players;
create trigger players_protect_updates
  before update on public.players
  for each row execute function public.protect_player_updates();

create or replace function public.notify_user(p_user_id uuid, p_title text, p_body text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_notification_id uuid;
begin
  if p_user_id is null then
    return null;
  end if;

  if nullif(trim(coalesce(p_title, '')), '') is null or nullif(trim(coalesce(p_body, '')), '') is null then
    raise exception 'Notification title and body are required' using errcode = '22023';
  end if;

  insert into public.notifications (user_id, title, body)
  values (p_user_id, left(p_title, 160), left(p_body, 2000))
  returning id into v_notification_id;

  return v_notification_id;
end;
$$;

create or replace function public.submit_match_result(
  p_match_id uuid,
  p_team_a_score integer,
  p_team_b_score integer,
  p_winner_team_id uuid,
  p_statistics jsonb,
  p_notes text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_match public.matches%rowtype;
  v_result_id uuid;
  v_statistics jsonb;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required' using errcode = '42501';
  end if;

  select * into v_match from public.matches where id = p_match_id for update;

  if not found then
    raise exception 'Match not found' using errcode = 'P0002';
  end if;

  if not (public.is_admin() or (public.is_official() and v_match.official_id = auth.uid())) then
    raise exception 'Not authorized to submit this result' using errcode = '42501';
  end if;

  if v_match.status in ('completed', 'cancelled', 'walkover') then
    raise exception 'Match is not open for result submission' using errcode = '23514';
  end if;

  if v_match.team_a_id is null or v_match.team_b_id is null then
    raise exception 'Match must have two teams before a result can be submitted' using errcode = '23514';
  end if;

  if p_team_a_score < 0 or p_team_b_score < 0 then
    raise exception 'Scores must be non-negative' using errcode = '22023';
  end if;

  v_statistics := coalesce(p_statistics, '{}'::jsonb);

  if jsonb_typeof(v_statistics) <> 'object' then
    raise exception 'Statistics must be a JSON object' using errcode = '22023';
  end if;

  if p_team_a_score = p_team_b_score then
    if p_winner_team_id is not null then
      raise exception 'A draw cannot have a winner' using errcode = '22023';
    end if;
  elsif p_winner_team_id is distinct from v_match.team_a_id
    and p_winner_team_id is distinct from v_match.team_b_id then
    raise exception 'Winner must be one of the match teams' using errcode = '22023';
  elsif p_team_a_score > p_team_b_score and p_winner_team_id is distinct from v_match.team_a_id then
    raise exception 'Winner does not match the score' using errcode = '22023';
  elsif p_team_b_score > p_team_a_score and p_winner_team_id is distinct from v_match.team_b_id then
    raise exception 'Winner does not match the score' using errcode = '22023';
  end if;

  insert into public.match_results (
    match_id,
    team_a_score,
    team_b_score,
    winner_team_id,
    status,
    submitted_by,
    submitted_at,
    verified_by,
    verified_at,
    notes,
    statistics
  )
  values (
    p_match_id,
    p_team_a_score,
    p_team_b_score,
    p_winner_team_id,
    'pending',
    auth.uid(),
    now(),
    null,
    null,
    p_notes,
    v_statistics
  )
  on conflict (match_id) do update set
    team_a_score = excluded.team_a_score,
    team_b_score = excluded.team_b_score,
    winner_team_id = excluded.winner_team_id,
    status = 'pending',
    submitted_by = excluded.submitted_by,
    submitted_at = excluded.submitted_at,
    verified_by = null,
    verified_at = null,
    notes = excluded.notes,
    statistics = excluded.statistics,
    updated_at = now()
  returning id into v_result_id;

  update public.matches
  set status = 'completed', winner_team_id = p_winner_team_id, updated_at = now()
  where id = p_match_id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    auth.uid(),
    'match_result.submitted',
    'match_result',
    v_result_id,
    jsonb_build_object(
      'match_id', p_match_id,
      'team_a_score', p_team_a_score,
      'team_b_score', p_team_b_score,
      'winner_team_id', p_winner_team_id
    )
  );

  return jsonb_build_object(
    'result_id', v_result_id,
    'match_id', p_match_id,
    'status', 'pending',
    'team_a_score', p_team_a_score,
    'team_b_score', p_team_b_score,
    'winner_team_id', p_winner_team_id
  );
end;
$$;

create or replace function public.verify_match_result(p_result_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_result public.match_results%rowtype;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Only administrators may verify results' using errcode = '42501';
  end if;

  select * into v_result from public.match_results where id = p_result_id for update;

  if not found then
    raise exception 'Result not found' using errcode = 'P0002';
  end if;

  if v_result.status = 'verified' then
    return jsonb_build_object(
      'result_id', v_result.id,
      'match_id', v_result.match_id,
      'status', 'verified',
      'winner_team_id', v_result.winner_team_id
    );
  end if;

  if v_result.status = 'rejected' then
    raise exception 'Rejected results cannot be verified' using errcode = '23514';
  end if;

  update public.match_results
  set status = 'verified', verified_by = auth.uid(), verified_at = now(), updated_at = now()
  where id = v_result.id;

  update public.matches
  set status = 'completed', winner_team_id = v_result.winner_team_id, updated_at = now()
  where id = v_result.match_id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    auth.uid(),
    'match_result.verified',
    'match_result',
    v_result.id,
    jsonb_build_object('match_id', v_result.match_id, 'winner_team_id', v_result.winner_team_id)
  );

  perform public.notify_user(
    v_result.submitted_by,
    'Match result verified',
    'The result for match ' || v_result.match_id::text || ' was verified.'
  );

  return jsonb_build_object(
    'result_id', v_result.id,
    'match_id', v_result.match_id,
    'status', 'verified',
    'winner_team_id', v_result.winner_team_id
  );
end;
$$;

create or replace function public.reject_match_result(p_result_id uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_result public.match_results%rowtype;
  v_notes text;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Only administrators may reject results' using errcode = '42501';
  end if;

  if nullif(trim(coalesce(p_reason, '')), '') is null then
    raise exception 'A rejection reason is required' using errcode = '22023';
  end if;

  select * into v_result from public.match_results where id = p_result_id for update;

  if not found then
    raise exception 'Result not found' using errcode = 'P0002';
  end if;

  if v_result.status = 'verified' then
    raise exception 'Verified results cannot be rejected' using errcode = '23514';
  end if;

  v_notes := concat_ws(E'\n', coalesce(v_result.notes, ''), 'Rejection reason: ' || left(p_reason, 1000));

  update public.match_results
  set
    status = 'rejected',
    verified_by = auth.uid(),
    verified_at = now(),
    notes = v_notes,
    updated_at = now()
  where id = v_result.id;

  update public.matches
  set status = 'scheduled', winner_team_id = null, updated_at = now()
  where id = v_result.match_id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    auth.uid(),
    'match_result.rejected',
    'match_result',
    v_result.id,
    jsonb_build_object('match_id', v_result.match_id, 'reason', left(p_reason, 1000))
  );

  perform public.notify_user(
    v_result.submitted_by,
    'Match result rejected',
    'The result for match ' || v_result.match_id::text || ' was rejected. ' || left(p_reason, 500)
  );

  return jsonb_build_object(
    'result_id', v_result.id,
    'match_id', v_result.match_id,
    'status', 'rejected',
    'reason', left(p_reason, 1000)
  );
end;
$$;

create or replace function public.approve_registration(p_registration_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_registration public.registrations%rowtype;
  v_tournament public.tournaments%rowtype;
  v_count integer;
  v_notify_user_id uuid;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Only administrators may approve registrations' using errcode = '42501';
  end if;

  select * into v_registration from public.registrations where id = p_registration_id for update;

  if not found then
    raise exception 'Registration not found' using errcode = 'P0002';
  end if;

  if v_registration.status = 'approved' then
    return jsonb_build_object('registration_id', v_registration.id, 'status', 'approved');
  end if;

  if v_registration.status in ('rejected', 'cancelled') then
    raise exception 'Only pending registrations can be approved' using errcode = '23514';
  end if;

  select * into v_tournament from public.tournaments where id = v_registration.tournament_id for update;

  if v_tournament.individual and v_registration.team_id is not null then
    raise exception 'This tournament does not accept team registrations' using errcode = '23514';
  end if;

  if not v_tournament.individual and v_registration.player_id is not null then
    raise exception 'This tournament does not accept player registrations' using errcode = '23514';
  end if;

  if v_registration.team_id is not null then
    select count(*) into v_count
    from public.registrations
    where tournament_id = v_registration.tournament_id
      and status = 'approved'
      and team_id is not null;

    if v_count >= v_tournament.max_teams then
      raise exception 'Tournament team capacity has been reached' using errcode = '23514';
    end if;
  else
    if v_tournament.max_players > 0 then
      select count(*) into v_count
      from public.registrations
      where tournament_id = v_registration.tournament_id
        and status = 'approved'
        and player_id is not null;

      if v_count >= v_tournament.max_players then
        raise exception 'Tournament player capacity has been reached' using errcode = '23514';
      end if;
    end if;
  end if;

  update public.registrations
  set status = 'approved', decided_at = now(), decided_by = auth.uid(), updated_at = now()
  where id = v_registration.id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    auth.uid(),
    'registration.approved',
    'registration',
    v_registration.id,
    jsonb_build_object('tournament_id', v_registration.tournament_id)
  );

  if v_registration.player_id is not null then
    select p.user_id into v_notify_user_id
    from public.players p
    where p.id = v_registration.player_id;

    perform public.notify_user(
      v_notify_user_id,
      'Registration approved',
      'Your tournament registration was approved.'
    );
  else
    for v_notify_user_id in
      select tm.user_id
      from public.team_members tm
      where tm.team_id = v_registration.team_id
        and tm.role in ('manager', 'captain')
        and tm.left_at is null
        and tm.user_id is not null
    loop
      perform public.notify_user(
        v_notify_user_id,
        'Registration approved',
        'Your team registration was approved.'
      );
    end loop;
  end if;

  return jsonb_build_object('registration_id', v_registration.id, 'status', 'approved');
end;
$$;

create or replace function public.reject_registration(p_registration_id uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_registration public.registrations%rowtype;
  v_notes text;
  v_notify_user_id uuid;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Only administrators may reject registrations' using errcode = '42501';
  end if;

  if nullif(trim(coalesce(p_reason, '')), '') is null then
    raise exception 'A rejection reason is required' using errcode = '22023';
  end if;

  select * into v_registration from public.registrations where id = p_registration_id for update;

  if not found then
    raise exception 'Registration not found' using errcode = 'P0002';
  end if;

  if v_registration.status in ('rejected', 'cancelled') then
    raise exception 'This registration is already closed' using errcode = '23514';
  end if;

  v_notes := concat_ws(E'\n', coalesce(v_registration.notes, ''), 'Rejection reason: ' || left(p_reason, 1000));

  update public.registrations
  set
    status = 'rejected',
    decided_at = now(),
    decided_by = auth.uid(),
    notes = v_notes,
    updated_at = now()
  where id = v_registration.id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    auth.uid(),
    'registration.rejected',
    'registration',
    v_registration.id,
    jsonb_build_object('tournament_id', v_registration.tournament_id, 'reason', left(p_reason, 1000))
  );

  if v_registration.player_id is not null then
    select p.user_id into v_notify_user_id
    from public.players p
    where p.id = v_registration.player_id;

    perform public.notify_user(
      v_notify_user_id,
      'Registration rejected',
      'Your tournament registration was rejected. ' || left(p_reason, 500)
    );
  else
    for v_notify_user_id in
      select tm.user_id
      from public.team_members tm
      where tm.team_id = v_registration.team_id
        and tm.role in ('manager', 'captain')
        and tm.left_at is null
        and tm.user_id is not null
    loop
      perform public.notify_user(
        v_notify_user_id,
        'Registration rejected',
        'Your team registration was rejected. ' || left(p_reason, 500)
      );
    end loop;
  end if;

  return jsonb_build_object('registration_id', v_registration.id, 'status', 'rejected');
end;
$$;

create or replace function public.generate_round_robin_fixtures(
  p_tournament_id uuid,
  p_home_and_away boolean default false
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tournament public.tournaments%rowtype;
  v_teams uuid[];
  v_team_count integer;
  v_match_order integer := 0;
  v_match_count integer := 0;
  v_start_at timestamptz;
  i integer;
  j integer;
begin
  if auth.uid() is not null and not public.is_admin() then
    raise exception 'Only administrators may generate fixtures' using errcode = '42501';
  end if;

  select * into v_tournament from public.tournaments where id = p_tournament_id for update;

  if not found then
    raise exception 'Tournament not found' using errcode = 'P0002';
  end if;

  if v_tournament.format <> 'round_robin' then
    raise exception 'Tournament format is not round_robin' using errcode = '22023';
  end if;

  if exists (select 1 from public.matches where tournament_id = p_tournament_id) then
    raise exception 'Fixtures already exist for this tournament' using errcode = '23505';
  end if;

  select array_agg(t.id order by lower(t.name), t.id)
  into v_teams
  from public.registrations r
  join public.teams t on t.id = r.team_id
  where r.tournament_id = p_tournament_id
    and r.status = 'approved';

  v_team_count := coalesce(array_length(v_teams, 1), 0);

  if v_team_count < 2 then
    raise exception 'At least two approved teams are required' using errcode = '23514';
  end if;

  v_start_at := coalesce(v_tournament.start_at, now());

  for i in 1..(v_team_count - 1) loop
    for j in (i + 1)..v_team_count loop
      if exists (
        select 1 from public.matches
        where tournament_id = p_tournament_id
          and team_a_id = v_teams[i]
          and team_b_id = v_teams[j]
      ) then
        raise exception 'Duplicate fixture detected' using errcode = '23505';
      end if;

      v_match_order := v_match_order + 1;
      insert into public.matches (
        tournament_id, stage, round, round_label, match_order,
        team_a_id, team_b_id, scheduled_at, status
      )
      values (
        p_tournament_id, 'league', i, format('Round %s', i), v_match_order,
        v_teams[i], v_teams[j], v_start_at + (v_match_order * interval '30 minutes'), 'scheduled'
      );
      v_match_count := v_match_count + 1;

      if p_home_and_away then
        if exists (
          select 1 from public.matches
          where tournament_id = p_tournament_id
            and team_a_id = v_teams[j]
            and team_b_id = v_teams[i]
        ) then
          raise exception 'Duplicate fixture detected' using errcode = '23505';
        end if;

        v_match_order := v_match_order + 1;
        insert into public.matches (
          tournament_id, stage, round, round_label, match_order,
          team_a_id, team_b_id, scheduled_at, status
        )
        values (
          p_tournament_id, 'league', v_team_count + i, format('Return Round %s', i), v_match_order,
          v_teams[j], v_teams[i], v_start_at + (v_match_order * interval '30 minutes'), 'scheduled'
        );
        v_match_count := v_match_count + 1;
      end if;
    end loop;
  end loop;

  return v_match_count;
end;
$$;

create or replace function public.generate_single_elimination_fixtures(p_tournament_id uuid)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tournament public.tournaments%rowtype;
  v_teams uuid[];
  v_team_count integer;
  v_bracket_size integer := 1;
  v_rounds integer := 0;
  v_round_matches integer := 1;
  v_current_ids uuid[] := '{}'::uuid[];
  v_next_ids uuid[];
  v_first_round_ids uuid[];
  v_slots uuid[];
  v_match_id uuid;
  v_match_count integer := 0;
  v_match_order integer := 0;
  v_start_at timestamptz;
  v_byes integer;
  v_pos integer;
  v_team_index integer := 1;
  i integer;
  m integer;
  r integer;
begin
  if auth.uid() is not null and not public.is_admin() then
    raise exception 'Only administrators may generate fixtures' using errcode = '42501';
  end if;

  select * into v_tournament from public.tournaments where id = p_tournament_id for update;

  if not found then
    raise exception 'Tournament not found' using errcode = 'P0002';
  end if;

  if v_tournament.format <> 'single_elimination' then
    raise exception 'Tournament format is not single_elimination' using errcode = '22023';
  end if;

  if exists (select 1 from public.matches where tournament_id = p_tournament_id) then
    raise exception 'Fixtures already exist for this tournament' using errcode = '23505';
  end if;

  select array_agg(t.id order by lower(t.name), t.id)
  into v_teams
  from public.registrations r
  join public.teams t on t.id = r.team_id
  where r.tournament_id = p_tournament_id
    and r.status = 'approved';

  v_team_count := coalesce(array_length(v_teams, 1), 0);

  if v_team_count < 2 then
    raise exception 'At least two approved teams are required' using errcode = '23514';
  end if;

  while v_bracket_size < v_team_count loop
    v_bracket_size := v_bracket_size * 2;
    v_rounds := v_rounds + 1;
  end loop;

  v_start_at := coalesce(v_tournament.start_at, now());

  for r in reverse v_rounds..1 loop
    v_next_ids := '{}'::uuid[];

    for m in 1..v_round_matches loop
      v_match_order := v_match_order + 1;

      insert into public.matches (
        tournament_id, stage, round, round_label, match_order, bracket_position,
        scheduled_at, status, next_winner_match_id
      )
      values (
        p_tournament_id,
        'knockout',
        r,
        case
          when r = v_rounds then 'Final'
          when r = v_rounds - 1 then 'Semifinal'
          when r = v_rounds - 2 then 'Quarterfinal'
          else format('Round %s', r)
        end,
        v_match_order,
        m,
        v_start_at + (((r - 1) * v_bracket_size + m) * interval '15 minutes'),
        'scheduled',
        case
          when coalesce(array_length(v_current_ids, 1), 0) = 0 then null
          else v_current_ids[((m + 1) / 2)]
        end
      )
      returning id into v_match_id;

      v_next_ids := array_append(v_next_ids, v_match_id);
      v_match_count := v_match_count + 1;
    end loop;

    v_current_ids := v_next_ids;
    v_round_matches := v_round_matches * 2;
  end loop;

  v_first_round_ids := v_current_ids;
  v_slots := array_fill(null::uuid, array[v_bracket_size]);
  v_byes := v_bracket_size - v_team_count;
  v_pos := 1;

  while v_byes > 0 loop
    v_slots[v_pos] := v_teams[v_team_index];
    v_team_index := v_team_index + 1;
    v_pos := v_pos + 2;
    v_byes := v_byes - 1;
  end loop;

  while v_team_index <= v_team_count loop
    while v_pos <= v_bracket_size and v_slots[v_pos] is not null loop
      v_pos := v_pos + 1;
    end loop;

    v_slots[v_pos] := v_teams[v_team_index];
    v_team_index := v_team_index + 1;
    v_pos := v_pos + 1;
  end loop;

  for i in 1..(v_bracket_size / 2) loop
    update public.matches
    set
      team_a_id = v_slots[(2 * i) - 1],
      team_b_id = v_slots[2 * i],
      bye_team_id = case when v_slots[2 * i] is null then v_slots[(2 * i) - 1] else null end,
      updated_at = now()
    where id = v_first_round_ids[i];
  end loop;

  return v_match_count;
end;
$$;

create or replace function public.recalculate_standings(p_tournament_id uuid)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_count integer := 0;
begin
  if auth.uid() is not null and not public.is_admin() then
    raise exception 'Only administrators may recalculate standings' using errcode = '42501';
  end if;

  if not exists (select 1 from public.tournaments where id = p_tournament_id) then
    raise exception 'Tournament not found' using errcode = 'P0002';
  end if;

  delete from public.standings where tournament_id = p_tournament_id;

  with team_events as (
    select
      m.team_a_id as entity_id,
      m.group_id,
      m.scheduled_at,
      case
        when r.team_a_score > r.team_b_score then 'W'
        when r.team_a_score = r.team_b_score then 'D'
        else 'L'
      end as outcome,
      r.team_a_score as score_for,
      r.team_b_score as score_against
    from public.matches m
    join public.match_results r on r.match_id = m.id
    where m.tournament_id = p_tournament_id
      and r.status = 'verified'
      and m.team_a_id is not null

    union all

    select
      m.team_b_id as entity_id,
      m.group_id,
      m.scheduled_at,
      case
        when r.team_b_score > r.team_a_score then 'W'
        when r.team_a_score = r.team_b_score then 'D'
        else 'L'
      end as outcome,
      r.team_b_score as score_for,
      r.team_a_score as score_against
    from public.matches m
    join public.match_results r on r.match_id = m.id
    where m.tournament_id = p_tournament_id
      and r.status = 'verified'
      and m.team_b_id is not null
  ),
  team_streaks as (
    select
      entity_id,
      group_id,
      left(string_agg(outcome, '' order by scheduled_at desc), 5) as streak
    from team_events
    group by entity_id, group_id
  ),
  team_standings as (
    select
      te.entity_id,
      te.group_id,
      cast(count(*) as integer) as played,
      cast(count(*) filter (where te.outcome = 'W') as integer) as wins,
      cast(count(*) filter (where te.outcome = 'D') as integer) as draws,
      cast(count(*) filter (where te.outcome = 'L') as integer) as losses,
      cast(sum(case te.outcome when 'W' then 3 when 'D' then 1 else 0 end) as integer) as points,
      cast(sum(te.score_for) as integer) as score_for,
      cast(sum(te.score_against) as integer) as score_against,
      case
        when count(*) = 0 then 0
        else round(
          100.0 * cast(count(*) filter (where te.outcome = 'W') as numeric) / cast(count(*) as numeric),
          2
        )
      end as win_percentage,
      ts.streak
    from team_events te
    join team_streaks ts
      on ts.entity_id = te.entity_id
      and ts.group_id is not distinct from te.group_id
    group by te.entity_id, te.group_id, ts.streak
  ),
  player_events as (
    select distinct
      tm.player_id as entity_id,
      te.group_id,
      te.scheduled_at,
      te.outcome,
      te.score_for,
      te.score_against
    from team_events te
    join public.team_members tm
      on tm.team_id = te.entity_id
      and tm.player_id is not null
      and tm.left_at is null
  ),
  player_streaks as (
    select
      entity_id,
      group_id,
      left(string_agg(outcome, '' order by scheduled_at desc), 5) as streak
    from player_events
    group by entity_id, group_id
  ),
  player_standings as (
    select
      pe.entity_id,
      pe.group_id,
      cast(count(*) as integer) as played,
      cast(count(*) filter (where pe.outcome = 'W') as integer) as wins,
      cast(count(*) filter (where pe.outcome = 'D') as integer) as draws,
      cast(count(*) filter (where pe.outcome = 'L') as integer) as losses,
      cast(sum(case pe.outcome when 'W' then 3 when 'D' then 1 else 0 end) as integer) as points,
      cast(sum(pe.score_for) as integer) as score_for,
      cast(sum(pe.score_against) as integer) as score_against,
      case
        when count(*) = 0 then 0
        else round(
          100.0 * cast(count(*) filter (where pe.outcome = 'W') as numeric) / cast(count(*) as numeric),
          2
        )
      end as win_percentage,
      ps.streak
    from player_events pe
    join player_streaks ps
      on ps.entity_id = pe.entity_id
      and ps.group_id is not distinct from pe.group_id
    group by pe.entity_id, pe.group_id, ps.streak
  ),
  inserted as (
    insert into public.standings (
      tournament_id, entity_type, entity_id, group_id, played, wins, draws, losses,
      points, score_for, score_against, score_difference, win_percentage, streak
    )
    select
      p_tournament_id, 'team', ts.entity_id, ts.group_id, ts.played, ts.wins, ts.draws, ts.losses,
      ts.points, ts.score_for, ts.score_against, ts.score_for - ts.score_against, ts.win_percentage, ts.streak
    from team_standings ts

    union all

    select
      p_tournament_id, 'player', ps.entity_id, ps.group_id, ps.played, ps.wins, ps.draws, ps.losses,
      ps.points, ps.score_for, ps.score_against, ps.score_for - ps.score_against, ps.win_percentage, ps.streak
    from player_standings ps
    returning 1
  )
  select count(*) into v_count from inserted;

  return v_count;
end;
$$;

revoke all on function public.submit_match_result(uuid, integer, integer, uuid, jsonb, text) from public;
revoke all on function public.verify_match_result(uuid) from public;
revoke all on function public.reject_match_result(uuid, text) from public;
revoke all on function public.approve_registration(uuid) from public;
revoke all on function public.reject_registration(uuid, text) from public;
revoke all on function public.generate_round_robin_fixtures(uuid, boolean) from public;
revoke all on function public.generate_single_elimination_fixtures(uuid) from public;
revoke all on function public.recalculate_standings(uuid) from public;
revoke all on function public.notify_user(uuid, text, text) from public;

grant execute on function public.submit_match_result(uuid, integer, integer, uuid, jsonb, text) to authenticated;
grant execute on function public.verify_match_result(uuid) to authenticated;
grant execute on function public.reject_match_result(uuid, text) to authenticated;
grant execute on function public.approve_registration(uuid) to authenticated;
grant execute on function public.reject_registration(uuid, text) to authenticated;
grant execute on function public.generate_round_robin_fixtures(uuid, boolean) to authenticated;
grant execute on function public.generate_single_elimination_fixtures(uuid) to authenticated;
grant execute on function public.recalculate_standings(uuid) to authenticated;
grant execute on function public.notify_user(uuid, text, text) to service_role;
