begin;
select plan(12);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local'),
  ('00000000-0000-0000-0000-00000000000e', 'e@test.local');
insert into profiles (id, nickname) values
  ('00000000-0000-0000-0000-00000000000a', 'pgtap_alfa'),
  ('00000000-0000-0000-0000-00000000000b', 'pgtap_beta');
delete from avatars;
insert into avatars values ('00000000-0000-0000-0000-00000000000b', 'rice');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$insert into avatars values ('00000000-0000-0000-0000-00000000000a', 'haaland')$$, 'own_caricature');
select lives_ok($$update avatars set value = 'data:image/jpeg;base64,/9j/4AAQ==' where user_id = '00000000-0000-0000-0000-00000000000a'$$, 'own_photo');
select throws_ok($$update avatars set value = 'Haaland!' where user_id = '00000000-0000-0000-0000-00000000000a'$$, '23514', null, 'bad_name');
select throws_ok($$update avatars set value = 'data:image/svg+xml;base64,AAAA' where user_id = '00000000-0000-0000-0000-00000000000a'$$, '23514', null, 'only_jpeg');
select throws_ok($$update avatars set value = 'https://example.com/a.jpg' where user_id = '00000000-0000-0000-0000-00000000000a'$$, '23514', null, 'no_links');
select throws_ok($$update avatars set value = 'data:image/jpeg;base64,' || repeat('A', 60000) where user_id = '00000000-0000-0000-0000-00000000000a'$$, '23514', null, 'too_big');
select is((select count(*)::int from avatars), 2, 'members_see_everyones_avatars');

-- RLS hides other players' rows from update and delete, so these touch nothing instead of failing.
update avatars set value = 'saka' where user_id = '00000000-0000-0000-0000-00000000000b';
delete from avatars where user_id = '00000000-0000-0000-0000-00000000000b';
select is((select value from avatars where user_id = '00000000-0000-0000-0000-00000000000b'), 'rice', 'foreign_avatar_untouched');
select throws_ok($$update avatars set user_id = '00000000-0000-0000-0000-00000000000e' where user_id = '00000000-0000-0000-0000-00000000000a'$$, '42501', null, 'cannot_give_own_row_away');
delete from avatars where user_id = '00000000-0000-0000-0000-00000000000a';
select is((select count(*)::int from avatars), 1, 'back_to_the_letter');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}';
select is((select count(*)::int from avatars), 0, 'non_member_sees_nothing');
select throws_ok($$insert into avatars values ('00000000-0000-0000-0000-00000000000b', 'saka')$$, '42501', null, 'cannot_insert_for_others');

reset role;
select * from finish();
rollback;
