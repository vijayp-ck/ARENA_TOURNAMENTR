create or replace function public.current_user_role()
returns public.user_roles
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (select p.role from public.profiles p where p.id = auth.uid() and p.active),
    'public'::public.user_roles
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.current_user_role() in ('super_admin', 'tournament_admin');
$$;

create or replace function public.is_official()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.current_user_role() = 'match_official';
$$;

create or replace function public.is_team_manager(p_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    public.current_user_role() = 'team_manager'
    and exists (
      select 1
      from public.team_members tm
      where tm.team_id = p_team_id
        and tm.user_id = auth.uid()
        and tm.role in ('manager', 'captain')
        and tm.left_at is null
    );
$$;

create or replace function public.can_access_tournament(p_tournament_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.tournaments t
    where t.id = p_tournament_id
      and (
        (t.visibility = 'public' and t.status <> 'draft')
        or public.is_admin()
        or exists (
          select 1
          from public.matches m
          where m.tournament_id = t.id
            and m.official_id = auth.uid()
        )
        or exists (
          select 1
          from public.registrations r
          join public.team_members tm on tm.team_id = r.team_id
          where r.tournament_id = t.id
            and r.status = 'approved'
            and tm.user_id = auth.uid()
            and tm.left_at is null
        )
        or exists (
          select 1
          from public.registrations r
          join public.players p on p.id = r.player_id
          where r.tournament_id = t.id
            and r.status = 'approved'
            and p.user_id = auth.uid()
        )
      )
  );
$$;

grant execute on function public.current_user_role() to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_official() to anon, authenticated;
grant execute on function public.is_team_manager(uuid) to anon, authenticated;
grant execute on function public.can_access_tournament(uuid) to anon, authenticated;

alter table public.profiles enable row level security;
alter table public.games enable row level security;
alter table public.game_statistic_definitions enable row level security;
alter table public.teams enable row level security;
alter table public.players enable row level security;
alter table public.team_members enable row level security;
alter table public.tournaments enable row level security;
alter table public.registrations enable row level security;
alter table public.matches enable row level security;
alter table public.match_results enable row level security;
alter table public.scorecards enable row level security;
alter table public.standings enable row level security;
alter table public.audit_logs enable row level security;
alter table public.notifications enable row level security;

grant usage on schema public to anon, authenticated;
revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;

grant select (id, display_name, avatar_url, role, active, created_at, updated_at) on public.profiles to authenticated;
grant update (display_name, avatar_url, active) on public.profiles to authenticated;

grant select on public.games, public.game_statistic_definitions, public.teams, public.team_members, public.tournaments, public.matches, public.match_results, public.scorecards, public.standings to anon;
grant select on public.games, public.game_statistic_definitions, public.teams, public.team_members, public.tournaments, public.matches, public.match_results, public.scorecards, public.standings to authenticated;
grant select, insert, update, delete on public.games, public.game_statistic_definitions, public.teams, public.team_members, public.tournaments, public.registrations, public.matches, public.match_results, public.scorecards to authenticated;

grant select (id, user_id, username, display_name, avatar_url, country, game_ids, game_user_id, team_id, verified, created_at, updated_at) on public.players to anon, authenticated;
grant insert (id, user_id, username, display_name, avatar_url, country, game_ids, game_user_id, team_id, verified, email, phone, created_at, updated_at) on public.players to authenticated;
grant update (username, display_name, avatar_url, country, game_ids, game_user_id, team_id, verified, email, phone, updated_at) on public.players to authenticated;
grant delete on public.players to authenticated;

grant select on public.audit_logs to authenticated;
grant select, insert, update on public.notifications to authenticated;

create policy profiles_select_self_or_admin on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

create policy profiles_update_self_or_admin on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

create policy games_select_public on public.games
  for select to anon, authenticated
  using (active or public.is_admin());

create policy games_insert_admin on public.games
  for insert to authenticated
  with check (public.is_admin());

create policy games_update_admin on public.games
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy games_delete_admin on public.games
  for delete to authenticated
  using (public.is_admin());

create policy statistic_definitions_select_public on public.game_statistic_definitions
  for select to anon, authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.games g
      where g.id = game_statistic_definitions.game_id and g.active
    )
  );

