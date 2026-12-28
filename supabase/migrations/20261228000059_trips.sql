-- Trips abroad that somebody else pays for stand in a pile of their own.
alter table daily_picks drop constraint daily_picks_pile_check;
alter table daily_picks add constraint daily_picks_pile_check check (pile in ('hack', 'job', 'intern', 'school', 'trip', 'grant', 'credit'));
