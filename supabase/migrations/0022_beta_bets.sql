-- Beta: betting with a play currency (tutovky) on six Premier League matches a round. Whitelisted players only.
-- Nothing here touches IQ, levels or the other boards. Whitelist somebody (SQL editor):
--   insert into beta_users select id from profiles where nickname = '…';
-- ponytail: one season only. FPL reuses match ids, so empty beta_picks (bets go with it) before a new season.

create table beta_users (user_id uuid primary key references profiles on delete cascade);

-- The six matches of a round, written once by the sync and never changed.
create table beta_picks (
  fixture_id int primary key references fixtures on delete cascade,
  gameweek_id int not null references gameweeks
);
create index on beta_picks (gameweek_id);

create table beta_bets (
  user_id uuid not null references profiles on delete cascade,
  fixture_id int not null references beta_picks on delete cascade,
  home_goals int not null check (home_goals between 0 and 20),
  away_goals int not null check (away_goals between 0 and 20),
  stake int not null check (stake between 1 and 50),
  -- The price of the tipped outcome when the bet was last saved; set by the guard, never by the client.
  odds numeric(6, 2) not null,
  -- null = not settled; 0 = lost; the stake itself = the match was postponed.
  payout int,
  primary key (user_id, fixture_id)
);
create index on beta_bets (fixture_id);

create function is_beta() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from beta_users where user_id = auth.uid())
$$;

-- 1000 to start with, plus what the settled bets brought. Stakes still in play are not in it: they would tell on open tickets.
create function beta_balance(p_user uuid) returns int language sql stable security definer set search_path = public as $$
  select 1000 + coalesce(sum(payout - stake), 0)::int from beta_bets where user_id = p_user and payout is not null
$$;

create function beta_board() returns table (user_id uuid, balance int) language sql stable security definer set search_path = public as $$
  select u.user_id, beta_balance(u.user_id) from beta_users u where is_beta()
$$;

-- Definer: it reads the player's balance, which players may not ask for one by one. is_client() looks at the request, not the owner.
create function beta_bets_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare
  f fixtures;
  gw int;
  in_round int;
  in_play int;
begin
  if not is_client() then return coalesce(new, old); end if;
  if tg_op = 'UPDATE' and (new.fixture_id <> old.fixture_id or new.user_id <> old.user_id) then
    raise exception 'TIP_FIXTURE_IMMUTABLE' using errcode = 'P0001';
  end if;
  select p.gameweek_id into gw from beta_picks p where p.fixture_id = coalesce(new.fixture_id, old.fixture_id);
  select * into f from fixtures where id = coalesce(new.fixture_id, old.fixture_id);
  -- Also a match moved to another round: its bets are off.
  if gw is null or f.gameweek_id is distinct from gw or f.kickoff_time is null or f.kickoff_time <= now() or f.started then
    raise exception 'TIP_LOCKED' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then return old; end if;

  new.payout := null;
  new.odds := case sign(new.home_goals - new.away_goals) when 1 then f.odds_home when 0 then f.odds_draw else f.odds_away end;
  if new.odds is null then raise exception 'BET_NO_ODDS' using errcode = 'P0001'; end if;

  -- Two bets saved at the same moment must not both pass the limits.
  perform pg_advisory_xact_lock(hashtextextended('beta:' || new.user_id, 0));
  select coalesce(sum(b.stake) filter (where p.gameweek_id = gw), 0), coalesce(sum(b.stake) filter (where b.payout is null), 0)
    into in_round, in_play
    from beta_bets b join beta_picks p using (fixture_id)
    where b.user_id = new.user_id and b.fixture_id <> new.fixture_id;
  if in_round + new.stake > 50 then raise exception 'BET_ROUND_LIMIT' using errcode = 'P0001'; end if;
  if in_play + new.stake > beta_balance(new.user_id) then raise exception 'BET_NO_FUNDS' using errcode = 'P0001'; end if;
  return new;
end $$;

create trigger beta_bets_guard before insert or update or delete on beta_bets
for each row execute function beta_bets_guard();

-- Works every payout out from the current matches, so a corrected score or a match put back corrects it too.
create function beta_settle() returns int language sql security definer set search_path = public as $$
  with due as (
    select b.user_id, b.fixture_id, case
      when f.gameweek_id is distinct from p.gameweek_id or f.kickoff_time is null then b.stake
      when not f.finished_provisional or f.team_h_score is null or f.team_a_score is null then null
      when sign(b.home_goals - b.away_goals) <> sign(f.team_h_score - f.team_a_score) then 0
      when b.home_goals = f.team_h_score and b.away_goals = f.team_a_score then round(b.stake * b.odds * 2)::int
      else round(b.stake * b.odds)::int
    end as payout
    from beta_bets b join beta_picks p using (fixture_id) join fixtures f on f.id = b.fixture_id
  ), changed as (
    update beta_bets b set payout = d.payout from due d
    where b.user_id = d.user_id and b.fixture_id = d.fixture_id and b.payout is distinct from d.payout
    returning 1
  )
  select count(*)::int from changed
$$;

revoke execute on function is_beta(), beta_board(), beta_balance(uuid), beta_settle() from public, anon, authenticated;
grant execute on function is_beta(), beta_board() to authenticated, service_role;
grant execute on function beta_settle() to service_role;

revoke all on beta_users, beta_picks, beta_bets from anon, authenticated;
grant select on beta_users, beta_picks to authenticated;
grant select, insert, update, delete on beta_bets to authenticated;
grant select, insert, update, delete on beta_users, beta_picks, beta_bets to service_role;

alter table beta_users enable row level security;
alter table beta_picks enable row level security;
alter table beta_bets enable row level security;

create policy read_own on beta_users for select to authenticated using (user_id = auth.uid());
create policy read_beta on beta_picks for select to authenticated using ((select is_beta()));
create policy read_own_or_started on beta_bets for select to authenticated
  using ((select is_beta()) and (user_id = auth.uid() or kicked_off(fixture_id)));
create policy write_own on beta_bets for insert to authenticated with check ((select is_beta()) and user_id = auth.uid());
create policy update_own on beta_bets for update to authenticated
  using ((select is_beta()) and user_id = auth.uid()) with check ((select is_beta()) and user_id = auth.uid());
create policy delete_own on beta_bets for delete to authenticated using ((select is_beta()) and user_id = auth.uid());
