begin;
select plan(10);

-- An empty season of our own (everything is rolled back at the end).
delete from season_results;
delete from duels; delete from club_lineups; delete from club_tips; delete from match_tips; delete from cl_match_tips;
delete from fixtures; delete from cl_fixtures;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'c@test.local'),
  ('00000000-0000-0000-0000-00000000000d', 'd@test.local'),
  ('00000000-0000-0000-0000-00000000000e', 'e@test.local');
insert into profiles (id, nickname) values
  ('00000000-0000-0000-0000-00000000000a', 'pgtap_alfa'),
  ('00000000-0000-0000-0000-00000000000b', 'pgtap_beta'),
  ('00000000-0000-0000-0000-00000000000c', 'pgtap_cyril'),
  ('00000000-0000-0000-0000-00000000000d', 'pgtap_dan');
insert into teams (id, code, name, short_name) values (9001, 3, 'Arsenal', 'ARS'), (9002, 11, 'Everton', 'EVE');
insert into gameweeks (id) values (1), (38) on conflict do nothing;
insert into fixtures (id, gameweek_id, kickoff_time, team_h, team_a, team_h_score, team_a_score, finished) values
  (9101, 1, '2026-08-21 19:00Z', 9001, 9002, 2, 1, true),
  (9102, 38, '2027-05-30 15:00Z', 9002, 9001, null, null, false);
-- A: 6 exact. B and C: 3 + 3 without an exact score, B misses by less. D never tips.
insert into match_tips (user_id, fixture_id, kind, home_goals, away_goals, points) values
  ('00000000-0000-0000-0000-00000000000a', 9101, 'exact', 2, 1, 6),
  ('00000000-0000-0000-0000-00000000000a', 9102, 'exact', 0, 3, 0),
  ('00000000-0000-0000-0000-00000000000b', 9101, 'exact', 1, 0, 3),
  ('00000000-0000-0000-0000-00000000000b', 9102, 'exact', 2, 0, 3),
  ('00000000-0000-0000-0000-00000000000c', 9101, 'exact', 5, 0, 3),
  ('00000000-0000-0000-0000-00000000000c', 9102, 'exact', 5, 0, 3);

select is(award_season('pl'), 0, 'nothing_awarded_while_the_season_runs');
update fixtures set team_h_score = 1, team_a_score = 0, finished = true where id = 9102;
select is(award_season('pl'), 3, 'everyone_who_tipped_is_awarded');
select results_eq(
  $$select p.nickname, r.season, r.rank, r.players, r.points, r.exact, r.tips from season_results r join profiles p on p.id = r.user_id order by r.rank$$,
  $$values ('pgtap_alfa', 2026, 1, 3, 6, 1, 2), ('pgtap_beta', 2026, 2, 3, 6, 0, 2), ('pgtap_cyril', 2026, 3, 3, 6, 0, 2)$$,
  'exact_scores_then_smaller_miss_break_ties');
select is(award_season('pl'), 0, 'second_run_changes_nothing');
delete from match_tips; delete from fixtures;
select is(award_season('pl'), 0, 'cleared_season_awards_nothing');
select is((select count(*)::int from season_results), 3, 'trophies_survive_clearing_the_season');
select is(award_season('cl'), 0, 'cl_without_a_final_awards_nothing');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}';
select is((select count(*)::int from season_results), 3, 'members_see_everyones_trophies');
select throws_ok($$select award_season('pl')$$, '42501', null, 'client_cannot_award');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}';
select is((select count(*)::int from season_results), 0, 'non_member_sees_no_trophies');

reset role;
select * from finish();
rollback;
