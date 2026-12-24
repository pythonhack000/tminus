-- He may ask instead of telling. What she answered stays with the note.
alter table inbox_notes add column answer text check (char_length(answer) between 1 and 600);
