-- Betting odds (1X2, decimal) of Premier League matches not started yet; the sync function refreshes them once a day.
alter table fixtures
  add column odds_home numeric(6, 2),
  add column odds_draw numeric(6, 2),
  add column odds_away numeric(6, 2);

-- The last day the odds were asked for. The sync claims a day here before it spends any API credit.
insert into app_config (key, value) values ('odds_day', '') on conflict (key) do nothing;
