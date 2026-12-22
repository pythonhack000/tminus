-- How the app looks, how often Lilith speaks up, and the day the cushion should be full.
-- The existing grants and the owner policy on life_settings cover the new columns.
alter table life_settings
  add column theme text not null default 'auto' check (theme in ('auto', 'light', 'dark')),
  add column accent text not null default 'none' check (accent in ('none', 'nude')),
  add column voice text not null default 'loud' check (voice in ('loud', 'quiet', 'mute')),
  add column goal_by date;
