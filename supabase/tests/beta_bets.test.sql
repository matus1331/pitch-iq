begin;
select plan(25);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'c@test.local');
insert into profiles (id, nickname) values
  ('00000000-0000-0000-0000-00000000000a', 'pgtap_alfa'),
  ('00000000-0000-0000-0000-00000000000b', 'pgtap_beta'),
  ('00000000-0000-0000-0000-00000000000c', 'pgtap_gama');
insert into beta_users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
insert into gameweeks (id) values (901), (902);
insert into teams (id, code, name, short_name) values (9001, 9001, 'Alfa', 'ALF'), (9002, 9002, 'Beta', 'BET');
insert into fixtures (id, gameweek_id, kickoff_time, team_h, team_a, odds_home, odds_draw, odds_away) values
  (9101, 901, now() + interval '1 day', 9001, 9002, 1.80, 3.50, 4.15),
  (9102, 901, now() + interval '1 day', 9002, 9001, 2.00, 3.00, 4.00),
  (9103, 901, now() + interval '1 day', 9002, 9001, null, null, null), -- no odds yet
  (9104, 901, now() - interval '1 minute', 9002, 9001, 2, 3, 4),       -- kicked off
  (9105, 901, now() + interval '1 day', 9002, 9001, 2, 3, 4),          -- not among the six
  (9106, 902, now() + interval '8 days', 9002, 9001, 2, 3, 4);         -- next round
insert into beta_picks (gameweek_id, fixture_id) values (901, 9101), (901, 9102), (901, 9103), (901, 9104), (902, 9106);

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$insert into beta_bets (user_id, fixture_id, home_goals, away_goals, stake, odds, payout) values (auth.uid(), 9101, 2, 1, 20, 99, 999)$$, 'bet_accepted');
select results_eq($$select odds, payout from beta_bets where fixture_id = 9101$$, $$values (1.80::numeric(6,2), null::int)$$, 'client_cannot_set_odds_or_payout');
select throws_ok($$insert into beta_bets (user_id, fixture_id, home_goals, away_goals, stake) values (auth.uid(), 9102, 1, 1, 31)$$, 'BET_ROUND_LIMIT', 'over_50_in_a_round_rejected');
select lives_ok($$insert into beta_bets (user_id, fixture_id, home_goals, away_goals, stake) values (auth.uid(), 9102, 1, 1, 30)$$, 'exactly_50_in_a_round_accepted');
select lives_ok($$insert into beta_bets (user_id, fixture_id, home_goals, away_goals, stake) values (auth.uid(), 9106, 1, 0, 50)$$, 'next_round_has_its_own_50');
select lives_ok($$insert into beta_bets (user_id, fixture_id, home_goals, away_goals, stake) values (auth.uid(), 9101, 0, 3, 20)
  on conflict (user_id, fixture_id) do update set home_goals = excluded.home_goals, away_goals = excluded.away_goals, stake = excluded.stake$$, 'changing_a_bet_does_not_count_it_twice');
select is((select odds from beta_bets where fixture_id = 9101), 4.15, 'changed_tip_takes_the_odds_of_its_outcome');
select throws_ok($$insert into beta_bets (user_id, fixture_id, home_goals, away_goals, stake) values (auth.uid(), 9103, 1, 1, 1)$$, 'BET_NO_ODDS', 'no_odds_no_bet');
select throws_ok($$insert into beta_bets (user_id, fixture_id, home_goals, away_goals, stake) values (auth.uid(), 9104, 1, 1, 1)$$, 'TIP_LOCKED', 'kicked_off_is_locked');
select throws_ok($$insert into beta_bets (user_id, fixture_id, home_goals, away_goals, stake) values (auth.uid(), 9105, 1, 1, 1)$$, 'TIP_LOCKED', 'only_the_six_can_be_bet_on');
select throws_ok($$insert into beta_bets (user_id, fixture_id, home_goals, away_goals, stake) values ('00000000-0000-0000-0000-00000000000b', 9101, 1, 1, 1)$$, '42501', null, 'cannot_bet_for_someone_else');
select throws_ok($$select beta_settle()$$, '42501', null, 'client_cannot_settle');
select throws_ok($$insert into beta_users values ('00000000-0000-0000-0000-00000000000c')$$, '42501', null, 'client_cannot_whitelist');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from beta_bets), 0, 'open_tickets_of_others_hidden');
select is((select count(*)::int from beta_board()), 2, 'board_lists_beta_players');

-- C is a member, but not whitelisted.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select is((select count(*)::int from beta_picks) + (select count(*)::int from beta_board()) + (select count(*)::int from beta_users), 0, 'others_see_nothing');
select throws_ok($$insert into beta_bets (user_id, fixture_id, home_goals, away_goals, stake) values (auth.uid(), 9101, 1, 1, 1)$$, '42501', null, 'others_cannot_bet');

-- Settling. A has 0:3 for 20 at 4.15, 1:1 for 30 at 3.00 and a bet on the next round.
reset role;
set local request.jwt.claims = '';
update fixtures set started = true, finished_provisional = true, kickoff_time = now() - interval '3 hours', team_h_score = 0, team_a_score = 1 where id = 9101;
update fixtures set started = true, finished_provisional = true, kickoff_time = now() - interval '3 hours', team_h_score = 1, team_a_score = 1 where id = 9102;
select is(beta_settle(), 2, 'finished_matches_settled');
select results_eq($$select payout from beta_bets where user_id = '00000000-0000-0000-0000-00000000000a' order by fixture_id$$, $$values (83), (180), (null)$$, 'winner_pays_odds_exact_score_pays_double');
select is(beta_balance('00000000-0000-0000-0000-00000000000a'), 1213, 'balance_is_start_plus_net');
select is(beta_settle(), 0, 'settling_again_changes_nothing');
update fixtures set team_h_score = 2 where id = 9101;
select is(beta_settle(), 1, 'corrected_score_resettles');
select is((select payout from beta_bets where user_id = '00000000-0000-0000-0000-00000000000a' and fixture_id = 9101), 0, 'wrong_outcome_pays_nothing');
update fixtures set gameweek_id = null, kickoff_time = null where id = 9106;
select is(beta_settle(), 1, 'postponed_match_settled');
select is((select payout from beta_bets where user_id = '00000000-0000-0000-0000-00000000000a' and fixture_id = 9106), 50, 'postponed_match_returns_the_stake');

select * from finish();
rollback;
