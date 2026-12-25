-- The day a post is meant for; once it is out, the day it went out.
alter table post_drafts add column on_day date;
grant insert (on_day), update (on_day) on post_drafts to authenticated;
