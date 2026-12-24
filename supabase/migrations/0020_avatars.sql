-- A player's avatar: the name of a drawn caricature (web/public/avatars) or their own photo, already cropped and
-- shrunk by the browser. No row = the first letter of the nickname. Apart from profiles, which the web never writes to.
-- ponytail: photos live in the row and load all at once; fine for dozens of players, move to Storage for hundreds.
create table avatars (
  user_id uuid primary key references profiles on delete cascade,
  value text not null check (
    length(value) <= 60000
    and (value ~ '^[a-z]{1,20}$' or value ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$')
  )
);
alter table avatars enable row level security;
revoke all on avatars from anon;
grant select, insert, update, delete on avatars to authenticated, service_role;
create policy read_members on avatars for select to authenticated using ((select is_member()));
create policy insert_own on avatars for insert to authenticated with check (user_id = (select auth.uid()));
create policy update_own on avatars for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy delete_own on avatars for delete to authenticated using (user_id = (select auth.uid()));
