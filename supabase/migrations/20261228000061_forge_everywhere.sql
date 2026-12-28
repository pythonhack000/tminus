-- The forge works on applications and posts too: which idea to bring to a hackathon, from which side to apply, what a post opens with.
alter table idea_studies add column track_id uuid references tracks on delete cascade;
alter table idea_studies add column post_id uuid references post_drafts on delete cascade;
alter table idea_studies add constraint idea_studies_one_thing check (num_nonnulls(track_id, post_id) = 0 or (num_nonnulls(track_id, post_id) = 1 and cardinality(idea_ids) = 0));
create index idea_studies_track_idx on idea_studies (track_id) where track_id is not null;
create index idea_studies_post_idx on idea_studies (post_id) where post_id is not null;
grant insert (track_id, post_id) on idea_studies to authenticated;
drop policy idea_studies_ask on idea_studies;
create policy idea_studies_ask on idea_studies for insert to authenticated with check (
  user_id = (select auth.uid())
  and (track_id is null or exists (select 1 from tracks t where t.id = track_id and t.user_id = (select auth.uid())))
  and (post_id is null or exists (select 1 from post_drafts p where p.id = post_id and p.user_id = (select auth.uid())))
);

-- A hackathon he takes goes to the forge by itself, once. Taken back before the answer, it is let go.
-- One that came with a ready idea of his needs no other.
create function forge_taken_hackathon()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status in ('new', 'skip') then
    delete from idea_studies where track_id = new.id and answer is null;
  elsif new.status = 'want'
    and exists (select 1 from opportunities o where o.id = new.opportunity_id and o.kind = 'hackathon')
    and not exists (select 1 from ideas i where i.opportunity_id = new.opportunity_id and i.user_id = new.user_id)
    and not exists (select 1 from idea_studies s where s.track_id = new.id) then
    insert into idea_studies (user_id, idea_ids, track_id) values (new.user_id, '{}', new.id);
  end if;
  return null;
end $$;
revoke execute on function forge_taken_hackathon() from public, anon, authenticated;
create trigger tracks_forge_taken after insert or update of status on tracks for each row execute function forge_taken_hackathon();
