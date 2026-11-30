-- A track he started and gave up on. Its own file: a new enum value cannot be used in the transaction that adds it.
alter type track_status add value if not exists 'dropped';
