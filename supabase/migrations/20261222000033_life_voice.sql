-- Voice notes recorded in the Mini App. The phone uploads the sound to a private bucket under the owner's
-- folder; life-note reads it with the service role, hears it and files the note like one sent to the bot.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('voice', 'voice', false, 10485760, array['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/m4a', 'audio/aac', 'audio/mpeg'])
on conflict (id) do nothing;

-- Upload only, into one's own folder. Nobody reads or rewrites the sound from the app.
create policy voice_upload_own on storage.objects for insert to authenticated
  with check (bucket_id = 'voice' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Where a sound recorded in the app lives; a voice note sent to the bot keeps its Telegram file id instead.
alter table inbox_notes add column audio_path text check (char_length(audio_path) <= 200);
