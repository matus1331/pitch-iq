-- Final standings of finished seasons (the trophy cabinet in the profile). The live tables only ever hold the
-- current season, so the result is written down once, before they are cleared for the next one (see README).
create table season_results (
  season int not null,                                    -- the year it started: 2026 = 2026/27
  competition text not null check (competition in ('pl', 'cl')),
  user_id uuid not null references profiles on delete cascade,
  rank int not null,
  players int not null,
  points int not null,
  exact int not null,
  tips int not null,
  primary key (season, competition, user_id)
);
alter table season_results enable row level security;  -- no write policies: only award_season() writes
grant select on season_results to authenticated;
grant select, insert, update, delete on season_results to service_role;
create policy read_members on season_results for select to authenticated using ((select is_member()));

-- Ranks everyone who tipped, once the last match is over. Does nothing before that or when already awarded.
-- Same order as the app (web/src/lib/standings.ts, rankRows): points, exact scores, smaller average miss; ties share a rank.
create function award_season(p_competition text) returns int
language plpgsql security definer set search_path = public as $$
declare
  v_season int;
  v_over boolean;
  n int;
begin
  if p_competition = 'pl' then
    select extract(year from min(kickoff_time)), bool_and(finished) and max(gameweek_id) = 38 into v_season, v_over from fixtures;
  else
    select extract(year from min(kickoff_time)), bool_or(finished and gameweek_id = 13) into v_season, v_over from cl_fixtures;
  end if;
  if v_over is not true or exists (select 1 from season_results where season = v_season and competition = p_competition) then
    return 0;
  end if;

  with t as (
    select m.user_id, m.points, m.home_goals, m.away_goals, f.team_h_score, f.team_a_score
    from match_tips m join fixtures f on f.id = m.fixture_id
    where p_competition = 'pl' and m.points is not null
    union all
    select m.user_id, m.points, m.home_goals, m.away_goals, f.team_h_score, f.team_a_score
    from cl_match_tips m join cl_fixtures f on f.id = m.fixture_id
    where p_competition = 'cl' and m.points is not null
  ), s as (
    select user_id, sum(points)::int as points, count(*)::int as tips,
      (count(*) filter (where home_goals = team_h_score and away_goals = team_a_score))::int as exact,
      round(avg(abs(home_goals - team_h_score) + abs(away_goals - team_a_score)), 3) as miss
    from t group by user_id
  )
  insert into season_results (season, competition, user_id, rank, players, points, exact, tips)
  select v_season, p_competition, user_id, dense_rank() over (order by points desc, exact desc, miss asc nulls last),
    count(*) over (), points, exact, tips
  from s;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function award_season(text) from public, anon, authenticated;

-- Once a day, between two runs of the sync, so the last match is always scored already.
select cron.schedule('award-seasons', '5 4 * * *', $$select award_season('pl'), award_season('cl')$$);