create policy statistic_definitions_insert_admin on public.game_statistic_definitions
  for insert to authenticated
  with check (public.is_admin());

create policy statistic_definitions_update_admin on public.game_statistic_definitions
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy statistic_definitions_delete_admin on public.game_statistic_definitions
  for delete to authenticated
  using (public.is_admin());

create policy teams_select_public on public.teams
  for select to anon, authenticated
  using (status = 'active' or public.is_admin() or public.is_team_manager(public.teams.id));

create policy teams_insert_admin on public.teams
  for insert to authenticated
  with check (public.is_admin());

create policy teams_update_admin_or_manager on public.teams
  for update to authenticated
  using (public.is_admin() or public.is_team_manager(public.teams.id))
  with check (public.is_admin() or public.is_team_manager(public.teams.id));

create policy teams_delete_admin on public.teams
  for delete to authenticated
  using (public.is_admin());

create policy players_select_public_or_own on public.players
  for select to anon, authenticated
  using (
    verified
    or public.is_admin()
    or user_id = auth.uid()
    or (team_id is not null and public.is_team_manager(team_id))
  );

create policy players_insert_own_or_admin on public.players
  for insert to authenticated
  with check (public.is_admin() or (user_id = auth.uid() and verified = false));

create policy players_update_own_or_admin on public.players
  for update to authenticated
  using (public.is_admin() or user_id = auth.uid())
  with check (public.is_admin() or user_id = auth.uid());

create policy players_delete_admin on public.players
  for delete to authenticated
  using (public.is_admin());

create policy team_members_select_public on public.team_members
  for select to anon, authenticated
  using (true);

create policy team_members_insert_admin_or_manager on public.team_members
  for insert to authenticated
  with check (public.is_admin() or public.is_team_manager(team_id));

create policy team_members_update_admin_or_manager on public.team_members
  for update to authenticated
  using (public.is_admin() or public.is_team_manager(team_id))
  with check (public.is_admin() or public.is_team_manager(team_id));

create policy team_members_delete_admin_or_manager on public.team_members
  for delete to authenticated
  using (public.is_admin() or public.is_team_manager(team_id));

create policy tournaments_select_public_or_related on public.tournaments
  for select to anon, authenticated
  using ((visibility = 'public' and status <> 'draft') or public.can_access_tournament(public.tournaments.id));

create policy tournaments_insert_admin on public.tournaments
  for insert to authenticated
  with check (public.is_admin());

create policy tournaments_update_admin on public.tournaments
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy tournaments_delete_admin on public.tournaments
  for delete to authenticated
  using (public.is_admin());

create policy registrations_select_related on public.registrations
  for select to authenticated
  using (
    public.is_admin()
    or public.is_team_manager(team_id)
    or exists (
      select 1 from public.players p
      where p.id = registrations.player_id and p.user_id = auth.uid()
    )
    or exists (
      select 1 from public.matches m
      where m.tournament_id = registrations.tournament_id and m.official_id = auth.uid()
    )
  );

create policy registrations_insert_admin_or_manager on public.registrations
  for insert to authenticated
  with check (public.is_admin() or (public.is_team_manager(team_id) and status = 'pending'));

create policy registrations_update_admin_or_pending_manager on public.registrations
  for update to authenticated
  using (public.is_admin() or (public.is_team_manager(team_id) and status = 'pending'))
  with check (public.is_admin() or (public.is_team_manager(team_id) and status = 'pending'));

create policy registrations_delete_admin_or_pending_manager on public.registrations
  for delete to authenticated
  using (public.is_admin() or (public.is_team_manager(team_id) and status = 'pending'));

create policy matches_select_public_or_related on public.matches
  for select to anon, authenticated
  using (public.can_access_tournament(tournament_id));

create policy matches_insert_admin on public.matches
  for insert to authenticated
  with check (public.is_admin());

create policy matches_update_admin_or_official on public.matches
  for update to authenticated
  using (public.is_admin() or (public.is_official() and official_id = auth.uid()))
  with check (public.is_admin() or (public.is_official() and official_id = auth.uid()));

create policy matches_delete_admin on public.matches
  for delete to authenticated
  using (public.is_admin());

create policy match_results_select_public_verified_or_related on public.match_results
  for select to anon, authenticated
  using (
    public.is_admin()
    or submitted_by = auth.uid()
    or exists (
      select 1
      from public.matches m
      join public.tournaments t on t.id = m.tournament_id
      where m.id = match_results.match_id
        and (
          m.official_id = auth.uid()
          or (
            match_results.status = 'verified'
            and t.visibility = 'public'
            and t.status <> 'draft'
          )
        )
    )
  );

create policy match_results_insert_pending on public.match_results
  for insert to authenticated
  with check (
    public.is_admin()
    or (
      public.is_official()
      and match_results.status = 'pending'
      and exists (
        select 1 from public.matches m
        where m.id = match_results.match_id and m.official_id = auth.uid()
      )
    )
  );

create policy match_results_update_pending_or_admin on public.match_results
  for update to authenticated
  using (
    public.is_admin()
    or (
      public.is_official()
      and match_results.status = 'pending'
      and exists (
        select 1 from public.matches m
        where m.id = match_results.match_id and m.official_id = auth.uid()
      )
    )
  )
  with check (
    public.is_admin()
    or (
      public.is_official()
      and match_results.status = 'pending'
      and exists (
        select 1 from public.matches m
        where m.id = match_results.match_id and m.official_id = auth.uid()
      )
    )
  );

create policy match_results_delete_admin on public.match_results
  for delete to authenticated
  using (public.is_admin());

create policy scorecards_select_public_or_related on public.scorecards
  for select to anon, authenticated
  using (
    public.is_admin()
    or created_by = auth.uid()
    or exists (
      select 1
      from public.matches m
      join public.tournaments t on t.id = m.tournament_id
      join public.match_results r on r.match_id = m.id
      where m.id = scorecards.match_id
        and (
          m.official_id = auth.uid()
          or (r.status = 'verified' and t.visibility = 'public' and t.status <> 'draft')
        )
    )
  );

create policy scorecards_insert_related on public.scorecards
  for insert to authenticated
  with check (
    public.is_admin()
    or (
      created_by = auth.uid()
      and exists (
        select 1 from public.matches m
        where m.id = scorecards.match_id and m.official_id = auth.uid()
      )
    )
  );

create policy scorecards_update_own_or_admin on public.scorecards
  for update to authenticated
  using (public.is_admin() or created_by = auth.uid())
  with check (public.is_admin() or created_by = auth.uid());

create policy scorecards_delete_own_or_admin on public.scorecards
  for delete to authenticated
  using (public.is_admin() or created_by = auth.uid());

create policy standings_select_public_or_related on public.standings
  for select to anon, authenticated
  using (
    exists (
      select 1
      from public.tournaments t
      where t.id = standings.tournament_id
        and (
          (t.visibility = 'public' and t.status <> 'draft')
          or public.can_access_tournament(t.id)
        )
    )
  );

create policy audit_logs_select_own_or_admin on public.audit_logs
  for select to authenticated
  using (public.is_admin() or actor_id = auth.uid());

create policy notifications_select_own_or_admin on public.notifications
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy notifications_insert_admin on public.notifications
  for insert to authenticated
  with check (public.is_admin());

create policy notifications_update_own_or_admin on public.notifications
  for update to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());
